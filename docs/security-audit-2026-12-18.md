# Security audit, 18 December 2026

Scope: the repository, the live site https://livable.pages.dev and its Supabase database as
seen through the public (publishable) key. Only passive or low-impact checks: reading headers,
fetching public paths, and read-only or deliberately failing calls with the public key. No load
tests, no attacks, nothing written to the live database (the one write probe was built to hit a
duplicate-key error).

Labels: **Verified** means checked directly (live probe, test or code read). **Unconfirmed** means
likely but not checked.

## Findings, most severe first

No critical or high findings. The database lock-down (0010 and later) holds: every table and view
refuses the public key, sensitive items are filtered in every public function, and no secret is in
the code or its git history.

| # | Severity | Finding | Label | Status |
|---|---|---|---|---|
| 1 | Medium | PostGIS table `spatial_ref_sys` is writable with the public key: an insert reached the duplicate-key check (HTTP 409), not "permission denied". Anyone could delete or alter map projection rows. | Verified (live) | Fix in `0020_tighten_public_role.sql`. Whether the provider lets us revoke is Unconfirmed until it runs; re-check with the probe below. |
| 2 | Medium | Supabase email sign-up is on (`disable_signup: false`) although the site has no accounts. Anyone can create users, which get the `authenticated` role and make the project send emails. | Verified (live, `/auth/v1/settings`) | Needs a dashboard change: Authentication > Sign In / Providers > turn off "Allow new users to sign up". |
| 3 | Medium | Every workflow run installs the newest versions of all Python packages and actions (no lock file, `uv.lock` is git-ignored, actions pinned by tag) with `DATABASE_URL` in the environment. A compromised release would get database access. | Verified (code) | Proposed: commit `uv.lock`, pin actions to commit SHAs, Dependabot to update them. |
| 4 | Medium | `main` has no branch protection, and a merge to `main` runs migrations against the live database automatically. Secret scanning, push protection and Dependabot alerts are off. | Verified (GitHub API) | Needs repository settings (free for public repos). |
| 5 | Low | Missing headers: no `frame-ancestors` / `X-Frame-Options` (page can be framed), no HSTS, no `Permissions-Policy`, no `Cross-Origin-Opener-Policy`. `.dev` domains are HSTS-preloaded, so HSTS matters only for a future custom domain. | Verified (live headers) | Fixed: `frontend/_headers`. |
| 6 | Low | CSP `connect-src https://*.supabase.co` allowed any Supabase project, which an injected script could use to send data out. | Verified (code) | Fixed: narrowed to LIVABLE's own project host. |
| 7 | Low | Internal SQL helpers (`place_city`, `current_verification`) stayed executable by every role, because PostgreSQL grants new functions to PUBLIC and 0010 only revoked anon. No data exposure: they run with the caller's rights, which cannot read tables (live call: "permission denied for table places"). | Verified (live) | Fixed in 0020, plus new functions now start private. |
| 8 | Low | Search highlighting matched inside HTML entities, so a search for "amp" or "lt" showed `&amp;` / `&lt;` as text. Not exploitable: text was escaped first. | Verified (test) | Fixed: match on raw text, then escape each piece. |
| 9 | Low | Six workflows had no `permissions:` block, so their GitHub token got the repository default. | Verified (code) | Fixed: `contents: read`. |
| 10 | Low | No rate limiting on the public database functions; anyone can call search in a loop and use up the free quota. | Unconfirmed (not tested, by design) | Options need a decision: Supabase network restrictions or a Cloudflare Worker in front with rate limiting. |
| 11 | Info | Error messages from the database API name tables and suggest GRANT statements; GraphQL introspection lists PostGIS functions. The schema is public in this repository anyway. | Verified (live) | Optional: disable the `pg_graphql` extension if unused. |
| 12 | Info | `translate.py`'s IndicTrans2 path uses `trust_remote_code=True` (runs code from the model repository). It is off unless `TRANSLATE_MODEL=indictrans2`. | Verified (code) | Pin a model revision before turning it on. |
| 13 | Info | Unknown paths return the home page with HTTP 200 (soft 404). Repository files (`.env`, `.git`, workflows, backend) are not served; only `frontend/` is. `frontend/README.md` is public and harmless. | Verified (live) | None needed. |

## Checked and fine

- No API keys, passwords, tokens or private keys in the code or anywhere in git history. The only
  key on the site is the publishable key in `frontend/config.js`, which is meant to be public.
- With the public key, every LIVABLE table and view answers "permission denied" (documents,
  sources, labels, archive_records, fetch_runs, record_history, places, aq_readings, stories,
  outlet_owners, public_documents, public_documents_safe). No storage buckets exist.
- Frontend: all database text goes through `esc()`, links only through `safeUrl()` (http and https
  only), external links use `rel="noopener noreferrer"`. No inline scripts, no inline event
  handlers, no `eval`. The service worker never caches database answers.
- SQL injection: the website reaches the database only through typed SQL functions; the Python
  backend uses parameterised queries.
- Python dependencies as resolved today (psycopg, httpx, defusedxml, pyarrow, pytest): no known
  vulnerabilities (`pip-audit`). torch and transformers were not audited.

## Not applicable yet

The site has no login, sessions, passwords, uploads, forms or server endpoints of its own, so
CSRF, session handling, password hashing, MFA, roles, IDOR and upload checks have nothing to test.
SSRF does not apply: collectors fetch only configured sources, from GitHub's runners. Before
accounts or uploads are added, they need: Supabase Auth with MFA for admins, RLS policies per user
on every new table, a private storage bucket with type and size limits and EXIF/location stripping
on photos, server-side validation, rate limits, and a review of what personal data is kept (DPDP Act).

## Not checked

- Cloudflare Pages settings (access policies, preview deployment visibility, custom domains).
- Supabase dashboard: which role `DATABASE_URL` uses (should be a dedicated role, not the owner
  `postgres`), network restrictions, backups, Postgres version.
- GitHub Actions settings and secret values (not reachable from this session).

## Re-check after deploying 0020

With the publishable key from `frontend/config.js`:

```bash
K=<publishable key>; U=https://zmpjzdvcmwggvpdovdzw.supabase.co
# Expect 401 "permission denied", not 409 "duplicate key":
curl -s -X POST "$U/rest/v1/spatial_ref_sys" -H "apikey: $K" -H "Content-Type: application/json" -d '{"srid":2000}'
# Expect "permission denied for function place_city" (today: "... for table places"):
curl -s -X POST "$U/rest/v1/rpc/place_city" -H "apikey: $K" -H "Content-Type: application/json" -d '{"p_place_id":1}'
```

If the first still says "duplicate key", the provider kept the grant: run the REVOKE from the
Supabase SQL editor as the table owner, or move PostGIS to the `extensions` schema.
