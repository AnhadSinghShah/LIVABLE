-- Lucknow, added at the founder's request on 2026-12-19.
-- No new sources: four publishers already collected file Lucknow stories under a city desk
-- (scripts/lucknow_probe.py, GitHub Actions run 50525376999): Hindustan Times
-- /cities/lucknow-news/, Patrika /lucknow-news/, Jagran /uttar-pradesh/lucknow-city-,
-- Amar Ujala /lucknow/. robots.txt allows those paths. Air: OpenAQ lists CPCB reference
-- stations near Lucknow; only those whose name says Lucknow are tied to the city.
-- Geometry left empty, as for the other cities.
INSERT INTO places (name, name_hi, aliases, level) VALUES
    ('Lucknow', 'लखनऊ', ARRAY['Lucknow', 'लखनऊ'], 'city');

UPDATE sources SET name = 'OpenAQ API v3 (Delhi, Mumbai, Bengaluru, Lucknow)'
 WHERE slug = 'openaq-metros';
UPDATE sources SET notes = notes || ' Lucknow desk /cities/lucknow-news/ added 2026-12-19.'
 WHERE slug = 'hindustantimes-news-sitemap';
