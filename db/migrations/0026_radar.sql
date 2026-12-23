-- Private story radar (backend/livable/radar, docs/radar.md). Nothing here is ever public:
-- the tables live in their own schema, which the hosted REST layer does not serve, the public
-- roles get no right to it, and row-level security is on with no policy as a second lock.
CREATE SCHEMA radar;
REVOKE ALL ON SCHEMA radar FROM PUBLIC;

-- What the radar last decided about a story, what it sent, and what the owner tapped.
-- story_id is deliberately not a foreign key: a story that grouping removes must not erase a "Posted".
CREATE TABLE radar.stories (
    story_id        bigint PRIMARY KEY,
    city            text NOT NULL,
    status          text NOT NULL CHECK (status IN ('READY', 'ALMOST', 'WATCH', 'CONFLICT', 'HOLD', 'BLOCKED')),
    score           int NOT NULL DEFAULT 0,
    format          text,
    result          jsonb NOT NULL,                 -- the whole decision, with every reason
    was_watch       boolean NOT NULL DEFAULT false, -- it once had two independent sources
    alerted_status  text,
    alerted_at      timestamptz,
    alerted_result  jsonb,                          -- the decision as it stood when it was sent
    primary_ok_at   timestamptz,                    -- the owner tapped "Primary checked"
    tap             text CHECK (tap IN ('posted', 'reel', 'skip', 'wrong')),
    tapped_at       timestamptz,
    seen_at         timestamptz NOT NULL DEFAULT now()
);
-- What was worked out from an article. Never its text: numbers, official links, rule hits and
-- one-way hashes of its phrases (to spot two outlets printing the same press release).
CREATE TABLE radar.readings (
    document_id bigint PRIMARY KEY REFERENCES public.documents ON DELETE CASCADE,
    read_at     timestamptz NOT NULL,
    found       jsonb NOT NULL
);
CREATE TABLE radar.blocks (
    story_id   bigint NOT NULL,
    rule       text NOT NULL,
    reason     text NOT NULL,
    blocked_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (story_id, rule)
);
-- A later story that follows one the owner posted. sources: how many it had when last reported.
CREATE TABLE radar.followups (
    posted_id bigint NOT NULL,
    story_id  bigint NOT NULL,
    documents int NOT NULL,
    sent_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (posted_id, story_id)
);
CREATE TABLE radar.state (key text PRIMARY KEY, value text NOT NULL);

DO $$
DECLARE t text; r text;
BEGIN
    FOREACH t IN ARRAY ARRAY['stories', 'readings', 'blocks', 'followups', 'state'] LOOP
        EXECUTE format('ALTER TABLE radar.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('REVOKE ALL ON radar.%I FROM PUBLIC', t);
    END LOOP;
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON SCHEMA radar FROM %I', r);
            EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA radar FROM %I', r);
        END IF;
    END LOOP;
END $$;
