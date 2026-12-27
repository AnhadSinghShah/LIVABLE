"""The Bhopal pilot, one test or more for each of the owner's ten points (docs/complaints.md)."""
import base64
import datetime
import io
import json
import re

import psycopg
import pytest
from complaint_db import Visitor, db, roles  # noqa: F401 fixtures
from PIL import Image
from test_civic_counts import CARD, END, NOV, D, file20, row
from test_civic_send import DAY, World, confirmed, jpeg, one
from test_complaint_admin import after, desk  # noqa: F401 fixture
from test_report_form import SITE, node
from test_track import CM, SENT, page, text

from livable.civic import channels, digest, letters, nightly, receipts
from livable.civic.outside import stamped

ROOT = SITE.parent
TICK = datetime.timedelta(1)


def read(name):
    return (SITE / name).read_text(encoding="utf-8")


def go(db, w=None, day=DAY):  # noqa: F811
    return digest.run(db, confirmed(), (w or World()).photos, (w or World()).mail, day)


def dev(n):
    return f"{n:040d}"


def refused(why, f, *a, **k):
    with pytest.raises(psycopg.errors.RaiseException, match=why):
        f(*a, **k)


# 1. only the listed kinds are emailed; the rest are counted and pointed to 181
def test_1_only_garbage_to_bmc_sanitation_is_emailed(db, desk):  # noqa: F811
    c = confirmed()
    assert c["bhopal"]["sending"] == ["garbage"] and c["bhopal"]["needs"]["garbage"]["dept"] == "bmc_sanitation" and c["dehradun"]["sending"] == []
    codes = {n: Visitor(db, f"49.36.3.{i}").file(need=n)[0] for i, n in enumerate(("garbage", "power", "roads", "streetlight"))}
    for code in codes.values():
        desk.do(code, "approve")
    w = World()
    assert go(db, w)["complaints"] == 1 and [m["to"] for m in w.mails] == [["sanitation@example.gov.in"]]
    assert codes["garbage"] in w.mails[0]["text"] and not any(codes[n] in w.mails[0]["text"] for n in ("power", "roads", "streetlight"))
    assert len(Visitor(db).sql("SELECT code FROM public_complaints")) == 4  # every kind is still taken, tracked and counted
    # adding a kind to the list is all it takes
    more = {k: v | {"sending": ["garbage", "roads"]} for k, v in c.items() if k == "bhopal"}
    assert digest.run(db, more, w.photos, w.mail, DAY + TICK)["complaints"] == 1 and codes["roads"] in w.mails[1]["text"]


def test_1_sanitation_is_its_own_department_and_gets_nothing_until_it_has_an_address(db, desk):  # noqa: F811
    d = channels()["bhopal"]
    assert d["departments"]["bmc_sanitation"]["email"] == {"status": "unknown"} and [n for n, v in d["needs"].items() if v["dept"] == "bmc_sanitation"] == ["garbage"]
    code, _ = Visitor(db).file()
    desk.do(code, "approve")
    w = World()
    assert digest.run(db, channels(), w.photos, w.mail, DAY)["sent"] == 0 and not w.mails  # never the general BMC address instead
    p = text(page())
    assert "no official complaint email for BMC Sanitation" in p and "File on CM Helpline 181 to get an official number" in p and "6:30 pm list" not in p


def test_1_every_other_kind_points_to_181_with_ready_text():
    p = page(need="power")
    assert "File on CM Helpline 181 to get an official number" in text(p) and "Please give me a complaint number" in p and "6:30 pm list" not in p


# 2. the official number first, on every open complaint
def test_2_181_comes_before_the_timeline_with_the_plain_sentence():
    for change in ({}, SENT, {"need": "power"}, {"status": "no_update", "days": 61}, {"status": "closed", "closed_on": "2026-12-25"}):
        p = page(**change)
        assert "LIVABLE’s email does not start an official time limit; a CM Helpline number does." in p and p.index("tk181") < p.index("cv-line")
        assert "Get an official complaint number: file on 181" in p and 'href="tel:181"' in p
    assert 'id="tkNo"' not in page() and 'id="tkNo"' in page(mine=True)  # only the reporter's phone can add it
    assert "tk181" not in page(**CM, official_on="2026-12-23") and "tk181" not in page(status="fixed", fixed_on="2026-12-26")


# 3. 6:30 pm, approved only, one at a time on a phone
def test_3_unapproved_waits_and_goes_the_day_it_is_approved(db, desk):  # noqa: F811
    code, _ = Visitor(db).file()
    look = lambda: desk.call("complaint_admin_queue", None)  # noqa: E731
    w = World()
    assert look()["waiting"] == 1 and go(db, w)["sent"] == 0 and not w.mails
    desk.do(code, "approve")
    assert look()["waiting"] == 0 and go(db, w, DAY + TICK)["sent"] == 1
    held, _ = Visitor(db, "49.36.1.2").file()
    desk.do(held, "hold")
    assert (look()["waiting"], look()["held"]) == (0, 1) and go(db, w, DAY + 2 * TICK)["sent"] == 0
    assert [c["code"] for c in desk.queue("HELD")] == [held]
    desk.do(held, "approve")
    assert go(db, w, DAY + 3 * TICK)["sent"] == 1


def test_3_the_email_job_starts_at_half_past_six_in_the_evening():
    crons = re.findall(r'cron: "(\d+) (\d+) \* \* \*"', (ROOT / ".github/workflows/complaints.yml").read_text())
    evening = sorted((int(h) * 60 + int(m) + 330) for m, h in crons if int(h) < 18)
    assert evening[0] == 18 * 60 + 30 and evening[-1] < 24 * 60


def test_3_the_desk_shows_one_complaint_with_three_buttons():
    js = read("admin.js")
    for part in ("card(rows[at])", "'approve','Approve'", "'hold',c.approved_on?'Undo approval':'Hold'", ">Remove</button>", "waiting for you"):
        assert part in js
    assert ".cv-do{position:sticky;bottom:0" in read("civic.css")


# 4. photos in the email itself, small and marked; no link anywhere
def test_4_photos_are_attached_small_marked_and_without_camera_notes(db, desk):  # noqa: F811
    code, _ = Visitor(db).file()
    desk.do(code, "approve")
    big = jpeg((1600, 1200))
    assert len(big) > 900_000 and b"GPS" in big
    w = World(photo=big)
    go(db, w)
    m = w.mails[0]
    assert [a["filename"] for a in m["attachments"]] == [f"{code}-problem.jpg", f"{code}-place.jpg"]
    for a in m["attachments"]:
        b = base64.b64decode(a["content"])
        assert len(b) <= 300_000 and b"GPS" not in b and not Image.open(io.BytesIO(b)).getexif()
    assert set(re.findall(r"https?://[^\s'\"<]+", m["html"] + m["text"])) == {f"https://livable.today/track/{code}"} and "token" not in m["html"]


def test_4_the_code_is_written_on_the_photo():
    white = io.BytesIO()
    Image.new("RGB", (800, 600), "white").save(white, "JPEG")
    a, b = (Image.open(io.BytesIO(stamped(white.getvalue(), c, 300_000))) for c in ("LIV-BPL-7K4M9Q", "LIV-BPL-222222"))
    bar = lambda im: im.crop((0, im.height - 40, im.width, im.height)).convert("L")  # noqa: E731
    assert bar(a).getextrema()[1] > 200 and bar(a).tobytes() != bar(b).tobytes()  # white letters, different for each code
    assert a.crop((0, 0, 800, 500)).tobytes() == b.crop((0, 0, 800, 500)).tobytes()


def test_4_nothing_can_make_a_photo_link():
    for f in [*(ROOT / "backend/livable/civic").glob("*.py"), SITE / "admin.js", SITE / "track.js", SITE / "civic.js"]:
        assert "/object/sign" not in f.read_text(encoding="utf-8") and "/object/public" not in f.read_text(encoding="utf-8")


# 5. three honest end states, two taps, reminders
def test_5_two_devices_make_it_fixed_and_one_does_not(db):  # noqa: F811
    code, _ = Visitor(db).file()
    a, b = Visitor(db, "49.36.8.1"), Visitor(db, "49.36.8.2")
    look = lambda: Visitor(db).sql("SELECT status, fix_taps FROM public_complaints")[0]  # noqa: E731
    assert a.call("complaint_fixed", code, dev(1)) == 1 and a.call("complaint_fixed", code, dev(1)) == 1 and look() == ("registered", 1)
    b.call("complaint_metoo", code, dev(3))  # still open: the first tap no longer counts
    assert look() == ("registered", 0) and a.call("complaint_fixed", code, dev(1)) == 1
    assert b.call("complaint_fixed", code, dev(2)) == 2 and look()[0] == "fixed"
    e = Visitor(db).call("complaint_track", code)["events"][-1]
    assert e["kind"] == "fixed" and e["note"] == {"by": "two"} and "Two people said it is fixed" in page(status="fixed", fixed_on="2026-12-26", events=[{"on": "2026-12-26", **e}])


def test_5_one_after_photo_is_enough_and_the_owner_can_undo(db, desk):  # noqa: F811
    v = Visitor(db)
    code, own = v.file()
    after(v, code, own)
    desk.do(code, "fixed")
    assert v.call("complaint_track", code)["status"] == "fixed"
    desk.do(code, "not_fixed")
    t = v.call("complaint_track", code)
    assert t["status"] == "registered" and t["fixed_on"] is None and "fixed" not in [e["kind"] for e in t["events"]]


def test_5_reminded_on_the_check_day_and_seven_days_later_only(db):  # noqa: F811
    code, _ = Visitor(db).file()
    Visitor(db).call("complaint_push", code, "https://fcm.googleapis.com/fcm/send/x", True)
    seen = []
    for days in range(20):  # the complaint gets a day older each time
        db.execute("UPDATE civic.pushes SET due = false")
        if days:
            db.execute("UPDATE civic.complaints SET made_on = made_on - 1, reminded_on = reminded_on - 1")
        db.commit()
        if nightly.remind(db, channels()):
            seen.append(days)
    first = channels()["bhopal"]["check_days"]
    assert seen == [first, first + 7] and "is it fixed?" in read("sw.js") and "क्या ठीक हुआ?" in read("sw.js")


def test_5_the_states_are_counted_apart_and_no_update_is_never_not_fixed():
    limit = channels()["bhopal"]["needs"]["garbage"]["limit"]["days"]
    old = END - datetime.timedelta(65)
    rows = [row(D(11, 2), fixed=D(11, 4)), row(D(11, 2), closed=D(11, 9)), row(old), row(D(11, 20))]
    got = receipts.receipts(rows, channels(), NOV, END)["bhopal", "city", ""]
    assert [got[k] for k in ("fixed", "closed", "no_update", "open")] == [1, 1, 1, 1] and got["longest"] == 10
    quiet = row(old, to="cm", on=END - datetime.timedelta(limit))  # its limit ended, and nobody has said anything for 60 days
    assert receipts.receipts([quiet], channels(), NOV, END)["bhopal", "city", ""]["late"] == 0
    tiles = node(CARD + 'return X.tiles({open:1,closed:2,no_update:3,new:6,fixed:4,median:5,late_of:0,late:0,marked:2,reopened:1,longest:9},true)')
    for name in ("Fixed (resident-confirmed)", "Closed by department (not confirmed)", "No update"):
        assert name in tiles


# 6. nothing below 20
def test_6_no_figures_below_twenty(db):  # noqa: F811
    codes = file20(db)
    db.execute("UPDATE civic.complaints SET made_on = %s, last_on = %s WHERE code = %s", (D(12, 1), D(12, 1), codes[0]))  # 19 in November
    db.commit()
    look = lambda: dict(Visitor(db).sql("SELECT scope, counts IS NOT NULL FROM public_receipts WHERE month = %s", (NOV,)))  # noqa: E731
    w, said = World(), []
    receipts.make(db, channels(), D(12, 1))
    assert look() == {"city": True, "dept": False, "zone": False, "ward": False, "pin": False}
    assert letters.monthly(db, confirmed(), w.mail, D(12, 1))["months_sent"] == 0
    db.execute("UPDATE civic.complaints SET made_on = %s WHERE code = %s", (D(11, 10), codes[0]))
    receipts.make(db, channels(), D(12, 1))
    assert set(look().values()) == {True} and letters.monthly(db, confirmed(), w.mail, D(12, 1))["months_sent"] == 1
    # the private Telegram list: 19 in the last 30 days is silence
    db.execute("UPDATE civic.complaints SET made_on = %s", (D(12, 10),))
    db.execute("UPDATE civic.complaints SET made_on = %s WHERE code = %s", (D(10, 1), codes[0]))
    assert letters.weekly(db, channels(), said.append, D(12, 21)) == 0 and not said
    db.execute("UPDATE civic.complaints SET made_on = %s", (D(12, 10),))
    assert letters.weekly(db, channels(), said.append, D(12, 21)) == 10


def test_6_the_pages_say_not_enough_reports():
    assert node(CARD + "return X.few()") == "Not enough reports yet"
    for f in ("month.js", "wards.js", "working.js"):
        assert "X.few()" in read(f), f


# 7. gaming
def test_7_the_fourth_vote_from_one_connection_does_not_count(db):  # noqa: F811
    code, _ = Visitor(db).file()
    same = Visitor(db, "49.36.9.1")
    assert [same.call("complaint_metoo", code, dev(n)) for n in range(3)] == [1, 2, 3]
    refused("enough", same.call, "complaint_metoo", code, dev(9))
    refused("enough", same.call, "complaint_fixed", code, dev(9))  # me-too and fixed share the three
    assert Visitor(db).sql("SELECT metoo, fix_taps FROM public_complaints") == [(3, 0)]
    assert Visitor(db, "49.36.9.2").call("complaint_metoo", code, dev(9)) == 4
    other, _ = Visitor(db, "49.36.9.3").file()
    assert same.call("complaint_metoo", other, dev(1)) == 1  # another complaint has its own three
    db.execute("UPDATE around_seen SET day = day - 1")
    db.commit()
    assert same.call("complaint_metoo", code, dev(8)) == 5  # and a new day


def test_7_ten_actions_in_an_hour_are_flagged_and_stay_public(db, desk):  # noqa: F811
    code, _ = Visitor(db).file()
    desk.do(code, "approve")
    for n in range(9):
        Visitor(db, f"49.36.10.{n}").call("complaint_metoo", code, dev(n))
    assert desk.queue() == []
    Visitor(db, "49.36.10.99").call("complaint_metoo", code, dev(99))
    assert desk.queue()[0]["burst_on"] and Visitor(db).sql("SELECT metoo FROM public_complaints") == [(10,)]
    desk.do(code, "checked")
    assert desk.queue() == []
    assert {c for (c,) in db.execute("SELECT column_name FROM information_schema.columns WHERE table_schema = 'civic' AND table_name = 'acts'")} == {"complaint_id", "at"}


def test_7_actions_spread_over_the_day_are_not_a_burst(db, desk):  # noqa: F811
    code, _ = Visitor(db).file()
    desk.do(code, "approve")
    for n in range(12):
        Visitor(db, f"49.36.11.{n}").call("complaint_metoo", code, dev(n))
        db.execute("UPDATE civic.acts SET at = at - interval '10 minutes'")
        db.commit()
    assert desk.queue() == []


# 8. neutral words
def test_8_neutral_words_method_and_right_of_reply_under_every_count():
    n = node(CARD + "return [X.marked({marked:3,reopened:2}),X.note()]")
    assert n[0] == "Marked closed by department: 3. Residents later reported it still open: 2."
    assert "/methodology#complaints" in n[1] and "Departments can send corrections" in n[1] and "we publish them" in n[1]
    mailto = node("globalThis.LIVABLE_CONFIG={correctionsEmail:'a@b.in'};" + CARD + "return X.note()")
    assert "mailto:a@b.in" in mailto
    for f in ("month.js", "wards.js", "working.js"):
        assert "X.note()" in read(f), f
    page_words = " ".join(read(f) for f in ("civic.js", "track.js", "working.js", "wards.js", "month.js", "corrections.js", "methodology.html", "city.html", "month.html"))
    sent_words = " ".join(f.read_text(encoding="utf-8") for f in (ROOT / "backend/livable/civic").glob("*.py"))
    for bad in ("residents say", "say not fixed", "but not fixed", "नागरिक कहते हैं", "ignored"):
        assert bad not in page_words + sent_words, bad


def test_8_the_monthly_email_invites_corrections():
    c = channels()["bhopal"]["departments"]["bmc"]
    n = {"open": 5, "closed": 4, "no_update": 3, "new": 20, "fixed": 6, "median": 4, "late_of": 0, "late": 0, "marked": 5, "reopened": 1, "longest": 9}
    body = letters.monthly_letter("bhopal", c, n, NOV)[2]
    assert "Departments can send corrections by replying" in body and "Closed by department (not confirmed): 4" in body and "Residents later reported it still open: 1" in body


# 9. the hosts' logs, said plainly
def test_9_the_privacy_page_says_the_hosts_keep_logs():
    p = read("privacy.html")
    for part in ("Both keep standard server logs for a limited time", "up to 31 days", "1 to 90 days", "Neither has a setting to make this shorter"):
        assert part in p


# 10. Dehradun stays off
def test_10_dehradun_says_coming_soon_everywhere():
    assert "reportCities:['bhopal']" in read("config.js") and node("require('./config.js');" + CARD + "return [X.on('bhopal'),X.on('dehradun')]") == [True, False]
    assert "Coming soon in" in read("report.js") and "Coming soon" in read("working.js") and "X.on(city)" in read("month.js") and "reportCities.includes(city)" in read("nearme.js")
    assert json.loads(read("dehradun/channels.json"))["sending"] == []


# The name, and whose job it is
def test_the_feature_is_called_fix_it_in_both_languages():
    en, hi = node(CARD + "const a=[X.NAME,X.sub()];X.flip();return [a,[X.NAME,X.sub()]]")
    assert en[0] == hi[0] == '<span lang="en">Fix It</span>' and en[1] == "Report it. Track it. Make them fix it." and hi[1] != en[1]
    for f in ("city.html", "report.html", "track.html", "month.html", "admin.html", "privacy.html", "methodology.html", "pill.js", "sw.js", "month.js", "nearme.js"):
        assert "Fix It" in read(f), f
    for f in SITE.glob("*.*"):
        if f.suffix in (".html", ".js"):
            assert "What’s not working" not in f.read_text(encoding="utf-8"), f.name


def test_every_card_and_track_page_names_the_department():
    both = "require('./channels.js');" + CARD
    waits = lambda **c: node(both + f"return X.waits({json.dumps({'city': 'bhopal', 'need': 'garbage', 'status': 'registered'} | c)})")  # noqa: E731
    assert waits(status="sent", sent_on="2026-12-22") == "Waiting for BMC Sanitation"
    assert waits() == "Waiting for BMC Sanitation. Not sent to them yet"  # nobody official has it, so the wait is not put on them alone
    assert waits(status="fixed") == "Responsible department: BMC Sanitation" and waits(status="closed", closed_on="2026-12-25") == "Marked closed by BMC Sanitation, not confirmed"
    data = channels()
    for city, d in data.items():
        for need, v in d["needs"].items():
            said = waits(city=city, need=need)
            assert d["departments"][v["dept"]]["short"] in said and ("likely" in said) == (v["status"] == "likely"), (city, need)
    assert "Waiting for BMC Sanitation" in node(both + "return X.card({code:'LIV-BPL-7K4M9Q',city:'bhopal',need:'garbage',pin:'462042',days:5,metoo:0,status:'sent',sent_on:'2026-12-22'})")
    p = text(page(**SENT))
    assert "LIVABLE tracks this. BMC Sanitation has to fix it." in p and "Waiting for BMC Sanitation" in p and "का इंतज़ार" in page(hi=True, **SENT)
    for f in ("month.js", "wards.js", "admin.js", "report.js", "track.js"):
        assert "X.waits(" in read(f), f
