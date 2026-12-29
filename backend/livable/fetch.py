"""HTTP fetching that respects robots.txt and identifies itself honestly."""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Callable, Protocol
from urllib import robotparser
from urllib.parse import urlsplit

import httpx

USER_AGENT = "LIVABLE-civic-bot/0.1 (civic research)"
TIMEOUT_SECONDS = 30.0

# Minimum seconds between two requests to the same host. GDELT says one request every
# 5 seconds, but in live tests it refused requests 8 seconds apart, so it gets 30.
# Hosts not listed get a polite default.
HOST_MIN_INTERVAL = {"api.gdeltproject.org": 30.0}
DEFAULT_MIN_INTERVAL = 1.0
MAX_429_RETRIES = 2  # also for a timeout, a dropped connection or a server error (5xx)


@dataclass(frozen=True)
class Response:
    url: str
    status: int
    content: bytes
    content_type: str | None


class Fetcher(Protocol):
    def get(self, url: str, headers: dict[str, str] | None = None) -> Response: ...


class HttpFetcher:
    """Real network fetcher with per-host pacing. Tests use a fake with the same interface."""

    def __init__(
        self,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._client = httpx.Client(
            headers={"User-Agent": USER_AGENT},
            timeout=TIMEOUT_SECONDS,
            follow_redirects=True,
            transport=transport,
        )
        self._sleep = sleep
        self._clock = clock
        self._last_request: dict[str, float] = {}

    def _wait_for_host(self, host: str) -> None:
        interval = HOST_MIN_INTERVAL.get(host, DEFAULT_MIN_INTERVAL)
        last = self._last_request.get(host)
        if last is not None:
            remaining = interval - (self._clock() - last)
            if remaining > 0:
                self._sleep(remaining)
        self._last_request[host] = self._clock()

    def get(self, url: str, headers: dict[str, str] | None = None) -> Response:
        host = urlsplit(url).netloc
        for attempt in range(MAX_429_RETRIES + 1):
            self._wait_for_host(host)
            try:
                r = self._client.get(url, headers=headers)
            except httpx.TransportError:
                # A slow or dropped connection. GDELT also drops it instead of answering 429.
                if attempt == MAX_429_RETRIES:
                    raise
                self._sleep(30.0 * (attempt + 1))
                continue
            if not (r.status_code == 429 or r.status_code >= 500) or attempt == MAX_429_RETRIES:
                break
            retry_after = r.headers.get("retry-after", "")
            delay = float(retry_after) if retry_after.isdigit() else 30.0 * (attempt + 1)
            self._sleep(delay)
        return Response(str(r.url), r.status_code, r.content, r.headers.get("content-type"))


class RobotsDisallowed(Exception):
    pass


def check_robots(fetcher: Fetcher, url: str) -> None:
    """Raise RobotsDisallowed if the site's robots.txt forbids fetching url.

    A missing robots.txt (404, or 204: nothing in it) means no restrictions. Any other failure to read it
    is treated as a refusal: we do not guess that we are allowed.
    """
    parts = urlsplit(url)
    robots_url = f"{parts.scheme}://{parts.netloc}/robots.txt"
    resp = fetcher.get(robots_url)
    if resp.status in (404, 204):
        return
    if resp.status != 200:
        raise RobotsDisallowed(f"could not read {robots_url} (HTTP {resp.status})")
    parser = robotparser.RobotFileParser()
    parser.parse(resp.content.decode("utf-8", errors="replace").splitlines())
    if not parser.can_fetch(USER_AGENT, url):
        raise RobotsDisallowed(f"robots.txt at {robots_url} disallows {url}")
