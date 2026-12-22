/* Around's paid spaces. Empty until somebody pays. Rules (tested by backend/tests/test_nearme_ads.py):
   - Everything after "window.LIVABLE_ADS=" up to the final ";" must be valid JSON.
   - One row per paid space: {"by": who pays, "title", "text", "city", "place", "phone" or "url" (https), "from", "to" (dates, both included)}.
   - "place" is one of: home, area, water, power, sewage. Never an emergency, a hospital, or a licence or tax answer, where a paid agent
     could pass for the office.
   - The card looks like the rest of Around but always opens with "Ad" and who paid. India's 2023 dark pattern guidelines name disguised
     advertisements as a dark pattern, so that line is never removed, shrunk or hidden behind a tap.
   - Facts only in "title" and "text": no "best", "No. 1", "official", "verified" or "government".
   - An ad is chosen by city and problem, never by who is looking. It never moves or changes an answer. */
'use strict';
window.LIVABLE_ADS=[];
