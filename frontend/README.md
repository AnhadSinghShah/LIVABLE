# LIVABLE public website (`frontend/`)

A static site, with a few pages drawn by Cloudflare Functions (`functions/`: cases, guides, scorecard, search). Its files are committed as served; after an edit to Around, `backend/scripts/build_site_pages.py` joins each page's scripts into `b/` (never edit that folder) and rewrites the parts it generates: `index.html` (the home page: Around for Bhopal, built from `nearme.html`), `city.html` (Know Bhopal), `styles.css`,
`app.js`, `sky.js` (drawn city skies, used by the reel and by the other cities on `/city`), `config.js` and the self-hosted Inter Tight font.

## What it shows
- **City in numbers** (`numbers.js`, figures in `city-numbers.js`): murders, rapes, kidnappings and abductions,
  thefts and tree cover lost per city. Each tile opens every source behind the figure, in fixed rows, plus charts
  where real figures exist. Live: the crime stories per day (`crime_news_days`) and "Stories LIVABLE collected" (`search_documents`).
  Rules for adding figures are at the top of `city-numbers.js`. The figures are updated by hand; a daily
  workflow (`check-stat-releases`) opens a GitHub issue when a publisher releases something newer.
- **Who represents the city** (`representatives.js`, figures in `representatives-data.js`): each Lok Sabha MP
  whose seat is named after the city, with tabs for overview, Parliament activity, MP fund (MPLADS allocated limit, works recommended, sanctioned, completed and money paid)
  and sources. Collected by hand from sansad.in and the MPLADS dashboard; rules at the top of the data file.
- **Header and ⋮ menu**: Around (`/`), Fix It (`/report`) and Know Your City (`/city`), each with its icon and purpose, then the language link, 112 and the ⋮ menu, whose first page is Track a problem (`/track`). Written into every page by `build_site_pages.py` (`FEATURES`, `MENU`, `shell()`); change the words there. Every other page is listed on `/everything` (`EVERYTHING`): add a new page there.
- **The slip**: what a person acts on is on paper (`.paper` in `styles.css`, which turns the colours over); what they look at stays on night. An answer, a saved complaint number and a public case are slips. One mark (`.ticks`) is one day of waiting, 60 at most. "Say this" is LIVABLE's own wording (`SAYIT` in `nearme.js`), not an official script.
- **Labels**: the border says how firm a fact is (solid block verified, thick officially reported, thin independently reported, dashed unconfirmed, dotted citizen submitted, double disputed). The word is always there.
- **Know Your City** (`city.html`; `hero.js`, `drawStories`, `drawIndex` and `openAt` in `app.js`): the painting and the city's name, three stories of the day (which ones: `brief.js`, shared with the card view; their weight: `LIVABLE_RANK` in `calm.js`; one language at a time), then seven lines that each carry their own answer. A line is a `<details name="ln">`: it opens where it stands, one at a time, without a script. `/city#air` and the other section links open their line. A card's short answer is `index` in `reel-cards.js`, with its label beside it.
- **Sizes** are written in px in `styles.css`; `scale()` in `build_site_pages.py` turns them into rem, so the reader's own text size counts.
- **ⓘ**: one line stays in view, the rest is behind it. `LIVABLE_INFO` (config.js) in scripts, or the same markup by hand. It is a native popover, so it opens without a script. Never put a source, date or label only there.
- **Saved numbers** (`backend/scripts/snapshot.py`, `snapshot.json`): the latest air, and three headlines, written into `city.html` between `<!--saved-->` marks. Scripts replace them with live ones; if they cannot, the saved ones stay. `build_site_pages.py --fresh` renews them; the `refresh-pages` workflow does so every six hours. Cloudflare Pages has no build step: what is committed is what is served.
- **Air**: the average of the latest PM2.5 readings (stations within 3 hours of the newest), the highest
  station, and every station, from `latest_air_quality(city)`, each with India's AQI band as a rough guide; and the last
  24 hours for the station with the most readings from `air_quality_series(city, pollutant, hours)`.
  The 24-hour average is compared with India's PM2.5 standard (60 µg/m³) only when
  readings from at least 16 different hours exist. A negative value, or a time still to come, is dropped (`measured()` in `brief.js`). Latest readings are never judged against that limit, only given a band marked as rough.
- **Ward shapes and places** (`map-data.js`, `map-places.js`): the report form's "use my location" finds your ward and area with them, and Around measures its nearest hospitals with them. The ward map on Know your city was removed on 2026-12-28. Rules at the top of each file, checked by `backend/tests/test_map.py`.
- **Latest news** and **Search**, both from `search_documents` (see `docs/search-api.md`).
- **Around**, formerly Near Me (`nearme.html`, `nearme.js`, search rules in `nearme-needs.js`, data in `nearme-data.js` and one file per city in `nearme-data/`, styles in the generated `around.css`, Hindi pages in `hi/`, who handles what in `bhopal/services.json`, colonies and PIN codes in `nearme-areas.js`): official contacts for public services per city, with source, date checked and label; paid spaces only in `nearme-ads.js`, none sold. Rules at the top of the data file, checked by `backend/tests/test_nearme_data.py`. See `docs/near-me.md`. After editing `nearme.html` or the data, run `python backend/scripts/build_site_pages.py` to rebuild the per-city pages (`nearme/<city>.html`) and `sitemap.xml`. Its scripts sit in the head with `blocking="render"`, so the first paint is the finished page.
- **Know your city** (`memory.html`, data in `memory-data.js`, written into the page by `build_site_pages.py`, no script): hand-researched dated timelines with
  sources, what is unresolved, and RTI questions addressed to named offices. One timeline so far: Bhopal's Upper Lake.
  Rules for adding entries are at the top of `memory-data.js` and checked by `backend/tests/test_memory_data.py`.
- **About**: what is collected now, the seven verification labels, and what comes next.

It shows no sample data. If the database is not connected, empty or failing, the page says so.

## Reel (`reel.html`)
A phone-first swipe feed. See `docs/reel.md`. Hand-researched cards live in `reel-cards.js`; sample cards are marked on screen.

## Rules the page follows
- Publication date only when the publisher states it. Otherwise "Date not given by publisher"
  plus when LIVABLE first saw it. `source_seen_at` is never shown as a publication date.
- A Hindi story shows the publisher's Hindi headline first, with the English under it, marked "Machine-translated".
- Items without a verification label show "Not yet labelled", which is not one of the seven labels.
- The city is changed with the round button beside its name (swipe the numbers section to change city too).
- City filter means "tagged": the headline names the city, or the paper filed it under its city desk
  (which also carries state news). The page says "Tagged Bhopal" and explains this. Readers can switch to "Everything collected". If nothing
  mentions the city yet, the page switches to everything and says so.
- No cookies. The only third-party requests are the database and Cloudflare Web Analytics (cookie-free visit
  counts; script tag at the end of every page, site created with automatic injection off). A Content-Security-Policy
  allows only LIVABLE's own Supabase host plus `static.cloudflareinsights.com` (script) and `cloudflareinsights.com` (beacon); `_headers` adds the headers a `<meta>` tag cannot set (no framing, HSTS).

## Connect
Put the Supabase project URL and the **publishable** (anon) key in `config.js`. Never the service_role key.
The anon role must only be able to EXECUTE the read functions, with no direct table access.

## Put it online (free)
Any static host works. For a private GitHub repository, Cloudflare Pages or Netlify:
connect the repository, set no build command, and set the output directory to `frontend` (the repository also has a `wrangler.toml` that says so).

## Test locally
Links use the addresses Cloudflare serves (`/city`, not `/city.html`), so use a server that does the same: `npx wrangler pages dev frontend`, or `npx serve frontend`.
