"""Every night: is each complaint address still printed on its official page? Tells the owner in private Telegram, only when something changed.

  uv run python scripts/check_channels.py     needs DATABASE_URL, TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID
The Actions log is public, so it prints counts only.
"""
import datetime
import html
import json
import os
import re
from pathlib import Path
from urllib.parse import unquote

import httpx
import psycopg

from livable.migrate import database_url
from livable.radar.telegram import Telegram

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
CITIES = ("bhopal", "dehradun")
BY_HAND_DAYS = 90  # a page only a person can read is due again after this
SAYS = {"changed": "the page no longer shows", "unreachable": "the page did not open", "old": "a person must re-read this page, last read"}


def channels():
    return {c: json.loads((FRONTEND / c / "channels.json").read_text(encoding="utf-8")) for c in CITIES}


def plain(page):
    """The page's text and addresses, with my[dash]name[at]host[dot]in read as an email address."""
    s = unquote(html.unescape(page))
    s = re.sub(r"\s*[\[(]\s*at\s*[\])]\s*", "@", s, flags=re.I)
    s = re.sub(r"\s*[\[(]\s*dot\s*[\])]\s*", ".", s, flags=re.I)
    s = re.sub(r"\s*[\[(]\s*dash\s*[\])]\s*", "-", s, flags=re.I)
    return re.sub(r"\s+", " ", s).lower()


def look(src, get, day):
    """(state, what to tell the owner) for one source."""
    if src.get("by_hand"):
        old = day - datetime.date.fromisoformat(src["checked"]) > datetime.timedelta(days=BY_HAND_DAYS)
        return ("old", src["checked"]) if old else ("ok", "")
    try:
        text = plain(get(src["url"]))
    except httpx.HTTPError:
        return "unreachable", ""
    gone = [f for f in src["find"] if f.lower() not in text]
    return ("changed", ", ".join(gone)) if gone else ("ok", "")


def check(conn, data, get, day):
    """Record every source and return the lines worth telling: a source whose state is not what it was."""
    lines = []
    was = {(c, s): st for c, s, st in conn.execute("SELECT city, source, state FROM civic.channel_checks")}
    for city, d in data.items():
        for key, src in d["sources"].items():
            state, what = look(src, get, day)
            before = was.pop((city, key), "ok")
            if state == before:
                if state == "ok":
                    conn.execute("INSERT INTO civic.channel_checks VALUES (%s, %s, 'ok', %s) ON CONFLICT DO NOTHING", (city, key, day))
                continue
            conn.execute("INSERT INTO civic.channel_checks VALUES (%s, %s, %s, %s) ON CONFLICT (city, source) DO UPDATE SET state = excluded.state, since = excluded.since",
                         (city, key, state, day))
            lines.append(f"{city.title()}: {src['name']}: " + ("fine again" if state == "ok" else f"{SAYS[state]} {what}".strip()) + f"\n{src['url']}")
    for city, key in was:  # no longer in channels.json
        conn.execute("DELETE FROM civic.channel_checks WHERE city = %s AND source = %s", (city, key))
    return lines


def main():
    token, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if not (token and chat):
        raise SystemExit("A Telegram secret is missing.")
    day = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date()
    with httpx.Client(timeout=30, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 (compatible; LIVABLE/1.0; +https://livable.today/about)"}) as web, psycopg.connect(database_url()) as conn:
        def get(url):
            for last in (False, True):  # one slow answer is not news
                try:
                    return web.get(url).raise_for_status().text
                except httpx.HTTPError:
                    if last:
                        raise
        lines = check(conn, channels(), get, day)
        if lines:  # sent before the commit: if Telegram fails, the change is told tomorrow
            Telegram(token, chat, web).send(("Complaint channels to check\n\n" + "\n\n".join(lines))[:3900])
    print(f"{len(lines)} changed.")


if __name__ == "__main__":
    main()
