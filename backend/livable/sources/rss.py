"""RSS feeds of local newspapers. Stores headline, link and publication time only.

Garhwal Post (Dehradun, English) was checked live on 2026-12-15: robots.txt blocks only
/wp-admin/ and the WordPress feed at /feed/ answers with the latest 10 stories. It is a
Dehradun paper covering Uttarakhand, so every item is kept; place tags still come only
from the headline (tagging.py).
Pioneer Edge (Dehradun, English), 2026-12-24: the same, with a crawl delay of 20 seconds.
"""

from __future__ import annotations

from datetime import datetime
from email.utils import parsedate_to_datetime
from typing import ClassVar

from defusedxml import ElementTree as ET

from livable.sources.base import DocumentCandidate


def _date(text: str | None) -> datetime | None:
    if not text:
        return None
    try:
        return parsedate_to_datetime(text.strip())
    except (TypeError, ValueError):
        return None


class RssAdapter:
    slug: ClassVar[str]
    url: ClassVar[str]
    publisher: ClassVar[str]
    language: ClassVar[str]

    def request_urls(self) -> list[str]:
        return [self.url]

    def parse(self, content: bytes) -> list[DocumentCandidate]:
        root = ET.fromstring(content)
        out: list[DocumentCandidate] = []
        for item in root.iter("item"):
            title = " ".join((item.findtext("title") or "").split())
            link = (item.findtext("link") or "").strip()
            if not title or not link.startswith("http"):
                continue
            out.append(
                DocumentCandidate(
                    url=link,
                    title=title,
                    language=self.language,
                    published_at=_date(item.findtext("pubDate")),
                    publisher=self.publisher,
                )
            )
        return out


class GarhwalPostAdapter(RssAdapter):
    slug = "garhwalpost-rss"
    url = "https://garhwalpost.in/feed/"
    publisher = "Garhwal Post"
    language = "en"


class PioneerEdgeAdapter(RssAdapter):
    slug = "pioneeredge-rss"
    url = "https://www.pioneeredge.in/feed/"
    publisher = "Pioneer Edge"
    language = "en"
