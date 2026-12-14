"""Probe GDELT query variants slowly, to find one that returns Bhopal articles.

Usage (from backend/): python scripts/gdelt_query_probe.py
Uses the paced fetcher (8 s between GDELT requests, backoff on 429).
"""

from __future__ import annotations

from urllib.parse import urlencode

from livable.fetch import HttpFetcher
from livable.sources.gdelt import GdeltDocAdapter

VARIANTS = [
    ('"Bhopal" sourcecountry:IN', "1d"),
    ("Bhopal sourcecountry:india", "1d"),
    ("Bhopal", "1d"),
    ("Bhopal", "3d"),
]


def main() -> None:
    fetcher = HttpFetcher()
    adapter = GdeltDocAdapter()
    for query, timespan in VARIANTS:
        params = {"query": query, "mode": "artlist", "format": "json",
                  "maxrecords": "250", "timespan": timespan, "sort": "datedesc"}
        url = f"{adapter.endpoint}?{urlencode(params)}"
        try:
            resp = fetcher.get(url)
        except Exception as exc:
            print(f"{query!r} {timespan}: FETCH FAILED {type(exc).__name__}: {exc}")
            continue
        if resp.status != 200:
            print(f"{query!r} {timespan}: HTTP {resp.status}: {resp.content[:200]!r}")
            continue
        try:
            docs = adapter.parse(resp.content)
        except Exception as exc:
            print(f"{query!r} {timespan}: PARSE FAILED {exc}; body starts {resp.content[:200]!r}")
            continue
        langs = {}
        for d in docs:
            langs[d.language] = langs.get(d.language, 0) + 1
        print(f"{query!r} {timespan}: {len(docs)} items, languages {langs}")
        for d in docs[:3]:
            print(f"    {d.source_seen_at} | {d.publisher} | {d.title[:80]}")


if __name__ == "__main__":
    main()
