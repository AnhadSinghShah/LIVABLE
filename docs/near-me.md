# Around (called Near Me until December 2026)

## How a search becomes an answer

```
what was typed -> need (nearme-needs.js) -> service category -> the city's entry -> the number whose label fits
                                         -> Bhopal guide, and the officer in the chosen zone
```

- A need says which categories can answer it and what a name or number label must say ("proof") before the page claims the source lists that contact for it. Without proof the page says the source does not say.
- `covers` holds the area only when the source states it. `checked` plus `recheck_days` marks old contacts.
- `backend/tests/test_around_search.py` runs the phrases in `backend/tests/fixtures/around_queries.json`. When a real phrase is misread, add it there first, then add the words.
- Next: official locality lists per Bhopal zone; the missing water and municipal contacts; a cookie-free count of searches that found nothing (needs the founder's approval and a privacy note).
- Where AI could help later: reading phrases the rules miss, choosing only among these needs and never writing a contact. It needs real missed searches to test against first.

Status: **phase 1 built** (government and public services). **Private listings, revenue products, analytics and the business dashboard are not built.** This document is the design for them, so they can be built later without bending phase 1.

## Principle

Near Me is a city utility first and a discovery product second. The public-service directory must stay complete and useful if no business ever pays LIVABLE.

## Phase 1: what is live (`frontend/nearme.html`, `nearme.js`, `nearme-data.js`)

- Reached from the three-dot menu ("Near Me: public services") and every page footer.
- Seven categories: emergency helplines, government hospitals, police, municipal corporation, water and sewage, electricity, garbage and sanitation.
- City chips (default: the city last chosen on the home page), an optional area filter where area-level offices were collected (Dehradun so far), and category chips.
- A "Showing: city, area" line with the entry count, and a search box that matches name, area, address, website, source, numbers and category. Only categories with entries get a chip; categories with nothing collected are named together in one "Not found yet" note.
- Location does not sort by distance: the data has no coordinates per office, and the page says so.
- "Use my location" only on tap. The browser's coarse position is compared with five rough city centres in the page and then dropped. It is never sent, stored or put in the URL. Manual choice is always available.
- Each entry (numbers and Call first, then address): name, address (or "Address not listed by the source"), numbers as tap-to-call links exactly as printed, hours (or "Hours not listed by the source"), official website, Directions (a map search for the name and address, only when an address exists), verification label, source link and the date checked.
- A category with nothing collected says **No verified contact found**. Nothing is filled in.
- All entries are labelled **Officially reported**: copied from an official page, not yet confirmed by calling. **Verified** is reserved for a second, independent check.
- A separate "Citizen submissions" block, empty today, for contacts sent by residents, labelled Citizen submitted and never mixed with official entries.
- Rules for the data are at the top of `nearme-data.js` and enforced by `backend/tests/test_nearme_data.py` (sources must be https and not directory sites; every entry dated and labelled; no sponsored, featured, paid, rank or promoted fields; submissions kept apart).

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
- No payment ever changes how government services are listed, ordered or shown.
- No payment touches editorial content (news, numbers, memory, representatives). Advertisers get no say in coverage, and coverage of a paying business is not softened. Disclose any commercial relationship on stories that mention a paying business.
- No health data: LIVABLE never asks why someone is looking for a clinic and never shares a user's identity or contact details with a business. An enquiry is passed on only with the user's explicit consent for that one enquiry.
- No precise location histories. Location stays in the browser; analytics record city and area chosen, not coordinates.

## Revenue validation (proposed): analytics

Do not assume traffic becomes revenue. Measure first, before selling anything:

| Measure | How, without personal data |
|---|---|
| Searches and views by category and locality | Count events `{city, area, category}` per day; no user id |
| Listing impressions | Count of entries rendered per day |
| Profile visits | Count per profile per day |
| Calls and direction taps | Count of `tel:` and map link taps per entry per day |
| Enquiries | Count submitted, by category |

Implementation sketch: a tiny cookie-free endpoint (Cloudflare Worker or a Supabase RPC with rate limiting) that accepts only those aggregate keys and increments daily counters. No IP stored, no user agent, no session id. This needs the Content-Security-Policy on `nearme.html` widened to that one endpoint and a line on the privacy page, both reviewed when built. Cloudflare Web Analytics already counts page views of `nearme.html`.

Decision gate: after 8 to 12 weeks of public-service traffic, look at taps per category and area. Approach businesses only in categories and areas with steady demand, with the numbers in hand.

## Business dashboard (future)

Businesses sign in to: edit name, hours, contacts, facilities and services (changes reviewed before going live); see impressions, visits, calls, direction taps and enquiries; buy or cancel promotional packages; request verification and upload evidence. Requires accounts, payments (a regulated processor, never card data on LIVABLE), moderation and an audit log. Not started.
