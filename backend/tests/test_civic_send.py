"""The daily email, browser messages and the nightly tidy-up (livable/civic). No test reaches the network: every service is a stand-in."""
import base64
import datetime
import io
import json
import re

import httpx
import pytest
from complaint_db import Visitor, db, roles  # noqa: F401 fixtures
from PIL import Image
from test_report_form import node

from livable.civic import NEED, channels, digest, nightly
from livable.civic.outside import Mail, OutsideError, Photos, Push

DAY = datetime.date(2026, 12, 26)


def jpeg(side=(800, 600)):
    """A noisy picture, the hardest kind to make small, with a camera note in it."""
    Image.effect_noise(side, 90).convert("RGB").save(b := io.BytesIO(), "JPEG", quality=95, comment=b"GPS 23.25 77.41")
    return b.getvalue()


PHOTO = jpeg()


class World:
    """Supabase's photo store and the email service, as the code sees them."""

    def __init__(self, photo=PHOTO, mail_status=200, mail_body="{}"):
        self.mails, self.deleted, self.photo, self.mail_status, self.mail_body, self.keys = [], [], photo, mail_status, mail_body, []
        self.http = httpx.Client(transport=httpx.MockTransport(self.answer))
        self.photos, self.mail = Photos("https://p.test", "sb_secret_x", self.http), Mail("re_x", "LIVABLE <c@livable.today>", "reply@livable.today", self.http)

    def answer(self, r):
        if r.url.host == "api.resend.com":
            self.keys.append(r.headers["Idempotency-Key"])
            if self.mail_status == 200:
                self.mails.append(json.loads(r.content))
            return httpx.Response(self.mail_status, text=self.mail_body)
        assert r.headers["apikey"] == "sb_secret_x" and "authorization" not in r.headers
        if r.method == "DELETE":
            self.deleted += json.loads(r.content)["prefixes"]
        else:
            return httpx.Response(200, content=self.photo)
        return httpx.Response(200, json=[])


def one(db, sql, *a):  # noqa: F811
    r = db.execute(sql, a).fetchone()
    db.commit()
    return r


def confirmed():
    """The real channels, as they will be once BMC Sanitation has an address: none is known yet, so nothing real can be sent."""
    c = channels()
    c["bhopal"]["departments"]["bmc_sanitation"]["email"] = {"status": "official", "to": "sanitation@example.gov.in", "source": "bmc_home", "says": "test"}
    return c


def every_kind():
    return {c: d | {"sending": list(d["needs"])} for c, d in confirmed().items()}


def send(db, w, day=DAY):  # noqa: F811
    """Everything not on hold is approved and every kind of complaint is on. test_pilot.py has the owner's review and the pilot's own list."""
    db.execute("UPDATE civic.complaints SET approved_on = civic.today() WHERE hold IS NULL")
    db.commit()
    return digest.run(db, every_kind(), w.photos, w.mail, day)


def test_only_official_addresses_get_an_email(db):  # noqa: F811
    v = lambda n: Visitor(db, f"49.36.1.{n}")  # noqa: E731
    v(1).file(what="Kachra <b>5 din</b> se")
    v(2).file(need="power", area="Indrapuri", pin="462023")
    v(3).file(city="dehradun", need="roads", area="Rajpur Road", pin="248001")
    water, _ = v(4).file(city="dehradun", need="water", area="Rajpur Road", pin="248001")
    w = World()
    out = send(db, w)
    official = {d["email"]["to"] for c in confirmed().values() for d in c["departments"].values() if d["email"]["status"] == "official"}
    assert out == {"sent": 3, "complaints": 3, "no_channel": 1, "failed": 0}
    assert sorted(m["to"][0] for m in w.mails) == ["nagarnigam.ddn@gmail.com", "sanitation@example.gov.in", "secitybhopal@gmail.com"] and {m["to"][0] for m in w.mails} <= official
    assert v(4).call("complaint_track", water)["status"] == "registered" and "seurban" not in json.dumps(w.mails)


def test_the_email_is_complete_bilingual_and_safe(db):  # noqa: F811
    a, _ = Visitor(db).file(what="Kachra <b>5 din</b> se", p_ward=80, p_zone=18, p_name="Asha")
    Visitor(db, "49.36.1.9").call("complaint_metoo", a, "f" * 40)
    w = World()
    send(db, w)
    m = w.mails[0]
    for part in (a, "Garbage piled up", "कचरा जमा है", "Kolar, 462042, Ward 80, Zone 18", "Asha", "Days open", "https://livable.today/track/" + a, "not a government website", "सरकारी वेबसाइट नहीं"):
        assert part in m["html"] and part in m["text"], part
    assert [f["filename"] for f in m["attachments"]] == [f"{a}-problem.jpg", f"{a}-place.jpg"] and "&lt;b&gt;" in m["html"] and "<b>5" not in m["html"]
    assert m["reply_to"] == "reply@livable.today" and m["from"].endswith("@livable.today>") and re.search("[ऀ-ॿ]", m["subject"])


def test_one_email_a_day_and_the_timeline_says_when(db):  # noqa: F811
    code, _ = Visitor(db).file()
    w = World()
    assert send(db, w)["sent"] == 1
    Visitor(db, "49.36.1.2").file()
    assert send(db, w)["sent"] == 0 and len(w.mails) == 1  # a later run the same day
    assert send(db, w, DAY + datetime.timedelta(1))["sent"] == 1
    assert "still open: 1" in w.mails[1]["text"] and code in w.mails[1]["text"] and w.mails[1]["text"].count("problem.jpg") == 1
    t = Visitor(db).call("complaint_track", code)
    sent = [e for e in t["events"] if e["kind"] == "sent"]
    assert t["status"] == "sent" and sent[0]["note"] == {"dept": "bmc_sanitation", "to": "sanitation@example.gov.in", "by": "email"}
    assert one(db, "SELECT count(*) FROM civic.sends")[0] == 2


def test_a_failed_email_is_not_called_sent_and_is_tried_again_once(db):  # noqa: F811
    code, _ = Visitor(db).file()
    out = send(db, World(mail_status=500))
    assert out["failed"] == 1 and Visitor(db).call("complaint_track", code)["status"] == "registered"
    # the service got the first try after all: same key, new text, so it answers 409 and nobody is written to twice
    again = World(mail_status=409, mail_body='{"name":"invalid_idempotent_request"}')
    assert send(db, again)["sent"] == 1 and not again.mails and again.keys == ["digest-2026-12-26-bhopal-bmc_sanitation"]
    with pytest.raises(OutsideError, match="HTTP 409"):
        World(mail_status=409, mail_body='{"name":"concurrent_idempotent_requests"}').mail.send("a@b", "s", "h", "t", "k")


def test_held_complaints_and_unreadable_photos_wait_for_the_owner(db):  # noqa: F811
    Visitor(db).file(what="Padosi Sharma ne kachra phenka")
    code, _ = Visitor(db, "49.36.1.2").file(need="power")
    w = World(photo=b"not a picture")
    assert send(db, w)["sent"] == 0 and not w.mails
    assert one(db, "SELECT hold, approved_on FROM civic.complaints WHERE code = %s", code) == ("photo missing or unreadable", None)


def test_an_address_that_left_its_page_gets_nothing(db):  # noqa: F811
    Visitor(db).file()
    db.execute("INSERT INTO civic.channel_checks (city, source, state, since) VALUES ('bhopal', 'bmc_home', 'changed', civic.today())")
    assert send(db, World()) == {"sent": 0, "complaints": 0, "no_channel": 1, "failed": 0}


def test_ninety_days_after_closing_everything_private_is_gone_and_the_count_stays(db):  # noqa: F811
    done, _ = Visitor(db).file(p_name="Asha")
    fresh, _ = Visitor(db, "49.36.1.2").file()
    db.execute("UPDATE civic.complaints SET status = 'fixed', fixed_on = civic.today() - 90, made_on = civic.today() - 99 WHERE code = %s", (done,))
    names = [n for (n,) in db.execute("SELECT unnest(ARRAY[photo, photo_place]) || '.jpg' FROM civic.complaints WHERE code = %s", (done,))]
    db.execute("INSERT INTO storage.objects (bucket_id, name) VALUES ('complaints', 'left-over.jpg')")
    db.execute("UPDATE storage.objects SET created_at = now() - interval '2 days'")
    w = World()
    out = nightly.tidy(db, w.photos)
    assert out == {"no_update": 0, "emptied": 1, "photos_deleted": 3} and sorted(w.deleted) == sorted([*names, "left-over.jpg"])
    assert one(db, "SELECT what, name, official_no FROM civic.complaints WHERE code = %s", done) == ("", None, None)
    row = Visitor(db).sql("SELECT status, days FROM public_complaints WHERE code = %s", (done,))
    assert row == [("fixed", 9)] and nightly.tidy(db, w.photos)["emptied"] == 0


def test_sixty_quiet_days_is_no_update_and_still_open(db):  # noqa: F811
    code, _ = Visitor(db).file()
    db.execute("UPDATE civic.complaints SET last_on = civic.today() - 60, made_on = civic.today() - 60")
    assert nightly.tidy(db, None)["no_update"] == 1
    assert Visitor(db).sql("SELECT status, days FROM public_complaints") == [("no_update", 60)]
    Visitor(db, "49.36.1.3").call("complaint_metoo", code, "e" * 40)  # somebody says it is still there
    assert Visitor(db).sql("SELECT status FROM public_complaints") == [("registered",)]


def test_unfinished_uploads_and_old_marks_go(db):  # noqa: F811
    Visitor(db).new()
    Visitor(db, "49.36.1.2").file()
    db.execute("UPDATE civic.complaints SET started_at = now() - interval '2 days'")
    db.execute("UPDATE civic.phones SET on_day = civic.today() - 3")
    nightly.tidy(db, None)
    assert one(db, "SELECT (SELECT count(*) FROM civic.complaints), (SELECT count(*) FROM civic.phones)") == (1, 0)


def test_browser_messages_are_signed_empty_and_forgotten_when_refused(db):  # noqa: F811
    ec = pytest.importorskip("cryptography.hazmat.primitives.asymmetric.ec")
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
    code, _ = Visitor(db).file()
    for end in ("https://fcm.googleapis.com/fcm/send/live", "https://fcm.googleapis.com/fcm/send/dead"):
        Visitor(db).call("complaint_push", code, end, True)
    send(db, World())
    seen = []

    def service(r):
        seen.append(r)
        return httpx.Response(410 if r.url.path.endswith("dead") else 201)

    push = Push(base64.urlsafe_b64encode(b"\x07" * 32).decode().rstrip("="), "mailto:a@livable.today", httpx.Client(transport=httpx.MockTransport(service)))
    assert digest.tell_browsers(db, push) == 1 and digest.tell_browsers(db, push) == 0
    assert all(r.content == b"" for r in seen) and one(db, "SELECT count(*) FROM civic.pushes")[0] == 1
    token, key = re.fullmatch(r"vapid t=(\S+), k=(\S+)", seen[0].headers["Authorization"]).groups()
    un = lambda s: base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))  # noqa: E731
    head, claims, sig = token.split(".")
    assert json.loads(un(claims))["aud"] == "https://fcm.googleapis.com" and len(un(key)) == 65
    raw = un(sig)
    ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), un(key)).verify(encode_dss_signature(int.from_bytes(raw[:32], "big"), int.from_bytes(raw[32:], "big")), f"{head}.{claims}".encode(), ec.ECDSA(hashes.SHA256()))


def test_the_email_and_the_site_use_the_same_names():
    site = node("require('./civic.js');return LIVABLE_CIVIC.needs.map(n=>[n,LIVABLE_CIVIC.needIn(n,'en'),LIVABLE_CIVIC.needIn(n,'hi')])")
    assert {n: (en, hi) for n, en, hi in site} == NEED
