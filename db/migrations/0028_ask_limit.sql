-- Ask Liv: at most 30 AI answers a day for one connection (2026-12-24).
-- The Worker sends a scrambled value made from the connection's address, the day and a secret this database does not have. The address
-- is never sent here. Rows are deleted by the first question of a later day. No question, answer, time or ward is stored.
-- shortcut: anyone can call this with made-up values. That can only use up the day's 20,000 rows, which stops AI answers until midnight
-- and never costs money. Put a shared secret in front of it if that happens. The bill itself is capped by the spend limit in the AI account.
CREATE TABLE ask_seen (
    day date NOT NULL,
    who bytea NOT NULL CHECK (length(who) = 32),
    n   integer NOT NULL DEFAULT 1,
    PRIMARY KEY (day, who)
);
ALTER TABLE ask_seen ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ask_seen FROM PUBLIC;

CREATE FUNCTION ask_allow(p_who text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
    used  integer;
BEGIN
    IF p_who IS NULL OR p_who !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
    DELETE FROM ask_seen WHERE day < today;
    UPDATE ask_seen SET n = n + 1 WHERE day = today AND who = decode(p_who, 'hex') RETURNING n INTO used;
    IF used IS NOT NULL THEN RETURN used <= 30; END IF;
    IF (SELECT count(*) FROM ask_seen WHERE day = today) >= 20000 THEN RETURN false; END IF;
    INSERT INTO ask_seen AS s (day, who) VALUES (today, decode(p_who, 'hex'))
    ON CONFLICT (day, who) DO UPDATE SET n = s.n + 1;
    RETURN true;
END $$;
REVOKE ALL ON FUNCTION ask_allow(text) FROM PUBLIC;

DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON ask_seen FROM %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION ask_allow(text) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
