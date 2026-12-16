# Changelog

## 2026-12-16 — Real records for promises, public money, complaints and water (all five cities)
- New `web/data/civic/bhopal.json`: 10 real projects and promises (metro first stretch, GG flyover, Kolar six-lane road, AMRUT 2.0 water works, Bhoj–Narmada gate, 100 e-buses, Mayor Pass, Adampur legacy waste, Smart City TT Nagar, Lower and Shahpura lakes), each step tied to a source; budgets for three years, opposition claims with the mayor's replies; CM Helpline figures; 8 water supply disruptions found in 2026; one recurring issue (the Kolar water line).
- Counts: 10 tracked, 2 delivered (1 with an inspection record), 3 delayed, 3 gone quiet, 2 in progress. Status is derived from the records by a fixed rule, not chosen.
- `backend/livable/civic_data.py` checks every file (sources, labels, dates, status, derived counts); `tests/test_civic_data.py` runs it in CI. Rules in `docs/civic-data.md`.
- Not available, said so in the file: share of this year's budget spent, open/closed/reopened complaint counts, tender records.
- `web/data/civic/dehradun.json`: 12 Smart Cities Mission projects from the CAG performance audit (Report 5 of 2025), with sanction, contract, spending, scheduled and actual completion, and the auditors' own inspections. 5 delivered (4 inspected), 7 gone quiet (the audit is the last public word). Mission money: ₹1,000 crore budget, ₹737.50 crore released, ₹634.11 crore spent to March 2023.
- `web/data/civic/bengaluru.json`: the 22 goals in Bengaluru's Smart City Proposal with the CAG audit's verdict for each (Report 11 of 2025, as of June 2024): 5 achieved, 17 partly achieved, unachieved or not assessable. Mission money: ₹988 crore received, ₹812.06 crore spent. Promise records can now carry `kind: goal` and the auditor's `verdict`.
- `web/data/civic/mumbai.json`: 7 projects (road concreting, Carnac bridge, Sion overbridge, Manori desalination, Gargai dam, GMLR flyover, Mulund dumping ground): 3 delivered, 2 delayed, 2 in progress; 2026-27 budget ₹80,952.56 crore; complaint figures from Praja Foundation's 2026 report; 19 water cuts and disruptions in 2026. Deadlines may now lie in the future.
- `web/data/civic/delhi.json`: Delhi government hospital building from the CAG health audit (Report 3 of 2024, tabled February 2025) with 2026 follow-ups: the 32,000-bed budget promise (1,357 added), six hospitals and five ICU hospitals. 2 delivered (both years late), 4 delayed, 2 gone quiet.

## 2026-12-16 — City archive (court orders) and search that understands questions
- Why: searching "2014 rape case Bhopal" found nothing. Two reasons: news collection only began in December 2026, and sexual-violence stories are never listed (survivor protection). The site gave no explanation for either.
- New `archive_records` table (migration 0018) and `livable-archive` job: orders of the High Court of Madhya Pradesh that name a public body or organisation in Bhopal, from the open Indian High Court Judgments dataset (CC-BY-4.0, AWS Open Data; free). Live test on 2026-12-16: 650,724 orders read for 2010 to 2026, 1,224 kept, dated 2011 to 2025. Each links to the judgment PDF.
- Privacy built into the data: private people are never named ("a private party"), names after "through" are cut, family cases are dropped, and orders that mention sexual offences keep no title or party and are never listed (a database check enforces it). Only their count is public.
- `archive` workflow: weekly, reloads 2010 to now (about 2 minutes, idempotent). Starts working as soon as `DATABASE_URL` exists, like collection.
- Public functions `search_archive` and `archive_coverage` (counts only). `search_documents` is unchanged.
- Website search now reads a question: a year becomes a date range, a city name picks the city, filler words ("case", "what happened", "मामला") are dropped, BDA/नगर निगम map to the names courts use. It says what it understood, shows archive records under news, explains plainly why sexual-violence items are not listed (BNS section 72) with counts where held, and when nothing is found it lists what was searched and what is not collected yet.
- Not yet: older news, Bhopal district (trial) court cases (not in the open dataset), criminal cases whose title does not name Bhopal, topic labels for archive records, safe case summaries for sexual-violence cases.

## 2026-12-16 — Labelling fast enough for the first run
- The first live run after merging labels timed out: the labelling step made several database round trips per story, and from GitHub's runners to the hosted database that took more than 9 minutes for ~2,000 stories. Grouping and labelling now write in a handful of batched statements (3,000 documents in about 2 s locally).
- Collection timeout raised from 15 to 30 minutes (the repo is public now, so minutes are free), and Python output is unbuffered so a slow step shows progress in the log.

## 2026-12-16 — Verification labels, story grouping, corrections, policy pages
- Every story now gets a verification label automatically after each collection (`backend/livable/verify.py`, migration 0017): government publication → Officially reported; two or more outlets with different owners, headlines not copies → Independently reported; otherwise Unconfirmed. Verified, Disputed, Citizen submitted and No public update found are only ever set by a person, and a person's label always wins.
- Headlines from different outlets are grouped into stories with a cautious rule (shared distinctive words, 3-day window, no conflicting city or numbers). Outlets with the same owner (e.g. Dainik Jagran and Nai Dunia) and near-identical headlines count as one source.
- Label changes are logged in `record_history`; new public functions `story_details` and `public_corrections`. Sensitive items never appear in either.
- Website: "Why this label" under each story with the reason, other outlets and label history; new About, Methodology, Corrections and Privacy pages, linked from the footer.
- Hand-researched figures and reel cards that rest on one newspaper report are relabelled Unconfirmed (were Independently reported), per the pre-publish checklist.
- Label descriptions on the site rewritten to match the rules.
- 13 new tests (78 total).

## 2026-12-16 — Daily check for new crime and tree figures
- `check-stat-releases` workflow (daily, 09:10 India time) runs `backend/scripts/check_stat_releases.py`: looks for a newer Mumbai Police monthly report, a new NCRB "Crime in India" edition and a new Global Forest Watch year. If one is out, it opens or comments on a GitHub issue. It never edits the figures: a person reads the release and updates `web/city-numbers.js`.

## 2026-12-16 — City in numbers, city switcher
- New section at the top of the home page: murders, rapes, kidnappings and abductions, thefts and tree cover lost, for each city. Tap a number to see every source behind it in fixed rows: registered by police (FIRs), other official statements, figures printed by newspapers, stories LIVABLE collected (live count from the database) and alleged or unconfirmed (no public count, said plainly).
- Year-by-year, month-by-month and compare-cities bar charts where real figures exist. Compare uses NCRB per-lakh rates when NCRB gives them.
- Figures in `web/city-numbers.js`, all researched by hand on 2026-12-16 with source URL, publication date and check date: NCRB Crime in India 2024 city tables (Delhi, Mumbai, Bengaluru), Mumbai Police monthly reports Jan 2025 to Oct 2026, Global Forest Watch district tree cover loss 2016 to 2025, and newspaper figures for Bhopal and Delhi labelled as such.
- Bhopal and Dehradun are not in NCRB's city tables and publish no monthly police figures that we found: their tiles say so instead of showing a number. Satellite tree loss reads zero for Bhopal, Delhi, Mumbai and Bengaluru because it cannot see city trees; the page says that rather than showing a zero.
- "Good to know" facts per city, each with a source.
- The city dropdown is replaced by a tab strip along the top (scrolls sideways on phones, sliding highlight, arrow keys). Swiping the numbers section sideways also changes city.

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
