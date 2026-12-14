-- Switched on after passing live smoke tests on 2026-12-14.
UPDATE sources SET active = true WHERE slug IN ('fpj-news-sitemap', 'gdelt-doc', 'openaq');
