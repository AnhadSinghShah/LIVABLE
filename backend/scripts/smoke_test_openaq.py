"""Live smoke test for OpenAQ. Needs internet and OPENAQ_API_KEY, no database.

Prints the reference monitors found near each city and their latest pollutant values.
Never prints the key.
"""

from __future__ import annotations

import json
import os
import sys
from urllib.parse import urlencode

from livable.airquality import API, CITY_SEARCH, POLLUTANTS, SEARCH_RADIUS_M
from livable.fetch import HttpFetcher


def main() -> int:
    key = os.environ.get("OPENAQ_API_KEY", "").strip()
    if not key:
        print("OPENAQ_API_KEY is not set.")
        return 2
    fetcher = HttpFetcher()
    headers = {"X-API-Key": key}
    ok = True
    for city, (lat, lon) in CITY_SEARCH.items():
        q = urlencode({"coordinates": f"{lat},{lon}", "radius": SEARCH_RADIUS_M, "monitor": "true", "limit": 100})
        resp = fetcher.get(f"{API}/locations?{q}", headers=headers)
        print(f"\n=== {city}: locations HTTP {resp.status}")
        if resp.status != 200:
            print(resp.content[:300].decode("utf-8", "replace"))
            ok = False
            continue
        results = [r for r in json.loads(resp.content).get("results", []) if r.get("isMonitor")]
        print(f"reference monitors found: {len(results)}")
        if not results:
            ok = False
        for loc in results:
            owner = (loc.get("owner") or {}).get("name")
            last = (loc.get("datetimeLast") or {}).get("utc")
            print(f"- {loc.get('name')} (OpenAQ id {loc['id']}, owner {owner}, last data {last})")
            sensors = {s["id"]: s["parameter"] for s in loc.get("sensors", [])
                       if (s.get("parameter") or {}).get("name") in POLLUTANTS}
            latest = fetcher.get(f"{API}/locations/{loc['id']}/latest", headers=headers)
            if latest.status != 200:
                print(f"    latest: HTTP {latest.status}")
                ok = False
                continue
            for r in json.loads(latest.content).get("results", []):
                p = sensors.get(r.get("sensorsId"))
                if p:
                    print(f"    {p['name']}: {r.get('value')} {p.get('units')} at {(r.get('datetime') or {}).get('utc')}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
