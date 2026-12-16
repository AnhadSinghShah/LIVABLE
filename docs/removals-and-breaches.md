# Removals, corrections and data breaches

The working process behind `web/terms.html#removals`. Not legal advice; to be reviewed by a lawyer before a wider launch.

## Contact
Temporary: GitHub issues (public). Requesters are asked to post only the LIVABLE link and the word "remove".
**To do:** a private email address. When it exists, replace the "Contact (temporary)" note on
`terms.html`, `privacy.html`, `corrections.html` and `about.html` (search for `Contact (temporary)`).

## Removal and correction requests
1. **Safety first (aim: within 24 hours).** If an item could identify a survivor of sexual violence, a child
   (victim, witness or accused, any crime) or a private person, hide it first and check afterwards. No proof
   needed. Hide a news item with a label, which every public view already respects:
   `INSERT INTO labels (document_id, kind, value, applied_by, reason) VALUES (<id>, 'category', 'sensitive_manual', 'user:<name>', 'removal request');`
2. **Everything else (aim: within 72 hours).** Wrong, out of date, acquitted or closed case, publisher or
   rights-holder objection: decide, act, reply saying what was done and why.
3. **Record it.** Corrections by a person go in the correction log (shown on the Corrections page). Safety
   removals are never listed. Never record who asked in anything public.
4. **Lawful orders** from Indian courts or government authorities are followed; keep a private copy of the order.
5. If the request is closed on GitHub, ask GitHub support to delete any personal details posted in it.

## Data breach
1. Contain: rotate the Supabase keys, revoke access, keep logs.
2. Work out what personal data was exposed and whose.
3. Notify the Data Protection Board of India and the people affected without delay, as the DPDP Rules, 2025 require
   (main obligations in force from about May 2027; follow the practice now).
4. Write up what happened and what changed, in the changelog.
