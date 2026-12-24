-- Nine more outlets for Bhopal and Dehradun (founder request, 2026-12-24), so that more stories reach 2 or 3
-- independent owners. Checked with backend/scripts/radar_feed_probe.py: robots.txt allows the feed and does not
-- refuse AI crawlers by name. Kept: Bhopal and Dehradun city desks, or a headline that names one of them.
INSERT INTO sources (slug, name, kind, access_method, base_url, licence, terms_url, language, city_id, poll_interval, is_official, active, notes)
SELECT slug, name, 'news', method, url, 'Publisher copyright: headline, link and date only', NULL, language, NULL, interval '50 minutes', false, true,
       'robots.txt checked 2026-12-24. Kept: Bhopal and Dehradun only.'
  FROM (VALUES
    ('navbharattimes-news-sitemap', 'Navbharat Times Google News sitemap', 'sitemap', 'https://navbharattimes.indiatimes.com/staticsitemap/nbt/news/sitemap-48hours.xml', 'hi'),
    ('timesofindia-news-sitemap', 'Times of India Google News sitemap', 'sitemap', 'https://timesofindia.indiatimes.com/staticsitemap/toi/news/sitemap-today-1.xml', 'en'),
    ('livehindustan-news-sitemap', 'Hindustan Google News sitemap', 'sitemap', 'https://www.livehindustan.com/news-sitemap.xml', 'hi'),
    ('aajtak-news-sitemap', 'Aaj Tak Google News sitemap', 'sitemap', 'https://www.aajtak.in/rssfeeds/news-sitemap.xml', 'hi'),
    ('lalluram-news-sitemap', 'Lalluram Google News sitemap', 'sitemap', 'https://lalluram.com/sitemaps/news.xml', 'hi'),
    ('ibc24-news-sitemap', 'IBC24 Google News sitemap', 'sitemap', 'https://www.ibc24.in/news-sitemap.xml', 'hi'),
    ('navbharatlive-news-sitemap', 'Navbharat Live Google News sitemap', 'sitemap', 'https://navbharatlive.com/news_sitemap.xml', 'hi'),
    ('rajexpress-news-sitemap', 'Raj Express Google News sitemap', 'sitemap', 'https://rajexpress.com/news_sitemap.xml', 'hi'),
    ('pioneeredge-rss', 'Pioneer Edge RSS feed', 'rss', 'https://www.pioneeredge.in/feed/', 'en')
  ) AS v(slug, name, method, url, language);

UPDATE sources SET city_id = (SELECT id FROM places WHERE name = 'Dehradun' AND level = 'city') WHERE slug = 'pioneeredge-rss';

-- Owners not in 0017. Where no company is named in public, the outlet's own name is the owner; an unclear link
-- to another paper counts as one owner, so it can never make a story look better confirmed than it is.
INSERT INTO outlet_owners (domain, owner, note) VALUES
    ('ibc24.in',         'SB Multimedia', 'Ran a channel with Zee until 2013 (exchange4media, 1 April 2013)'),
    ('lalluram.com',     'Lalluram', 'Company not confirmed; no link to another collected outlet found'),
    ('rajexpress.com',   'Raj Express', 'Head named as Arun Sahlot (afaqs, 2006); company not confirmed'),
    ('navbharatlive.com', 'Navabharat Media Group', 'Its About page says so; not Navbharat Times'),
    ('pioneeredge.in',   'The Pioneer', 'Its site presents the Pioneer group; counted as one owner with The Pioneer'),
    ('dailypioneer.com', 'The Pioneer', NULL)
ON CONFLICT DO NOTHING;
