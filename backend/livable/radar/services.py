"""The only places the radar writes to: the owner's Telegram chat and one Notion page. Buffer is read, never written."""

from __future__ import annotations

import httpx

TELEGRAM_MAX = 4000  # Telegram allows 4096
BUTTONS = (("Posted", "posted"), ("Made reel", "reel"), ("Skip", "skip"), ("Wrong", "wrong"))


class ServiceError(Exception):
    """Carries only the service and status: a full error could print a token or a story into the public Actions log."""


def _call(client: httpx.Client, service: str, method: str, url: str, **kw) -> dict:
    try:
        r = client.request(method, url, **kw)
        data = r.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise ServiceError(f"{service}: {type(exc).__name__}") from None
    if r.status_code >= 400:
        raise ServiceError(f"{service}: HTTP {r.status_code}")
    return data


def split(text: str, most: int = TELEGRAM_MAX) -> list[str]:
    """Cut at line ends, so no link or number is broken. Telegram counts UTF-16 units; the Hindi here is one each."""
    out, now = [], ""
    for line in text.split("\n"):
        while len(line) > most:
            out, now, line = [*out, *([now] if now else []), line[:most]], "", line[most:]
        if len(now) + len(line) + 1 > most:
            out.append(now)
            now = line
        else:
            now = f"{now}\n{line}" if now else line
    return [*out, now] if now.strip() else out


class Telegram:
    def __init__(self, token: str, chat_id: str, client: httpx.Client) -> None:
        self._base = f"https://api.telegram.org/bot{token}/"
        self.chat_id, self._client = str(chat_id), client

    def _do(self, method: str, **body) -> object:
        data = _call(self._client, "Telegram", "POST", self._base + method, json=body)
        if not data.get("ok"):
            raise ServiceError("Telegram: refused")
        return data["result"]

    def send(self, text: str, story_id: int | None = None, primary: bool = False) -> None:
        """Plain text, so nothing in a headline can be read as formatting. Buttons go on the first part."""
        for i, part in enumerate(split(text)):
            body = {"chat_id": self.chat_id, "text": part, "link_preview_options": {"is_disabled": True}, "protect_content": True}
            if story_id is not None and i == 0:
                body["reply_markup"] = keyboard(story_id, primary)
            self._do("sendMessage", **body)

    def taps(self, offset: int) -> tuple[list[tuple[int, str]], int]:
        """New button taps as (story id, action), and the next offset. Anyone else's message or tap is ignored."""
        out = []
        for u in self._do("getUpdates", offset=offset, timeout=0, allowed_updates=["callback_query"]):
            offset = max(offset, u["update_id"] + 1)
            q = u.get("callback_query") or {}
            if str(((q.get("message") or {}).get("chat") or {}).get("id")) != self.chat_id:
                continue
            action, _, sid = (q.get("data") or "").partition(":")
            if not sid.isdigit() or action not in {a for _, a in BUTTONS} | {"primary"}:
                continue
            out.append((int(sid), action))
            for method, body in (("answerCallbackQuery", {"callback_query_id": q["id"], "text": "Saved"}),
                                 ("editMessageReplyMarkup", {"chat_id": self.chat_id, "message_id": q["message"]["message_id"],
                                                             "reply_markup": keyboard(int(sid), False, action)})):
                try:
                    self._do(method, **body)
                except ServiceError:
                    pass  # an old tap can no longer be answered; it is saved all the same
        return out, offset


def keyboard(story_id: int, primary: bool, done: str | None = None) -> dict:
    row = [{"text": ("✓ " if a == done else "") + name, "callback_data": f"{a}:{story_id}"} for name, a in BUTTONS]
    top = [[{"text": "Primary checked", "callback_data": f"primary:{story_id}"}]] if primary else \
        [[{"text": "✓ Primary checked", "callback_data": f"primary:{story_id}"}]] if done == "primary" else []
    return {"inline_keyboard": [*top, row]}


class Notion:
    """The version is pinned: 2022-06-28 is the last one that queries a database by its own id."""

    def __init__(self, token: str, client: httpx.Client) -> None:
        self._client = client
        self._headers = {"Authorization": f"Bearer {token}", "Notion-Version": "2022-06-28"}

    def rows(self, database_id: str, columns: tuple[str, ...]) -> list[dict]:
        out, cursor = [], None
        while True:
            data = _call(self._client, "Notion", "POST", f"https://api.notion.com/v1/databases/{database_id}/query",
                         headers=self._headers, json={"page_size": 100, **({"start_cursor": cursor} if cursor else {})})
            for page in data["results"]:
                props = {k.strip().lower(): plain(v) for k, v in page["properties"].items()}
                out.append({c: props.get(c, "") for c in columns})
            cursor = data.get("next_cursor")
            if not data.get("has_more") or not cursor:
                return out

    def append(self, page_id: str, title: str, text: str) -> None:
        def block(kind: str, t: str) -> dict:
            return {"object": "block", "type": kind, kind: {"rich_text": [{"type": "text", "text": {"content": t[:2000]}}]}}

        blocks = [block("heading_2", title), *(block("paragraph", ln) for ln in text.split("\n") if ln.strip())]
        for i in range(0, len(blocks), 100):
            _call(self._client, "Notion", "PATCH", f"https://api.notion.com/v1/blocks/{page_id}/children",
                  headers=self._headers, json={"children": blocks[i:i + 100]})


def plain(prop: dict) -> str:
    """The text of any Notion property the two library databases use."""
    v = prop.get(prop.get("type"))
    if isinstance(v, list):
        return ", ".join(x.get("plain_text") or x.get("name") or "" for x in v)
    if isinstance(v, dict):
        return v.get("name") or v.get("string") or ""
    return "" if v is None or v is False else "yes" if v is True else str(v)


TRACK_COLUMNS = ("name", "mood", "tempo", "length", "licence", "formats")
VISUAL_COLUMNS = ("name", "place", "type", "source", "rights")


class Buffer:
    """Reads how sent posts did. There is no write here on purpose: a draft is made only when the owner asks for one."""

    def __init__(self, key: str, client: httpx.Client) -> None:
        self._client, self._headers = client, {"Authorization": f"Bearer {key}"}

    def _query(self, query: str) -> dict:
        data = _call(self._client, "Buffer", "POST", "https://api.buffer.com", headers=self._headers, json={"query": query})
        if data.get("errors") or not data.get("data"):
            raise ServiceError("Buffer: refused the query")
        return data["data"]

    def posts(self) -> list[dict]:
        """The latest 100 sent posts of each organisation: {text, reach}. reach is None until Buffer has it."""
        out = []
        for org in self._query("query { account { organizations { id } } }")["account"]["organizations"]:
            data = self._query('query { posts(first: 100, input: { organizationId: "%s", filter: { status: [sent] } }) '
                               "{ edges { node { text metrics { type value } } } } }" % str(org["id"]).replace('"', ""))
            for e in data["posts"]["edges"]:
                m = {x["type"]: x["value"] for x in e["node"].get("metrics") or []}
                out.append({"text": e["node"].get("text") or "", "reach": m.get("reach", m.get("views", m.get("impressions")))})
        return out
