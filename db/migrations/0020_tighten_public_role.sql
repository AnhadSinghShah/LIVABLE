-- Security audit, 2026-12-18. Two gaps found in the live database through the public key:
--   1. PostGIS's spatial_ref_sys table was WRITABLE by the public roles (an insert reached
--      the unique-key check instead of "permission denied"). 0010 skipped it because the
--      hosted provider owns it. Here we take back every write right we can and keep read.
--   2. PostgreSQL lets every role (PUBLIC) execute a new function by default. 0010 revoked
--      functions from anon and authenticated, which does not touch PUBLIC, so internal
--      helpers stayed callable. Only the website's read functions stay public now.
-- Every step is wrapped so a privilege the provider keeps cannot stop the collection run;
-- it raises a WARNING instead. Check after deploy with the probe in docs/security.md.

DO $$
DECLARE r text;
BEGIN
    IF to_regclass('public.spatial_ref_sys') IS NOT NULL THEN
        FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                BEGIN
                    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.spatial_ref_sys FROM %I', r);
                EXCEPTION WHEN others THEN
                    RAISE WARNING 'could not revoke writes on spatial_ref_sys from %: %', r, SQLERRM;
                END;
            END IF;
        END LOOP;
    END IF;
END $$;

DO $$
DECLARE f record; r text;
-- The functions the website calls (frontend/*.js). Anything else is internal.
DECLARE public_fns text[] := ARRAY['search_documents', 'search_similar', 'latest_air_quality',
    'air_quality_series', 'story_details', 'public_corrections', 'search_archive', 'archive_coverage'];
BEGIN
    FOR f IN SELECT p.oid::regprocedure AS sig, p.proname
               FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
                AND p.prokind IN ('f', 'p')
                AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e') LOOP
        BEGIN
            EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f.sig);
            FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                    IF f.proname = ANY (public_fns) THEN
                        EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f.sig, r);
                    ELSE
                        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM %I', f.sig, r);
                    END IF;
                END IF;
            END LOOP;
        EXCEPTION WHEN others THEN
            RAISE WARNING 'could not change EXECUTE on %: %', f.sig, SQLERRM;
        END;
    END LOOP;
    -- Future functions start private; each public one needs its own GRANT (as 0013 to 0019 do).
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
END $$;

NOTIFY pgrst, 'reload schema';
