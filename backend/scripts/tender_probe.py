"""Live probe for public tender listings. Needs internet, no database. Stores nothing.

Usage (from backend/):  python scripts/tender_probe.py
Prints robots.txt rules and, for each candidate listing page that robots.txt allows,
HTTP status, size, whether a CAPTCHA is present, and lines mentioning Bhopal or Dehradun.
Candidate addresses are guesses based on the portals' public navigation.
"""

from __future__ import annotations

import html
import re
import sys
import urllib.robotparser

from livable.fetch import USER_AGENT, HttpFetcher

SITES = {
    "CPPP (central portal)": ("https://eprocure.gov.in", [
        "https://eprocure.gov.in/cppp/latestactivetendersnew/cpppdata",
        "https://eprocure.gov.in/cppp/rss",
    ]),
    "MP Tenders (GePNIC)": ("https://mptenders.gov.in", [
        "https://mptenders.gov.in/nicgep/app?page=FrontEndLatestActiveTenders&service=page",
        "https://mptenders.gov.in/nicgep/app?page=FrontEndTendersByOrganisation&service=page",
    ]),
    "Uttarakhand Tenders (GePNIC)": ("https://uktenders.gov.in", [
        "https://uktenders.gov.in/nicgep/app?page=FrontEndLatestActiveTenders&service=page",
        "https://uktenders.gov.in/nicgep/app?page=FrontEndTendersByOrganisation&service=page",
    ]),
}
WORDS = ("bhopal", "dehradun", "nagar nigam", "municipal corporation", "smart city", "mudde")


def text_lines(raw: str) -> list[str]:
    body = re.sub(r"(?is)<(script|style).*?</\1>", " ", raw)
    body = re.sub(r"(?s)<[^>]+>", "\n", body)
    return [" ".join(html.unescape(l).split()) for l in body.splitlines() if l.strip()]


def main() -> int:
    f = HttpFetcher()
    for name, (base, urls) in SITES.items():
        print(f"\n=== {name}  {base}")
        try:
            r = f.get(base + "/robots.txt")
            robots = r.content.decode("utf-8", "replace") if r.status == 200 else ""
            print(f"robots.txt: HTTP {r.status}, {len(robots)} chars")
            for line in robots.splitlines()[:25]:
                if line.strip():
                    print(f"    {line.strip()[:150]}")
        except Exception as exc:
            print(f"robots.txt: NETWORK ERROR {type(exc).__name__}: {exc}")
            continue
        rp = urllib.robotparser.RobotFileParser()
        rp.parse(robots.splitlines())
        if r.status == 404:
            rp.allow_all = True
        for url in urls:
            print(f"\n  - {url}")
            if r.status != 404 and not rp.can_fetch(USER_AGENT, url):
                print("    robots.txt: REFUSED or unreadable, not fetched")
                continue
            try:
                resp = f.get(url)
            except Exception as exc:
                print(f"    FETCH FAILED {type(exc).__name__}: {exc}")
                continue
            raw = resp.content.decode("utf-8", "replace")
            lines = text_lines(raw)
            print(f"    HTTP {resp.status}, {len(resp.content)} bytes, {len(lines)} text lines, "
                  f"captcha={'captcha' in raw.lower()}, tables={raw.lower().count('<table')}, "
                  f"rows={raw.lower().count('<tr')}")
            hits = [l for l in lines if any(w in l.lower() for w in WORDS)]
            print(f"    lines mentioning Bhopal/Dehradun/municipal: {len(hits)}")
            for l in hits[:8]:
                print(f"      · {l[:180]}")
            for l in lines[:0]:
                pass
            if not hits:
                for l in lines[20:32]:
                    print(f"      ~ {l[:150]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
