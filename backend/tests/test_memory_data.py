"""Rules for the hand-researched City memory timelines in frontend/memory-data.js. No database needed."""
import json
import re
from pathlib import Path

LABELS = {"verified", "officially_reported", "independently_reported", "citizen_submitted",
          "unconfirmed", "disputed", "no_public_update_found"}
ISO = re.compile(r"^\d{4}(-\d{2}(-\d{2})?)?(/\d{4})?$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _data():
    text = (Path(__file__).resolve().parents[2] / "frontend" / "memory-data.js").read_text(encoding="utf-8")
    body = text.rsplit("window.LIVABLE_MEMORY=", 1)[1].rstrip().rstrip(";")
    return json.loads(body)


def _check_source(s):
    assert s["url"].startswith("https://"), s
    assert s["name"].strip(), s
    assert DAY.match(s["published"]) and DAY.match(s["checked"]), s
    assert s["published"] <= s["checked"], s


def test_memory_data_follows_the_rules():
    d = _data()
    assert d["timelines"]
    for t in d["timelines"]:
        ids = [e["id"] for e in t["entries"]]
        assert len(ids) == len(set(ids)), "duplicate entry id"
        for e in t["entries"]:
            assert e["label"] in LABELS, e["id"]
            assert ISO.match(e["event_date"]), e["id"]
            assert DAY.match(e["report_date"]), e["id"]
            assert e["event_date"][:4] <= e["report_date"][:4], e["id"]
            assert e["when"].strip() and e["title"].strip() and e["body"].strip(), e["id"]
            assert e["sources"], e["id"]
            for s in e["sources"]:
                _check_source(s)
            # One newspaper alone is never more than Unconfirmed.
            if len({s["name"] for s in e["sources"]}) == 1 and "Free Press" in e["sources"][0]["name"]:
                assert e["label"] in {"unconfirmed", "disputed"}, e["id"]
            # The report date is one of the cited publication dates (keeps event and report apart honestly).
            assert e["report_date"] in {s["published"] for s in e["sources"]}, e["id"]
        for item in t.get("open", []) + t.get("questions", []):
            assert item["refs"] and all(r in ids for r in item["refs"]), item
        for o in t.get("open", []):
            assert o["label"] in LABELS
        for q in t.get("questions", []):
            assert q["to"].startswith("Public Information Officer"), q
        for s in t.get("how_to_ask_sources", []):
            _check_source(s)
