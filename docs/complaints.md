# What's not working: photo complaints, tracking and public accountability

Bhopal and Dehradun. Built in steps; this page grows with them. Nothing is offered to visitors until `reportOpen` in `frontend/config.js` is `true`.

## Where a complaint goes

`frontend/<city>/channels.json` holds each department's official channels, which department takes which need, the next step (CM Helpline) and official time limits. The rules are at its top. LIVABLE sends to `official` email addresses only.

| City | Department | Email | WhatsApp | Website | Sent by LIVABLE? |
|---|---|---|---|---|---|
| Bhopal | Municipal Corporation (BMC) | support@bmconline.gov.in, official | unknown | unknown | Yes |
| Bhopal | MPCZ, power | secitybhopal@gmail.com, official | 0755 255 1222, official | Register Complaint, official | Yes |
| Dehradun | Nagar Nigam | nagarnigam.ddn@gmail.com, official | unknown | unknown | Yes |
| Dehradun | Jal Sansthan, water | seurban-ujs-uk@nic.in, likely | unknown | Online Complaint, official | No |
| Dehradun | UPCL, power | customercare@upcl.org, official | unknown | Complaint Registration, official | Yes |

"Official" means an official page prints the address for that office. None of these pages promises that the address takes complaints. A call to each office is the way to find out.

### Time limits

- **Madhya Pradesh.** The CM Helpline publishes a limit for each kind of complaint. LIVABLE stores the first officer's limit: 2 days for dirty water, 7 for garbage, sewage, streetlights and stray animals, 10 for power, 15 for water supply and road repair. It counts from the day the helpline takes the complaint, not from LIVABLE's email.
- **Uttarakhand.** The CM Helpline pages read on 26 December 2026 print no limit. UPCL's procedure gives up to 24 hours for city power faults.
- Everything else uses "check after 3 days", which is LIVABLE's suggestion and always says so.

### Still unknown

- WhatsApp: BMC, Nagar Nigam Dehradun, Jal Sansthan, UPCL.
- Online complaint page: BMC, Nagar Nigam Dehradun.
- Jal Sansthan: an email that takes complaints for the whole city.
- Who clears a blocked sewer in Dehradun. Jal Sansthan is "likely": its documents list sewer connections, but no page read names it for blockages.
- Who takes roads, parks, toilets and encroachment in Dehradun: Nagar Nigam is "likely".
- Email addresses of councillors. BMC and Nagar Nigam Dehradun print phone numbers only.

### The nightly check

`check-channels.yml` runs `backend/scripts/check_channels.py`: it opens each source page and looks for the address. Changes go to the owner's private Telegram, once. BMC's site is drawn by a script and two other pages need a person, so those are due for a re-read after 90 days.

## What is stored, and what is not

Migration 0032. Tables sit in the private schema `civic`, which the hosted REST layer does not serve, with row-level security on as a second lock.

| Kept | Where | Until |
|---|---|---|
| City, kind of problem, area, PIN, ward, dates, status | `civic.complaints` | Kept. Only city, kind, PIN, ward, zone, dates, status, me-too count and an approved place name are public (`public_complaints`) |
| The line typed, a name if typed, an official number if added | `civic.complaints` | Removed with the photos |
| Two or three photos | private bucket `complaints` | 90 days after the complaint closes |
| A scramble of the secret on the reporter's phone | `civic.complaints.owner` | Kept; it proves who may mark it fixed |
| A scramble of a random mark the phone made up | `civic.phones`, not linked to any complaint | 3 days |
| The same mark mixed with the code, for a "me too" | `civic.metoo` | Kept as the count |
| A scramble of the connection, new salt every day | `around_seen` | 1 day |
| A browser's message address, only if someone asks to be told | `civic.pushes` | Until the complaint closes |

Never stored: internet address, phone number, email, account, device or browser details.

Limits, enforced in the database: one complaint per phone in 3 days, 50 a day per connection, one "me too" per phone per complaint, the same photo refused for 90 days.

**Known limits.** Clearing the browser makes a phone new again. The picture check trusts the value the page sends, so a script could lie about it. Both only get someone past a courtesy limit; the 50 a day cap and the owner's review still stand.

A line that may name a person or has an abusive word is held for the owner. It is counted publicly, without its text, like any other.

## The form

`frontend/report.html`, `report.js` (the form), `photo.js` (photo checks), `civic.js` (shared by all complaint pages), `channels.js` (built from the two `channels.json`).

- **Blur:** the sharpest ninth of the photo, judged as if its brightest part were white, so a dark street is not called blurry. The limit was set on five crops of one Bhopal photograph (sharp 555 and up, blurred 45 and down, limit 60). It has not been tried on real complaints: look at it again after the first 50.
- **Same photo:** a 64-mark dHash; 5 or fewer differences is the same picture.
- **Camera notes:** the photo is redrawn on a canvas and saved again, at most 1600 px. Any note part left in the file is then cut, because some browsers add their own.
- **Switch:** `reportOpen` in `config.js`. `/report?try` opens the form on one device while it is false.

## Tracking

`frontend/track.html` and `track.js`; `frontend/_redirects` sends every `/track/<code>` to it.

- **Clocks:** the helpline's limits run from the day the helpline took the complaint, a department's from the day the department did. An email from LIVABLE starts neither, so without an official number the page suggests checking after 3 days, and an RTI after 15, both labelled LIVABLE's suggestion.
- **Fixed** needs an after-photo from the phone that complained and the owner's approval.
- **Browser messages** carry no content; the browser shows a fixed line and opens `/track`. An iPhone needs LIVABLE on the home screen first.

## Sending

`.github/workflows/complaints.yml` runs `livable-civic daily` in the morning and `livable-civic nightly` after midnight. Code: `backend/livable/civic`.

- A department gets at most one email a day, and only on a day with something new. `civic.sends` records it, and the email service refuses the same day's email twice.
- A department with no official address gets nothing; the tracking page offers the CM Helpline and ready text. So does one whose official page stopped showing its address (the nightly channel check).
- GitHub can start a job late. The morning has five start times, so the email may arrive after 9.
- Replies come to the reply address and a person reads them: on `/admin`, add the department's number or mark that it says the work is done.

## The counts

`livable/civic/receipts.py` makes them every night from the raw records into `civic.receipts` (one row per month and city, department, zone, ward or PIN). The rules are in its first lines and, in plain words, in `methodology.html#complaints`. `tests/test_civic_counts.py` checks them against records with answers worked out by hand.

- The current month changes nightly. The last three finished months are counted again each night; a difference is written to `civic.receipt_changes` and shows on the Corrections page.
- Read in public through `public_receipts` and `public_receipt_changes`. They hold no code, typed text, name or photo.
- Shown on `city.html` (`working.js`), `/report/<city>/<yyyy-mm>` (`month.js`) and the councillors page (`wards.js`). All three stay empty until `reportOpen`.
- Dehradun has no ward boundaries in LIVABLE, so its places are PIN codes and it has no "most improved ward".
- The news cards come from `civic_news(city)`: stories with the public label for two or more independent outlets, 60 days back. They do not come from the private radar: which stories it picked must not show in public (`test_radar.py` guards this). Stories about crime, a death or an injury are left out by their label and by a word list, which can miss one.

Letters (`livable/civic/letters.py`): the monthly email goes out in the first 10 days, once, to each department with an official address. **No councillor gets one**: no official email for any councillor has been found, so there is no address to send to. The weekly list goes to the owner's own Telegram, Monday to Wednesday, once.

## The desk

`frontend/admin.html` and `admin.js`, migration 0035. The page holds no secret: `complaint_admin()` checks in the database that the signed-in id is in `civic.admins`, on every call and every photo. The login lasts an hour and stays in one tab. Photos are read with the login itself, so no link to them is made.

- **Needs you:** on hold, an after-photo to judge, an abuse report, or a place name not known yet. Until its name is approved a complaint is public with its PIN only. The known names are Bhopal's; every Dehradun place name needs approving once.
- **Not sent yet:** what the next 9 am email will carry, and what has no official address.
- Removing is final. The page shows one of five fixed reasons and the photos and text go the same night.

## Set up by hand

Nothing below can be done by code in this repository. Do it in this order; the form stays closed until the last step.

1. **Merge** the seven pull requests in order. The next collection run applies migrations 0031 to 0035.
2. **Photo storage.** Supabase, Storage: check that a bucket `complaints` exists and is **private**, with two policies, "complaint photos in" and "complaint photos for the owner". If either is missing, run `SELECT civic.open_bucket(); SELECT civic.open_bucket_admin();` in the SQL editor.
3. **Your login.** Supabase, Authentication, Users: add one user with your email and a long password that you use nowhere else. Turn off new sign-ups in the Authentication settings. Copy the user's id and run `INSERT INTO civic.admins VALUES ('<that id>');` in the SQL editor. Open `/admin` and sign in.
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
8. **Try it.** Open `/report?try` on your phone and send one real complaint. It is real: at 9 am the department gets it, unless you hold or remove it on `/admin`.
9. **Open it.** Set `reportOpen: true` in `frontend/config.js`, and take `noindex` out of `report.html`, `track.html` and `month.html`.

Before step 9, please also have the Hindi read by someone fluent, and tell the departments that these emails will come: none has agreed to anything yet.
