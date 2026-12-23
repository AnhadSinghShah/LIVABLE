"""Run the radar once, after a collection: read taps, judge every current story, send what is due.

`livable-radar` is started by .github/workflows/collect.yml. That log is PUBLIC, so this program prints counts
only: never a headline, a link, a story number, a reason or the text of an error.
"""

from __future__ import annotations

import os
import sys
import time
from collections import Counter
from copy import copy
from datetime import datetime, timedelta, timezone
from statistics import median
from unicodedata import normalize
from zoneinfo import ZoneInfo

import httpx
import psycopg
from psycopg.types.json import Jsonb

from livable.fetch import HttpFetcher
from livable.radar import CONFIG, events, facts, kit, message, rules, safety
from livable.radar.article import Reader, same_text
from livable.radar.services import TRACK_COLUMNS, VISUAL_COLUMNS, Buffer, Notion, ServiceError, Telegram
from livable.verify import WINDOW, Doc, Rarity, _load, owners_map, same_story, words

IST = ZoneInfo("Asia/Kolkata")
CITIES = ("Bhopal", "Dehradun")
MAX_READS = 40                      # articles read in one run, so a busy day cannot stall collection
READ_SECONDS = 240                  # nor slow sites; what is left is read in the next run
READ_AGAIN = timedelta(hours=6)     # an article is read again after this, for a changed death toll
FOLLOW_DAYS = 90
WHEN = "coalesce(d.published_at, d.source_seen_at, d.collected_at)"
LIVE = ("READY", "ALMOST")


class Radar:
    def __init__(self, conn: psycopg.Connection, now: datetime, telegram: Telegram | None = None, notion: Notion | None = None,
                 reader: Reader | None = None, buffer: Buffer | None = None, ids: dict[str, str] | None = None) -> None:
        self.conn, self.now, self.telegram, self.notion = conn, now, telegram, notion
        self.reader, self.buffer, self.ids = reader, buffer, ids or {}
        self.count: Counter = Counter()
        self.failed: list[str] = []
        self._library: dict | None = None
        self._until = time.monotonic() + READ_SECONDS

    # --- one run -------------------------------------------------------------------------------------------------
    def run(self) -> None:
        self.read_taps()
        for s in self.stories():
            self.judge(s)
            self.conn.commit()  # story by story: a run cut short keeps what it has read
        if self.telegram:
            self._try(self.send_due)
            self._try(self.send_followups)
        if self._local().hour >= CONFIG["digest_hour"]:
            for city in CITIES:
                self._try(lambda: self.send_digest(city))
            if self._local().weekday() == 0 and self.telegram:
                self._try(self.send_learning)
        self.conn.execute("DELETE FROM radar.stories WHERE tap IS NULL AND seen_at < %s", (self.now - timedelta(days=120),))
        self.conn.commit()

    def _try(self, step) -> None:
        """One service being down must not stop the others. What was not sent is tried again next run."""
        try:
            step()
        except ServiceError as exc:
            self.conn.rollback()
            self.failed.append(str(exc))

    def _local(self) -> datetime:
        return self.now.astimezone(IST)

    def _state(self, key: str) -> str | None:
        row = self.conn.execute("SELECT value FROM radar.state WHERE key = %s", (key,)).fetchone()
        return row[0] if row else None

    def _set(self, key: str, value: str) -> None:
        self.conn.execute("INSERT INTO radar.state VALUES (%s, %s) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", (key, value))

    # --- taps ---------------------------------------------------------------------------------------------------
    def read_taps(self) -> None:
        if not self.telegram:
            return
        try:
            taps, offset = self.telegram.taps(int(self._state("telegram_offset") or 0))
        except ServiceError as exc:
            self.failed.append(str(exc))
            return
        for sid, action in taps:
            if action == "primary":
                self.conn.execute("UPDATE radar.stories SET primary_ok_at = %s WHERE story_id = %s", (self.now, sid))
            else:
                self.conn.execute("UPDATE radar.stories SET tap = %s, tapped_at = %s WHERE story_id = %s", (action, self.now, sid))
        self._set("telegram_offset", str(offset))
        self.conn.commit()
        self.count["taps"] = len(taps)

    # --- stories ------------------------------------------------------------------------------------------------
    def stories(self) -> list[rules.Story]:
        since = self.now - WINDOW
        names = dict(self.conn.execute("SELECT id, name FROM places WHERE level = 'city' AND name = ANY(%s)", (list(CITIES),)).fetchall())
        pool = _load(self.conn, f"{WHEN} BETWEEN %s AND %s AND sd.story_id IS NOT NULL", (since, self.now))
        pool = [d for d in pool if d.cities & names.keys()]
        ids = sorted({d.story_id for d in pool})
        # Whole stories: a member may be older than the window or carry no city tag. The clock never runs ahead of `now`.
        docs = _load(self.conn, f"sd.story_id = ANY(%s) AND {WHEN} <= %s", (ids, self.now))
        for d in pool + docs:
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
        before = {r[0]: r[1:] for r in self.conn.execute(
            "SELECT story_id, primary_ok_at, result->>'primary', (result->>'primary_matches')::boolean FROM radar.stories WHERE story_id = ANY(%s)", (ids,))}
        rarity = Rarity(docs)
        out = []
        for sid, members in by_story.items():
            city = names[next(c for d in members for c in d.cities if c in names)]
            tags = Counter(t for d in members for t in topics.get(d.id, ()))
            s = rules.Story(sid, city, members, {t for t, n in tags.items() if 2 * n >= len(members)}, owners,
                            flags={d.id: flags[d.id] for d in members if d.id in flags})
            s.rivals = self._rivals(s, pool, rarity)
            ok_at, s.primary, matches = before.get(sid, (None, None, None))
            s.confirmed, s.primary_matches = ok_at is not None, bool(matches)
            n, official, *_ = rules.independent(s)
            if sid in before or s.rivals or n + official >= 2:
                out.append(s)
            else:
                self.count["HOLD"] += 1  # one source: never shown, so nothing to work out or store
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
        for i, d in enumerate(s.docs):
            for e in s.docs[:i]:
                a, b = s.readings.get(d.id, {}), s.readings.get(e.id, {})
                if d.domain != e.domain and a.get("ok") and b.get("ok") and same_text(a["shingles"], b["shingles"]):
                    d.is_copy, d.matched = True, e.id
                    break
        if self.reader and not s.primary_matches and time.monotonic() < self._until:
            titles = [t for d in s.docs for t in (d.title, d.title_en) if t]
            for link in dict.fromkeys(x for r in s.readings.values() for x in r.get("links", [])):
                s.primary = s.primary or link
                if self.reader.confirms(link, titles):
                    s.primary, s.primary_matches = link, True
                    break

    def judge(self, s: rules.Story) -> None:
        self.read_articles(s)
        chk = rules.check(s, self.now)
        stops = rules.blocked(s, chk["official"])
        s.earlier = self._earlier(s)
        todo = events.action(s.city, s.event, [d.title for d in s.docs])
        s.exclusive = events.phone_check(s.city, todo)
        if "air_pollution" in s.topics:
            s.own_data = self._air(s.city)
        points, parts = rules.score(s, chk, self.now)
        fmt, fmt_why = rules.choose_format(s, chk["status"], points, len(kit.facts_for(s, kit.cover(s))))
        status = "BLOCKED" if stops else chk["status"]
        lead = next((d for d in s.docs if d.language == "en"), s.docs[0])
        hazard = rules.risk(s)
        r = {**chk, "id": s.id, "city": s.city, "status": status, "score": points, "parts": parts, "format": None if stops else fmt, "format_why": fmt_why,
             "title": lead.title, "url": lead.url, "priority": status in LIVE and fmt == "REEL", "risk": bool(hazard),
             "topics": sorted(s.topics), "places": sorted(s.places), "event": s.event["key"] if s.event else None,
             "documents": sorted(d.id for d in s.docs), "primary": s.primary, "primary_matches": s.primary_matches,
             "office": events.office(s.city, s.topics, [d.title for d in s.docs]), "blocks": [list(b) for b in stops]}
        if status in LIVE and fmt in kit.TEMPLATES:
            r["kit"] = kit.build(s, chk, fmt, self.library())
        self.conn.execute(
            """INSERT INTO radar.stories (story_id, city, status, score, format, result, was_watch, seen_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (story_id) DO UPDATE SET status = EXCLUDED.status, score = EXCLUDED.score, format = EXCLUDED.format,
                   result = EXCLUDED.result, was_watch = radar.stories.was_watch OR EXCLUDED.was_watch, seen_at = EXCLUDED.seen_at""",
            (s.id, s.city, status, points, r["format"], Jsonb(r), status == "WATCH", self.now))
        for rule, reason in stops:
            self.conn.execute("INSERT INTO radar.blocks (story_id, rule, reason, blocked_at) VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING", (s.id, rule, reason, self.now))
        self.count[status] += 1

    def _earlier(self, s: rules.Story) -> int:
        """Earlier stories in which the same problem hit the same named place."""
        problem = events.problem([d.title for d in s.docs])
        if not s.places or not problem:
            return 0
        rows = self.conn.execute(
            f"""SELECT sd.story_id, d.title FROM documents d JOIN story_documents sd ON sd.document_id = d.id
                 WHERE sd.story_id <> %s AND {WHEN} BETWEEN %s AND %s
                   AND NOT EXISTS (SELECT 1 FROM labels l WHERE l.document_id = d.id AND l.value LIKE 'sensitive%%')""",
            (s.id, self.now - timedelta(days=CONFIG["archive_days"]), min(d.when for d in s.docs))).fetchall()
        return len({sid for sid, title in rows if problem[1].search(title) and facts.places(title, s.city) & s.places})

    def _air(self, city: str) -> str | None:
        n = self.conn.execute(
            """SELECT count(*) FROM aq_readings r JOIN aq_stations st ON st.id = r.station_id JOIN places p ON p.id = st.city_id
                WHERE p.name = %s AND r.is_measured AND r.measured_at BETWEEN %s AND %s""", (city, self.now - timedelta(days=1), self.now)).fetchone()[0]
        return f"LIVABLE holds {n} measured air readings for {city} from the last 24 h" if n else None

    def library(self) -> dict:
        """The owner's tracks and visuals, read once a run. Missing or unreachable means no suggestion, never a guess."""
        if self._library is None:
            self._library = {}
            for key, columns in (("tracks", TRACK_COLUMNS), ("visuals", VISUAL_COLUMNS)):
                if self.notion and self.ids.get(key):
                    try:
                        self._library[key] = self.notion.rows(self.ids[key], columns)
                    except ServiceError as exc:
                        self.failed.append(str(exc))
        return self._library

    # --- sending ------------------------------------------------------------------------------------------------
    def quiet(self) -> bool:
        start, end = CONFIG["quiet_hours"]
        return self._local().hour >= start or self._local().hour < end

    def send_due(self) -> None:
        """Nothing is queued: a story held in quiet hours is judged again at 6 am, and sent as it stands then."""
        rows = self.conn.execute(
            "SELECT result, was_watch, alerted_status, tap FROM radar.stories WHERE seen_at = %s ORDER BY score DESC", (self.now,)).fetchall()
        for r, was_watch, sent, tap in rows:
            if sent in LIVE and r["status"] in ("CONFLICT", "BLOCKED"):
                self.telegram.send(message.stop(r, tap), r["id"])  # a warning never waits for the morning
                self._sent(r, r["status"])
                self.count["stop warnings"] += 1
                continue
            if r["status"] not in LIVE or sent in (r["status"], "READY") or tap in ("skip", "wrong"):
                continue
            if not (r["score"] >= CONFIG["alert_score"] or was_watch or sent == "ALMOST"):
                continue
            if self.quiet() and not (r["priority"] and r["risk"]):
                self.count["held for quiet hours"] += 1
                continue
            self.telegram.send(message.alert(r, sent or ("WATCH" if was_watch else None)), r["id"], primary=not r["steps"][1]["ok"])
            self._sent(r, r["status"])
            self.count["alerts sent"] += 1

    def _sent(self, r: dict, status: str) -> None:
        self.conn.execute("""UPDATE radar.stories SET alerted_status = %s, alerted_at = %s, alerted_result = CASE WHEN %s THEN %s ELSE alerted_result END
                              WHERE story_id = %s""", (status, self.now, status in LIVE, Jsonb(r), r["id"]))
        self.conn.commit()  # at once, so a later failure cannot send it twice

    def followups(self) -> list[tuple[dict, dict, datetime, list[int]]]:
        """(new story, what was posted, when, documents that are new). The posted story itself counts when it has grown."""
        posted = self.conn.execute(
            "SELECT coalesce(alerted_result, result), tapped_at FROM radar.stories WHERE tap IN ('posted', 'reel') AND tapped_at > %s",
            (self.now - timedelta(days=FOLLOW_DAYS),)).fetchall()
        current = [r[0] for r in self.conn.execute(
            "SELECT result FROM radar.stories WHERE seen_at = %s AND status IN ('READY', 'ALMOST', 'WATCH', 'CONFLICT')", (self.now,))]
        out = []
        for old, at in posted:
            for r in current:
                if r["city"] != old["city"]:
                    continue
                if r["id"] == old["id"]:
                    fresh = sorted(set(r["documents"]) - set(old["documents"]))
                elif min(r["documents"]) > max(old["documents"]) and self._follows(old, r):
                    fresh = r["documents"]
                else:
                    continue
                if fresh:
                    out.append((r, old, at, fresh))
        return out

    def _follows(self, old: dict, new: dict) -> bool:
        """Same subject and same named place; or the headlines match by the existing grouping rule, whatever the date and numbers."""
        subject = old["event"] == new["event"] if old["event"] or new["event"] else bool(set(old["topics"]) & set(new["topics"]))
        if subject and set(old["places"]) & set(new["places"]):
            return True
        a = _load(self.conn, "d.id = ANY(%s)", (old["documents"],))
        b = _load(self.conn, "d.id = ANY(%s)", (new["documents"],))
        rarity = Rarity(a + b)
        return subject and any(same_story(without_numbers(x), without_numbers(y, when=x.when), rarity) for x in a for y in b)

    def send_followups(self) -> None:
        if self.quiet():
            return
        for r, old, at, fresh in self.followups():
            seen = self.conn.execute("SELECT documents FROM radar.followups WHERE posted_id = %s AND story_id = %s", (old["id"], r["id"])).fetchone()
            if seen and seen[0] >= len(r["documents"]):
                continue
            rows = self.conn.execute("SELECT title, coalesce(publisher, ''), url FROM documents WHERE id = ANY(%s) ORDER BY id", (fresh,)).fetchall()
            new = [{"title": t, "publisher": p, "url": u} for t, p, u in rows]
            self.telegram.send(message.followup(r, old, _day(at), new), r["id"])
            self.conn.execute("""INSERT INTO radar.followups VALUES (%s, %s, %s, %s) ON CONFLICT (posted_id, story_id)
                                 DO UPDATE SET documents = EXCLUDED.documents, sent_at = EXCLUDED.sent_at""", (old["id"], r["id"], len(r["documents"]), self.now))
            self.conn.commit()
            self.count["follow-ups sent"] += 1

    def digest(self, city: str) -> str:
        top = CONFIG["digest_top"]
        rows = [r[0] for r in self.conn.execute(
            "SELECT result FROM radar.stories WHERE seen_at = %s AND city = %s AND (tap IS NULL OR tap = 'posted' OR tap = 'reel') ORDER BY score DESC", (self.now, city))]
        pick = lambda *st: [r for r in rows if r["status"] in st][:top]  # noqa: E731
        ready = sorted(pick("READY"), key=lambda r: -r["score"])
        follow = [f"{r['title']}\n   you posted: {old['title']} ({_day(at)})" for r, old, at, _ in self.followups() if r["city"] == city]
        return message.digest(city, _day(self.now), (ready + pick("ALMOST"))[:top], pick("WATCH"), pick("CONFLICT"), follow)

    def send_digest(self, city: str) -> None:
        today = self._local().date().isoformat()
        text = None
        for name, there in (("telegram", self.telegram), ("notion", self.notion and self.ids.get("page"))):
            key = f"digest_{name}_{city}"
            if not there or self._state(key) == today:
                continue
            text = text or self.digest(city)
            if name == "telegram":
                self.telegram.send(text)
            else:
                self.notion.append(self.ids["page"], f"{city}, {_day(self.now)}", text)
            self._set(key, today)
            self.conn.commit()
            self.count["digests sent"] += 1

    # --- learning -----------------------------------------------------------------------------------------------
    def learning(self) -> dict:
        rows = self.conn.execute("SELECT story_id, coalesce(alerted_result, result), tap, tapped_at FROM radar.stories WHERE tap IS NOT NULL AND tapped_at > %s",
                                 (self.now - timedelta(days=30),)).fetchall()
        reach = self._reach(rows)
        least, step = CONFIG["learning_min_taps"], CONFIG["learning_step"]
        suggestions = []
        for part, weight in CONFIG["weights"].items():
            groups: dict[bool, list] = {True: [], False: []}
            for sid, r, tap, _ in rows:
                if tap != "wrong":
                    points = next(p["points"] for p in r["parts"] if p["part"] == part)
                    groups[points > 0].append((tap in ("posted", "reel"), reach.get(sid)))
            if min(len(g) for g in groups.values()) < least:
                continue
            used = {k: sum(u for u, _ in g) / len(g) for k, g in groups.items()}
            seen = {k: [v for _, v in g if v is not None] for k, g in groups.items()}
            gap = used[True] - used[False]
            note = f"you used {used[True]:.0%} of stories with it and {used[False]:.0%} without"
            if min(map(len, seen.values())) >= least:
                a, b = median(seen[True]), median(seen[False])
                note += f"; typical reach {a:,.0f} with, {b:,.0f} without"
                gap = (gap + (a - b) / max(a, b, 1)) / 2
            if abs(gap) >= 0.2:
                suggestions.append(f"- {message.NAMES[part]}: try {max(0, weight + (step if gap > 0 else -step))} instead of {weight}. In your taps, {note}. This is a pattern, not proof.")
        blocked = [{"id": sid, "rule": rule, "reason": reason, "url": None if rule in safety.NEVER_LINK or hide else url} for sid, rule, reason, url, hide in self.conn.execute(
            """SELECT b.story_id, b.rule, b.reason, s.result->>'url',
                      EXISTS (SELECT 1 FROM radar.blocks x WHERE x.story_id = b.story_id AND x.rule = ANY(%s))
                 FROM radar.blocks b LEFT JOIN radar.stories s USING (story_id) WHERE b.blocked_at > %s ORDER BY b.blocked_at DESC""",
            (list(safety.NEVER_LINK), self.now - timedelta(days=7)))]
        return {"taps": dict(Counter(r[2] for r in rows)), "suggestions": suggestions,
                "why_none": f"No suggestion: each part needs {least} tapped stories with it and {least} without, and a clear difference.",
                "wrong": [r for _, r, tap, at in rows if tap == "wrong" and at > self.now - timedelta(days=7)], "blocked": blocked}

    def _reach(self, rows) -> dict[int, float]:
        """Match Buffer's sent posts to tapped stories by shared words. Without Buffer, taps alone are used."""
        if not self.buffer:
            return {}
        try:
            posts = [(words(p["text"]), p["reach"]) for p in self.buffer.posts() if p["reach"] is not None]
        except ServiceError as exc:
            self.failed.append(str(exc))
            return {}
        out = {}
        for sid, r, tap, _ in rows:
            if tap in ("posted", "reel"):
                k = r.get("kit") or {}
                mine = words(" ".join([r["title"], k.get("hook", ""), k.get("hook_hi", ""), *k.get("what_happened", [])]))
                best = max(posts, key=lambda p: len(p[0] & mine), default=None)
                if best and len(best[0] & mine) >= 4:
                    out[sid] = best[1]
        return out

    def send_learning(self) -> None:
        week = self._local().strftime("%G-W%V")
        if self._state("learning") != week:
            self.telegram.send(message.learning(self.learning()))
            self._set("learning", week)
            self.conn.commit()


def without_numbers(d: Doc, when: datetime | None = None) -> Doc:
    out = copy(d)
    out.nums, out.when = set(), when or d.when
    return out


def _day(t: datetime) -> str:
    t = t.astimezone(IST)
    return f"{t.day} {t:%B %Y}"


def main() -> int:
    env = os.environ.get
    if not env("DATABASE_URL"):
        print("radar: DATABASE_URL is not set")
        return 2
    if not (env("TELEGRAM_BOT_TOKEN") and env("TELEGRAM_CHAT_ID")):
        print("radar: Telegram is not set up yet; skipping")
        return 0
    try:
        with httpx.Client(timeout=30) as client, psycopg.connect(env("DATABASE_URL")) as conn:
            radar = Radar(
                conn, datetime.now(timezone.utc), Telegram(env("TELEGRAM_BOT_TOKEN"), env("TELEGRAM_CHAT_ID"), client),
                Notion(env("NOTION_TOKEN"), client) if env("NOTION_TOKEN") else None, Reader(HttpFetcher()),
                Buffer(env("BUFFER_API_KEY"), client) if env("BUFFER_API_KEY") else None,
                {"page": env("NOTION_DIGEST_PAGE_ID"), "tracks": env("NOTION_TRACKS_DB_ID"), "visuals": env("NOTION_VISUALS_DB_ID")})
            radar.run()
    except Exception as exc:  # never a traceback: it could print a story into the public log
        print(f"radar: failed ({type(exc).__name__})")
        return 1
    print("radar: " + ", ".join(f"{n} {what}" for what, n in sorted(radar.count.items())))
    for f in dict.fromkeys(radar.failed):
        print(f"radar: {f}")
    return 1 if radar.failed else 0


if __name__ == "__main__":
    sys.exit(main())
