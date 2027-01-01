-- Public collection aims for one read per ten-minute slot. Two minutes of slack
-- prevent a slightly late previous start from costing another whole slot.
-- Only known newspaper defaults change. Retain disabled sources and custom limits.
UPDATE sources SET poll_interval = interval '8 minutes'
 WHERE active AND poll_interval IN (interval '50 minutes', interval '20 minutes')
   AND slug IN ('amarujala-news-sitemap', 'fpj-news-sitemap', 'garhwalpost-rss',
                'hindustantimes-news-sitemap', 'ibc24-news-sitemap', 'jagran-news-sitemap',
                'mpbreakingnews-news-sitemap', 'naidunia-news-sitemap',
                'navbharatlive-news-sitemap', 'patrika-news-sitemap');
