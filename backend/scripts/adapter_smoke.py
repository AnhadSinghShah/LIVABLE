"""Live check of news adapters without a database: robots.txt, fetch, parse. Prints counts and sizes only.

Usage: python scripts/adapter_smoke.py SLUG...   (all adapters when no slug is given)
"""

import gzip
import sys

from livable.fetch import HttpFetcher, check_robots
from livable.sources import ADAPTERS
from livable.sources.news_sitemap import city_desk

fetcher, failed = HttpFetcher(), 0
for slug in sys.argv[1:] or ADAPTERS:
    adapter = ADAPTERS[slug]()
    for url in adapter.request_urls():
        body = b""
        try:
            check_robots(fetcher, url)
            r = fetcher.get(url)
            body = r.content
            docs = adapter.parse(body)
            dated = sum(d.published_at is not None for d in docs)
            desks = sum(city_desk(d.url) is not None for d in docs)
            print(f"{slug}: HTTP {r.status}, {len(docs)} kept, {dated} dated, {desks} from a city desk, "
                  f"{len(body) // 1024} KB ({len(gzip.compress(body)) // 1024} KB stored), languages {sorted({d.language for d in docs})}")
            failed += not docs
        except Exception as exc:
            failed += 1
            print(f"{slug}: {type(exc).__name__}: {exc}; page starts {body[:80]!r}")
sys.exit(1 if failed else 0)
