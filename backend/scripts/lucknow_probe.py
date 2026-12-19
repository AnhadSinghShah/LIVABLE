"""One-off probe for Lucknow sources (2026-12-19). Stores nothing.

Prints which city-desk folders each already-collected publisher files Lucknow stories
under, and whether OpenAQ lists reference stations near Lucknow.
"""
import os
import re
import sys

from livable.fetch import HttpFetcher

f = HttpFetcher()
for host in ("https://www.hindustantimes.com", "https://www.patrika.com",
             "https://www.jagran.com", "https://www.amarujala.com"):
    text = f.get(host + "/robots.txt").content.decode("utf-8", "replace")
    groups = re.split(r"(?im)^(?=user-agent:)", text)
    ai = [g.strip().replace("\n", " | ")[:160] for g in groups
          if re.search(r"(?i)user-agent:\s*(claudebot|anthropic-ai|gptbot|ccbot|claude-web|\*)", g)]
    print(f"\n{host}: groups for * or AI crawlers: {len(ai)}")
    for g in ai[:6]:
        print("   ", g)
for url in ("https://www.hindustantimes.com/sitemap/news.xml", "https://www.patrika.com/google-news-sitemap-v1.xml",
            "https://www.jagran.com/news-sitemap.xml", "https://www.amarujala.com/sitemap-news-v1.xml"):
    r = f.get(url)
    body = r.content.decode("utf-8", "replace")
    locs = re.findall(r"<loc>\s*(?:<!\[CDATA\[)?\s*(.*?)\s*(?:\]\]>)?\s*</loc>", body)
    hits = [u for u in locs if "lucknow" in u.lower()]
    folders = sorted({re.sub(r"^https?://[^/]+", "", u).rsplit("/", 1)[0][:60] for u in hits})
    print(f"\n{url}: HTTP {r.status}, {len(locs)} locs, lucknow urls {len(hits)}; folders: {folders[:10]}")
    for u in hits[:3]:
        print("   ", u)
key = os.environ.get("OPENAQ_API_KEY")
if key:
    r = f.get("https://api.openaq.org/v3/locations?coordinates=26.8467,80.9462&radius=25000&limit=100&monitor=true",
              headers={"X-API-Key": key})
    body = r.content.decode("utf-8", "replace")
    names = re.findall(r'"name":\s*"([^"]+)"', body)
    print(f"\nOpenAQ near Lucknow: HTTP {r.status}; names: {names[:40]}")
sys.exit(0)
