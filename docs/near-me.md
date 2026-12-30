# Around (called Near Me until December 2026)

## How a search becomes an answer

```
what was typed -> need (nearme-needs.js) -> service category -> the city's entry -> the number whose label fits
                                         -> Bhopal guide, and the officer in the chosen zone
```

- A need says which categories can answer it and what a name or number label must say ("proof") before the page claims the source lists that contact for it. Without proof the page says the source does not say.
- `covers` holds the area only when the source states it. `checked` plus `recheck_days` marks old contacts. `calls` (in the city's file; rule at the top of `nearme-data.js`) records LIVABLE's own calls; old or unanswered numbers sink below fresher ones.
- `backend/scripts/recheck_numbers.py`, run nightly by `recheck-numbers.yml`, keeps the GitHub issue "Around numbers to call". The repository is public, so no counts and no officer's name go in it.
- `backend/tests/test_around_search.py` runs the phrases in `backend/tests/fixtures/around_queries.json`. When a real phrase is misread, add it there first, then add the words.
- Who handles what in Bhopal lives in `frontend/bhopal/services.json`, modelled on the Open311 service list. Its rules are at its top. The search's names, the answers, the `/guide/` pages and `/bhopal/services` are built from it by `build_site_pages.py`; never edit `nearme-services.js` by hand.
- One shape for every need, in `plan()` in `nearme.js`: who, coverage, one call, next steps, sources. A new need with a written guide needs only data ("short", "phones", optional "takes" and "covers").
- One big button. When the zone is known or likely it is that zone's officer (the founder's choice, 22 December); otherwise 155304. Everything else is under "Other numbers", "Nobody answered?" and "How we know". A ward match still says "Likely".
- Ward, colony or PIN to zone: `place()` in `nearme-needs.js` reads it, from the ward list in `nearme-data/bhopal.js` and the outlines matched in `nearme-areas.js`. That file is written by `backend/scripts/bhopal_areas.py`, run by hand when a source changes. More than one zone means no zone is claimed. The area is kept in the browser only, as typed.
- "What's near me" (Bhopal): `areaPage()` and `fillArea()` in `nearme.js` load `representatives-data.js` and `reel-cards.js` only when opened, and ask `search_documents` for headlines naming the ward. The ward stays in the browser's own storage.
- Paperwork needs (`desk:true`: food licence, shop licence, property tax) leave out the parts that only fit a fault. The food guide sits at the top level of `nearme-data.js` and answers in every city.
- Paid spaces: `nearme-ads.js`, rules at its top, checked by `backend/tests/test_nearme_ads.py`. To sell one, add one row. Taps on an ad's phone number are counted with need `ad`.
- `?need=water` opens an answer; the WhatsApp share uses it. The text carries the problem, the number on the card, the zone and the source, never the sender's ward, colony or words.
- Saved complaints (`livable-complaints` in the browser): `kept()`, `keptCard()`, `notFixed()` in `nearme.js`. The time limit is `limit_days` under `next` in `nearme-data/bhopal.js` and counts only for complaints that helpline took. No office has one.
- Contacts: `nearme-data.js` holds the rules and what every city shares; `nearme-data/<city>.js` holds one city. A page loads its own city, and `withCity()` in `nearme.js` fetches another when it is chosen.
- After changing any script, stylesheet or page, run `build_site_pages.py`. It cuts `around.css` from `styles.css`, joins each page's scripts into one file and shrinks it (`BUNDLES`), writes it to `frontend/b/` under a name marked by its contents, and writes the offline list and cache name in `sw.js`. A test fails if this was forgotten.
- Offline: `sw.js` saves Around after one visit. Files in `/b/` come from the saved copy; pages come from the network first. Database answers (news, air, headlines near you) are never saved.
- Search pages: `zone_page()` and `guide_page()` in `build_site_pages.py` write `bhopal/zone-<n>`, `hi/bhopal/zone-<n>` and `guide/<slug>`, `hi/guide/<slug>`; `llms.txt` and the sitemap come from the same data. Hindi for the written text sits beside the English in `services.json` (`gap_hi`, `steps_hi`, `first_hi`, `officer_hi`). A zone office gets an address only when an official page prints one: put it in `address` in `nearme-data/bhopal.js` and the page shows it.
- A Beta city goes back into the sitemap in `sitemap()` once it matches Bhopal.
- Hindi: every label in `nearme.js` is written as `L('English','हिंदी')`; data uses a twin field (`name_hi`, `tip_hi`) read by `T()`. The choice is `livable-lang` in the browser. `test_around_card.py` fails if a card shows an English word in Hindi, so add both when adding a label.
- `nearme/<city>` is built from `nearme.html` by `build_site_pages.py`. The home page (`index.html`) is written by hand, and the script fills in its contact list; the script also writes every address in `b/`, so type the plain name (`report.js`) and run it. `fix/<need>` exists so a WhatsApp share shows that answer's own title.
- The five investor numbers, for the last 28 days (paste in the Supabase SQL editor). A phone's "first" and "back" can fall in different windows, so the return share is approximate until both have run for two months:

```sql
WITH c AS (SELECT kind, sum(n) n FROM around_counts WHERE city='bhopal' AND need NOT IN ('ad','area') AND day > current_date - 28 GROUP BY 1),
     u AS (SELECT kind, sum(n) n FROM around_use WHERE city='bhopal' AND day > current_date - 28 GROUP BY 1)
SELECT (SELECT n FROM c WHERE kind='call') / 4 AS call_taps_per_week,
       round(100.0 * (SELECT n FROM u WHERE kind='back') / nullif((SELECT n FROM u WHERE kind='first'), 0)) AS came_back_pct,
       round(100.0 * (SELECT n FROM u WHERE kind='answered') / nullif((SELECT sum(n) FROM u WHERE kind IN ('answered','missed')), 0)) AS answer_rate_pct,
       round(100.0 * (SELECT n FROM c WHERE kind='worked') / nullif((SELECT sum(n) FROM c WHERE kind IN ('worked','failed')), 0)) AS call_worked_pct;
```

  The fifth, the "very disappointed" share, needs a survey, which is not built.
- Counts: `around_count()` adds one; read them in the Supabase SQL editor: `select need, number, kind, sum(n) from around_counts where day > current_date - 30 group by 1,2,3 order by 4 desc;`. Use "failed" to decide which numbers to re-check first. The answer rate is shown on the site from 100 searches, with a note that it can be gamed. Before a sponsor pays by the answer rate, limit it too.
- `around_count()` is limited (migration 0025): one connection counts 3 times a day per number and kind, 20 a day in all. Totals from before it went live could be faked, so give sponsors only days after that. `around_use_add()`, behind the answer rate, is still not limited.
- Before the first real ad: replace the NLLB translation model (its licence bars commercial use), and write the contract rules (facts only, no "best", refund if removed).
- Next: an official ward and colony list per zone from the corporation (an RTI is the honest route); the missing water and municipal contacts elsewhere.
- Where AI could help later: reading phrases the rules miss, choosing only among these needs and never writing a contact. It needs real missed searches to test against first.

Status: **phase 1 built** (government and public services). **Private listings, revenue products, analytics and the business dashboard are not built.** This document is the design for them, so they can be built later without bending phase 1.

## Principle

Near Me is a city utility first and a discovery product second. The public-service directory must stay complete and useful if no business ever pays LIVABLE.

## What is live

First screen: search and mic, a row of common needs, six problem tiles, shop and property pills, "More problems", "New to Bhopal?", "Your area". Every number is in "All numbers in <city>". A 44-pixel row with 112, 108, nearest hospital and "Send where I am" sits under the search box on every screen, and scrolls with the page. The city name in the heading is the city menu.

A refresh or Back returns to the same problem, open folds and scroll position. `save()` and `restore()` in `nearme.js` keep them in the tab's own history entry (`history.state`), never in the address, so a search for the women's helpline does not show in the browser history.

### Emergencies and location

- `sosBar()` in `nearme.js`. It never holds a paid space, and `ad()` shows nothing when the words typed sound like a risk to life.
- Location is asked for only after a tap on "Hospital" or "Send where I am", is used on the phone and is never sent to LIVABLE. Without it, a ward or area works. `Permissions-Policy` allows it on Around's pages only (`_headers`).
- Distances are straight lines from OpenStreetMap points in `map-places.js`, measured in `km()`. The minutes are a guess and say so: no route or traffic is read. JP Hospital has no point, so it is measured to the area its address names, and says "About".
- The list has government hospitals only. No page read so far states 24-hour emergency, trauma level, ICU, or Ayushman and CGHS cover for any of them, so nothing is shown. When a page does, add a field with its source and date; do not infer it from the hospital's size.
- "Send where I am" writes one WhatsApp or SMS message. It does not follow anyone, and nobody at LIVABLE receives it. LIVABLE dispatches nothing and must not say it does.
- "Large text" is `livable-large` in the browser and `html.lg` in `styles.css`.
- `live()` shows today's planned power cuts, from headlines, and PM2.5 above 90, both with their source and time.
- `planned_care`, `blood`, `medicine` and `passport` answer in every city (`everywhere: true` in `services.json`) and have no `/fix` page.
- Checks: `backend/tests/test_around_near.py`.

### Partner record

The fields and rules of a paid space are at the top of `frontend/nearme-ads.js`. "Verified" is LIVABLE's own dated check, lists what was looked at, lapses, and is never part of the price. A hospital pays a fixed fee for a period: the medical commission's guidelines of 6 October 2026, read in [a copy published by Medical Dialogues](https://medicaldialogues.in/pdf_upload/2026/10/07/nmc-guidelines-on-ethical-advertising-and-public-communication-478642.pdf), bar lead-generation fees and payment tied to individual patients (8.1 vii and viii). A lawyer must read them before the first contract. The card calls `partner_count()` for daily totals; without that database function it shows and works the same, uncounted.

- A category with nothing collected says so. Nothing is filled in.
- Entries are **Officially reported**: copied from an official page, not confirmed by calling. **Verified** is reserved for a second, independent check.
- Rules for the data are at the top of `nearme-data.js` and enforced by `backend/tests/test_nearme_data.py`.

### Coverage on 19 December 2026 (58 entries)

| City | What is there | Known gaps |
|---|---|---|
| Bhopal | District helplines, AIIMS, JP District Hospital, BMHRC, Municipal Corporation office and helpline (155304), 21 zone offices (zonal officer, sanitation and garbage in-charge, water works and sewage engineer), MPCZ electricity | Police stations (official MP Police sites fail their certificate check), which localities are in each zone, city-wide water utility contact |
| Dehradun | District helplines, Doon, Coronation, AIIMS Rishikesh (no numbers on the source), Nagar Nigam, Jal Sansthan with 5 area divisions, UPCL with 8 area sub-divisions | Police stations, garbage |
| Delhi | AIIMS, Safdarjung, MCD call centre, Delhi Jal Board, the three electricity distributors | District helplines, police stations, NDMC and Cantonment, garbage |
| Mumbai | District helplines, KEM, JJ, GT, St George, BMC disaster helpline, BMC sewerage helpline, BEST electricity | Suburban district, police stations, garbage, Tata Power and Adani contacts |
| Bengaluru | District helplines, Victoria, Bowring, Vanivilas, K.C. General, BWSSB, BESCOM | Municipal body (contact not yet checked), police stations, garbage |

Sources: district portals (`*.nic.in`, `mumbaicity.gov.in`), the utilities' own sites, the hospitals' own sites and 112.gov.in. The AIIMS Bhopal number on the district portal is a digit short, so the hospital's own enquiry numbers are shown and the discrepancy noted.

### Next for phase 1
1. Police stations by area from each police website (this is what makes "area" useful in every city).
2. Move entries into the database (`public_services` table with source rows and correction history, like `statistics`) and add a monthly job that re-reads each source page and flags changed numbers for a human to re-check.
3. Call-check a sample and promote confirmed entries to Verified, recording who checked and when.
4. A submission form for residents (into a moderation queue, never straight onto the page).

## Phase 2 (proposed): private services

Separate listing type, separate section, never in the government list.

- Categories: private hospitals, clinics, diagnostic labs, ambulance services, pharmacies, later other useful local businesses.
- Where shown: below all government entries for the same category, under a heading such as "Private providers". A government entry is never pushed down, hidden, re-ordered or visually outweighed by a private one. Emergency helplines stay first and alone.
- Data: `business_profiles` table, distinct from `public_services`, so no query can mix them by accident. Fields: name, category, address, ward, phones, hours, facilities, website, owner account, verification status and evidence, plan, created and updated dates.

### Revenue products
1. **Sponsored listing**: one slot at the top of the private section per category and area, always labelled **Sponsored** in text (not only colour), with "Why am I seeing this?" explaining it was paid for.
2. **Featured profile**: richer card (photos, facilities, timings). Labelled Sponsored when shown because of payment.
3. **Premium information page**: a full profile page for the business; editorial pages never link to it as a recommendation.
4. **Call, direction and enquiry links**: tracked counts (see analytics), no recording of calls.
5. **Verified business badge**: earned, not bought. Criteria must be public, e.g. registration document checked against the government register (clinical establishment registration, drug licence for pharmacies, NABL for labs), address visited or video-verified, phone answered. Renewed yearly; removed on a substantiated complaint. Paying does not grant it, and lack of payment does not remove it.
6. **Monthly report** for the business: impressions, profile visits, calls, direction taps, enquiries, by category and area.

### Hard rules
- Fixed monthly fee only for hospitals, labs and doctors; never per lead, call or patient (`docs/decisions.md`, 2026-12-29).
- No payment ever changes how government services are listed, ordered or shown.
- No payment touches editorial content (news, numbers, memory, representatives). Advertisers get no say in coverage, and coverage of a paying business is not softened. Disclose any commercial relationship on stories that mention a paying business.
- No health data: LIVABLE never asks why someone is looking for a clinic and never shares a user's identity or contact details with a business. An enquiry is passed on only with the user's explicit consent for that one enquiry.
- No precise location histories. Location stays in the browser; analytics record city and area chosen, not coordinates.

## Revenue validation (proposed): analytics

Do not assume traffic becomes revenue. Measure first, before selling anything:

| Measure | How, without personal data |
|---|---|
| Searches and views by category and locality | Count events `{city, area, category}` per day; no user id |
| Paid card shown, and its button tapped | **Built, waiting for a partner** (migration 0040): `partner_count(partner, place, kind)`. Read with `select partner, place, kind, sum(n) from partner_counts where day >= date_trunc('month', current_date) group by 1,2,3 order by 1,2,3;`. Totals only, never a price per tap |
| Listing impressions | Count of entries rendered per day |
| Profile visits | Count per profile per day |
| Calls and direction taps | Count of `tel:` and map link taps per entry per day |
| Enquiries | Count submitted, by category |

Call taps and "Did the call work?" are built (see the top of this file). The other rows are not.

Decision gate: after 8 to 12 weeks of public-service traffic, look at taps per category and area. Approach businesses only in categories and areas with steady demand, with the numbers in hand.

## Business dashboard (future)

Businesses sign in to: edit name, hours, contacts, facilities and services (changes reviewed before going live); see impressions, visits, calls, direction taps and enquiries; buy or cancel promotional packages; request verification and upload evidence. Requires accounts, payments (a regulated processor, never card data on LIVABLE), moderation and an audit log. Not started.
