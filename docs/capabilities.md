# Capabilities

Updated: 2026-12-14. Only items under **Done** exist in code and have passing tests.

## Done
- Database schema for sources, fetch runs, raw snapshots, documents, translations, places, place links, labels, air quality, tenders and correction history.
- Migration runner with checksum guard.
- Seed data: Bhopal and Dehradun city records (no geometry yet); 9 researched sources, all inactive.
- Schema tests.
- News ingestion (Stage 1): robots.txt check, content-hashed raw snapshots, Free Press Journal Bhopal sitemap adapter, GDELT adapter (Bhopal, India sources), dedupe by URL, run logging, consecutive-failure alerts, `livable-ingest` CLI for smoke tests and cron. 22 tests passing, all against synthetic fixtures.

- Air quality runner for OpenAQ reference monitors (Bhopal, Dehradun); synthetic-fixture tests only.

## Pending (Phase 1, in order)
0. Live smoke test of FPJ and GDELT from a machine with internet access, then switch them on.
2. Air quality: live test of OpenAQ and data.gov.in, hourly station readings (Stage 2).
3. Tenders, Hindi news with translation, Dehradun sources and gazetteer (Stage 3).
4. Ward boundaries, place and category tagging with evidence (Stage 4).
5. First dashboard: overview, feed, ward map, public sources page (Stage 5).

## Proposed (later phases)
- Event matching and timelines, semantic search, assistant (Phase 2).
- Issue tracking, satellite comparisons, tree-cover layers (Phase 3).
- Citizen submissions with privacy controls (Phase 4).
- Investigation dossiers (Phase 5).

## Added 2026-12-15
- Collects headlines from Patrika, Naidunia, Amar Ujala, Dainik Jagran (Hindi) and
  Garhwal Post (English, Dehradun) every 3 hours (every hour from 2026-12-22, once the `hourly`
  environment's wait timer is set). Live-tested on GitHub Actions.
- Hides sexual-violence stories from public search automatically (keyword rule, leans
  towards over-hiding). Not yet reviewed by a person; no review screen exists yet.
- Does not yet: read article text, translate headlines, tag wards or topics.

## Added 2026-12-15 (reel prototype)
- IMPLEMENTED: swipeable reel at frontend/reel.html with live air and news cards, 3 researched follow-up cards, follow/share/install, "since you last looked".
- MVP NEXT: promises/issues table in the database so follow-up cards are data, not a JS file; English translation for every Hindi headline; daily "what changed" card.
- FUTURE: ward cards, promise clock linked to tenders, push alerts for followed topics.

## Added 2026-12-16 (city in numbers)
- IMPLEMENTED: "City in numbers" section on the home page (frontend/numbers.js, frontend/city-numbers.js). Hand-researched figures with sources; live count of matching news headlines; charts only where real figures exist. Since 2026-12-29 crime figures open as graphs with crime stories per day (`crime_news_days`).
- IMPLEMENTED: tab-strip city switcher with swipe.
- NOT POSSIBLE YET: daily police (FIR) counts for Bhopal; the police portal needs a login and publishes no totals.
- NOT YET: Delhi Police and Bengaluru City Police periodic figures; official district figures for Bhopal and Dehradun; NCRB 2022 and 2023 city figures for rape and theft; official tree-felling permissions. Figures are a static file; they should move into the database (a `statistics` table with source rows) and be refreshed by a job when NCRB or the police publish.

## Added 2026-12-16 (city archive)
- IMPLEMENTED: archive of High Court of Madhya Pradesh orders naming a Bhopal public body or organisation, 2011 to 2025 (1,224 records in the live test), from the CC-BY-4.0 open dataset. Weekly reload. Private people never named; sexual-offence orders counted, never listed.
- IMPLEMENTED: related search when nothing matches every word: any one word (singular or plural), the subject the words point to, similar spelling (search_similar), then all cities; each result says why it is shown.
- IMPLEMENTED: search understands year, city and filler words in English and Hindi; shows what it understood, archive results, a survivor-protection notice, and an honest "no record found yet" listing what was searched.
- NOT YET: older news (needs a lawful source: publisher archives with permission, GDELT history, Wikipedia timelines); Bhopal district court cases (the open district dataset has no Bhopal data as of 2026-12-16); topic labels for archive records; Dehradun, Delhi, Mumbai, Bengaluru archives (same dataset covers their High Courts: Uttarakhand, Delhi, Bombay, Karnataka); safe case summaries for sexual-violence cases.

## Added 2026-12-16 (verification)
- IMPLEMENTED: automatic verification labels (Officially reported / Independently reported / Unconfirmed) with reasons; story grouping across outlets; owner groups; copy detection; label change log; public `story_details` and `public_corrections`; About, Methodology, Corrections, Privacy pages.
- NOT YET: a review screen for a person to set Verified / Disputed / No public update found or to split a wrong grouping (today this needs a SQL insert with `applied_by 'user:<name>'`); article-text comparison to detect shared press releases; a contact email for corrections (GitHub issues for now); lawyer review of the policy pages.

## Added 2026-12-17 (city memory)
- IMPLEMENTED: City memory page (frontend/memory.html) with one hand-researched timeline, Bhopal's Upper Lake: 14 dated entries with event date and report date kept apart, verification labels, sources; an "unresolved" list; six RTI request drafts addressed to named offices.
- NOT YET: a second source for the 13 entries that rest on one newspaper (the NGT's own orders on greentribunal.gov.in are the obvious next check); the March 2022 buffer notification itself; MPPCB's own water quality data for the lake; timelines for other places or cities; timelines stored in the database and linked to collected stories (today a static file, like city numbers).
- PROPOSED (ideas from the 2024 prototype, to rebuild only with sources): an evidence panel that sorts a topic's material into fact, contradiction, missing record and question to ask; residents adding RTI replies they received (needs the citizen-submission privacy rules first); a sourced list of public data sources per city.
- DROPPED from the prototype: keyword-matched "investigate" answers presented as research, a script generator framed to "make people uncomfortable", and any figure without a source.

## Added 2026-12-19 (Near Me)
- IMPLEMENTED: Near Me page (frontend/nearme.html) with 58 hand-collected government and public-service contacts across five cities, each with source, date checked and label. City, area (Dehradun) and category filters; location used once in the browser to pick the nearest city, never sent or stored. "No verified contact found" where nothing official was found.
- NOT YET: police stations by area; data in the database with a re-check job; call-verified entries; resident submission form.
- PROPOSED (not built): private listings, Sponsored labels, verified business badges, aggregate analytics and a business dashboard. Design in docs/near-me.md.
## Added 2026-12-16 (water)
- IMPLEMENTED: "Water in <city>" tiles (stored water; water lost or misused) in web/city-numbers.js, hand-researched with sources, dates and labels; live news counts.
- PENDING: official daily lake and reservoir readings (CWC, BMC, KSNDMC) and CGWB groundwater; these sites refuse connections from outside India, so they cannot be collected automatically from GitHub Actions. Bhopal Upper Lake, Kolar and Kerwa daily levels; Dehradun water figures.
- PROPOSED: a collector run from a machine in India, or a free Indian-hosted relay, if one can be found that respects the sites' terms.

## Added 2026-12-22 (Around, formerly Near Me)
- IMPLEMENTED: one answer card per need, ward-to-zone for Bhopal ("Likely", from a newspaper), speech input where the browser has it, RTI drafts, an empty space marked "Ad".
- IMPLEMENTED IN CODE, starts after the migration runs: daily totals of call taps and "Did the call work?" (`around_counts`).
- IMPLEMENTED: a complaint number kept on the resident's own phone, "Fixed?" on return, and an RTI draft past the helpline's own limit. NOT YET: official time limits for BMC or MPCZ (not found).
- IMPLEMENTED: a Hindi switch for all of Around, and an answer card with one call button first. PENDING: a check of the Hindi by a second Hindi reader; the rest of the site and the written lists are English only.
- IMPLEMENTED: "What's near me" for Bhopal wards; food licence, shop licence and property tax needs; WhatsApp share; labelled paid spaces (none sold).
- IMPLEMENTED IN CODE, starts after migration 0025 runs: a daily limit per connection on call and "Did the call work?" counts.
- IMPLEMENTED: Bhopal ward number, colony (50 biggest mapped, plus Kolar Road) or PIN code to a likely zone, remembered in the browser. PENDING: colonies with no outline on OpenStreetMap, and ward boundaries newer than the 2022 list.
- IMPLEMENTED: LIVABLE's own calls shown with their date, old or unanswered numbers moved below fresher ones, a nightly list of numbers to call (GitHub issue). PENDING: the calls themselves, none is on record.
- NOT YET: a limit on the answer-rate totals, counting searches that found nothing, ward-level spending, ward to MLA.
- PROPOSED: official ward and colony lists, showing residents' results, real sponsors.
- IMPLEMENTED: need-based search in all six cities by word and phrase rules (no AI), urgent answers with 112 first, reasons and coverage taken from the source or stated as missing, contacts marked for a re-check after 90 days.
- PENDING: localities per Bhopal zone, map positions, water contacts for Lucknow and Mumbai, a municipal contact for Bengaluru, complaint steps outside Bhopal.
- PROPOSED: a cookie-free count of searches that found nothing.

## Added 2026-12-22 (Bhopal gaps)
- IMPLEMENTED: Bhopal mayor, commissioner, council president, 85 ward councillors and city MLAs; Kolar dam level (Central Water Commission); NCRB district crime figures 2018 to 2022. All copied by hand with source, date and label.
- PENDING: a current Upper Lake level; councillors' parties; an automatic weekly dam reading (the Commission's site refuses the project's servers); official Bhopal crime figures after 2022.

## Added 2026-12-22 (city map, follow-up dates)
- REMOVED 2026-12-28 at the owner's request: ward map of Bhopal ("Where it is happening").
- IMPLEMENTED: whose move, last checked and next check on Still open items, with a daily reminder when a check is due; Beta labels.
- IMPLEMENTED: OpenStreetMap positions for more places and three services.
- PENDING: positions for the other services and places not found by name, current ward and zone boundaries, maps for other cities, whose move on the Upper Lake items, a final 2025-26 revenue total.

## Added 2026-12-23 (Around first)
- IMPLEMENTED: separate answers for dirty tap water and electricity bills, danger advice first, and a next step when nothing matches. PENDING: phrases from real searches.
- IMPLEMENTED: one Bhopal service list of 38 problems with authority, sources and certainty, published at `/bhopal/services` and as `services.json`. PENDING: who removes dead animals, handles monkeys and looks after public toilets.
- IMPLEMENTED: Around as the home page, City memory at `/city`, a page and share card per Bhopal answer, About sections on the founder and money.
- IMPLEMENTED: the written contact list stays in every Around page after its script runs; problem tiles link to their own Bhopal pages, each with its own heading and search-worded title. Everyday office names, no layout jump on load, and the Upper Lake timeline in the page itself. PENDING: Hindi versions of those pages, and a check in Search Console that Google indexes them.
- IMPLEMENTED IN CODE, starts after the migration runs: answered and missed searches, first answers and return visits; public answer rate from 100 searches.
- NOT YET: own domain, a paying sponsor, the "very disappointed" survey, a commercially licensed translation model, a rate limit on counts.
- IMPLEMENTED: `/bhopal/councillors` (85 wards) and `/bhopal/zones` (21 zone offices) as plain pages for search.
- IMPLEMENTED 2026-12-24: Around opens with no network after one visit, and its home page is under 150 KB before live news and air readings. PENDING: a check on a real phone.
- IMPLEMENTED 2026-12-24: 21 zone pages, Hindi versions of every answer and zone page, structured data and `llms.txt`. PENDING: a fluent reader for the Hindi, the zone offices' addresses, structured data checked in Google's own test.

## Added 2026-12-23, Telegram-only since 2026-12-24 (private story radar)
- IMPLEMENTED: 3-source check, score out of 10, safety blocks, one Telegram message per story, updates as replies. For the owner only; see docs/radar.md.
- PENDING: a first message sent for a real story; a live check of the photo search.

## Removed 2026-12-24 (Liv)
- REMOVED: the voice mode of 2026-12-23 and Ask Liv, with its AI service and daily limit. The screen-reader fixes made with them stay: skip links, story list, heading order, focus, contrast.
- PENDING: Hindi labels outside Around, an official ward to MLA list.

## Added 2026-12-26 (photo complaints, "Fix It")
- OPEN IN BHOPAL since 2026-12-27 (emails and browser messages wait for the keys in docs/complaints.md): photo complaint form, tracking page, daily email to departments with an official address, the city section, nightly public counts, monthly report, councillor page counts, and the owner's desk at `/admin`.
- IMPLEMENTED IN CODE 2026-12-27: the form as three phone screens and a stamp receipt; area and PIN from "Use my location", worked out on the phone.
- PILOT, in code: Bhopal only, email for garbage only, the owner's approval before anything is sent, 20 complaints before a ward or department has figures. Dehradun says "Coming soon".
- NOT TRIED YET: a real email, browser message or photo on the live services, the form on real phones, the blur limit on real complaints, and the Hindi with a fluent reader.
- PENDING, by phone or visit: official WhatsApp numbers for BMC, Nagar Nigam Dehradun, Jal Sansthan and UPCL; an official complaint email for Jal Sansthan; official councillor emails. Until then those get nothing from LIVABLE.
- NOT POSSIBLE YET: Dehradun by ward (no boundaries in LIVABLE).

## Added 2026-12-27 (security)
- IMPLEMENTED IN CODE: bot check on Fix It, camera and location on `/report` only, server photo clean-up, pinned actions, weekly backup and restore, security.txt.
- NOT TRIED YET on the live services: the bot check from Supabase, the photo clean-up, the backup.
- PENDING, by hand: Turnstile secret, `BACKUP_TOKEN` and its private repository, DMARC record, GitHub alerts (`docs/security.md`).
- NOT DONE: exact versions for Python packages, branch protection on `main`, a bot check on "me too" and "Fixed".

## Added 2026-12-28 (three more Bhopal news sites)
- IMPLEMENTED: headlines from MP Breaking News, Navbharat Live and IBC24, every hour. A broken entry in a feed is skipped and the rest kept.
- NOT YET: Dainik Bhaskar and Instagram pages. Bhaskar's robots.txt refuses AI crawlers; a story only they carry reaches LIVABLE when another outlet reports it.

## Added 2026-12-28 (clearer for a first-time visitor)
- IMPLEMENTED: one icon and purpose line per feature everywhere, "How it works" on Fix It, explanations behind ⓘ, and saved, dated numbers in the pages that show without JavaScript.
- PENDING: a confirmed email address for BMC Sanitation. Until then nothing is emailed.

## Added 2026-12-29 (Around in an emergency)
- IMPLEMENTED IN CODE: a bar with 112, 108, nearest hospital and "Send where I am" on every Around screen; government hospitals by distance from the phone or a typed area; Large text; "New to Bhopal?"; today's planned power cuts and bad air on the first screen; answers for check-ups, blood, medicines and passports; the paid card with "Sponsored" or "Sponsored · Verified".
- NOT TRIED YET: a real phone's GPS and microphone, a screen reader, the hand-over to WhatsApp and SMS.
- WAITING: a paying partner; a lawyer's reading of the medical commission's guidelines of 6 October 2026; an official source for 24-hour emergency, trauma, ICU and Ayushman or CGHS facts.
- PROPOSED (not built): a hospital call-back form, which needs written consent text and a lawyer first.
- NOT DOING: ambulance dispatch, bed availability, pay per call or lead, private hospitals in the emergency list.

## Added 2026-12-29 (ward and PIN pages, neighbours, paid-space totals)
- IMPLEMENTED IN CODE: a page for each of 85 wards and 32 PIN codes; "Get 5 neighbours to say me too" on the track page and receipt; Story pictures for Fix It and the reel; ward and PIN pages open offline; one installable app; hospital data for search engines; daily totals for paid spaces.
- NOT TRIED YET: real phones, the share sheet into WhatsApp and Instagram, Google's Rich Results test.
- WAITING: a paying partner. The totals stay at zero until one is added.
- IMPLEMENTED IN CODE: the Fix It count and area headlines are written into ward and PIN pages every six hours; the tracking page names who to call at the zone office (`frontend/zones.js`, built)
- PROPOSED (not built): a paid data API with keys, taking down free access to `search_documents()`.
- NOT POSSIBLE YET: power cuts by zone, a log of live outages, how fast each ward gets things fixed. No source publishes them.

## Added 2026-12-29 (public money)
- IMPLEMENTED: newest "crore" headline and 30-day count on the Public money card, in every city; a daily alert for new Bhopal tax and budget headlines.
- PENDING: a running total of the corporation's income for 2026-27, and an audited 2025-26 total. Neither has been found.

## Added 2026-12-29 (freshness and Pulse)
- IMPLEMENTED IN CODE: retries, a daily check of official pages, a late-data alarm, a 5-minute cache for public reads (docs/freshness.md); `/pulse`, the morning message for the WhatsApp Channel. Posting it to WhatsApp is done by hand.
- IMPLEMENTED IN CODE: `/bhopal/power-cuts` is sent with its lists and date already in it (`functions/bhopal/power-cuts.js`).
- PENDING: Kolar dam and MP fund figures without a person; the source pages of the written answers (`bhopal/services.json`) are not re-read daily.

## Added 2026-12-29 (Hindi place pages and sharing)
- IMPLEMENTED IN CODE: Hindi ward, PIN, councillor and power-cut pages; WhatsApp sharing on each of them.
- NOT TRIED YET: a fluent reader's check of the Hindi, and the share button on real phones.

## Added 2026-12-29 (written answers and translations)
- IMPLEMENTED: a daily reading of 11 official pages behind the written answers; plainer wording for, and a floor under, machine translations.
- LIMITS: the floor catches unreadable text, not a fluent mistake. Nine source pages must still be read by a person. No payment was tried on enagarpalika.mp.gov.in.

## Added 2026-12-29 (public cases until fixed)
- IMPLEMENTED: a home page with three actions; `/track`, `/track/<code>`, `/scorecard`, `/find` and 11 guides in English and Hindi, all readable without JavaScript; the day 0 to 30 ladder with messages in both languages; joining, verifying, reopening; duplicate check before sending; before and after photos in public only with consent and after a look; share pictures per case and guide; corrections form; terms, moderation and privacy pages; owner's numbers and status log.
- NOT TRIED YET: the form on real low-end phones after this change, the Hindi with a fluent reader, a real verified fix from start to end.
- WAITING FOR KEYS OR PEOPLE: browser reminders (VAPID pair), department email (Resend and a confirmed BMC Sanitation address), WhatsApp Business. Until then reminders are ready messages people send themselves.
- NOT POSSIBLE YET: department and ward ranking (needs 20 cases in a month each), and reading the status of an official complaint number. No public interface was found for 181 or BMC.
- PROPOSED (not built): Hindi versions of About, terms and moderation; an advanced map; money charts.

## Added 2026-12-30 (design overhaul)
- IMPLEMENTED: Around as the home page in English and Hindi, under 1.5 phone screens; four equal emergency numbers on one bar; Back on every page; the same place after a refresh on Around, `/city`, `/reel` and `/report`; zone officers' phones on a case LIVABLE has not emailed; a footer map; a saved answer when the news cannot be read.
- IMPLEMENTED: month counts for the scorecard every hour, metro air every 3 hours, an alarm after 3 days without a clean check of the official lists.
- NOT TRIED YET: real phones (iPhone and low-end Android), a screen reader, the new Hindi with a fluent reader.
- NOT POSSIBLE: a Kolar dam figure every 12 hours. The official bulletin is weekly and its site refuses machines outside India, so it is copied by hand.
