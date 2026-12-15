"""Google News sitemaps of Hindi newspapers, kept to their Bhopal and Dehradun desks.

Each publisher files city stories under a city path in the web address (for example
/bhopal-news/ on Patrika). LIVABLE keeps an entry when its address is under one of
those city desks, or when its headline names Bhopal or Dehradun. Being filed under a
city desk only says which newsroom filed it: capital-city desks also carry state news,
so the place tag made from it is weak and says so (see tagging.py).

Checked live on 2026-12-15 (scripts/hindi_feed_probe.py, GitHub Actions run
49495725230): robots.txt allows these sitemaps for all bots. Dainik Bhaskar is left out
on purpose: its robots.txt blocks AI and research crawlers by name.

Stores headline, link and publication time only: article text stays with the publisher.
"""

from __future__ import annotations

from datetime import datetime
from typing import ClassVar
from urllib.parse import urlsplit

from defusedxml import ElementTree as ET

from livable.sources.base import DocumentCandidate

# (host, path prefix) -> city. Shared with tagging.py so filter and tag never disagree.
CITY_DESKS: dict[tuple[str, str], str] = {
    ("www.patrika.com", "/bhopal-news/"): "Bhopal",
    ("www.patrika.com", "/dehradun-news/"): "Dehradun",
    ("www.patrika.com", "/dehradun-2/"): "Dehradun",
    ("www.naidunia.com", "/madhya-pradesh/bhopal-"): "Bhopal",
    ("www.amarujala.com", "/madhya-pradesh/bhopal/"): "Bhopal",
    ("www.amarujala.com", "/dehradun/"): "Dehradun",
    ("www.amarujala.com", "/video/dehradun/"): "Dehradun",
    ("www.jagran.com", "/madhya-pradesh/bhopal-"): "Bhopal",
    ("www.jagran.com", "/uttarakhand/dehradun-city-"): "Dehradun",
}

CITY_HEADLINE_WORDS = ("bhopal", "भोपाल", "dehradun", "dehra dun", "देहरादून")


def city_desk(url: str) -> str | None:
    parts = urlsplit(url)
    for (host, prefix), city in CITY_DESKS.items():
        if parts.netloc == host and parts.path.startswith(prefix):
            return city
    return None


def _date(text: str | None) -> datetime | None:
    if not text or not text.strip():
        return None
    value = text.strip().replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        return None


class NewsSitemapAdapter:
    slug: ClassVar[str]
    url: ClassVar[str]
    publisher: ClassVar[str]

    def request_urls(self) -> list[str]:
        return [self.url]

    def parse(self, content: bytes) -> list[DocumentCandidate]:
        root = ET.fromstring(content)
        out: list[DocumentCandidate] = []
        for node in root.findall("{*}url"):
            loc = (node.findtext("{*}loc") or "").strip()
            news = node.find("{*}news")
            if not loc or news is None:
                continue
            title = " ".join((news.findtext("{*}title") or "").split())
            if not title:
                continue
            if city_desk(loc) is None and not any(w in title.lower() for w in CITY_HEADLINE_WORDS):
                continue
            pub = news.find("{*}publication")
            language = (pub.findtext("{*}language") if pub is not None else None) or "hi"
            name = (pub.findtext("{*}name") if pub is not None else None) or self.publisher
            out.append(
                DocumentCandidate(
                    url=loc,
                    title=title,
                    language=language.strip().lower()[:2] or "und",
                    published_at=_date(news.findtext("{*}publication_date")),
                    publisher=name.strip(),
                )
            )
        return out


class PatrikaAdapter(NewsSitemapAdapter):
    slug = "patrika-news-sitemap"
    url = "https://www.patrika.com/google-news-sitemap-v1.xml"
    publisher = "Patrika"


class NaiduniaAdapter(NewsSitemapAdapter):
    slug = "naidunia-news-sitemap"
    url = "https://www.naidunia.com/news-sitemap-nd.xml"
    publisher = "Naidunia"


class AmarUjalaAdapter(NewsSitemapAdapter):
    slug = "amarujala-news-sitemap"
    url = "https://www.amarujala.com/sitemap-news-v1.xml"
    publisher = "Amar Ujala"


class JagranAdapter(NewsSitemapAdapter):
    slug = "jagran-news-sitemap"
    url = "https://www.jagran.com/news-sitemap.xml"
    publisher = "Dainik Jagran"
