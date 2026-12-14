-- The two launch cities. Geometry is left empty on purpose: boundaries are loaded
-- from a cited source (Datameet ward maps, CC BY 4.0) in Stage 4, never typed by hand.
INSERT INTO places (name, name_hi, aliases, level) VALUES
    ('Bhopal',   'भोपाल',    ARRAY['Bhopal', 'भोपाल'],       'city'),
    ('Dehradun', 'देहरादून', ARRAY['Dehradun', 'Dehra Dun', 'देहरादून'], 'city');

-- Sources checked against their own published pages on 2026-12-14.
-- 'active' is false until an adapter exists and has passed a live smoke test.
INSERT INTO sources (slug, name, kind, access_method, base_url, licence, terms_url, language, city_id, poll_interval, is_official, active, notes) VALUES
    ('fpj-news-sitemap', 'Free Press Journal news sitemap', 'news', 'sitemap',
     'https://www.freepressjournal.in/news-sitemap.xml',
     'Publisher copyright: metadata, link and short extract only', NULL, 'en',
     (SELECT id FROM places WHERE name = 'Bhopal' AND level = 'city'),
     '20 minutes', false, false,
     'Bhopal items live under /bhopal/. robots.txt still to be checked.'),

    ('gdelt-doc', 'GDELT DOC 2.0 API', 'news', 'api',
     'https://api.gdeltproject.org/api/v2/doc/doc',
     'Open; linked articles remain under publisher copyright',
     'https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/', NULL, NULL,
     '30 minutes', false, false,
     'Rolling 3-month window, max 250 records per call. Used for discovery.'),

    ('openaq', 'OpenAQ API v3', 'environment', 'api',
     'https://api.openaq.org/v3',
     'Attribute OpenAQ and original provider; no competing service',
     'https://docs.openaq.org/about/terms', NULL, NULL,
     '1 hour', false, false,
     'Free key; 60 requests/min, 2,000/hour.'),

    ('ogd-realtime-aqi', 'data.gov.in real-time AQI (CPCB)', 'environment', 'api',
     'https://data.gov.in/resource/real-time-air-quality-index-various-locations',
     'Per-dataset OGD licence field; attribution required',
     'https://smartcities.data.gov.in/terms-of-use', NULL, NULL,
     '1 hour', true, false,
     'Resource page said no API exists when checked; verify with a key before use.'),

    ('ueppcb-monthly-air', 'Uttarakhand PCB monthly air quality reports', 'environment', 'pdf',
     'https://ueppcb.uk.gov.in/',
     'Government publication; terms not stated', NULL, 'en',
     (SELECT id FROM places WHERE name = 'Dehradun' AND level = 'city'),
     '1 day', true, false,
     'Monthly PM10, PM2.5, SO2, NO2 for Clock Tower, ISBT, Raipur, Doon University.'),

    ('cppp-state-tenders', 'CPPP state tender listings', 'tender', 'html',
     'https://eprocure.gov.in/cppp/',
     'Government site; terms not stated on listing page', NULL, 'en', NULL,
     '12 hours', true, false,
     'No RSS. Filter by issuing body and tender ID for Bhopal and Dehradun.'),

    ('datameet-wards', 'Datameet municipal ward maps', 'geo', 'download',
     'https://projects.datameet.org/Municipal_Spatial_Data/',
     'CC BY 4.0', 'https://projects.datameet.org/Municipal_Spatial_Data/', NULL, NULL,
     '30 days', false, false,
     'Bhopal ward boundaries; vintage not stated, check against current ward list.'),

    ('gfw-tree-cover-loss', 'Global Forest Watch tree cover loss (UMD)', 'environment', 'download',
     'https://data-api.globalforestwatch.org/dataset/umd_tree_cover_loss',
     'CC BY 4.0', NULL, NULL,
     (SELECT id FROM places WHERE name = 'Dehradun' AND level = 'city'),
     '365 days', false, false,
     'Annual, ~30 m. Modelled estimate of tree cover, not legal forest: store as is_measured = false.'),

    ('open-meteo', 'Open-Meteo weather API', 'environment', 'api',
     'https://api.open-meteo.com/v1',
     'CC BY 4.0; free tier non-commercial only', 'https://open-meteo.com/en/terms', NULL, NULL,
     '1 hour', false, false,
     'Usable because LIVABLE is non-commercial. 10,000 calls/day.');
