"""Check whether the publishers behind the website's "City in numbers" figures have
released anything newer than what frontend/city-numbers.js holds.

It never changes the figures. A person reads each new release and copies the numbers
by hand (see the rules at the top of frontend/city-numbers.js). When something new is found,
it prints a line per release and, on GitHub Actions, writes them to $GITHUB_OUTPUT so the
workflow can open an issue.

Standard library only. Run: python backend/scripts/check_stat_releases.py
"""
from __future__ import annotations

import datetime
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from snapshot import ask  # noqa: E402

# What frontend/city-numbers.js was last updated from. Bump these when you add a release.
LATEST_READ = {
    "mumbai_police_pdf": 114,   # Cstat/114.pdf = October 2026
    "ncrb_edition": 2024,       # Crime in India 2024
    "gfw_year": 2025,           # tree cover loss data through 2025
    "bhopal_press": "2026-12-19",  # day of the last Bhopal police figures copied from a newspaper
    "bhopal_money": "2026-12-29",  # day the Public money card (bmc-budget-vs-collection in frontend/reel-cards.js) was last checked
}

UA = "LIVABLE-release-check/1.0 (public-interest city data project)"


def get(url: str, method: str = "GET") -> tuple[int, str]:
    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            body = r.read().decode("utf-8", "replace") if method == "GET" else ""
            return r.status, body
    except urllib.error.HTTPError as e:
        return e.code, ""
    except (urllib.error.URLError, OSError):
        return 0, ""  # could not connect


def mumbai() -> tuple[str | None, str | None]:
    url = "https://mumbaipolice.gov.in/CrimeStatistics"
    status, html = get(url)
    if status != 200:
        return None, f"Mumbai Police page could not be read (HTTP {status or 'no connection'})"
    nums = [int(n) for n in re.findall(r"files/Cstat/(\d+)\.pdf", html)]
    if not nums:
        return None, "Mumbai Police page has no report links (layout changed?)"
    top = max(nums)
    if top > LATEST_READ["mumbai_police_pdf"]:
        return (f"Mumbai Police: new monthly crime report(s) up to "
                f"https://mumbaipolice.gov.in/files/Cstat/{top}.pdf "
                f"(we last read Cstat/{LATEST_READ['mumbai_police_pdf']}.pdf)"), None
    return None, None


def ncrb() -> tuple[str | None, str | None]:
    nxt = LATEST_READ["ncrb_edition"] + 1
    for url in ("https://www.ncrb.gov.in/", "https://www.ncrb.mha.gov.in/"):
        status, html = get(url)
        if status == 200:
            if re.search(rf"Crime\s*in\s*India\s*[-–]?\s*{nxt}", html, re.I):
                return f"NCRB: 'Crime in India {nxt}' appears on {url}", None
            return None, None
    return None, "NCRB site could not be reached"


def gfw() -> tuple[str | None, str | None]:
    nxt = LATEST_READ["gfw_year"] + 1
    url = f"https://gfw2-data.s3.amazonaws.com/country-pages/country_stats/download/{nxt}/IND.xlsx"
    status, _ = get(url, method="HEAD")
    if status == 200:
        return f"Global Forest Watch: tree cover loss data for {nxt} is out: {url}", None
    return None, None


def bhopal_press() -> tuple[str | None, str | None]:
    """Bhopal police publish no regular figures, so watch the collected headlines for a newspaper printing new ones."""
    since = datetime.date.fromisoformat(LATEST_READ["bhopal_press"]) + datetime.timedelta(days=1)
    words = '"crime rate" or "crimes surge" or "crime graph" or "crime figures" or "crime data" or "crime records" or "crime statistics" or "अपराध के आंकड़े" or "अपराधों के आंकड़े" or "अपराध का ग्राफ"'
    try:
        rows = ask("rpc/search_documents", q=words, city="Bhopal", date_from=since.isoformat(), lim=5)
    except (OSError, ValueError) as e:
        return None, f"LIVABLE's own news search could not be read ({type(e).__name__})"
    return ("Bhopal: a newspaper may have printed new police figures: " + "; ".join(f"{r['title']} ({r['publisher']}) {r['url']}" for r in rows) if rows else None), None


def bhopal_money() -> tuple[str | None, str | None]:
    """The corporation publishes no running total of its tax income, so watch the collected headlines for one."""
    since = datetime.date.fromisoformat(LATEST_READ["bhopal_money"]) + datetime.timedelta(days=1)
    words = '"property tax" or "tax collection" or "revenue collection" or "bmc revenue" or "bmc budget" or "corporation budget" or "संपत्ति कर" or "प्रॉपर्टी टैक्स" or "राजस्व वसूली" or "टैक्स वसूली" or "निगम का बजट" or "निगम बजट"'
    try:
        rows = ask("rpc/search_documents", q=words, city="Bhopal", date_from=since.isoformat(), lim=5)
    except (OSError, ValueError) as e:
        return None, f"LIVABLE's own news search could not be read for city money ({type(e).__name__})"
    return ("Bhopal public money: a newspaper may have printed a new figure for the card in frontend/reel-cards.js: " + "; ".join(f"{r['title']} ({r['publisher']}) {r['url']}" for r in rows) if rows else None), None


def followups(today: str | None = None) -> tuple[str | None, str | None]:
    """Still open items whose own `check` day has come (frontend/reel-cards.js)."""
    text = (Path(__file__).resolve().parents[2] / "frontend/reel-cards.js").read_text(encoding="utf-8")
    today = today or datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date().isoformat()
    due = [f"{i} ({d})" for i, d in re.findall(r"id:'([^']+)'(?:(?!\bid:').)*?\bcheck:'(\d{4}-\d\d-\d\d)'", text, re.S) if d <= today]
    return (f"Still open items to check again in frontend/reel-cards.js: {', '.join(due)}" if due else None), None


def main() -> int:
    found, problems = [], []
    for check in (mumbai, ncrb, gfw, bhopal_press, bhopal_money, followups):
        new, problem = check()
        if new:
            found.append(new)
        if problem:
            problems.append(problem)
    for line in found:
        print("NEW:", line)
    for line in problems:
        print("COULD NOT CHECK:", line)
    if not found:
        print("Nothing new.")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"found={'yes' if found else 'no'}\n")
            f.write("report<<EOF\n" + "\n".join(f"- {x}" for x in found + [f"(could not check) {p}" for p in problems]) + "\nEOF\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
