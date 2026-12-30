"""Around's trust rules: LIVABLE's own calls, old numbers below fresh ones, and the nightly re-check file."""
import datetime
import importlib.util
import json
import os
import re

from test_around_areas import browse
from test_nearme_data import DATA, ROOT, build

spec = importlib.util.spec_from_file_location("recheck_numbers", ROOT / "backend/scripts/recheck_numbers.py")
recheck = importlib.util.module_from_spec(spec)
spec.loader.exec_module(recheck)

ZONE7 = next(p["n"] for s in DATA["cities"]["bhopal"]["services"] if s.get("area") == "Zone 7" for p in s["phones"] if p["label"].startswith("Water works"))
HTML = "(type('paani nahi zone 7'),els.nmRes.innerHTML)"
# the page on 1 Jan 2027, with these calls on record
NEW_YEAR = "Date.now=()=>Date.parse('2027-01-01T06:00:00Z');LIVABLE_NEARME.cities.bhopal.calls=%s"


def water(calls="{}", extra=""):
    page = re.sub(r"<svg.*?</svg>", "", browse(HTML, NEW_YEAR % calls + ";" + extra))
    main = re.search(r'class="ar-call[^"]*" href="tel:(\d+)"[^>]*>[^<]*</a>(?:<small class="ar-called">(.*?)</small>)?', page)
    return main[1], main[2] or "", re.findall(r'<li><a class="btn" href="tel:(\d+)"', re.search(r'<ul class="ar-ph">(.*?)</ul>', page, re.S)[1])


def test_a_recorded_call_shows_its_date():
    assert water()[:2] == (ZONE7, "")  # no call on record, so nothing is said
    n, note, _ = water(json.dumps({ZONE7: {"called": "2026-12-30", "answered": True, "called_note": "Took a <complaint>."}}))
    assert (n, note) == (ZONE7, "Last called by LIVABLE: 30 Dec 2026. Someone answered. Took a &lt;complaint&gt;.")


def test_an_old_or_unanswered_number_goes_below_a_fresher_one():
    for why, calls, extra in (
        ("nobody answered", {ZONE7: {"called": "2026-12-30", "answered": False}}, ""),
        ("old call", {ZONE7: {"called": "2026-09-01", "answered": True}}, ""),
        ("old page", {}, "for(const s of LIVABLE_NEARME.cities.bhopal.services)if(s.area)s.checked='2026-09-01'"),
    ):
        n, note, others = water(json.dumps(calls), extra)
        assert n == "155304" and note == "" and others[-1] == ZONE7, why
    # when every number is old, the usual order stays and each one says so
    n, note, _ = water(extra="Date.now=()=>Date.parse('2027-06-01T06:00:00Z')")
    assert (n, note) == (ZONE7, "Due for a re-check.")


def test_112_stays_first_whatever_the_dates_say():
    first = browse("(on.input({target:{id:'nmQ',value:'aag lag gayi'}}),/class=\"ar-big\" href=\"tel:(\\d+)\"/.exec(els.nmRes.innerHTML)[1])",
                   NEW_YEAR % '{"112":{"called":"2026-01-01","answered":false}}')
    assert first == "112"


def problems(data):
    """Rows in "calls" that break the rules, and contacts called verified without an answered call."""
    out = []
    for city, c in data["cities"].items():
        calls, known = c.get("calls", {}), [p for s in c["services"] + data["national"] for p in s["phones"]] + ([c["next"]] if c.get("next") else [])
        known += [p for g in c.get("guides", []) + data["guides"] for p in g["phones"]]
        for n, r in calls.items():
            if n not in {build.tel(p) for p in known}:
                out.append(f"{city} {n}: not a number Around shows")
            if not re.fullmatch(r"\d{4}-\d\d-\d\d", r.get("called", "")) or r["called"] > datetime.date.today().isoformat() or not isinstance(r.get("answered"), bool):
                out.append(f"{city} {n}: needs a past date and answered true or false")
        for s in c["services"]:
            if s["label"] == "verified" and not (s["phones"] and all(calls.get(build.tel(p), {}).get("answered") for p in s["phones"])):
                out.append(f"{s['id']}: verified without an answered call")
    return out


def test_calls_are_real_rows_and_verified_needs_one():
    assert problems(DATA) == []
    bad = json.loads(json.dumps(DATA))
    b = bad["cities"]["bhopal"]
    b["calls"] = {"99999": {"called": "2026-12-01", "answered": True}, "155304": {"called": "soon", "answered": "yes"}}
    b["services"][0]["label"] = "verified"
    assert len(problems(bad)) == 3
    css = (ROOT / "frontend/styles.css").read_text(encoding="utf-8")
    assert not re.search(r"\.lab\.verified\s*,|,\s*\.lab\.verified", css)  # its colour is shared with no other label


DAY = datetime.date(2027, 1, 20)


def rows(*r):
    return [(DAY - datetime.timedelta(days=ago), "bhopal", n, kind, k) for ago, n, kind, k in r]


SAMPLE = rows((1, "155304", "failed", 5), (2, "155304", "worked", 2), (3, "1912", "failed", 9), (3, "1912", "worked", 1),
              (1, "181", "failed", 2), (1, "181", "worked", 2), (14, "108", "failed", 50), (1, "5550001", "failed", 99), (0, ZONE7, "failed", 1))


def test_the_recheck_file_from_sample_data():
    text = recheck.report(SAMPLE, DATA, DAY)
    # more failed than worked, within 14 days, worst first; a tie, an old answer and a made-up number stay out
    assert re.findall(r"^- \[ \] Bhopal: \*\*(\d+)\*\*", text, re.M) == ["1912", "155304", ZONE7]
    assert "20 Jan 2027" in text and "not proof" in text
    assert "Zone 7: Water works and sewage" in text and not re.search(r"[ऀ-ॿ]", text)  # the job, never the officer's name
    assert recheck.report([], DATA, DAY) == ""
    called = json.loads(json.dumps(DATA))
    called["cities"]["bhopal"]["calls"] = {"1912": {"called": "2027-01-18", "answered": True}}
    assert "**1912**" not in recheck.report(SAMPLE, called, DAY)


def test_the_nightly_job_writes_the_file_and_forgets_yesterdays_connections(conn, monkeypatch, tmp_path):
    day = recheck.today()
    conn.execute("INSERT INTO around_counts (day, city, need, number, kind, n) VALUES (%s, 'bhopal', 'water', '155304', 'failed', 3), (%s, 'bhopal', 'ad', '1912', 'failed', 3)", (day, day))
    for d in (day, day - datetime.timedelta(days=1)):
        conn.execute("INSERT INTO around_seen (day, who, what) VALUES (%s, 'x', '*')", (d,))
        conn.execute("INSERT INTO around_salt (day) VALUES (%s)", (d,))
    conn.commit()
    monkeypatch.setenv("DATABASE_URL", os.environ["TEST_DATABASE_URL"])
    recheck.main(tmp_path / "recheck.md")
    text = (tmp_path / "recheck.md").read_text(encoding="utf-8")
    assert "**155304**" in text and "**1912**" not in text
    assert conn.execute("SELECT day FROM around_seen").fetchall() == conn.execute("SELECT day FROM around_salt").fetchall() == [(day,)]
