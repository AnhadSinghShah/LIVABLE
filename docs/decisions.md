# Architecture decision log

Each entry: date, decision, why, and what would make us revisit it.

## 2026-12-29 — The emergency bar is deep blush, at the bottom, and never for sale
- **Why:** the brief asked for terracotta, which the founder replaced on 23 December. The bottom of the screen is where a thumb reaches.
- **Effect:** 112, 108, nearest hospital and "Send where I am" on every Around screen. The hospital list holds government hospitals only, ordered by distance. No ad beside words that sound like a risk to life.
- **Not claimed:** ambulance dispatch, live tracking, bed counts, trauma level or empanelment. LIVABLE runs none of the first three and has no source for the others.
- **Revisit when:** an official source publishes those facts, or an ambulance service signs an agreement to answer.

## 2026-12-24 — livable.today is the address; the old ones redirect at Cloudflare
- **Why:** founder bought the domain. One address keeps search results and shared links together.
- **Effect:** `SITE` in `backend/scripts/build_site_pages.py` is the address for built pages. A Cloudflare Bulk Redirect sends `livable.pages.dev` and `www.livable.today` to `https://livable.today` with a 301, keeping path and query.
- **Rules for the redirect:** "Include subdomains" stays off, or every preview (`<branch>.livable.pages.dev`) would redirect too. `/google4c64752201bab33b` and `/google4c64752201bab33b.html` are left out, because Google does not follow a redirect to another domain when it checks who owns the old address.
- **Keep:** the redirect for at least a year (Google asks for 180 days at minimum).

## 2026-12-23 — Blush replaces rust as the brand accent
- **Why:** founder decision. Colours close to saffron can look political in India; LIVABLE must stay neutral.
- **Effect:** `--blush` and `--deep` in the CSS; no orange, saffron or strong party colour in the interface, logo or posts. See `design-language.md`.
- **Revisit when:** a party adopts a similar pink as its colour in a city LIVABLE covers.

## 2026-12-23 — Around is the product, Bhopal first, and LIVABLE is commercial
- **Why:** founder decision, after reading the site as an investor would. Replaces "LIVABLE is non-commercial" below.
- **Effect:** Around is the home page; the old home page is City memory (`city.html`). The other five cities are frozen in Beta: collection keeps running, because a gap in the record cannot be filled later, but no new work goes into them.
- **Must happen before the first paid ad:** Meta's NLLB-200 (CC BY-NC 4.0) translates the Hindi headlines and may not be used commercially. IndicTrans2 (MIT) is already supported in `translate.py`, for Hindi only: accept its terms on Hugging Face, set `HF_TOKEN` and `TRANSLATE_MODEL=indictrans2`, and compare quality first. Open-Meteo's free tier is also non-commercial; it was never switched on.
- **Revisit when:** Bhopal has four weeks of real use, or a sponsor pays.

## 2026-12-14 — LIVABLE is non-commercial (replaced 2026-12-23)
- **Why:** founder decision.
- **Effect:** Open-Meteo free tier becomes usable. Copyright, DPDP and scraping bans still apply in full; Google News remains unusable (its terms forbid robots regardless of purpose).

## 2026-12-14 — Bhopal first, Dehradun second on the same pipeline
- **Why:** proves repeatable city onboarding early without doubling initial risk.
- **Effect:** `sources.city_id` and city-level `places` rows from day one. Dehradun sources added in Stage 3.

## 2026-12-14 — Hindi originals with labelled English translations
- **Why:** much local reporting is in Hindi; English-only would itself create blind spots.
- **Effect:** `document_translations` table; translations carry their method (`llm:<model>` or `human:<user>`).

## 2026-12-14 — One PostgreSQL database (PostGIS, pgvector) at the centre
- **Why:** one system for records, geography and later semantic search; nothing else to operate.
- **Revisit when:** measured load or query patterns outgrow it. No Kafka, Elasticsearch, graph DB or microservices until then.

## 2026-12-14 — Plain SQL migrations with a checksum guard
- **Why:** readable by anyone; an edited, already-applied migration is an error, not a silent drift.

## 2026-12-14 — Sources start inactive
- **Why:** no source counts as integrated until its adapter passes a live smoke test. Prevents claiming integrations that don't work.

## 2026-12-14 — Store metadata and short extracts, not full article text
- **Why:** copyright risk. Revisit only with advice from an Indian media lawyer.

## 2026-12-14 — No "Verified" label in Phase 1
- **Why:** verification needs human review. Automated ingestion can only honestly say "Officially reported" or "Independently reported".
