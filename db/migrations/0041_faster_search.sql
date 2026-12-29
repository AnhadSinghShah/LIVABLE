-- The news list took about 3 seconds for a city, and "all cities" passed the database's time limit and failed. Two causes: every label was
-- read again for each story to look for a sensitive one, and each story's cities, topics and label were worked out before the newest 20 were picked.
-- Now the sensitive ids are read once, and the lists are made only for the rows sent, which still go through public_documents_safe.
-- Same signature and same answer as 0014, so grants are kept.
CREATE OR REPLACE FUNCTION search_documents(
    q text DEFAULT NULL, city text DEFAULT NULL, topic text DEFAULT NULL, label text DEFAULT NULL,
    date_from date DEFAULT NULL, date_to date DEFAULT NULL, lim int DEFAULT 20, off int DEFAULT 0,
    lang text DEFAULT NULL
) RETURNS TABLE (
    id bigint, url text, title text, "extract" text, language text,
    title_en text, title_en_method text,
    published_at timestamptz, event_date date, source_seen_at timestamptz, sort_date timestamptz,
    publisher text, collected_via text, source_kind text, is_official boolean, collected_at timestamptz,
    cities jsonb, places jsonb, topics jsonb, verification text,
    total_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    WITH in_city AS MATERIALIZED (
        SELECT dp.document_id FROM document_places dp
         WHERE dp.place_id IN (SELECT p.id FROM places p JOIN places c ON c.id = place_city(p.id) WHERE c.name = search_documents.city)
    ), hits AS MATERIALIZED (
        SELECT v.id, count(*) OVER () AS total_count
          FROM public_documents v
         WHERE v.id NOT IN (SELECT l.document_id FROM labels l WHERE l.kind = 'category' AND l.value LIKE 'sensitive%')
           AND (q IS NULL OR q = ''
                OR v.search_tsv @@ websearch_to_tsquery('simple', q)
                OR v.title ILIKE '%' || q || '%'
                OR v.title_en ILIKE '%' || q || '%')
           AND (lang  IS NULL OR lang = '' OR v.language = lang
                OR (lang = 'en' AND v.title_en IS NOT NULL))
           AND (search_documents.city IS NULL OR v.id IN (SELECT document_id FROM in_city))
           AND (topic IS NULL OR v.topics ? topic)
           AND (label IS NULL OR v.verification = label)
           AND (date_from IS NULL OR v.sort_date >= date_from)
           AND (date_to   IS NULL OR v.sort_date <  date_to + 1)
         ORDER BY v.sort_date DESC NULLS LAST, v.id DESC
         LIMIT least(greatest(coalesce(lim, 20), 1), 100)
        OFFSET greatest(coalesce(off, 0), 0)
    )
    SELECT v.id, v.url, v.title, v.extract, v.language, v.title_en, v.title_en_method,
           v.published_at, v.event_date, v.source_seen_at, v.sort_date,
           v.publisher, v.collected_via, v.source_kind, v.is_official, v.collected_at,
           v.cities, v.places, v.topics, v.verification,
           hits.total_count
      FROM hits JOIN public_documents_safe v ON v.id = hits.id
     ORDER BY v.sort_date DESC NULLS LAST, v.id DESC
$$;

NOTIFY pgrst, 'reload schema';
