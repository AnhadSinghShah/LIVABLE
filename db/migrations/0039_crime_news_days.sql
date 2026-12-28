-- Crime stories a day in the news LIVABLE collected, for the graphs in "City in numbers" (2026-12-29).
-- Counts only. Stories about sexual violence stay hidden from search, so this never returns a headline, link, place or id,
-- and the words are fixed here: a caller who could pass their own words could probe the hidden stories.
-- The words are described to readers in frontend/city-numbers.js (newsWords); change both together.
-- One event in several newspapers is one story when LIVABLE has grouped them. Days are India time. Days with no story are not returned.
CREATE FUNCTION crime_news_days(city text)
RETURNS TABLE (kind text, day date, stories bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    WITH kinds(kind, words) AS (VALUES
        ('murder', websearch_to_tsquery('simple', 'murder or murders or murdered or हत्या or हत्याकांड')),
        ('rape',   websearch_to_tsquery('simple', 'rape or rapes or raped or gangrape or दुष्कर्म or बलात्कार or रेप or गैंगरेप')),
        ('kidnap', websearch_to_tsquery('simple', 'kidnap or kidnapped or kidnapping or abducted or abduction or अपहरण')),
        ('theft',  websearch_to_tsquery('simple', 'theft or thefts or thieves or stolen or चोरी or चोर or चोरों'))
    ), hits AS (
        SELECT k.kind, d.id, sd.story_id,
               (coalesce(d.published_at, d.source_seen_at) AT TIME ZONE 'Asia/Kolkata')::date AS day
          FROM kinds k
          JOIN documents d ON d.search_tsv @@ k.words
          LEFT JOIN story_documents sd ON sd.document_id = d.id
         WHERE coalesce(d.published_at, d.source_seen_at) >= now() - interval '31 days'
           AND EXISTS (SELECT 1 FROM document_places dp JOIN places c ON c.id = place_city(dp.place_id)
                        WHERE dp.document_id = d.id AND c.name = crime_news_days.city)
    ), firsts AS (  -- a story counts once, on the day it was first reported
        SELECT h.kind, min(h.day) AS day FROM hits h GROUP BY h.kind, coalesce('s' || h.story_id, 'd' || h.id)
    )
    SELECT f.kind, f.day, count(*) FROM firsts f GROUP BY f.kind, f.day ORDER BY f.kind, f.day
$$;

DO $$
DECLARE r text;
BEGIN
    REVOKE EXECUTE ON FUNCTION crime_news_days(text) FROM PUBLIC;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('GRANT EXECUTE ON FUNCTION crime_news_days(text) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
