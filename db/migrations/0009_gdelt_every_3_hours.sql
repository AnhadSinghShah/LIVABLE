-- GDELT returned HTTP 429 to the first automatic run from GitHub's shared runners.
-- Ask less often; it is a discovery source, not the main feed.
UPDATE sources SET poll_interval = interval '3 hours' WHERE slug = 'gdelt-doc';
