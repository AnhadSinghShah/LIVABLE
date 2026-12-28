"""The security rules in docs/security.md that must not slip: headers, keys, workflows, who can read what, the bot check, photos and backups."""
import base64
import datetime
import hashlib
import importlib.util
import io
import re
from pathlib import Path

import httpx
import psycopg
import pytest
from complaint_db import Visitor, db, roles  # noqa: F401 fixtures
from PIL import Image
from test_civic_send import jpeg

from livable.civic import photos as photo_check
from livable.civic.outside import Photos, clean

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "frontend"
FLOWS = {p.name: p.read_text(encoding="utf-8") for p in (ROOT / ".github" / "workflows").glob("*.yml")}

spec = importlib.util.spec_from_file_location("complaints_backup", ROOT / "backend" / "scripts" / "complaints_backup.py")
backup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backup)


# ---------- the site's files
def test_no_secret_key_is_in_the_site():
    for path in SITE.rglob("*"):
        if path.is_file():
            data = path.read_bytes()
            for secret in (b"sb_secret_", b"service_role\"", b"-----BEGIN", b"postgresql://", b"re_live", b"eyJhbGciOi"):
                assert secret not in data, (path.name, secret)


def test_every_page_has_a_strict_policy():
    for path in SITE.rglob("*.html"):
        if path.name.startswith("google") or path == SITE / "pitch.html":  # Google's own file: its policy is in _headers. The demo: the next test
            continue
        found = re.findall(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)"', path.read_text(encoding="utf-8"))
        assert len(found) == 1, path.name
        rules = dict(r.strip().split(" ", 1) for r in found[0].split(";"))
        assert rules["default-src"] == "'self'" and rules["base-uri"] == "'none'" and rules["form-action"] == "'none'", path.name
        assert "unsafe" not in found[0] and "*" not in found[0] and " http:" not in found[0], path.name
        assert ("challenges.cloudflare.com" in found[0]) == (path.name == "report.html"), path.name


def test_the_pitch_demo_can_send_nothing_and_runs_only_its_own_script():
    """One file that also opens from a phone's downloads, so its script and styles are inside it. The script is allowed by its hash, never by 'unsafe-inline'."""
    html = (SITE / "pitch.html").read_text(encoding="utf-8")
    [policy] = re.findall(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)"', html)
    [script] = re.findall(r"<script>(.*?)</script>", html, re.S)
    digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
    assert dict(r.strip().split(" ", 1) for r in policy.split(";")) == {
        "default-src": "'none'", "script-src": f"'sha256-{digest}'", "style-src": "'unsafe-inline'", "img-src": "data: blob:", "font-src": "data:",
        "connect-src": "'none'", "form-action": "'none'", "base-uri": "'none'"}
    assert '<meta name="robots" content="noindex">' in html


def headers():
    rules, rule = {}, None
    for line in (SITE / "_headers").read_text(encoding="utf-8").splitlines():
        if line.startswith("/"):
            rule = rules[line] = []
        elif line.startswith("  "):
            rule.append(line.strip())
    return rules


def test_headers():
    every = headers()["/*"]
    for h in ("Strict-Transport-Security: max-age=31536000; includeSubDomains", "X-Content-Type-Options: nosniff", "Referrer-Policy: strict-origin-when-cross-origin"):
        assert h in every
    assert "frame-ancestors 'none'" in next(h for h in every if h.startswith("Content-Security-Policy"))
    for path, rule in headers().items():
        for h in (h for h in rule if h.startswith("Permissions-Policy")):
            assert (path == "/report") == ("camera=(self)" in h), path
            assert (path in ("/report", "/", "/nearme", "/nearme/*", "/fix/*", "/hi/fix/*")) == ("geolocation=(self)" in h), path
            assert path == "/*" or rule[rule.index(h) - 1] == "! Permissions-Policy"  # rules that fit one address are joined


def test_security_txt():
    text = (SITE / ".well-known" / "security.txt").read_text(encoding="utf-8")
    assert "Contact: mailto:complaints@livable.today" in text
    until = datetime.datetime.fromisoformat(re.search(r"^Expires: (.*)$", text, re.M)[1])
    assert until - datetime.datetime(2026, 12, 27, tzinfo=datetime.UTC) < datetime.timedelta(366)


# ---------- the workflows
def test_actions_are_pinned_and_every_workflow_says_what_it_may_do():
    for name, text in FLOWS.items():
        for used in re.findall(r"uses:\s*(.*)", text):
            assert re.fullmatch(r"[\w./-]+@[0-9a-f]{40} # v\d+", used), (name, used)
        assert re.search(r"^permissions:\n  \w", text, re.M) and "write-all" not in text and "pull_request_target" not in text, name


def test_the_supabase_secret_key_is_only_in_the_complaints_job():
    assert [n for n, t in FLOWS.items() if "secrets.SUPABASE_SECRET_KEY" in t] == ["complaints.yml"]
    assert "upload-artifact" not in "".join(FLOWS.values())  # anyone can download those from a public repository


# ---------- the database
def test_row_rules_are_on_for_every_table_and_the_public_reads_only_the_safe_views(db):
    rows = db.execute("""SELECT n.nspname || '.' || c.relname, c.relkind::text, c.relrowsecurity, has_table_privilege('anon', c.oid, 'SELECT'), has_table_privilege('authenticated', c.oid, 'SELECT'),
                                has_table_privilege('anon', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE') OR has_table_privilege('authenticated', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE')
                           FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                          WHERE n.nspname IN ('public', 'civic', 'radar') AND c.relkind IN ('r', 'v', 'm', 'p') AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e')""").fetchall()
    assert len(rows) > 30
    assert [n for n, kind, rules, *_ in rows if kind == "r" and not rules] == []
    safe = {"public.public_complaints", "public.public_receipts", "public.public_receipt_changes"}
    assert {n for n, _, _, anon, signed_in, _ in rows if anon or signed_in} == safe
    assert not [n for n, *_, write in rows if write]
    # every table is in the list a person reads
    listed = (ROOT / "docs" / "security.md").read_text(encoding="utf-8")
    assert [n for n, kind, *_ in rows if kind == "r" and f"`{n.split('.')[1]}`" not in listed] == []


def test_visitors_cannot_write_the_map_projections(db):
    db.execute("GRANT ALL ON spatial_ref_sys TO anon")  # as the hosted database has it, and will not let us change
    v = Visitor(db)
    for q in ("INSERT INTO spatial_ref_sys (srid) VALUES (2000)", "UPDATE spatial_ref_sys SET srtext = ''", "DELETE FROM spatial_ref_sys"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            v.sql(q)
    v.sql("SELECT count(*) FROM spatial_ref_sys")


# ---------- the bot check
def refused(why):
    return pytest.raises(psycopg.errors.RaiseException, match=f"^{why}\n")


def test_no_complaint_is_saved_without_a_fresh_yes_from_cloudflare(db):
    v = Visitor(db)
    for token, why in ((None, "human"), ("", "human"), ("x" * 3000, "human"), ("a-made-up-one", "human"), ("another-form", "human"), ("cloudflare-page", "human_down")):
        with refused(why):
            v.new(p_human=token)
    assert db.execute("SELECT count(*) FROM civic.complaints").fetchone() == (0,)
    v.new()
    assert db.execute("SELECT * FROM extensions.http_calls").fetchall() == [
        ("https://challenges.cloudflare.com/turnstile/v0/siteverify", {"secret": "the-secret", "response": "a-real-person"})]  # nothing about the complaint or the visitor
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        v.sql("SELECT civic.human('a-real-person')")
    for broken in ("UPDATE vault.decrypted_secrets SET decrypted_secret = 'wrong'", "DELETE FROM vault.decrypted_secrets", "DROP SCHEMA extensions CASCADE"):
        db.execute(broken)
        db.commit()
        with refused("human_down"):  # closed when it cannot ask
            v.new()


def test_the_form_asks_for_a_new_pass_on_every_try():
    js = (SITE / "report.js").read_text(encoding="utf-8")
    assert "const pass=await human();ticket=await X.rpc('complaint_new',{p_human:pass," in js and "action:'fixit'" in js
    # the page goes live before the database is updated: only an unknown function is tried again without the token
    assert "if(!/find the function/.test(e.message))throw e;return X.rpc('complaint_new',c)" in js
    assert re.search(r"turnstileKey:'0x4\w+'", (SITE / "config.js").read_text(encoding="utf-8"))


# ---------- photos
def test_a_stored_file_that_is_too_big_or_not_called_a_jpeg_does_not_count(db):
    v = Visitor(db)
    n = v.new()
    v.upload(n["place"])
    for kind, size in (("image/png", 1000), ("image/jpeg", 3 * 1024 * 1024 + 1), ("image/jpeg", 0)):
        db.execute("DELETE FROM storage.objects WHERE name = %s", (n["photo"],))
        db.commit()
        v.upload(n["photo"], kind, size)
        with refused("photo_missing"):
            v.call("complaint_done", n["code"], n["owner"], v.device)


def with_notes():
    im = Image.open(io.BytesIO(jpeg()))
    exif = Image.Exif()
    exif[0x0110], exif[0x0112] = "Phone X200", 6  # the model, and "turn me"
    exif.get_ifd(0x8825)[1] = "N"
    im.save(b := io.BytesIO(), "JPEG", exif=exif, comment=b"by Asha", icc_profile=b"profile", quality=90)
    return b.getvalue() + b"a video hidden after the picture"


def test_a_photo_is_drawn_again_without_notes():
    raw = with_notes()
    assert b"Phone X200" in raw and b"by Asha" in raw
    out = clean(raw)
    im = Image.open(io.BytesIO(out))
    assert im.format == "JPEG" and im.size == (600, 800)  # turned the right way before the note about it went
    assert not im.getexif() and set(im.info) <= {"jfif", "jfif_version", "jfif_unit", "jfif_density"}
    assert out.endswith(b"\xff\xd9") and len(out) < 3 * 1024 * 1024
    Image.new("RGB", (9, 9)).save(png := io.BytesIO(), "PNG")
    for bad in (b"", b"<html>", b"\xff\xd8\xff\xe0 not really", png.getvalue(), raw[:2000]):
        with pytest.raises(ValueError):
            clean(bad)


def test_new_photos_are_cleaned_once_and_a_fake_one_goes_back_to_the_owner(db):
    good, bad = Visitor(db).file()[0], Visitor(db, "49.36.1.2").file()[0]
    db.execute("UPDATE civic.complaints SET approved_on = civic.today()")
    fake = db.execute("SELECT photo || '.jpg' FROM civic.complaints WHERE code = %s", (bad,)).fetchone()[0]
    store, asked, down = {}, [], [True]

    def answer(r):
        name = r.url.path.rsplit("/", 1)[1]
        asked.append(r.method)
        if r.method == "GET":
            return httpx.Response(503) if down[0] else httpx.Response(200, content=b"GIF89a" if name == fake else with_notes())
        if r.method == "PUT":
            assert r.headers["content-type"] == "image/jpeg"
            store[name] = r.content
        else:
            store[fake] = None
            db.execute("DELETE FROM storage.objects WHERE name = %s", (fake,))
        return httpx.Response(200, json={})
    photos = Photos("https://p.test", "sb_secret_x", httpx.Client(transport=httpx.MockTransport(answer)))
    assert photo_check.check(db, photos) == {"photos_checked": 0, "photos_refused": 0, "photos_failed": 4}  # tried again next hour
    down[0] = False
    assert photo_check.check(db, photos) == {"photos_checked": 3, "photos_refused": 1, "photos_failed": 0}
    assert len(store) == 4 and store.pop(fake) is None and not any(b"Phone X200" in p for p in store.values())
    assert db.execute("SELECT code, hold, approved_on IS NULL FROM civic.complaints ORDER BY id").fetchall() == [(good, None, False), (bad, "a photo was not a real picture", True)]
    asked.clear()
    photo_check.check(db, photos)
    assert asked == []


# ---------- backups
def test_a_backup_brings_everything_back(db, tmp_path):
    v = Visitor(db)
    code, owner = v.file(what='Kachra, "5 din" se\nपड़ा है', p_name="Asha")
    Visitor(db, "49.36.1.2").call("complaint_metoo", code, "d" * 32)
    db.execute("INSERT INTO civic.pushes (complaint_id, endpoint) SELECT id, 'https://fcm.googleapis.com/x' FROM civic.complaints")
    db.commit()

    def everything():
        return {t: sorted(map(str, db.execute(f"SELECT * FROM civic.{t}").fetchall())) for t in backup.tables(db)}
    before, file = everything(), tmp_path / "b.zip"
    assert backup.save(db, str(file))["complaints"] == 1
    db.isolation_level = None
    with pytest.raises(SystemExit):
        backup.load(db, str(file))
    assert everything() == before
    db.execute("DELETE FROM civic.complaints")
    db.commit()
    assert backup.load(db, str(file))["complaints"] == 1
    db.commit()
    assert everything() == before
    assert v.call("complaint_track", code, owner)["mine"] is True
    Visitor(db, "49.36.1.3").file()  # new numbers go on after the old ones
    import zipfile
    names = zipfile.ZipFile(file).namelist()
    assert "complaints.csv" in names and not {"pushes.csv", "phones.csv", "acts.csv"} & set(names)
