"""Write the re-check file: Around's numbers that more people said failed than worked in the last 14 days.

  uv run python scripts/recheck_numbers.py recheck.md     needs DATABASE_URL
The file is shown in a public place, so it holds no counts and no officer's name: a few anonymous taps are a reason to call, not proof.
An empty list writes an empty file. A number LIVABLE has called ("calls" in nearme-data.js) returns only for answers given after that day.
"""
import datetime
import re
import sys
from pathlib import Path

import psycopg

from livable.migrate import database_url

sys.path.insert(0, str(Path(__file__).parent))
import build_site_pages as site  # noqa: E402

DAYS = 14


def today():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date()


def failing(rows, data, day):
    """rows: (day, city, number, kind, n). Returns [(city, number)], the most failed first."""
    score = {}
    for when, city, number, kind, n in rows:
        call = data["cities"].get(city, {}).get("calls", {}).get(number)
        if when <= day - datetime.timedelta(days=DAYS) or (call and when.isoformat() <= call["called"]):
            continue
        score[city, number] = score.get((city, number), 0) + {"failed": n, "worked": -n}.get(kind, 0)
    return sorted((k for k, v in score.items() if v > 0), key=lambda k: (-score[k], k))


def listed_as(data, city, number):
    """What Around says the number is, without the officer's name. '' when it is not one of Around's: anyone can count a made-up number."""
    c = data["cities"].get(city, {})
    for s in c.get("services", []) + data["national"]:
        for p in s["phones"]:
            if site.tel(p) == number:
                return f'{s["name"]}: {re.sub(r",[^,]*[ऀ-ॿ].*$", "", p["label"])}'
    if (n := c.get("next")) and n["n"] == number:
        return n["name"]
    return next((g["authority"] for g in c.get("guides", []) + data["guides"] for p in g["phones"] if site.tel(p) == number), "")


def report(rows, data, day):
    lines = [f"- [ ] {data['cities'][c]['name']}: **{n}**, {name}" for c, n in failing(rows, data, day) if (name := listed_as(data, c, n))]
    if not lines:
        return ""
    return "\n".join([
        f"In the {DAYS} days to {site.day(day.isoformat())}, more people told Around that these numbers did not work than that they did. "
        "The answers are anonymous and unchecked, so this is a list to call, not proof that a number is dead. Worst first.", "", *lines, "",
        "After calling one, add its row to `calls` in `frontend/nearme-data.js` (the rule is at the top of that file). It then leaves this list.", ""])


def main(out):
    day = today()
    with psycopg.connect(database_url()) as conn:
        rows = conn.execute("SELECT day, city, number, kind, n FROM around_counts WHERE day > %s AND kind <> 'call' AND need <> 'ad'",
                            (day - datetime.timedelta(days=DAYS),)).fetchall()
        # the daily limit's scrambled addresses never outlive the night
        conn.execute("DELETE FROM around_seen WHERE day < %s", (day,))
        conn.execute("DELETE FROM around_salt WHERE day < %s", (day,))
        conn.execute("DELETE FROM ask_seen WHERE day < %s", (day,))
    text = report(rows, site.load_data(), day)
    Path(out).write_text(text, encoding="utf-8")
    print(text or "Nothing to re-check.")


if __name__ == "__main__":
    main(sys.argv[1])
