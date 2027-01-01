-- Opt-in pilot. Install separately in a private PostgreSQL database, never the civic API schema.
-- Run as a database owner. The login used by the app must be a non-owner member of desk_runtime.
CREATE ROLE desk_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE SCHEMA desk;
REVOKE ALL ON SCHEMA desk FROM PUBLIC;
GRANT USAGE ON SCHEMA desk TO desk_runtime;

CREATE TABLE desk.organisation (
    slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,48}$'),
    name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100)
);
CREATE TABLE desk.member (
    org text REFERENCES desk.organisation,
    subject text CHECK (length(subject) BETWEEN 1 AND 200),
    kind text NOT NULL CHECK (kind IN ('resident','staff')),
    active boolean NOT NULL DEFAULT true,
    PRIMARY KEY (org,subject)
);
CREATE TABLE desk.ticket (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    org text NOT NULL,
    author text NOT NULL,
    request_id uuid NOT NULL,
    issue text NOT NULL CHECK (length(trim(issue)) BETWEEN 3 AND 180),
    place text NOT NULL CHECK (length(trim(place)) BETWEEN 1 AND 80),
    state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','working','review','confirmed')),
    handler text,
    version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (org,author) REFERENCES desk.member,
    FOREIGN KEY (org,handler) REFERENCES desk.member,
    UNIQUE (org,author,request_id),
    UNIQUE (org,id),
    CHECK ((state='open') = (handler IS NULL)),
    CHECK (author IS DISTINCT FROM handler)
);
CREATE INDEX desk_queue ON desk.ticket(org,state,updated_at);
CREATE INDEX desk_mine ON desk.ticket(org,author,updated_at);
CREATE TABLE desk.event (
    org text NOT NULL,
    ticket uuid NOT NULL,
    version integer NOT NULL,
    actor text NOT NULL,
    state text NOT NULL,
    at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (org,ticket,version),
    FOREIGN KEY (org,ticket) REFERENCES desk.ticket(org,id),
    FOREIGN KEY (org,actor) REFERENCES desk.member
);

ALTER TABLE desk.member ENABLE ROW LEVEL SECURITY;
ALTER TABLE desk.organisation ENABLE ROW LEVEL SECURITY;
ALTER TABLE desk.ticket ENABLE ROW LEVEL SECURITY;
ALTER TABLE desk.event ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_membership ON desk.member FOR SELECT TO desk_runtime
    USING (active AND subject=current_setting('desk.subject',true) AND org=current_setting('desk.org',true));
CREATE POLICY own_organisation ON desk.organisation FOR SELECT TO desk_runtime
    USING (EXISTS (SELECT FROM desk.member m WHERE m.org=organisation.slug));
CREATE POLICY visible_tickets ON desk.ticket TO desk_runtime
    USING (EXISTS (SELECT FROM desk.member m WHERE m.org=ticket.org AND (m.kind='staff' OR m.subject=ticket.author)));
CREATE POLICY visible_events ON desk.event FOR SELECT TO desk_runtime
    USING (EXISTS (SELECT FROM desk.ticket t WHERE t.org=event.org AND t.id=event.ticket));
GRANT SELECT ON ALL TABLES IN SCHEMA desk TO desk_runtime;
GRANT INSERT(org,author,request_id,issue,place), UPDATE(state) ON desk.ticket TO desk_runtime;

-- One write produces one receipt entry. A failed transition rolls back both.
-- The trigger's fixed search path and explicit checks also apply to direct runtime writes.
CREATE FUNCTION desk.transition() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    who text := current_setting('desk.subject',true);
    kind_now text;
BEGIN
    SELECT kind INTO kind_now FROM desk.member
      WHERE org=NEW.org AND org=current_setting('desk.org',true) AND subject=who AND active FOR SHARE;
    IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
    IF TG_WHEN='AFTER' THEN
        INSERT INTO desk.event(org,ticket,version,actor,state)
            VALUES (NEW.org,NEW.id,NEW.version,who,NEW.state);
    ELSIF TG_OP='INSERT' THEN
        IF kind_now <> 'resident' OR NEW.author <> who THEN RAISE insufficient_privilege; END IF;
    ELSE
        IF OLD.state='open' AND NEW.state='working' AND kind_now='staff' THEN
            NEW.handler := who;
        ELSIF OLD.state='working' AND NEW.state='review' AND kind_now='staff' AND OLD.handler=who THEN
            NULL;
        ELSIF OLD.state='review' AND NEW.state IN ('confirmed','open') AND kind_now='resident' AND OLD.author=who THEN
            IF NEW.state='open' THEN NEW.handler := NULL; END IF;
        ELSE
            RAISE insufficient_privilege;
        END IF;
        NEW.version := OLD.version+1;
        NEW.updated_at := clock_timestamp();
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION desk.transition() FROM PUBLIC;
CREATE TRIGGER apply_transition BEFORE INSERT OR UPDATE ON desk.ticket
    FOR EACH ROW EXECUTE FUNCTION desk.transition();
CREATE TRIGGER record_transition AFTER INSERT OR UPDATE ON desk.ticket
    FOR EACH ROW EXECUTE FUNCTION desk.transition();
