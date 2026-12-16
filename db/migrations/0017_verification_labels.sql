-- Verification labels, story grouping across outlets, and a public correction log.
--
-- Rules (backend/livable/verify.py, documented in docs/methodology.md):
--   * officially_reported   a document from a government body's own publication
--   * independently_reported the same story reported by 2+ outlets with different owners,
--                           where the headlines are not copies of one another
--   * unconfirmed           one outlet, or only one owner's outlets, or only copies
--   * verified, disputed, citizen_submitted, no_public_update_found: only ever set by a
--     person (applied_by 'user:...'); the automatic rules never set them and never
--     override a person's label.
-- Every change to an automatic label after the first is logged in record_history.

-- Stories: one row per real-world story, grouping the documents that report it.
CREATE TABLE stories (
    id         bigserial PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    outlets    int NOT NULL DEFAULT 1,   -- distinct outlets (domains) reporting it
    owners     int NOT NULL DEFAULT 1    -- distinct independent owners, copies counted once
);

CREATE TABLE story_documents (
    document_id bigint PRIMARY KEY REFERENCES documents ON DELETE CASCADE,
    story_id    bigint NOT NULL REFERENCES stories ON DELETE CASCADE,
    method      text NOT NULL,          -- 'rule:headline-match-v1', 'rule:new-story', 'user:<id>'
    score       real,                   -- headline similarity to the closest member, 0..1
    evidence    text,                   -- the shared words, so a person can check the match
    matched_document_id bigint REFERENCES documents ON DELETE SET NULL,
    is_copy     boolean NOT NULL DEFAULT false,  -- near-identical headline to matched doc: same source
    added_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX story_documents_story_idx ON story_documents (story_id);

ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_documents ENABLE ROW LEVEL SECURITY;

-- Owner groups: outlets owned by the same company count as one source.
CREATE TABLE outlet_owners (
    domain     text PRIMARY KEY,         -- registrable domain, e.g. 'jagran.com'
    owner      text NOT NULL,            -- e.g. 'Jagran Prakashan'
    is_official boolean NOT NULL DEFAULT false,
    note       text
);
ALTER TABLE outlet_owners ENABLE ROW LEVEL SECURITY;

INSERT INTO outlet_owners (domain, owner, note) VALUES
    ('jagran.com',            'Jagran Prakashan', 'Dainik Jagran'),
    ('naidunia.com',          'Jagran Prakashan', 'Nai Dunia is owned by Jagran Prakashan'),
    ('inextlive.com',         'Jagran Prakashan', NULL),
    ('hindustantimes.com',    'HT Media', NULL),
    ('livehindustan.com',     'HT Media', 'Hindustan (Hindi)'),
    ('livemint.com',          'HT Media', NULL),
    ('timesofindia.indiatimes.com', 'Bennett, Coleman and Co.', NULL),
    ('indiatimes.com',        'Bennett, Coleman and Co.', 'Navbharat Times, Economic Times and others'),
    ('navbharattimes.indiatimes.com', 'Bennett, Coleman and Co.', NULL),
    ('indianexpress.com',     'Indian Express Group', NULL),
    ('jansatta.com',          'Indian Express Group', NULL),
    ('financialexpress.com',  'Indian Express Group', NULL),
    ('indiatoday.in',         'Living Media', NULL),
    ('aajtak.in',             'Living Media', NULL),
    ('thelallantop.com',      'Living Media', NULL),
    ('businesstoday.in',      'Living Media', NULL),
    ('news18.com',            'Network18', NULL),
    ('firstpost.com',         'Network18', NULL),
    ('moneycontrol.com',      'Network18', NULL),
    ('zeenews.india.com',     'Zee Media', NULL),
    ('india.com',             'Zee Media', NULL),
    ('dnaindia.com',          'Zee Media', NULL),
    ('wionews.com',           'Zee Media', NULL),
    ('bhaskar.com',           'DB Corp', 'Dainik Bhaskar'),
    ('divyabhaskar.co.in',    'DB Corp', NULL),
    ('patrika.com',           'Rajasthan Patrika', NULL),
    ('amarujala.com',         'Amar Ujala', NULL),
    ('freepressjournal.in',   'Free Press Journal', NULL),
    ('garhwalpost.in',        'Garhwal Post', NULL),
    ('ndtv.com',              'NDTV', NULL),
    ('thehindu.com',          'The Hindu Group', NULL),
    ('thehindubusinessline.com', 'The Hindu Group', NULL),
    ('deccanherald.com',      'The Printers (Mysore)', NULL),
    ('prajavani.net',         'The Printers (Mysore)', NULL),
    ('tribuneindia.com',      'The Tribune Trust', NULL),
    ('thestatesman.com',      'The Statesman', NULL),
    ('theprint.in',           'ThePrint', NULL),
    ('thewire.in',            'The Wire', NULL),
    ('scroll.in',             'Scroll', NULL),
    ('newindianexpress.com',  'The New Indian Express', NULL),
    ('deccanchronicle.com',   'Deccan Chronicle Holdings', NULL),
    ('lokmat.com',            'Lokmat Media', NULL),
    ('mid-day.com',           'Jagran Prakashan', 'Mid-day is owned by Jagran Prakashan'),
    ('mumbailive.com',        'Mumbai Live', NULL),
    ('indiatvnews.com',       'Independent News Service', 'India TV'),
    ('khabarindiatv.com',     'Independent News Service', 'India TV (Hindi)'),
    ('republicworld.com',     'ARG Outlier Media', NULL),
    ('abplive.com',           'ABP Group', NULL),
    ('telegraphindia.com',    'ABP Group', NULL)
ON CONFLICT DO NOTHING;

-- Latest verification label: a person's label always wins over an automatic one.
CREATE OR REPLACE FUNCTION current_verification(p_document_id bigint)
RETURNS TABLE (value text, applied_by text, reason text, applied_at timestamptz)
LANGUAGE sql STABLE AS $$
    SELECT l.value, l.applied_by, l.reason, l.applied_at
      FROM labels l
     WHERE l.document_id = p_document_id AND l.kind = 'verification'
     ORDER BY (l.applied_by LIKE 'user:%') DESC, l.applied_at DESC, l.id DESC
     LIMIT 1
$$;

-- Same columns, same order as before; only the verification expression changes.
CREATE OR REPLACE VIEW public_documents AS
SELECT
    d.id,
    d.url,
    d.title,
    d.extract,
    d.language,
    tr.title   AS title_en,
    tr.method  AS title_en_method,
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
    (SELECT cv.value FROM current_verification(d.id) cv) AS verification,
    d.search_tsv
FROM documents d
JOIN sources s ON s.id = d.source_id
LEFT JOIN LATERAL (
    SELECT t.title, t.method FROM document_translations t
     WHERE t.document_id = d.id AND t.target_lang = 'en'
     ORDER BY (t.method LIKE 'human:%') DESC, t.translated_at DESC LIMIT 1
) tr ON true;

-- Why each document has its label, and the other outlets reporting the same story.
-- The website calls this for the items it shows. Sensitive items return nothing, and
-- sensitive items never appear among the other outlets either.
CREATE FUNCTION story_details(ids bigint[])
RETURNS TABLE (
    id bigint, verification text, verification_reason text, labelled_by text, labelled_at timestamptz,
    story_id bigint, outlets int, independent_owners int, others jsonb, history jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT v.id, cv.value, cv.reason,
           CASE WHEN cv.applied_by LIKE 'user:%' THEN 'person' WHEN cv.applied_by IS NULL THEN NULL ELSE 'rule' END,
           cv.applied_at,
           sd.story_id,
           st.outlets,
           st.owners,
           coalesce((
               SELECT jsonb_agg(jsonb_build_object('id', o.id, 'url', o.url, 'publisher', o.publisher,
                                                   'title', coalesce(o.title_en, o.title),
                                                   'date', o.sort_date, 'is_copy', x.is_copy)
                                ORDER BY o.sort_date)
                 FROM story_documents x JOIN public_documents_safe o ON o.id = x.document_id
                WHERE x.story_id = sd.story_id AND x.document_id <> v.id), '[]'::jsonb),
           coalesce((
               SELECT jsonb_agg(jsonb_build_object('at', h.changed_at, 'from', h.old_value->>'value',
                                                   'to', h.new_value->>'value', 'by',
                                                   CASE WHEN h.changed_by LIKE 'user:%' THEN 'person' ELSE 'rule' END,
                                                   'reason', h.reason) ORDER BY h.changed_at)
                 FROM record_history h
                WHERE h.table_name = 'labels.verification' AND h.record_key = v.id::text), '[]'::jsonb)
      FROM public_documents_safe v
      LEFT JOIN LATERAL current_verification(v.id) cv ON true
      LEFT JOIN story_documents sd ON sd.document_id = v.id
      LEFT JOIN stories st ON st.id = sd.story_id
     WHERE v.id = ANY (ids[1:100])
$$;

-- Public correction log: every change to a verification label, story grouping or
-- translation after it was first published. Sensitive items are never listed.
CREATE FUNCTION public_corrections(lim int DEFAULT 50, off int DEFAULT 0, people_only boolean DEFAULT false)
RETURNS TABLE (
    changed_at timestamptz, what text, document_id bigint, title text, url text, publisher text,
    old_value text, new_value text, changed_by text, reason text, total_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT h.changed_at,
           CASE h.table_name WHEN 'labels.verification' THEN 'Verification label'
                             WHEN 'story_documents' THEN 'Story grouping'
                             WHEN 'document_translations' THEN 'Translation'
                             ELSE 'Record' END,
           v.id, coalesce(v.title_en, v.title), v.url, v.publisher,
           h.old_value->>'value', h.new_value->>'value',
           CASE WHEN h.changed_by LIKE 'user:%' THEN 'person' ELSE 'rule' END,
           h.reason,
           count(*) OVER ()
      FROM record_history h
      JOIN public_documents_safe v ON v.id::text = h.record_key
     WHERE h.table_name IN ('labels.verification', 'story_documents', 'document_translations')
       AND (NOT people_only OR h.changed_by LIKE 'user:%')
     ORDER BY h.changed_at DESC, h.id DESC
     LIMIT least(greatest(coalesce(lim, 50), 1), 200)
    OFFSET greatest(coalesce(off, 0), 0)
$$;

DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON stories, story_documents, outlet_owners FROM %I', r);
            EXECUTE format('REVOKE EXECUTE ON FUNCTION current_verification(bigint) FROM %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION story_details(bigint[]) TO %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION public_corrections(int, int, boolean) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
