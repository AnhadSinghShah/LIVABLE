"""Read a story's own articles, to check it. The text is never stored or shown.

Kept: numbers of dead and injured, which safety rules the text breaks, and
one-way hashes of its phrases. Obeys robots.txt, and leaves out any site that names and refuses AI crawlers,
as LIVABLE's collectors do.
"""

from __future__ import annotations

import hashlib
import json
import re
from html.parser import HTMLParser
from unicodedata import normalize
from urllib import robotparser
from urllib.parse import urlsplit

from livable.fetch import USER_AGENT, Fetcher
from livable.radar import facts, safety

AI_CRAWLERS = ("GPTBot", "ClaudeBot", "CCBot")
MAX_BYTES = 3_000_000
SAME_TEXT = 0.5  # half of the shorter article's phrases in common: one press release, not two reports


class _Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ld: list[str] = []
        self.paras: list[str] = []
        self._in: str | None = None
        self._buf: list[str] = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "script":
            self._in, self._buf = ("ld" if "ld+json" in (a.get("type") or "") else "skip"), []
        elif tag == "p" and self._in is None:
            self._in, self._buf = "p", []

    def handle_endtag(self, tag):
        if tag == "script" and self._in in ("ld", "skip"):
            if self._in == "ld":
                self.ld.append("".join(self._buf))
            self._in = None
        elif tag == "p" and self._in == "p":
            self.paras.append(" ".join("".join(self._buf).split()))
            self._in = None

    def handle_data(self, data):
        if self._in in ("ld", "p"):
            self._buf.append(data)


def _body(page: _Page) -> str:
    def find(x):
        if isinstance(x, dict):
            if isinstance(x.get("articleBody"), str):
                yield x["articleBody"]
            for v in x.values():
                yield from find(v)
        elif isinstance(x, list):
            for v in x:
                yield from find(v)

    for raw in page.ld:
        try:
            got = max(find(json.loads(raw, strict=False)), key=len, default="")
        except ValueError:
            continue
        if len(got) > 200:
            return re.sub(r"<[^>]+>", " ", got)
    return "\n".join(p for p in page.paras if len(p) > 40)


class Reader:
    def __init__(self, fetcher: Fetcher) -> None:
        self.fetcher = fetcher
        self._robots: dict[str, robotparser.RobotFileParser | None] = {}

    def _allowed(self, url: str) -> bool:
        p = urlsplit(url)
        if p.scheme not in ("http", "https"):
            return False
        root = f"{p.scheme}://{p.netloc}"
        if root not in self._robots:
            r = self.fetcher.get(root + "/robots.txt")
            rules = robotparser.RobotFileParser()
            rules.parse(r.content.decode("utf-8", "replace").splitlines() if r.status == 200 else [])
            self._robots[root] = rules if r.status in (200, 404) else None
        rules = self._robots[root]
        return rules is not None and all(rules.can_fetch(ua, url) for ua in (USER_AGENT, *AI_CRAWLERS))

    def _page(self, url: str) -> _Page | None:
        """None when the site refuses, fails or answers with something other than a web page."""
        try:
            if not self._allowed(url):
                return None
            r = self.fetcher.get(url)
            if r.status != 200 or len(r.content) > MAX_BYTES or "html" not in (r.content_type or ""):
                return None
            page = _Page()
            page.feed(r.content.decode("utf-8", "replace"))
            return page
        except Exception:  # one unreadable page must not stop the radar; the headline is still checked
            return None

    def read(self, url: str) -> dict:
        page = self._page(url)
        text = normalize("NFC", _body(page)) if page else ""
        if not text:
            return {"ok": False}
        q = facts.quantities(text)
        return {
            "ok": True,
            "toll": {u: sorted({x.value for x in q if x.unit == u}) for u in ("dead", "injured")},
            "rules": safety.scan(text),
            "shingles": shingles(text),
        }


def shingles(text: str) -> list[int]:
    w = re.findall(r"[^\W_]+[ऀ-ॿ]*", text.lower())
    out = {int.from_bytes(hashlib.sha256(" ".join(w[i:i + 6]).encode()).digest()[:6], "big") for i in range(max(0, len(w) - 5))}
    return sorted(out)[:400]  # the 400 smallest: the same ones are kept for two copies of one text


def same_text(a: list[int], b: list[int]) -> bool:
    short = min(len(a), len(b))
    return short >= 20 and len(set(a) & set(b)) / short >= SAME_TEXT
