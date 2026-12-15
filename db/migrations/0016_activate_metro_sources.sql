-- Live smoke test passed on 2026-12-15: Hindustan Times sitemap parsed 151 items for
-- Delhi, Mumbai and Bengaluru; OpenAQ listed 49 Delhi-area, 30 Mumbai-area and 11
-- Bengaluru-area stations reporting this month.
UPDATE sources SET active = true WHERE slug IN ('hindustantimes-news-sitemap', 'openaq-metros');
