-- Website request (2026-12-15): filter search by the story's original language,
-- e.g. 'en' or 'hi'. NULL or '' means all languages. Added as the last parameter so
-- existing calls keep working. The old 8-argument version is dropped so the REST layer
-- sees exactly one function.
DROP FUNCTION IF EXISTS search_documents(text, text, text, text, date, date, int, int);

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
    SELECT v.id, v.url, v.title, v.extract, v.language, v.title_en, v.title_en_method,
           v.published_at, v.event_date, v.source_seen_at, v.sort_date,
           v.publisher, v.collected_via, v.source_kind, v.is_official, v.collected_at,
           v.cities, v.places, v.topics, v.verification,
           count(*) OVER () AS total_count
      FROM public_documents_safe v
     WHERE (q IS NULL OR q = ''
            OR v.search_tsv @@ websearch_to_tsquery('simple', q)
            OR v.title ILIKE '%' || q || '%'
            OR v.title_en ILIKE '%' || q || '%')
       AND (lang  IS NULL OR lang = '' OR v.language = lang)
       AND (city  IS NULL OR v.cities ? city)
       AND (topic IS NULL OR v.topics ? topic)
       AND (label IS NULL OR v.verification = label)
       AND (date_from IS NULL OR v.sort_date >= date_from)
       AND (date_to   IS NULL OR v.sort_date <  date_to + 1)
     ORDER BY v.sort_date DESC NULLS LAST, v.id DESC
     LIMIT least(greatest(coalesce(lim, 20), 1), 100)
    OFFSET greatest(coalesce(off, 0), 0)
$$;

REVOKE EXECUTE ON FUNCTION search_documents(text, text, text, text, date, date, int, int, text) FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('GRANT EXECUTE ON FUNCTION search_documents(text, text, text, text, date, date, int, int, text) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
