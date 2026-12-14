from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import ClassVar, Protocol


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
