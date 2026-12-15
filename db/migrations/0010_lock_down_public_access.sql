-- Security: the website talks to the database through a hosted REST layer using a
-- public key. Without this migration, every table in the public schema would be
-- readable and WRITABLE through that key. After it:
--   * every table has row-level security on and no policies, so the public roles
--     can read or change nothing directly;
--   * the only public entry points are the read-only functions below, which run with
--     the owner's rights but return only fields meant for publication.
-- Role names 'anon' and 'authenticated' are the hosted provider's public roles; the
-- DO block skips them where they do not exist (local development, CI).

DO $$
DECLARE t record;
BEGIN
    -- Only tables we own: PostGIS's spatial_ref_sys (public reference data, owned by
    -- the provider) is left as the provider set it.
    FOR t IN SELECT tablename FROM pg_tables
              WHERE schemaname = 'public' AND tableowner = current_user LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
END $$;

ALTER FUNCTION search_documents(text, text, text, text, date, date, int, int)
    SECURITY DEFINER SET search_path = public, pg_temp;

-- Sensitive items (e.g. sexual violence) never appear through public search, even
-- before review tooling exists.
CREATE OR REPLACE VIEW public_documents_safe AS
SELECT * FROM public_documents v
 WHERE NOT EXISTS (
     SELECT 1 FROM labels l
      WHERE l.document_id = v.id AND l.kind = 'category' AND l.value LIKE 'sensitive%'
 );

CREATE OR REPLACE FUNCTION search_documents(
    q text DEFAULT NULL, city text DEFAULT NULL, topic text DEFAULT NULL, label text DEFAULT NULL,
    date_from date DEFAULT NULL, date_to date DEFAULT NULL, lim int DEFAULT 20, off int DEFAULT 0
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
       AND (city  IS NULL OR v.cities ? city)
       AND (topic IS NULL OR v.topics ? topic)
       AND (label IS NULL OR v.verification = label)
       AND (date_from IS NULL OR v.sort_date >= date_from)
       AND (date_to   IS NULL OR v.sort_date <  date_to + 1)
     ORDER BY v.sort_date DESC NULLS LAST, v.id DESC
     LIMIT least(greatest(coalesce(lim, 20), 1), 100)
    OFFSET greatest(coalesce(off, 0), 0)
$$;

-- Latest air quality per station and pollutant, for the website.
CREATE FUNCTION latest_air_quality(city text DEFAULT NULL)
RETURNS TABLE (
    station_name text, operator text, monitoring text, city_name text,
    latitude float8, longitude float8,
    pollutant text, value float8, unit text, averaging text,
    measured_at timestamptz, is_measured boolean, source_name text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT DISTINCT ON (s.id, r.pollutant)
           s.name, s.operator, s.monitoring, c.name, ST_Y(s.geom), ST_X(s.geom),
           r.pollutant, r.value, r.unit, r.averaging, r.measured_at, r.is_measured, src.name
      FROM aq_stations s
      JOIN aq_readings r ON r.station_id = s.id
      JOIN sources src ON src.id = r.source_id
      LEFT JOIN places c ON c.id = s.city_id
     WHERE city IS NULL OR c.name = city
     ORDER BY s.id, r.pollutant, r.measured_at DESC
$$;

-- Readings over the last N hours (max 31 days) for charts.
CREATE FUNCTION air_quality_series(city text, pollutant text, hours int DEFAULT 24)
RETURNS TABLE (
    station_name text, measured_at timestamptz, value float8, unit text, is_measured boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT s.name, r.measured_at, r.value, r.unit, r.is_measured
      FROM aq_stations s
      JOIN aq_readings r ON r.station_id = s.id
      JOIN places c ON c.id = s.city_id
     WHERE c.name = air_quality_series.city
       AND r.pollutant = air_quality_series.pollutant
       AND r.measured_at >= now() - make_interval(hours => least(greatest(coalesce(hours, 24), 1), 744))
     ORDER BY s.name, r.measured_at
$$;

DO $$
DECLARE r text; t record;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'S', 'p')
                        AND pg_get_userbyid(c.relowner) = current_user LOOP
                EXECUTE format('REVOKE ALL ON public.%I FROM %I', t.relname, r);
            END LOOP;
            EXECUTE format('REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM %I', r);
            EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
            EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
            EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION search_documents(text, text, text, text, date, date, int, int) TO %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION latest_air_quality(text) TO %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION air_quality_series(text, text, int) TO %I', r);
        END IF;
    END LOOP;
END $$;
