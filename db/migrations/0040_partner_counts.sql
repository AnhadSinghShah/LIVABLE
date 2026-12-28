-- Paid spaces: how often a partner's space was shown and its buttons tapped, as daily totals (2026-12-29). The partner's own row is in frontend/nearme-ads.js.
-- No visitor, device, address, time, search or typed text, so a partner can be given totals and nothing else.
-- The places are a fixed list: an emergency or the hospital answer cannot be counted, because it cannot be sold.
-- There is no "lead" kind. The National Medical Commission's guidelines of 6 October 2026 (8.1 vii, viii) bar paying by the patient, and a callback
-- would hand a person's health need to a business. These totals show a partner what a fixed fee bought; they are never a price per tap.
-- Limits: one connection counts 3 times a day for one partner, place and kind. It does not use around_allow's daily total of 20, so an ad on the
-- screen never uses up a person's "Did the call work?".
-- shortcut: many addresses still get through, as in 0025; look at sudden jumps before a report goes to a partner.
CREATE TABLE partner_counts (
    day     date NOT NULL,
    partner text NOT NULL CHECK (partner ~ '^[a-z0-9-]{3,40}$'),
    place   text NOT NULL CHECK (place IN ('home', 'area', 'water', 'power', 'sewage', 'planned_care')),
    kind    text NOT NULL CHECK (kind IN ('shown', 'call', 'link', 'directions')),
    n       integer NOT NULL DEFAULT 1,
    PRIMARY KEY (day, partner, place, kind)
);
ALTER TABLE partner_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON partner_counts FROM PUBLIC;

CREATE FUNCTION partner_count(p_partner text, p_place text, p_kind text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE today date := (now() AT TIME ZONE 'Asia/Kolkata')::date; used integer;
BEGIN
    -- made-up partners cannot fill the database
    IF NOT EXISTS (SELECT 1 FROM partner_counts c WHERE (c.day, c.partner, c.place, c.kind) = (today, p_partner, p_place, p_kind))
       AND (SELECT count(*) FROM partner_counts c WHERE c.day = today) >= 200 THEN RETURN; END IF;
    INSERT INTO around_seen AS s (day, who, what) VALUES (today, around_who(today), concat_ws(' ', 'ad', p_partner, p_place, p_kind))
    ON CONFLICT (day, who, what) DO UPDATE SET n = s.n + 1 RETURNING s.n INTO used;
    IF used > 3 THEN RETURN; END IF;
    INSERT INTO partner_counts AS c (day, partner, place, kind) VALUES (today, p_partner, p_place, p_kind)
    ON CONFLICT (day, partner, place, kind) DO UPDATE SET n = c.n + 1;
END $$;

DO $$
DECLARE r text;
BEGIN
    REVOKE ALL ON FUNCTION partner_count(text, text, text) FROM PUBLIC;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON partner_counts FROM %I', r);
            EXECUTE format('GRANT EXECUTE ON FUNCTION partner_count(text, text, text) TO %I', r);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
