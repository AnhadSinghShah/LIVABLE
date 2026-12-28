# News desk search API

The website reads news through one read-only SQL function, `search_documents`.
It never reads tables directly.

## Why a SQL function, not a custom server

Zero budget: a hosted Postgres that exposes functions over HTTPS (for example via a
REST layer such as PostgREST, which some free Postgres hosts include) serves this with
no server of our own. If we later run FastAPI, it calls the same function, so the
website does not change.

## Call

`search_documents(q, city, topic, label, date_from, date_to, lim, off, lang)` — all optional.

| Param | Meaning |
| --- | --- |
| `q` | Words in any language. Supports `"exact phrase"` and `-exclude`. Also matches English translations of Hindi headlines. |
| `city` | `Bhopal` or `Dehradun`. Matches items tagged to the city or any ward/locality inside it. |
| `topic` | One of: `air_pollution`, `water_sanitation`, `lakes_rivers`, `trees_forests_wildlife`, `waste_cleanliness`, `roads_transport`, `housing_land_construction`, `disaster_weather`, `health`, `power_electricity`, `civic_governance`, `crime_safety`, `education`. Set by headline keywords (English and Hindi); a story can have several or none. |
| `label` | A verification label, e.g. `officially_reported`. |
| `date_from`, `date_to` | Inclusive dates on `sort_date`. |
| `lim`, `off` | Paging. `lim` is capped at 100. |
| `lang` | Original language of the story: `en` or `hi`. Null or empty = all. |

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

## Air quality

`latest_air_quality(city)` → one row per station and pollutant: `station_name, operator,
monitoring, city_name, latitude, longitude, pollutant, value, unit, averaging,
measured_at, is_measured, source_name`. `city` null = all stations, including nearby
stations not tied to a city (e.g. Mandideep).

`air_quality_series(city, pollutant, hours)` → `station_name, measured_at, value, unit,
is_measured`, oldest first; `hours` capped at 744 (31 days). History only exists from
2026-12-15, when hourly collection started.

## Crime stories a day

`crime_news_days(city)` → `kind` (`murder`, `rape`, `kidnap`, `theft`), `day` (India time), `stories`, for about the last 31 days.
Days without a story are absent. Counts only: hidden stories are included in the count and never identified, which is why the words cannot be passed in.

## Access and security

Hosted REST: `GET https://<project>.supabase.co/rest/v1/rpc/<function>?param=value`
with the public (anon/publishable) key. Every table has row-level security and no
public grants; the public role can only execute these three read functions.
Items labelled `sensitive*` never appear in search.

## City tagging

Cities are tagged by a rule when the title mentions the city (English or Hindi
spelling); `places[].evidence` holds the matched word and `method`-level detail is
`rule:title-mentions-city`. This means "mentions", not "happened in". Ward-level
tagging comes later.

## City archive

`search_archive(q, city, year_from, year_to, lim, off)` → `id, record_type, title, case_ref,
case_kind, court, parties, outcome, event_date, filed_on, url, cnr, topics, verification,
city, source_name, source_licence, collected_at, total_count`, newest order first.
`title` never names a private person ("a private party"). `event_date` is the date of the
court's order; `filed_on` is when the case was registered. Sexual-offence records never
appear. Today the only record type is `court_order` (High Court of Madhya Pradesh).

`archive_coverage(city, year)` → `kind, source_name, first_date, last_date, records`:
`news` (public stories and their date range), `archive` (per source), and `hidden`
(`news` and `archive` counts of sexual-violence items for that year, never their contents).
The website uses it to say what was searched when nothing is found.

## Related search

`search_similar(q, city, topic, date_from, date_to, lim, lang)` → the same columns as
`search_documents` plus `similarity` (0 to 1), best first, at most 50. Headlines (original or
English translation) spelled like `q`, using pg_trgm `word_similarity` ≥ 0.5; `q` needs 3+
characters. Used by the website only when no story has every word of a search. Created by
migration 0019 only if pg_trgm can be loaded.

## Not in this API yet
- "Earlier on this" related stories: needs event matching (Phase 2).
