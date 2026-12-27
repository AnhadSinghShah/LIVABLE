"""The owner's desk: who gets in, what each button does, and that a login alone opens nothing."""
import json
import re
import subprocess

import psycopg
import pytest
from complaint_db import Visitor, db, roles  # noqa: F401 fixtures
from test_civic_send import World, one, send
from test_report_form import SITE

ME, OTHER = "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"


class Desk(Visitor):
    """Somebody signed in to Supabase, as the REST layer hands them over."""

    def __init__(self, db, who=ME):  # noqa: F811
        super().__init__(db)
        self.who = who

    def sql(self, sql, args=()):
        with self.db.transaction():
            self.db.execute("SELECT set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": self.who, "role": "authenticated"}),))
            self.db.execute("SET LOCAL ROLE authenticated")
            cur = self.db.execute(sql, args)
            rows = cur.fetchall() if cur.description else None
            self.db.execute("RESET ROLE")
            self.db.execute("SELECT set_config('request.jwt.claims', '', true)")
            return rows

    def queue(self, code=None):
        return self.call("complaint_admin_queue", code)["complaints"]

    def do(self, code, act, **k):
        return self.call("complaint_admin_do", code, act, **k)


@pytest.fixture()
def desk(db):  # noqa: F811
    db.execute("SELECT civic.open_bucket_admin()")
    db.execute("INSERT INTO civic.admins VALUES (%s)", (ME,))
    db.commit()
    return Desk(db)


def after(v, code, own):
    v.upload(v.call("complaint_say", code, own, "after")["photo"])
    v.call("complaint_say", code, own, "after_done")


def test_only_the_owners_login_gets_in(db, desk):  # noqa: F811
    code, _ = Visitor(db).file(p_name="Asha")
    assert desk.queue()[0]["name"] == "Asha" and desk.sql("SELECT count(*) FROM storage.objects")[0][0] == 2
    other = Desk(db, OTHER)
    for sql, args in (("SELECT complaint_admin_queue()", ()), ("SELECT complaint_admin_do(%s, 'remove', 'false')", (code,))):
        with pytest.raises(psycopg.errors.RaiseException, match="not_admin"):
            other.sql(sql, args)
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            Visitor(db).sql(sql, args)
    assert other.sql("SELECT count(*) FROM storage.objects")[0][0] == 0 and Visitor(db).sql("SELECT count(*) FROM storage.objects")[0][0] == 0
    for who in (desk, other):  # not even the owner's login can read the tables or let another login in
        for sql in ("SELECT * FROM civic.complaints", "INSERT INTO civic.admins VALUES (gen_random_uuid())"):
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                who.sql(sql)


def test_held_or_removed_before_the_email_is_never_sent(db, desk):  # noqa: F811
    v = [Visitor(db, f"49.36.1.{n}") for n in range(3)]
    a, b, c = (x.file(need=n)[0] for x, n in zip(v, ("garbage", "garbage", "roads")))
    desk.do(a, "hold")
    desk.do(b, "remove", p_note="private")
    w = World()
    send(db, w)
    assert c in w.mails[0]["text"] and a not in w.mails[0]["text"] and b not in w.mails[0]["text"]
    t = v[1].call("complaint_track", b)
    assert t["status"] == "removed" and t["events"][0]["note"] == {"reason": "private"} and Visitor(db).sql("SELECT code FROM public_complaints WHERE code = %s", (b,)) == []
    with pytest.raises(psycopg.errors.RaiseException, match="bad_form"):
        desk.do(a, "remove", p_note="Sharma ji lied")  # never free text in public
    desk.do(a, "approve")
    assert one(db, "SELECT hold FROM civic.complaints WHERE code = %s", a)[0] is None


def test_fixed_needs_the_photo_and_the_owner(db, desk):  # noqa: F811
    v = Visitor(db)
    code, own = v.file()
    with pytest.raises(psycopg.errors.RaiseException, match="photo_missing"):
        desk.do(code, "fixed")
    after(v, code, own)
    assert v.call("complaint_track", code)["status"] != "fixed" and desk.queue()[0]["after"]
    desk.do(code, "refuse")
    assert v.call("complaint_track", code)["after_on"] is None
    after(v, code, own)
    desk.do(code, "fixed")
    t = v.call("complaint_track", code)
    assert t["status"] == "fixed" and t["fixed_on"] and t["events"][-1]["kind"] == "fixed" and desk.queue() == []


def test_a_place_name_is_public_only_once_approved_and_can_be_corrected(db, desk):  # noqa: F811
    code, _ = Visitor(db).file(area="Verma Kirana ke paas")
    twin, _ = Visitor(db, "49.36.1.2").file(area="sarvodaya colony")
    look = lambda c: Visitor(db).sql("SELECT area FROM public_complaints WHERE code = %s", (c,))[0][0]  # noqa: E731
    assert look(code) is None and look(twin) is None
    desk.do(code, "area", p_note="Sarvodaya Colony")
    assert look(code) == "Sarvodaya Colony" and look(twin) == "sarvodaya colony"
    third, _ = Visitor(db, "49.36.1.3").file(area="Sarvodaya colony")
    assert look(third)


def test_the_departments_word_and_number(db, desk):  # noqa: F811
    code, _ = Visitor(db).file()
    today = one(db, "SELECT civic.today()")[0]
    desk.do(code, "number", p_note="BMC/77", p_to="dept", p_on=today)
    desk.do(code, "dept_closed", p_on=today)
    t = Visitor(db).call("complaint_track", code)
    assert (t["official_to"], t["official_no"], t["closed_on"]) == ("dept", "…", str(today)) and t["status"] == "closed"
    assert {"by": "dept", "date": str(today)} in [e["note"] for e in t["events"]]
    with pytest.raises(psycopg.errors.RaiseException, match="bad_form"):
        desk.do(code, "number", p_note="<b>", p_to="dept", p_on=today)


def test_abuse_reports_reach_the_desk_and_leave_when_checked(db, desk):  # noqa: F811
    code, _ = Visitor(db).file()
    send(db, World())
    assert desk.queue() == []
    Visitor(db).call("complaint_abuse", code, "fake photo")
    assert [r["why"] for r in desk.queue()[0]["reports"]] == ["fake photo"]
    desk.do(code, "checked")
    assert desk.queue() == [] and desk.queue(code.lower())[0]["code"] == code


def test_the_page_is_private_and_every_reason_has_public_words():
    html, js, track = ((SITE / f).read_text(encoding="utf-8") for f in ("admin.html", "admin.js", "track.js"))
    assert "noindex" in html and "cloudflareinsights" not in html and "/admin\n  X-Robots-Tag: noindex" in (SITE / "_headers").read_text(encoding="utf-8")
    assert "/admin" not in (SITE / "sitemap.xml").read_text(encoding="utf-8") and "sb_secret" not in js and "service_role" not in js
    keys = lambda t, name: set(re.findall(r"(\w+):[\['']", re.search(name + r"=\{(.*?)\};", t, re.S)[1]))  # noqa: E731
    assert keys(js, "REASONS") == keys(track, "GONE") == {"false", "same", "private", "abuse", "not_civic"}


def test_the_sign_in_says_which_thing_is_wrong():
    js = (SITE / "admin.js").read_text(encoding="utf-8")
    order = [js.index(t) for t in ("r.status===429", "r.status>=500", "j.error_code==='email_not_confirmed'", "Wrong email or password.")]
    assert order == sorted(order)


def test_the_search_takes_a_link_a_code_or_its_last_six_signs():
    line = next(x for x in (SITE / "admin.js").read_text(encoding="utf-8").splitlines() if x.startswith("const codeIn="))
    typed = [" https://livable.today/track/liv-bpl-c3fyw4 ", "LIV-BPL-C3FYW4", "c3fyw4", "HELD"]
    out = subprocess.run(["node", "-e", f"{line}console.log({json.dumps(typed)}.map(codeIn).join())"], capture_output=True, text=True, check=True).stdout.strip()
    assert out == "LIV-BPL-C3FYW4,LIV-BPL-C3FYW4,LIV-BPL-C3FYW4,HELD"
