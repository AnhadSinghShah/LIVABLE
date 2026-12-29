-- A page whose own script failed adds one to the day's total, so the owner sees trouble on /admin. No message, page or phone is recorded.
CREATE OR REPLACE FUNCTION fixit_tally(p_what text, p_source text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_temp AS $$
BEGIN
    IF p_what NOT IN ('home', 'start', 'photo', 'check', 'near', 'sent', 'joined', 'share', 'message', 'broken') OR p_what IS NULL
       OR p_source NOT IN ('whatsapp', 'google', 'instagram', 'facebook', 'x', 'site', 'direct', 'other') OR p_source IS NULL THEN RAISE EXCEPTION 'bad_form'; END IF;
    PERFORM civic.cap('tally', 60);
    INSERT INTO civic.tally AS t (day, what, source) VALUES (civic.today(), p_what, p_source) ON CONFLICT (day, what, source) DO UPDATE SET n = t.n + 1;
END $$;
