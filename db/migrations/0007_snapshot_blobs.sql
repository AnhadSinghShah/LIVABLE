-- Zero-budget raw snapshot storage: gzip-compressed bytes in Postgres.
-- Full raw bytes are kept for a retention window (default 30 days, pruned by
-- `livable-ingest --prune-snapshots`). The raw_snapshots row and its SHA-256 hash are
-- kept forever, so every document still records exactly which fetch it came from.
CREATE TABLE snapshot_blobs (
    sha256    text PRIMARY KEY,
    gz        bytea NOT NULL,
    stored_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX snapshot_blobs_stored_idx ON snapshot_blobs (stored_at);
