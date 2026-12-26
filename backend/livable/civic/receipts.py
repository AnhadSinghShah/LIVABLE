"""The public counts, worked out only from LIVABLE's own complaint records. frontend/methodology.html#complaints says the same in plain words.

Every complaint made by the last day counted is in exactly one of four states on that day:
  fixed      resident-confirmed: an after-photo the owner approved, or two devices that said so
  closed     the department marked it closed and nobody has reported it open since: not confirmed
  no_update  nothing happened for 60 days. Never counted as "not fixed"
  open       everything else
Also: new (made in the month), fixed (confirmed in the month), median days to those fixes, longest (days the oldest open one is open),
  marked, reopened   not fixed, and marked closed by the department; how many of those were later reported still open
  late_of, late      complaints whose official limit ended in the month and were fixed or open that day, and how many were open.
                     Only where an official limit exists and an official office took the complaint
"""
from __future__ import annotations

import calendar
import datetime
from collections import Counter
from statistics import median

from psycopg.types.json import Jsonb

from livable.civic.nightly import QUIET_DAYS

ENOUGH = 20  # complaints made in the month before a place or department has public figures (0036 holds the public view to the same)
BACK = 3  # finished months counted again every night, so a late change is caught and shown


def month_of(d: datetime.date, back: int = 0) -> datetime.date:
    n = d.year * 12 + d.month - 1 - back
    return datetime.date(n // 12, n % 12 + 1, 1)


def end_of(month: datetime.date) -> datetime.date:
    return month.replace(day=calendar.monthrange(month.year, month.month)[1])


def limit_end(r: dict, need: dict) -> datetime.date | None:
    limit = need.get("limit")
    if not limit or not r["official_on"] or (limit["from"] == "helpline") != (r["official_to"] == "cm"):
        return None
    return r["official_on"] + datetime.timedelta(limit["days"])


def state(r: dict, day: datetime.date) -> str:
    if r["fixed_on"] and r["fixed_on"] <= day:
        return "fixed"
    if r["closed_on"] and r["closed_on"] <= day and not reopened(r, day):
        return "closed"
    return "no_update" if max((x for x in [r["made_on"], *r["acts"]] if x <= day), default=day) <= day - datetime.timedelta(QUIET_DAYS) else "open"


def reopened(r: dict, day: datetime.date) -> bool:
    return any(r["closed_on"] <= x <= day for x in r["denied"])


def count(rows: list[dict], needs: dict, month: datetime.date, day: datetime.date) -> dict:
    """day: the last day counted, today or the month's end."""
    now = [(r, state(r, day)) for r in rows if r["made_on"] <= day]
    n = Counter(s for _, s in now)
    fixed = [r for r, s in now if s == "fixed" and r["fixed_on"] >= month]
    marked = [r for r, s in now if s != "fixed" and r["closed_on"] and r["closed_on"] <= day]
    ends = [state(r, e) for r, _ in now if (e := limit_end(r, needs[r["need"]])) and month <= e and (e < day or e == day == end_of(month))]
    return {"open": n["open"], "closed": n["closed"], "no_update": n["no_update"], "new": sum(r["made_on"] >= month for r, _ in now), "fixed": len(fixed),
            "median": median((r["fixed_on"] - r["made_on"]).days for r in fixed) if fixed else None,
            "late_of": sum(s in ("fixed", "open") for s in ends), "late": ends.count("open"),
            "marked": len(marked), "reopened": sum(reopened(r, day) for r in marked),
            "longest": max(((day - r["made_on"]).days for r, s in now if s == "open"), default=0)}


def receipts(rows: list[dict], channels: dict, month: datetime.date, day: datetime.date) -> dict:
    """{(city, scope, id): counts} for every place and department with at least one complaint so far."""
    groups: dict = {}
    for r in rows:
        if r["made_on"] > day:
            continue
        c = r["city"]
        for scope, sid in (("city", ""), ("dept", channels[c]["needs"][r["need"]]["dept"]), ("zone", r["zone"]), ("ward", r["ward"]), ("pin", r["pin"])):
            if sid is not None:
                groups.setdefault((c, scope, str(sid)), []).append(r)
    return {k: count(v, channels[k[0]]["needs"], month, day) for k, v in groups.items()}


def raw(conn) -> list[dict]:
    """denied: the days somebody reported it open after the department closed it. acts: every day something happened, as civic.complaints.last_on follows it."""
    cur = conn.execute("""SELECT city, need, pin, ward, zone, made_on, closed_on, fixed_on, official_to, official_on,
            ARRAY(SELECT e.on_day FROM civic.complaint_events e WHERE e.complaint_id = c.id AND (e.kind = 'reopened' OR e.kind = 'dept_closed' AND e.note->>'by' = 'resident')) AS denied,
            ARRAY(SELECT e.on_day FROM civic.complaint_events e WHERE e.complaint_id = c.id AND e.kind NOT IN ('registered', 'no_update', 'after_refused')
                  UNION SELECT m.on_day FROM civic.metoo m WHERE m.complaint_id = c.id UNION SELECT f.on_day FROM civic.fixvotes f WHERE f.complaint_id = c.id) AS acts
        FROM civic.complaints c WHERE status NOT IN ('uploading', 'removed')""")
    names = [x.name for x in cur.description]
    return [dict(zip(names, r)) for r in cur]


def make(conn, channels: dict, today: datetime.date) -> dict:
    """Write this month's counts and check the last finished ones. A finished month that changed is corrected and the change is listed in public."""
    rows, wrote, changed = raw(conn), 0, 0
    for back in range(BACK, -1, -1):
        month = month_of(today, back)
        final = back > 0
        new = receipts(rows, channels, month, end_of(month) if final else today)
        old = {(c, s, i): (n, f) for c, s, i, n, f in conn.execute("SELECT city, scope, scope_id, counts, final FROM civic.receipts WHERE month = %s", (month,))}
        nothing = count([], {}, month, today)
        for key in new.keys() | old.keys():
            now = new.get(key, nothing)
            was, was_final = old.get(key, (None, False))
            if was_final and was != now:
                diff = [k for k in now if was.get(k) != now[k]]
                conn.execute("INSERT INTO civic.receipt_changes (month, city, scope, scope_id, was, became) VALUES (%s, %s, %s, %s, %s, %s)",
                             (month, *key, Jsonb({k: was.get(k) for k in diff}), Jsonb({k: now[k] for k in diff})))
                changed += 1
            if (was, was_final) != (now, final) or not final:
                conn.execute("""INSERT INTO civic.receipts (month, city, scope, scope_id, counts, final, made_on) VALUES (%s, %s, %s, %s, %s, %s, %s)
                                ON CONFLICT (month, city, scope, scope_id) DO UPDATE SET counts = excluded.counts, final = excluded.final, made_on = excluded.made_on""",
                             (month, *key, Jsonb(now), final, today))
                wrote += 1
    conn.commit()
    return {"receipts": wrote, "changed": changed}
