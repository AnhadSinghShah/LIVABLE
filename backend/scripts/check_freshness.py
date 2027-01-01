"""Is any dataset older than it should be? Prints one line for each, and fails (GitHub then emails) when one is late. Late ones also go to the owner's Telegram.

  uv run python scripts/check_freshness.py     needs DATABASE_URL; TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID for the message
It looks at when the data itself last arrived, not at whether a job ran, so a job that stopped, was turned off or quietly read nothing shows up too.
"""
import datetime
import json
import os
import re
import sys
from pathlib import Path

import httpx
import psycopg

from livable.migrate import database_url
from livable.radar.telegram import Telegram, TelegramError

ROOT = Path(__file__).resolve().parents[2]
UTC = datetime.timezone.utc
H, D = 1, 24
# hours without news before the owner is told; the usual rhythm is in the name
AIR, NEWS, SAVED, RECORDS = 6 * H, 24 * H, 13 * H, 3 * D


def rows(conn, now):
    """[(what, last good time or None, hours allowed)]"""
    out = []
    for slug, name, last, every in conn.execute(
            """SELECT s.slug, s.name, max(r.finished_at) FILTER (WHERE r.error IS NULL), extract(epoch FROM s.poll_interval)::float8 / 3600
                 FROM sources s JOIN fetch_runs r ON r.source_id = s.id WHERE s.active GROUP BY s.id ORDER BY s.slug"""):
        out.append((f"{name} ({slug}), last clean read", last, max(NEWS, round(2 * every))))
    air = conn.execute("""SELECT max(r.measured_at) FROM aq_readings r JOIN aq_stations s ON s.id = r.station_id JOIN places c ON c.id = s.city_id
                           WHERE c.name = 'Bhopal' AND r.pollutant = 'pm25'""").fetchone()[0]
    out.append(("Bhopal PM2.5, newest reading (hourly)", air, AIR))
    # Separate clocks: a healthy Bhopal feed must never conceal a stalled Dehradun feed.
    for city in ("Bhopal", "Dehradun"):
        news = conn.execute("""SELECT max(d.collected_at) FROM documents d
                               JOIN document_places dp ON dp.document_id = d.id
                               JOIN places c ON c.id = place_city(dp.place_id)
                               WHERE c.name = %s AND d.collected_at <= %s""", (city, now)).fetchone()[0]
        out.append((f"{city} news, newest story collected", news, NEWS))
    return out


def saved():
    """What is written into the pages: the date each part was really read (snapshot.py), and the day the official pages last agreed."""
    snap = json.loads((ROOT / "backend/scripts/snapshot.json").read_text(encoding="utf-8"))
    names = {"air": "air", "news": "Bhopal headlines", "doon": "Dehradun headlines", "open": "open complaints by ward", "area": "headlines by ward"}
    out = [(f"Saved in the pages: {names.get(k, k)} (every 6 hours)", datetime.datetime.fromisoformat(v["made"]), SAVED) for k, v in snap.items()]
    for name, file, pattern in (("Zone officers' numbers", "nearme-data/bhopal.js", r'"bpl-zone-\d+".*?"checked":\s*"([\d-]+)"'),
                                ("Bhopal councillors, mayor and commissioner", "representatives-data.js", r"local:\{body:'Bhopal Municipal.*?checked:'([\d-]+)'"),
                                ("MPs' counts", "representatives-data.js", r"p:\{[^}]*on:'([\d-]+)'")):
        days = re.findall(pattern, (ROOT / "frontend" / file).read_text(encoding="utf-8"))
        out.append((f"{name}, official page last agreed (daily)", datetime.datetime.fromisoformat(min(days)).replace(tzinfo=UTC) if days else None, RECORDS))
    return out


def late(items, now):
    out = []
    for what, last, hours in items:
        age = (now - last).total_seconds() / 3600 if last else None
        bad = age is None or age > hours
        print(f"{'LATE' if bad else 'ok  '}  {what}: {'never' if age is None else f'{age:.1f} h ago'} (limit {hours} h)")
        if bad:
            out.append(f"{what}: {'never' if age is None else f'{age:.0f} hours ago'}, limit {hours}")
    return out


def main():
    now = datetime.datetime.now(UTC)
    with psycopg.connect(database_url()) as conn:
        old = late(rows(conn, now) + saved(), now)
    if not old:
        return 0
    token, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if token and chat:
        try:
            with httpx.Client(timeout=30) as web:
                Telegram(token, chat, web).send(("LIVABLE data is late\n\n" + "\n".join(old))[:3900])
        except TelegramError as e:
            print(e)
    return 1


if __name__ == "__main__":
    sys.exit(main())
