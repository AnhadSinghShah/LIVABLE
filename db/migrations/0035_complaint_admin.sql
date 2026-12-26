-- The owner's private page (/admin): see, hold or remove complaints before they are sent, approve place names and "fixed" photos, answer abuse reports.
-- A Supabase login alone opens nothing. The login's id must also be in civic.admins, which only the owner can fill, in the SQL editor (docs/complaints.md, "Set up by hand").
CREATE TABLE civic.admins (id uuid PRIMARY KEY);
ALTER TABLE civic.admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON civic.admins FROM PUBLIC;

-- the claims are the ones the REST layer read from a login it has checked
CREATE FUNCTION complaint_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
    SELECT EXISTS (SELECT 1 FROM civic.admins a WHERE a.id::text = nullif(current_setting('request.jwt.claims', true), '')::json->>'sub')
$$;

CREATE FUNCTION complaint_admin_queue(p_code text DEFAULT NULL) RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF NOT public.complaint_admin() THEN RAISE EXCEPTION 'not_admin'; END IF;
    RETURN json_build_object(
        'channels', (SELECT coalesce(json_agg(json_build_object('city', k.city, 'source', k.source, 'state', k.state, 'since', k.since) ORDER BY k.since), '[]') FROM civic.channel_checks k WHERE k.state <> 'ok'),
        'complaints', (SELECT coalesce(json_agg(q.j ORDER BY q.waits, q.made_on, q.id), '[]') FROM (
            SELECT c.id, c.made_on, (c.hold IS NULL AND c.after_on IS NULL AND NOT EXISTS (SELECT 1 FROM civic.reports r WHERE r.complaint_id = c.id AND NOT r.done)) AS waits, json_build_object('code', c.code, 'city', c.city, 'need', c.need, 'what', c.what, 'name', c.name, 'area', c.area, 'area_ok', c.area_ok, 'pin', c.pin, 'ward', c.ward, 'zone', c.zone,
                'status', c.status, 'hold', c.hold, 'made_on', c.made_on, 'sent_on', c.sent_on, 'closed_on', c.closed_on, 'after_on', c.after_on, 'official_no', c.official_no, 'emptied_on', c.emptied_on,
                'photo', c.photo || '.jpg', 'place', c.photo_place || '.jpg', 'after', CASE WHEN c.after_on IS NOT NULL THEN c.photo_after || '.jpg' END,
                'metoo', (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id),
                'reports', (SELECT coalesce(json_agg(json_build_object('why', r.why, 'on', r.on_day) ORDER BY r.id), '[]') FROM civic.reports r WHERE r.complaint_id = c.id AND NOT r.done)) AS j
              FROM civic.complaints c
             WHERE CASE WHEN p_code IS NOT NULL THEN c.code = upper(trim(p_code)) AND c.status <> 'uploading'
                   ELSE c.status NOT IN ('uploading', 'removed') AND (c.status <> 'fixed' AND (c.sent_on IS NULL OR c.hold IS NOT NULL OR c.after_on IS NOT NULL OR NOT c.area_ok)
                        OR EXISTS (SELECT 1 FROM civic.reports r WHERE r.complaint_id = c.id AND NOT r.done)) END
             ORDER BY 3, c.made_on DESC, c.id LIMIT 200) q));
END $$;

CREATE FUNCTION complaint_admin_do(p_code text, p_act text, p_note text DEFAULT NULL, p_to text DEFAULT NULL, p_on date DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
DECLARE c civic.complaints; v_area text;
BEGIN
    IF NOT public.complaint_admin() THEN RAISE EXCEPTION 'not_admin'; END IF;
    SELECT * INTO c FROM civic.complaints x WHERE x.code = p_code AND x.status <> 'uploading' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    IF p_act = 'reports_done' THEN UPDATE civic.reports SET done = true WHERE complaint_id = c.id; RETURN; END IF;
    IF c.status = 'removed' THEN RAISE EXCEPTION 'closed'; END IF;
    IF p_act = 'remove' THEN
        -- shown to the public on the tracking page, so it is one of the page's fixed reasons and never free text
        IF coalesce(p_note, '') NOT IN ('false', 'same', 'private', 'abuse', 'not_civic') THEN RAISE EXCEPTION 'bad_form'; END IF;
        UPDATE civic.complaints SET status = 'removed', hold = NULL WHERE id = c.id;
        UPDATE civic.reports SET done = true WHERE complaint_id = c.id;
        PERFORM civic.log(c.id, 'removed', jsonb_build_object('reason', p_note));
        RETURN;
    END IF;
    IF c.status = 'fixed' THEN RAISE EXCEPTION 'closed'; END IF;
    CASE p_act
        WHEN 'hold' THEN UPDATE civic.complaints SET hold = 'held by you' WHERE id = c.id;
        WHEN 'release' THEN UPDATE civic.complaints SET hold = NULL WHERE id = c.id;
        WHEN 'area' THEN -- p_note: the name to show, as typed or corrected by the owner
            v_area := civic.redact(p_note);
            IF length(coalesce(v_area, '')) NOT BETWEEN 2 AND 60 THEN RAISE EXCEPTION 'bad_form'; END IF;
            INSERT INTO civic.areas (city, area) VALUES (c.city, lower(v_area)) ON CONFLICT DO NOTHING;
            UPDATE civic.complaints SET area = v_area WHERE id = c.id;
            UPDATE civic.complaints SET area_ok = true WHERE city = c.city AND lower(area) = lower(v_area);
        WHEN 'fixed' THEN
            IF c.after_on IS NULL THEN RAISE EXCEPTION 'photo_missing'; END IF;
            UPDATE civic.complaints SET status = 'fixed', fixed_on = c.after_on, hold = NULL WHERE id = c.id;
            PERFORM civic.log(c.id, 'fixed');
        WHEN 'refuse' THEN
            IF c.after_on IS NULL THEN RAISE EXCEPTION 'photo_missing'; END IF;
            UPDATE civic.complaints SET photo_after = NULL, after_on = NULL WHERE id = c.id;
            PERFORM civic.log(c.id, 'after_refused');
        WHEN 'dept_closed' THEN
            IF p_on IS NULL OR p_on NOT BETWEEN c.made_on AND civic.today() THEN RAISE EXCEPTION 'bad_form'; END IF;
            UPDATE civic.complaints SET closed_on = p_on, last_on = civic.today(), status = civic.standing(c) WHERE id = c.id;
            PERFORM civic.log(c.id, 'dept_closed', '{"by": "dept"}');
        WHEN 'number' THEN
            IF coalesce(p_note, '') !~ '^[A-Za-z0-9/ -]{3,40}$' OR coalesce(p_to, '') NOT IN ('dept', 'cm') OR p_on IS NULL OR p_on NOT BETWEEN c.made_on AND civic.today() THEN RAISE EXCEPTION 'bad_form'; END IF;
            UPDATE civic.complaints SET official_no = trim(p_note), official_to = p_to, official_on = p_on, last_on = civic.today() WHERE id = c.id RETURNING * INTO c;
            UPDATE civic.complaints SET status = civic.standing(c) WHERE id = c.id;
            PERFORM civic.log(c.id, 'number', jsonb_build_object('to', p_to, 'date', p_on));
        ELSE RAISE EXCEPTION 'bad_form';
    END CASE;
END $$;

DO $$
DECLARE f text; r text;
BEGIN
    FOREACH f IN ARRAY ARRAY['complaint_admin()', 'complaint_admin_queue(text)', 'complaint_admin_do(text,text,text,text,date)'] LOOP
        EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
        FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM ' || r; END IF;
        END LOOP;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f || ' TO authenticated'; END IF;
    END LOOP;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE 'REVOKE ALL ON civic.admins FROM ' || r; END IF;
    END LOOP;
END $$;

-- The photos: only the owner's login may read them. A function, so that it can be run again by hand.
CREATE FUNCTION civic.open_bucket_admin() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    IF to_regclass('storage.objects') IS NULL THEN RETURN; END IF;
    DROP POLICY IF EXISTS "complaint photos for the owner" ON storage.objects;
    CREATE POLICY "complaint photos for the owner" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'complaints' AND public.complaint_admin());
END $$;
REVOKE EXECUTE ON FUNCTION civic.open_bucket_admin() FROM PUBLIC;
DO $$
BEGIN
    PERFORM civic.open_bucket_admin();
EXCEPTION WHEN others THEN
    RAISE WARNING 'complaints bucket not readable by the owner yet: %', SQLERRM;
END $$;

NOTIFY pgrst, 'reload schema';
