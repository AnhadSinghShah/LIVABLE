"""Complaints in the database: what is stored, who can read it, and the limits. Every call is made as the public role."""
import re

import psycopg
import pytest

from complaint_db import Visitor, db, roles  # noqa: F401

SECRET_COLUMNS = {"what", "name", "owner", "photo", "photo_place", "photo_after", "look", "hold", "official_no"}


def refused(why):
    return pytest.raises(psycopg.errors.RaiseException, match=f"^{why}")


def test_an_anonymous_complaint_has_no_name_address_or_device_anywhere(db):
    v = Visitor(db, "203.0.113.77")
    code, owner = v.file(what="Kachra pada hai, call 98260 12345 or me@x.in")
    everything = ""
    for schema, table in db.execute("SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('civic', 'public') AND tablename <> 'spatial_ref_sys'").fetchall():
        everything += str(db.execute(f'SELECT * FROM {schema}."{table}"').fetchall())
    assert code in everything
    for secret in ("203.0.113.77", v.device, owner, "98260", "12345", "me@x.in"):
        assert secret not in everything, secret
    assert db.execute("SELECT name, what FROM civic.complaints").fetchone() == (None, "Kachra pada hai, call [removed] or [removed]")
    columns = {c for (c,) in db.execute("SELECT column_name FROM information_schema.columns WHERE table_schema = 'civic'")}
    assert not [c for c in columns if re.search(r"ip|addr|agent|browser|phone_?no|email|account|user", c)]


def test_the_public_can_read_only_the_view_and_the_view_has_nothing_private(db):
    v = Visitor(db)
    code, owner = v.file(what="Padosi Ramesh ka kachra", p_name="Asha Verma", area="House of Ramesh")
    for table in ("complaints", "complaint_events", "metoo", "phones", "reports", "pushes", "areas", "channel_checks"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            v.sql(f"SELECT * FROM civic.{table}")
    for sql in ("INSERT INTO public_complaints (code) VALUES ('x')", "UPDATE public_complaints SET status = 'fixed'", "DELETE FROM public_complaints", "SELECT * FROM around_seen",
                "SELECT around_who(current_date)", "SELECT civic.scramble('x')"):
        with pytest.raises((psycopg.errors.InsufficientPrivilege, psycopg.errors.ObjectNotInPrerequisiteState)):
            v.sql(sql)
    columns = {c for (c,) in db.execute("SELECT column_name FROM information_schema.columns WHERE table_name = 'public_complaints'")}
    assert not columns & SECRET_COLUMNS
    seen = str(v.sql("SELECT * FROM public_complaints")) + str(v.call("complaint_track", code)) + str(v.call("complaint_track", code, owner))
    for private in ("Asha", "Ramesh", owner, ".jpg"):
        assert private not in seen
    assert db.execute("SELECT hold FROM civic.complaints").fetchone() == ("may name a person",)
    # row rules are on everywhere, so a grant made by mistake still shows nothing
    assert db.execute("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'civic' AND c.relkind = 'r' AND NOT c.relrowsecurity").fetchone() == (0,)
    db.execute("GRANT USAGE ON SCHEMA civic TO anon")
    db.execute("GRANT SELECT ON civic.complaints TO anon")
    assert v.sql("SELECT * FROM civic.complaints") == []


def test_photos_go_in_only_where_expected_and_never_come_out(db):
    v = Visitor(db)
    n = v.new()
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        v.upload("anything.jpg")
    with refused("photo_missing"):
        v.call("complaint_done", n["code"], n["owner"], v.device)
    v.upload(n["photo"])
    with pytest.raises(psycopg.errors.UniqueViolation):
        v.upload(n["photo"])  # never replaced
    v.upload(n["place"])
    assert v.sql("SELECT * FROM storage.objects") == []
    assert v.sql("UPDATE storage.objects SET name = 'x'") is None and v.sql("DELETE FROM storage.objects") is None
    assert db.execute("SELECT count(*) FROM storage.objects WHERE name <> 'x'").fetchone() == (2,)
    assert v.sql("SELECT * FROM public_complaints") == []  # not a complaint until both photos are in
    v.call("complaint_done", n["code"], n["owner"], v.device)
    assert len(v.sql("SELECT * FROM public_complaints")) == 1
    late = Visitor(db).new()
    db.execute("UPDATE civic.complaints SET started_at = now() - interval '31 minutes' WHERE code = %s", (late["code"],))
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        v.upload(late["photo"])
    assert db.execute("SELECT public, allowed_mime_types FROM storage.buckets").fetchone() == (False, ["image/jpeg"])


def test_one_complaint_per_phone_in_three_days(db):
    v = Visitor(db)
    a, b = v.new(), v.new(look="0" * 16)  # two started at once: only the first to finish counts
    for n in (a, b):
        v.upload(n["photo"]), v.upload(n["place"])
    v.call("complaint_done", a["code"], a["owner"], v.device)
    with refused("too_soon"):
        v.call("complaint_done", b["code"], b["owner"], v.device)
    with refused("too_soon"):
        v.new()
    Visitor(db).file()  # another phone on the same connection is fine
    db.execute("UPDATE civic.phones SET on_day = on_day - 2")
    with refused("too_soon"):
        v.new()
    db.execute("UPDATE civic.phones SET on_day = on_day - 1")
    v.file()


def test_fifty_a_day_from_one_connection(db):
    for _ in range(50):
        Visitor(db).new()
    with refused("busy"):
        Visitor(db).new()
    Visitor(db, "49.36.1.2").new()


def test_the_same_photo_is_refused_even_after_a_resize(db):
    Visitor(db).file(look="ffff0000ffff0000")
    with refused("same_photo"):
        Visitor(db).new(look="ffff0000ffff000f")  # 4 of 64 marks differ
    Visitor(db).new(look="ffff0000ffff00ff")


@pytest.mark.parametrize("bad", [{"city": "delhi"}, {"need": "police"}, {"need": "fire"}, {"pin": "110001"}, {"pin": "248001"}, {"what": "x"}, {"what": "y" * 141}, {"area": ""},
                                 {"p_ward": 86}, {"p_zone": 22}, {"city": "dehradun"}, {"city": "dehradun", "pin": "248001", "p_ward": 101}, {"look": "zz"}, {"p_name": "n" * 61}])
def test_a_form_that_skips_the_page_is_checked_again(db, bad):
    with refused("bad_form"):
        Visitor(db).new(**bad)


def test_codes_are_random_and_the_secret_is_needed(db):
    codes = [Visitor(db, f"49.36.2.{i}").new()["code"] for i in range(40)]
    assert len(set(codes)) == 40 and all(re.fullmatch(r"LIV-BPL-[A-HJKMNP-Z2-9]{6}", c) for c in codes) and codes != sorted(codes)
    assert Visitor(db).new(city="dehradun", pin="248001", p_ward=100)["code"].startswith("LIV-DDN-")
    v = Visitor(db)
    code, owner = v.file()
    for wrong in ("", None, "0" * 64, code):
        for act in ("after", "after_done", "still_open", "dept_closed", "number"):
            with refused("not_yours"):
                v.call("complaint_say", code, wrong, act)
    with refused("not_found"):
        v.call("complaint_track", "LIV-BPL-222222")


def test_fixed_needs_a_photo_and_is_not_set_by_the_reporter(db):
    v = Visitor(db)
    code, owner = v.file()
    with refused("photo_missing"):
        v.call("complaint_say", code, owner, "after_done")
    photo = v.call("complaint_say", code, owner, "after")["photo"]
    with refused("photo_missing"):
        v.call("complaint_say", code, owner, "after_done")
    v.upload(photo)
    v.call("complaint_say", code, owner, "after_done")
    t = v.call("complaint_track", code)
    assert t["status"] == "registered" and t["after_on"] and t["fixed_on"] is None and "after_photo" in [e["kind"] for e in t["events"]]


def test_the_official_number_is_whole_only_on_the_reporters_phone(db):
    v = Visitor(db)
    code, owner = v.file()
    day = db.execute("SELECT civic.today()").fetchone()[0]
    for bad in ({"p_no": "<b>"}, {"p_no": "123456789", "p_to": "x"}, {"p_no": "123456789", "p_to": "cm", "p_on": "2999-01-01"}):
        with refused("bad_form"):
            v.call("complaint_say", code, owner, "number", **{"p_to": "cm", "p_on": day, **bad})
    v.call("complaint_say", code, owner, "number", p_no="123456789", p_to="cm", p_on=day)
    assert v.call("complaint_track", code, owner)["official_no"] == "123456789"
    other = v.call("complaint_track", code)
    assert other["official_no"] == "…789" and "123456789" not in str(other) and other["status"] == "escalated"


def test_me_too_once_per_phone_and_not_linkable(db):
    a, b = Visitor(db).file()[0], Visitor(db).file()[0]
    n = Visitor(db)
    assert [n.call("complaint_metoo", a, n.device), n.call("complaint_metoo", a, n.device), Visitor(db).call("complaint_metoo", a, "f" * 32), n.call("complaint_metoo", b, n.device)] == [1, 1, 2, 1]
    assert db.execute("SELECT count(DISTINCT who) FROM civic.metoo").fetchone() == (3,)  # the same phone looks different on each complaint
    assert n.sql("SELECT metoo FROM public_complaints WHERE code = %s", (a,)) == [(2,)]


def test_place_names_are_public_only_when_known(db):
    v = Visitor(db)
    v.file(area="Arera Colony")
    Visitor(db).file(area="Sharma ji ka ghar")
    assert sorted(v.sql("SELECT area FROM public_complaints"), key=str) == [("Arera Colony",), (None,)]


def test_abuse_reports_and_browser_messages(db):
    v = Visitor(db)
    code, _ = v.file()
    v.call("complaint_abuse", code, "fake, call 9826012345")
    assert db.execute("SELECT why FROM civic.reports").fetchone() == ("fake, call [removed]",)
    good = "https://fcm.googleapis.com/fcm/send/abc"
    v.call("complaint_push", code, good)
    for bad in ("http://fcm.googleapis.com/x", "https://evil.example/fcm.googleapis.com/", "https://fcm.googleapis.com.evil.example/x"):
        with refused("bad_form"):
            v.call("complaint_push", code, bad)
    v.call("complaint_push", code, good, False)
    assert db.execute("SELECT count(*) FROM civic.pushes").fetchone() == (0,)
