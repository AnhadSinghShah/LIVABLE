"""Google News sitemaps of Hindi newspapers, kept to their Bhopal and Dehradun desks.

Each publisher files city stories under a city path in the web address (for example
/bhopal-news/ on Patrika). LIVABLE keeps an entry when its address is under one of
those city desks, or when its headline names Bhopal or Dehradun. Being filed under a
city desk only says which newsroom filed it: capital-city desks also carry state news,
so the place tag made from it is weak and says so (see tagging.py).

Checked live on 2026-12-15 (scripts/hindi_feed_probe.py, GitHub Actions run
49495725230): robots.txt allows these sitemaps for all bots. Dainik Bhaskar is left out
on purpose: its robots.txt blocks AI and research crawlers by name.

Delhi, Mumbai and Bengaluru added 2026-12-15 (scripts/metro_probe.py): Hindustan Times
has no robots.txt rules naming AI crawlers. Left out because their robots.txt blocks AI
crawlers by name: The Hindu, Deccan Herald, Prajavani. Refused robots.txt (HTTP 403):
Indian Express, Loksatta. Mid-day's sitemap answered HTTP 500.

Stores headline, link and publication time only: article text stays with the publisher.
"""

from __future__ import annotations

import html
import re
from datetime import datetime
from typing import ClassVar
from urllib.parse import urlsplit

from defusedxml import ElementTree as ET

from livable.citywords import CITY_NAMES, mentions_a_city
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
    ("www.jagran.com", "/delhi/"): "Delhi",
    ("www.amarujala.com", "/delhi/"): "Delhi",
    ("www.hindustantimes.com", "/cities/delhi-news/"): "Delhi",
    ("www.hindustantimes.com", "/cities/mumbai-news/"): "Mumbai",
    ("www.hindustantimes.com", "/cities/bengaluru-news/"): "Bengaluru",
    # Lucknow added 2026-12-19 (scripts/lucknow_probe.py). A capital-city desk also files state news.
    ("www.hindustantimes.com", "/cities/lucknow-news/"): "Lucknow",
    ("www.patrika.com", "/lucknow-news/"): "Lucknow",
    ("www.jagran.com", "/uttar-pradesh/lucknow-city-"): "Lucknow",
    ("www.amarujala.com", "/lucknow/"): "Lucknow",
    # Bhopal and Dehradun, added 2026-12-24 (scripts/radar_feed_probe.py).
    ("navbharattimes.indiatimes.com", "/state/madhya-pradesh/bhopal/"): "Bhopal",
    ("navbharattimes.indiatimes.com", "/state/uttarakhand/dehradun/"): "Dehradun",
    ("timesofindia.indiatimes.com", "/city/bhopal/"): "Bhopal",
    ("timesofindia.indiatimes.com", "/city/dehradun/"): "Dehradun",
    ("www.livehindustan.com", "/madhya-pradesh/bhopal/"): "Bhopal",
    ("www.livehindustan.com", "/uttarakhand/dehradun/"): "Dehradun",
    ("www.ibc24.in", "/madhya-pradesh/bhopal/"): "Bhopal",
    ("navbharatlive.com", "/madhya-pradesh/bhopal/"): "Bhopal",
    # No desk of their own: the address starts with the city the story is about.
    ("rajexpress.com", "/madhya-pradesh-news/bhopal-"): "Bhopal",
    ("lalluram.com", "/bhopal-"): "Bhopal",
    ("lalluram.com", "/dehradun-"): "Dehradun",
    ("www.livehindustan.com", "/uttarakhand/dehradun-"): "Dehradun",
}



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
    names: ClassVar[tuple[str, ...]] = CITY_NAMES  # outside a city desk, a headline must have one of these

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
            # Some publishers put HTML in headlines (Hindustan Times, live 2026-12-15).
            title = html.unescape(re.sub(r"<[^>]*>", " ", news.findtext("{*}title") or ""))
            title = " ".join(title.split())
            if not title:
                continue
            if city_desk(loc) is None and not mentions_a_city(title, self.names):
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


class HindustanTimesAdapter(NewsSitemapAdapter):
    slug = "hindustantimes-news-sitemap"
    url = "https://www.hindustantimes.com/sitemap/news.xml"
    publisher = "Hindustan Times"


class JagranAdapter(NewsSitemapAdapter):
    slug = "jagran-news-sitemap"
    url = "https://www.jagran.com/news-sitemap.xml"
    publisher = "Dainik Jagran"


class _TwoCities(NewsSitemapAdapter):
    """Added 2026-12-24 so that Bhopal and Dehradun stories can be compared across more owners."""

    names = ("Bhopal", "भोपाल", "Dehradun", "Dehra Dun", "देहरादून")


class NavbharatTimesAdapter(_TwoCities):
    slug = "navbharattimes-news-sitemap"
    url = "https://navbharattimes.indiatimes.com/staticsitemap/nbt/news/sitemap-48hours.xml"
    publisher = "Navbharat Times"


class TimesOfIndiaAdapter(_TwoCities):
    slug = "timesofindia-news-sitemap"
    url = "https://timesofindia.indiatimes.com/staticsitemap/toi/news/sitemap-today-1.xml"
    publisher = "Times of India"


class LiveHindustanAdapter(_TwoCities):
    slug = "livehindustan-news-sitemap"
    url = "https://www.livehindustan.com/news-sitemap.xml"
    publisher = "Hindustan"


class AajTakAdapter(_TwoCities):
    slug = "aajtak-news-sitemap"
    url = "https://www.aajtak.in/rssfeeds/news-sitemap.xml"
    publisher = "Aaj Tak"


class LalluramAdapter(_TwoCities):
    slug = "lalluram-news-sitemap"
    url = "https://lalluram.com/sitemaps/news.xml"
    publisher = "Lalluram"


class Ibc24Adapter(_TwoCities):
    slug = "ibc24-news-sitemap"
    url = "https://www.ibc24.in/news-sitemap.xml"
    publisher = "IBC24"


class NavbharatLiveAdapter(_TwoCities):
    slug = "navbharatlive-news-sitemap"
    url = "https://navbharatlive.com/news_sitemap.xml"
    publisher = "Navbharat Live"


class RajExpressAdapter(_TwoCities):
    slug = "rajexpress-news-sitemap"
    url = "https://rajexpress.com/news_sitemap.xml"
    publisher = "Raj Express"
