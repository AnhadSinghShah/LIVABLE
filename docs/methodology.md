# Verification labels and story grouping

The public explanation is `frontend/methodology.html`. This file is for developers.

Code: `backend/livable/verify.py`, run by `livable-ingest --tag` after place and topic
tagging (so every hourly collection labels new items). `livable-ingest --verify-all`
re-checks every story after a rule or owner-list change.
Schema: `db/migrations/0017_verification_labels.sql`.

## Grouping (`story_documents`)
New documents join an existing story when, against its closest member:
- similarity of distinctive headline words >= 0.5 and >= 4 shared words (stopwords and
  city names removed; English plurals folded). Similarity is a Dice score in which each
  word weighs log(1 + headlines / headlines containing it), so a name counts for more
  than "police" (`rule:headline-match-v2`, since 2026-12-21);
- published within 3 days (1 day when both are about the weather);
- city tags do not conflict (both tagged, no city in common = no match), nor do the
  states or cities named in the headlines (a city counts as its state);
- numbers do not conflict (digits or number words; both have numbers, none shared = no match);
- compared in every language both have: Hindi with Hindi, and English with English or
  with a Hindi headline's translation. The better score counts.
A rule-made story holding one document is tried again on every run for 7 days, so a Hindi
story can join an English one once it is translated. Stories with two or more documents
are never merged or split automatically; a person
can change it, and that change goes in `record_history` (`table_name = 'story_documents'`).
`is_copy` = Jaccard similarity >= 0.85 with >= 5 words, from a different domain: treated as the
same source (wire copy or press release).

## Labels (`labels`, kind `verification`, applied_by `rule:verification-v1`)
| Story has | Label |
|---|---|
| a government publication (`sources.is_official`, `outlet_owners.is_official`, or a `.gov.in` / `.nic.in` host) | officially_reported |
| >= 2 independent owners (owners from `outlet_owners`, else the registrable domain; copies joined) | independently_reported |
| anything else | unconfirmed |

`verified`, `disputed`, `citizen_submitted` and `no_public_update_found` are only ever
set by a person (`applied_by 'user:<id>'`). `current_verification()` always prefers a
person's label. When a rule label changes value, a row goes in `record_history`
(`table_name = 'labels.verification'`), which `public_corrections()` and
`story_details()` expose. A change of reason text alone (for example a third outlet)
updates the reason in place.

## Public functions
- `story_details(ids bigint[])` (max 100 ids): label, reason, who set it, outlet and
  owner counts, the other outlets in the story, label history.
- `public_corrections(lim, off, people_only)`: the change log.
Both read only from `public_documents_safe`, so sensitive items never appear.

## Known limits
Headline-only matching cannot tell whether two outlets did their own reporting unless
the headlines are near-identical. The owner list is hand-kept. Machine translation
errors can cause missed matches (the cautious direction).
