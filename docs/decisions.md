# Architecture decision log

Each entry: date, decision, why, and what would make us revisit it.

## 2027-01-02 — Urgent service news goes before the evidence order
- **Why:** a person has to act on a water cut today. One paper is often the only source for it. Evidence still orders everything else, and the label is always shown.
- **Limits:** a list of words decides what is urgent, so unusual wording can be missed and a wrong report from one paper can lead for up to 12 hours.
- **Revisit when:** a false or stale alert has led the brief.

## 2026-12-30 — A painting instead of the photograph, and one serif for headlines
- **Why:** founder decision, after the brand board: calm surfaces and editorial headlines. Replaces "one typeface" and the Bhopal photograph of 22 December.
- **Limits:** the painting comes from a photograph whose photographer and date are not recorded, and the page says so. Bhopal's lake is shown for Bhopal only.
- **Revisit when:** the photograph's owner is known, or a Devanagari serif is wanted for Hindi headlines.

## 2026-12-30 — Around is the home page again; three pillars, no new features
- **Why:** founder decision: every problem's answer within two taps of `/`. Replaces the case-first home page of 29 December. Cases stay at `/track` and `/scorecard`.
- **Effect:** `/` and `/hi/` are Around for Bhopal; `/nearme/bhopal` redirects. The bar is Around, Fix It, Know Your City.
- **What is kept in the address:** an ordinary problem (`/?need=water`) and the city. An emergency, a health or helpline need, typed words and an area stay in the tab's own history, because an address is shared, logged and seen over a shoulder.
- **"Officially reported"** is written only where an official body is the source. A newspaper keeps its own name.
- **Revisit when:** reports sent through `/report` fall for two weeks.

## 2026-12-29 — The product is the public case, not the directory
- **Why:** founder decision. "Every Bhopal civic problem, tracked publicly until it is fixed." Replaces "Around is the product" below.
- **Effect:** three actions on the home page: Report, Track, Know Bhopal. `/fix/<need>` moved to `/guide/<topic>` with a 301. News and air sit below the cases. Bhopal only.
- **Measured by:** verified fixes, not visits. "Verified fixed" never rests on a department's word alone.
- **No phone number or one-time code:** the photo, the bot check, one report per phone in 3 days and the owner's look are the guards. Add a code only if abuse gets past them.
- **Revisit when:** 100 real cases are in, or a department asks to answer on the page.

## 2026-12-29 — The emergency bar is deep blush, at the bottom, and never for sale
- **Why:** the brief asked for terracotta, which the founder replaced on 23 December. The bottom of the screen is where a thumb reaches.
- **Effect:** 112, 108, nearest hospital and "Send where I am" on every Around screen. The hospital list holds government hospitals only, ordered by distance. No ad beside words that sound like a risk to life.
- **Not claimed:** ambulance dispatch, live tracking, bed counts, trauma level or empanelment. LIVABLE runs none of the first three and has no source for the others.
- **Revisit when:** an official source publishes those facts, or an ambulance service signs an agreement to answer.

## 2026-12-29 — Health partners pay a fixed monthly fee, never per lead
- **Why:** the National Medical Commission's guidelines of 6 October 2026 bar a "lead-generation fee" and payments to online platforms tied to individual patients (8.1 vii and viii), and bar paid ranking of doctors (9.4). LIVABLE read [a copy published by Medical Dialogues](https://medicaldialogues.in/pdf_upload/2026/10/07/nmc-guidelines-on-ethical-advertising-and-public-communication-478642.pdf), not the Commission's own page. A lawyer must check this before the first contract.
- **Effect:** no price per call, booking or patient. `partner_counts` has no "lead" kind and refuses emergency places. "Verified" is one of LIVABLE's labels and is not for sale. No insurance leads: selling insurance online needs approval from the regulator.
- **Revisit when:** a lawyer has read the guidelines, or they change.

## 2026-12-29 — One address per question: no copies for search engines
- **Why:** Google treats many near-identical pages made for search as spam, and so would a reader.
- **Effect:** a page exists where LIVABLE has something of its own to say: 85 ward pages and 32 PIN pages. `/fix/<problem>/bhopal` redirects to `/fix/<problem>`, and `/bhopal/power-cuts/<zone>` to `/bhopal/power-cuts`, because no source gives power cuts by zone. No pages for the five frozen cities.
- **Revisit when:** a power company publishes cuts by zone, or a second city leaves Beta.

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
