-- City Memory, first part: an archive of older public records, so a search for a past
-- year finds something even though news collection only began in December 2026.
--
-- First source: orders and judgments of the High Court of Madhya Pradesh, from the
-- open "Indian High Court Judgments" dataset (CC-BY-4.0, republished from the eCourts
-- judgments portal, hosted on AWS Open Data). Only orders where a public body or
-- organisation named in the case title is in Bhopal are kept.
--
-- Privacy rules the data enforces (see backend/livable/archive/courts.py):
--   * private individuals are never named: they appear as "a private party";
--   * orders that mention sexual offences are stored with no title at all and are
--     never listed publicly. Only counts of them are public (archive_coverage), so the
--     site can say they exist without identifying anyone (BNS section 72).
-- News and archive stay in separate tables: a court order is not a news story, and
-- search_documents is left unchanged.

CREATE TABLE archive_records (
    id             bigserial PRIMARY KEY,
    source_id      bigint NOT NULL REFERENCES sources,
    external_id    text NOT NULL,                 -- the source's own id for this record
    record_type    text NOT NULL CHECK (record_type IN ('court_order')),
    city_id        bigint REFERENCES places,
    city_evidence  text,                          -- the words that tied it to the city
    case_ref       text,                          -- e.g. 'WP/11276/2014'
    case_kind      text,                          -- e.g. 'Writ petition'
    court          text,
    bench          text,
    title_public   text,                          -- with private people removed; NULL when sensitive
    parties_public jsonb NOT NULL DEFAULT '[]',   -- only public bodies and organisations
    outcome        text,                          -- as the court recorded it, e.g. 'Dismissed'
    event_date     date,                          -- when it happened: date of the order
    filed_on       date,                          -- when the case was registered
    url            text,                          -- the record itself (judgment PDF)
    cnr            text,                          -- eCourts case number, to look it up there
    topics         text[] NOT NULL DEFAULT '{}',
    verification   text NOT NULL DEFAULT 'officially_reported' CHECK (verification IN (
                       'verified', 'officially_reported', 'independently_reported',
                       'citizen_submitted', 'unconfirmed', 'disputed', 'no_public_update_found')),
    sensitive      text,                          -- NULL, or why it is never listed
    collected_at   timestamptz NOT NULL DEFAULT now(),
    search_tsv     tsvector GENERATED ALWAYS AS (
        to_tsvector('simple', coalesce(title_public, '') || ' ' || coalesce(case_kind, '') || ' '
                              || coalesce(outcome, '') || ' ' || coalesce(court, ''))) STORED,
    UNIQUE (source_id, external_id),
    CONSTRAINT sensitive_has_no_title CHECK (sensitive IS NULL OR (title_public IS NULL AND parties_public = '[]'))
);
CREATE INDEX archive_records_city_date_idx ON archive_records (city_id, event_date DESC);
CREATE INDEX archive_records_search_idx ON archive_records USING gin (search_tsv);
ALTER TABLE archive_records ENABLE ROW LEVEL SECURITY;

INSERT INTO sources (slug, name, kind, access_method, base_url, licence, terms_url, language, city_id, poll_interval, is_official, active, notes) VALUES
    ('mphc-orders-open-data', 'High Court of Madhya Pradesh orders (Indian High Court Judgments open dataset)',
     'court', 'download',
     'https://indian-high-court-judgments.s3.amazonaws.com/metadata/parquet/',
     'CC-BY-4.0 (dataset by Dattam Labs / vanga, from judgments.ecourts.gov.in). Credit both.',
     'https://registry.opendata.aws/indian-high-court-judgments/', 'en', NULL,
     '7 days', true, true,
     'Bulk parquet metadata, as the maintainers ask (no per-file scraping). Kept: orders whose case title names a public body or organisation in Bhopal. Private people never named; sexual-offence orders counted, never listed.');

-- Public: search the archive. Sensitive records never appear.
CREATE FUNCTION search_archive(
    q text DEFAULT NULL, city text DEFAULT NULL,
    year_from int DEFAULT NULL, year_to int DEFAULT NULL,
    lim int DEFAULT 20, off int DEFAULT 0
) RETURNS TABLE (
    id bigint, record_type text, title text, case_ref text, case_kind text, court text,
    parties jsonb, outcome text, event_date date, filed_on date, url text, cnr text,
    topics text[], verification text, city text, source_name text, source_licence text,
    collected_at timestamptz, total_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT a.id, a.record_type, a.title_public, a.case_ref, a.case_kind, a.court,
           a.parties_public, a.outcome, a.event_date, a.filed_on, a.url, a.cnr,
           a.topics, a.verification, c.name, s.name, s.licence, a.collected_at,
           count(*) OVER ()
      FROM archive_records a
      JOIN sources s ON s.id = a.source_id
      LEFT JOIN places c ON c.id = a.city_id
     WHERE a.sensitive IS NULL
       AND (q IS NULL OR q = ''
            OR a.search_tsv @@ websearch_to_tsquery('simple', q)
            OR a.title_public ILIKE '%' || q || '%')
       AND (search_archive.city IS NULL OR search_archive.city = '' OR c.name = search_archive.city)
       AND (year_from IS NULL OR a.event_date >= make_date(year_from, 1, 1))
       AND (year_to   IS NULL OR a.event_date <  make_date(year_to + 1, 1, 1))
     ORDER BY a.event_date DESC NULLS LAST, a.id DESC
     LIMIT least(greatest(coalesce(lim, 20), 1), 100)
    OFFSET greatest(coalesce(off, 0), 0)
$$;

-- Public: what LIVABLE holds for a city, so an empty search can say honestly what was
-- looked through. Counts only; nothing here identifies anyone.
--   kind 'news'    : collected news stories (public ones), first and last date
--   kind 'archive' : archive records by source
--   kind 'hidden'  : sexual-violence items held but never listed, news and archive,
--                    for the year asked (or all years)
CREATE FUNCTION archive_coverage(city text DEFAULT NULL, year int DEFAULT NULL)
RETURNS TABLE (kind text, source_name text, first_date date, last_date date, records bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT 'news', NULL::text, min(v.sort_date)::date, max(v.sort_date)::date, count(*)
      FROM public_documents_safe v
     WHERE archive_coverage.city IS NULL OR archive_coverage.city = '' OR v.cities ? archive_coverage.city
    UNION ALL
    SELECT 'archive', s.name, min(a.event_date), max(a.event_date), count(*)
      FROM archive_records a JOIN sources s ON s.id = a.source_id
      LEFT JOIN places c ON c.id = a.city_id
     WHERE a.sensitive IS NULL
       AND (archive_coverage.city IS NULL OR archive_coverage.city = '' OR c.name = archive_coverage.city)
     GROUP BY s.name
    UNION ALL
    SELECT 'hidden', 'news', NULL, NULL, count(*)
      FROM documents d
     WHERE EXISTS (SELECT 1 FROM labels l WHERE l.document_id = d.id AND l.kind = 'category' AND l.value LIKE 'sensitive%')
       AND (archive_coverage.city IS NULL OR archive_coverage.city = '' OR EXISTS (
            SELECT 1 FROM document_places dp JOIN places p ON p.id = place_city(dp.place_id)
             WHERE dp.document_id = d.id AND p.name = archive_coverage.city))
       AND (archive_coverage.year IS NULL
            OR extract(year FROM coalesce(d.published_at, d.source_seen_at)) = archive_coverage.year)
    UNION ALL
    SELECT 'hidden', 'archive', NULL, NULL, count(*)
      FROM archive_records a LEFT JOIN places c ON c.id = a.city_id
     WHERE a.sensitive IS NOT NULL
       AND (archive_coverage.city IS NULL OR archive_coverage.city = '' OR c.name = archive_coverage.city)
       AND (archive_coverage.year IS NULL OR extract(year FROM a.event_date) = archive_coverage.year)
$$;

REVOKE EXECUTE ON FUNCTION search_archive(text, text, int, int, int, int) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION archive_coverage(text, int) FROM PUBLIC;

DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON public.archive_records FROM %I', r);
            EXECUTE format('REVOKE ALL ON SEQUENCE public.archive_records_id_seq FROM %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION search_archive(text, text, int, int, int, int) TO %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION archive_coverage(text, int) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
