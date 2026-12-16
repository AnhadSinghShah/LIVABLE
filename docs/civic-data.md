# Civic records: promises, public money, complaints, water

Hand-researched files the website renders as they are: `web/data/civic/<city>.json`.
No database call. Git history is the correction log: every change to a record is a commit.

## Rules
- A step, figure or update exists only if a public record shows it. Otherwise it is `null`
  (steps) or `{"value": null, "missing": "<why, in a sentence>"}` (figures). Show the sentence, not a zero.
- Every record names source ids; every source has a URL, publisher, publication date (or `null` with a
  note) and the date LIVABLE checked it. Dates may be `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, no finer than the source.
- Labels: the seven, per `docs/methodology.md`. One newspaper = Unconfirmed. Two outlets with different
  owners = Independently reported. A government's own publication = Officially reported. A claim the
  other side denies = Disputed. Most records are Unconfirmed today; that is accurate, not a bug.
- An opposition claim goes in `money.claims` with who said it and the reply, never as a figure.
- Private people are never named. Officials are named only when the source quotes them in their public role
  and only where needed; prefer the role.

## Promise steps and status
Steps: `announced`, `funded` (money set aside), `tendered`, `spent`, `checked` (an inspection or audit of
the work itself, e.g. the metro safety commissioner). `completed` is separate: a public record that the work is done.

Status is derived, never chosen (`backend/livable/civic_data.py::status_for`):
1. `delivered` — a completion record exists ("delivered and checked" when `checked` is filled too);
2. `gone_quiet` — no public update for 365 days (show "No public update found");
3. `delayed` — the first public deadline has passed;
4. `in_progress` — otherwise.

## Derived fields and the check
`promise_counts` and `water.by_month` are computed, not typed:

```bash
cd backend && python -m livable.civic_data --write   # fill derived fields, then check every file
```

`tests/test_civic_data.py` runs the same check in CI, so a file with an unsourced step, a label outside the
seven, a status that does not follow from the records or stale counts cannot be merged.

## How Bhopal was researched (2026-12-16)
Free Press Journal's daily sitemaps for 1 January 2025 to 16 December 2026 were read (about 700 files, at a
polite rate) to list every Bhopal story address; matches for each project and for water supply disruptions were
read in full. Single-paper facts are Unconfirmed until a second outlet or the official document is found.
Known gaps: no tender records (the state e-tender portal needs a CAPTCHA), no actual spending (BMC does not
publish in-year spending), no official complaint counts (CM Helpline publishes rankings, not counts by city).
