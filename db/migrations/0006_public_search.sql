-- Public, read-only search over documents for the website's news desk.
-- Exposed as one SQL function so it can be served without a custom server
-- (e.g. a hosted Postgres REST layer calling /rpc/search_documents), or wrapped by
-- the FastAPI read API later. The website never reads tables directly.

ALTER TABLE documents
    ADD COLUMN search_tsv tsvector
    GENERATED ALWAYS AS (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(extract, ''))) STORED;
CREATE INDEX documents_search_idx ON documents USING gin (search_tsv);

-- The city a place belongs to (itself if it is a city), following parent links.
CREATE FUNCTION place_city(p_place_id bigint) RETURNS bigint
LANGUAGE sql STABLE AS $$
    WITH RECURSIVE up AS (
        SELECT id, parent_id, level FROM places WHERE id = p_place_id
        UNION ALL
        SELECT p.id, p.parent_id, p.level FROM places p JOIN up ON p.id = up.parent_id
    )
    SELECT id FROM up WHERE level = 'city' LIMIT 1
$$;

CREATE VIEW public_documents AS
SELECT
    d.id,
    d.url,
    d.title,
    d.extract,
    d.language,
    tr.title   AS title_en,
    tr.method  AS title_en_method,           -- e.g. 'llm:<model>': always shown as machine translation
    d.published_at,
    d.event_date,
    d.source_seen_at,
    coalesce(d.published_at, d.source_seen_at) AS sort_date,
    coalesce(d.publisher, s.name) AS publisher,
    s.name     AS collected_via,
    s.kind     AS source_kind,
    s.is_official,
    d.collected_at,
    coalesce((
        SELECT jsonb_agg(DISTINCT c.name)
          FROM document_places dp JOIN places c ON c.id = place_city(dp.place_id)
         WHERE dp.document_id = d.id), '[]'::jsonb) AS cities,
    coalesce((
        SELECT jsonb_agg(jsonb_build_object('name', p.name, 'level', p.level,
                                            'precision', dp.precision, 'evidence', dp.evidence))
          FROM document_places dp JOIN places p ON p.id = dp.place_id
         WHERE dp.document_id = d.id), '[]'::jsonb) AS places,
    coalesce((
        SELECT jsonb_agg(DISTINCT l.value)
          FROM labels l WHERE l.document_id = d.id AND l.kind = 'category'), '[]'::jsonb) AS topics,
    (SELECT l.value FROM labels l
      WHERE l.document_id = d.id AND l.kind = 'verification'
      ORDER BY l.applied_at DESC, l.id DESC LIMIT 1) AS verification,
    d.search_tsv
FROM documents d
JOIN sources s ON s.id = d.source_id
LEFT JOIN LATERAL (
    SELECT t.title, t.method FROM document_translations t
     WHERE t.document_id = d.id AND t.target_lang = 'en'
     ORDER BY (t.method LIKE 'human:%') DESC, t.translated_at DESC LIMIT 1
) tr ON true;

CREATE FUNCTION search_documents(
    q         text    DEFAULT NULL,   -- words, any language; "quotes" and -minus work
    city      text    DEFAULT NULL,   -- 'Bhopal' | 'Dehradun'
    topic     text    DEFAULT NULL,   -- a category label
    label     text    DEFAULT NULL,   -- a verification label
    date_from date    DEFAULT NULL,
    date_to   date    DEFAULT NULL,   -- inclusive
    lim       int     DEFAULT 20,
    off       int     DEFAULT 0
) RETURNS TABLE (
    id bigint, url text, title text, "extract" text, language text,
    title_en text, title_en_method text,
    published_at timestamptz, event_date date, source_seen_at timestamptz, sort_date timestamptz,
    publisher text, collected_via text, source_kind text, is_official boolean, collected_at timestamptz,
    cities jsonb, places jsonb, topics jsonb, verification text,
    total_count bigint
)
LANGUAGE sql STABLE AS $$
    SELECT v.id, v.url, v.title, v.extract, v.language, v.title_en, v.title_en_method,
           v.published_at, v.event_date, v.source_seen_at, v.sort_date,
           v.publisher, v.collected_via, v.source_kind, v.is_official, v.collected_at,
           v.cities, v.places, v.topics, v.verification,
           count(*) OVER () AS total_count
      FROM public_documents v
     WHERE (q IS NULL OR q = ''
            OR v.search_tsv @@ websearch_to_tsquery('simple', q)
            OR v.title ILIKE '%' || q || '%'
            OR v.title_en ILIKE '%' || q || '%')
       AND (city  IS NULL OR v.cities ? city)
       AND (topic IS NULL OR v.topics ? topic)
       AND (label IS NULL OR v.verification = label)
       AND (date_from IS NULL OR v.sort_date >= date_from)
       AND (date_to   IS NULL OR v.sort_date <  date_to + 1)
     ORDER BY v.sort_date DESC NULLS LAST, v.id DESC
     LIMIT least(greatest(coalesce(lim, 20), 1), 100)
    OFFSET greatest(coalesce(off, 0), 0)
$$;
