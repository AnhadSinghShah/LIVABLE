-- Around: one connection can add only a little to the counts, so one person or script cannot fake them (2026-12-23).
-- Each connection may count at most 3 times a day for one number and kind, and 20 times a day in all. Anything over is dropped silently.
-- A few, not one, because many homes and phones in India share an address.
-- The address itself is never stored: only a scrambled form, made with a random value that changes every day. Both are deleted by the
-- first count of a later day, so two days can never be linked. The totals in around_counts say nothing about connections, as before.
-- cf-connecting-ip is set by Cloudflare in front of Supabase. The first entry of x-forwarded-for is whatever the caller typed, so only
-- the last one, added by the proxy, is used when the first header is missing. With neither, all such callers share one allowance.
-- shortcut: many addresses (a botnet, paid proxies) still get through; look at sudden jumps before showing a total to a sponsor.
CREATE TABLE around_salt (day date PRIMARY KEY, salt uuid NOT NULL DEFAULT gen_random_uuid());
CREATE TABLE around_seen (
    day    date NOT NULL,
    who    bytea NOT NULL,
    what   text NOT NULL, -- '*' for the day's total, else number and kind
    n      integer NOT NULL DEFAULT 1,
    PRIMARY KEY (day, who, what)
);
ALTER TABLE around_salt ENABLE ROW LEVEL SECURITY;
ALTER TABLE around_seen ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON around_salt, around_seen FROM PUBLIC;

-- true while this connection may still count p_what today
CREATE FUNCTION around_allow(p_day date, p_what text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    h    json := nullif(current_setting('request.headers', true), '')::json;
    addr text := trim(coalesce(h->>'cf-connecting-ip', regexp_replace(h->>'x-forwarded-for', '^.*,', ''), ''));
    me   bytea;
    used integer;
BEGIN
    -- one home or phone holds a whole IPv6 /64, so it counts as one connection
    BEGIN
        IF family(addr::inet) = 6 THEN addr := network(set_masklen(addr::inet, 64))::text; END IF;
    EXCEPTION WHEN invalid_text_representation THEN addr := ''; -- not an address
    END;
    DELETE FROM around_seen WHERE day < p_day;
    DELETE FROM around_salt WHERE day < p_day;
    INSERT INTO around_salt (day) VALUES (p_day) ON CONFLICT DO NOTHING;
    SELECT sha256(convert_to(s.salt || addr, 'UTF8')) INTO me FROM around_salt s WHERE s.day = p_day;
    -- the total comes first: its row lock makes a burst from one connection wait in line
    INSERT INTO around_seen AS s (day, who, what) VALUES (p_day, me, '*')
    ON CONFLICT (day, who, what) DO UPDATE SET n = s.n + 1 RETURNING s.n INTO used;
    IF used > 20 THEN RETURN false; END IF;
    INSERT INTO around_seen AS s (day, who, what) VALUES (p_day, me, p_what)
    ON CONFLICT (day, who, what) DO UPDATE SET n = s.n + 1 RETURNING s.n INTO used;
    RETURN used <= 3;
END $$;
REVOKE ALL ON FUNCTION around_allow(date, text) FROM PUBLIC;

-- as in 0022, with the allowance checked first
CREATE OR REPLACE FUNCTION around_count(p_city text, p_need text, p_number text, p_kind text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
    IF NOT around_allow(today, left(p_number, 15) || ' ' || left(p_kind, 6)) THEN RETURN; END IF;
    UPDATE around_counts SET n = n + 1
     WHERE day = today AND city = p_city AND need = p_need AND number = p_number AND kind = p_kind;
    IF FOUND THEN RETURN; END IF;
    -- made-up numbers cannot fill the database: at most 1,000 different rows a day
    IF (SELECT count(*) FROM around_counts WHERE day = today) >= 1000 THEN RETURN; END IF;
    INSERT INTO around_counts (day, city, need, number, kind) VALUES (today, p_city, p_need, p_number, p_kind)
    ON CONFLICT (day, city, need, number, kind) DO UPDATE SET n = around_counts.n + 1;
END $$;

-- Supabase grants new tables and functions to its public roles by default
DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON around_salt, around_seen FROM %I', r);
            EXECUTE format('REVOKE ALL ON FUNCTION around_allow(date, text) FROM %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
