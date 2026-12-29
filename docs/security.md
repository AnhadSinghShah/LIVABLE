# Security

What is protected, how, and what to do when something goes wrong. Checked against the live site on 27 December 2026. The first audit, with its findings, is in [security-audit-2026-12-18.md](security-audit-2026-12-18.md).

## If something goes wrong

**First, whatever it is:** write down the time and what you saw, and take screenshots. Then close the hole, then tell people.

| What happened | Do this |
|---|---|
| Reporting is being abused, or complaints leak | Set `reportOpen: false` in `frontend/config.js` and merge. That hides the form. To stop scripts too, run in Supabase's SQL editor: `REVOKE EXECUTE ON FUNCTION complaint_new(text,text,text,text,text,text,text,int,int,text,text,boolean) FROM anon, authenticated;` To open it again, the same line with `GRANT` and `TO`. |
| A key was posted somewhere or you are not sure | Change it now, using the table below. Deleting the post is not enough. |
| The website shows something we did not write | Cloudflare, Workers & Pages, livable, Deployments: pick the last good one, Rollback. Then change your GitHub and Cloudflare passwords and look at the latest commits. |
| Somebody else is in one of your accounts | Change the password, sign out all sessions, turn on two-step login, then change every key that account could see. |
| Complaints are lost or damaged | "Backups", below. |
| Emails pretend to come from livable.today | "Email", below: move DMARC to `quarantine`. |

**Who to tell**

- **People whose data leaked.** India's Digital Personal Data Protection Act 2023 and its 2025 Rules ask for notice to each affected person and to the Data Protection Board, with details to the Board within 72 hours. Those duties are set to apply from May 2027. LIVABLE keeps no contact details of reporters, so it can tell them only on the site. Ask a lawyer; this page is not legal advice.
- **CERT-In**, India's computer emergency team: the reporting address is on https://www.cert-in.org.in. Its 2022 directions ask companies and service providers to report within 6 hours of noticing, for example, a data leak or a changed website. Whether that covers a personal project like LIVABLE is not checked; reporting anyway is the safe choice.
- **A department**, if a false email may have reached it.
- The host whose service was used: Supabase, Cloudflare, GitHub or Resend support.

## Keys, and how to change one

| Key | Where it lives | How to change it |
|---|---|---|
| `DATABASE_URL` | GitHub secret | Supabase, Database, Settings: reset the database password. Put the new address in the GitHub secret. |
| `SUPABASE_SECRET_KEY` (`sb_secret_…`) | GitHub secret, used by `complaints.yml` only | Supabase, Settings, API Keys: create a new secret key, put it in GitHub, delete the old one. |
| `turnstile_secret` | Supabase vault | Cloudflare, Turnstile, "LIVABLE Fix It": rotate the secret. Then in the SQL editor: `SELECT vault.update_secret((SELECT id FROM vault.secrets WHERE name = 'turnstile_secret'), 'NEW SECRET');` |
| `RESEND_API_KEY` | GitHub secret | Resend, API Keys: create one that can only send, replace, delete the old one. |
| `TELEGRAM_BOT_TOKEN` | GitHub secret | Telegram, @BotFather, `/revoke`. |
| `BACKUP_TOKEN` | GitHub secret | GitHub, Settings, Developer settings, Fine-grained tokens: regenerate. |
| `OPENAQ_API_KEY`, `HF_TOKEN` | GitHub secrets | Their own websites. They open nothing of ours. |
| `VAPID_PRIVATE_KEY` | GitHub secret | Make a new pair (`docs/complaints.md`). Everyone who asked for browser messages has to ask again. |
| Your `/admin` login | Supabase, Authentication, Users | Change the password there. |

GitHub secrets: repository Settings, Secrets and variables, Actions. After a change run the workflow once by hand.

Public on purpose, and not secrets: `sb_publishable_…`, the Turnstile site key and the analytics token in the page files.

## The website

- **Headers** for every page are in `frontend/_headers`: HTTPS only for a year, no guessing of file types, no other site may frame a page, short referrers. Camera and location are allowed on `/report` only. The microphone is allowed for our own pages, because the search and the form's "Speak" button can listen through the browser.
- **Content policy.** Every page has a strict one: only our own scripts and styles, nothing inline, plus Cloudflare's visit counter. `/report` may also load Cloudflare's bot check.
- **Text from the database** is escaped before it is shown, and links must be `https`.

## Bots

A complaint is saved only after Cloudflare Turnstile says yes. The page gets a pass, `complaint_new()` in the database asks Cloudflare about it (`civic.human()`, migration 0037), and each try needs a new pass. If Cloudflare cannot be reached, or the secret is missing or wrong, **nothing is saved**.

The older limits still stand: one complaint per phone in 3 days, 50 a day per connection, no photo twice. "Me too", "Fixed" and abuse reports have limits but no bot check.

## The database

Row-level security is on for every table of ours, and no table has a rule that lets a visitor in. So a visitor cannot read or write any table, even after a mistaken grant. `test_hardening.py` checks this for every table and fails when a new one is missing from this list.

| Where | Tables | Visitors |
|---|---|---|
| `public`: news and air | `sources`, `documents`, `document_places`, `document_translations`, `labels`, `places`, `stories`, `story_documents`, `outlet_owners`, `record_history`, `fetch_runs`, `raw_snapshots`, `snapshot_blobs`, `aq_stations`, `aq_readings`, `archive_records`, `tenders`, `schema_migrations` | No access. The site reads through functions such as `search_documents()` |
| `public`: Around's counts | `around_counts`, `around_use`, `partner_counts`, `around_seen`, `around_salt` | No access. Functions can add one to a count |
| `civic`: reports and cases | `complaints`, `complaint_events`, `metoo`, `fixvotes`, `phones`, `acts`, `reports`, `pushes`, `areas`, `sends`, `receipts`, `receipt_changes`, `admins`, `channel_checks`, `photo_checks`, `openvotes`, `steps`, `corrections`, `audit`, `tally` | No access. The hosted API does not serve this schema at all |
| `radar`: private story radar | `stories`, `readings`, `blocks`, `followups`, `state` | No access. Not served |
| Safe views | `public_complaints`, `public_receipts`, `public_receipt_changes` | Read only |
| Public photo bucket | `cases` | Anyone can open a file by its exact random name; nobody can list, add or change one. Only `publish.py` writes there, with the secret key |
| PostGIS's own | `spatial_ref_sys` | Read. **Was writable until 0037**; it belongs to Supabase, so a trigger refuses visitors' changes |

Signing up is off. `/admin` works only for a login whose id is in `civic.admins`; the database checks that on every call.

The secret key and `DATABASE_URL` skip all of this. They are only in GitHub Actions. A test fails if a secret key appears in `frontend/`.

**Check it yourself**, with the publishable key from `frontend/config.js`:

```bash
K=<publishable key>; U=https://zmpjzdvcmwggvpdovdzw.supabase.co
# "permission denied":
curl -s "$U/rest/v1/documents?limit=1" -H "apikey: $K"
curl -s -X POST "$U/rest/v1/spatial_ref_sys" -H "apikey: $K" -H "Content-Type: application/json" -d '{"srid":2000}'
# "Invalid schema: civic":
curl -s "$U/rest/v1/complaints?limit=1" -H "apikey: $K" -H "Accept-Profile: civic"
# "Bucket not found", which is what a private bucket says:
curl -s "$U/storage/v1/object/public/complaints/x.jpg"
```

## Photos

1. **The phone** redraws the photo, which drops location, time and model. A small copy goes to `/photo-check`, where Cloudflare's AI says whether it shows the problem. Nothing is stored. It takes only JPEGs up to 200 KB from our own pages; a script can still use up the day's free AI amount, and then photos pass unchecked until the next day.
2. **The private bucket** refuses anything over 3 MB or not sent as `image/jpeg`, and any name the database is not waiting for. Nobody but the owner's login and the secret key can read it.
3. **The database** looks at the stored size and type before a complaint counts.
4. **The server** (`livable/civic/photos.py`, every hour and before the evening email) opens each new photo, draws it again without any notes and puts that copy in its place. A file that is not really a JPEG is deleted and its complaint goes on hold.
5. **The email** draws it once more.

**Limit:** step 4 is not instant. Between upload and the next run, usually within an hour or two, a photo sent by a script instead of our page could sit in the private bucket with its notes. Only the owner's login could see it, and it cannot be emailed that way.

## Email

`livable.today` sends through Resend and receives through Cloudflare Email Routing.

| Record | State on 27 December 2026 |
|---|---|
| SPF, `livable.today` | Correct: `v=spf1 include:_spf.mx.cloudflare.net ~all` |
| SPF, `send.livable.today` (Resend's return address) | Correct: points to Resend, which answers with its own SPF |
| DKIM, `resend._domainkey` and `cf2024-1._domainkey` | Both there |
| DMARC, `_dmarc` | **Missing.** Add it: |

Cloudflare, livable.today, DNS, Add record: type `TXT`, name `_dmarc`, content:

```
v=DMARC1; p=none; rua=mailto:complaints@livable.today
```

This changes nothing yet; mail services start sending daily reports. When LIVABLE has sent real emails for about 4 weeks and the reports show `dkim=pass` for them, change the content to:

```
v=DMARC1; p=quarantine; rua=mailto:complaints@livable.today
```

Fake mail then goes to spam. Before that step, do not send as `complaints@livable.today` from Gmail or any other service that is not set up for the domain: it would go to spam too.

## GitHub

- Every action is pinned to an exact commit, so a hijacked release cannot run with our keys. `dependabot.yml` opens one update pull request a month.
- Every workflow states the least its token needs. Only four can write anything: two open issues, two start another workflow.
- The repository is public, so its logs are too. The programs print counts, never text or addresses.
- **Still open** from the audit: Python packages are not locked to exact versions, and `main` has no branch protection.

## Backups

`backup.yml` runs every Sunday morning, India time. It copies the complaint tables into a zip and stores it as a release in the private repository `AnhadSinghShah/livable-backup`. It refuses a repository that is not private. Copies older than 4 weeks are deleted, because LIVABLE promises to delete what people typed.

**Not in it:** photos, browser message addresses, and marks kept for hours or days (`LEFT_OUT` in `backend/scripts/complaints_backup.py`). News is not in it either; that can be collected again only in part.

**Set up once**

1. GitHub, New repository: name `livable-backup`, **Private**, tick "Add a README file".
2. GitHub, Settings, Developer settings, Fine-grained tokens, Generate: only the repository `livable-backup`, permission Contents "Read and write", nothing else. Note the end date in your calendar.
3. In the `livable` repository, Settings, Secrets and variables, Actions: add it as `BACKUP_TOKEN`.
4. Actions, backup, Run workflow. A zip should appear under Releases in `livable-backup`.

**Restore**

1. Download the newest `complaints.zip` from the releases.
2. If the database itself is gone, make a new Supabase project, put its address in `DATABASE_URL`, and run `uv run livable-migrate` in `backend/`.
3. If the complaints are still there but damaged, take a fresh backup first. Then in the SQL editor: `DELETE FROM civic.complaints;`. This deletes every complaint, so do it only with both zips in hand. The restore refuses to run while any complaint exists.
4. In `backend/`: `DATABASE_URL='…' uv run python scripts/complaints_backup.py load complaints.zip`. It loads everything or nothing.
5. In a new project, add your login again (`docs/complaints.md`, step 3) and the vault secret.
6. Run the complaints workflow with `nightly`. It deletes again what was due for deletion. Complaints you removed after the backup was made come back: remove them again on `/admin`.

Try a restore into a spare project twice a year. A backup nobody has restored is only a hope.

## Reporting a problem to us

`frontend/.well-known/security.txt` gives complaints@livable.today. It must be renewed before 20 December 2027: change `Expires` to a date less than a year away.
