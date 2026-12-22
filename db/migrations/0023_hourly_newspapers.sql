-- Collect newspapers every hour instead of every 3 hours (founder request, 2026-12-22).
-- 50 minutes, not 60, so an hourly run that starts a little early still finds them due.
-- Raw snapshot bytes are kept 5 days instead of 14 (collect.yml) to stay in the free database.
-- GDELT (it refuses frequent requests) and openaq-metros (many stations) stay at 3 hours.
UPDATE sources SET poll_interval = interval '50 minutes'
 WHERE slug IN ('patrika-news-sitemap', 'naidunia-news-sitemap', 'amarujala-news-sitemap',
                'jagran-news-sitemap', 'garhwalpost-rss', 'hindustantimes-news-sitemap', 'openaq');
