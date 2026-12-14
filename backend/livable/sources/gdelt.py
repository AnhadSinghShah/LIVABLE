"""GDELT DOC 2.0 article list, used to discover reports from many outlets.

GDELT's 'seendate' is when GDELT saw the article, not when it was published, so it is
stored as source_seen_at and published_at is left empty.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from urllib.parse import urlencode, urlsplit

from livable.sources.base import DocumentCandidate

LANGUAGES = {"english": "en", "hindi": "hi"}


class GdeltDocAdapter:
    slug = "gdelt-doc"
    endpoint = "https://api.gdeltproject.org/api/v2/doc/doc"

    def __init__(self, city_terms: tuple[str, ...] = ("Bhopal",), timespan: str = "1d") -> None:
        self.city_terms = city_terms
        self.timespan = timespan

    def request_urls(self) -> list[str]:
        terms = " OR ".join(f'"{t}"' for t in self.city_terms)
        query = f"({terms}) sourcecountry:IN" if len(self.city_terms) > 1 else f"{terms} sourcecountry:IN"
        params = {
            "query": query,
            "mode": "artlist",
            "format": "json",
            "maxrecords": "250",
            "timespan": self.timespan,
            "sort": "datedesc",
        }
        return [f"{self.endpoint}?{urlencode(params)}"]

    def parse(self, content: bytes) -> list[DocumentCandidate]:
        text = content.decode("utf-8", errors="replace").strip()
        if not text:
            return []
        data = json.loads(text)
        out: list[DocumentCandidate] = []
        for art in data.get("articles", []):
            url = (art.get("url") or "").strip()
            title = (art.get("title") or "").strip()
            if not url or not title:
                continue
            seen = art.get("seendate")
            out.append(
                DocumentCandidate(
                    url=url,
                    title=title,
                    language=LANGUAGES.get((art.get("language") or "").lower(), "und"),
                    publisher=(art.get("domain") or urlsplit(url).netloc) or None,
                    source_seen_at=(
                        datetime.strptime(seen, "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
                        if seen
                        else None
                    ),
                )
            )
        return out
