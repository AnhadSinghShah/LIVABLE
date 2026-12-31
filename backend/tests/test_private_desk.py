"""Opt-in schema only. Use the disposable CI database and a non-owner runtime role."""
import os
from io import BytesIO
from pathlib import Path
from urllib.parse import urlencode
from uuid import uuid4

import psycopg
import pytest

from livable.desk import Conflict, application, workspace

SQL = Path(__file__).resolve().parents[1] / "pilot/desk.sql"


@pytest.fixture(scope="module")
def runtime():
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip("needs a disposable PostgreSQL database")
    with psycopg.connect(url) as admin:
        admin.execute(SQL.read_text())
        admin.execute("INSERT INTO desk.organisation VALUES ('north','North Hall'),('south','South Hall')")
        admin.execute("""INSERT INTO desk.member(org,subject,kind) VALUES
            ('north','A','resident'),('north','B','resident'),('north','S','staff'),('north','T','staff'),
            ('south','A','resident'),('south','Y','staff')""")
        admin.commit()

        def connect():
            conn = psycopg.connect(url)
            conn.execute("SET ROLE desk_runtime")
            conn.commit()
            return conn

        try:
            yield connect, admin
        finally:
            admin.rollback()
            admin.execute("DROP SCHEMA desk CASCADE")
            admin.execute("DROP ROLE desk_runtime")


def test_only_author_confirms_and_retry_is_idempotent(runtime):
    connect, admin = runtime
    with connect() as conn:
        key = uuid4()
        with workspace(conn, "north", "A") as desk:
            ticket = desk.submit(key, "Tap won't close", "C block")
            assert ticket == desk.submit(key, "Tap won't close", "C block")
        with pytest.raises(Conflict), workspace(conn, "north", "A") as desk:
            desk.submit(key, "Different problem", "C block")
        with workspace(conn, "north", "S") as staff:
            staff.change(ticket, 1, "working")
        with pytest.raises(Conflict), workspace(conn, "north", "T") as staff:
            staff.change(ticket, 1, "working")
        with pytest.raises(psycopg.errors.InsufficientPrivilege), workspace(conn, "north", "T") as staff:
            staff.change(ticket, 2, "review")
        with workspace(conn, "north", "S") as staff:
            staff.change(ticket, 2, "review")
        with pytest.raises(psycopg.errors.InsufficientPrivilege), workspace(conn, "north", "S") as staff:
            staff.change(ticket, 3, "confirmed")
        with workspace(conn, "north", "A") as desk:
            desk.change(ticket, 3, "open")
        with workspace(conn, "north", "T") as staff:
            assert staff.outcomes()["reopened"] == 1
            staff.change(ticket, 4, "working")
            staff.change(ticket, 5, "review")
            assert staff.outcomes()["awaiting"] == 1
        with workspace(conn, "north", "A") as desk:
            desk.change(ticket, 6, "confirmed")
            row = next(t for t in desk.queue(True) if t["id"] == ticket)
            assert row["history"] == ["open","working","review","open","working","review","confirmed"]
            assert row["version"] == 7


def test_tenant_and_member_boundaries_in_postgres(runtime):
    connect, admin = runtime
    with connect() as conn:
        with workspace(conn, "north", "A") as desk:
            ticket = desk.submit(uuid4(), "O'Brien's light", "D'Costa hall")
        with pytest.raises(PermissionError), workspace(conn,"south","S"):
            pass
        for org, actor in (("south","A"), ("north","B"), ("south","Y")):
            with workspace(conn, org, actor) as desk:
                assert all(r["id"] != ticket for r in desk.queue())
                # RLS also filters unscoped SQL for the runtime role.
                assert not conn.execute("SELECT 1 FROM desk.ticket WHERE id=%s", (ticket,)).fetchone()
                assert not conn.execute("SELECT 1 FROM desk.event WHERE ticket=%s", (ticket,)).fetchone()
                with pytest.raises(Conflict):
                    desk.change(ticket, 1, "working")
        with conn.transaction():
            assert not conn.execute("SELECT 1 FROM desk.ticket").fetchone()
        with pytest.raises(psycopg.errors.InsufficientPrivilege), workspace(conn,"north","S"):
            conn.execute("DELETE FROM desk.event WHERE ticket=%s", (ticket,))
        admin.execute("UPDATE desk.member SET active=false WHERE org='south' AND subject='Y'")
        admin.commit()
        with pytest.raises(PermissionError), workspace(conn, "south","Y"):
            pass


def test_private_http_forms(runtime):
    app = application(runtime[0], "https://desk.example")

    def visit(user="A", post=None, origin="https://desk.example", query=""):
        body = urlencode(post or {}).encode()
        env = dict(REMOTE_USER=user, HTTP_REMOTE_USER="S", REQUEST_METHOD="POST" if post else "GET",
                   PATH_INFO="/north", QUERY_STRING=query, CONTENT_LENGTH=str(len(body)), HTTP_ORIGIN=origin,
                   CONTENT_TYPE="application/x-www-form-urlencoded")
        env["wsgi.input"] = BytesIO(body)
        result = []
        html = b"".join(app(env,lambda status, headers: result.extend([status,dict(headers)]))).decode()
        return result[0][:3], result[1], html

    assert visit(user="")[0] == "401"
    data = dict(request_id=uuid4(),issue="Loose <handle> at O'Brien's",place="North door")
    assert visit(post=data,origin="https://other.example")[0] == "403"
    assert visit(post=dict(data,author="B"))[0] == "400"
    assert visit(post=dict(data,place="x"*81))[0] == "400"
    assert visit(post=data,user="S")[0] == "403"
    assert visit(post=data)[0] == "303"
    status, headers, page = visit(query="hi=1")
    assert status == "200" and "no-store" in headers["Cache-Control"]
    assert "मेरे अनुरोध" in page and "&lt;handle&gt;" in page and "<handle>" not in page
    assert "&lt;handle&gt;" not in visit(user="B")[2]
    assert "&lt;handle&gt;" in visit(user="S")[2]
