"""Live probe for more Bhopal and Dehradun outlets, for the story radar. Needs internet, no database.

Usage (from backend/):  python scripts/radar_feed_probe.py
Same rules as hindi_feed_probe.py: reads robots.txt first, fetches only what it allows, stores nothing.
Prints one block per site: rules for AI crawlers, and for each feed how many entries name each city.
"""

from __future__ import annotations

import re
import sys
import urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

import httpx
from hindi_feed_probe import entries, robots_summary

from livable.fetch import USER_AGENT

SITES = """
www.livehindustan.com navbharattimes.indiatimes.com timesofindia.indiatimes.com hindi.news18.com zeenews.india.com www.abplive.com www.aajtak.in
www.ndtv.com ndtv.in mpcg.ndtv.in www.etvbharat.com www.dailypioneer.com www.tribuneindia.com www.dainiktribuneonline.com www.thestatesman.com
www.newindianexpress.com www.haribhoomi.com lalluram.com www.ibc24.in www.punjabkesari.in mp.punjabkesari.in uttarakhand.punjabkesari.in
www.prabhatkhabar.com www.deshbandhu.co.in www.peoplesupdate.com www.bhopalsamachar.com www.agniban.com navbharatlive.com enavabharat.com
www.rajexpress.com www.devdiscourse.com theprint.in www.newsdrum.in www.aninews.in www.indiatvnews.com www.lokmatnews.in www.lokmattimes.com
www.pioneeredge.in garhwalpost.in doonited.in avikaluttarakhand.com www.uttarakhandnewsnetwork.com www.shahtimesnews.com devbhoomimedia.com
www.theweek.in thehawk.in www.bhaskarhindi.com www.swadeshnews.in swadeshjyoti.com www.ibtimes.co.in www.outlookindia.com www.firstindia.co.in
www.dynamitenews.com hindi.oneindia.com www.dailyhunt.in www.uniindia.com www.jansatta.com www.india.com www.republicbharat.com
www.mpinfo.org mpinfo.org uttarainformation.gov.in www.pib.gov.in mausam.imd.gov.in
""".split()
GUESSES = ("/feed/", "/rss", "/news-sitemap.xml", "/sitemap-news.xml", "/google-news-sitemap.xml", "/sitemap/news.xml", "/news-sitemap-content.xml")
CITY = {"Bhopal": r"bhopal|भोपाल", "Dehradun": r"dehradun|देहरादून|\bdoon\b|दून"}


def counts(items: list[str]) -> str:
    return " ".join(f"{c}={sum(bool(re.search(rx, i, re.I)) for i in items)}" for c, rx in CITY.items())


def probe(host: str) -> str:
    out = [f"\n=== {host}"]
    base = f"https://{host}"
    with httpx.Client(headers={"User-Agent": USER_AGENT}, timeout=15, follow_redirects=True) as c:
        try:
            r = c.get(base + "/robots.txt")
        except httpx.HTTPError as exc:
            return out[0] + f"\n  robots: {type(exc).__name__}, treated as refusal"
        if r.status_code not in (200, 404):
            return out[0] + f"\n  robots: HTTP {r.status_code}, treated as refusal"
        text = r.text if r.status_code == 200 else ""
        star, named, maps = robots_summary(text)
        out.append(f"  robots HTTP {r.status_code}; for all: {'; '.join(star[:12])[:400]}")
        if named:
            out.append(f"  AI crawlers: {'; '.join(named)[:500]}")
        rp = urllib.robotparser.RobotFileParser()
        rp.parse(text.splitlines())
        refused = [ua for ua in (USER_AGENT, "GPTBot", "ClaudeBot", "CCBot") if not rp.can_fetch(ua, base + "/news/x")]
        if refused:
            return "\n".join([*out, f"  LEFT OUT: robots.txt refuses {', '.join(refused)}"])
        news = [m for m in maps if "news" in m.lower()]
        queue = [*news[:4], *[m for m in maps if m not in news][:2], *(base + g for g in GUESSES)]
        seen: set[str] = set()
        good = 0
        while queue and len(seen) < 14 and good < 4:
            url = queue.pop(0)
            if url in seen or not urlparse(url).netloc or not rp.can_fetch(USER_AGENT, url):
                continue
            seen.add(url)
            try:
                r = c.get(url)
            except httpx.HTTPError as exc:
                out.append(f"  {url}: {type(exc).__name__}")
                continue
            kind, items = entries(r.text)
            if r.status_code != 200 or kind == "not a feed":
                if url in maps:
                    out.append(f"  {url}: HTTP {r.status_code}, {kind}")
                continue
            if kind == "sitemap index":
                kids = [i for i in items if re.search(r"news|today|latest|madhya|bhopal|uttarakhand|dehradun", i, re.I)]
                out.append(f"  {url}: index of {len(items)}, e.g. {kids[:3] or items[:3]}")
                queue = kids[:3] + queue
                continue
            good += 1
            locs = re.findall(r"<loc>\s*(.*?)\s*</loc>|<link>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</link>", r.text)
            locs = [a or b for a, b in locs]
            dates = re.findall(r"<(?:news:publication_date|pubDate|lastmod)>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</", r.text)
            out.append(f"  {url}: {kind}, {len(items)} entries, titles {counts(items)}, links {counts(locs)}, newest {max(dates, default='?')[:35]} first {(dates or ['?'])[0][:35]}")
            for rx in CITY.values():
                out += [f"      · {i[:150]}" for i in [*(x for x in items if re.search(rx, x, re.I)), *(x for x in locs if re.search(rx, x, re.I))][:3]]
    return "\n".join(out)


def main() -> int:
    with ThreadPoolExecutor(16) as pool:
        for block in pool.map(probe, SITES):
            print(block, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
