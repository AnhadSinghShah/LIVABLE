-- Delhi, Mumbai and Bengaluru, added at the founder's request on 2026-12-15.
-- Lighter coverage than Bhopal and Dehradun to begin with: headlines from papers already
-- collected plus Hindustan Times city desks, and government air quality stations.
-- Geometry left empty, as for the first two cities.
INSERT INTO places (name, name_hi, aliases, level) VALUES
    ('Delhi',     'दिल्ली',   ARRAY['Delhi', 'New Delhi', 'दिल्ली', 'नई दिल्ली'], 'city'),
    ('Mumbai',    'मुंबई',    ARRAY['Mumbai', 'Bombay', 'मुंबई', 'मुम्बई'], 'city'),
    ('Bengaluru', 'बेंगलुरु', ARRAY['Bengaluru', 'Bangalore', 'बेंगलुरु', 'बेंगलूरु', 'बंगलूरू', 'ಬೆಂಗಳೂರು'], 'city');

INSERT INTO sources (slug, name, kind, access_method, base_url, licence, terms_url, language, city_id, poll_interval, is_official, active, notes) VALUES
    ('hindustantimes-news-sitemap', 'Hindustan Times Google News sitemap', 'news', 'sitemap',
     'https://www.hindustantimes.com/sitemap/news.xml',
     'Publisher copyright: headline, link and date only', NULL, 'en', NULL,
     '3 hours', false, false,
     'robots.txt has no rules for all bots and none naming AI crawlers (checked 2026-12-15). Kept: /cities/delhi-news/, /cities/mumbai-news/, /cities/bengaluru-news/, or headline names a city.'),

    ('openaq-metros', 'OpenAQ API v3 (Delhi, Mumbai, Bengaluru)', 'environment', 'api',
     'https://api.openaq.org/v3',
     'Attribute OpenAQ and original provider; no competing service',
     'https://docs.openaq.org/about/terms', NULL, NULL,
     '3 hours', false, false,
     'Only stations whose own name names the city. Every 3 hours (not hourly) to stay within free GitHub minutes and the 500 MB database: readings are 3-hourly samples.');
