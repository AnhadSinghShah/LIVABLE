-- Security, 27 December 2026 (docs/security.md): a bot check before a complaint is saved, photos checked again on the server, and PostGIS's own table closed to visitors.

-- ---------- 1. Bots: Cloudflare Turnstile. The secret is in Supabase's vault under the name turnstile_secret and nowhere in this repository.
DO $$
DECLARE f record;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'http') AND EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
        CREATE EXTENSION IF NOT EXISTS http WITH SCHEMA extensions;
        -- the database may ask other servers; a visitor may not
        FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_depend d ON d.objid = p.oid AND d.deptype = 'e' JOIN pg_extension e ON e.oid = d.refobjid WHERE e.extname = 'http' LOOP
            EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f.sig);
        END LOOP;
    END IF;
EXCEPTION WHEN others THEN -- collection must not stop for this; until it is on, no complaint is saved
    RAISE WARNING 'http extension not set up, so Fix It refuses every complaint: %', SQLERRM;
END $$;

-- Asks Cloudflare whether the token came from a person on our form. Anything but a clear yes is a no: 'human' (try again) or 'human_down' (our side, or Cloudflare's).
-- 2 seconds, because a visitor's call to the database is cut off after 3.
CREATE FUNCTION civic.human(p_token text) RETURNS void LANGUAGE plpgsql SET search_path = extensions, pg_temp AS $$
DECLARE r jsonb;
BEGIN
    IF length(coalesce(p_token, '')) NOT BETWEEN 10 AND 2048 THEN RAISE EXCEPTION 'human'; END IF;
    BEGIN
        PERFORM extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '2000');
        SELECT h.content::jsonb INTO r FROM vault.decrypted_secrets s,
            extensions.http(ROW('POST', 'https://challenges.cloudflare.com/turnstile/v0/siteverify', NULL, 'application/json',
                                jsonb_build_object('secret', s.decrypted_secret, 'response', p_token)::text)::extensions.http_request) h
         WHERE s.name = 'turnstile_secret';
    EXCEPTION WHEN others THEN r := NULL;
    END;
    IF r IS NULL OR r->'error-codes' ?| ARRAY['missing-input-secret', 'invalid-input-secret', 'internal-error'] THEN RAISE EXCEPTION 'human_down'; END IF;
    IF (r->>'success')::boolean IS NOT TRUE OR r->>'action' IS DISTINCT FROM 'fixit' THEN RAISE EXCEPTION 'human'; END IF;
END $$;

-- as in 0032, with p_human
DROP FUNCTION complaint_new(text, text, text, text, text, text, text, int, int, text);
CREATE FUNCTION complaint_new(p_city text, p_need text, p_what text, p_area text, p_pin text, p_device text, p_look text,
                              p_ward int DEFAULT NULL, p_zone int DEFAULT NULL, p_name text DEFAULT NULL, p_human text DEFAULT NULL) RETURNS json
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
    INSERT INTO civic.complaints (code, owner, city, need, what, area, area_ok, pin, ward, zone, name, look, hold)
    VALUES (v_code, civic.scramble(secret), p_city, p_need, v_what, v_area,
            EXISTS (SELECT 1 FROM civic.areas a WHERE a.city = p_city AND a.area = lower(v_area)),
            p_pin, p_ward, p_zone, v_name, v_look, civic.doubt(v_what || ' ' || v_area))
    RETURNING * INTO c;
    RETURN json_build_object('code', c.code, 'owner', secret, 'photo', c.photo || '.jpg', 'place', c.photo_place || '.jpg');
EXCEPTION WHEN check_violation OR not_null_violation THEN RAISE EXCEPTION 'bad_form';
END $$;

-- ---------- 2. Photos: the bucket refuses anything over 3 MB or not called image/jpeg; this looks at what was stored, in case the bucket's settings are ever changed.
CREATE OR REPLACE FUNCTION civic.has_photo(p uuid) RETURNS boolean LANGUAGE plpgsql STABLE AS $$
BEGIN
    RETURN EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'complaints' AND o.name = p || '.jpg'
                   AND o.metadata->>'mimetype' = 'image/jpeg' AND (o.metadata->>'size')::bigint BETWEEN 1 AND 3145728);
END $$;
-- Photos opened, redrawn without any camera notes and put back by livable/civic/photos.py. One not listed here has not been looked at yet.
CREATE TABLE civic.photo_checks (name text PRIMARY KEY, on_day date NOT NULL DEFAULT civic.today());
ALTER TABLE civic.photo_checks ENABLE ROW LEVEL SECURITY;

-- ---------- 3. PostGIS's table of map projections: the provider owns it, so 0020 could not take back the public's right to write. A trigger can refuse.
CREATE FUNCTION civic.no_writes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF current_user IN ('anon', 'authenticated') THEN RAISE insufficient_privilege USING MESSAGE = 'permission denied for table spatial_ref_sys'; END IF;
    RETURN NULL;
END $$;
DO $$
BEGIN
    CREATE TRIGGER no_public_writes BEFORE INSERT OR UPDATE OR DELETE ON public.spatial_ref_sys FOR EACH STATEMENT EXECUTE FUNCTION civic.no_writes();
EXCEPTION WHEN others THEN
    RAISE WARNING 'spatial_ref_sys is still writable by the public: %', SQLERRM;
END $$;

DO $$
DECLARE f text := 'complaint_new(text,text,text,text,text,text,text,int,int,text,text)'; r text;
BEGIN
    REVOKE ALL ON civic.photo_checks FROM PUBLIC;
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA civic FROM PUBLIC;
    EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA civic FROM ' || r;
            EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f || ' TO ' || r;
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
