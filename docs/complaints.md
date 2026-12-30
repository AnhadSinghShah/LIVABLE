# Reports and public cases

**Name.** "Report a problem" and "Track a problem" since 29 December 2026 (before that "Fix It"). LIVABLE tracks and the department fixes, so every card and tracking page names the responsible department (`X.waits` in `civic.js`), says when it is only the likely one, and says when nobody has sent it to them yet.

Bhopal and Dehradun. Built in steps; this page grows with them. Open to visitors since 27 December 2026; `reportOpen: false` in `frontend/config.js` closes it.

## Where a complaint goes

`frontend/<city>/channels.json` holds each department's official channels, which department takes which need, the next step (CM Helpline) and official time limits. The rules are at its top. LIVABLE sends to `official` email addresses only, and only the kinds of complaint listed in that file's `sending`.

**The pilot.** Bhopal's `sending` is `["garbage"]`, so only garbage complaints may be emailed. They belong to BMC Sanitation, a department of its own here, and it has no address yet: **nothing is emailed until one is confirmed**, and garbage points to 181 like the rest. The general BMC address is not used in its place, because its page does not say it takes complaints and a call on 26 December 2026 did not reach the right person. When the right office gives an address, put it in `departments.bmc_sanitation.email` with the page that prints it. An address given only by phone has no page to check; ask for it in writing first. Every other kind can still be reported, tracked and counted, and its page offers CM Helpline 181 with ready text. To add a kind, put its name from `needs` in the list (for example `"streetlight"`) and run `python scripts/build_site_pages.py`. Nothing changes by itself after 3 weeks. Complaints of the new kind that are approved, still open and not yet sent go in the next email, old ones too.

**Dehradun is off** through `reportCities` in `frontend/config.js`, and its pages say "Coming soon". Its channels file already has official emails, so the switch is separate. Only the pages are closed: the database would still take a Dehradun complaint sent by a script, and it would wait for approval and never be emailed.

| City | Department | Email | WhatsApp | Website | Sent by LIVABLE? |
|---|---|---|---|---|---|
| Bhopal | BMC Sanitation, garbage only | unknown | unknown | unknown | In the pilot, waiting for an address |
| Bhopal | Municipal Corporation (BMC), everything else it does | support@bmconline.gov.in, official | unknown | unknown | Not in the pilot |
| Bhopal | MPCZ, power | secitybhopal@gmail.com, official | 0755 255 1222, official | Register Complaint, official | Not in the pilot |
| Dehradun | Nagar Nigam | nagarnigam.ddn@gmail.com, official | unknown | unknown | Off |
| Dehradun | Jal Sansthan, water | seurban-ujs-uk@nic.in, likely | unknown | Online Complaint, official | No |
| Dehradun | UPCL, power | customercare@upcl.org, official | unknown | Complaint Registration, official | Off |

"Official" means an official page prints the address for that office. None of these pages promises that the address takes complaints. A call to each office is the way to find out.

### Time limits

- **Madhya Pradesh.** The CM Helpline publishes a limit for each kind of complaint. LIVABLE stores the first officer's limit: 2 days for dirty water, 7 for garbage, sewage, streetlights and stray animals, 10 for power, 15 for water supply and road repair. It counts from the day the helpline takes the complaint, not from LIVABLE's email.
- **Uttarakhand.** The CM Helpline pages read on 26 December 2026 print no limit. UPCL's procedure gives up to 24 hours for city power faults.
- Everything else uses "check after 3 days", which is LIVABLE's suggestion and always says so.

### Still unknown

- The office and email for garbage complaints at BMC Sanitation.
- WhatsApp: BMC, Nagar Nigam Dehradun, Jal Sansthan, UPCL.
- Online complaint page: BMC, Nagar Nigam Dehradun.
- Jal Sansthan: an email that takes complaints for the whole city.
- Who clears a blocked sewer in Dehradun. Jal Sansthan is "likely": its documents list sewer connections, but no page read names it for blockages.
- Who takes roads, parks, toilets and encroachment in Dehradun: Nagar Nigam is "likely".
- Email addresses of councillors. BMC and Nagar Nigam Dehradun print phone numbers only.

### The nightly check

`check-channels.yml` runs `backend/scripts/check_channels.py`: it opens each source page and looks for the address. Changes go to the owner's private Telegram, once. Pages marked `by_hand` need a person: BMC's site is drawn by a script, two are not readable by a program, and the pages of MPCZ and Uttarakhand's CM Helpline did not open for GitHub's computers but do open in India (seen 27 December 2026). Those are due for a re-read after 90 days.

## What is stored, and what is not

Migration 0032. Tables sit in the private schema `civic`, which the hosted REST layer does not serve, with row-level security on as a second lock.

| Kept | Where | Until |
|---|---|---|
| City, kind of problem, area, PIN, ward, dates, status | `civic.complaints` | Kept. Only city, kind, PIN, ward, zone, dates, status, me-too count and an approved place name are public (`public_complaints`) |
| The line typed, a name if typed, an official number if added | `civic.complaints` | Removed with the photos |
| One to four photos | private bucket `complaints` | 90 days after it is fixed or marked closed, or 150 days with no news |
| A smaller copy of the before and after photo, only if the reporter said yes and the owner looked at it | public bucket `cases`, under a new random name | Until the reporter takes it back, the complaint is removed, or the private photos go. The hourly job deletes copies |
| The share picture of a case: words only | public bucket `cases` | Drawn again when the case changes |
| "I sent this message", per step of the ladder and phone, scrambled | `civic.steps` | Kept as the count |
| "Not fixed after all" taps, scrambled | `civic.openvotes` | Until the case opens again |
| Every change of status, with the side that made it (owner, resident, job), never text, names or numbers | `civic.audit` | Kept |
| A correction a reader sends, with an address only if they give one | `civic.corrections` | The address goes when the owner marks it done, the rest 90 days later |
| Daily totals: how many opened, started and sent the form, and from which kind of site | `civic.tally` | Kept. Totals only, no visitor |
| A scramble of the secret on the reporter's phone | `civic.complaints.owner` | Kept; it proves who may mark it fixed |
| A scramble of a random mark the phone made up | `civic.phones`, not linked to any complaint | 3 days |
| The same mark mixed with the code, for a "me too" | `civic.metoo` | Kept as the count |
| The same for a "Fixed" tap | `civic.fixvotes` | Until somebody says it is still open |
| The time of each action on a complaint, nothing else | `civic.acts` | 1 hour |
| A scramble of the connection, new salt every day | `around_seen` | 1 day |
| The name of a photo the server has drawn again | `civic.photo_checks` | Until the photo is deleted |
| A browser's message address, only if someone asks to be told | `civic.pushes` | Until the complaint closes |

Never stored by LIVABLE: internet address, phone number, email, account, device or browser details. The hosts keep their own logs, see below.

Limits, enforced in the database: one complaint per phone in 3 days, 50 a day per connection, one "me too" per phone per complaint, the same photo refused for 90 days, and 3 me-too or "fixed" votes a day from one connection on one complaint. Ten actions on a complaint within an hour put it in the owner's queue; it stays public and counted.

Before a complaint is saved, Cloudflare Turnstile must say the sender is not a bot, see [security.md](security.md). Weekly backups are described there too; they keep typed text for up to about five weeks after it is deleted here.

**Known limits.** Clearing the browser makes a phone new again. The picture check trusts the value the page sends, so a script could lie about it. Both only get someone past a courtesy limit; the 50 a day cap and the owner's review still stand. Two browsers on one phone count as two devices, so one person can still confirm a fix; the desk can undo it.

A line that may name a person or has an abusive word is marked for the owner. It is counted publicly, without its text, like any other.

### Server logs of the hosts

Checked on 26 December 2026. Nothing could be shortened, so nothing was changed.

| Host | What its logs hold | Kept | Setting to shorten |
|---|---|---|---|
| Cloudflare (Free plan, checked in the account) | Sampled requests with internet address and page | Up to 31 days | None. Checked: no log export is set up |
| Supabase (plan not checked) | API, login, storage and database logs; API logs hold the internet address | 1 day on Free, 7 on Pro, 28 on Team, up to 90 on Enterprise | None. The shortest is the Free plan |

One thing to check by hand in Supabase, Database Settings: "Log connections" should be off. Sources: [Supabase logs](https://supabase.com/docs/guides/observability/logs), [Supabase pricing](https://supabase.com/pricing), [Cloudflare security analytics](https://developers.cloudflare.com/waf/analytics/security-analytics/).

## The form

`frontend/report.html`, `report.js` (the form), `photo.js` (photo checks), `civic.js` (shared by all complaint pages), `channels.js` (built from the two `channels.json`).

- **Three screens:** what is wrong, one photo (a second one of the place is optional), check and send. Under a minute on a phone. When an open case of the same kind and PIN exists, the form shows it with "I face this too", before the person sends a second one. A link with `?need=` starts at the photos. The six tiles cover every kind in the database: kinds that share a tile (No water / Dirty water) are a choice on the last screen, and "Other" is read from the typed line. The line is optional except for "Other"; left empty, the kind's name is stored.
- **Camera:** the form opens it from a tap. Some browsers refuse a second opening without a tap, and none allows it when the page has just loaded, so a large "Open camera" area is always there.
- **My location:** compared on the phone with the ward map and the nearest place in the site's own files. The position is never sent or stored. A ward can have several PIN codes, so the person picks one.
- **Receipt:** one receipt after sending, on the tracking page and, smaller, on the board of open complaints. It says "Registered with LIVABLE, not the government". Its bars are decoration, not a scannable code.
- **No reply:** past the day to check, the tracking page says who must do the repair and that LIVABLE is sorry. "LIVABLE sent this" and "No reply" appear only when an email or an official number is on record; otherwise it says why nothing was sent.
- **Blur:** the sharpest ninth of the photo, judged as if its brightest part were white, so a dark street is not called blurry. The limit was set on five crops of one Bhopal photograph (sharp 555 and up, blurred 45 and down, limit 60). It has not been tried on real complaints: look at it again after the first 50.
- **What is in the photo:** `functions/photo-check.js`, a Cloudflare Pages Function on the same account, shows a copy of at most 500 px to Cloudflare's AI (Gemma 4) with the kind of problem. "No" (a selfie, food, a screenshot) refuses the photo; "unsure" passes with a hint; no answer within 12 seconds, or the day's free amount used up, passes too, because the owner still looks at every complaint. It can be wrong both ways, and a script can skip it. Cloudflare says it neither keeps nor trains on these photos. The after-photo is checked only for being a place.
- **Same photo:** a 64-mark dHash; 5 or fewer differences is the same picture.
- **Camera notes:** the photo is redrawn on a canvas and saved again, at most 1600 px. Any note part left in the file is then cut, because some browsers add their own. The server draws it again every hour, in case a script skipped the page.
- **Switch:** `reportOpen` in `config.js`. It is true since 27 December 2026. `/report?try` opens the form on one device while it is false.

## Tracking

`functions/track/` draws `/track` and `/track/<code>` on the server with the same scripts the browser uses (`civic.js`, `case.js`, `track.js`), so a case can be read, shared and indexed without JavaScript. If the database does not answer, the static page is sent.

- **Status words:** Reported, Complaint registered (an official number is on record), Escalated (somebody says they sent the day 7 message or later), Work claimed done (the department's word), Verified fixed, Reopened.
- **Ladder** (in `case.js` and `civic.js`): day 0 the office, 3 a reminder to it, 7 councillor and zone officer, 15 head of department or MLA, 21 CM Helpline 181, 30 MP or an RTI. The days are LIVABLE's suggestion and the page says so; 181 may be used on any day, and the page says that too. Each step has a Hindi and an English message. The person sends it. "I sent it" is recorded as what a resident says.
- **Whose word it is:** every line of the timeline starts with Resident, Department or LIVABLE.
- **Joining** needs no account: one tap per phone per case.
- **Verify fixed** needs an after-photo the owner looks at, or two phones. **Not fixed after all** on a fixed case needs a photo or two phones and reopens it.

- **Clocks:** the helpline's limits run from the day the helpline took the complaint, a department's from the day the department did. An email from LIVABLE starts neither, so without an official number the page suggests checking after 3 days, and an RTI after 15, both labelled LIVABLE's suggestion.
- **181 first.** Until a CM Helpline number is there, every open complaint shows "Get an official complaint number" above everything else, with the text to use and, on the reporter's phone, a place for the number.
- **Three end states.** "Fixed (resident-confirmed)" needs an after-photo the owner approves, or a "Fixed" tap from two devices. "Closed by department (not confirmed)" is the department's word alone. "No update" is 60 quiet days and is never counted as not fixed. Anyone saying "still open" clears earlier "Fixed" taps.
- **Reminder.** People who asked for browser messages get "Is it fixed?" on the check day and once more 7 days later.
- **Browser messages** carry no content; the browser shows a fixed line and opens `/track`. An iPhone needs LIVABLE on the home screen first.

## Sending

`.github/workflows/complaints.yml` runs `livable-civic daily` in the evening and `livable-civic nightly` after midnight. Code: `backend/livable/civic`.

- 6:30 pm: the complaints the owner approved, of the kinds in `sending`. One nobody approved waits for the next day.
- Both photos are attached, each at most 300 KB with the complaint's code written on it. With more than 25 complaints in one email each photo gets a smaller share of 15 MB. No link to a photo exists.
- A department gets at most one email a day, and only on a day with something new. `civic.sends` records it, and the email service refuses the same day's email twice.
- A department with no official address gets nothing; the tracking page offers the CM Helpline and ready text. So does one whose official page stopped showing its address (the nightly channel check).
- GitHub can start a job late. The evening has five start times, so the email may arrive after 6:30.
- Replies come to the reply address and a person reads them: on `/admin`, add the department's number or mark that it closed the complaint.

## The counts

`livable/civic/receipts.py` makes them every hour from the raw records into `civic.receipts` (one row per month and city, department, zone, ward or PIN). The rules are in its first lines and, in plain words, in `methodology.html#complaints`. `tests/test_civic_counts.py` checks them against records with answers worked out by hand.

- The current month is counted again every hour. The last three finished months are counted again too; a difference is written to `civic.receipt_changes` and shows on the Corrections page.
- A ward, zone, PIN or department has public figures only for a month with 20 or more new complaints; `public_receipts` itself gives none below that. The monthly email and the weekly Telegram list follow the same rule.
- Every set of counts carries a line on how it is made and one inviting corrections. Set `correctionsEmail` in `frontend/config.js` once you have such an address; until then it links to the Corrections page.
- Read in public through `public_receipts` and `public_receipt_changes`. They hold no code, typed text, name or photo.
- Shown on `/scorecard`, `/report/<city>/<yyyy-mm>` (`month.js`) and the councillors page (`wards.js`). They stay empty until `reportOpen`. The weekly scorecard is counted live from the complaints themselves (`fixit_scorecard()`, migration 0044), not from these monthly rows; a department or ward is named there only from 20 cases in a month.
- Dehradun has no ward boundaries in LIVABLE, so its places are PIN codes and it has no "most improved ward".

Letters (`livable/civic/letters.py`): the monthly email goes out in the first 10 days, once, to each department LIVABLE sends to that had 20 or more complaints. **No councillor gets one**: no official email for any councillor has been found, so there is no address to send to. The weekly list goes to the owner's own Telegram, Monday to Wednesday, once.

## The desk

`frontend/admin.html` and `admin.js`, migration 0035. The page holds no secret: `complaint_admin()` checks in the database that the signed-in id is in `civic.admins`, on every call and every photo. The login lasts an hour and stays in one tab. Photos are read with the login itself, so no link to them is made.

**Numbers** (top of the page) shows reports started and sent, where visitors came from, WhatsApp shares, official numbers, joins, messages sent, fixed, reopened, days to fix, departments, wards, the oldest open cases and the log of status changes. **Corrections** lists what readers sent.

One complaint on each screen, its photos, and **Approve**, **Hold** and **Remove**. The number at the top is how many wait: not yet approved, an after-photo to judge, a burst, or an abuse report.

- **Approve** puts a garbage complaint in the next 6:30 pm email. Other kinds are not emailed; approving takes them off the list.
- **Hold** keeps it out of the email and out of the count until you approve it. "Held" lists them.
- **Approved by mistake?** Press "Undo, put it on hold" beside "done", or find the complaint by its code (or under "No code? Show open complaints") and press "Undo approval". Both are Hold. A held complaint still shows in the public list; only Remove takes it off. An email already sent cannot be taken back.
- **Undo "fixed"** is there when you find a fixed complaint by its code.
- Until a place name is approved a complaint is public with its PIN only. The known names are Bhopal's.
- Removing is final. The page shows one of five fixed reasons and the photos and text go the same night.

## Set up by hand

Nothing below can be done by code in this repository. Do it in this order; the form stays closed until the last step.

1. **Merge** the open pull requests in order. The next collection run applies the migrations up to 0037.
2. **Photo storage.** Supabase, Storage: check that a bucket `complaints` exists and is **private**, with two policies, "complaint photos in" and "complaint photos for the owner". If either is missing, run `SELECT civic.open_bucket(); SELECT civic.open_bucket_admin();` in the SQL editor.
   **Bot check.** Cloudflare, Turnstile, "LIVABLE Fix It": copy the secret key. In the SQL editor run `SELECT vault.create_secret('<the secret>', 'turnstile_secret');`. Until this is done the form refuses every complaint, `/report?try` too.
3. **Your login.** Supabase, Authentication, Users: add one user with your email and a long password that you use nowhere else. Tick "Auto Confirm User". Turn off new sign-ups in the Authentication settings. In the SQL editor run `INSERT INTO civic.admins SELECT id FROM auth.users WHERE email = '<your email>' ON CONFLICT DO NOTHING RETURNING id;`; it must show one row. Open `/admin` and sign in. If the password is lost, delete the user and do this step again; complaints are not touched.
4. **Email.** Make an account at resend.com, add the domain `livable.today`, and put the DNS records it shows into Cloudflare. Wait until it says verified. Its free plan allowed 100 emails a day when this was written.
5. **A reply address** that you read, for example `complaints@livable.today` through Cloudflare Email Routing. Departments answer there.
6. **GitHub secrets** (repository settings, Secrets and variables, Actions):

   | Name | What |
   |---|---|
   | `RESEND_API_KEY` | a sending-only key from Resend |
   | `MAIL_FROM` | `LIVABLE <complaints@livable.today>` |
   | `MAIL_REPLY_TO` | the address from step 5 |
   | `SUPABASE_SECRET_KEY` | the secret key (`sb_secret_…`) from Supabase, API keys. Never in the site's files |
   | `VAPID_PRIVATE_KEY` | the private half from step 7 |

   `DATABASE_URL`, `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are already used by other jobs.
7. **Browser messages** (optional). Run `npx web-push generate-vapid-keys` on your computer. The private key goes in the secret above, the public key in `pushKey` in `frontend/config.js`.
8. **Try it.** Open `/report?try` on your phone and send one real complaint. It is real: if it is garbage and you approve it on `/admin`, BMC Sanitation gets it at 6:30 pm, once it has an address.
9. **Open it.** Done on 27 December 2026. That day the live database gave a ticket, the private bucket took a photo and refused one without a ticket, and no photo could be read without the login. `SUPABASE_SECRET_KEY` was set that evening, and the hourly photo job ran with it.

Still open: have the Hindi read by someone fluent, and tell the departments that these emails will come: none has agreed to anything yet.
