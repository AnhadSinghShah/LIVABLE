-- Around: how often a listed number is tapped, and whether people say the call worked (2026-12-21).
-- One row per day, city, need, number and kind, holding only a total. No visitor, device, address, time or typed text.
-- The public key can add one to a count through around_count() and nothing else: it cannot read the table.
-- shortcut: anyone can call this, so the totals can be gamed. They only tell LIVABLE which numbers to check first.
-- Add a rate limit in front of it before showing totals on the site or to a sponsor.
CREATE TABLE around_counts (
    day    date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
    city   text NOT NULL CHECK (city ~ '^[a-z]{2,30}$'),
    need   text NOT NULL CHECK (need ~ '^[a-z]{2,20}$'),
    number text NOT NULL CHECK (number ~ '^\+?[0-9]{3,14}$'),
    kind   text NOT NULL CHECK (kind IN ('call', 'worked', 'failed')),
    n      integer NOT NULL DEFAULT 1,
    PRIMARY KEY (day, city, need, number, kind)
);
ALTER TABLE around_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON around_counts FROM PUBLIC;

CREATE FUNCTION around_count(p_city text, p_need text, p_number text, p_kind text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
    UPDATE around_counts SET n = n + 1
     WHERE day = today AND city = p_city AND need = p_need AND number = p_number AND kind = p_kind;
    IF FOUND THEN RETURN; END IF;
    -- made-up numbers cannot fill the database: at most 1,000 different rows a day
    IF (SELECT count(*) FROM around_counts WHERE day = today) >= 1000 THEN RETURN; END IF;
    INSERT INTO around_counts (day, city, need, number, kind) VALUES (today, p_city, p_need, p_number, p_kind)
    ON CONFLICT (day, city, need, number, kind) DO UPDATE SET n = around_counts.n + 1;
END $$;
REVOKE ALL ON FUNCTION around_count(text, text, text, text) FROM PUBLIC;

DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON around_counts FROM %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION around_count(text, text, text, text) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
