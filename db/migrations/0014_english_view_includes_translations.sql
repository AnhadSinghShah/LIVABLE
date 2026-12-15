-- Website request (2026-12-15): lang = 'en' also returns Hindi stories that have an
-- English (machine) translation, so they appear in the default English view; the site
-- labels them "Machine-translated" and shows the Hindi original. lang = 'hi' still
-- returns Hindi originals only. Same signature as 0013, so grants are kept.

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
       AND (lang  IS NULL OR lang = '' OR v.language = lang
            OR (lang = 'en' AND v.title_en IS NOT NULL))
       AND (city  IS NULL OR v.cities ? city)
       AND (topic IS NULL OR v.topics ? topic)
       AND (label IS NULL OR v.verification = label)
       AND (date_from IS NULL OR v.sort_date >= date_from)
       AND (date_to   IS NULL OR v.sort_date <  date_to + 1)
     ORDER BY v.sort_date DESC NULLS LAST, v.id DESC
     LIMIT least(greatest(coalesce(lim, 20), 1), 100)
    OFFSET greatest(coalesce(off, 0), 0)
$$;

NOTIFY pgrst, 'reload schema';
