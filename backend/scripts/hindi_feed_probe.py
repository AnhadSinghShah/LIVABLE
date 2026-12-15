"""Live probe for Hindi (and Dehradun) newspaper feeds. Needs internet, no database.

Usage (from backend/):  python scripts/hindi_feed_probe.py

For each publisher it prints:
  * the robots.txt rules that apply to every bot (User-agent: *), any rules naming
    AI or research crawlers, and the sitemaps the site itself declares;
  * for each declared news sitemap and each candidate RSS address: whether robots.txt
    lets LIVABLE fetch it, the HTTP status, how many entries it holds, how many
    mention Bhopal or Dehradun, and a few sample entries.

It only reads what robots.txt allows, fetches at most a handful of URLs per site,
and stores nothing. Candidate RSS addresses are guesses and are labelled as such.
"""

from __future__ import annotations

import re
import sys
import urllib.robotparser
from urllib.parse import urlparse

from livable.fetch import USER_AGENT, HttpFetcher

PUBLISHERS = {
    "Dainik Bhaskar": ("https://www.bhaskar.com", []),
    "Patrika": ("https://www.patrika.com", []),
    "Naidunia": ("https://www.naidunia.com", []),
    "Amar Ujala": ("https://www.amarujala.com", []),
    "Dainik Jagran": ("https://www.jagran.com", []),
    "Garhwal Post": ("https://garhwalpost.in", ["https://garhwalpost.in/feed/"]),
    "Hindustan": ("https://www.livehindustan.com", []),
    "Free Press Journal": ("https://www.freepressjournal.in", []),
    "Hindustan Times": ("https://www.hindustantimes.com", []),
    "Times of India": ("https://timesofindia.indiatimes.com", []),
    "The Hindu": ("https://www.thehindu.com", []),
    "Indian Express": ("https://indianexpress.com", []),
    "Deccan Herald": ("https://www.deccanherald.com", []),
    "Mid-day": ("https://www.mid-day.com", []),
    "Loksatta (Marathi)": ("https://www.loksatta.com", []),
    "Prajavani (Kannada)": ("https://www.prajavani.net", []),
}

CITY_WORDS = {
    "Bhopal": ("bhopal", "भोपाल"),
    "Dehradun": ("dehradun", "देहरादून", "doon"),
    "Delhi": ("delhi", "दिल्ली"),
    "Mumbai": ("mumbai", "मुंबई", "मुंबई"),
    "Bengaluru": ("bengaluru", "bangalore", "बेंगलुरु", "ಬೆಂಗಳೂರು"),
}
AI_BOT_WORDS = ("gpt", "claude", "anthropic", "ccbot", "perplexity", "cohere", "google-extended", "bytespider", "-ai")
MAX_FETCHES_PER_SITE = 6


def robots_summary(text: str) -> tuple[list[str], list[str], list[str]]:
    """Return (rules for *, groups naming other bots, sitemap lines)."""
    star_rules: list[str] = []
    named: list[str] = []
    sitemaps: list[str] = []
    agents: list[str] = []
    in_rules = False
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        key, value = (part.strip() for part in line.split(":", 1))
        key = key.lower()
        if key == "sitemap":
            sitemaps.append(value)
            continue
        if key == "user-agent":
            if in_rules:
                agents = []
                in_rules = False
            agents.append(value)
            continue
        in_rules = True
        if "*" in agents:
            star_rules.append(f"{key}: {value}")
        for agent in agents:
            if agent != "*" and any(w in agent.lower() for w in AI_BOT_WORDS):
                named.append(f"[{agent}] {key}: {value}")
    return star_rules, named, sitemaps


def entries(xml: str) -> tuple[str, list[str]]:
    if "<sitemapindex" in xml:
        return "sitemap index", re.findall(r"<loc>\s*(.*?)\s*</loc>", xml)
    if "<urlset" in xml:
        titles = re.findall(r"<news:title>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</news:title>", xml, re.S)
        return ("news sitemap" if titles else "sitemap"), titles or re.findall(r"<loc>\s*(.*?)\s*</loc>", xml)
    if "<rss" in xml or "<feed" in xml:
        titles = re.findall(r"<title>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</title>", xml, re.S)
        return "rss/atom", titles[1:]
    return "not a feed", []


def city_counts(items: list[str]) -> str:
    out = []
    for city, words in CITY_WORDS.items():
        n = sum(1 for it in items if any(w in it.lower() for w in words))
        out.append(f"{city} {n}")
    return ", ".join(out)


def probe_url(fetcher: HttpFetcher, rp: urllib.robotparser.RobotFileParser, url: str, label: str) -> list[str]:
    allowed = rp.can_fetch(USER_AGENT, url)
    print(f"\n  - {url}  ({label})")
    if not allowed:
        print("    robots.txt: REFUSED for LIVABLE, not fetched")
        return []
    try:
        resp = fetcher.get(url)
    except Exception as exc:  # report and move on
        print(f"    FETCH FAILED: {type(exc).__name__}: {exc}")
        return []
    text = resp.content.decode("utf-8", errors="replace")
    kind, items = entries(text)
    print(f"    HTTP {resp.status}, {len(resp.content)} bytes, {kind}, {len(items)} entries; mentions: {city_counts(items)}")
    for it in items[:4]:
        print(f"      · {it[:140]}")
    locs = re.findall(r"<loc>\s*(.*?)\s*</loc>", text)
    if kind != "sitemap index" and locs:
        print(f"    web addresses mentioning: {city_counts(locs)}")
        for city, words in CITY_WORDS.items():
            for loc in [u for u in locs if any(w in u.lower() for w in words[:1])][:2]:
                print(f"      {city} address · {loc[:160]}")
    return items if kind == "sitemap index" else []


def main() -> int:
    fetcher = HttpFetcher()
    for name, (base, rss_guesses) in PUBLISHERS.items():
        print(f"\n=== {name}  {base}")
        robots_url = base + "/robots.txt"
        try:
            resp = fetcher.get(robots_url)
        except Exception as exc:
            print(f"robots.txt: NETWORK ERROR ({type(exc).__name__}: {exc}); treated as refusal")
            continue
        if resp.status != 200:
            print(f"robots.txt: HTTP {resp.status}; treated as refusal")
            continue
        text = resp.content.decode("utf-8", errors="replace")
        star, named, sitemaps = robots_summary(text)
        print(f"robots.txt rules for all bots ({len(star)}): " + "; ".join(star[:20]))
        if named:
            print(f"rules naming AI crawlers ({len(named)}): " + "; ".join(named[:15]))
        print(f"declared sitemaps ({len(sitemaps)}):")
        for s in sitemaps:
            print(f"    {s}")
        rp = urllib.robotparser.RobotFileParser()
        rp.parse(text.splitlines())

        fetched = 0
        news_maps = [s for s in sitemaps if "news" in s.lower()] or sitemaps[:1]
        queue = [(s, "declared in robots.txt") for s in news_maps[:3]]
        queue += [(g, "guessed RSS address") for g in rss_guesses]
        while queue and fetched < MAX_FETCHES_PER_SITE:
            url, label = queue.pop(0)
            fetched += 1
            children = probe_url(fetcher, rp, url, label)
            host = urlparse(base).netloc
            picks = [c for c in children if any(w in c.lower() for w in ("bhopal", "dehradun", "delhi", "mumbai", "bengaluru", "bangalore"))]
            picks += [c for c in children if "news" in c.lower() and c not in picks]
            for c in picks[:2]:
                if urlparse(c).netloc.endswith(host.removeprefix("www.")):
                    queue.append((c, "child of sitemap index"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
