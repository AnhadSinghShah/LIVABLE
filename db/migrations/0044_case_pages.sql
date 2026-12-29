-- Public case pages (docs/complaints.md): photos shown only when the reporter agrees and the owner has looked, one photo is enough, a fixed case can be reopened,
-- the messages people send while a case waits, corrections from readers, an audit log, daily totals without anything about who, and the weekly scorecard.
ALTER TABLE civic.complaints
    ALTER COLUMN photo_place DROP NOT NULL,  -- a second photo helps, but is not asked for
    ADD COLUMN show_on     date,             -- the reporter agreed that the photos may be shown on the public page
    ADD COLUMN photos_ok   date,             -- the owner looked at them for faces, number plates and house numbers
    ADD COLUMN pub_before  uuid,             -- the public copies, made by livable/civic/publish.py under new random names
    ADD COLUMN pub_after   uuid,
    ADD COLUMN card        text,             -- the picture WhatsApp shows with a link: words only
    ADD COLUMN photo_still uuid,             -- "still not fixed", with a photo
    ADD COLUMN still_on    date;

CREATE TABLE civic.openvotes ( -- "it is not fixed after all", from one device each; who is made as for metoo
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    who          bytea NOT NULL,
    on_day       date NOT NULL DEFAULT civic.today(),
    PRIMARY KEY (complaint_id, who)
);
CREATE TABLE civic.steps ( -- "I sent this message": the resident's word, never LIVABLE's. The step is its day on the ladder (frontend/ladder.js)
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    step         int NOT NULL CHECK (step IN (0, 3, 7, 15, 21, 30)),
    who          bytea NOT NULL,
    on_day       date NOT NULL DEFAULT civic.today(),
    PRIMARY KEY (complaint_id, step, who)
);
CREATE TABLE civic.corrections ( -- from the form on /corrections; only the owner reads them
    id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    on_day   date NOT NULL DEFAULT civic.today(),
    page     text NOT NULL,
    what     text NOT NULL,
    reply_to text,                           -- only if typed; removed when the owner is done with it
    done     boolean NOT NULL DEFAULT false
);
CREATE TABLE civic.audit ( -- every change of state, and by which side. No name, address or device
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at           timestamptz NOT NULL DEFAULT now(),
    complaint_id bigint NOT NULL REFERENCES civic.complaints ON DELETE CASCADE,
    side         text NOT NULL,              -- owner (the desk), resident (the website) or job (the evening and night runs)
    field        text NOT NULL,
    was          text,
    became       text
);
CREATE INDEX audit_complaint_idx ON civic.audit (complaint_id);
CREATE TABLE civic.tally ( -- daily totals; nothing about who
    day    date NOT NULL,
    what   text NOT NULL,
    source text NOT NULL,
    n      int  NOT NULL DEFAULT 1,
    PRIMARY KEY (day, what, source)
);
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['openvotes', 'steps', 'corrections', 'audit', 'tally'] LOOP
        EXECUTE format('ALTER TABLE civic.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('REVOKE ALL ON civic.%I FROM PUBLIC', t);
    END LOOP;
END $$;

CREATE FUNCTION civic.write_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE k text; o jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE '{}' END; w jsonb := to_jsonb(NEW);
        v_side text := CASE WHEN public.complaint_admin() THEN 'owner' WHEN nullif(current_setting('request.headers', true), '') IS NOT NULL THEN 'resident' ELSE 'job' END;
BEGIN
    IF NEW.status = 'uploading' THEN RETURN NULL; END IF;
    FOREACH k IN ARRAY ARRAY['status', 'hold', 'approved_on', 'official_to', 'official_on', 'closed_on', 'reopened_on', 'after_on', 'still_on', 'fixed_on', 'show_on', 'photos_ok', 'burst_on', 'emptied_on'] LOOP
        IF o->>k IS DISTINCT FROM w->>k THEN INSERT INTO civic.audit (complaint_id, side, field, was, became) VALUES (NEW.id, v_side, k, o->>k, w->>k); END IF;
    END LOOP;
    RETURN NULL;
END $$;
CREATE TRIGGER write_audit AFTER INSERT OR UPDATE ON civic.complaints FOR EACH ROW EXECUTE FUNCTION civic.write_audit();

-- ---------- sending a complaint: as in 0037, with p_show. One photo is enough
DROP FUNCTION complaint_new(text, text, text, text, text, text, text, int, int, text, text);
CREATE FUNCTION complaint_new(p_city text, p_need text, p_what text, p_area text, p_pin text, p_device text, p_look text,
                              p_ward int DEFAULT NULL, p_zone int DEFAULT NULL, p_name text DEFAULT NULL, p_human text DEFAULT NULL,
                              p_show boolean DEFAULT false) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE
    abc    text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    secret text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    v_look bit(64); v_code text; rnd bytea; c civic.complaints;
    v_what text := civic.redact(p_what); v_area text := civic.redact(p_area); v_name text := nullif(civic.redact(p_name), '');
BEGIN
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 OR coalesce(p_look, '') !~ '^[0-9a-f]{16}$' OR length(coalesce(v_what, '')) NOT BETWEEN 3 AND 140
       OR length(coalesce(v_area, '')) NOT BETWEEN 2 AND 60 OR length(v_name) > 60 THEN RAISE EXCEPTION 'bad_form'; END IF;
    IF EXISTS (SELECT 1 FROM civic.phones f WHERE f.who = civic.scramble(p_device) AND f.on_day > civic.today() - 3) THEN RAISE EXCEPTION 'too_soon'; END IF;
    PERFORM civic.cap('complaint', 50);
    v_look := ('x' || p_look)::bit(64);
    -- the same picture, even after another resize: at most 5 of its 64 marks differ
    IF EXISTS (SELECT 1 FROM civic.complaints x WHERE x.status NOT IN ('uploading', 'removed') AND x.made_on > civic.today() - 90
               AND bit_count(x.look # v_look) <= 5) THEN RAISE EXCEPTION 'same_photo'; END IF;
    PERFORM civic.human(p_human); -- last, so a form that would be refused anyway never waits for Cloudflare
    LOOP
        rnd := uuid_send(gen_random_uuid());
        SELECT CASE p_city WHEN 'bhopal' THEN 'LIV-BPL-' WHEN 'dehradun' THEN 'LIV-DDN-' END || string_agg(substr(abc, get_byte(rnd, i) % 31 + 1, 1), '')
          INTO v_code FROM generate_series(0, 5) i;
        EXIT WHEN NOT EXISTS (SELECT 1 FROM civic.complaints x WHERE x.code = v_code);
    END LOOP;
    INSERT INTO civic.complaints (code, owner, city, need, what, area, area_ok, pin, ward, zone, name, look, hold, show_on)
    VALUES (v_code, civic.scramble(secret), p_city, p_need, v_what, v_area,
            EXISTS (SELECT 1 FROM civic.areas a WHERE a.city = p_city AND a.area = lower(v_area)),
            p_pin, p_ward, p_zone, v_name, v_look, civic.doubt(v_what || ' ' || v_area),
            CASE WHEN p_show THEN civic.today() END)
    RETURNING * INTO c;
    RETURN json_build_object('code', c.code, 'owner', secret, 'photo', c.photo || '.jpg', 'place', c.photo_place || '.jpg');
EXCEPTION WHEN check_violation OR not_null_violation THEN RAISE EXCEPTION 'bad_form';
END $$;
CREATE OR REPLACE FUNCTION complaint_done(p_code text, p_owner text, p_device text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints;
BEGIN
    SELECT * INTO c FROM civic.complaints x WHERE x.code = p_code AND x.owner = civic.scramble(p_owner) AND x.status = 'uploading' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    IF NOT civic.has_photo(c.photo) THEN RAISE EXCEPTION 'photo_missing'; END IF;
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 THEN RAISE EXCEPTION 'bad_form'; END IF;
    INSERT INTO civic.phones AS f (who, on_day) VALUES (civic.scramble(p_device), civic.today())
    ON CONFLICT (who) DO UPDATE SET on_day = excluded.on_day WHERE f.on_day <= civic.today() - 3;
    IF NOT FOUND THEN RAISE EXCEPTION 'too_soon'; END IF;
    UPDATE civic.complaints SET status = 'registered', made_on = civic.today(), last_on = civic.today(),
           photo_place = CASE WHEN civic.has_photo(c.photo_place) THEN c.photo_place END WHERE id = c.id;
    PERFORM civic.log(c.id, 'registered');
END $$;
CREATE OR REPLACE FUNCTION complaint_upload_ok(p_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
    SELECT EXISTS (SELECT 1 FROM civic.complaints c WHERE c.started_at > now() - interval '30 minutes'
        AND (c.status = 'uploading' AND p_name IN (c.photo || '.jpg', c.photo_place || '.jpg')
             OR c.status NOT IN ('uploading', 'fixed', 'removed') AND (c.after_on IS NULL AND p_name = c.photo_after || '.jpg' OR c.still_on IS NULL AND p_name = c.photo_still || '.jpg')))
$$;

-- ---------- what anyone may read: as in 0036, with the public copies of the photos, the share picture and how many said they wrote to an office
CREATE OR REPLACE VIEW public_complaints AS
SELECT c.code, c.city, c.need, CASE WHEN c.area_ok THEN c.area END AS area, c.pin, c.ward, c.zone, c.status,
       c.made_on, c.sent_on, c.closed_on, c.fixed_on, coalesce(c.fixed_on, (now() AT TIME ZONE 'Asia/Kolkata')::date) - c.made_on AS days,
       c.official_to, c.official_on, (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id)::int AS metoo,
       c.reopened_on, (SELECT count(*) FROM civic.fixvotes f WHERE f.complaint_id = c.id)::int AS fix_taps,
       CASE WHEN c.photos_ok IS NOT NULL THEN c.pub_before END AS before_pic, CASE WHEN c.photos_ok IS NOT NULL AND c.status = 'fixed' THEN c.pub_after END AS after_pic,
       c.card, (SELECT count(*) FROM civic.steps s WHERE s.complaint_id = c.id)::int AS messages
  FROM civic.complaints c
 WHERE c.status NOT IN ('uploading', 'removed');

CREATE OR REPLACE FUNCTION complaint_track(p_code text, p_owner text DEFAULT NULL) RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code); mine boolean := coalesce(c.owner = civic.scramble(p_owner), false);
BEGIN
    IF c.status = 'removed' THEN
        RETURN json_build_object('code', c.code, 'status', c.status, 'events',
            (SELECT json_agg(json_build_object('on', e.on_day, 'kind', e.kind, 'note', e.note)) FROM civic.complaint_events e WHERE e.complaint_id = c.id AND e.kind = 'removed'));
    END IF;
    RETURN (SELECT to_jsonb(v) FROM public.public_complaints v WHERE v.code = c.code) || jsonb_build_object(
        'mine', mine, 'after_on', CASE WHEN c.status <> 'fixed' THEN c.after_on END, 'still_on', c.still_on,
        'agreed', CASE WHEN mine THEN c.show_on IS NOT NULL END,
        'open_taps', (SELECT count(*) FROM civic.openvotes o WHERE o.complaint_id = c.id),
        'official_no', CASE WHEN mine THEN c.official_no WHEN length(c.official_no) > 6 THEN '…' || right(c.official_no, 3) WHEN c.official_no IS NOT NULL THEN '…' END,
        'steps', (SELECT coalesce(jsonb_agg(jsonb_build_object('step', s.step, 'on', s.on_day, 'n', s.n) ORDER BY s.step), '[]') FROM (SELECT x.step, min(x.on_day) AS on_day, count(*) AS n FROM civic.steps x WHERE x.complaint_id = c.id GROUP BY 1) s),
        'events', (SELECT jsonb_agg(jsonb_build_object('on', e.on_day, 'kind', e.kind, 'note', e.note) ORDER BY e.on_day, e.id) FROM civic.complaint_events e WHERE e.complaint_id = c.id));
END $$;

CREATE OR REPLACE FUNCTION complaint_say(p_code text, p_owner text, p_act text, p_no text DEFAULT NULL, p_to text DEFAULT NULL, p_on date DEFAULT NULL) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF c.owner IS DISTINCT FROM civic.scramble(p_owner) THEN RAISE EXCEPTION 'not_yours'; END IF;
    IF c.status = 'removed' THEN RAISE EXCEPTION 'closed'; END IF;
    IF p_act IN ('show', 'hide') THEN -- the reporter lets the photos be shown, or takes that back; the hourly job then deletes the public copies
        UPDATE civic.complaints SET show_on = CASE WHEN p_act = 'show' THEN civic.today() END, photos_ok = NULL, pub_before = NULL, pub_after = NULL WHERE id = c.id;
        RETURN NULL;
    END IF;
    IF c.status = 'fixed' THEN RAISE EXCEPTION 'closed'; END IF;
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
    ELSIF p_act = 'still' THEN -- "still not fixed", with a photo
        UPDATE civic.complaints SET photo_still = gen_random_uuid(), still_on = NULL, started_at = now() WHERE id = c.id RETURNING * INTO c;
        RETURN json_build_object('photo', c.photo_still || '.jpg');
    ELSIF p_act = 'still_done' THEN
        IF c.photo_still IS NULL OR NOT civic.has_photo(c.photo_still) THEN RAISE EXCEPTION 'photo_missing'; END IF;
        UPDATE civic.complaints SET still_on = civic.today() WHERE id = c.id;
        PERFORM civic.log(c.id, 'still_open', '{"photo": true}');
        PERFORM civic.open_still(c.id);
    ELSE RAISE EXCEPTION 'bad_form';
    END IF;
    UPDATE civic.complaints x SET last_on = civic.today(), status = civic.standing(x) WHERE id = c.id;
    RETURN NULL;
END $$;

-- "I sent it": somebody opened a ready message for one step of the ladder and says they sent it. Answers how many have, for that step.
CREATE FUNCTION complaint_step(p_code text, p_device text, p_step int) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF c.status IN ('fixed', 'removed') THEN RAISE EXCEPTION 'closed'; END IF;
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 OR p_step > civic.today() - c.made_on THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('step', 50);
    INSERT INTO civic.steps (complaint_id, step, who) VALUES (c.id, p_step, civic.scramble(c.code || p_device)) ON CONFLICT DO NOTHING;
    IF FOUND THEN
        PERFORM civic.tick(c.id);
        UPDATE civic.complaints x SET last_on = civic.today(), status = civic.standing(x) WHERE id = c.id;
    END IF;
    RETURN (SELECT count(*) FROM civic.steps s WHERE s.complaint_id = c.id AND s.step = p_step);
EXCEPTION WHEN check_violation OR not_null_violation THEN RAISE EXCEPTION 'bad_form';
END $$;

-- "It is not fixed after all", within 60 days. The reporter's phone alone reopens it; otherwise two devices, as for "fixed". Answers whether it is open again.
CREATE FUNCTION complaint_reopen(p_code text, p_device text, p_owner text DEFAULT NULL) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints := civic.find(p_code);
BEGIN
    IF c.status <> 'fixed' OR c.fixed_on < civic.today() - 60 OR c.emptied_on IS NOT NULL THEN RAISE EXCEPTION 'closed'; END IF;
    IF length(coalesce(p_device, '')) NOT BETWEEN 32 AND 80 THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM 1 FROM civic.complaints x WHERE x.id = c.id FOR UPDATE;
    INSERT INTO civic.openvotes (complaint_id, who) VALUES (c.id, civic.scramble(c.code || p_device)) ON CONFLICT DO NOTHING;
    IF FOUND THEN PERFORM civic.vote(c.code); PERFORM civic.tick(c.id); END IF;
    IF c.owner IS DISTINCT FROM civic.scramble(p_owner) AND (SELECT count(*) FROM civic.openvotes o WHERE o.complaint_id = c.id) < 2 THEN RETURN false; END IF;
    DELETE FROM civic.openvotes WHERE complaint_id = c.id;
    DELETE FROM civic.fixvotes WHERE complaint_id = c.id;
    UPDATE civic.complaints SET fixed_on = NULL, photo_after = NULL, after_on = NULL, pub_after = NULL, reopened_on = civic.today() WHERE id = c.id;
    UPDATE civic.complaints x SET last_on = civic.today(), status = civic.standing(x) WHERE id = c.id;
    PERFORM civic.log(c.id, 'reopened', '{"after": "fixed"}');
    RETURN true;
END $$;

-- ---------- a reader's correction, or a question about privacy
CREATE FUNCTION correction_new(p_page text, p_what text, p_reply text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF length(coalesce(p_page, '')) NOT BETWEEN 1 AND 200 OR length(coalesce(p_what, '')) NOT BETWEEN 5 AND 1000 OR length(p_reply) > 120 THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('correction', 5);
    INSERT INTO civic.corrections (page, what, reply_to) VALUES (p_page, p_what, nullif(trim(p_reply), ''));
END $$;
CREATE FUNCTION correction_done(p_id bigint) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF NOT public.complaint_admin() THEN RAISE EXCEPTION 'not_admin'; END IF;
    UPDATE civic.corrections SET done = true, reply_to = NULL WHERE id = p_id;
END $$;

-- ---------- counting without watching: one is added to a day's total
CREATE FUNCTION fixit_tally(p_what text, p_source text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF p_what NOT IN ('home', 'start', 'photo', 'check', 'near', 'sent', 'joined', 'share', 'message') OR p_what IS NULL
       OR p_source NOT IN ('whatsapp', 'google', 'instagram', 'facebook', 'x', 'site', 'direct', 'other') OR p_source IS NULL THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('tally', 60);
    INSERT INTO civic.tally AS t (day, what, source) VALUES (civic.today(), p_what, p_source) ON CONFLICT (day, what, source) DO UPDATE SET n = t.n + 1;
END $$;

-- The public scorecard, worked out now from the complaints themselves. A place appears under "repeat" from 3 complaints of one kind in one PIN code within 90 days.
-- Figures for departments and wards stay in public_receipts, which shows none under 20 complaints a month.
CREATE FUNCTION fixit_scorecard(p_city text DEFAULT 'bhopal') RETURNS json LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
    WITH c AS (SELECT * FROM civic.complaints x WHERE x.city = p_city AND x.status NOT IN ('uploading', 'removed')),
         k AS (SELECT date_trunc('week', civic.today())::date - 7 * i AS mon FROM generate_series(0, 7) i),
         o AS (SELECT v.* FROM public.public_complaints v WHERE v.city = p_city AND v.status <> 'fixed' ORDER BY v.made_on, v.code LIMIT 1)
    SELECT json_build_object(
        'on', civic.today(),
        'cases', (SELECT count(*) FROM c),
        'open', (SELECT count(*) FROM c WHERE c.status <> 'fixed'),
        'fixed', (SELECT count(*) FROM c WHERE c.status = 'fixed'),
        'official', (SELECT count(*) FROM c WHERE c.official_on IS NOT NULL),
        'reopened', (SELECT count(*) FROM c WHERE c.reopened_on IS NOT NULL),
        'joined', (SELECT count(*) FROM civic.metoo m JOIN c ON c.id = m.complaint_id),
        'median_days', (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY c.fixed_on - c.made_on) FROM c WHERE c.status = 'fixed'),
        'oldest', (SELECT json_build_object('code', o.code, 'need', o.need, 'area', o.area, 'pin', o.pin, 'ward', o.ward, 'made_on', o.made_on, 'days', o.days, 'metoo', o.metoo) FROM o),
        'weeks', (SELECT json_agg(json_build_object('from', k.mon, 'new', (SELECT count(*) FROM c WHERE c.made_on BETWEEN k.mon AND k.mon + 6), 'fixed', (SELECT count(*) FROM c WHERE c.fixed_on BETWEEN k.mon AND k.mon + 6)) ORDER BY k.mon DESC) FROM k),
        'repeat', (SELECT coalesce(json_agg(r ORDER BY r.n DESC, r.pin), '[]') FROM (SELECT c.pin, c.need, count(*) AS n FROM c WHERE c.made_on > civic.today() - 90 GROUP BY 1, 2 HAVING count(*) >= 3 ORDER BY 3 DESC LIMIT 10) r))
$$;

-- ---------- the owner's numbers
CREATE FUNCTION complaint_admin_stats() RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF NOT public.complaint_admin() THEN RAISE EXCEPTION 'not_admin'; END IF;
    RETURN (WITH c AS (SELECT * FROM civic.complaints x WHERE x.status NOT IN ('uploading', 'removed'))
    SELECT json_build_object(
        'tally', (SELECT coalesce(json_object_agg(t.what, t.n), '{}') FROM (SELECT what, sum(n) AS n FROM civic.tally WHERE day > civic.today() - 30 GROUP BY 1) t),
        'sources', (SELECT coalesce(json_object_agg(t.source, t.n), '{}') FROM (SELECT source, sum(n) AS n FROM civic.tally WHERE day > civic.today() - 30 AND what IN ('home', 'start') GROUP BY 1) t),
        'cases', (SELECT count(*) FROM c), 'fixed', (SELECT count(*) FROM c WHERE c.status = 'fixed'), 'official', (SELECT count(*) FROM c WHERE c.official_on IS NOT NULL),
        'reopened', (SELECT count(*) FROM c WHERE c.reopened_on IS NOT NULL), 'joined', (SELECT count(*) FROM civic.metoo m JOIN c ON c.id = m.complaint_id),
        'steps', (SELECT coalesce(json_object_agg(s.step, s.n), '{}') FROM (SELECT step, count(*) AS n FROM civic.steps GROUP BY 1) s),
        'median', (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY c.fixed_on - c.made_on) FROM c WHERE c.status = 'fixed'),
        'average', (SELECT round(avg(c.fixed_on - c.made_on), 1) FROM c WHERE c.status = 'fixed'),
        'needs', (SELECT coalesce(json_agg(x ORDER BY x.cases DESC, x.need), '[]') FROM (SELECT c.city, c.need, count(*) AS cases, count(*) FILTER (WHERE c.status = 'fixed') AS fixed, percentile_cont(0.5) WITHIN GROUP (ORDER BY c.fixed_on - c.made_on) AS median FROM c GROUP BY 1, 2) x),
        'wards', (SELECT coalesce(json_agg(x ORDER BY x.cases DESC, x.ward), '[]') FROM (SELECT c.city, c.ward, count(*) AS cases, count(*) FILTER (WHERE c.status = 'fixed') AS fixed, percentile_cont(0.5) WITHIN GROUP (ORDER BY c.fixed_on - c.made_on) AS median FROM c WHERE c.ward IS NOT NULL GROUP BY 1, 2) x),
        'oldest', (SELECT coalesce(json_agg(x ORDER BY x.made_on), '[]') FROM (SELECT c.code, c.need, c.made_on, civic.today() - c.made_on AS days FROM c WHERE c.status <> 'fixed' ORDER BY c.made_on LIMIT 10) x),
        'audit', (SELECT coalesce(json_agg(x ORDER BY x.id DESC), '[]') FROM (SELECT a.id, a.at, y.code, a.side, a.field, a.was, a.became FROM civic.audit a JOIN civic.complaints y ON y.id = a.complaint_id ORDER BY a.id DESC LIMIT 50) x)));
END $$;

-- ---------- the owner's desk: as in 0036, with the photos the reporter lets be shown, the "still not fixed" photo, look-alikes and corrections
CREATE OR REPLACE FUNCTION complaint_admin_queue(p_code text DEFAULT NULL) RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF NOT public.complaint_admin() THEN RAISE EXCEPTION 'not_admin'; END IF;
    RETURN (WITH q AS (
        SELECT c.*, (SELECT coalesce(json_agg(json_build_object('why', r.why, 'on', r.on_day) ORDER BY r.id), '[]') FROM civic.reports r WHERE r.complaint_id = c.id AND NOT r.done) AS reports
          FROM civic.complaints c WHERE c.status NOT IN ('uploading', 'removed')
    ), w AS ( -- needs a decision now
        SELECT q.*, (q.approved_on IS NULL AND q.hold IS DISTINCT FROM 'held by you' AND q.emptied_on IS NULL AND q.status <> 'fixed'
                     OR q.after_on IS NOT NULL AND q.status <> 'fixed' OR q.show_on IS NOT NULL AND q.photos_ok IS NULL AND q.emptied_on IS NULL OR q.burst_on IS NOT NULL OR json_array_length(q.reports) > 0) AS waits FROM q
    )
    SELECT json_build_object(
        'waiting', (SELECT count(*) FROM w WHERE w.waits),
        'held', (SELECT count(*) FROM w WHERE w.hold = 'held by you' AND w.status <> 'fixed'),
        'channels', (SELECT coalesce(json_agg(json_build_object('city', k.city, 'source', k.source, 'state', k.state, 'since', k.since) ORDER BY k.since), '[]') FROM civic.channel_checks k WHERE k.state <> 'ok'),
        'corrections', (SELECT coalesce(json_agg(json_build_object('id', k.id, 'on', k.on_day, 'page', k.page, 'what', k.what, 'reply_to', k.reply_to) ORDER BY k.id), '[]') FROM civic.corrections k WHERE NOT k.done),
        'complaints', (SELECT coalesce(json_agg(json_build_object('code', c.code, 'city', c.city, 'need', c.need, 'what', c.what, 'name', c.name, 'area', c.area, 'area_ok', c.area_ok, 'pin', c.pin, 'ward', c.ward, 'zone', c.zone,
                'status', c.status, 'hold', c.hold, 'approved_on', c.approved_on, 'burst_on', c.burst_on, 'made_on', c.made_on, 'sent_on', c.sent_on, 'closed_on', c.closed_on, 'after_on', c.after_on,
                'official_no', c.official_no, 'emptied_on', c.emptied_on, 'photo', c.photo || '.jpg', 'place', c.photo_place || '.jpg', 'after', CASE WHEN c.after_on IS NOT NULL THEN c.photo_after || '.jpg' END,
                'metoo', (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id), 'fix_taps', (SELECT count(*) FROM civic.fixvotes f WHERE f.complaint_id = c.id), 'reports', c.reports,
                'show_on', c.show_on, 'photos_ok', c.photos_ok, 'still_on', c.still_on, 'still', CASE WHEN c.still_on IS NOT NULL THEN c.photo_still || '.jpg' END,
                'near', (SELECT json_agg(n.code) FROM civic.complaints n WHERE n.id <> c.id AND n.need = c.need AND n.pin = c.pin AND n.status IN ('registered', 'sent', 'escalated', 'closed'))) ORDER BY c.made_on, c.id), '[]')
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
    IF p_act = 'photos_ok' THEN -- the reporter agreed, and the owner saw no face, number plate or house number
        IF c.show_on IS NULL OR c.emptied_on IS NOT NULL THEN RAISE EXCEPTION 'bad_form'; END IF;
        UPDATE civic.complaints SET photos_ok = civic.today() WHERE id = c.id;
        RETURN;
    ELSIF p_act = 'photos_no' THEN
        UPDATE civic.complaints SET show_on = NULL, photos_ok = NULL, pub_before = NULL, pub_after = NULL WHERE id = c.id;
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

-- The public copies and share pictures. Anyone may open one by its random name; only the server's secret key writes here, so there is no rule for visitors.
CREATE FUNCTION civic.open_bucket_cases() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF to_regclass('storage.objects') IS NULL THEN RETURN; END IF;
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('cases', 'cases', true, 1048576, ARRAY['image/jpeg', 'image/png'])
    ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
END $$;
DO $$
BEGIN
    PERFORM civic.open_bucket_cases();
EXCEPTION WHEN others THEN
    RAISE WARNING 'cases bucket not set up: %', SQLERRM;
END $$;

DO $$
DECLARE f text; r text;
BEGIN
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA civic FROM PUBLIC;
    FOREACH f IN ARRAY ARRAY['complaint_new(text,text,text,text,text,text,text,int,int,text,text,boolean)', 'complaint_step(text,text,int)', 'complaint_reopen(text,text,text)', 'correction_new(text,text,text)',
                             'fixit_tally(text,text)', 'fixit_scorecard(text)', 'correction_done(bigint)', 'complaint_admin_stats()'] LOOP
        EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
        FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM ' || r;
                IF r = 'authenticated' OR f NOT IN ('correction_done(bigint)', 'complaint_admin_stats()') THEN EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f || ' TO ' || r; END IF;
            END IF;
        END LOOP;
    END LOOP;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA civic FROM ' || r; END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
