from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime
from typing import ClassVar, Protocol

from defusedxml import ElementTree as ET


@dataclass(frozen=True)
class DocumentCandidate:
    url: str
    title: str
    language: str                       # ISO 639-1 where known, 'und' otherwise
    published_at: datetime | None = None  # only when the publisher states it
    publisher: str | None = None
    source_seen_at: datetime | None = None
    extract: str | None = None


class Adapter(Protocol):
    slug: ClassVar[str]

    def request_urls(self) -> list[str]: ...

    def parse(self, content: bytes) -> list[DocumentCandidate]: ...


def parse_feed(content: bytes, entry: str) -> ET.Element:
    """Parse a feed. When it is not valid XML, keep every <entry> that is and drop the rest.

    One bad character in Amar Ujala's sitemap lost the whole newspaper for 9 runs on 2026-12-28.
    """
    try:
        return ET.fromstring(content)
    except ET.ParseError:
        tag = re.escape(entry.encode())
        found = list(re.finditer(rb"<%s[\s>].*?</%s>" % (tag, tag), content, re.DOTALL))
        if not found:
            raise
        head, tail = content[: found[0].start()], content[found[-1].end():]
        good = []
        for m in found:
            try:
                ET.fromstring(head + m[0] + tail)
                good.append(m[0])
            except ET.ParseError:
                pass
        if not good:
            raise
        print(f"feed is not valid XML: kept {len(good)} of {len(found)} entries")
        return ET.fromstring(head + b"".join(good) + tail)
