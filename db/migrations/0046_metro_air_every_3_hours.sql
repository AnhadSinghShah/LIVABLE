-- A 3-hour wait just misses the third hourly run, so the metros' air was read every 4 hours. 170 minutes makes it every 3.
UPDATE sources SET poll_interval = interval '170 minutes' WHERE slug = 'openaq-metros';
