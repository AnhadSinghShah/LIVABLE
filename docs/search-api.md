# News desk search API

The website reads news through one read-only SQL function, `search_documents`.
It never reads tables directly.

## Why a SQL function, not a custom server

Zero budget: a hosted Postgres that exposes functions over HTTPS (for example via a
REST layer such as PostgREST, which some free Postgres hosts include) serves this with
no server of our own. If we later run FastAPI, it calls the same function, so the
website does not change.

## Call

`search_documents(q, city, topic, label, date_from, date_to, lim, off)` — all optional.

| Param | Meaning |
| --- | --- |
| `q` | Words in any language. Supports `"exact phrase"` and `-exclude`. Also matches English translations of Hindi headlines. |
| `city` | `Bhopal` or `Dehradun`. Matches items tagged to the city or any ward/locality inside it. |
| `topic` | A category label, e.g. `water_sanitation`. |
| `label` | A verification label, e.g. `officially_reported`. |
| `date_from`, `date_to` | Inclusive dates on `sort_date`. |
| `lim`, `off` | Paging. `lim` is capped at 100. |

Over HTTP via a REST layer: `GET /rpc/search_documents?q=drain&city=Bhopal&lim=20`.

## Each result

| Field | Notes |
| --- | --- |
| `id`, `url`, `title`, `extract`, `language` | `title` is the original, in its own language |
| `title_en`, `title_en_method` | English version if any; show it labelled "Machine-translated" unless the method starts with `human:` |
| `published_at` | Only when the publisher states it. May be null |
| `event_date` | When it happened, if known. May be null |
| `source_seen_at` | When an aggregator first saw it. Never display as a publication date |
| `sort_date` | `published_at`, else `source_seen_at`. For ordering and grouping only |
| `publisher` | Credit this outlet |
| `collected_via` | How LIVABLE found it (e.g. GDELT) |
| `source_kind`, `is_official` | |
| `cities`, `places` | `places` items carry `name`, `level`, `precision`, `evidence` |
| `topics`, `verification` | `verification` may be null until labelling runs (Stage 4) |
| `total_count` | Total matches, for "N results" and paging |

Results are newest first.

## Not in this API yet
- Air quality readings (next: a `latest_air_quality(city)` function).
- "Earlier on this" related stories: needs event matching (Phase 2).
