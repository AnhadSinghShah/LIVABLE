-- Findings from the first live smoke test (2026-12-14, run from the founder's laptop).

-- FPJ's /bhopal/ section is its Madhya Pradesh desk: it carried Chhatarpur stories.
-- It is not a Bhopal-only source, so it is not tied to the Bhopal city row.
UPDATE sources
   SET city_id = NULL,
       notes = 'Live test 2026-12-14: robots.txt allows, HTTP 200, 46 items in /bhopal/ section. '
            || 'Section covers Madhya Pradesh, not only Bhopal; places come from geotagging.'
 WHERE slug = 'fpj-news-sitemap';

UPDATE sources
   SET notes = 'Live test 2026-12-14: connection dropped, then HTTP 429 (limit: 1 request per 5 s), '
            || 'then 0 items for "Bhopal" sourcecountry:IN over 1 day. Not usable until the query is '
            || 'fixed and a paced retest returns items.'
 WHERE slug = 'gdelt-doc';
