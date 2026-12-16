# LIVABLE

**Know your city. Beyond what you're told.**

LIVABLE is a non-commercial civic intelligence platform. It continuously collects
publicly available information about a city, keeps it with its sources, and connects
it so residents can see what is happening, what came before and what is unresolved.

Launch cities: **Bhopal** (first) and **Dehradun** (second, from Stage 3).

> Status: Stage 1 code complete. News collection for Bhopal (Free Press Journal sitemap,
> GDELT) is built and tested against synthetic fixtures. No source has been switched on
> yet: each needs one live smoke test first. There is no dashboard yet. See [docs/capabilities.md](docs/capabilities.md).

## Principles the code enforces

- Every source has a licence note before anything is collected from it.
- Raw fetched bytes are stored unchanged; derived data points back to them.
- Publication date and event date are separate fields.
- Place links store their precision and the exact words that matched.
- Verification labels come from a fixed list and are never interchangeable.
- Measured values and modelled estimates never share a flag.
- Hindi originals are kept; English translations are labelled as derived.

## Run it locally

Requirements: Docker, Python 3.12+, [uv](https://docs.astral.sh/uv/).

```bash
cp .env.example .env
docker compose up -d db
docker compose exec db createdb -U livable livable_test

cd backend
uv venv && uv pip install -e ".[dev]"
set -a && source ../.env && set +a
uv run livable-migrate        # applies db/migrations
uv run pytest -q              # wipes and rebuilds TEST_DATABASE_URL
```

## Collect news

```bash
# One-off live smoke test of a source (works even while the source is inactive):
uv run livable-ingest --source fpj-news-sitemap
uv run livable-ingest --source gdelt-doc

# If the smoke test looks right, switch the source on:
psql "$DATABASE_URL" -c "UPDATE sources SET active = true WHERE slug = 'fpj-news-sitemap'"

# Then run every due source on a schedule, e.g. cron every 5 minutes:
# */5 * * * * cd /path/to/livable/backend && uv run livable-ingest --due
```

Every run is logged in `fetch_runs`. robots.txt is checked before every fetch; if it
cannot be read (other than a 404), the run stops. After 3 failures in a row the command
prints an ALERT line.

## Layout

```
db/migrations/     Plain SQL migrations, applied in order, never edited once applied
db/docker/         Postgres 16 + PostGIS + pgvector image
backend/livable/   Python package (migrations now; ingestion and API next)
backend/tests/     Tests
frontend/          Public website: static HTML, CSS and JS, no build step (see frontend/README.md)
docs/              Decisions, capabilities, plan
```

## Website

The public website lives in `frontend/` (moved from `web/` on 2026-12-16). It is static: serve it with
`python3 -m http.server -d frontend 8000`. Cloudflare Pages publishes `frontend/` (see `wrangler.toml`).

## Planning documents

- Phase 1 plan (sources, architecture, schema, stages): shared Claude doc, linked in `docs/decisions.md`.
- [Architecture decisions](docs/decisions.md)
- [Capabilities: done, pending, proposed](docs/capabilities.md)
- [Changelog](CHANGELOG.md)
