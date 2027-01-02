# How fresh each dataset is, and what happens when it is not

| What | Read | By | Owner is told when |
|---|---|---|---|
| Air (OpenAQ, MPPCB stations) | hourly for Bhopal and Dehradun, every 3 hours for the metros | `collect.yml` | Bhopal's newest PM2.5 is over 6 hours old, or a source has had no clean read for 24 hours |
| News, topic counts, power-cut headlines | hourly | `collect.yml` | a source has had no clean read for 24 hours |
| Numbers saved in the pages (air, headlines, ward and PIN pages) | every 6 hours | `refresh-pages.yml` | any part is over 13 hours old |
| MPs and their counts, 85 councillors, mayor, commissioner, zone officers, helplines, complaint addresses | daily | `check-records.yml` | the page no longer agrees (one open issue), or no clean check for 3 days |
| MP fund (MPLADS) | by hand | its robots.txt does not open for our machines | weekly line in that issue |
| Scorecard: this week, open cases | each time the page is read, kept 1 minute | `functions/scorecard.js` | the page says it could not be read |
| Scorecard: a month's counts by department, zone, ward | hourly | `complaints.yml` (`photos` job) | the job fails |
| Kolar dam (Central Water Commission, Thursdays) | by hand | the site answers 401 from outside India | line in that issue once a bulletin is 8 days old |

- A date on the site is the day the thing was really read. `snapshot.py` keeps the old value and its old time when a read fails; `check_records.py` moves `checked` only when the official page still says the same.
- A failed read is tried 3 times, 30 and 60 seconds apart (`livable/fetch.py`), then again in the next hourly run. Every run is a row in `fetch_runs`.
- `freshness.yml` looks twice a day at the age of the data itself. A late one fails the job and goes to the owner's Telegram.
- GitHub fires schedules hours late, so `collect.yml` starts the others when they are due, and `collect-timer.yml` starts the next collection.
- Pages: `max-age=60, s-maxage=300, stale-while-revalidate=600`. A page can therefore be up to about 10 minutes behind a deploy on a phone that had it open. When the database does not answer, a public read gives its last good answer, up to a day old, with each row's own date. Public reads go through `functions/rest/v1/rpc/[fn].js`: 60 seconds in the browser, 5 minutes at Cloudflare (30 and 90 seconds for the city brief), and up to 10 more minutes in a browser that shows the old answer while it fetches a new one. Complaints and "me too" are never cached.

## Morning Pulse

Open https://livable.today/pulse, or `curl https://livable.today/pulse`: plain text, made at that moment. `pulse.yml` sends the same text to the owner's Telegram in the first hourly run after 7:30 am, so it arrives between 7:30 and about 8:30.
