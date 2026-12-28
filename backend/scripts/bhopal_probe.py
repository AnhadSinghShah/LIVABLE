"""Which more Bhopal news sites may LIVABLE collect? Run through feed-probe.yml. Stores nothing.

Prints, per site: what robots.txt says about AI crawlers and about our own bot, and which
feeds or news sitemaps answer, with how many Bhopal entries. Also shows what broke Amar Ujala.
"""

import re

from livable.fetch import HttpFetcher, RobotsDisallowed, check_robots

SITES = {
    "https://www.mpbreakingnews.in": ("/feed/", "/category/bhopal/feed/", "/bhopal/feed/", "/news-sitemap.xml"),
    "https://navbharatlive.com": ("/feed", "/news-sitemap.xml", "/madhya-pradesh/bhopal/feed", "/rss"),
    "https://www.etvbharat.com": ("/news-sitemap.xml", "/hi/news-sitemap.xml"),
    "https://www.ibc24.in": ("/feed", "/news-sitemap.xml"),
    "https://bansalnews.com": ("/feed/", "/news-sitemap.xml"),
    "https://www.haribhoomi.com": ("/news-sitemap.xml", "/feed"),
    "https://www.peoplesupdate.com": ("/feed", "/news-sitemap.xml"),
    "https://zeenews.india.com": ("/hindi/news-sitemap.xml", "/hindi/india/madhya-pradesh-chhattisgarh.xml"),
    "https://hindi.news18.com": ("/commonfeeds/v1/hin/sitemap/google-news.xml", "/commonfeeds/v1/hin/rss/madhya-pradesh/bhopal.xml"),
    "https://timesofindia.indiatimes.com": ("/rssfeeds/10504809.cms", "/sitemap/today"),
    "https://mp.punjabkesari.in": ("/news-sitemap.xml", "/rss"),
    "https://www.livehindustan.com": ("/news-sitemap.xml",),
}
AI = r"(?i)(claudebot|anthropic-ai|gptbot|ccbot|claude-web|google-extended)"
f = HttpFetcher()


def show(url: str) -> None:
    try:
        check_robots(f, url)
        r = f.get(url)
    except RobotsDisallowed as e:
        print(f"   {url}: ROBOTS SAYS NO ({e})")
        return
    except Exception as e:
        print(f"   {url}: {type(e).__name__}")
        return
    body = r.content.decode("utf-8", "replace")
    items = re.findall(r"(?s)<(?:item|url|sitemap)[\s>].*?</(?:item|url|sitemap)>", body)
    hits = [i for i in items if re.search(r"(?i)bhopal|भोपाल", i)]
    print(f"   {url}: HTTP {r.status} {len(r.content)} bytes, {len(items)} entries, {len(hits)} name Bhopal, news={'<news:' in body}")
    for i in hits[:3]:
        print("      ", re.sub(r"\s+", " ", i)[:420])


for site, paths in SITES.items():
    print(f"\n=== {site}")
    try:
        r = f.get(site + "/robots.txt")
    except Exception as e:
        print("  robots.txt:", type(e).__name__)
        continue
    text = r.content.decode("utf-8", "replace")
    print(f"  robots.txt HTTP {r.status}")
    lines = [x.strip() for x in text.splitlines()] if r.status == 200 else []
    for n, line in enumerate(lines):
        if re.search(r"(?i)^user-agent", line) and re.search(AI, line):
            print("   AI:", " | ".join(x for x in lines[n:n + 4] if x))
    maps = [x.split(":", 1)[1].strip() for x in lines if x.lower().startswith("sitemap:")]
    print("   sitemaps:", maps[:12])
    for url in dict.fromkeys([site + p for p in paths] + [m for m in maps if "news" in m.rsplit("/", 1)[-1].lower()][:4]):
        show(url)

r = f.get("https://www.amarujala.com/sitemap-news-v1.xml")
bad = re.findall(rb".{0,40}[\x00-\x08\x0b\x0c\x0e-\x1f].{0,20}|.{0,40}&(?!#|amp;|lt;|gt;|quot;|apos;).{0,20}", r.content)
print("\nAmar Ujala broken places now:", len(bad), bad[:5])

print("\nWhat the adapters keep:")
from livable.sources import ADAPTERS  # noqa: E402

for slug in ("mpbreakingnews-news-sitemap", "navbharatlive-news-sitemap", "ibc24-news-sitemap"):
    a = ADAPTERS[slug]()
    docs = a.parse(f.get(a.url).content)
    print(f"  {slug}: {len(docs)} kept")
    for d in docs[:200]:
        if "मेट्रो" in d.title or "पिलर" in d.title:
            print("     METRO:", d.published_at, d.publisher, d.title)
