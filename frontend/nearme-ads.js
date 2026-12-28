/* Around's paid spaces. Empty until somebody pays. Rules (tested by backend/tests/test_nearme_ads.py):
   - Everything after "window.LIVABLE_ADS=" up to the final ";" must be valid JSON.
   - One row per paid space: {"id": a short name of its own (a-z, 0-9, -), "by": who pays, "title", "text", "city", "place", "phone" or "url" (https), "from", "to" (dates, both included)}.
   - "place" is one of: home, area, water, power, sewage, planned_care (check-ups, scans, OPD). Never an emergency, a hospital search, or a licence or tax answer, where a paid agent
     could pass for the office.
   - The card looks like the rest of Around but always opens with "Sponsored" and who paid. India's 2023 dark pattern guidelines name disguised
     advertisements as a dark pattern, so that line is never removed, shrunk or hidden behind a tap.
   - Facts only in "title" and "text": no "best", "No. 1", "official", "verified" or "government".
   - "address" (optional): adds Directions. "insurance" (optional): {"list": ["…"], "src": {"name", "url"}, "checked"}, copied from the payer's own page.
   - "verified" (optional): {"on": date, "what": ["Registration … seen on the state register", "Phone answered on …"], "what_hi"}. LIVABLE's own
     check, never part of the price. It adds "Verified" beside "Sponsored" and lapses after "recheck_days" (nearme-data.js).
   - A hospital pays a fixed fee for a period. Never per call, lead or patient: the medical commission's guidelines of 6 October 2026 bar it (docs/near-me.md).
   - An ad is chosen by city and problem, never by who is looking. It never moves or changes an answer. */
'use strict';
window.LIVABLE_ADS=[];
