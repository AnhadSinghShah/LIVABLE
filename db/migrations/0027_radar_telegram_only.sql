-- The radar is Telegram-only now (docs/radar.md): no buttons, digest, weekly report or follow-up list.
-- What these tables held is worked out again at every run. radar.readings stays as it is.
DROP TABLE radar.followups, radar.blocks, radar.state, radar.stories;

CREATE TABLE radar.stories (
    story_id   bigint PRIMARY KEY,           -- not a foreign key: a story that grouping removes must not be sent again
    city       text NOT NULL,
    status     text NOT NULL CHECK (status IN ('READY', 'CONFLICT', 'HOLD', 'BLOCKED')),
    score      int NOT NULL,                 -- 1 to 10
    result     jsonb NOT NULL,               -- the decision with every reason, blocks included
    seen_at    timestamptz NOT NULL,
    sent_as    bigint,                       -- the story whose message covers this one: itself, or the one it updates
    sent_at    timestamptz,
    message_id bigint,                       -- in Telegram, to reply to
    told       jsonb                         -- what the owner has been told: documents, owners, numbers
);
ALTER TABLE radar.stories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON radar.stories FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON radar.stories FROM %I', r);
        END IF;
    END LOOP;
END $$;
