"""Run the radar once, after a collection: judge every current story and send what the owner should see.

`livable-radar` is started by .github/workflows/collect.yml. That log is PUBLIC, so this program prints counts
only: never a headline, a link, a story number, a reason or the text of an error.
`livable-radar --sample` sends one invented story, to test Telegram. It needs no database.
"""

from __future__ import annotations

import os
import sys
import time
from collections import Counter
from copy import copy
from datetime import datetime, timedelta, timezone
from unicodedata import normalize
from zoneinfo import ZoneInfo

import httpx
import psycopg
from psycopg.types.json import Jsonb

from livable.fetch import HttpFetcher
from livable.radar import CONFIG, facts, message, photo, rules
from livable.radar.article import Reader, same_text
from livable.radar.telegram import Telegram, TelegramError, Unsure
from livable.verify import WINDOW, Doc, Rarity, _load, owners_map, same_story

IST = ZoneInfo("Asia/Kolkata")
CITIES = ("Bhopal", "Dehradun")
MAX_READS = 40                      # articles read in one run, so a busy day cannot stall collection
READ_SECONDS = 240                  # nor slow sites; what is left is read in the next run
READ_AGAIN = timedelta(hours=6)     # an article is read again after this, for a changed death toll
UPDATE_DAYS = 7                     # a sent story can still get updates for this long
WHEN = "coalesce(d.published_at, d.source_seen_at, d.collected_at)"


class Radar:
    def __init__(self, conn: psycopg.Connection, now: datetime, telegram: Telegram, reader: Reader | None = None, web: httpx.Client | None = None) -> None:
        self.conn, self.now, self.telegram, self.reader, self.web = conn, now, telegram, reader, web
        self.count: Counter = Counter()
        self.failed: list[str] = []
        self._until = time.monotonic() + READ_SECONDS

    def run(self) -> None:
        later = []
        for s in self.stories():
            chk, points = self.judge(s)
            self.conn.commit()  # story by story: a run cut short keeps what it has read
            if chk["status"] == "READY" and points >= CONFIG["breaking_score"]:
                self.send(s, chk, points)  # breaking: before the other stories are even judged
            else:
                later.append((s, chk, points))
        for s, chk, points in sorted(later, key=lambda x: -x[2]):
            self.send(s, chk, points)
        self.conn.execute("DELETE FROM radar.stories WHERE seen_at < %s", (self.now - timedelta(days=120),))
        self.conn.commit()

    # --- stories ------------------------------------------------------------------------------------------------
    def stories(self) -> list[rules.Story]:
        """Stories with enough sources to be sent, and stories that may add something to one already sent."""
        since = self.now - WINDOW
        names = dict(self.conn.execute("SELECT id, name FROM places WHERE level = 'city' AND name = ANY(%s)", (list(CITIES),)).fetchall())
        pool = _load(self.conn, f"{WHEN} BETWEEN %s AND %s AND sd.story_id IS NOT NULL", (since, self.now))
        pool = [d for d in pool if d.cities & names.keys()]
        ids = sorted({d.story_id for d in pool})
        # Whole stories: a member may be older than the window or carry no city tag. The clock never runs ahead of `now`.
        docs = _load(self.conn, f"sd.story_id = ANY(%s) AND {WHEN} <= %s", (ids, self.now))
        self._load_sent()
        for d in pool + docs + [d for x in self.sent.values() for d in x["docs"]]:
            d.title = normalize("NFC", d.title)  # some outlets type ड़ as one letter, some as two; the rules know the second
        by_story: dict[int, list[Doc]] = {}
        for d in docs:
            by_story.setdefault(d.story_id, []).append(d)
        doc_ids = [d.id for d in docs]
        topics: dict[int, set[str]] = {}
        flags: dict[int, set[str]] = {}
        for did, value in self.conn.execute("SELECT document_id, value FROM labels WHERE kind = 'category' AND document_id = ANY(%s)", (doc_ids,)):
            if value.startswith("sensitive"):
                flags.setdefault(did, set()).add("sensitive")
            else:
                topics.setdefault(did, set()).add(value)
        for (did,) in self.conn.execute(
                "SELECT i FROM unnest(%s::bigint[]) i WHERE (SELECT cv.value FROM current_verification(i) cv) = 'disputed'", (doc_ids,)):
            flags.setdefault(did, set()).add("disputed")
        owners = owners_map(self.conn)
        self.rarity = Rarity(docs)
        out = []
        for sid, members in by_story.items():
            city = names[next(c for d in members for c in d.cities if c in names)]
            tags = Counter(t for d in members for t in topics.get(d.id, ()))
            s = rules.Story(sid, city, members, {t for t, n in tags.items() if 2 * n >= len(members)}, owners,
                            flags={d.id: flags[d.id] for d in members if d.id in flags})
            group = rules.sources(s, members)
            if len({group[d.id] for d in members if s.known(d)}) >= CONFIG["sources_to_send"] or self.root(s):
                s.rivals = self._rivals(s, pool, self.rarity)
                out.append(s)
            else:
                self.count["HOLD"] += 1  # too few sources: never shown, so nothing to work out or store
        out.sort(key=lambda s: -len({d.domain for d in s.docs}))  # the most reported first, in case the reading limit is met
        return out

    def _rivals(self, s: rules.Story, pool: list[Doc], rarity: Rarity) -> list[Doc]:
        """Grouping keeps "12 dead" and "8 dead" apart. Compare again without the numbers, to see that disagreement."""
        found = []
        for other in pool:
            if other.story_id == s.id:
                continue
            for d in s.docs:
                if d.nums and other.nums and not d.nums & other.nums and same_story(without_numbers(d), without_numbers(other), rarity):
                    if facts.differences([(d.publisher, d.title), (other.publisher, other.title)], s.city):
                        found.append(other)
                    break
        return found

    def read_articles(self, s: rules.Story) -> None:
        have = {r[0]: r[1:] for r in self.conn.execute("SELECT document_id, read_at, found FROM radar.readings WHERE document_id = ANY(%s)", ([d.id for d in s.docs],))}
        for d in s.docs:
            read_at, found = have.get(d.id, (None, None))
            due = read_at is None or self.now - read_at > READ_AGAIN
            if self.reader and due and self.count["articles read"] < MAX_READS and time.monotonic() < self._until:
                self.count["articles read"] += 1
                fresh = self.reader.read(d.url)
                if fresh["ok"] or not found:
                    found = fresh
                self.conn.execute("""INSERT INTO radar.readings VALUES (%s, %s, %s) ON CONFLICT (document_id)
                                     DO UPDATE SET read_at = EXCLUDED.read_at, found = EXCLUDED.found""", (d.id, self.now, Jsonb(found)))
            if found:
                s.readings[d.id] = found
        # Two outlets printing one press release under different headlines are one source.
        read = [(d.id, s.readings[d.id]["shingles"]) for d in s.docs if s.readings.get(d.id, {}).get("ok")]
        s.copies |= {(a, b) for i, (a, x) in enumerate(read) for b, y in read[i + 1:] if same_text(x, y)}

    def judge(self, s: rules.Story) -> tuple[dict, int]:
        self.read_articles(s)
        chk = rules.check(s, self.now)
        stops = rules.blocked(s)
        if stops:
            chk["status"], chk["why"] = "BLOCKED", "breaks a safety rule"
        points, parts = rules.score(s, chk, self.now)
        result = {"why": chk["why"], "parts": parts, "conflicts": chk["conflicts"], "blocks": [list(b) for b in stops], "documents": sorted(d.id for d in s.docs)}
        self.conn.execute(
            """INSERT INTO radar.stories (story_id, city, status, score, result, seen_at) VALUES (%s, %s, %s, %s, %s, %s)
               ON CONFLICT (story_id) DO UPDATE SET status = EXCLUDED.status, score = EXCLUDED.score, result = EXCLUDED.result, seen_at = EXCLUDED.seen_at""",
            (s.id, s.city, chk["status"], points, Jsonb(result), self.now))
        self.count[chk["status"]] += 1
        return chk, points

    # --- sending ------------------------------------------------------------------------------------------------
    def _load_sent(self) -> None:
        """Stories already sent, and which story's message covers which."""
        rows = self.conn.execute("SELECT story_id, city, message_id, told FROM radar.stories WHERE sent_as = story_id AND sent_at > %s",
                                 (self.now - timedelta(days=UPDATE_DAYS),)).fetchall()
        docs = {d.id: d for d in _load(self.conn, "d.id = ANY(%s)", ([i for r in rows for i in r[3]["documents"]],))}
        self.sent = {r[0]: {"city": r[1], "message_id": r[2], "told": r[3], "docs": [docs[i] for i in r[3]["documents"] if i in docs]} for r in rows}
        self.covered = dict(self.conn.execute("SELECT story_id, sent_as FROM radar.stories WHERE sent_as IS NOT NULL").fetchall())

    def root(self, s: rules.Story) -> int | None:
        """The sent story that this one is, or continues: the same record, a shared report, or the same words with other numbers."""
        if s.id in self.covered:
            return self.covered[s.id]
        for sid, x in self.sent.items():
            if x["city"] == s.city and ({d.id for d in s.docs} & set(x["told"]["documents"]) or any(
                    same_story(without_numbers(a), without_numbers(b), self.rarity) for a in s.docs for b in x["docs"])):
                return sid
        return None

    def quiet(self, points: int) -> bool:
        start, end = CONFIG["quiet_hours"]
        hour = self.now.astimezone(IST).hour
        return (hour >= start or hour < end) and points < CONFIG["night_score"]

    def send(self, s: rules.Story, chk: dict, points: int) -> None:
        """Nothing is queued: what quiet hours hold back is judged again at the next run, and sent as it stands then."""
        root = self.root(s)
        if root is None and (chk["status"] != "READY" or points < CONFIG["send_score"]):
            return
        old = self.sent.get(root)
        if root is not None and not old:
            return  # sent too long ago for an update
        new = message.told(s, [d for d in s.docs + s.rivals if s.known(d)])
        new["verified"] = chk["verified"]
        if old:
            if old["told"].get("stopped"):
                return
            if chk["status"] == "BLOCKED" and root != s.id:
                return  # a neighbour that may not be shown says nothing about the story that was sent
            if chk["status"] == "BLOCKED":
                text, new = message.stop(s), {**new, "stopped": True}
                what = "stop notices sent"
            else:
                text, what = message.update(s, chk, old["told"], self.now, same=root == s.id), "updates sent"
            if not text:
                return
            new["verified"] = old["told"].get("verified", True) or (chk["verified"] and root == s.id)
            for k in ("documents", "owners", "numbers"):
                new[k] = old["told"][k] + [v for v in new[k] if v not in old["told"][k]]
        else:
            what = "stories sent"
        if self.quiet(points) and not new.get("stopped"):
            self.count["held for quiet hours"] += 1
            return
        if not old:
            text = message.build(s, chk, points, self.now, self._photo(s, chk))
        # Written down before it is sent: a run that dies in between must not send the story twice.
        first = root if old else s.id
        self._note(s.id, first, None if old else self.now)
        self._told(first, new)
        self.conn.commit()
        mid = None
        try:
            mid = self.telegram.send(text, old and old["message_id"])
            self.count[what] += 1
        except Unsure as exc:
            self.failed.append(str(exc))
        except TelegramError as exc:  # certainly not sent: take the note back, so the next run tries again
            self.failed.append(str(exc))
            if old:
                self._told(first, old["told"])
                if s.id != first:
                    self._note(s.id, None, None)
            else:
                self.conn.execute("UPDATE radar.stories SET sent_as = NULL, sent_at = NULL, told = NULL WHERE story_id = %s", (s.id,))
            self.conn.commit()
            return
        if old:
            old["told"] = new
        else:
            self.conn.execute("UPDATE radar.stories SET message_id = %s WHERE story_id = %s", (mid, s.id))
            self.sent[s.id] = {"city": s.city, "message_id": mid, "told": new, "docs": s.docs}
        self.covered[s.id] = first
        self.conn.commit()

    def _note(self, sid: int, sent_as: int | None, at: datetime | None) -> None:
        self.conn.execute("UPDATE radar.stories SET sent_as = %s, sent_at = coalesce(%s, sent_at) WHERE story_id = %s", (sent_as, at, sid))

    def _told(self, sid: int, told: dict) -> None:
        self.conn.execute("UPDATE radar.stories SET told = %s WHERE story_id = %s", (Jsonb(told), sid))

    def _photo(self, s: rules.Story, chk: dict) -> str | None:
        """Of a place that at least two of the agreeing sources name."""
        named = Counter(p for d in chk["agreed"] for p in facts.places(d.title, s.city))
        place = next((p for p, n in named.most_common() if n >= 2), None)
        return photo.find(place, s.city, self.web) if self.web and place else None


def without_numbers(d: Doc) -> Doc:
    out = copy(d)
    out.nums = set()
    return out


def sample(now: datetime) -> str:
    """One invented story, through the same check and the same message as a real one."""
    owners = {f"outlet-{x}.example": (f"Owner {x}", False) for x in "abc"}
    titles = ("SAMPLE, not real news: 2 days without water in Kolar Bhopal", "SAMPLE: Kolar residents in Bhopal face 2 days of water cuts",
              "SAMPLE: Pipeline repair stops Bhopal water supply, Kolar hit for 2 days")
    docs = [Doc(i, f"https://outlet-{x}.example/story", t, None, "en", now - timedelta(minutes=25 * i), f"Example Outlet {x.upper()}", False, {1})
            for i, (x, t) in enumerate(zip("abc", titles), 1)]
    s = rules.Story(0, "Bhopal", docs, {"water_sanitation"}, owners)
    chk = rules.check(s, now)
    return message.build(s, chk, rules.score(s, chk, now)[0], now)


def main() -> int:
    env, now = os.environ.get, datetime.now(timezone.utc)
    if not (env("TELEGRAM_BOT_TOKEN") and env("TELEGRAM_CHAT_ID")):
        print("radar: Telegram is not set up yet; skipping")
        return 0
    try:
        with httpx.Client(timeout=30) as client:
            telegram = Telegram(env("TELEGRAM_BOT_TOKEN"), env("TELEGRAM_CHAT_ID"), client)
            if "--sample" in sys.argv[1:]:
                telegram.send(sample(now))
                print("radar: sample sent")
                return 0
            with psycopg.connect(env("DATABASE_URL")) as conn:
                radar = Radar(conn, now, telegram, Reader(HttpFetcher()), client)
                radar.run()
    except TelegramError as exc:
        print(f"radar: {exc}")
        return 1
    except Exception as exc:  # never a traceback: it could print a story into the public log
        print(f"radar: failed ({type(exc).__name__})")
        return 1
    print("radar: " + ", ".join(f"{n} {what}" for what, n in sorted(radar.count.items())))
    for f, n in Counter(radar.failed).items():
        print(f"radar: {f}" + (f" ({n} messages)" if n > 1 else ""))
    return 1 if radar.failed else 0


if __name__ == "__main__":
    sys.exit(main())
