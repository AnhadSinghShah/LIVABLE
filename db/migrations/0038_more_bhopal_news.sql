-- Three Bhopal news sites, after LIVABLE missed the Karond metro pillar story on 2026-12-28.
-- Checked live that day with backend/scripts/bhopal_probe.py (GitHub Actions run 52240868301).
INSERT INTO sources (slug, name, kind, access_method, base_url, licence, terms_url, language, city_id, poll_interval, is_official, active, notes) VALUES
    ('mpbreakingnews-news-sitemap', 'MP Breaking News Google News sitemap', 'news', 'sitemap',
     'https://www.mpbreakingnews.in/news-sitemap.xml',
     'Publisher copyright: headline, link and date only', NULL, 'hi', NULL, '50 minutes', false, true,
     'robots.txt allows the sitemap, no AI-specific rules. Kept: /bhopal/ desk, or headline names a city.'),
    ('navbharatlive-news-sitemap', 'Navbharat Live Google News sitemap', 'news', 'sitemap',
     'https://navbharatlive.com/news_sitemap.xml',
     'Publisher copyright: headline, link and date only', NULL, 'hi', NULL, '50 minutes', false, true,
     'robots.txt names GPTBot, ClaudeBot and CCBot with Allow: /. Kept: /madhya-pradesh/bhopal/ desk, or headline names a city.'),
    ('ibc24-news-sitemap', 'IBC24 Google News sitemap', 'news', 'sitemap',
     'https://www.ibc24.in/news-sitemap.xml',
     'Publisher copyright: headline, link and date only', NULL, 'hi', NULL, '50 minutes', false, true,
     'robots.txt allows the sitemap, no AI-specific rules. Kept: /madhya-pradesh/bhopal/ desk, or headline names a city.');
