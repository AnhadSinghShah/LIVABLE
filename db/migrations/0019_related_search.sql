-- Related search (website request, 2026-12-16). When no story has every word of a search, the site
-- widens it instead of showing an empty page. This adds one piece the browser cannot do itself:
-- headlines spelled like the search (typos, other spellings of a place), using pg_trgm word similarity.
-- Same rows and columns as search_documents, plus `similarity` (0 to 1). Sensitive items never appear
-- (it reads public_documents_safe, like search_documents).
--
-- Written so it can never stop the collection run: if the database cannot load pg_trgm, the function
-- is simply not created and the website carries on without spelling matches.
-- shortcut: no trigram index (the view spans tables); fine for tens of thousands of stories, add a GIN
-- index on documents.title / document_translations.title when search_similar gets slow.

DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN others THEN
    RAISE WARNING 'pg_trgm is not available (%), so search_similar is not created', SQLERRM;
END $$;

DO $outer$
DECLARE trgm_schema text; r text;
BEGIN
    SELECT n.nspname INTO trgm_schema
      FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
     WHERE e.extname = 'pg_trgm';
    IF trgm_schema IS NULL THEN
        RETURN;
    END IF;

    EXECUTE format($f$
CREATE OR REPLACE FUNCTION search_similar(
    q text, city text DEFAULT NULL, topic text DEFAULT NULL,
    date_from date DEFAULT NULL, date_to date DEFAULT NULL, lim int DEFAULT 20, lang text DEFAULT NULL
) RETURNS TABLE (
    id bigint, url text, title text, "extract" text, language text,
    title_en text, title_en_method text,
    published_at timestamptz, event_date date, source_seen_at timestamptz, sort_date timestamptz,
    publisher text, collected_via text, source_kind text, is_official boolean, collected_at timestamptz,
    cities jsonb, places jsonb, topics jsonb, verification text,
    total_count bigint, similarity real
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, %I, pg_temp AS $body$
    SELECT v.id, v.url, v.title, v.extract, v.language, v.title_en, v.title_en_method,
           v.published_at, v.event_date, v.source_seen_at, v.sort_date,
           v.publisher, v.collected_via, v.source_kind, v.is_official, v.collected_at,
           v.cities, v.places, v.topics, v.verification,
           count(*) OVER (), s.sim
      FROM public_documents_safe v
     CROSS JOIN LATERAL (
           SELECT greatest(word_similarity(q, v.title), coalesce(word_similarity(q, v.title_en), 0))::real AS sim
     ) s
     WHERE length(btrim(coalesce(q, ''))) >= 3
       AND s.sim >= 0.5
       AND (lang  IS NULL OR lang = '' OR v.language = lang
            OR (lang = 'en' AND v.title_en IS NOT NULL))
       AND (city  IS NULL OR city = '' OR v.cities ? city)
       AND (topic IS NULL OR topic = '' OR v.topics ? topic)
       AND (date_from IS NULL OR v.sort_date >= date_from)
       AND (date_to   IS NULL OR v.sort_date <  date_to + 1)
     ORDER BY s.sim DESC, v.sort_date DESC NULLS LAST, v.id DESC
     LIMIT least(greatest(coalesce(lim, 20), 1), 50)
$body$;
$f$, trgm_schema);

    REVOKE EXECUTE ON FUNCTION search_similar(text, text, text, date, date, int, text) FROM PUBLIC;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('GRANT EXECUTE ON FUNCTION search_similar(text, text, text, date, date, int, text) TO %I', r);
        END IF;
    END LOOP;
END $outer$;

NOTIFY pgrst, 'reload schema';
