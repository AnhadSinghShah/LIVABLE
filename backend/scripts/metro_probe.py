"""One-off probe for Delhi/Mumbai/Bengaluru sources. Stores nothing."""
import re
import sys

from livable.fetch import HttpFetcher

f = HttpFetcher()
for host in ("https://www.hindustantimes.com", "https://timesofindia.indiatimes.com",
             "https://www.jagran.com", "https://www.amarujala.com"):
    text = f.get(host + "/robots.txt").content.decode("utf-8", "replace")
    groups = re.split(r"(?im)^(?=user-agent:)", text)
    ai = [g.strip().replace("\n", " | ")[:160] for g in groups
          if re.search(r"(?i)user-agent:\s*(claudebot|anthropic-ai|gptbot|ccbot|claude-web)", g)]
    print(f"\n{host}: groups naming AI crawlers: {len(ai)}")
    for g in ai[:6]:
        print("   ", g)
for url in ("https://timesofindia.indiatimes.com/sitemap/today",
            "https://www.jagran.com/news-sitemap.xml", "https://www.amarujala.com/sitemap-news-v1.xml"):
    r = f.get(url)
    body = r.content.decode("utf-8", "replace")
    locs = re.findall(r"<loc>\s*(?:<!\[CDATA\[)?\s*(.*?)\s*(?:\]\]>)?\s*</loc>", body)
    print(f"\n{url}: HTTP {r.status}, {len(r.content)} bytes, {len(locs)} locs, news:title={'<news:title' in body}")
    for city in ("delhi", "mumbai", "bengaluru", "bangalore"):
        paths = sorted({re.sub(r"^https?://[^/]+", "", u).rsplit("/", 1)[0][:60] for u in locs if city in u.lower()})
        print(f"  {city}: {sum(city in u.lower() for u in locs)} urls; folders: {paths[:6]}")
sys.exit(0)
