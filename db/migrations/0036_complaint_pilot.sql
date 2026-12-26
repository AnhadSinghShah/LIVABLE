-- The Bhopal pilot (docs/complaints.md): nothing is sent before the owner approves it, three honest end states, two "fixed" taps instead of one photo,
-- repeated votes from one connection ignored, bursts flagged, and no public figure for a place or department with under 20 complaints in the month.
ALTER TABLE civic.complaints
    ADD COLUMN approved_on date,             -- the owner looked at it; only then may it be emailed
    ADD COLUMN reopened_on date,             -- somebody reported it still open after the department marked it closed
    ADD COLUMN burst_on    date,             -- 10 or more actions within an hour, waiting for the owner to look
    ADD COLUMN reminded    smallint NOT NULL DEFAULT 0,
    ADD COLUMN reminded_on date,
    DROP CONSTRAINT complaints_status_check,
    ADD CONSTRAINT complaints_status_check CHECK (status IN ('uploading', 'registered', 'sent', 'escalated', 'closed', 'fixed', 'no_update', 'removed'));
ALTER TABLE civic.complaint_events
    DROP CONSTRAINT complaint_events_kind_check,
    ADD CONSTRAINT complaint_events_kind_check CHECK (kind IN ('registered', 'sent', 'number', 'still_open', 'dept_closed', 'reopened', 'after_photo', 'after_refused', 'fixed', 'no_update', 'removed'));

CREATE TABLE civic.fixvotes ( -- "it is fixed", from one device each; who is made as for metoo
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    who          bytea NOT NULL,
    on_day       date NOT NULL DEFAULT civic.today(),
    PRIMARY KEY (complaint_id, who)
);
CREATE TABLE civic.acts ( -- when something was done to a complaint, for one hour, to see a burst. Nothing about who.
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX acts_complaint_idx ON civic.acts (complaint_id);
ALTER TABLE civic.fixvotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE civic.acts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON civic.fixvotes, civic.acts FROM PUBLIC;

-- where a complaint that is not fixed stands
CREATE OR REPLACE FUNCTION civic.standing(c civic.complaints) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN c.closed_on IS NOT NULL AND c.reopened_on IS NULL THEN 'closed'
                WHEN c.official_to = 'cm' THEN 'escalated' WHEN c.sent_on IS NOT NULL THEN 'sent' ELSE 'registered' END
$$;
CREATE FUNCTION civic.tick(p_id bigint) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM civic.acts WHERE at < now() - interval '1 hour';
    INSERT INTO civic.acts (complaint_id) VALUES (p_id);
    IF (SELECT count(*) FROM civic.acts a WHERE a.complaint_id = p_id) >= 10 THEN UPDATE civic.complaints SET burst_on = civic.today() WHERE id = p_id; END IF;
END $$;
-- One vote from this connection on this complaint. The fourth in a day is not counted: the error undoes it. Kept until the next day, like every connection scramble.
CREATE FUNCTION civic.vote(p_code text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE used integer;
BEGIN
    INSERT INTO public.around_seen AS s (day, who, what) VALUES (civic.today(), public.around_who(civic.today()), 'vote ' || p_code)
    ON CONFLICT (day, who, what) DO UPDATE SET n = s.n + 1 RETURNING s.n INTO used;
    IF used > 3 THEN RAISE EXCEPTION 'enough'; END IF;
END $$;
-- Somebody says it is still open: earlier "fixed" taps no longer count, and a department's closing is marked as reported open again.
CREATE FUNCTION civic.open_still(p_id bigint) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM civic.fixvotes WHERE complaint_id = p_id;
    UPDATE civic.complaints SET reopened_on = civic.today() WHERE id = p_id AND closed_on IS NOT NULL AND reopened_on IS NULL;
    IF FOUND THEN PERFORM civic.log(p_id, 'reopened'); END IF;
    UPDATE civic.complaints c SET last_on = civic.today(), status = civic.standing(c) WHERE id = p_id;
END $$;

CREATE OR REPLACE VIEW public_complaints AS
SELECT c.code, c.city, c.need, CASE WHEN c.area_ok THEN c.area END AS area, c.pin, c.ward, c.zone, c.status,
       c.made_on, c.sent_on, c.closed_on, c.fixed_on, coalesce(c.fixed_on, (now() AT TIME ZONE 'Asia/Kolkata')::date) - c.made_on AS days,
       c.official_to, c.official_on, (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id)::int AS metoo,
       c.reopened_on, (SELECT count(*) FROM civic.fixvotes f WHERE f.complaint_id = c.id)::int AS fix_taps
  FROM civic.complaints c
 WHERE c.status NOT IN ('uploading', 'removed');

CREATE OR REPLACE FUNCTION complaint_say(p_code text, p_owner text, p_act text, p_no text DEFAULT NULL, p_to text DEFAULT NULL, p_on date DEFAULT NULL) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF c.owner IS DISTINCT FROM civic.scramble(p_owner) THEN RAISE EXCEPTION 'not_yours'; END IF;
    IF c.status IN ('fixed', 'removed') THEN RAISE EXCEPTION 'closed'; END IF;
    PERFORM civic.tick(c.id);
    IF p_act = 'number' THEN
        IF coalesce(p_no, '') !~ '^[A-Za-z0-9/ -]{3,40}$' OR coalesce(p_to, '') NOT IN ('dept', 'cm') OR p_on IS NULL OR p_on > civic.today() OR p_on < c.made_on - 60 THEN RAISE EXCEPTION 'bad_form'; END IF;
        UPDATE civic.complaints SET official_no = trim(p_no), official_to = p_to, official_on = p_on WHERE id = c.id;
        PERFORM civic.log(c.id, 'number', jsonb_build_object('to', p_to, 'date', p_on));
    ELSIF p_act = 'still_open' THEN
        PERFORM civic.log(c.id, 'still_open');
        PERFORM civic.open_still(c.id);
    ELSIF p_act = 'dept_closed' THEN -- the department told the reporter it is done, and the reporter says it is still open
        IF c.closed_on IS NULL THEN PERFORM civic.log(c.id, 'dept_closed', '{"by": "resident"}'); END IF;
        UPDATE civic.complaints SET closed_on = coalesce(closed_on, civic.today()) WHERE id = c.id;
        PERFORM civic.open_still(c.id);
    ELSIF p_act = 'after' THEN
        -- a new place each time, so an earlier photo is never replaced silently
        UPDATE civic.complaints SET photo_after = gen_random_uuid(), after_on = NULL, started_at = now() WHERE id = c.id RETURNING * INTO c;
        RETURN json_build_object('photo', c.photo_after || '.jpg');
    ELSIF p_act = 'after_done' THEN
        IF c.photo_after IS NULL OR NOT civic.has_photo(c.photo_after) THEN RAISE EXCEPTION 'photo_missing'; END IF;
        UPDATE civic.complaints SET after_on = civic.today() WHERE id = c.id;
        PERFORM civic.log(c.id, 'after_photo');
    ELSE RAISE EXCEPTION 'bad_form';
    END IF;
    UPDATE civic.complaints x SET last_on = civic.today(), status = civic.standing(x) WHERE id = c.id;
    RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION complaint_metoo(p_code text, p_device text) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF c.status IN ('fixed', 'removed') THEN RAISE EXCEPTION 'closed'; END IF;
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('metoo', 50);
    INSERT INTO civic.metoo (complaint_id, who) VALUES (c.id, civic.scramble(c.code || p_device)) ON CONFLICT DO NOTHING;
    IF FOUND THEN
        PERFORM civic.vote(c.code);
        PERFORM civic.tick(c.id);
        PERFORM civic.open_still(c.id);
    END IF;
    RETURN (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id);
END $$;

-- "It is fixed", without a photo. Two different devices make it resident-confirmed. Answers how many have said so.
CREATE FUNCTION complaint_fixed(p_code text, p_device text) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code); n int;
BEGIN
    IF c.status IN ('fixed', 'removed') THEN RAISE EXCEPTION 'closed'; END IF;
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM 1 FROM civic.complaints x WHERE x.id = c.id FOR UPDATE; -- two taps at once: the second waits and sees the first
    INSERT INTO civic.fixvotes (complaint_id, who) VALUES (c.id, civic.scramble(c.code || p_device)) ON CONFLICT DO NOTHING;
    IF FOUND THEN
        PERFORM civic.vote(c.code);
        PERFORM civic.tick(c.id);
        UPDATE civic.complaints SET last_on = civic.today() WHERE id = c.id;
    END IF;
    SELECT count(*) INTO n FROM civic.fixvotes f WHERE f.complaint_id = c.id;
    IF n >= 2 THEN
        UPDATE civic.complaints SET status = 'fixed', fixed_on = civic.today() WHERE id = c.id;
        PERFORM civic.log(c.id, 'fixed', '{"by": "two"}');
    END IF;
    RETURN n;
END $$;

CREATE OR REPLACE FUNCTION complaint_abuse(p_code text, p_why text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF length(coalesce(p_why, '')) NOT BETWEEN 2 AND 200 THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('abuse', 10);
    PERFORM civic.tick(c.id);
    INSERT INTO civic.reports (complaint_id, why) VALUES (c.id, civic.redact(p_why));
END $$;

-- ---------- the counts: a place or department needs 20 complaints made in the month before any figure of it leaves the database
CREATE OR REPLACE VIEW public_receipts AS
SELECT month, city, scope, scope_id, CASE WHEN scope = 'city' OR (counts->>'new')::int >= 20 THEN counts END AS counts, final, made_on FROM civic.receipts;
CREATE OR REPLACE VIEW public_receipt_changes AS
SELECT c.id, c.on_day, c.month, c.city, c.scope, c.scope_id, c.was, c.became FROM civic.receipt_changes c
 WHERE c.scope = 'city' OR EXISTS (SELECT 1 FROM civic.receipts r WHERE (r.month, r.city, r.scope, r.scope_id) = (c.month, c.city, c.scope, c.scope_id) AND (r.counts->>'new')::int >= 20);

-- ---------- the owner's desk
CREATE OR REPLACE FUNCTION complaint_admin_queue(p_code text DEFAULT NULL) RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF NOT public.complaint_admin() THEN RAISE EXCEPTION 'not_admin'; END IF;
    RETURN (WITH q AS (
        SELECT c.*, (SELECT coalesce(json_agg(json_build_object('why', r.why, 'on', r.on_day) ORDER BY r.id), '[]') FROM civic.reports r WHERE r.complaint_id = c.id AND NOT r.done) AS reports
          FROM civic.complaints c WHERE c.status NOT IN ('uploading', 'removed')
    ), w AS ( -- needs a decision now
        SELECT q.*, (q.approved_on IS NULL AND q.hold IS DISTINCT FROM 'held by you' AND q.emptied_on IS NULL AND q.status <> 'fixed'
                     OR q.after_on IS NOT NULL AND q.status <> 'fixed' OR q.burst_on IS NOT NULL OR json_array_length(q.reports) > 0) AS waits FROM q
    )
    SELECT json_build_object(
        'waiting', (SELECT count(*) FROM w WHERE w.waits),
        'held', (SELECT count(*) FROM w WHERE w.hold = 'held by you' AND w.status <> 'fixed'),
        'channels', (SELECT coalesce(json_agg(json_build_object('city', k.city, 'source', k.source, 'state', k.state, 'since', k.since) ORDER BY k.since), '[]') FROM civic.channel_checks k WHERE k.state <> 'ok'),
        'complaints', (SELECT coalesce(json_agg(json_build_object('code', c.code, 'city', c.city, 'need', c.need, 'what', c.what, 'name', c.name, 'area', c.area, 'area_ok', c.area_ok, 'pin', c.pin, 'ward', c.ward, 'zone', c.zone,
                'status', c.status, 'hold', c.hold, 'approved_on', c.approved_on, 'burst_on', c.burst_on, 'made_on', c.made_on, 'sent_on', c.sent_on, 'closed_on', c.closed_on, 'after_on', c.after_on,
                'official_no', c.official_no, 'emptied_on', c.emptied_on, 'photo', c.photo || '.jpg', 'place', c.photo_place || '.jpg', 'after', CASE WHEN c.after_on IS NOT NULL THEN c.photo_after || '.jpg' END,
                'metoo', (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id), 'fix_taps', (SELECT count(*) FROM civic.fixvotes f WHERE f.complaint_id = c.id), 'reports', c.reports) ORDER BY c.made_on, c.id), '[]')
              FROM (SELECT * FROM w WHERE CASE p_code WHEN 'HELD' THEN w.hold = 'held by you' AND w.status <> 'fixed' ELSE CASE WHEN p_code IS NULL THEN w.waits ELSE w.code = upper(trim(p_code)) END END
                     ORDER BY w.made_on, w.id LIMIT 100) c)));
END $$;

CREATE OR REPLACE FUNCTION complaint_admin_do(p_code text, p_act text, p_note text DEFAULT NULL, p_to text DEFAULT NULL, p_on date DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints; v_area text;
BEGIN
    IF NOT public.complaint_admin() THEN RAISE EXCEPTION 'not_admin'; END IF;
    SELECT * INTO c FROM civic.complaints x WHERE x.code = p_code AND x.status <> 'uploading' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    IF p_act = 'checked' THEN -- abuse reports and a burst, looked at
        UPDATE civic.reports SET done = true WHERE complaint_id = c.id;
        UPDATE civic.complaints SET burst_on = NULL WHERE id = c.id;
        DELETE FROM civic.acts WHERE complaint_id = c.id;
        RETURN;
    END IF;
    IF c.status = 'removed' THEN RAISE EXCEPTION 'closed'; END IF;
    IF p_act = 'remove' THEN
        -- shown to the public on the tracking page, so it is one of the page's fixed reasons and never free text
        IF coalesce(p_note, '') NOT IN ('false', 'same', 'private', 'abuse', 'not_civic') THEN RAISE EXCEPTION 'bad_form'; END IF;
        UPDATE civic.complaints SET status = 'removed', hold = NULL WHERE id = c.id;
        UPDATE civic.reports SET done = true WHERE complaint_id = c.id;
        PERFORM civic.log(c.id, 'removed', jsonb_build_object('reason', p_note));
        RETURN;
    END IF;
    IF p_act = 'not_fixed' THEN -- "fixed" taps that were not honest
        IF c.status <> 'fixed' THEN RAISE EXCEPTION 'bad_form'; END IF;
        DELETE FROM civic.fixvotes WHERE complaint_id = c.id;
        DELETE FROM civic.complaint_events WHERE complaint_id = c.id AND kind = 'fixed';
        UPDATE civic.complaints x SET fixed_on = NULL, photo_after = NULL, after_on = NULL, last_on = civic.today(), status = civic.standing(x) WHERE id = c.id;
        RETURN;
    END IF;
    IF c.status = 'fixed' THEN RAISE EXCEPTION 'closed'; END IF;
    CASE p_act
        WHEN 'approve' THEN UPDATE civic.complaints SET approved_on = civic.today(), hold = NULL WHERE id = c.id;
        WHEN 'hold' THEN UPDATE civic.complaints SET approved_on = NULL, hold = 'held by you' WHERE id = c.id;
        WHEN 'area' THEN -- p_note: the name to show, as typed or corrected by the owner
            v_area := civic.redact(p_note);
            IF length(coalesce(v_area, '')) NOT BETWEEN 2 AND 60 THEN RAISE EXCEPTION 'bad_form'; END IF;
            INSERT INTO civic.areas (city, area) VALUES (c.city, lower(v_area)) ON CONFLICT DO NOTHING;
            UPDATE civic.complaints SET area = v_area WHERE id = c.id;
            UPDATE civic.complaints SET area_ok = true WHERE city = c.city AND lower(area) = lower(v_area);
        WHEN 'fixed' THEN
            IF c.after_on IS NULL THEN RAISE EXCEPTION 'photo_missing'; END IF;
            UPDATE civic.complaints SET status = 'fixed', fixed_on = c.after_on, hold = NULL WHERE id = c.id;
            PERFORM civic.log(c.id, 'fixed', '{"by": "photo"}');
        WHEN 'refuse' THEN
            IF c.after_on IS NULL THEN RAISE EXCEPTION 'photo_missing'; END IF;
            UPDATE civic.complaints SET photo_after = NULL, after_on = NULL WHERE id = c.id;
            PERFORM civic.log(c.id, 'after_refused');
        WHEN 'dept_closed' THEN
            IF p_on IS NULL OR p_on NOT BETWEEN c.made_on AND civic.today() THEN RAISE EXCEPTION 'bad_form'; END IF;
            UPDATE civic.complaints x SET closed_on = p_on, reopened_on = NULL, last_on = civic.today() WHERE id = c.id;
            PERFORM civic.log(c.id, 'dept_closed', jsonb_build_object('by', 'dept', 'date', p_on));
            -- typed in late, and somebody has reported it open since that day
            IF EXISTS (SELECT 1 FROM civic.metoo m WHERE m.complaint_id = c.id AND m.on_day > p_on)
               OR EXISTS (SELECT 1 FROM civic.complaint_events e WHERE e.complaint_id = c.id AND e.kind = 'still_open' AND e.on_day > p_on) THEN PERFORM civic.open_still(c.id); END IF;
            UPDATE civic.complaints x SET status = civic.standing(x) WHERE id = c.id;
        WHEN 'number' THEN
            IF coalesce(p_note, '') !~ '^[A-Za-z0-9/ -]{3,40}$' OR coalesce(p_to, '') NOT IN ('dept', 'cm') OR p_on IS NULL OR p_on NOT BETWEEN c.made_on AND civic.today() THEN RAISE EXCEPTION 'bad_form'; END IF;
            UPDATE civic.complaints SET official_no = trim(p_note), official_to = p_to, official_on = p_on, last_on = civic.today() WHERE id = c.id;
            UPDATE civic.complaints x SET status = civic.standing(x) WHERE id = c.id;
            PERFORM civic.log(c.id, 'number', jsonb_build_object('to', p_to, 'date', p_on));
        ELSE RAISE EXCEPTION 'bad_form';
    END CASE;
END $$;

DO $$
DECLARE r text;
BEGIN
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA civic FROM PUBLIC;
    REVOKE ALL ON FUNCTION complaint_fixed(text, text) FROM PUBLIC;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA civic FROM ' || r;
            EXECUTE 'GRANT EXECUTE ON FUNCTION complaint_fixed(text, text) TO ' || r;
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
