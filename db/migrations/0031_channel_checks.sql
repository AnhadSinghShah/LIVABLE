-- Private: what the nightly check of the complaint channels last found (backend/scripts/check_channels.py).
-- Its own schema, which the hosted REST layer does not serve. A department whose address has gone from its official page is not emailed.
CREATE SCHEMA civic;
REVOKE ALL ON SCHEMA civic FROM PUBLIC;
CREATE TABLE civic.channel_checks (
    city   text NOT NULL,
    source text NOT NULL,
    state  text NOT NULL CHECK (state IN ('ok', 'changed', 'unreachable', 'old')),
    since  date NOT NULL,
    PRIMARY KEY (city, source)
);
ALTER TABLE civic.channel_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON civic.channel_checks FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON SCHEMA civic FROM %I', r);
            EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA civic FROM %I', r);
        END IF;
    END LOOP;
END $$;
