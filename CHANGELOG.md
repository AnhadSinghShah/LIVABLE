# Changelog

## 2026-12-15 — Reel prototype (web/reel.html)
- Swipeable one-card-per-screen feed: measured air now, three hand-researched follow-up cards with sources (NGT question on ₹192 crore NCAP funds; corporation revenue shortfall; 21,255 slum-housing promise), recent city-desk stories, two clearly marked format samples.
- Device-only "since you last looked", follow a topic, share a card, install as an app (manifest + service worker). No account, no tracking.
- See docs/reel.md.

## 2026-12-15 — Public access lock-down, website functions, city tagging
- Row-level security on every table; public role can only run `search_documents`, `latest_air_quality`, `air_quality_series`.
- Sensitive items (label `sensitive*`) are excluded from public search.
- Rule-based city tagging from titles (English and Hindi spellings), run after each collection.
- 45 tests.

## 2026-12-15: public website (web/)
- Added a static public site: live air quality, latest news, search and an About page, reading only from the public database functions. No sample data. Clear states for not connected, empty and failing.
- Uses the public functions above; connection details go in `web/config.js`.

## 2026-12-14 — Automatic collection (waiting for database)
- `collect` workflow: hourly, runs migrations, collects due sources, trims old raw bytes. Inactive until the `DATABASE_URL` secret is set.
- Zero-budget snapshot storage: gzip in Postgres (`snapshot_blobs`), raw bytes kept 30 days, hashes forever.
- FPJ, GDELT and OpenAQ switched on (migration 0008) after passing live tests.
- 39 tests.

## 2026-12-14 — Air quality live, news desk search
- OpenAQ live test (GitHub Actions): 4 MPPCB reference stations near Bhopal (TT Nagar, Paryavaran Parisar, Idgah Hills, plus Mandideep industrial area) and 1 UKPCB station in Dehradun (Doon University), all reporting.
- Stations are tied to a city only when their name says so; Mandideep is stored without a city.
- `search_documents` SQL function and `public_documents` view for the website's news desk: word search (any language, incl. translations), city, topic, label and date filters, paging. See docs/search-api.md.
- Manual "live smoke test" workflow in GitHub Actions.
- 37 tests.

## 2026-12-14 — GDELT live retest
- GDELT works live: 4 Bhopal items in 1 day (3 Hindi, 1 English), parsed correctly. Coverage looks thin; compare against more sources before relying on it.
- GDELT throttles harder than documented: 30 s between requests to its host; dropped connections are now retried like HTTP 429.
- 2 new tests (31 total).

## 2026-12-14 — Stage 2 (part 1): air quality from OpenAQ
- `livable-ingest --source openaq` finds reference monitors within 25 km of Bhopal and Dehradun and stores their latest PM2.5, PM10, NO2, SO2, O3, CO readings.
- Low-cost sensors excluded for now. Averaging period stored as 'unspecified' because the API does not state it.
- Needs a free OpenAQ API key (`OPENAQ_API_KEY`). Not yet run live.
- 4 new tests (29 total), synthetic fixtures.

## 2026-12-14 — First live test and fixes
- Live smoke test on the founder's laptop: FPJ sitemap works (robots.txt allows, 46 items). GDELT failed (dropped connection, HTTP 429, then 0 items).
- Fetcher now spaces requests per host (8 s for GDELT, 1 s default) and backs off on HTTP 429, with a retry limit.
- Smoke test script reports network errors per source instead of crashing.
- FPJ's /bhopal/ section is treated as a Madhya Pradesh feed, not Bhopal-only (migration 0004).
- 3 new tests (25 total).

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

## 2026-12-15 — Hindi and Dehradun newspapers
- Added Patrika, Naidunia, Amar Ujala and Dainik Jagran (Google News sitemaps, kept to
  Bhopal and Dehradun city desks or headlines naming a city) and Garhwal Post (RSS).
  Each was checked live (robots.txt, feed format) before being switched on.
- Left out Dainik Bhaskar: its robots.txt blocks AI and research crawlers by name.
- New weak place tag: "filed under the publisher's city desk" (confidence 0.4).
- City names in headlines must now be whole words (fixes Bhopalgarh matching Bhopal).
- Sexual-violence stories are labelled automatically, in the same step that stores
  them, and never appear in public search.
- Raw snapshots kept 14 days instead of 30, to fit the free database.
- Topic labels (13 topics, English and Hindi headline keywords, matched word kept as
  the reason). The website can filter on them.
- Government tender portals (CPPP, MP and Uttarakhand e-procurement) checked live from
  GitHub's servers: two reset the connection and one returned an empty page. Tenders
  are on hold.
- Search: `lang` filter. `lang=en` also returns Hindi stories that have an English
  machine translation.
- Translation step (IndicTrans2 distilled, Hindi to English) built and tested with a
  stand-in translator; waits for the HF_TOKEN secret. A non-gated alternative
  (opus-mt-hi-en) was tested live and rejected: it dropped place names entirely.

## 2026-12-15 — Translation without an account; Delhi, Mumbai, Bengaluru
- Translation now uses NLLB-200 distilled 600M (Meta, CC BY-NC 4.0, not gated); first
  live run translated 116 Hindi headlines. IndicTrans2 stays an optional upgrade.
- Added Delhi, Mumbai and Bengaluru: city names in English, Hindi and Kannada; Hindustan
  Times city desks; FPJ's Mumbai desk; OpenAQ stations that name the city and reported
  in the last 7 days, every 3 hours.
- Left out for the metros: The Hindu, Deccan Herald, Prajavani (block AI crawlers by
  name), Indian Express and Loksatta (robots.txt refused), Mid-day (sitemap error),
  Times of India (only very large monthly sitemaps).
