"""Public case pages in the database: joining, the ladder, reopening, photos shown only with consent, the audit log, the scorecard and the owner's numbers."""
import datetime
import io
import json

import psycopg
import pytest
from complaint_db import Visitor, db, roles  # noqa: F401 fixtures
from PIL import Image
from test_complaint_admin import Desk, after, desk  # noqa: F401 fixture

from livable.civic import nightly, publish


def refused(why):
    return pytest.raises(psycopg.errors.RaiseException, match=f"^{why}")


def older(db, days, code=None):  # noqa: F811
    db.execute("UPDATE civic.complaints SET made_on = made_on - %s::int WHERE code = coalesce(%s, code)", (days, code))


def test_one_photo_is_enough(db):  # noqa: F811
    v = Visitor(db)
    n = v.new()
    with refused("photo_missing"):
        v.call("complaint_done", n["code"], n["owner"], v.device)
    v.upload(n["photo"])
    v.call("complaint_done", n["code"], n["owner"], v.device)
    assert db.execute("SELECT status, photo_place FROM civic.complaints").fetchone() == ("registered", None)


def test_a_neighbour_joins_once_without_an_account(db):  # noqa: F811
    code, _ = Visitor(db).file()
    n = Visitor(db, "49.36.1.2")
    assert n.call("complaint_metoo", code, n.device) == n.call("complaint_metoo", code, n.device) == 1
    assert Visitor(db, "49.36.1.3").call("complaint_track", code)["metoo"] == 1


def test_a_ladder_message_is_the_residents_word_and_not_before_its_day(db):  # noqa: F811
    v = Visitor(db)
    code, _ = v.file()
    assert v.call("complaint_step", code, v.device, 0) == 1
    for step in (3, 21, 5, None):
        with refused("bad_form"):
            v.call("complaint_step", code, v.device, step)
    older(db, 8)
    assert v.call("complaint_step", code, v.device, 7) == v.call("complaint_step", code, v.device, 7) == 1
    n = Visitor(db, "49.36.1.2")
    assert n.call("complaint_step", code, n.device, 7) == 2
    t = v.call("complaint_track", code)
    assert [(s["step"], s["n"]) for s in t["steps"]] == [(0, 1), (7, 2)] and t["messages"] == 3
    assert t["status"] == "registered" and "sent" not in [e["kind"] for e in t["events"]]  # never "sent by LIVABLE", never "registered with the government"


def test_a_fixed_case_reopens_with_the_reporter_or_two_neighbours(db):  # noqa: F811
    v = Visitor(db)
    code, owner = v.file()
    a, b = Visitor(db, "49.36.1.2"), Visitor(db, "49.36.1.3")
    with refused("closed"):
        a.call("complaint_reopen", code, a.device)  # not fixed yet
    fix = lambda: [x.call("complaint_fixed", code, x.device) for x in (a, b)]  # noqa: E731
    fix()
    assert a.call("complaint_track", code)["status"] == "fixed"
    assert a.call("complaint_reopen", code, a.device) is False and a.call("complaint_reopen", code, a.device) is False
    assert b.call("complaint_reopen", code, b.device) is True
    t = v.call("complaint_track", code)
    assert t["status"] == "registered" and t["reopened_on"] and t["fixed_on"] is None and t["fix_taps"] == 0 and {"fixed", "reopened"} <= {e["kind"] for e in t["events"]}
    db.execute("DELETE FROM around_seen")
    fix()
    assert v.call("complaint_reopen", code, v.device, owner) is True
    db.execute("DELETE FROM around_seen")
    fix()
    db.execute("UPDATE civic.complaints SET fixed_on = fixed_on - 61")
    with refused("closed"):
        v.call("complaint_reopen", code, v.device, owner)


def test_still_not_fixed_takes_a_photo(db, desk):  # noqa: F811
    v = Visitor(db)
    code, owner = v.file()
    desk.do(code, "dept_closed", p_on=db.execute("SELECT civic.today()").fetchone()[0])
    assert v.call("complaint_track", code)["status"] == "closed"
    v.upload(v.call("complaint_say", code, owner, "still")["photo"])
    v.call("complaint_say", code, owner, "still_done")
    t = v.call("complaint_track", code)
    assert t["status"] == "registered" and t["reopened_on"] and t["still_on"] and {"still_open", "reopened"} <= {e["kind"] for e in t["events"]}
    assert desk.queue(code)[0]["still"].endswith(".jpg")


def jpeg():
    Image.new("RGB", (1400, 900), "#777").save(b := io.BytesIO(), "JPEG", comment=b"Phone X200")
    return b.getvalue()


class Store:
    def __init__(self, db):  # noqa: F811
        self.db, self.kept = db, {}

    def read(self, name):
        return jpeg()

    def add(self, name, picture, kind="image/jpeg"):
        self.kept[name] = picture
        self.db.execute("INSERT INTO storage.objects (bucket_id, name) VALUES ('cases', %s) ON CONFLICT DO NOTHING", (name,))

    def delete(self, names):
        for n in names:
            del self.kept[n]
        self.db.execute("DELETE FROM storage.objects WHERE bucket_id = 'cases' AND name = ANY(%s)", (names,))


def test_photos_are_shown_only_when_the_reporter_agreed_and_the_owner_looked(db, desk):  # noqa: F811
    db.execute("SELECT civic.open_bucket_cases()")
    shy, v = Visitor(db, "49.36.1.9"), Visitor(db)
    quiet, _ = shy.file()
    code, owner = v.file(p_show=True)
    store = Store(db)
    pictures = lambda: [n for n in store.kept if n.endswith(".jpg")]  # noqa: E731
    assert publish.run(db, store, store)["published"] == 0 and len(store.kept) == 2 and not pictures()  # two share pictures, words only
    with refused("bad_form"):
        desk.do(quiet, "photos_ok")  # nobody agreed to that one
    desk.do(code, "photos_ok")
    assert publish.run(db, store, store)["published"] == 1
    assert publish.run(db, store, store) == {"published": 0, "cards": 0, "taken_down": 0, "publish_failed": 0}
    t = v.call("complaint_track", code)
    assert t["before_pic"] + ".jpg" == pictures()[0] and t["after_pic"] is None and b"Phone" not in store.kept[pictures()[0]]
    assert t["before_pic"] not in str(db.execute("SELECT photo, photo_place FROM civic.complaints").fetchall())  # a new name: the private one is never told
    after(v, code, owner)
    assert publish.run(db, store, store)["published"] == 0  # the after-photo waits for the owner
    desk.do(code, "fixed")
    assert publish.run(db, store, store)["published"] == 1 and v.call("complaint_track", code)["after_pic"]
    # taken back: gone from the page at once, and from the store at the next run
    v.call("complaint_say", code, owner, "hide")
    t = v.call("complaint_track", code, owner)
    assert t["before_pic"] is t["after_pic"] is None and t["agreed"] is False
    assert publish.run(db, store, store)["taken_down"] == 2 and not pictures()
    assert shy.call("complaint_track", quiet)["before_pic"] is None
    desk.do(quiet, "remove", p_note="false")
    assert publish.run(db, store, store)["taken_down"] == 1  # a removed case keeps no share picture
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        v.sql("INSERT INTO storage.objects (bucket_id, name) VALUES ('cases', 'x.jpg')")


def test_the_share_picture_says_what_the_record_says():
    day = datetime.date(2026, 12, 27)
    row = {"status": "registered", "made_on": day, "fixed_on": None}
    assert publish.words(row)[0] == "Open since 27 Dec 2026"
    assert publish.words(row | {"status": "closed"})[0] == "Work claimed done, not verified"
    assert publish.words(row | {"status": "fixed", "fixed_on": day + datetime.timedelta(1)})[0] == "Verified fixed in 1 day"


def test_the_audit_log_names_the_side_and_nothing_private(db, desk):  # noqa: F811
    v = Visitor(db)
    code, owner = v.file(what="Kachra pada hai", p_name="Asha")
    desk.do(code, "approve")
    day = db.execute("SELECT civic.today()").fetchone()[0]
    v.call("complaint_say", code, owner, "number", "123456789", "cm", day)
    db.execute("UPDATE civic.complaints SET last_on = last_on - 61")
    db.execute("SELECT set_config('request.headers', '', false)")  # the nightly job is no visitor
    nightly.tidy(db, None)
    rows = db.execute("SELECT side, field, was, became FROM civic.audit ORDER BY id").fetchall()
    assert ("resident", "status", "uploading", "registered") in rows and ("owner", "approved_on", None, str(day)) in rows
    assert ("resident", "status", "registered", "escalated") in rows and ("job", "status", "escalated", "no_update") in rows
    assert not any(x in str(rows) for x in ("Asha", "Kachra", "123456789", owner))


def test_the_scorecard_counts_only_what_is_there(db, desk):  # noqa: F811
    s = Visitor(db).call("fixit_scorecard")
    assert s["cases"] == s["open"] == s["fixed"] == s["official"] == 0 and s["median_days"] is s["oldest"] is None and s["repeat"] == [] and len(s["weeks"]) == 8
    codes = [Visitor(db, f"49.36.2.{i}").file(pin="462016")[0] for i in range(4)]
    older(db, 9)
    older(db, 5, codes[1])
    a, b = Visitor(db, "49.36.1.2"), Visitor(db, "49.36.1.3")
    for x in (a, b):
        x.call("complaint_metoo", codes[0], x.device)
        x.call("complaint_fixed", codes[2], x.device)
    s = a.call("fixit_scorecard", "bhopal")
    assert (s["cases"], s["open"], s["fixed"], s["joined"], s["median_days"]) == (4, 3, 1, 2, 9)
    assert s["oldest"]["code"] == codes[1] and s["oldest"]["days"] == 14 and s["repeat"] == [{"pin": "462016", "need": "garbage", "n": 4}]
    assert s["weeks"][0]["fixed"] == 1 and sum(w["new"] for w in s["weeks"]) == 4
    assert a.call("fixit_scorecard", "dehradun")["cases"] == 0


def test_daily_totals_and_the_owners_numbers(db, desk):  # noqa: F811
    v = Visitor(db)
    for what, source in (("start", "whatsapp"), ("start", "google"), ("sent", "whatsapp"), ("share", "direct"), ("broken", "direct")):
        v.call("fixit_tally", what, source)
    for bad in (("steal", "google"), ("start", "https://x"), (None, "google"), ("start", None)):
        with refused("bad_form"):
            v.call("fixit_tally", *bad)
    code, owner = v.file(p_ward=80, p_zone=18)
    older(db, 4)
    v.call("complaint_step", code, v.device, 3)
    n = desk.call("complaint_admin_stats")
    assert n["tally"] == {"start": 2, "sent": 1, "share": 1, "broken": 1} and n["sources"] == {"whatsapp": 1, "google": 1} and n["steps"] == {"3": 1}
    assert n["cases"] == 1 and n["wards"][0]["ward"] == 80 and n["oldest"][0]["code"] == code and n["average"] is None and n["audit"]
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        v.call("complaint_admin_stats")
    with refused("not_admin"):
        Desk(db, "22222222-2222-2222-2222-222222222222").call("complaint_admin_stats")
    assert "49.36" not in json.dumps(n)


def test_a_correction_reaches_only_the_owner_and_its_address_goes_when_done(db, desk):  # noqa: F811
    v = Visitor(db)
    v.call("correction_new", "/guide/garbage", "This number is wrong", "a@b.in")
    with refused("bad_form"):
        v.call("correction_new", "/x", "no")
    k = desk.call("complaint_admin_queue")["corrections"]
    assert [(c["page"], c["reply_to"]) for c in k] == [("/guide/garbage", "a@b.in")]
    desk.call("correction_done", k[0]["id"])
    assert desk.call("complaint_admin_queue")["corrections"] == [] and db.execute("SELECT reply_to FROM civic.corrections").fetchone() == (None,)
    for _ in range(3):
        v.call("correction_new", "/x", "One more thing")
    with refused("busy"):
        for _ in range(3):
            v.call("correction_new", "/x", "One more thing")


def test_look_alikes_are_shown_to_the_owner(db, desk):  # noqa: F811
    a, b = Visitor(db).file()[0], Visitor(db, "49.36.1.2").file()[0]
    Visitor(db, "49.36.1.3").file(need="roads")
    assert desk.queue(b)[0]["near"] == [a]
