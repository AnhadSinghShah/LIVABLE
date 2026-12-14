"""HTTP fetching that respects robots.txt and identifies itself honestly."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol
from urllib import robotparser
from urllib.parse import urlsplit

import httpx

USER_AGENT = "LIVABLE-civic-bot/0.1 (non-commercial civic research)"
TIMEOUT_SECONDS = 30.0


@dataclass(frozen=True)
class Response:
    url: str
    status: int
    content: bytes
    content_type: str | None


class Fetcher(Protocol):
    def get(self, url: str) -> Response: ...


class HttpFetcher:
    """Real network fetcher. Tests use a fake with the same interface."""

    def __init__(self) -> None:
        self._client = httpx.Client(
            headers={"User-Agent": USER_AGENT},
            timeout=TIMEOUT_SECONDS,
            follow_redirects=True,
        )

    def get(self, url: str) -> Response:
        r = self._client.get(url)
        return Response(str(r.url), r.status_code, r.content, r.headers.get("content-type"))


class RobotsDisallowed(Exception):
    pass


def check_robots(fetcher: Fetcher, url: str) -> None:
    """Raise RobotsDisallowed if the site's robots.txt forbids fetching url.

    A missing robots.txt (404) means no restrictions. Any other failure to read it
    is treated as a refusal: we do not guess that we are allowed.
    """
    parts = urlsplit(url)
    robots_url = f"{parts.scheme}://{parts.netloc}/robots.txt"
    resp = fetcher.get(robots_url)
    if resp.status == 404:
        return
    if resp.status != 200:
        raise RobotsDisallowed(f"could not read {robots_url} (HTTP {resp.status})")
    parser = robotparser.RobotFileParser()
    parser.parse(resp.content.decode("utf-8", errors="replace").splitlines())
    if not parser.can_fetch(USER_AGENT, url):
        raise RobotsDisallowed(f"robots.txt at {robots_url} disallows {url}")
