-- The public counts of complaints, one row per month and place or department (docs/complaints.md, "The counts").
-- Made every night by livable/civic/receipts.py from the raw records. A finished month that later comes out different is changed in the open.
CREATE TABLE civic.receipts (
    month       date NOT NULL CHECK (extract(day FROM month) = 1),
    city        text NOT NULL,
    scope       text NOT NULL CHECK (scope IN ('city', 'dept', 'zone', 'ward', 'pin')),
    scope_id    text NOT NULL,             -- '' for the whole city
    counts      jsonb NOT NULL,
    final       boolean NOT NULL,          -- the month is over
    made_on     date NOT NULL,
    PRIMARY KEY (month, city, scope, scope_id)
);
CREATE TABLE civic.receipt_changes (
    id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    on_day   date NOT NULL DEFAULT civic.today(),
    month    date NOT NULL, city text NOT NULL, scope text NOT NULL, scope_id text NOT NULL,
    was      jsonb NOT NULL, became jsonb NOT NULL  -- only the numbers that changed
);
ALTER TABLE civic.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE civic.receipt_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON civic.receipts, civic.receipt_changes FROM PUBLIC;

CREATE VIEW public_receipts AS SELECT month, city, scope, scope_id, counts, final, made_on FROM civic.receipts;
CREATE VIEW public_receipt_changes AS SELECT id, on_day, month, city, scope, scope_id, was, became FROM civic.receipt_changes;

-- Civic stories for the "From the news" cards: headline, outlet and date only, all of it already public on the site.
-- Only stories that carry the site's own public label for two or more independent outlets.
CREATE FUNCTION civic_news(p_city text) RETURNS TABLE (title text, title_en text, url text, publisher text, published_on date, outlets int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT * FROM (
        SELECT DISTINCT ON (sd.story_id) v.title, v.title_en, v.url, v.publisher, (v.sort_date AT TIME ZONE 'Asia/Kolkata')::date,
               (SELECT count(DISTINCT o.publisher) FROM story_documents x JOIN public_documents_safe o ON o.id = x.document_id WHERE x.story_id = sd.story_id)::int
          FROM public_documents_safe v
          JOIN story_documents sd ON sd.document_id = v.id
         WHERE v.cities ? CASE p_city WHEN 'bhopal' THEN 'Bhopal' WHEN 'dehradun' THEN 'Dehradun' END
           AND v.sort_date > now() - interval '60 days'
           AND v.topics ?| ARRAY['water_sanitation', 'waste_cleanliness', 'roads_transport', 'housing_land_construction', 'power_electricity']
           AND NOT v.topics ? 'crime_safety' AND concat(v.title, ' ', v.title_en) !~* '\m(accidents?|dead|dies|died|killed|deaths?|injured)\M|हादसा|हादसे|मौत|दुर्घटना|घायल' -- a death is not a card beside a pothole
           AND v.verification IN ('independently_reported', 'verified')
         ORDER BY sd.story_id, v.sort_date DESC) s
     ORDER BY 5 DESC LIMIT 6
$$;

DO $$
DECLARE r text;
BEGIN
    REVOKE ALL ON public_receipts, public_receipt_changes FROM PUBLIC;
    REVOKE ALL ON FUNCTION civic_news(text) FROM PUBLIC;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON public_receipts, public_receipt_changes FROM %I', r);
            EXECUTE format('GRANT SELECT ON public_receipts, public_receipt_changes TO %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION civic_news(text) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
