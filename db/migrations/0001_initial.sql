-- LIVABLE initial schema (Phase 1).
-- Principle: what a source said (raw_snapshots, documents) is kept separate from
-- what LIVABLE derived (places, labels, translations), so every derived fact has a
-- path back to its evidence.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;  -- enabled now, used from Phase 2

-- Gazetteer: cities, zones, wards, localities and landmarks.
CREATE TABLE places (
    id         bigserial PRIMARY KEY,
    name       text NOT NULL,
    name_hi    text,                                   -- Hindi name, if known
    aliases    text[] NOT NULL DEFAULT '{}',           -- spellings in any script
    level      text NOT NULL CHECK (level IN ('city', 'zone', 'ward', 'locality', 'landmark')),
    parent_id  bigint REFERENCES places,
    geom       geometry(Geometry, 4326),
    source_id  bigint,                                 -- FK added after sources exists
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX places_geom_idx ON places USING gist (geom);
CREATE INDEX places_parent_idx ON places (parent_id);

-- Every feed, API and site. Nothing is ingested without a row and a licence note.
CREATE TABLE sources (
    id            bigserial PRIMARY KEY,
    slug          text NOT NULL UNIQUE,
    name          text NOT NULL,
    kind          text NOT NULL CHECK (kind IN ('news', 'government', 'environment', 'tender', 'geo', 'court')),
    access_method text NOT NULL CHECK (access_method IN ('rss', 'sitemap', 'api', 'html', 'pdf', 'download')),
    base_url      text NOT NULL,
    licence       text NOT NULL,
    terms_url     text,
    language      text,                                -- 'en', 'hi', or NULL for mixed
    city_id       bigint REFERENCES places,            -- NULL = not city-specific
    poll_interval interval NOT NULL,
    is_official   boolean NOT NULL DEFAULT false,      -- published by a public authority
    active        boolean NOT NULL DEFAULT true,
    notes         text,
    created_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE places ADD CONSTRAINT places_source_fk FOREIGN KEY (source_id) REFERENCES sources;

-- Each poll of a source. Powers source health monitoring.
CREATE TABLE fetch_runs (
    id          bigserial PRIMARY KEY,
    source_id   bigint NOT NULL REFERENCES sources,
    started_at  timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    http_status int,
    items_seen  int,
    items_new   int,
    error       text
);
CREATE INDEX fetch_runs_source_idx ON fetch_runs (source_id, started_at DESC);

-- Exact bytes fetched. Never edited.
CREATE TABLE raw_snapshots (
    id           bigserial PRIMARY KEY,
    fetch_run_id bigint NOT NULL REFERENCES fetch_runs,
    url          text NOT NULL,
    sha256       text NOT NULL UNIQUE,
    storage_key  text NOT NULL,
    content_type text,
    fetched_at   timestamptz NOT NULL DEFAULT now()
);

-- One normalised item from a source.
CREATE TABLE documents (
    id              bigserial PRIMARY KEY,
    source_id       bigint NOT NULL REFERENCES sources,
    snapshot_id     bigint REFERENCES raw_snapshots,
    url             text NOT NULL UNIQUE,
    title           text NOT NULL,
    extract         text,                              -- short, within the source's licence
    language        text NOT NULL,                     -- 'en', 'hi'
    published_at    timestamptz,                       -- when the source published it
    event_date      date,                              -- when it happened, if known
    event_date_note text,                              -- 'stated in source', 'inferred', ...
    collected_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_published_idx ON documents (published_at DESC);
CREATE INDEX documents_source_idx ON documents (source_id);

-- English (or other) versions of non-English documents. Always derived content.
CREATE TABLE document_translations (
    document_id   bigint NOT NULL REFERENCES documents ON DELETE CASCADE,
    target_lang   text NOT NULL,
    title         text NOT NULL,
    extract       text,
    method        text NOT NULL,                       -- 'llm:<model>' or 'human:<user>'
    translated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (document_id, target_lang, method)
);

-- Link from a document to a place, with how precise and how sure the link is.
CREATE TABLE document_places (
    document_id bigint NOT NULL REFERENCES documents ON DELETE CASCADE,
    place_id    bigint NOT NULL REFERENCES places,
    precision   text NOT NULL CHECK (precision IN ('exact', 'locality', 'ward', 'zone', 'city')),
    method      text NOT NULL,                         -- 'rule', 'llm:<model>', 'manual:<user>'
    confidence  real CHECK (confidence BETWEEN 0 AND 1),
    evidence    text NOT NULL,                         -- the words in the source that matched
    PRIMARY KEY (document_id, place_id)
);

-- Verification and category labels. Labels are never interchangeable.
CREATE TABLE labels (
    id          bigserial PRIMARY KEY,
    document_id bigint NOT NULL REFERENCES documents ON DELETE CASCADE,
    kind        text NOT NULL CHECK (kind IN ('verification', 'category')),
    value       text NOT NULL,
    applied_by  text NOT NULL,                         -- 'rule:<name>', 'llm:<model>', 'user:<id>'
    reason      text,
    applied_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT verification_values CHECK (
        kind <> 'verification' OR value IN (
            'verified', 'officially_reported', 'independently_reported',
            'citizen_submitted', 'unconfirmed', 'disputed', 'no_public_update_found'
        )
    )
);
CREATE INDEX labels_document_idx ON labels (document_id);

-- Air quality.
CREATE TABLE aq_stations (
    id          bigserial PRIMARY KEY,
    source_id   bigint NOT NULL REFERENCES sources,
    external_id text NOT NULL,
    name        text NOT NULL,
    city_id     bigint REFERENCES places,
    operator    text,                                  -- e.g. 'MPPCB', 'UEPPCB', 'CPCB'
    monitoring  text NOT NULL CHECK (monitoring IN ('continuous', 'manual')),
    geom        geometry(Point, 4326),
    UNIQUE (source_id, external_id)
);

CREATE TABLE aq_readings (
    station_id  bigint NOT NULL REFERENCES aq_stations,
    pollutant   text NOT NULL CHECK (pollutant IN ('pm25', 'pm10', 'no2', 'so2', 'o3', 'co', 'nh3', 'aqi')),
    measured_at timestamptz NOT NULL,
    averaging   text NOT NULL,                         -- '1h', '24h', 'monthly'
    value       double precision NOT NULL,
    unit        text NOT NULL,
    is_measured boolean NOT NULL DEFAULT true,         -- false = modelled or estimated
    source_id   bigint NOT NULL REFERENCES sources,
    PRIMARY KEY (station_id, pollutant, measured_at, averaging, source_id)
);

-- Public tenders.
CREATE TABLE tenders (
    id             bigserial PRIMARY KEY,
    document_id    bigint NOT NULL UNIQUE REFERENCES documents,
    tender_ref     text NOT NULL,
    issuing_body   text NOT NULL,
    title          text NOT NULL,
    value_inr      numeric(16, 2),
    published_on   date,
    closes_at      timestamptz,
    location_text  text,                               -- as written, e.g. 'Wards 80, 82, 83, Zone 18'
    UNIQUE (issuing_body, tender_ref)
);

-- Every change to a derived record: the correction history.
CREATE TABLE record_history (
    id         bigserial PRIMARY KEY,
    table_name text NOT NULL,
    record_key text NOT NULL,
    old_value  jsonb,
    new_value  jsonb,
    changed_by text NOT NULL,
    reason     text,
    changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX record_history_record_idx ON record_history (table_name, record_key);
