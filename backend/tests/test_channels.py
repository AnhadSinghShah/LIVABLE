"""Where complaints may go: only addresses an official page prints, each with its source and the day it was read."""
import datetime
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

import httpx
import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "scripts"))
import check_channels as cc  # noqa: E402

DATA = cc.channels()
DAY = datetime.date(2026, 12, 27)
# nic.in, gov.in, and the state companies' and the corporation's own sites; cdnbbsr.s3waas.gov.in is the government's file host
OFFICIAL = re.compile(r"(^|\.)(gov\.in|nic\.in|mpcz\.in|upcl\.org)$")


def every_channel():
    for city, d in DATA.items():
        for k, dept in [*d["departments"].items(), ("escalation", d["escalation"])]:
            for kind in ("email", "other_email", "whatsapp", "portal"):
                if kind in dept:
                    yield city, k, kind, dept[kind]


def test_every_source_is_an_official_page_with_a_date():
    for d in DATA.values():
        for s in d["sources"].values():
            assert OFFICIAL.search(urlparse(s["url"]).hostname) and s["url"].startswith("https://"), s["url"]
            assert datetime.date.fromisoformat(s["checked"]) <= datetime.date.today() + datetime.timedelta(days=1)  # India is ahead of the server
            assert bool(s.get("by_hand")) != bool(s.get("find")), s["name"]


def test_a_channel_has_a_source_or_is_unknown_and_empty():
    for city, k, kind, c in every_channel():
        if c["status"] == "unknown":
            assert c == {"status": "unknown"}, (city, k, kind)
        else:
            assert c["status"] in ("official", "likely") and c["to"] and c["says"] and c["source"] in DATA[city]["sources"], (city, k, kind)
        if "email" in kind and "to" in c:
            assert re.fullmatch(r"[\w.+-]+@[\w-]+(\.[\w-]+)+", c["to"])
            src = DATA[city]["sources"][c["source"]]
            assert src.get("by_hand") or c["to"] in src["find"], "the nightly check must look for this address"


def test_needs_are_ones_the_search_knows_and_never_an_emergency():
    s = json.loads((ROOT / "frontend/bhopal/services.json").read_text(encoding="utf-8"))
    known = {n["id"]: n for n in s["needs"]}
    for d in DATA.values():
        assert set(d["needs"]) == set(DATA["bhopal"]["needs"])
        for n, v in d["needs"].items():
            assert not known[n].get("urgent") and v["dept"] in d["departments"] and v["status"] in ("official", "likely")
            if "limit" in v:
                assert v["limit"]["days"] > 0 and v["limit"]["source"] in d["sources"] and v["limit"]["row"] and v["limit"]["from"] in ("helpline", "dept")
    for n, v in DATA["bhopal"]["needs"].items():  # the same office as "Who fixes what"
        assert v["dept"].split("_")[0] in {x["authority"] for x in s["services"] if x["need"] == n}


def test_helpline_numbers():
    assert (DATA["bhopal"]["escalation"]["phone"], DATA["dehradun"]["escalation"]["phone"]) == ("181", "1905")


def test_page_addresses_written_with_at_and_dot_are_read():
    assert "a.b@nic.in" in cc.plain("<p>a.b[at]nic[dot]in</p>") and "x@y.in" in cc.plain("x (at) y (dot) in") and "c-h@uk.in" in cc.plain("c[dash]h[at]uk[dot]in") and "a b" in cc.plain("a&nbsp;\n b")


def test_the_owner_is_told_once_when_a_page_changes_and_once_when_it_is_back(conn):
    one = {"bhopal": {"sources": {"a": {"name": "A", "url": "https://a.gov.in", "checked": "2026-12-26", "find": ["x@a.gov.in"]},
                                  "b": {"name": "B", "url": "https://b.gov.in", "checked": "2026-09-01", "by_hand": True}}}}
    pages = {"https://a.gov.in": "write to x[at]a[dot]gov[dot]in"}

    def get(url):
        if pages[url] is None:
            raise httpx.ConnectError("down")
        return pages[url]
    first = cc.check(conn, one, get, DAY)
    assert len(first) == 1 and "2026-09-01" in first[0]  # only the page a person must re-read
    assert cc.check(conn, one, get, DAY) == []
    pages["https://a.gov.in"] = "new address y@a.gov.in"
    assert "no longer shows x@a.gov.in" in cc.check(conn, one, get, DAY)[0] and cc.check(conn, one, get, DAY) == []
    pages["https://a.gov.in"] = None
    assert "did not open" in cc.check(conn, one, get, DAY)[0]
    pages["https://a.gov.in"] = "x@a.gov.in"
    assert "fine again" in cc.check(conn, one, get, DAY)[0]
    assert cc.check(conn, {"bhopal": {"sources": {}}}, get, DAY) == [] and conn.execute("SELECT count(*) FROM civic.channel_checks").fetchone() == (0,)


@pytest.mark.parametrize("role", ["anon", "authenticated"])
def test_the_public_key_cannot_see_the_checks(conn, role):
    conn.execute(f"DO $$ BEGIN CREATE ROLE {role}; EXCEPTION WHEN duplicate_object THEN NULL; END $$")
    assert conn.execute("SELECT has_schema_privilege(%s, 'civic', 'USAGE')", (role,)).fetchone() == (False,)
