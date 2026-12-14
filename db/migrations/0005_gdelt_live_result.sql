UPDATE sources
   SET notes = 'Live retest 2026-12-14: "Bhopal" sourcecountry:IN over 1 day returned 4 items '
            || '(3 Hindi, 1 English; Navbharat Times, Times of India, Navabharat). GDELT throttles harder '
            || 'than its stated 1 request/5 s: one query per run, 30 s between requests to its host.'
 WHERE slug = 'gdelt-doc';
