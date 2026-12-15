-- Hindi and Dehradun newspapers, checked live on 2026-12-15 with
-- backend/scripts/hindi_feed_probe.py (GitHub Actions run 49495725230).
-- Registered inactive; switched on only after the adapters pass a live smoke test.
-- Polled every 3 hours: each sitemap holds about a day of stories, and a slower poll
-- keeps raw snapshots inside the free database allowance.
INSERT INTO sources (slug, name, kind, access_method, base_url, licence, terms_url, language, city_id, poll_interval, is_official, active, notes) VALUES
    ('patrika-news-sitemap', 'Patrika Google News sitemap', 'news', 'sitemap',
     'https://www.patrika.com/google-news-sitemap-v1.xml',
     'Publisher copyright: headline, link and date only', NULL, 'hi', NULL,
     '3 hours', false, false,
     'robots.txt names GPTBot, ClaudeBot and other AI crawlers with Allow: /. Kept: /bhopal-news/ and Dehradun desks, or headline names a city.'),

    ('naidunia-news-sitemap', 'Naidunia Google News sitemap', 'news', 'sitemap',
     'https://www.naidunia.com/news-sitemap-nd.xml',
     'Publisher copyright: headline, link and date only', NULL, 'hi', NULL,
     '3 hours', false, false,
     'robots.txt allows / for all bots, no AI-specific rules. Kept: /madhya-pradesh/bhopal- desk, or headline names a city. 70 of 418 entries were Bhopal desk on first check.'),

    ('amarujala-news-sitemap', 'Amar Ujala Google News sitemap', 'news', 'sitemap',
     'https://www.amarujala.com/sitemap-news-v1.xml',
     'Publisher copyright: headline, link and date only', NULL, 'hi', NULL,
     '3 hours', false, false,
     'robots.txt names AI crawlers with Allow: /. Kept: /madhya-pradesh/bhopal/ and /dehradun/ desks, or headline names a city.'),

    ('jagran-news-sitemap', 'Dainik Jagran Google News sitemap', 'news', 'sitemap',
     'https://www.jagran.com/news-sitemap.xml',
     'Publisher copyright: headline, link and date only', NULL, 'hi', NULL,
     '3 hours', false, false,
     'robots.txt allows the sitemap; it disallows /state/ and /local/ article paths, which LIVABLE never fetches. Kept: Bhopal and Dehradun city desks, or headline names a city.'),

    ('garhwalpost-rss', 'Garhwal Post RSS feed', 'news', 'rss',
     'https://garhwalpost.in/feed/',
     'Publisher copyright: headline, link and date only', NULL, 'en',
     (SELECT id FROM places WHERE name = 'Dehradun' AND level = 'city'),
     '3 hours', false, false,
     'Dehradun-based English daily. robots.txt blocks only /wp-admin/. Feed lists the latest 10 stories.');

-- Considered and left out on 2026-12-15, so nobody adds them back by accident.
COMMENT ON TABLE sources IS
  'Left out: Dainik Bhaskar (robots.txt blocks anthropic-ai, ClaudeBot, GPTBot, CCBot and other AI/research crawlers by name; LIVABLE respects that intent even though its own user agent is not listed). Live Hindustan (no Bhopal or Dehradun entries in its news sitemap on first check).';
