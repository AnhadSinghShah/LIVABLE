# Changelog

## 2026-12-14 — Stage 1: Bhopal news collection
- `livable-ingest` command: smoke-test one source, or run all due sources from cron.
- Free Press Journal sitemap adapter (Bhopal section only) and GDELT DOC adapter.
- robots.txt respected; unreadable robots.txt treated as a refusal.
- Raw responses stored by SHA-256; documents deduplicated by URL.
- Migration 0003: `documents.publisher` (credit the original outlet) and `documents.source_seen_at` (aggregator's first-seen time, never shown as a publication date).
- 13 new tests (22 total). Not yet run against the live sources.

## 2026-12-14 — Stage 0
- Project scaffold: Docker Compose (Postgres 16 + PostGIS + pgvector), Python backend package, CI workflow.
- Initial schema and seed of launch cities and researched sources.
- Schema tests: 9 passing locally against PostgreSQL 16 with PostGIS 3 and pgvector.
