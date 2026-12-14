"""Live smoke test for news adapters. Needs internet, no database.

Usage (from backend/):  python scripts/smoke_test_sources.py
Prints, per source: robots.txt result, HTTP status, items parsed, and a sample.
Exit code 0 only if every source fetched and parsed at least one item.
"""

from __future__ import annotations

import sys

from livable.fetch import HttpFetcher, RobotsDisallowed, check_robots
from livable.sources import ADAPTERS


def main() -> int:
    fetcher = HttpFetcher()
    ok = True
    for slug, cls in ADAPTERS.items():
        adapter = cls()
        print(f"\n=== {slug}")
        for url in adapter.request_urls():
            try:
                check_robots(fetcher, url)
                print("robots.txt: allowed")
            except RobotsDisallowed as exc:
                print(f"robots.txt: REFUSED ({exc})")
                ok = False
                continue
            except Exception as exc:
                print(f"robots.txt: NETWORK ERROR ({type(exc).__name__}: {exc})")
                ok = False
                continue
            try:
                resp = fetcher.get(url)
            except Exception as exc:
                print(f"FETCH FAILED: {type(exc).__name__}: {exc}")
                ok = False
                continue
            print(f"HTTP {resp.status}, {len(resp.content)} bytes")
            if resp.status != 200:
                ok = False
                continue
            try:
                docs = adapter.parse(resp.content)
            except Exception as exc:
                print(f"PARSE FAILED: {type(exc).__name__}: {exc}")
                ok = False
                continue
            print(f"items parsed: {len(docs)}")
            for d in docs[:5]:
                when = d.published_at or d.source_seen_at
                print(f"  [{d.language}] {when} | {d.publisher} | {d.title[:90]}")
            if not docs:
                ok = False
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
