-- Around: does it answer, and do people come back (2026-12-23).
-- One row per day, city and kind, holding only a total. No visitor, device, address, time, ward or typed text.
--   answered / missed: a typed search that ended, or did not end, in an official contact.
--   first / back: a phone got its first answer; a phone got another on a later day within 30 days.
-- The phone itself remembers the date of its first answer; the database cannot link two totals.
-- shortcut: anyone can call this, so the totals can be gamed. The site says so beside the published rate.
-- Add a rate limit in front of it before a sponsor pays by these numbers.
CREATE TABLE around_use (
    day  date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
    city text NOT NULL CHECK (city IN ('bhopal', 'dehradun', 'delhi', 'mumbai', 'bengaluru', 'lucknow')),
    kind text NOT NULL CHECK (kind IN ('answered', 'missed', 'first', 'back')),
    n    integer NOT NULL DEFAULT 1,
    PRIMARY KEY (day, city, kind)
);
ALTER TABLE around_use ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON around_use FROM PUBLIC;

CREATE FUNCTION around_use_add(p_city text, p_kind text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    INSERT INTO around_use (city, kind) VALUES (p_city, p_kind)
    ON CONFLICT (day, city, kind) DO UPDATE SET n = around_use.n + 1;
$$;
REVOKE ALL ON FUNCTION around_use_add(text, text) FROM PUBLIC;

-- The published answer rate: the last 28 days, and nothing at all below 100 searches.
CREATE FUNCTION around_rate(p_city text) RETURNS TABLE (answered bigint, searches bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT coalesce(sum(u.n) FILTER (WHERE u.kind = 'answered'), 0), sum(u.n)
      FROM around_use u
     WHERE u.city = p_city AND u.kind IN ('answered', 'missed')
       AND u.day > (now() AT TIME ZONE 'Asia/Kolkata')::date - 28
    HAVING sum(u.n) >= 100;
$$;
REVOKE ALL ON FUNCTION around_rate(text) FROM PUBLIC;

DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON around_use FROM %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION around_use_add(text, text) TO %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION around_rate(text) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
