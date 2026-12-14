# LIVABLE

**Know your city. Beyond what you're told.**

LIVABLE is a non-commercial civic intelligence platform. It continuously collects
publicly available information about a city, keeps it with its sources, and connects
it so residents can see what is happening, what came before and what is unresolved.

Launch cities: **Bhopal** (first) and **Dehradun** (second, from Stage 3).

> Status: Stage 0. The database schema and its tests exist. Nothing is ingested yet,
> no source is live, and there is no dashboard. See [docs/capabilities.md](docs/capabilities.md).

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

## Layout

```
db/migrations/     Plain SQL migrations, applied in order, never edited once applied
db/docker/         Postgres 16 + PostGIS + pgvector image
backend/livable/   Python package (migrations now; ingestion and API next)
backend/tests/     Tests
docs/              Decisions, capabilities, plan
```

## Planning documents

- Phase 1 plan (sources, architecture, schema, stages): shared Claude doc, linked in `docs/decisions.md`.
- [Architecture decisions](docs/decisions.md)
- [Capabilities: done, pending, proposed](docs/capabilities.md)
- [Changelog](CHANGELOG.md)
