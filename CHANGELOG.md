# Changelog

## 2027-01-02 — After the review of PRs 156 to 173: urgent news leads again, and the record is back on the city page

- **City brief and Stories:** a water or power cut, a closed road or a weather warning from the last 12 hours leads, even when one paper reported it. Its label stays beside it. After that the order is by evidence, as since 1 January. PR 173 had let any report from two papers or an official source push a water cut out of the three. A cut counts only on a story about that service, so "engineer suspended" and "scheme approved" do not lead. The live page and the saved copy use the same words (tested).
- **Know Your City:** "Still open" and "Public money" are shown under the day's stories again, each with its figure and label. They link to the full record. Bhopal only, because no other city has such a record.
- **Air:** the number has its word again ("Good", "Poor"), in English and Hindi. It is the same rough band as in the Air section.
- **Footer:** says again that LIVABLE is not the government, on every page in both languages.
- **Headlines on Know Your City** use the serif again, as decided on 30 December.
- **AGENTS.md** sends ChatGPT Codex to CLAUDE.md, which now has rules for two assistants in one repository.
- Checked by simulation: Chromium at 360, 390 and 1366 pixels, English, Hindi and Dehradun, with an automated WCAG 2.2 AA scan. The urgent rule was also run on Bhopal headlines of 29 to 31 December and Dehradun headlines of 30 December to 2 January: four matched, all real cuts or warnings.
- NOT DONE: the private maintenance desk is still in this repository. News is still read about once an hour, not every 10 minutes: the collection log of 2 January shows a middle gap of 60 minutes.
- NOT CHECKED: real phones, a screen reader, real readers, or the new Hindi lines with a fluent reader.

## 2027-01-01 — Give sourcing priority over personalisation

- Use the existing labels in order of evidence for city briefs, saved city headlines and automated Stories picks. Only verified, officially reported, independently reported and unconfirmed reports qualify. Keep the labels and original links. No change to ingestion, label assignment or Archive.
- Apply the same order within grouped headlines. Exclude withheld sources from the group. Apply a lower label returned for an existing URL on the next successful brief check without waiting for a tap. A successful nonempty feed with no eligible stories clears old saved picks. Transport failures still keep the dated copy.
- Stop grouping unrelated short saved headlines on city name alone. Adjust the English and Hindi selection explanation and follow feedback.
- 16 targeted tests passed. Chromium at 390px with simulated data, time and reconnect events checked followed vs official reports, a dispute and the empty state. No live claims were altered or independently fact-checked.

## 2027-01-01 — Keep city and story interactions inside their controls

- Slide only between adjacent topics on the same row. Fade into the destination on long jumps or rapid retaps. Keep glow inside the tab and remove the expanding follow animation. Reserve a row for the story follow button so changing its label does not move Share.
- State independence once in the shared footer, with a bilingual contact link to the existing complaints mailbox. Keep the service-specific notices. No collection or ranking changes.
- Local Chromium checked touch switching at 320, 375, 390 and 1280 CSS pixels, including Hindi and reduced motion. Feed requests were stubbed. A simulated story action group checked changing the label at three widths. No physical phone test. Local page tests lacked some image and routing assets, so the full check runs in CI.

## 2027-01-01 — Shorter waits between city newspaper reads

- Request ten-minute slots on public runners. Make active newspaper feeds on the old 20/50 minute defaults eligible after eight minutes to absorb scheduling jitter. Back off failed fast reads for 50 minutes. Keep air and GDELT on their own schedules and run newspapers first.
- Run collection when the collector workflow changes on main. A failed page build can retry after 90 minutes instead of waiting the full 330 minutes.
- Report actual successful poll gaps and the fraction under ten minutes in collection logs. Reduce shared brief cache lifetime to 90 seconds while retaining other read and outage policies.
- The timing goal is unverified until production samples arrive. GitHub scheduling is best effort. This does not change publisher timestamps, add tracking or change public layout.

## 2027-01-01 — Restore saved page refresh across a month change

- Read the report month once per build after snapshot collection. Use it for every menu, both language directories and the sitemap. Regression test covers December → January within one process.

## 2027-01-01 — Measure news delay and reduce waiting

- Pipeline inserts, tag explicit city mentions and topics on new scheduled rows inside the privacy transaction, then reconcile desks and verification as before. Record elapsed time per source.
- After tagging, log median and 90th percentile publisher-to-collection minutes for up to 100 recent search results per pilot city. Missing publication timestamps and reversed clocks are counted separately.
- Check for brief changes about every 2–2½ minutes on the active tab, retaining a longer interval on errors or slow/data-saving connections. Reader acceptance still controls updates.
- Browser performance marks named `livable:brief-visible` record first viewport intersection per dated live story during a visit, with stage durations in milliseconds. These remain local. Receipt includes time before the visit, cache and fetch delays. Visibility includes time readers wait before opening the brief and does not imply comprehension.

## 2027-01-01 — A shorter local brief

- Show up to three distinct local topics with links, dates and verification status. Prioritise recent changes to services, office timings and local weather warnings. Preserve publisher wording and keep the first headline intact even when long.
- Track Dehradun collection separately in the existing freshness job. Clear old secondary headlines when a saved brief shrinks to one item.

## 2027-01-01 — Reader-controlled updates and Dehradun discovery

- Check the City Brief while visible about every five minutes. Stage changes behind a bilingual button, keep the last good brief during failures and ignore responses from earlier city visits. This checks the public API, not publisher sites.
- Use the brand board on city pages. Add linked English and Hindi Dehradun pages with service numbers and dated, locally named reports after the next successful snapshot. Keep the existing Bhopal URL.

## 2027-01-01 — Separate current air readings from older observations

- City Brief reserves the large PM2.5 number for a reading within the existing three-hour window. Older or saved measurements show a clock and time, with the actual reading in Air. Expiry works while the page stays open.
- Checked fresh, older, saved and missing data, an in-place expiry and the link to station details with Chromium and local fixtures. Verified Hindi layout at four viewport widths.

## 2027-01-01 — A shorter city brief

- Show one sourced headline with its status, put the remaining stories behind More from today, and keep the archive and swipe view accessible. Air sits next to a local shortcut for power schedules in Bhopal, city offices in Dehradun or helplines elsewhere.
- With the same saved Bhopal data at 390 × 844 in Chromium, the collapsed brief went from 148 to 63 whitespace-separated words. Whole-page height fell from 2,135 to 1,315 CSS pixels. These are layout measurements, not a timed reading study.
- Checked all six cities and both interface languages across six viewport widths, shortcut destinations and disclosure behaviour. No changes to ranking, indexing or data collection.

## 2027-01-01 — A quieter city overview

- The city name and chevron open a six-city chooser with keyboard support. The native picker stays available in older browsers. The topic highlight moves between selections and the bar yields space while reading. Scroll back or focus a topic to restore it.
- Two dated links surface air and story coverage. The extended reading list uses the full width, preferences are collapsed, and installation moves to the utility row. Saved readings are labelled and missing readings stay blank.
- Checked in Chromium at 320, 390, 768, 861, 1024 and 1280 pixels, including switching cities, Hindi controls, reduced motion, keyboard dismissal, scroll direction and unavailable network data. No physical-device or human testing.

## 2027-01-01 — Keep the chosen city when switching features

- Around opens the same city in Know Your City. Dehradun contacts are still available in Around. Checked English and Hindi navigation in Chromium for all six cities.

## 2027-01-01 — One city topic at a time

- Know Your City now has a pinned English/Hindi topic selector on all six city views. The links follow local coverage. Bhopal’s history still opens the Upper Lake timeline. Existing disclosures remain available if JavaScript is off.
- Kept large city names clear of the selector, set native option colours and wrapped long MP names. Added short press and panel transitions. Readings enter at their actual value. Reduced motion skips the effects.
- Checked Chromium layouts at 320, 390, 768 and 1280 pixels, with saved content and unavailable network requests. Checked deep links, Back and changing to a city without the selected topic. No real-device or resident study.

## 2027-01-01 — Check the city before giving a local answer

- A search naming another supported city or a recognised PIN now asks which city to use. The old local result is withheld, 112 remains visible, and ordinary problem types can follow the city switch. Private queries are not copied into the destination URL. PIN ranges are suggestions only.
- Water bill searches in Bhopal and Dehradun now offer an enquiry script and the general office line. No payment portal is implied.
- Tested in Chromium with Bhopal and Dehradun in both directions, Hindi and English, including the choice to stay. No phone calls or real-user tests.

## 2027-01-01 — Voice controls and city switching

- Phone links now retain the visible number as the accessible name with a digit-by-digit description. Large text names include the visible symbol. Fix It tiles appear at full contrast. Updated language links, city switching and static contact shortcuts.
- Checked rendered pages with Chromium and axe-core, not with actual voice control users or independent assistive technology. These checks do not establish WCAG conformance.

## 2027-01-01 — LIVABLE Desk, private institution pilot

- Separate bilingual WSGI queue and opt-in PostgreSQL schema. Staff claim requests and residents confirm or reopen them. Includes request history and workload counts. No public route, production DB changes, SSO provider, real users or billing.
- Checked on disposable PostgreSQL 16 with a non-owner role and in Chromium with synthetic users. No human usability study or live partner deployment. The public reporting form also now switches language in place.

## 2027-01-01 — Local contacts and a narrower offline cache

- Added English and Hindi contact sheets for Bhopal and Dehradun, built from the same sourced offices as Around. Linked the sheets from Around, the directory, sitemap and llms.txt. Kept Dehradun report entry separate from the Bhopal form. Added illustrated shortcuts and a Doon ridge.
- Restricted offline storage to public assets and clean paths. Tested with a simulated network and Chromium layouts from 320 to 1280 px. No live complaints, independent telephone verification or in-person sessions. Search indexing is unverified.

## 2026-12-31 — A labelled menu across LIVABLE

- The three main tabs stay in the header. Menu groups the remaining destinations by problems, Bhopal and LIVABLE with direct access to the directory. Browsers without popovers get a directory link. No changes to data or reporting.
- Checked six pages in Chromium from 320 to 1440 px, including Hindi, keyboard focus and Escape. Added menu regression coverage. No in-person usability tests or older-device checks.

## 2026-12-31 — Around keeps one column when a problem opens

- A search or tile brings up the answer with Back and the same emergency shortcuts. The full problem list no longer appears alongside a match. Unmatched searches still offer problem choices. Directory and area pages keep their separate layouts.
- Checked the Around card and area tests and local Chromium at 320, 390 and 1366 px, including Hindi at 390 px, keyboard, history, deep links and large text. On short screens large text can require scrolling. No calls made, contact data changes, real-device tests or user sessions.

## 2026-12-31 — Today in Bhopal: three stories, nothing to swipe

- The moving stack of cards and "Read today as a list" are gone from `/city`. They showed the same stories as each other, the stack said "Swipe" but could not be swiped, it moved while a person read, and it cut headlines short. In their place are three stories on the page: one large on ivory, two beside it, then "More from today". "Swipe through today" at the top is unchanged and is now the only card view.
- The order is a fixed rule, the same for the live page and the saved copy (`LIVABLE_RANK`, `rank()`): topics a person follows and matters LIVABLE already follows, then public money and city services, then the rest. The three are on different subjects. A holiday or leisure piece never counts as a city service.
- A story whose headline carries a followed record's own figure says "LIVABLE is following this" and leads to what is still open.
- One language at a time. In English, a Hindi headline is shown in translation, marked "Translated by machine", with the paper's own headline one tap away. In Hindi, only the paper's own Hindi, with topics, times and labels in Hindi. Papers' names, sources and labels are kept on every story.
- The date, the time of the last update and what is new since the last visit are one line under the heading. The air reading is only in the line "Air" just below, not twice.
- The card view (`/reel`) has Back and Next buttons with a count, larger headlines and the same order. Its figures no longer count up, because a wrong figure was on screen for a second. The "since you last looked" note goes when the first card is left.
- `docs/design-language.md` has "Everyone can use it", the lasting rules for five age groups, first-time users, Hindi first and old phones; the new `CLAUDE.md` points to it.
- NOT DONE: `/reel` has no Hindi version, and still ends with two "coming" format previews. The order is made of words and topics, so an important story in unusual words can rank low.
- NOT CHECKED: real phones, a screen reader, or any real reader of any age.

## 2026-12-31 — Know Your City: the painted city returns, the page stays short

- `/city` opens with the painted lake again, the city's name in Instrument Serif with its blush asterisk, "Know your city. *Beyond what you're told.*" and "Swipe through today", taken from Git history. The other cities have their drawn skies back.
- Today's cards rise over the foot of the painting. "Read today as a list" opens the same stories as text, with topics to follow. The cards go round once and then rest.
- Below them is one list, "Bhopal, on the record": air, what is still open, public money, who represents you, what came before (the Upper Lake timeline), numbers, and the public record with its search. Each line carries its answer and opens where it stands, one at a time. The first three are larger, in mint, blush and lavender as before.
- One round button beside the city's name changes the city. The row of six cities, the side-by-side panel and the separate section pages of the index are gone.
- Every section, source, label and section link (`/city#air`, `/city#news` and the rest) is kept, and `#swipe` leads to today's cards again.
- Page length with everything closed: about 2.3 screens on a laptop and 2.5 on a phone. The version before "the slip" was 9.7 and 13.2.
- Two page-building scripts changed with it: the saved answers have new wording, and the page loads its hero script. The database and the functions did not change.
- NOT DONE: the text inside the sections, and the answers for air and news, are still English in the Hindi view; the page says so. The section row and the header search of the older version stay out: the list is the section row, and search is one tap away in the public record. At 320 pixels with 200% text, the city figures and the MP panel still scroll sideways, as before.
- NOT CHECKED: real phones, a screen reader, or any resident.

## 2026-12-31 — Around's first screen is calm again

- Before anything is asked, the home page has its earlier composition, taken from Git history: one centred column, the painted lake at its earlier height (on a laptop it is slightly darker, because the headline measured 2.8 to 1 against the brightest cloud behind it and now measures 3.5), "Who to call in *Bhopal*" with the city menu as the headline, the pill search bar, one quiet bar with 112, 100, 101 and 108, and six problems with water and power larger. The other fourteen are under "More problems", 1090 as "Women's helpline" among them.
- The four links and the area lookup are below the problems. Saved complaints stay above them.
- Kept from the newer version: the language link and 112 in the header, text that follows the reader's size setting, the clearer mark round the search bar when it is in use, tiles that reflow at very large text, and a longer list of problems.
- An answer looks exactly as before, so on a laptop its left side still says "What do you need?".
- NOT DONE: letters typed in the search box and then erased can come back after the Back button. It did this before, too.
- NOT CHECKED: real phones, a screen reader.

## 2026-12-31 — The original navigation is back: Around, Fix It, Know Your City

- The header, its icons, its two-line labels and the ⋮ menu are the ones from before "the slip", taken from Git history. On a phone the three stay at the top while scrolling; the bar along the bottom is gone.
- Tracking a complaint is the first page in the ⋮ menu, and the "My reports" button returns when the phone keeps any. 112 and the language link stand beside ⋮ in its style.
- Nothing else changed: the home page, `/report`, `/track` and `/city` keep their contents.
- NOT DONE: the second row and the search button that only `/city` had in its old header; the sections they led to are now its index.
- NOT CHECKED: real phones, a screen reader.

## 2026-12-31 — A new version: the slip

- Three places instead of three product names and a ⋮ menu: Get help, My slips, Bhopal. On a phone they are along the bottom. Every address is unchanged. The new page `/everything` (and `/hi/everything`) lists every page; the footer is six links.
- Get help: twelve problems on the first screen, then search, and one line for the rest. An answer is a paper slip: the number large, one Call button, what to say, who fixes it, what happened, what to do next. On a laptop the problems stay beside it. "What to say" is LIVABLE's own plain wording.
- My slips (`/track`): the complaint numbers saved on this phone, one mark for each day they have waited, then your reported cases and the public list. The numbers were kept before, but only shown on the home page.
- Bhopal (`/city`): an index where each line already has its answer (air, open promises, public money, news today). A line opens one section. The moving sky and the swipe preview are gone from this page; the reel is unchanged. `/city#news` and the other section links work, except `#swipe`, which opens the index.
- Labels: the border shows how firm a fact is, beside the word.
- Text follows the reader's own size setting (sizes are in rem).
- Checked with a script in Chromium: 36 pages at two widths with axe (WCAG 2.2 A and AA rules), 320 pixels wide with text at 200%, keyboard on the home page, no script, database down, English and Hindi.
- NOT DONE: `/city` in Hindi has its index and main headings in Hindi; the text inside the sections is still English, and the page says so. At 320 pixels with 200% text, a few tables, the city figures and the MP panel still scroll sideways.
- NOT CHECKED: real phones, a screen reader, or any resident. Nobody outside LIVABLE has tried this version.

## 2026-12-31 — Headlines about accused people stay out of the automatic lists

- "Latest changes", the swipe cards, "Read today's stories as a list", "For you" and "Crores in the news" on `/city`, and the reel, show only stories on a city subject, and none about a crime, an accident, an arrest or a death. The saved copy already did this; the live script then put the other headlines back. Both now use one list of words (`frontend/calm.js`, compared with `snapshot.py` by a test), and the list is longer.
- `/city` says that crime and accident reports are only in the full feed.
- NOT DONE: the full news feed at the bottom of `/city` still lists every headline. The rule is a list of words, so an unusual headline can still pass.

## 2026-12-30 — Art direction: a painted lake, a headline serif, no outlines

- The Upper Lake at the top of `/`, `/hi/` and `/city` is now a painting, and it fades into the page. Software paints it (`backend/art/paint_lake.py`) from the founder's photograph; the asterisk beside "Bhopal" says so. The photograph's files are gone from the site and stay in git history. Other cities keep their drawn skies, and never show the lake.
- Headlines are in Instrument Serif (30 KB, our own copy, OFL licence). Everything else stays Inter Tight. Hindi headlines stay in the phone's Devanagari, because the serif has none.
- Cards, tiles, inputs, tags and lists have no outline. They are lighter than the page (`#151514`) and lift 2 pixels under a mouse. Only second buttons keep a 1-pixel line, and rows a faint divider.
- Around: Water and Power are larger cards with an arrow; the other four sit below. The emergency numbers are one quiet bar.
- `/city`: the air card is tall, with public money and "Still open" beside it. A new card carries the asterisk in dots.
- A case's receipt lies slightly turned with empty space round it.
- The home page's footer is six links and the "not the government" line. The ⋮ menu has the rest; other pages keep the full footer.
- NOT CHECKED: real phones, a screen reader.

## 2026-12-30 — Design overhaul: Around is the home page

- `/` and `/hi/` are Around. One search box, four equal emergency pills, six problems with line icons, "Bhopal ▾" as the city menu. The answer shows the number to call and the zone first. The case-first home page of 29 December is gone; `/track` and `/scorecard` are unchanged.
- One brand board: the exact colours, five text sizes, full pills for buttons, 6-pixel tags for labels, an arrow on everything that opens, no box inside a box. Mint is only air, lavender only public money.
- English pages are in English and Hindi pages in Hindi. Search still understands "paani", "bijli", "kachra" and "naali".
- A refresh keeps the problem, city, language, tab, open folds and place on the page. A half-filled report is kept in the tab until it is sent.
- A case that LIVABLE has not emailed shows the zone officers' names and phones, the ward page and 181.
- `/city`: the news list tries three times, then shows the last saved stories, and never "Could not load news stories just now". Beta cities have one notice and no empty cards.
- A map of the site in every footer; Back on every page; `sitemap.xml` has all 117 ward and PIN pages.
- Data: the scorecard's month counts hourly (were nightly), metro air every 3 hours (was 4), pages may be cached for a minute (were never).
- Fixed: tests now cover the last-good-answer read, the footer map, the sitemap and Back links.
- NOT DONE: the Kolar dam figure stays weekly and by hand (see docs/freshness.md). Ivory panels on `/city` stay.
- NOT CHECKED: real phones, a screen reader, the new Hindi by a fluent reader.

## 2026-12-30 — Around keeps your place

First part of the two-click redesign: what was broken.

- "What to do next" no longer shuts when the zone or language changes, and opens below "Did the call work?" instead of pushing it down the screen. It says Show or Hide, with an arrow and the number of steps. No fade.
- A refresh, or Back from another page, returns to the same problem, city, open folds and scroll position. Kept in the tab's own history entry: never sent, never in the address. "Send where I am" is not kept, because a position is asked for only on a tap.
- The emergency bar is a 44-pixel row under the search box. It no longer covers the page, and 112 no longer looks selected.
- The city in "Who to call in Bhopal" is the city menu. Back is an arrow.
- "Still open" in the steps is now "Not fixed yet". The "Nearest hospital" button left the row under the emergency row, which already has Hospital.
- Unchanged: the home page, the coloured cards, "+ Full list" and the other parts of the redesign.
- NOT CHECKED: on an iPhone; the new Hindi words by a fluent reader.

## 2026-12-29 — LIVABLE is now about cases, tracked in public until fixed

- New home page with three actions: Report a problem, Track a problem, Know Bhopal. One search box in English, Hindi and Hinglish. Only real counts; news and air sit below. The repeated lists of problems are gone.
- Every case has a page that works without JavaScript: status, days open, who has to fix it, a timeline that says whose word each line is, and the next step with its date. Messages in Hindi and English for days 0, 3, 7, 15, 21 and 30, which people read and send themselves.
- "I face this too" without an account. The form shows an open case of the same kind and PIN before a second one is sent. One photo is enough.
- "Verified fixed" needs a checked photo or two people. A fixed case can be reopened.
- `/scorecard`: this week's new and fixed cases, the oldest open one, and repeat places. Departments and wards are compared only from 20 cases a month.
- Around is a button of its own again, in the bar at the top of every page.
- 11 guides in English and Hindi (`/guide`) replace `/fix/`; the old addresses redirect.
- New: terms, moderation rules, a corrections form, "Report abuse" on every case, share pictures for cases and guides, a sitemap of cases.
- "Needs JavaScript" is gone from every page.
- For the owner: photo consent, corrections, numbers and a log of status changes on `/admin`.
- Email addresses can be read without JavaScript: Cloudflare used to replace them with "[email protected]".
- A page whose script fails adds one to a daily total on `/admin` (migration 0045). No message or phone is recorded.
- The hourly photo job is started by the collection job when GitHub skips its schedule.
- Fixed: on the Hindi pages a case title could be replaced by the page's general title.
- Audit before the work: [docs/audit-2026-12-29.md](docs/audit-2026-12-29.md).

## 2026-12-29 — Database for public case pages

- Migration 0044, used by the new pages that follow: one photo is enough, a ladder of messages residents say they sent (day 0, 3, 7, 15, 21, 30), "still not fixed" with a photo, reopening a fixed case, corrections, a log of every status change, daily totals without visitors, and a scorecard worked out from the complaints themselves.
- Before and after photos can be shown in public only when the reporter agreed and the owner looked. A copy without phone details goes to a separate public bucket under a new name; the private photo is never linked. Taking consent back deletes the copy within the hour.
- Each case gets a share picture with words only, drawn from the record.

## 2026-12-29 — Written answers read again daily, and fewer wrong translations

- The daily check of official pages now also reads the 11 pages behind the written answers (`/fix/`, `/bhopal/services`). A "checked" date moves only while the page still says the words the answer rests on (`find` in `bhopal/services.json`). Nine more pages open only in a browser or in India: a person is asked to read those every 90 days.
- Property tax: the page now sends people to the state's portal, enagarpalika.mp.gov.in, which the corporation's home page links. It used to say "pay only on bmconline.gov.in".
- Machine translation: headline idioms that it turned into false statements ("MP asked for a bribe" for the state, "surrounded the government" for criticised, "cleanliness" for a clarification) are put in plain words first, and the last week is translated again. A translation the model itself scores as poor is no longer shown; the Hindi headline stands alone. A fluent mistake can still get through, so the label "Machine-translated" stays.
- Dehradun has no representatives on the site yet, so there was nothing to check there.
- Every live page was opened: 334 addresses and links, 320 pages at phone width. One link went through a redirect (the logo on `/reel`) and is fixed.

## 2026-12-29 — Hindi place pages, and sharing

- Hindi versions of the power-cut page, the list of 85 councillors, and every ward and PIN page (119 pages), under `/hi/bhopal/`. Each pair names the other for search engines. Hindi zone pages now lead to Hindi ward and PIN pages.
- On the Hindi pages a Hindi headline stands alone: no English machine translation beside it.
- "Share on WhatsApp" on the ward, PIN and councillor pages, in both languages, with a message about that place.
- NOT CHECKED: the Hindi, by a fluent reader. It reuses the wording of the zone pages where it can.

## 2026-12-29 — The power-cut page can be read by search engines

- `/bhopal/power-cuts` said only "The lists load here" until a script ran, so a search result or a WhatsApp preview had no cut in it. The lists are now in the page when it is sent, and its title carries today's date when a list for today was found. If the lists do not come within 3 seconds, the page is sent as before.
- The Pulse links to that page also on days with a cut; before, it sent readers only to the newspaper.

## 2026-12-29 — Correction: Public money's yearly total

- The Public money card said no total for 2026-27 had been found since May. That was wrong: the Free Press Journal of 29 July 2026 gave ₹71.40 crore for 1 April to 26 July, against ₹60.43 crore a year earlier. The card now shows it with its source. Nothing later was found.

## 2026-12-29 — Fresh data that says when it is not, and a morning Pulse

- The news list took about 3 seconds, and "all cities" passed the database's time limit and failed. The query is rewritten; in a test copy with 12,000 stories it is about 100 times faster with the same answers.
- Public reads are kept 5 minutes at Cloudflare, so many visitors make one database call. Failures and complaints are never kept.
- A slow, dropped or 5xx answer is tried 3 times. The hourly job fails only when a source has had no clean read for a day: 10 of 30 runs were red because of one newspaper, which hid real trouble.
- New daily check of the official pages behind MPs, councillors, the mayor, zone officers, helplines and complaint addresses. A "checked" date moves only when the page still agrees; MPs' counts are updated. What disagrees goes into one issue.
- New alarm when any dataset is late (docs/freshness.md). It watches the data, not the jobs.
- `/pulse`: the morning message for the WhatsApp Channel as plain text, also sent to the owner's Telegram after 7:30 am.
- Machine translations of "बाल-बाल बचे" (escaped unhurt) said people had died. They are deleted and made again with plainer words.
- "Around numbers to call" opened a new issue every night instead of updating one.
- NOT AUTOMATED: the MP fund portal and the Kolar dam bulletin, which our machines may not or cannot open.

## 2026-12-29 — Beta cities stop looking broken, and nobody is left without a number

- Switching from Bhopal to a Beta city painted its sky on a canvas measured while hidden: 320 by 61,440 pixels, seen as an empty dark panel and then a blurred patch of cloud. It is now measured from the frame around it.
- The card stack never shows blank cards: while it loads, one card says so, and the next card's text appears as the top one leaves.
- Beta cities carry one banner, "Bhopal is full; <city> is in early Beta", and leave out parts with nothing checked: empty representatives, public money, follow-ups and figures. The swipe view says the same, and keeps the chosen city in sight.
- "See all 85 ward councillors" opens the councillors page instead of unfolding a list.
- Tracking page: when LIVABLE cannot email a complaint, that step names the zonal officer, and for garbage and water the officer in charge, with a call button. A PIN code that crosses zones lists each office and says to ask first. Electricity shows 1912.
- Ward and PIN pages have their open Fix It count, and up to three headlines that name Bhopal and a place there, written into the page. Headlines about crime, arrests and deaths stay off them, and so do old power-cut lists. Most wards have no such headline and say so.
- The FAQ markup is gone from those pages: Google stopped showing FAQ results in May 2026. `/report` is in the sitemap.

## 2026-12-29 — Level cards, and a Public money card that moves

- Home page: Fix It and Know your city are the same height, with their lines and dividers level at every width. Know your city has a line of its own: local stories in the last 24 hours, with the time.
- Why Public money looked frozen: its figures are copied by hand from newspapers, no office was found that publishes a running total, and nothing told us when a paper printed a new one.
- It now leads with the National Lok Adalat of 12 December 2026: ₹29.41 crore in the state's figures, ₹25 crore in the city's. Both are shown, marked Unconfirmed. The last total found for the year is still April and May, ₹56.82 crore.
- Under the checked figures: the newest headline that names the city and an amount in crore, and how many such stories there were in 30 days. It comes from the hourly news collection, leaves crime stories out, and is chosen by words, so it can include money that is not the corporation's.
- The daily release check now also raises an issue when a collected Bhopal headline is about property tax, tax collection or the city budget.

## 2026-12-29 — Around in an emergency

- A bar stays at the bottom of every Around screen: 112, 108, nearest hospital, send where I am.
- Government hospitals are listed nearest first, from the phone's location or a typed ward or area. Distance is a straight line and the minutes are a labelled guess. A small map shows them, and it all works offline after one visit. Location stays on the phone.
- "Large text", for bigger type and buttons. A row of common needs. "New to Bhopal?" with five places to know.
- Today's planned power cuts and bad air show on the first screen, with source and time.
- New answers: check-ups and scans, blood bank, medicines, passport. More Hinglish is understood ("khoon chahiye", "x-ray").
- The paid card can say "Sponsored · Verified", show accepted insurance with its source, and explain "Why this ad?". No sponsor has been added.
- Not added, because no official page read says so: which hospitals have 24-hour emergency, trauma, ICU, Ayushman or CGHS.

## 2026-12-29 — A page for every ward and PIN code, and five neighbours

- `/bhopal/ward/1` to `/85` and `/bhopal/pin/<PIN>` for 32 PIN codes: councillor, zone office, officers, colonies, and what is open there on Fix It. Each fact has its source and label. Which zone a ward is in, and which wards a PIN covers, stay marked Likely.
- A complaint's page asks for five "me too" from neighbours, with a WhatsApp button. Five is LIVABLE's own goal and has no official weight. The existing "me too" is used; there is no second list of supporters.
- "Story picture" on complaints and reel cards draws a 1080×1920 picture on the phone with the label, source and date.
- After one visit to a ward or PIN page, it and the emergency numbers open without internet. The site had two installable apps; it now has one, which opens on Around, with shortcuts to Fix It and the reel. `manifest.webmanifest` is gone.
- Paid spaces can now be counted by day (shown, call, link, directions), as totals only and never in an emergency place. No partner exists yet. The privacy page says how.
- robots.txt asks AI-training crawlers to leave scripts and JSON files alone; it is a request, not a lock. Search engines may read everything.

## 2026-12-29 — Crime graphs, and a news count that moves every day

- Clicking a crime figure in "City in numbers" opens graphs first: police cases (FIRs) by year, police records printed by a newspaper where there are any, and stories in the news day by day. Sources, notes and the city comparison are behind "Sources and notes".
- Each crime tile shows its news stories of the last 7 days. The count comes from the hourly news collection through a new function, `crime_news_days`. It returns counts only, with fixed words, so stories about sexual violence can be counted without a headline, link or place leaving the database.
- The police and news graphs stay separate and say that neither is the true total: police count cases, the news graph counts stories.
- Not possible: a daily police count. Madhya Pradesh Police shows single FIRs only after a login or a phone code, and leaves sensitive ones out; its yearly crime books, as listed on the State Crime Records Bureau's site, stop at 2021 (both looked at on 29 December 2026). The big figures stay hand-checked; the daily release check now also raises an issue when a collected Bhopal headline looks like new crime figures.
- Added from the Free Press Journal report: January to November figures for 2024 and 2025. Its date is corrected to 19 December. "Checked 16 Dec 2026" is gone from the heading, because figures were checked on different days; each source shows its own.

## 2026-12-28 — Know your city is shorter

- "Where it is happening", the ward map, is gone from Know your city and its menus. Ward shapes and place positions stay, because Fix It finds your ward with them.
- Headings and the gaps between sections on Know your city are smaller. No other section was removed.
- The home page, where Around is, opens on the same lake photograph as Know your city instead of the drawn skyline. The note behind the * says what it is and what is not recorded.
- Fix It uses the width of a laptop: the heading and "How it works" on the left, the tiles, photos or form on the right. On a computer the photo button says "Choose a photo", because no camera opens there. Phones are unchanged.

## 2026-12-28 — Clearer for a first-time visitor

- A visitor said the site was too wordy, that "Fix It" and "Know your city" were confusing, that everything waited for JavaScript, and that it was unclear how problems get solved.
- Far fewer words on the home page, Around, Fix It, Know your city and the track page. The longer explanations are behind a small ⓘ. Sources, dates and labels stay in view, shorter ("FPJ · 20 Dec").
- Around, Fix It and Know your city have one icon and one line of purpose each, the same in the header, the ⋮ menu, the footer and two new cards under Around. On phones the header shows only these three.
- "How it works" in three steps on Fix It, on its home card, and linked from the track page. It says the department is emailed "once its address is confirmed", because none is confirmed yet.
- The latest air reading, three headlines and Fix It's counts are written into the pages, each with its source and time. They show before JavaScript runs and without it. A new GitHub job, refresh-pages, renews them every six hours. Crime headlines are left out of this saved copy, because it stays in the repository's history.

## 2026-12-28 — Fix It pitch demo

- `/pitch`: a stand-alone demo to show people. Click a photo, get a receipt in the Instagram design, track it to "fixed". Sample data only; it has no connection to the database and sends nothing. Not linked from the site and marked noindex.
- When a complaint is fixed, tap its receipt to crumple it and throw it at a dry-waste bin. The bin has opinions.

## 2026-12-28 — Three more Bhopal news sites, and one bad character no longer loses a newspaper

- LIVABLE missed the report that 10 metro pillars near Karond are being rebuilt. None of its newspapers had it in what was collected. MP Breaking News and Navbharat Live did, so both are now read every hour, with IBC24. Headline, link and date only.
- Amar Ujala was lost for 9 hourly runs on 28 December because its list held one invalid character. A broken entry is now skipped and the rest kept; the log says how many.
- Left out because their robots.txt refuses AI crawlers: Dainik Bhaskar, ETV Bharat, Haribhoomi, Bansal News. Instagram pages are not collected.

## 2026-12-27 — The desk: undo an approval, and readable lists

- After Approve, an "Undo, put it on hold" button stands beside "done". A complaint found by its code shows "Undo approval", and "No code? Show open complaints" lists the 50 newest. A search goes up to its result, and takes a pasted link or the last six signs.
- "Official pages to look at" was light text on a light panel. It is dark now, and says what to do.
- The nightly address check reads `cm[dash]helpline[at]uk` as an address, so the Uttarakhand page is not wrongly called changed.

## 2026-12-27 — Fix It looks at the photo

- The form refuses a photo that does not show the problem, such as a selfie, food or a screenshot. A small copy goes to Cloudflare's AI, on the account that hosts the site; Cloudflare says it does not keep it or train on it. The privacy page and the form say so. If the AI does not answer, the photo passes and the owner decides, as before.
- "Around" lost its arrow, and "Fix It" stands beside it on every page.
- The news cards are gone from Fix It.
- The desk's sign-in tells an unconfirmed login, and a login service that is down, apart from a wrong password.

## 2026-12-27 — Fix It: receipts, and fewer colours

- Sending a complaint prints a receipt. The tracking page opens the same receipt, and the open complaints hang on a board as smaller ones.
- Fix It uses the site's black and ivory; the coloured tiles and panels are gone.
- A complaint still open past its check day says whose job the repair is. It says the department has not replied only when LIVABLE really sent it.
- The code can be copied from the receipt screen.

## 2026-12-27 — Fix It is a section of its own

- The menu on every page is now Around, Know your city, Fix It, then the rest. On phones a "Fix It" button sits beside "← Around".
- The open complaints, the news stories and the month's counts moved from Know your city to Fix It, under the first screen. "My complaints" is there too.

## 2026-12-27 — Fix It is open in Bhopal

- `reportOpen` is true: the form, tracking, the counts on "Know your city", the monthly report and the link under each Around answer are public. Dehradun says "Coming soon".
- Nothing is emailed yet: BMC Sanitation has no known address, so each receipt says it was not sent and offers CM Helpline 181.

## 2026-12-27 — Security

- Fix It saves a complaint only after Cloudflare Turnstile says the sender is not a bot. The database asks, not the page. **Needs the secret in Supabase's vault first** (`docs/complaints.md`); until then nothing is saved.
- Camera and location are allowed on `/report` only.
- Visitors could write to PostGIS's table `spatial_ref_sys`, found in the first audit and not closed by 0020. A trigger now refuses them.
- Every new photo is opened and drawn again on the server within hours. What is not a JPEG is deleted.
- Workflow actions are pinned to exact commits, with one Dependabot update a month.
- A weekly backup of the complaint tables, without photos, to a private repository, and a restore script. Starts once `BACKUP_TOKEN` is set.
- `/.well-known/security.txt`, and `docs/security.md` as a handbook: what is protected, and what to do when something goes wrong.
- Tests fail if a secret key gets into `frontend/`, a page has no content policy, a table has no row rules, or an action is not pinned.

## 2026-12-27 — Fewer, smaller files on slow phones

- Each page's scripts are joined into one file and shrunk when the pages are built (`BUNDLES` in `build_site_pages.py`). The home page asked for 13 of our own scripts and now asks for 3; Know your city went from 16 to 3; Fix It from 12 to 2.
- What is below the first screen (swipe cards, numbers, representatives, map) and the moving picture and pill are fetched once the page is on the screen. Around's search and 112 come first.
- A Bhopal page no longer loads Dehradun's numbers. Fix It fetches them when the city is Dehradun.
- Scripts and styles live in `/b/` with a mark of their contents in the file's name, not after a `?`, and are kept for a year. In the seconds between two deploys a phone gets "not found" and the refresh message, never an old file under a new address. This replaces the `?v=` marks and the one-week rule below.
- Pages that ask the database at once open that connection early.
- The headline at the top is there from the first frame and no longer moves. On Know your city it used to appear, fade out and slide back in; that opening now plays only when you change city.

## 2026-12-27 — No page runs an old script

- `/report?try` hung on "Loading…" after a deploy: Cloudflare tells browsers to keep scripts for 4 hours, and that page asked for them by an unchanging address.
- Every script and stylesheet of ours, on every page, now carries a mark of its contents (`?v=`), written by `build_site_pages.py`. Before, only Around's pages did.
- Pages are checked with the server on each visit; marked files are kept a week.
- A page whose scripts do not fit it says "This page needs a refresh" with a button that clears the saved copies and reloads.
- Offline, an older copy of a script is no longer used in place of a missing one.

## 2026-12-27 — Fix It form, redesigned for phones

- One thing per screen: "What's wrong?" in six colour tiles, two photos, then check and send. A link from an Around answer skips the first.
- "Use my location" fills the area and offers the ward's PIN codes. It is worked out on the phone and never sent.
- The line about the problem is now optional, except for "Other". "Stay anonymous" is one switch, on by default.
- After sending: a stamp receipt with the code, the department and its state, to track or share on WhatsApp.
- Checks, limits, storage and tracking are unchanged. The form is still closed to the public (`reportOpen`).

## 2026-12-26 — Complaints are now "Fix It"

- One name on every page, email and message, in English on the Hindi pages too. Subline: "Report it. Track it. Make them fix it."
- Every card and tracking page names the department that has to fix it, for example "Waiting for BMC Sanitation", and says when it has not been sent to them yet.

## 2026-12-26 — Complaints: BMC Sanitation is its own department

- Garbage complaints go to "BMC Sanitation", apart from the rest of BMC, with its own counts. Its email is unknown, so nothing is emailed and the page offers CM Helpline 181. The general BMC address is not used instead.

## 2026-12-26 — Complaints: the Bhopal pilot

- Only garbage complaints are emailed, to BMC. The list is `sending` in each city's `channels.json`. Every other kind points to CM Helpline 181 with ready text.
- Every open complaint shows "Get an official complaint number: file on 181" first, and says LIVABLE's email starts no official time limit.
- The email goes at 6:30 pm with approved complaints only, photos attached (at most 300 KB, code written on them). Photo links are gone.
- `/admin` shows one complaint per screen with Approve, Hold, Remove and the number waiting.
- Three end states, counted apart: fixed (resident-confirmed), closed by department (not confirmed), no update. Two devices can confirm a fix. "Is it fixed?" browser reminders on the check day and 7 days later.
- No ward, zone, PIN or department figures below 20 complaints in the month.
- 3 votes a day per connection on one complaint; 10 actions in an hour go to the owner.
- Neutral wording, a methodology line and a right of reply under every set of counts.
- Privacy page: what the hosts' server logs hold and for how long. Neither host lets it be shortened.
- Dehradun says "Coming soon".

## 2026-12-26 — Complaints, step 7: the owner's desk

- `/admin`: sign in to see new complaints with their photos, hold or remove one before the 9 am email, approve place names and "fixed" photos, answer abuse reports, and add what a department replied.
- A login alone opens nothing: its id must be on a list only the owner can fill. The database checks this on every call, photos included.
- A removed complaint shows one of five fixed reasons on its page, never free text.
- `docs/complaints.md` has the steps to do by hand before opening the form.

## 2026-12-26 — Complaints, step 6: public accountability

- Know your city has "What's not working": open complaints (words only, never a photo), the month's counts, and civic stories from the news with outlet and date. Hidden until the form is open.
- Every night the counts are made from LIVABLE's own records for the city, each department, zone, ward and PIN: open, new, fixed, median days, official limits missed, and "done" that residents deny. The method is on the Methodology page.
- A finished month that later comes out different is corrected, and the change is listed on Corrections.
- `/report/<city>/<yyyy-mm>`: a printable monthly report with the ten longest open and the most improved ward. The councillors page shows what is open in each ward.
- Monthly email to each department with its own numbers, official addresses only. Weekly Telegram list of the ten longest ignored, to the owner only.

## 2026-12-26 — Complaints, step 5: the daily email and the nightly tidy-up

- 9 am: one email per department with its new complaints (Hindi and English, photo links that last 30 days) and a list of those still open. Only to an address marked "official" whose page still shows it. The date and address then appear on the tracking page.
- A photo that still carries camera notes, or a complaint on hold, waits for the owner and is not sent.
- Night: photos, the typed line, names and official numbers are deleted 90 days after a complaint closes; 60 quiet days is marked "no update" and stays open; unfinished uploads go after a day.
- Browser messages to people who asked, with nothing in them.
- Nothing is sent until the keys are set (docs/complaints.md).

## 2026-12-26 — Complaints, step 4: tracking

- `/track/<code>` follows one complaint like an order: registered, sent (with the date and address), waiting, is it fixed, CM Helpline, RTI draft. Anyone with the link can read it and say "me too"; only the phone that sent it can say "fixed" (with a photo), "not fixed", or add an official number.
- An official time limit is shown only once an official office has taken the complaint, with its source. Otherwise the page says "LIVABLE's suggestion, not an official rule".
- "My complaints" on every page, once this phone has sent one.
- "Tell me when it changes" by browser message, hidden until a push key is set.
- The RTI letter moved from `nearme.js` to `nearme-needs.js`, so both pages use the same one.

## 2026-12-26 — Complaints, step 3: the form

- `/report` in English and Hindi: two photos, one line, area and PIN. Around's reader picks the office; when unsure it asks. Emergencies show 112, 100, 101 and 108 and the form steps aside.
- On the phone, before sending: blurry, tiny or repeated photos are refused; the photo is redrawn and every camera note (place, time, model) is cut; phone numbers and emails typed are removed.
- Closed to the public (`reportOpen` in `config.js`). `/report?try` opens it on one device for testing. When open, Around answers show "Not fixed for days? Report it".
- Privacy page: what is stored for a photo complaint, what never is, and for how long.

## 2026-12-26 — Complaints, step 2: storage and limits

- Migration 0032: private tables for complaints, their history, "me too", abuse reports and browser messages; one public view with no typed text, photo, name or secret in it; a private photo bucket that takes uploads only where one is expected.
- The database itself enforces one complaint per phone in 3 days, 50 a day per connection, one "me too" per phone, and no repeated photo.
- `around_allow` now shares its connection scramble with complaints. What it does has not changed.
- Nothing on the site uses this yet.

## 2026-12-26 — Complaints, step 1: where a complaint may go

- New `channels.json` for Bhopal and Dehradun: each department's official complaint email, WhatsApp and website, the CM Helpline (181, 1905), and official time limits, each with its source and date. What was not found is marked unknown and left empty.
- Every night a private check looks for each address on its official page and tells the owner on Telegram when one goes. The result never goes in a public issue.
- Migration 0031: a private table for what the check found.
- Nothing on the site changes yet. How it works and what is still unknown: `docs/complaints.md`.

## 2026-12-25 — City memory is now called Know your city

- Every menu, heading, footer, page title and description says "Know your city". On Hindi pages, and when Around is switched to Hindi, it says "अपने शहर को जानिए".
- The address is still `/city`, so old links and the sitemap entry are unchanged and no redirect is needed.
- Entries below keep the old name.

## 2026-12-25 — Around: one tap away everywhere

- Every page now shows Around in its header at every width. Below 1261px, 83 pages hid it with the rest of the menu; the reel and the "page not found" page never had it. They now carry the same "← Around" pill as City memory.
- On City memory, the reel and Around's own pages, the pill opens the chosen city's Around page; for Bhopal, the home page.
- The pill turns blush and its arrow nudges left when pointed at. Pressing it sends the arrow out of the left side, and the next page waits 0.45 seconds for that (`pill.js`): the first version ran while the page was already changing, so nobody saw it. Only the colour changes for people who ask their device for less motion.
- Phone numbers are grouped for reading (1800 233 0014, 0755 255 6812, 94244 99806). Links still dial the plain digits, and screen readers read a tapped number digit by digit. Short codes such as 155304 stay whole.
- "Got a complaint number? Save it" is a button.
- Fixed: City memory scrolled sideways between 721 and about 800px wide after the pill was added.
- Limits: on small phones the city tabs on City memory show about one city at a time and must be swiped. The pill is covered while City memory's search field is open on a phone.
- Deleted: the empty "Ad space" box. Nothing is shown until an ad is sold.

## 2026-12-24 — Bhopal power cuts, today and tomorrow

- New page `/bhopal/power-cuts`: the newspapers' daily lists of planned power cuts, sorted by the day of the cut, with a WhatsApp button and who to call. A reason to come back daily. Linked from the City memory buttons, the sitemap and `/llms.txt`.
- It reads headlines LIVABLE already collects (Free Press Journal, Nai Dunia) and links to them; article text is not copied. If a headline names no day, it is left out.
- Limits: a headline names only some of the areas. Not confirmed with the power company, so labelled Unconfirmed. MPCZ has its own Shutdowns page, which LIVABLE has not been able to read yet.

## 2026-12-24 — Around: findability (Part 8 of 10)

- One page for each of the 21 zone offices, `/bhopal/zone-1` to `/bhopal/zone-21`: its officers and numbers, likely wards, colonies and PIN codes, and the pages for each problem. No official page prints a zone office's address, so each page says LIVABLE has not found it.
- Hindi versions of all 13 answer pages and 21 zone pages under `/hi/`, each linked to its English twin for readers and search engines (hreflang). The Hindi was written by Claude and still needs a fluent reader.
- Structured data (GovernmentService, GovernmentOffice, BreadcrumbList) with only the numbers official pages print. For roads, parks and public toilets the responsible office is not certain, so the markup names BMC's help line, not the problem.
- `/llms.txt`: a plain list of Around's pages for AI assistants.
- Corrected: the MP Nagar and TT Nagar entries each included a second, distant colony of a similar name (in Kolar and Mendora). MP Nagar now gives ward 43; TT Nagar gives wards 24, 25 and 32.
- Deleted: the five Beta cities from the sitemap (their pages stay open), and the garbage and water officers' numbers from `/bhopal/zones`, which now has the zonal officer and a link to each zone's own page.

## 2026-12-24 — Around: speed and offline (Part 7 of 10)

- The Around home page is 139 KB on a first visit, down from 237 KB, before the live news and air readings (about 27 KB more). An answer page such as `/fix/water` is 110 KB, down from 121 KB.
- Largest saving: the ₹ sign alone made phones fetch a 90 KB font file. It now has its own 1 KB file, on every LIVABLE page.
- Contacts are one file per city in `nearme-data/`. A page loads only its own city; choosing another fetches it, and says so if it cannot.
- Around has its own stylesheet, `around.css`, cut from `styles.css` by the build script. `styles.css` stays the only one edited by hand.
- After one visit Around opens with no network: tiles, numbers, search and answers. News, air readings and headlines near an area still need a connection and are never saved, so old records cannot appear as current.
- File versions (`?v=`) are written by `build_site_pages.py` from each file's contents.
- Deleted: the hand-typed version dates, the shared 71 KB stylesheet from Around's pages, the other five cities' contacts from Bhopal's pages.

## 2026-12-24 — Around: what happens after the call (Part 6 of 10)

- "Did the call work? No" shows the next number, then the CM Helpline (181) with "Keep the complaint number".
- A resident can keep a complaint number on their own phone, with its date and who gave it. On the next visit Around asks "You complained on [date]. Fixed?" on the first screen and on that problem's answer.
- If not fixed: a complaint to an office goes on to 181, because LIVABLE has not found an official time limit for the office. A complaint to 181 is told the date its own limit of 7 to 30 days ends. The RTI draft appears only after the 30 days, with the date and number filled in.
- One tap removes it. Nothing about it is counted, shared or sent; a test checks that no other part of the script reads it.
- Limits: it stays in one browser. Clearing browser data removes it, and Safari can clear it after a week without a visit, so the form says to write the number down too.
- Nothing deleted.

## 2026-12-24 — LIVABLE moves to livable.today

- The site's own address is now https://livable.today: canonical links, link previews, sitemap, robots.txt, structured data and the address inside Around's shared answer card. The app manifests use relative addresses and needed no change.
- Around's daily totals are counted on livable.today only, so previews still count nothing.
- Visits: a new Cloudflare Web Analytics site for livable.today (automatic injection off), because Cloudflare does not accept one site's code on another domain. Counts up to the move stay under livable.pages.dev.
- Redirects are a Cloudflare Bulk Redirect, not a file here: a Pages `_redirects` file cannot match on the host name. The settings are in `docs/decisions.md`. They are switched on after this change is live.
- Limits: what a phone keeps for the site (chosen zone, saved settings, a home screen icon) belongs to the old address and does not move.

## 2026-12-24 — Liv removed

- Founder decision, the same day Ask Liv went live. Gone: the orb and sheet, `/api/ask` and its AI connection, the older voice mode, the home screen shortcuts, and the tests and notes for them.
- Migration 0029 deletes the daily-limit table. Nothing else was stored.
- Kept: the screen-reader fixes made with Liv, and the microphone in Around, which is older.

## 2026-12-24 — Ask Liv replaces the voice mode

- New: an "Ask Liv" orb on every page opens a full-screen sheet. Ask by voice or text in English, Hindi or Hinglish; Liv speaks the answer and shows a card with the number, a Call button, source, date and page. How it works and how to set it up: `docs/ask-liv.md`.
- Answers come only from LIVABLE's records: services, contacts, zones, councillors, representatives, city numbers, the Upper Lake timeline, air and news. If nothing fits: "I don't have that yet" and the closest page.
- Emergencies, health and plain city problems are answered in the page, with no AI. Emergencies show 112 at once.
- Other questions go through `/api/ask` to an AI model run by Cloudflare (Workers AI, Gemma 4), on its free daily allowance: no key, no training on the text, no copy kept. A sentence with a number the cited records do not have is dropped. Questions and answers are not stored. 30 AI answers a day per connection (migration 0028).
- Removed: the old Liv, who read pages aloud and took commands such as "next" and "open", with her header button and two home screen shortcuts. The skip links and screen-reader fixes stay.
- Limits: roughly 450 AI answers a day for everyone together; after that Liv says she cannot reach the answer. Not tried on a real phone, with TalkBack or VoiceOver. The Hindi has not been checked by a second reader. Bhopal only.

## 2026-12-24 — Search: Bhopal's number list has its own place in search again

- Why: a fresh search audit after Around, Blush and Liv. Since the home page became a Bhopal page of its own, `/nearme/bhopal` still told search engines "show the home page instead", and it was missing from the sitemap. All other cities' lists were in it.
- `/nearme/bhopal` now stands for itself and is in the sitemap. The home page's written list keeps emergency numbers and who handles what, and links there for hospitals, offices and zones.
- City pages are titled "Bhopal helpline numbers: who to call", in the words people search. Answer page titles drop "· Around", so more of the everyday words fit.
- Descriptions of `/city` and `nearme.html` were too long for a search result. A test now checks every page, not only the built ones.
- Text no longer jumps when LIVABLE's typeface arrives on a slow phone: until then the phone's own font is drawn at the same width. Layout shift on About went from 0.115 to 0.
- Limits: measured in Chromium on a simulated slow phone only. On Privacy the shift was 0.038 before and 0.096 after, just inside Google's limit of 0.1. Hindi has no web address of its own, so search engines cannot show it.

## 2026-12-23 — Liv: a voice mode on every page

- New: a Voice button in every header, first in line for screen readers. Liv reads the page aloud, moves with next, previous and repeat, opens stories and dials the number she just read. Commands work in English, Hinglish and Hindi. Off until turned on; the choice stays in the browser. Phone check: `docs/voice.md`.
- Liv reads only text on the page, with its source, date and label. Tests compare every piece she speaks with the page in a real browser. No AI service.
- Reading aloud uses only voices stored on the device. Listening uses the browser's own speech recognition, which on Android and iPhone may send the sound to Google or Apple. She says so first and listens only after a tap on Talk (founder decision).
- She does not guess your MLA: no official list matches wards to assembly seats.
- Screen readers: skip links, a list beside the swipe cards, headings in order, focus moves to new content, stronger contrast. Two home screen shortcuts, "LIVABLE voice" and "Around voice".
- Limits: not tried on a real phone or with TalkBack. Outside Around and Liv, page text and labels are English only. The Hindi has not been checked by a second Hindi reader.

## 2026-12-24 — Story radar: Telegram only

- Why: founder decision. The radar now only tells the owner what is worth posting.
- Removed: all Notion and Buffer code and their secrets, the filled kits and design slots, audio and visual suggestions, the buttons and the reading of taps, the 8 am digest, the weekly report. Migration 0027 drops the tables they used.
- A story needs 3 independent sources that agree, an official statement being one of them, and a city-impact score of 5 or more out of 10. It is sent once, in one fixed plain-text format. New sources and numbers come as a reply to it.
- Fixed: "साढ़े तीन" (three and a half) was read as three.
- New: the "radar sample" workflow sends one invented story, to test Telegram.
- Replayed over the collected headlines of 15 to 23 December: 1 story would have been sent. The photo search has not been tried against the live Wikimedia service, which was refusing requests from the build machine.

## 2026-12-23 — Private story radar

- New: `livable-radar` runs after each collection and sends the owner story suggestions for Bhopal and Dehradun by private Telegram message, with a three-step check, a score with reasons, a format and a filled kit. How it works: `docs/radar.md`.
- Nothing of it is public: its tables are in a schema of their own (migration 0026), and its part of the public Actions log prints counts only. Tests check both.
- It does nothing until the Telegram secrets are set.
- Not yet run against the live database, Telegram, Notion or Buffer.

## 2026-12-23 — Around: one need, one answer, one tap, in English or Hindi (Part 5 of 10)

- The answer card opens with one call button. On a 390 by 600 px screen the "No water" button now ends at 436 px; it used to end at 700. Every other number is closed under "Other numbers".
- Risky answers open with what to do and 112, above everything else, and carry no ad. Tests check this for ten risky and emergency searches with an ad placed in every space that can be sold.
- Every section on the card is at most two lines at 320 and 390 px. The office's full name, newspaper figures, reasons and sources are under one "How we know".
- A Hindi switch changes every label Around draws, on the card and the other Around screens. The choice stays in the browser. Names of official pages, hospitals, colonies and wards stay as their source prints them. The Hindi was written by LIVABLE and has not been checked by a second Hindi reader.
- The WhatsApp text now has the problem, the number on the card, the zone, the page the number is printed on, and the answer's link. It never has the ward or colony.
- The Hindi RTI draft now names the problem and the office in Hindi. The road and "other" drafts are addressed to the Municipal Corporation, not to "Usually the municipal corporation".
- Deleted: the "Why?" box, the "Try the other number" step (the same numbers are under "Other numbers"), repeated source lines, and longer versions of four tips.

## 2026-12-23 — Brand accent: both rusts replaced by blush

- Why: founder decision. Colours close to saffron can look political in India, and LIVABLE must not look like any party.
- Rust `#C4532A` is now deep blush `#96434F` (on ivory) and bright rust `#E37147` is now blush `#F1BDB4` (on black), on every page, in the reel, the app icons and both share images. Night, ivory, stone, mint and lavender are unchanged. The rules are in `docs/design-language.md`.
- The emergency panel is deep blush with ivory text, and its call buttons are ivory.
- Not changed: the orange and red steps of the rough air quality bands, and the sunset colours in photographs and drawn skies.

## 2026-12-23 — Around: calls on record, old numbers marked, a nightly re-check list (Part 4 of 10)

- LIVABLE's own calls now have a place: `calls` in `nearme-data.js`, one row per number. The page then says "Last called by LIVABLE", with the date and whether anyone answered. No call is on record yet, so nothing shows today.
- A number is "due for a re-check" when its page or its call is older than 90 days, or nobody answered. It moves below fresher numbers, and stops being the main call button when a fresher one exists. 112 always stays first.
- "Verified" is refused by the tests unless every number of that contact has an answered call on record.
- `recheck-numbers.yml` runs every night and keeps one GitHub issue, "Around numbers to call", listing numbers that more people said failed than worked in the last 14 days. The repository is public, so the list has no counts and no officer's name.
- The limit on counts was already there (20 a day per connection, 23 December). Its scrambled addresses are now deleted every night, not only when the next day's first count arrives.
- Removed: the sentence on the zone page saying LIVABLE has not called the numbers, which would have become wrong with the first call.

## 2026-12-23 — Around: a tapped ward changes the answer at once

- Bug, found by the founder: after a search such as "paani nahi arera colony", tapping "Ward 48" changed nothing, because the colony in the search text won over the tap.
- Now the area picked last wins until the words change. The card says "Ward 48 · likely Zone 6" and the call button is that zone's officer. The same fix covers the area box and the zone list.

## 2026-12-23 — Around: ward, colony or PIN code to a zone (Part 3 of 10)

- Why: residents know their colony or PIN code, not their zone.
- Around now reads a ward number, one of 50 colonies, Kolar Road, or any of 32 Bhopal PIN codes, in the area box or inside the search itself. New file `nearme-areas.js`, written by `backend/scripts/bhopal_areas.py`.
- When a place touches wards in more than one zone, the page says "crosses zones: ask first", keeps the city-wide number as the call button and lets the resident pick a ward. When all its wards are in one zone it says "Likely".
- The area is remembered in the browser as typed. "Change" is now "Change area".
- Removed: the claim that a ward named after a colony is that colony. "Arera Colony" used to say "Likely Zone 6" though it also lies in Zone 10; the same was wrong for Gulmohar, Kolar, Katara Hills and Semra. Also removed: the message that no official PIN code list exists.
- Sources: OpenStreetMap outlines, the Department of Posts' PIN code boundaries, DataMeet's copy of the corporation's ward map, and the newspaper's 2022 ward-to-zone list already in use.
- Limits: the ward map is older than the 2022 list and the corporation has confirmed none of this. The 50 colonies are the biggest found by searching OpenStreetMap by name, so a big colony it has not outlined is missing and shows as "Not confirmed".

## 2026-12-23 — Around: one service list for Bhopal (Part 2 of 10)

- Why: who handles what was written in several files and could disagree.
- `frontend/bhopal/services.json` is now the one list: 38 problems in English and Hindi, each with the office responsible, how sure LIVABLE is (official, likely or unknown) and its sources. New page: `/bhopal/services`.
- `build_site_pages.py` builds the search's names and answers (`nearme-services.js`), the `/fix/` pages and the new page from it. A need missing from the list fails the tests.
- 29 are official, 6 likely, 3 unknown: dead animals, monkeys and public toilets. For those the page says what was checked.
- New sources, read on 23 December in a browser in India: the corporation's department pages, officer directory, FAQ and Online Payment page, and the power company's FAQ.
- Answers that changed: property tax links the corporation's own payment page, streetlights name its electricity branch, and an electricity bill mentions the UPAY app.
- Removed: the written answers from `nearme-data.js`, where one authority's name and numbers were repeated in each.
- Limits: most department pages are dated 20 April 2023. The flood control orders could not be read. Hindi names were written by LIVABLE and need a native reader's check. No number has been called.

## 2026-12-23 — Around: accident warnings, insects in water, rain in the house

- Why: the founder found "khadda hai, accident ho sakta hai" answered with an ambulance.
- A warning ("accident ho sakta hai", "could cause an accident") no longer means ambulance. The rest of the words choose the answer, and 112 still comes first. "accident ho gaya" is still an ambulance.
- "एक्सीडेंट", "दुर्घटना" and "हादसा" are now understood; before, "एक्सीडेंट हो गया" matched nothing.
- Keede, kide, worms and insects in water open the dirty water answer. Rain water entering the house is waterlogging, also for "barsaat" and when the water is dirty.
- Held-out score: 28 of 33. Four of those were fixed on request; the 29 phrases not tuned against still score 24.
- Limits: on their own, "keede" and "worms" are read as insects in water, which may be wrong.

## 2026-12-23 — Around on the home page follows LIVABLE's usual design

- Why: the founder disliked the large lavender background, and the panel covered the foot of the hero.
- Around now sits on the page's own dark background, directly under the hero without overlapping it. The six tiles have their earlier lavender, mint and ivory colours back.
- It opens like the site's other lead sections: a rust outline label, a light heading at the same size, and a muted line. The oversized heading, search box and tile text are gone.

## 2026-12-23 — Bhopal opens the home page again, with Around right under it

- Why: the founder asked for the Bhopal hero back as the first section, with Around as the most promoted block.
- The hero is back at under half the screen: the name, the drawn skyline, live air and "Know your city. Beyond what you’re told."
- Around is one large lavender panel that overlaps the hero: "What’s wrong?", search and mic, 112 and the six tiles. An answer still takes the whole page.
- Below it: Today in Bhopal, How Bhopal is doing, City memory links. The founder, other-cities and picture notes moved to the footer.
- Removed from the home page: "What’s near you?" and the shop, café and property pills. Both are on `/nearme/bhopal`; "What’s near you" is linked under City memory.
- New title, description and share picture (`share.jpg`). The menu now shows on phones, on this page only, with Around highlighted.
- `index.html` is written by hand again. `home.js` repeats the parts of `app.js` it needs, and a test fails if the two differ.
- Unchanged: `nearme.js`, `styles.css`, `app.js` and every other page. City memory keeps the lake photograph.

## 2026-12-23 — Around reads real Bhopal phrasing better (Part 1 of 10)

- Why: a field test of 35 phrases found misreads, and some searches ended with no next step.
- Two new answers with their own pages: dirty tap water (`water_dirty`, opens with what to do first, then 112, no ad) and electricity bill or meter (`power_bill`, 1912, says no separate billing number was found).
- Fixed: "light jaati rehti hai baar baar", dead animals (garbage), noise and loudspeakers (police), fallen trees and "current lag gaya" (112 first). A dead person is read as police, not garbage.
- Hindi reads the same with or without the nukta and the nasal mark (सड़क/सडक, गंदा/गन्दा).
- When nothing matches, the page says so and offers the CM Helpline and the six tiles. "That isn't handled by the city corporation" is said only for Aadhaar, passport, PAN, voter ID, driving licence and income tax.
- Scores before and after: field phrases 28 then 35 of 35; held-out phrases 16 then 24 of 30. The six held-out misses are left in the fixture, not fixed.
- Removed: "meter" from power cuts, dirty-water words from water supply, dead animals from the general corporation answer, and "jal" plus a no-word, which read "road jal gayi" (burnt) as water. Six older test phrases changed their expected answer because of the split.
- The counts database accepts only letters, so the two new needs are counted as `powerbill` and `waterdirty`.
- Limits: all test phrases were written by the people building this, not taken from real searches. LIVABLE has not called any of the numbers.

## 2026-12-22 — A photograph of the lake at sunset in Bhopal's hero

- Why: the founder supplied the photograph and asked for it in Bhopal's hero at 4K.
- The file arrived sideways at 736×1307. It is turned upright, enlarged with Real-ESRGAN, trimmed to 16:9 and saved at 3840×2160, 1600×900 and 900×506, plus a 3:4 crop for phones (`frontend/img/city/`). Each screen loads only the size it needs.
- The shade behind the hero text is a little darker over a photograph, so the air reading stays legible on the bright sky.
- The note under the page says it is a photograph, enlarged with AI software, and not a live view.
- Unchanged: the other five cities and the swipe view keep their drawn skies.
- Limits: the photographer, date and licence are not known yet, and the page says the first two are not recorded. Enlarging adds pixels, not recorded detail.

## 2026-12-23 — "Covers your area?" no longer casts doubt on 155304

- Why: seven Bhopal answers (water, sewage, drainage, garbage, roads, streetlight, other) said "Not confirmed" right above the 155304 call button. People could read that as "this number may not work for me". What LIVABLE does not know is the caller's zone.
- With no zone picked, those answers now say "No zone needed", and "Why?" says what the corporation's home page prints. The number comes from the data.
- Hospital answers in every city say "Ring first" instead of "Not confirmed".
- Unchanged: "Zone 5" and "Likely Zone 7" after a choice, "Any area" for stray animals, and "Not confirmed" where the source states no area, such as electricity.
- Limits: the corporation has not published which colonies each zone covers. LIVABLE has not called the number.

## 2026-12-23 — Bhopal councillor and zone office pages

- Why: people search for their parshad and zone office by name; LIVABLE held both lists but had no page for either.
- `/bhopal/councillors`: all 85 wards with the councillor in English and Hindi and the likely zone. No phone numbers are copied; it links to the corporation's own list.
- `/bhopal/zones`: all 21 zones with the three officers' numbers from the corporation's directory, and the likely wards.
- Both are built by `build_site_pages.py` from data already on the site, need no script, and are linked from every Bhopal Around page.
- Limits: ward to zone rests on one newspaper report of the 2022 council list, and the pages say so. LIVABLE has not called the numbers.

## 2026-12-23 — Everyday names, pages that do not jump, and smaller search fixes

- Why: the SEO re-audit found that "nagar nigam", "नगर निगम" and "MPEB" appeared nowhere, and that every answer page moved while loading on a slow phone (layout shift 0.17 to 0.34; Google's "good" limit is 0.1).
- Each Bhopal answer names the office the way people do, under its official name (`aka` in `nearme-data.js`). Titles say "complaint number", such as "Bhopal bijli complaint number: 1912 (power cut, MPEB)".
- Around's scripts moved to the head with `blocking="render"`: the first paint is the finished page. Layout shift is 0 on every Around page in Chromium at 390 px on a slowed connection. The first paint comes about a quarter of a second later. Browsers without `blocking="render"` behave as before.
- The Upper Lake timeline is written into `memory.html` by `build_site_pages.py`; `memory.js` is gone. "Last checked" shows the date without "x days ago".
- City pages are headed "Who to call in Delhi" and so on. Descriptions fit in 160 characters. The home page carries the site's name as structured data again.
- Links use the addresses the site serves (`/city`), without a redirect. The sitemap no longer lists dates, because they were wrong and are optional.
- Limits: no Hindi pages yet. Rankings and indexing can only be seen in Search Console.

## 2026-12-23 — Around pages that search engines can read

- Why: the SEO audit found that `nearme.js` replaced the written contact list, so the Bhopal page dropped from about 2,450 words to about 100 for anything that reads it after scripts run, as Google does.
- The written list now stays on every city, home and answer page, folded under "Full list with steps and sources".
- Problem tiles and pills with their own Bhopal page are real links (`/fix/water`). A plain tap still answers on the same page.
- Each answer page has its own heading, and a title in the words people search, such as "Bhopal power cut complaint: call 1912 (bijli chali gayi)".
- Limits: whether Google indexes or ranks the pages can only be seen in Search Console.

## 2026-12-23 — "Did the call work?" counts are hard to fake

- Why: sponsors and the re-check list need numbers one person cannot inflate.
- Migration 0025: one connection can add at most 3 a day for one number and answer, and 20 a day in all. Extra taps are dropped silently.
- Privacy: the internet address is never stored, only a scrambled form that changes daily and is deleted by the next day's first count. The Privacy page says so.
- Limits: many connections together can still fake a count, and many phones behind one shared address are undercounted. Earlier totals were not protected. The published answer rate (migration 0024) is not limited yet.

## 2026-12-23 — Around becomes the home page; Bhopal first

- Why: seen as an investor would, the site sold a six-city archive and hid its product.
- Home page: "What's wrong?", search, a slim 112 bar and six tiles. The old home page is now City memory at `/city`. Old links to its cities and sections are forwarded.
- One story in the README, titles and descriptions. "Non-commercial" is gone; About says who builds LIVABLE and how it plans to earn.
- Dehradun, Delhi, Mumbai, Bengaluru and Lucknow are marked Beta and frozen. Their data still updates.
- Each Bhopal answer has its own page (`/fix/water`), so a WhatsApp share shows that problem and its number. New share picture for Around.
- iPhones get a line on adding Around to the home screen, which Safari never offers by itself.
- Migration 0024: daily totals of answered and missed searches, first answers and return visits. The answer rate shows on the home page from 100 searches in 28 days.
- Limits: the counts can be gamed. Hindi translation must change model before any paid ad (docs/decisions.md).

## 2026-12-22 — Around: lighter answers, "What's near me", shop and tax needs, paid spaces

- Why: the founder asked for Around to work for anyone, from a resident to a café owner, to show taxpayers what is near them, and to have room for ads that fit the design.
- Answer: one big call button (the zone's officer when the zone is known or likely, else 155304). Other numbers, next steps, reasons and sources are one tap away. The city menu shows on the first screen only.
- New for Bhopal: "What's near me". Pick a ward or colony once and see your councillor, zone officers, headlines from the last 30 days that name the ward, and the city money and promises LIVABLE follows. The browser remembers the ward.
- New needs: food licence (FSSAI's limits from 1 April 2026, every city), shop or trade licence, property tax.
- New: a WhatsApp share link for each answer, "Add to home screen" where the browser offers it, and Around opening without a network after a visit.
- Paid spaces: `nearme-ads.js`, empty. A sold card uses the page's own style and always opens with "Ad" and who paid. India's 2023 dark pattern guidelines list disguised advertisements, so the label cannot be removed. No ads on emergency, hospital, licence or tax answers.
- Limits: no official page was found for paying Bhopal property tax or applying for a trade licence, so those answers say to ask BMC. No ward-level spending, and no list matching wards to MLAs. Wards named after a person show no headlines. "What's near me" is Bhopal only. Counts can still be faked: do not show them to a sponsor before a rate limit exists. Not tested on a real phone.

## 2026-12-22 — News collected every hour

- Why: the founder saw stale news. Collection itself worked, but GitHub's scheduler started it only 6 to 11 times a day, with gaps of over 6 hours, and most newspapers were set to 3 hours.
- `collect-timer.yml`: every collection now starts a 60-minute timer that starts the next one. **Needs one setting by the owner:** Settings > Environments > New environment `hourly` > Wait timer 60. Without it the timer stops itself and only GitHub's own schedule runs.
- Six newspaper feeds and Bhopal and Dehradun air: every hour (`0023_hourly_newspapers.sql`). GDELT and the metro air stations stay at 3 hours.
- Fixed: when one source kept failing, that run skipped place tagging, so the other papers' new stories stayed off the city pages until the next run.
- Fixed: Pulse said "Updated" with the time the page was opened. It now says when the newest story was collected. A page left open asks for news again after 15 minutes when you return to it.
- Raw snapshot bytes are kept 5 days instead of 14, to stay in the free database. Hashes, headlines and links are kept as before.
- Dainik Bhaskar is still left out: its robots.txt names and blocks AI and research crawlers (checked 15 December 2026), and its terms were reported in 2023 to require written consent for AI use. It needs written permission from DB Corp.

## 2026-12-22 — Around: one need, one answer

- Why: the founder asked for Around to stop looking like a directory. The measure is time to the right, safe next step.
- First screen: "What's wrong?", one search box with a microphone, 112 with 100, 101 and 108, and six problem tiles. Answer: who fixes it, does it cover your area, one number to call, what to do if nobody answers, the source and date, "Did the call work?". Emergencies show only the numbers to call.
- Removed: the contact list under every answer (now behind "All numbers"), the empty Citizen submissions block, the long "How this list is made" text (moved to Methodology), location, the PIN box, the share button, the area finder on the page, and about 180 lines of unused styles.
- Added for Bhopal: ward or colony to zone, from the Free Press Journal's 2022 report of the council's list. The page says "Likely", keeps the city-wide number first, and says "Not confirmed" otherwise. No official ward, colony or PIN list was found.
- Added: CM Helpline hours (7 am to 11 pm) and its 7 to 30 day limits from its own page; RTI drafts in Hindi and English; newspaper evidence of which complaints the corporation's helpline takes; stray dogs as a need of its own; waiting time ("3 din se") and danger words ("taar gir gaya") read from what is typed.
- Not confirmed, so not shown: how many days before a CM Helpline complaint moves to a more senior officer.
- Counting: `db/migrations/0022_around_counts.sql` keeps one total per day, city, need, number and kind (call, worked, failed). The site can add one and cannot read it. Emergencies are not counted. It starts when the migration runs after a merge.
- An empty space marked "Ad" on water, power and sewer answers. No ad is sold. None on emergencies or hospitals.
- Limits: the counts can be gamed, so they are not shown to visitors. Speech needs a browser that supports it and may use the browser maker's servers. No number was called and nothing was tested on a real phone.

## 2026-12-22 — City map: 23 more places and three public services

- `frontend/map-places.js` adds positions copied from OpenStreetMap (ODbL, credited on the page) for 23 places no ward is named after, such as MP Nagar, New Market, Habibganj and RGPV, and for AIIMS, Bhopal Memorial Hospital and the corporation's office. They show as dots and squares, not as shaded wards, because the ward shapes are only approximate.
- On 22 December the map placed 26 headlines, against 12 before.
- Not placed: Malviya Nagar, Kamla Nagar, Shahi Qabristan, Riyaz Manzil and JP District Hospital were not found in OpenStreetMap by name. Ratibad lies outside the ward map. Headlines naming AIIMS are not placed, because most are health advice, not events there.

## 2026-12-22 — Bhopal: councillors, MLAs, dam level and official crime figures

- Why: the founder asked for Bhopal's missing civic records and numbers to be filled in.
- Representatives: the mayor, municipal commissioner, council president and all 85 ward councillors, from the municipal corporation's own site; the MLAs of the six city seats, and Berasia named in the text, from the Vidhan Sabha's member list. The corporation's site contradicts itself on the commissioner (its Commissioner page shows the previous one); the page says so. Contact numbers are linked, not copied.
- Water: Kolar dam's level and storage on 17 December 2026 from the Central Water Commission's weekly bulletin (Officially reported). Upper Lake still rests on a newspaper reading of 4 September; nothing newer was found. An unsourced sentence saying the lake "has been falling" was removed.
- Crime: official NCRB district figures for 2018 to 2022 for murder, rape, kidnapping and theft, as yearly charts. For 2022 the bar adds the two police units NCRB split Bhopal into, and says so. The big figure on each tile is now January to November 2026, a newspaper figure citing police records.
- Fixed on the way: in every "City in numbers" chart the tallest bars were squashed to nearly the same height; bars are now in true proportion. "Officially reported" labels were almost invisible on the dark representatives panels.
- Limits: no councillor parties, no ward finder; the dam figure is copied by hand and goes stale weekly; NCRB's site has no district table after 2022; the state police's own yearly books (to 2021) and the state water department's level page could not be opened because their security certificates are invalid.

## 2026-12-22 — City map live for Bhopal, follow-ups with dates, 2025-26 money, Beta labels

- Why: the founder asked to ship one "Designed, not live" feature, show whose move open items are, update public money now that 2025-26 has closed, and label thinner cities.
- City map (`frontend/map.js`, `frontend/map-data.js`): Bhopal's 85 wards, shaded where a headline from the last 30 days names a place, with the official air stations at their published positions. Picking a place lists its stories. No map library, no tiles, no new third party.
- What the map can place: 43 place names, each carried by a ward's own official name, so no position is guessed. Stories in the database are only tagged to the city, so the map reads places from the headline. On 22 December that placed 12 headlines in 10 places. MP Nagar, Habibganj, the Shahi Qabristan and others have no sourced position yet and stay off it. Only 2 of the 28 Bhopal service entries name a mapped area, and none has coordinates.
- Ward shapes are DataMeet's (CC BY-SA 2.5 India), taken from an older corporation map with 19 zones; there are 21 now. Zones and officers are not shown. In a check, 66 of 85 ward offices fell inside their own ward's shape, so treat the shapes as approximate.
- Still open: each item now has whose move it is, what is due, the next hearing if there is one, when LIVABLE last checked and when it checks next. A missed check says "not done yet" on the page, and the daily `check-stat-releases` job lists it in a GitHub issue. The Upper Lake page shows its last-checked date too.
- The ₹192 crore item is updated from the 18 December hearing: ₹283.05 crore received, ₹203.66 crore spent, report due within two weeks, next hearing 20 January 2027. Two outlets with different owners reported it, so it is Independently reported.
- Public money: 2025-26 has closed but no final or audited total was found. The card shows the two published counts, which disagree (₹536 crore on 30 March, ₹517 crore reported after year end), and April to May 2026.
- Beta: Delhi, Mumbai, Bengaluru and Lucknow in the city tabs on the home page and the swipe view.
- Header: links collided below about 1,300 px wide, before this change too. They are tighter now, and below 1,260 px the three-dot menu takes over. "Coming" moved from the bar to that menu to make room for "Map".

## 2026-12-22 — Half-height hero, better story matching, Hindi first, air readings that mean something

- Why: the founder's "Fix first" list.
- Hero: half a screen instead of a whole one. It carries one live fact, the air right now, and the swipe cards start on the first screen on phones and laptops. The text side of the picture is darker so it reads over a bright sky. The "Good to know" figure stays in the Numbers section.
- Story matching: Hindi stories were grouped before they were translated and never looked at again, so they could almost never match an English story. A story standing alone is now tried again on every run for a week. Two Hindi headlines are compared in Hindi. Rare words such as names count for more than common ones (at least four shared words instead of three). Two new guards: headlines naming different states never match, and weather stories only match within a day.
- Measured on 2,600 live headlines from 14 to 21 December: 156 become Independently reported, against 36 on the live site. Bhopal goes from 9 to 30 of 400. The matches between different owners were read by hand: one plainly wrong pair led to the state guard, and multi-day cold-wave stories to the weather guard. Most stories still have one outlet, so most stay Unconfirmed, which is correct.
- Hindi: the paper's own headline comes first everywhere, with the English under it, marked "Machine-translated".
- Translation model: NLLB-200 3.3B (8-bit) replaces the 600M version, after a comparison on 60 live headlines. It is clearly better and faster, but not perfect: it still says Singhar "publicly apologizes" where the headline demands an apology. Headlines from the last 14 days are translated again, 300 per run. MADLAD-400 was more fluent but changed facts, so it was rejected.
- Air: the headline number is the average of the stations that reported within three hours of the newest reading, with India's AQI word for it (Good to Severe), marked as a rough guide. The highest station always shows beside it. The chart uses the station with the most readings.
- Limits: the bands are meant for 24-hour averages, and LIVABLE gets only 4 to 7 readings a day per station, short of the 16 needed. GDELT, the index of other outlets, supplied very few of these stories and was refusing requests (HTTP 429) on 21 December.

## 2026-12-22 — Near Me becomes Around: it reads the need, not the words

- Why: the founder asked for the first step from "where is the nearest service?" to "what do I need, who handles it, what do I do next?", as a small measured improvement rather than a rebuild.
- Search: a new file, `frontend/nearme-needs.js`, reads what was typed as one of 16 needs (medical emergency, water supply, waterlogging, streetlight…) using word and phrase rules, Hindi and Hinglish spellings and small-typo tolerance. No AI, no network, nothing stored. The page says how it read the words ("Read as Water supply") and offers a second reading when two fit ("light": electricity or streetlight).
- Urgent needs get their own answer: Call 112 first, then the city's own ambulance, fire, police, women's or child line. Before, searching "women helpline" in Bhopal led with a "Call 100" police button.
- Every city's answer now has the same rows: who handles it, what to do, why this contact (in the source page's own words, or a statement that the page does not say), area covered (or "Not stated by the source page"), label, date and source. All nine problems work in all six cities. Where no official contact is held, the municipal corporation is offered as a place to ask, marked not confirmed.
- Context: "zone 7" or "Patel Road" in the search is used in the answer; naming another city offers that city; an address word ("hospital in Parel") brings matching hospitals forward. Hospitals say plainly that they are not sorted by distance.
- Data: every entry, number and source is unchanged. Added: `covers` on five entries whose source or existing note states it, and `recheck_days` (90), after which a contact is marked "due for a re-check". The guides' word lists moved into the needs file.
- Fixed on the way: the problem list now really steps aside while typing; a question typed on the home page opens at its answer; Enter closes the phone keyboard; indented help line and unpadded "nothing found" panel.
- Name: "Near Me" reads "Around" in menus, titles and footers. Addresses (`/nearme/...`) and file names are unchanged, so links and search listings keep working.
- Measured: 176 test phrases, all written by LIVABLE, none from real users. The fair number is the 60 written after the search was finished: 36 read correctly on the first run (all cities), against 23 to 27 for the old search. The misses were then added, so all 176 pass now; that shows nothing broke, not that real residents will be understood every time. Eight or nine of ten new urgent phrases failed that first run ("my father collapsed"), which is why 112 stays above the search and in the "nothing found" message.
- Limits: still no localities per Bhopal zone, no map positions, no official water contact for Lucknow or Mumbai, no municipal contact for Bengaluru, no complaint steps outside Bhopal.

## 2026-12-25 — Near Me: a smaller ask panel, small motion

- Why: the founder found the "What do you need help with?" panel too big.
- Smaller question (about 22 px instead of 32), a 50 px search box and tighter problem rows. Six problems show; Bhopal's other three sit behind "All 9 problems".
- Small motion, off when the device asks for reduced motion: the opening panels and an answer fade up, problem rows tint and ease on hover (mouse only), the arrow nudges, Call and emergency rows press in when tapped, and the search box brightens on focus.

## 2026-12-25 — Near Me in LIVABLE's own panels, and answers that point to the right person

- Why: the founder found Near Me read like a directory or search results. He asked for grouped, rounded information panels in the spirit of two reference app designs, but in LIVABLE's own look, and for complaints not to repeat one number blindly.
- Built from the home page's own panel system (`.pn` ivory, `.pn.dkp` dark, `.pn.rust`, labelled rows, `.pn-f` source footer). No new colours or fonts.
- First screen, every city: a rust Emergency panel (112 set large, then the city's police, fire and ambulance numbers from its helpline page, with source and date) beside an ivory panel asking "What do you need help with?". Under the search box, each common problem says who handles it ("Bhopal Municipal Corporation, water works", "Delhi Jal Board", "3 official contacts", "No official contact yet").
- An answer is one ivory panel with labelled rows: Who handles it · What to do · If it is not fixed, then steps and gaps folded, and the label, checked date and every source in the footer.
- Bhopal: water, sewage and garbage now lead to the right officer in your zone instead of the general help line for everything. You choose your zone (LIVABLE still has no locality-to-zone list): water and sewage → the zone's water works assistant engineer, garbage → the sanitation in-charge (AHO), roads, drains, streetlights and the rest → the zonal officer, as the guides' own steps say. The help line stays as the fallback, with the caveat that BMC does not say which complaints it takes. The chosen zone is kept on this device only.
- The four categories are four dark panels (two columns on wide screens), each with one plain line on what it covers. Zone and area offices stay in their own finder, now a panel too.
- The category tabs are gone: the panels are the categories. Search results show only the panels that match. The duplicate "Report a problem" list is gone too: each problem opens its full guide from the ask panel. The pages for search engines and readers without JavaScript still list every guide.
- Checked in headless Chromium for all six cities at 320, 390, 1366 and 1440 px: typed and tapped journeys, zone choice carried from water to garbage, ?q= from the home page, keyboard order, no sideways scrolling, no script errors.

## 2026-12-24 — Near Me art direction: typeset lists, hairlines, one filled button

- Why: the founder asked for Near Me to feel editorial, calm and premium, without SaaS habits like rounded cards, rows of pill buttons and extra icons.
- The problem buttons are a typeset index: one line per problem with a hairline rule and an arrow, two columns on wide screens.
- Categories are plain text tabs with an underline for the active one.
- Entries are no longer boxed. They sit between hairlines in two columns on wide screens, with the phone number set larger.
- Only "Call" and "Emergency: call 112" stay filled buttons. Directions and websites are underlined text links that name the domain.
- A problem answer opens with a rule, a small rust kicker (what you asked) and a large headline, then who handles it and the call.
- Same data, same type and colours, all six cities. Checked at 320, 390, 1366 and 1440 px: no sideways scrolling, no script errors, all journeys still work.

## 2026-12-23 — Near Me for every city, designed around six kinds of people

- Why: the founder asked that the resident-first Near Me work for every city, not only Bhopal. It should serve a newcomer, a long-time resident, an impatient phone user, someone in their 60s, someone in an emergency and someone planning a move.
- Emergency comes before the search in every city. The 112 button and the city's own police, fire and ambulance numbers (where its helpline page lists them) are 48 px tall. A static "Emergency: call 112" line is in the HTML, so it shows while the page loads and without JavaScript.
- Every city gets the problem buttons: Paani nahi aa raha, Kachra nahi utha, Bijli chali gayi, Naali / sewer overflow, Government hospital. Bhopal keeps its written guides. Elsewhere a problem leads to the city's own official entry of that kind, with a Call button, its label, checked date and source, and a plain line saying LIVABLE has no step-by-step guide there yet.
- Honest edge cases instead of guesses. Delhi has three power companies, so none is picked, and their own note ("your bill names the one that supplies you") is shown. Lucknow and Mumbai have no official water contact here, and Bengaluru no municipal one, so the page says that instead of showing something nearby. Mumbai's sewerage line is not offered as a water contact.
- Search has a visible label ("What do you need help with?"). Each category has one plain line on what it covers. The Emergency section says when local police station numbers are not listed and points to 112.
- Accessibility: every chip and button in Near Me is at least 44 px. Visible focus ring on links, buttons, inputs and summaries. Keyboard order runs skip link, menu, 112, search, problem buttons.
- Same page for all cities: heading "Find help in <city>". Generated city pages updated.
- Checked in headless Chromium for all six cities at 320 and 390 px, and at 1366 and 1440 px: government hospital, paani nahi aa raha, electricity complaint, kachra, ambulance and nagar nigam typed and tapped; no sideways scrolling; no script errors; Lucknow without JavaScript shows 112 and the full list.

## 2026-12-22 — Near Me, resident-first: search a problem in your own words

- Why: the founder found Near Me read like a list of government numbers. The useful part, "who handles this and what do I do", sat at the bottom, and search failed on the way people actually ask ("Government hospital kahan hai?" and "Municipal complaint kahan karun?" found nothing because every word had to match).
- First screen in Bhopal asks "Something not working in Bhopal?" and leads with the search box. Under it are the eight existing problem guides as buttons in everyday words (Paani nahi aa raha, Kachra nahi utha, Bijli chali gayi…). Cities without guides keep the old heading.
- Search ignores filler words (kahan, hai, nahi, karun, complaint, government…) and understands a few everyday words (aspatal, thana, nagar nigam, naali, kooda). If nothing matches exactly, it shows the closest entries and says so. "zone 5" finds Zone 5 only. When 21 zone offices match a broad word, they fold into one line with a link to the zone finder.
- A problem result leads with the action: who handles it, a Call button, "Find your zone office", then the label and checked date. Steps, escalation, gaps and sources stay one tap away.
- City, location and PIN fold into one line ("Showing Bhopal · change city, use location or PIN"). The four categories stay as "Or browse official numbers".
- Data: no entry, number or source changed. The guide steps now point to "Find my municipal zone" instead of an old section name. Still no claim about which locality is in which zone.
- Checked in headless Chromium at 320, 390, 1366 and 1440 px: the six example phrases, chips, zone link, city switch, ?q= from the home page, no sideways scrolling, no script errors.

## 2026-12-21 — Near Me polish: nothing spills out, small motion, fonts cached

- On phones the category chips now wrap onto a second line instead of running off the right edge, and below 380 px the city, location and PIN controls wrap too. Checked at 320 to 1440 px: no element extends past the screen.
- Small motion: cards and guides fade up when the list changes, opened sections fade in, the search box brightens on focus and the zone section's + turns. All of it is off when the device asks for reduced motion.
- Dropdowns (city, zone, and the filters on other pages) draw their own arrow with space around it, instead of the browser's arrow pressed against the rounded edge.
- Fonts are cached for a year (`_headers`), and the Near Me assets are re-versioned so browsers fetch the new styles.

## 2026-12-20 — Near Me usability pass: search first, four categories, folded detail
- Why: the founder reviewed the live page and asked for a focused usability pass, not new features: a first-time visitor should find an emergency number, a hospital or a municipal complaint contact without confusion or long scrolling.
- Loading: the live page loaded correctly when tested (all files 200, no script errors), so the cause the founder saw was not reproduced. Hardened anyway: script and stylesheet links on Near Me carry a version (`?v=20261220`) so a browser cannot mix an old script with new HTML; if drawing the search ever fails, the plain server-written directory stays on screen instead of an empty box.
- Search is the first control, larger, with examples ("hospital, water, kachra, 1912"); the 112 strip sits under it. City is a dropdown next to "My location" and PIN code instead of a row of chips.
- Four categories on screen: Emergency (helplines, police), Healthcare, Municipal (corporation, sanitation), Utilities (water, electricity). Defined once as `groups` in `nearme-data.js`; the data's finer categories are unchanged; a test checks every category belongs to one group.
- Zone and area offices moved out of the main list into an expandable "Find my municipal zone" (Bhopal; "Find my area office" in Dehradun) with a zone picker. Search still finds them. Bhopal's whole-city list goes from 29 cards to 8.
- Report a problem: each issue shows three things (who handles it, what to do with a tap-to-call number, a link to your zone office); steps, escalation, gaps and sources fold under "Steps, escalation and sources".
- Cards: numbers stay tap-to-call; address shown in full above the buttons; Website button names its domain; label, date checked and Source sit on one quiet line; notes and missing-field lines fold under "More". Nothing removed.
- Per-city pages for search engines use the same four groups and list area offices last.
- Checked in headless Chromium at 390 and 1440 px: categories, zone picker, search (including "kachra"), city switch to Dehradun, no sideways scrolling, no script errors; page without JavaScript still shows the full directory. Phone page height with everything collapsed: about 6,600 px.

## 2026-12-19 — Phase 1, part 4: home page hierarchy and a Near Me search box
- Why: last step of the approved Phase 1 plan: Swipe through today, Near Me, Pulse and Representatives lead; the rest stays, more quietly.
- From Conditions down (Conditions, Numbers, Feed, Being built, How LIVABLE works) sections open with smaller headings and less space above. Order and content unchanged.
- Removed two pills that only repeated their heading ("Feed and memory", "Coming next").
- The home page's Near Me band has a search box. It opens the city's Near Me page with the words already typed (`/nearme/<city>?q=`), so "kachra" lands on the garbage guide. Near Me reads `?q=` on load.
- Honest note: the phone page is only about 1% shorter (13,900 to 13,700 px). The long parts are content (representatives, conditions, numbers); shortening them means hiding content, which Phase 2's representatives rework will look at.
- Checked in headless Chromium at 390 and 1440 px: no sideways scrolling, no script errors, search from the home page lands on the right city with the query.

## 2026-12-19 — Phase 1, part 3: "Report a problem in Bhopal" guides on Near Me
- Why: Phase 1 of the approved plan adds civic issue guidance (information only; LIVABLE never files complaints).
- Eight guides for Bhopal: water shortage, sewage overflow, garbage not collected, drainage or waterlogging, damaged roads, streetlights, electricity outage at home, other public infrastructure. Each says who handles it, the steps and official numbers (BMC help numbers, the zone office role whose title covers it, MPCZ 1912), how to escalate through the CM Helpline (181, cmhelpline.mp.gov.in, track by complaint number), what LIVABLE could not find, and its sources with the date checked. LIVABLE's own practical tips are marked "not an official rule".
- Search understands everyday Hindi and English words for these problems (for example "kachra", "bijli", "नाली", "pothole") and shows the matching guide first.
- The Bhopal Near Me page for search engines (`/nearme/bhopal`) includes the guides and mentions them in its description. No separate page per guide yet: the official material found is not enough to make each one worth its own page.
- Rules added to `nearme-data.js`; `test_nearme_data.py` checks every guide has sources, a checked date, a "not found yet" line and no paid fields.
- Not found, and said so in each guide: official complaint steps, time limits or documents from BMC; which roads the corporation maintains; the BMC electricity branch's streetlight contact; MPCZ's restoration time limits.

## 2026-12-19 — Phase 1, part 2: Bhopal's municipal helpline and 21 zone offices in Near Me
- Why: Phase 1 of the approved plan makes Bhopal's Near Me useful first. Research notes: `livable/audit-phase1/bhopal-research-notes.md` in the project files.
- Added from the Bhopal Municipal Corporation's own website (read 19 Dec 2026, labelled Officially reported): the corporation helpline (155304; toll free 18002330014), and one entry per zone for all 21 zones with three numbers each: the zonal officer, the sanitation and garbage in-charge (AHO) and the assistant engineer for water works and sewage. Names and mobile numbers are exactly as the corporation's telephone directory prints them; the role leads, the name follows.
- Near Me: the locality picker lists the zones in number order; picking one shows that zone's office with the city-wide numbers. In the whole-city view, the 21 zone offices fold into one "21 area offices" list so the city-wide numbers stay on top; a search opens them. "Government hospitals" is now called "Healthcare" (still government services only).
- Not added, and why: police stations (the official MP Police websites fail their security certificate check in a normal browser, and directory sites are not allowed as sources); which localities fall in each zone (no official list found yet, the card says so); ward councillors (Phase 2, Representatives).
- Checked in headless Chromium at 390 and 1440 px: whole city, Zone 5, search "garbage", no sideways scrolling, no script errors. Per-city pages and sitemap rebuilt.

## 2026-12-19 — Phase 1, part 1: pages that read correctly before scripts run, and trust fixes
- Why: the founder approved Phase 1 of the audit ("LIVABLE audit and Phase 1 plan"; copy in the project files at `livable/audit-phase1/`).
- Fixed: the home page was blank without JavaScript or if `app.js` failed, because every section and the hero text started invisible for the reveal motion. The motion now only hides content once a script has added a `js` class to the page.
- Fixed: "Figures checked by LIVABLE on ." showed with no date until `numbers.js` ran. The date is now in the HTML too; `backend/tests/test_static_pages.py` fails if it drifts from `city-numbers.js` or if any page shows an empty date.
- Fixed: "Loading…" never ended without JavaScript (home page panels, Near Me, City memory, Corrections, swipe view). Each now says the part needs JavaScript; Near Me links to the per-city pages, which work without it.
- Pulse "Latest changes" prefers stories whose headline names the city, so national stories filed under a city desk no longer show as what changed in the city. The full feed is unchanged.
- The "HI SID, FROM FUTURE" tag under the Lucknow button and its pop-up are removed; the personal aside above the footer on Lucknow stays.
- Being built: each item says "Designed, not live", and the intro names the three statuses (Live, In development, Designed, not live).
- Canonical links on the home page and swipe view; the swipe view has a page heading for screen readers; its link preview URL is `/reel`.
- Checked in headless Chromium at 390 and 1440 px, scripts on and off, ten pages: no console errors (other than the analytics beacon the test machine cannot reach), no sideways scrolling.
- Not changed: data, labels, Near Me layout, feed, sections and their order.

## 2026-12-19 — Near Me location fixed, PIN codes, one Google-readable page per city
- Why: the founder asked for Near Me to be the signature local tool and for LIVABLE to be easier to find on Google and to share, without a redesign. Audit: `near-me-seo/audit.md` in the project files.
- Fixed: "Use my location" could never work on the live site, because `_headers` sent `Permissions-Policy: geolocation=()`. It is now `geolocation=(self)` (the site's own pages only). Earlier local tests missed this because a local server does not send `_headers`.
- Fixed: `/robots.txt`, `/sitemap.xml` and every mistyped address returned the home page with status 200. Added `robots.txt`, `sitemap.xml` and a `404.html` (noindex).
- Near Me first screen: heading "Find what you need nearby", search box first, then a one-tap "Emergency: call 112" with the city's own police, fire and ambulance numbers as its helpline page prints them. City chips, Use my location, a PIN code box, the locality picker (where areas exist) and Share follow.
- Location: tapping Use my location first explains what happens (used once, in the browser, to pick the nearest city; never sent or saved; nothing sorted by distance), with "Share my location once" or "Pick a city instead". Denied and unavailable are told apart; both point to the city chips and PIN box.
- PIN code: six digits pick the city by its India Post range (Bhopal 462–463, Dehradun 248, Delhi 1100xx, Mumbai 400001–400104, Bengaluru 560000–560300, Lucknow 226). The page says plainly that offices are not mapped to PIN areas yet. Landmark and street search are not offered: entries have no map positions.
- One page per city, `/nearme/<city>`, generated by `backend/scripts/build_site_pages.py` from `nearme.html` and `nearme-data.js`: its own title, description, canonical and link preview, with the city's entries, numbers and sources in the HTML for crawlers. `backend/tests/test_site_pages.py` fails if they go stale. The home page's Near Me band now links there. Share shares that page (share sheet on phones, copy link elsewhere).
- Canonical links on Near Me, memory, about, methodology, corrections and privacy; site-name structured data (schema.org WebSite) on the home page.
- Not changed: data, labels, sources, card layout, home page, swipe view, other sections.

## 2026-12-19 — Lucknow, and "Who represents" in three levels
- Why: the founder asked for Lucknow as a sixth city with its own sourced content, and for the representatives section to show MPs, MLAs and city government apart, each with responsibilities, source and last-checked date.
- Representatives (all cities): the section now has three numbered levels, Parliament (Lok Sabha MP), State assembly (MLAs) and City government (mayor, municipal commissioner, ward councillors), each with a one-line note on what that level is responsible for. Cities without MLA or municipal records say "Not added yet" instead of guessing.
- Lucknow representatives: MP Rajnath Singh (sansad.in member 4268: profile, 18th Lok Sabha counts, Defence minister) and his MPLADS figures (eSAKSHI dashboard, read 19 Dec 2026). Mohanlalganj (SC) is named in the note, not listed, because it lies mostly outside the city (existing rule). Nine assembly seats from Election Commission result pages: five named Lucknow, four marked "partly in the city"; Lucknow East shows the June 2024 by-election winner. Mayor Sushma Kharkwal from the Lucknow Nagar Nigam home page; Municipal Commissioner Gaurav Kumar from lucknow.nic.in; councillors via the corporation's 2023–2027 list (PDF). No ward lookup: no official ward map is available to search.
- Lucknow elsewhere: city selector on the home page and swipe view, its own drawn sky (river, kites), news from the Lucknow desks of four papers already collected (Hindustan Times, Patrika, Jagran, Amar Ujala; robots.txt checked by `scripts/lucknow_probe.py` on GitHub Actions), OpenAQ stations whose name says Lucknow, seven Near Me entries from lucknow.nic.in and lmc.up.nic.in, murder (97) and rape (161) for 2024 from NCRB Table 1B.4, and the Swachh Survekshan 2024-25 mention. A hero line says coverage is new and what is missing. Migration `0021_lucknow.sql` adds the place; live news and air for Lucknow start after merge, when migrations run and collection tags the next stories.
- Not added for Lucknow yet: city memory timeline, kidnapping and theft rows, water and tree figures, water utility in Near Me.
- A small personal aside, "HI SID, FROM FUTURE", shows only on Lucknow, above the footer, marked as a personal note and not city information, partnership or endorsement. No link or logo.
- Checked in headless Chromium at 1366x900, 820x1180 and 390x844: switching to Lucknow and back to Bhopal, all representative links listed, no horizontal overflow (fixed one on phones), no console errors other than the analytics beacon the test machine cannot reach.

## 2026-12-19 — Clearer home page, a more useful Near Me, Near Me on the home page
- Why: the founder asked for refinement, not a redesign: less repetition on the home page, Swipe through today and Near Me easy to find, and a Near Me that answers "where am I searching, what is here, can I trust it, what next".
- Feed: 3 stories by default, "Show N more" reveals up to 10, "Show less" collapses. Search and the archive are unchanged. Every story now shows its label ("Not yet labelled" when none), as the site README already promised.
- Pulse: Latest changes shows the 3 newest (with labels) instead of 6, so it no longer repeats the feed. The third Swipe button (inside Pulse) is gone; the hero and the Swipe band keep theirs. Follow-topic chips sit behind a toggle. The two panels are the same height.
- Calmer: section headings are smaller; pills that only repeated their heading (Representatives, Numbers, About) are removed; the orange "In the papers" panel uses the dark panel and a smaller count. The Public money card names the 2025-26 financial year.
- Near Me page: a search box (name, area, address, website, source, numbers, category); a "Showing <city>, <area> · N entries" line; Use my location beside the city chips, with a note that offices have no map positions so nothing is sorted by distance; chips only for categories that have entries, and one "Not found yet" note for the rest; cards lead with numbers and Call/Directions/Official website, with missing address and hours folded into one line; two columns on wide screens. Data, labels and location privacy unchanged.
- Home page: a Near Me band after Swipe through today, one official number per category for the chosen city with its label, source and checked date, and a link to the full page. Added to the header nav and menu.
- Tested in headless Chromium at 1440, 820 and 390 px: no sideways overflow, no console errors (besides the analytics script blocked in the test sandbox), Show more/less, city switching, Near Me search, categories, area filter, location granted and denied, and keyboard tab order.
- Not changed: hero, Swipe band, representatives, numbers, conditions data, Being built, memory, swipe view.

## 2026-12-19 — Hero backgrounds back to the drawn, animated skies
- Why: the founder found the photographs from PR 38 worse than the drawn skies and asked for the earlier backgrounds back.
- All five cities' hero backgrounds are the computer-drawn skies with their moving layer again (birds, boats, kites, lights), exactly as before PR 38. The photographs and their files (`frontend/img/city/`) are removed; the swipe view's intro card uses the drawn sky again.
- Kept from PR 38: Swipe through today under the hero and as the hero button, Dehradun's winter snow (now over the drawn sky, December to February only), and the small motion changes.
- Checked in headless Chromium at 1440x900 and 390x844: every city shows its drawn sky and moving layer, no overflow, no console errors.

## 2026-12-19 — Swipe through today up front, real photographs of each city, Dehradun winter snow
- Why: the founder asked for Swipe through today to be a signature feature people find at once, for city pictures that look like the real cities (Dehradun's drawn sky looked like Rajasthan), a subtle winter touch for Dehradun, and refined micro-interactions.
- Home page: a new band right under the hero, "Today in <city>, one card at a time", with a preview deck built from the same data as Pulse (the latest official air reading and the newest local stories; a card with no data is left out, nothing is written for it). The top card slides away every few seconds while the deck is on screen, pauses on hover or focus, and stops with reduced motion. The deck and "Start swiping" open the swipe view for the chosen city. The hero's main button is now "Swipe through today", with "See what changed" beside it, and the three-dot menu lists it first.
- Hero pictures: the computer-drawn skies are replaced on the home page by photographs from Wikimedia Commons, all CC BY-SA, self-hosted as WebP (wide 1600 and 900 px, plus a 3:4 crop for phones): Taj-ul-Masajid on the lake (Bhopal), evening over Dehradun and its hills (Dehradun, cropped to remove a phone camera stamp), India Gate at dusk (Delhi), Marine Drive at blue hour (Mumbai), Vidhana Soudha at night (Bengaluru). The footer note under the page names the photo, photographer, date taken, licence and Commons page for the city on screen. The swipe view's intro card uses the same photo with a credit line.
- Over a photograph the drawn birds, boats, cars and window lights are off (they would sit in the wrong places). Dehradun gets a light snowfall only in December, January and February; it is decoration and the footer says so. Nothing moves with reduced motion.
- Motion: photos fade and settle in once decoded, panels in "What comes next" lift slightly on hover, the swipe band's label dot pulses and its "Swipe" cue nudges upward. No bounce or new parallax.
- Not changed: the numbers page (PR 36), data, sources and labels.
- Checked in headless Chromium at 1440x900, 820x1180 and 390x844: all five cities switch with the right photo and credit, no horizontal overflow, no console errors or failed requests (other than Cloudflare's beacon, which the test machine cannot reach), and nothing painted on the effects layer with reduced motion.
- Known limit: on phones Delhi's India Gate sits behind the hero text; the photo's subject is low in the frame.

## 2026-12-19 — Water in each city (stored, lost, misused)
- New "Water in <city>" row under the city numbers: two tiles, "Water in the lakes and dams" and "Water lost or misused", with the same tap-for-sources detail, label on every figure, animated bar charts where dated figures exist, and a live count of matching news stories.
- Delhi: CAG audit of Delhi Jal Board (laid 23 March 2026, covers 2017-22): 51–53% non-revenue water, transmission loss 16% → 21%, 212.59 MGD untreated sewage from unauthorised colonies, raw water 24% short of need. Officially reported (read from CAG's own press release).
- Mumbai: seven-lake stock 70% on 10 Dec 2026, 74.48% on 29 Nov, 84.35% on 3 Nov; same-date history 2018 and 2023–2026; ~34% of supply lost to theft and leaks; 400 MLD evaporation; the 30 Nov state order against drinking water for construction and car washing. All as printed by Free Press Journal, so Unconfirmed.
- Bengaluru: KRS 90.40 ft of 124.80 ft on 4 Dec 2026, four Cauvery dams 35.0 tmc ft on 7 Dec, unaccounted-for water 32.84% (48.45% in 2015-16). Deccan Herald, Unconfirmed.
- Bhopal: no recent Upper Lake reading was published that we found; the tile says so and shows the last one (full, 1,666.8 ft, 4 Sep 2026). 7,000+ pipeline leaks in a state survey; NGT order of 30 Nov 2026 on 8 MLD untreated sewage into the Lower Lake. Free Press Journal, Unconfirmed.
- Dehradun: no public figure found; tiles say so.
- Not possible yet at ₹0: automatic daily levels. The Central Water Commission (reservoir bulletins, river gauges), Central Ground Water Board, Karnataka's KSNDMC and Delhi's planning department refuse connections from outside India, which includes GitHub's free servers. Groundwater and official lake readings stay pending until LIVABLE has a free way to reach them.

## 2026-12-19 — Near Me: official public-service contacts
- Why: the founder asked for a Near Me section where people find essential local services and verified contacts without searching many websites, government services first and always free.
- New page `nearme.html`, linked from the three-dot menu and every footer: emergency helplines, government hospitals, police, municipal corporation, water and sewage, electricity, garbage and sanitation, for all five cities. 58 entries copied from district portals, utility, hospital and 112.gov.in pages on 19 Dec 2026, each with its source and date, labelled Officially reported (not yet call-checked).
- Categories with nothing official say "No verified contact found". No number is guessed; the AIIMS Bhopal number on the district portal is a digit short, so the hospital's own numbers are shown and the gap noted.
- "Use my location" picks the nearest city in the browser only; nothing is sent or stored (privacy page updated). Manual choice is the default.
- No paid or private listings. The design for them, and for cookie-free revenue analytics, is in `docs/near-me.md`.
- `backend/tests/test_nearme_data.py` enforces the data rules. Checked in headless Chromium at 1280 px and 390 px: no page errors, no overflow beyond the scrollable chip row.

## 2026-12-19 — Numbers page: big figures fit their tiles, shorter source lists
- Why: the founder saw Mumbai's 10,854 thefts and Delhi's 1,80,973 run out of their tiles, and asked for long sources to be shortened.
- Before: every big figure used the same size (up to 64px), so six- and eight-character figures overflowed the tile at desktop width (and Delhi's also at laptop and phone widths).
- Now: each tile is a size container and long figures get a smaller cap based on their length, so they always fit. Short figures look the same as before.
- The Sources list under a figure shows the first two; the rest sit behind "Show N more sources" (native details, no script). Every link and note is still on the page.
- Checked in headless Chromium at 1440, 1280 and 390 px for Mumbai and Delhi: no tile figure wider than its tile; opening the toggle shows all source links.

## 2026-12-18 — A source under every MP fund figure
- Why: the founder asked for the source right under each figure (₹12.72 crore and the rest), so every number on the MP fund tab can be traced.
- The allocated limit and each row (recommended, sanctioned, completed, paid) now carry "Source: MPLADS dashboard (MoSPI), read 18 Dec 2026", linking to the official dashboard. The dashboard has no address for one MP, so hovering the link says which filter to choose (18th Lok Sabha, state, seat, MP).
- Checked in headless Chromium at phone (iPhone 13) and desktop: links show under each figure, no page errors.

## 2026-12-18 — Cookie-free visit counts
- Why: the founder asked for traffic numbers, with no cookies, no consent banner and no other tracking, and agreed to update the privacy page to say so.
- Before: Cloudflare Web Analytics was not set up (no analytics site on the account), and the privacy page promised "no analytics".
- Now: a Web Analytics site for livable.pages.dev (automatic injection off) and Cloudflare's beacon script at the end of all seven pages. Each page's Content-Security-Policy allows `static.cloudflareinsights.com` (script) and `cloudflareinsights.com` (where counts are sent); nothing else was opened.
- Privacy page and home footer now say visits are counted by Cloudflare Web Analytics without cookies; the privacy page lists what it records and links Cloudflare's own description.
- Checked in headless Chromium at phone and desktop sizes: no policy violations or page errors (the beacon itself could not load from the test machine's network). Visits appear in the Cloudflare dashboard under Analytics & Logs > Web Analytics > livable.pages.dev.

## 2026-12-18 — Live site fixes, and the swipe view for all five cities
- Why: the founder asked for every bug on the live site to be fixed. Walked livable.pages.dev and a local copy at phone (iPhone 13) and desktop (1440 px) widths.
- Pulse: "Add to home screen" showed as an empty outlined pill on iPhones (ivory text on the ivory panel). Outline buttons on light panels now use dark text.
- Pulse on desktop: the Today panel was stretched to the height of the Latest changes panel, leaving a large empty ivory block under "Swipe through today". Panels now keep their own height.
- MP card: the official email broke in the middle of a word ("alokshar ma.mp@…"); it now breaks after the @ only. On phones the four tabs fit without cutting off "Sources".
- Checked in headless Chromium at both widths: no page errors, no sideways scroll. Not checked on a real phone or in Safari.
- Swipe through today now covers Delhi, Mumbai and Bengaluru as well as Bhopal and Dehradun (the founder chose this; the swipe view had looked "gone" because its button was hidden for those three cities). The new cities get only cards built from data LIVABLE already collects: official air readings, where a station reports, and local news. No researched follow-ups were written for them, and their intro no longer promises "follow-ups on money and promises". Bengaluru has no air card because no station reading is in the database.
- Swipe view header: the five city tabs scroll sideways on phones with the chosen city kept in view; the logo and Install button no longer get squeezed. Fixed "1 minutes" in the intro count.
- Known data issue, not fixed here: Mumbai's only air station is named "Mumbai" and its source shows OpenAQ's provider name "Unknown Governmental Organization".

## 2026-12-18 — Security audit and first hardening
- Why: the founder asked for a full security audit and hardening of the site and repository. Full findings, evidence and what was not checked: `docs/security.md`.
- No critical or high findings. Tables and views refuse the public key; no secret is in the code or git history.
- Fixed: security headers for every page (`frontend/_headers`: no framing, HSTS, Permissions-Policy, COOP); the page CSP now allows only LIVABLE's own Supabase host, not every Supabase project; search highlighting no longer breaks `&amp;`-style entities; six workflows now get a read-only GitHub token.
- Migration `0020_tighten_public_role.sql`: takes write rights on PostGIS's `spatial_ref_sys` away from the public roles (it was writable through the public key), and makes internal SQL helpers private, keeping only the website's eight read functions public. New functions now start private. Test: `test_tighten_public_role`.
- Needs the founder (dashboard settings, not code): turn off Supabase email sign-up, protect `main`, turn on secret scanning and Dependabot alerts, decide on a dependency lock file and rate limiting.

## 2026-12-18 — MP fund: works recommended, sanctioned, completed and money paid
- Why: the founder asked why the MP fund tab did not show works recommended, works sanctioned and money paid.
- The earlier note was wrong about what is possible: the MPLADS eSAKSHI dashboard has a filter (Lok Sabha term, state, seat, MP) that returns official per-MP totals computed by the portal, so nothing has to be added up from the partial works list.
- Each of the 17 MP cards (Bhopal 1, Delhi 7, Mumbai 6, Bengaluru 3) now shows count and amount for works recommended, sanctioned and marked completed, and the money paid so far, copied from that filter on 18 Dec 2026, labelled Officially reported. The allocated limit returned by the filter matched the figure already stored for all 17 MPs.
- If an MP has no figures, the tab says "No public update found".
- Limits: totals cover only works recommended on or after 1 April 2023 (MoSPI's note); they are a snapshot, the portal updates in real time; "completed" counts only works an agency has marked complete, so several Mumbai MPs show 0 completed with crores already paid. No figure is the date a work happened; asOf is the date LIVABLE read the portal.
- `backend/tests/test_reps_data.py` checks every MP has the figures with a date and that recommended ≥ sanctioned ≥ completed.

## 2026-12-18 — Calmer three-dot menu that moves like the rest of the site
- Why: the founder found the three-dot menu cluttered and without the site's animation.
- Shorter list: section names now match the header (Pulse, Representatives, Conditions, Numbers, Feed, Coming next, How it works). The "On this page" and "More" headings are gone; a thin line separates the four other pages, shown smaller and quieter. The section you are reading is marked in rust.
- Motion, using the site's own easing: the dots turn into a cross like the search button, the panel grows out of the button with a slight spring, and the links rise in one after another. It closes with a short fade. With reduced motion turned on, it simply appears.
- Checked in headless Chromium at phone (390 px) and desktop (1440 px): opens, focus goes to the first link, a link closes it and jumps, Escape and outside clicks close it, no page errors.

## 2026-12-18 — Who represents your city, and a three-dot menu
- Why: the founder asked for a section on each city's elected representatives (their work in Parliament and the development money they get), reachable from the top of the page, and an easier menu on phones, where the section links were hidden.
- New section "Who represents <city>" (`#reps`), second on the home page and linked from the header. One card per Lok Sabha MP whose seat is named after the city (Bhopal 1, Delhi 7, Mumbai 6, Bengaluru 3), with tabs: Overview (seat, party, terms, official email, minister role, current positions), In Parliament (questions named on, debates, special mentions, bills, assurances, committees, latest three questions with the official PDF), MP fund (allocated limit under MPLADS for this term) and Sources. Data in `frontend/representatives-data.js`, rules at the top; rendering in `frontend/representatives.js`.
- Collected by hand on 17 Dec 2026 from sansad.in and the MPLADS eSAKSHI dashboard, labelled Officially reported. Works recommended, sanctioned and paid are shown as "Not added up yet": the public dashboard lists only the latest 13,000 to 14,000 works nationally, so per-MP totals would undercount. Ministers' zero question counts carry a note. Personal phone numbers and addresses from sansad.in are not stored.
- Not listed, with the reason on the page: Dehradun (no seat named after it; boundary order not checked yet) and Bangalore Rural (mostly outside the city). MLAs: Bhopal's MLA fund is "No public update found" (state planning site and Bhopal district site checked); other states' MLAs are marked "Not added yet". Rajya Sabha members are not shown, because they represent a whole state, not a city.
- Three-dot menu in the header on every screen size: every section of the page plus City memory, Swipe through today, Methodology and Corrections. Closes on a pick, a click outside or Escape.
- Checked in headless Chromium at phone (iPhone 13) and desktop sizes: menu opens and jumps to the section, tabs and MP picker work, city switch re-renders, no page errors. `backend/tests/test_reps_data.py` checks sources are official, no phone numbers, every MP has counts and a fund figure. Figures are a snapshot and need updating by hand.

## 2026-12-17 — Ready to share: link previews and city links
- Why: the founder plans to grow LIVABLE through Instagram reels and shared links. A link to livable.pages.dev pasted into WhatsApp, Instagram or X showed no picture or summary, a link could not open a chosen city, and sharing a story sent people to the publisher with no way back to LIVABLE.
- Link previews: every page now has Open Graph and X card tags (title, description, address) and one share picture, `frontend/share.jpg` (1200×630, 88 KB): Bhopal's drawn dusk sky from `sky.js` with "Know your city. Beyond what you're told." Addresses are absolute (`https://livable.pages.dev/`) because preview crawlers need them; change them if a custom domain is added.
- City links: `livable.pages.dev/?city=dehradun` (or delhi, mumbai, bengaluru) opens on that city, for reel captions and bio links. Without it, or with an unknown city, the page opens on Bhopal as before. Changing city updates the address, so a copied link keeps the city.
- Sharing a story now adds a line linking back to LIVABLE for that city, next to the publisher's link.
- Checked in headless Chromium: ?city=dehradun opens Dehradun, switching to Mumbai sets ?city=mumbai, no address or an unknown city opens Bhopal, no page errors. Previews not yet checked in WhatsApp or Meta's sharing debugger (needs the change deployed).

## 2026-12-17 — City memory: Upper Lake timeline, and what LIVABLE took from the 2024 prototype
- Why: the founder compared LIVABLE with their first prototype (livable-v8.html, 2024) and asked to improve on it. The prototype's best ideas were a dated Upper Lake timeline and ready-to-file RTI questions; its main problem was that most of its facts and numbers had no checkable source.
- New page `frontend/memory.html` (City memory), linked from the home page footer: 14 dated entries on the Upper Lake (Bhoj Wetland) from 2002 to September 2026, each with when it happened and, separately, when it was reported, a verification label and its sources (URL, publication date, date checked). Data in `frontend/memory-data.js`, rules at the top of that file. No network requests.
- "Still unresolved": four open questions (final boundary, the two different counts of buildings in the 50-metre zone, the sewage outfall map, the ₹121 crore appeal), labelled No public update found or Unconfirmed.
- "Questions you can ask": six RTI request drafts, each addressed to a named office's Public Information Officer and linked to the entries behind it, plus how to file (RTI Act Sections 6 and 7, with source).
- Corrected from the prototype: the ₹121 crore NGT penalty (September 2023) was for three old-city ponds (Nawab Siddique Hasan Khan, Motia and Munshi Hussain Khan Talab), not the Upper Lake. The prototype dated it 2022 and tied it to the lake. The prototype also sent readers to rtionline.gov.in for state and city offices; the page now says to apply to each office's Public Information Officer.
- Not carried over from the prototype: unsourced figures (AQI ~165, crime 74 per lakh, water quality 31/100, "847 encroachments", "34% compliance", the Bharuch figures and others), the "Researched & Verified" badge, the "make people uncomfortable" script generator, the crime items that described a child and a sexual-violence case, the shared WAQI demo token and third-party CORS proxies.
- All 14 entries were read from their source pages on 2026-12-17. 13 rest on one newspaper (Free Press Journal) and are labelled Unconfirmed; the Ramsar listing is Officially reported.
- New test `backend/tests/test_memory_data.py` (no database): labels, dates, sources and cross-references follow the rules.

## 2026-12-16 — Pulse: castle door removed
- Why: the founder did not like how the castle door into "Swipe through today" looked and asked for it to be removed.
- The door, its flashback transition (`portal.js`) and the fade-in on `reel.html#flashback` are gone. Pulse has the small "Swipe through today" button again, exactly as before the door was added.

## 2026-12-16 — Hero: more life in each city's sky
- Why: the founder asked for more background activity so each city feels alive.
- Every city now has windows that light up and go dark on its skyline (placed only on the dark buildings and hills of the painted sky), headlights and tail lights moving along the waterfront or road, slow drifting clouds, and now and then a plane's blinking lights. Bhopal and Mumbai get boats with lights on the water; Dehradun more valley mist and lights on the hills; Delhi more kites and birds; Bengaluru birds with its blossom. Windows near the pointer stay lit.
- Still decoration, not data: none of this movement reflects real traffic, weather or activity.
- Smoothness: phones draw the moving layer at 1x pixel density, the parallax no longer reads layout every frame, and a soft-edge bug in the mist that showed hard bands is fixed. On an emulated Pixel 7 at 4x slower CPU, switching city costs the same main-thread time as before this change (8 long tasks over five switches, 470 to 580 ms across runs, against about 475 ms before); idle stays at 60 frames a second. Not checked on a real phone or in Safari.

## 2026-12-16 — Hero: full screen, a moving sky for each city
- Why: the founder asked for the city hero to fill the screen after its opening animation, to have a themed, interactive, live-feeling background per city with the name bottom left and a short description on the right, to always open on Bhopal, and to reload together with the page when the city changes.
- Full screen: the hero now fills the screen below the header, edge to edge. On load it opens from a rounded card into full screen once the city's sky is painted (at most ~0.9 s wait; it goes on without the sky on a very slow phone). The page scrolls normally the whole time; the sky scrolls a little slower than the page and the text fades as you scroll past.
- Moving sky (`hero.js`): a light layer over the existing painted sky. Bhopal: glints on the lake and birds. Dehradun: mist drifting along the hills and birds. Delhi: kites. Mumbai: glints on the sea and gulls. Bengaluru: falling blossom. Birds, kites and blossom move away from the mouse or a finger; a tap on the water makes a ripple; on desktop the sky follows the mouse slightly. It is decoration only: the About section now says the picture is drawn and animated by a computer and is not a photograph or a live view. At most 30 frames a second, only while the hero is on screen and the tab is open; off with "reduce motion".
- Description: the right side keeps the tagline and adds the city's first "Good to know" figure from `city-numbers.js`, with its source link, date and label. No new facts were written. On phones the longer sentence is hidden so the name stays at the bottom.
- Cities: every visit opens on Bhopal (the last city is no longer restored; the swipe view still remembers it). Picking a city in the header scrolls back to the top, the hero closes, swaps city, sky and text out of sight, and opens again while the sections below load the same city. Swiping the numbers section changes the hero without scrolling.
- Checked in headless Chromium at 1440 px and on emulated iPhone 13 and Pixel 7 (CPU 4x slower): no errors, the moving layer adds no long tasks while idle (60 frames a second throttled). A city switch costs about the same main-thread time as before (long tasks split into more, shorter pieces: 9 averaging ~58 ms vs 5 averaging ~73 ms). Not checked on a real phone or in Safari.

## 2026-12-16 — Navbar: page order, search in the header, more motion
- Why: the founder asked for the navbar to follow the page, for search to open in the header instead of jumping to the feed, for "Feed" alone instead of "Feed" plus "Memory", and for many more microinteractions in the navbar.
- Order: Pulse, Conditions, Numbers, Feed, Coming, the same order as the sections on the page. The separate "Memory" link is gone (it pointed at the same section as Feed).
- Search: the round search button now opens into a search field inside the header (the section links and city tabs fade out behind it). Enter runs the search and scrolls to the results in the feed; an empty Enter gives a small shake. The button turns into a close cross; Escape, a click outside or the cross closes it. "/" or Ctrl/Cmd+K opens it from anywhere on desktop. The feed's own search box is unchanged.
- Microinteractions: an ivory pill slides between section links as you scroll, a faint pill follows the mouse over the links, links lift on click and press in on tap (with a short vibration on phones that support it), the section you jump to briefly lights its label, the asterisk in the logo turns on hover, city tabs brighten on hover, the search icon tilts on hover, and a rust hairline along the bottom of the header shows how far down the page you are. All of it is switched off with "reduce motion".
- Checked in headless Chromium at 1440, 1000 and 390 px wide: order, open, type, Enter, "/", Escape, no sideways scroll. Not checked on a real phone or in Safari.

## 2026-12-16 — Faster pages, a better swipe view, search that looks wider
- Why: the founder reported hangs, slow loading, elements out of scale, and searches that showed an empty page for real topics.
- Hangs: the city sky picture was painted on the page's main thread, about 1 s of frozen screen on load on an emulated mid-range phone (Pixel 7, CPU 4x slower). It is now painted in a background worker (`sky-worker.js`, falls back to the old way on browsers without OffscreenCanvas) and fades in when ready. Date formatters are made once instead of for every story. Measured on load: 7 long tasks totalling ~1.1 s before, 2 totalling ~0.13 s after; none on city switch or scroll.
- Blank sections: a section only appeared once 18% of it was on screen, so a long feed (after "Show more") could stay invisible. Any part in view now counts.
- Swipe view: researched cards show at once and live air and news cards slot in when they arrive, without moving the card being read; a loading card shows meanwhile. Off-screen cards are not rendered until near (`content-visibility`). The two air series load in parallel. Long cards scroll inside without a native scrollbar and fade at the foot instead. Type scales down on short phones and up on desktop. Includes PR 15 (smoother city swipe).
- Scaling: on phones the search button is back in the header, the city tabs fade at the edge to show they scroll, the follow chips scroll inside their panel instead of running off screen, the search placeholder fits, the methodology table scrolls instead of widening the page at 320 px.
- Microinteractions and polish: buttons press in, arrows nudge, headline underlines draw in, follow chips pop, stories ease in, details open smoothly, the header gets a hairline and blur after scrolling, the city name and panels cross-fade on a city change, shimmer placeholders replace "Loading…". All motion respects "reduce motion".
- Search: when no story has every word, the site now shows related stories instead of an empty page, each saying why it is shown: it has one of the words (singular or plural), it is about the subject the words point to (e.g. "potholes" → Roads and transport, "dengue" → Health), or its headline is spelled alike ("polution" → "Did you mean pollution?"). If nothing related is tagged to the city, it looks in all cities and says so. A string that matches nothing in any way (e.g. "oihibibn") still gets the honest "No record found", now with subjects to browse.
- New public function `search_similar` (migration 0019, pg_trgm word similarity, sensitive items excluded like `search_documents`). The migration cannot stop collection: if pg_trgm cannot load, the function is not created and the site works without spelling matches. 1 new test.
- Not yet: no automated browser tests in the repo; not checked on a real low-end phone.
- Folder: the website moved from `web/` to `frontend/`. Paths in docs, the stat-release workflow and script were updated. Cloudflare Pages must publish `frontend/`: `wrangler.toml` says so, and the dashboard's Build output directory should be changed from `web` to `frontend` if it is set there.

## 2026-12-16 — Smoother city swipe, no mixed-up cities
- Why: swiping between cities on the home page froze the screen for 150 to 216 ms on an emulated mid-range phone (Pixel 7, CPU slowed 4x), and a fast swipe could show one city's air reading and news under another city's name.
- The hero sky is drawn once per city into memory, the other cities' while the phone is idle, and copied onto the page on a swipe. Measured: no long freeze on any city swipe once the page has been open about a second (before: 150 to 216 ms each).
- Air and news loaders now drop an answer that arrives after the city (or, for news, the scope or language) has changed. Tested by slowing Bhopal's responses and swiping to Dehradun: before, the air box showed a Bhopal station under Dehradun; now it shows Dehradun's.
- Swipe view (reel): only the card on screen now has the glow and its breathing animation. Before, every card already seen kept a ~1200 px glow animating forever (10 after ten swipes). The blur on headlines and on the outgoing card is gone, since blurring during a scroll is slow on phones. Measured after ten swipes: painted layer area 8.9 to 4.2 megapixels, breathing animations 10 to 1.
- Not yet: an automated browser test for this (the repository has no web test setup); a check on a real low-end phone.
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
