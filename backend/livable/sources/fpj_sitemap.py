"""Free Press Journal Google News sitemap. Keeps articles in FPJ's /bhopal/ and /mumbai/ sections.

FPJ's Bhopal section is its Madhya Pradesh desk: the first live test (2026-12-14) found
stories from Chhatarpur and other districts in it. Being in this section says nothing
about where a story happened; places are decided later, at the geotagging step, from
the words of the story itself.

Stores title, link and publication time only: article text stays with the publisher.
"""

from __future__ import annotations

from datetime import datetime
from urllib.parse import urlsplit

from defusedxml import ElementTree as ET

from livable.sources.base import DocumentCandidate

NS = {
    "sm": "http://www.sitemaps.org/schemas/sitemap/0.9",
    "news": "http://www.google.com/schemas/sitemap-news/0.9",
}


class FpjSitemapAdapter:
    slug = "fpj-news-sitemap"
    url = "https://www.freepressjournal.in/news-sitemap.xml"
    # /mumbai/ is FPJ's home desk (it also carries Thane, Navi Mumbai and other
    # Maharashtra news), kept since Mumbai was added on 2026-12-15.
    section_prefixes = ("/bhopal/", "/mumbai/")

    def request_urls(self) -> list[str]:
        return [self.url]

    def parse(self, content: bytes) -> list[DocumentCandidate]:
        root = ET.fromstring(content)
        out: list[DocumentCandidate] = []
        for node in root.findall("sm:url", NS):
            loc = (node.findtext("sm:loc", default="", namespaces=NS) or "").strip()
            if not urlsplit(loc).path.startswith(self.section_prefixes):
                continue
            news = node.find("news:news", NS)
            if news is None:
                continue
            title = (news.findtext("news:title", default="", namespaces=NS) or "").strip()
            if not title:
                continue
            published = news.findtext("news:publication_date", default=None, namespaces=NS)
            language = news.findtext("news:publication/news:language", default="", namespaces=NS)
            publisher = news.findtext("news:publication/news:name", default=None, namespaces=NS)
            out.append(
                DocumentCandidate(
                    url=loc,
                    title=title,
                    language=(language or "und").strip().lower()[:2] or "und",
                    published_at=datetime.fromisoformat(published.strip()) if published else None,
                    publisher=(publisher or "Free Press Journal").strip(),
                )
            )
        return out
