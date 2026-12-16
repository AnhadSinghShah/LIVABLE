import copy
import json

from livable.civic_data import CIVIC_DIR, fill, problems


def test_every_city_file_passes():
    files = sorted(CIVIC_DIR.glob("*.json"))
    assert files
    for f in files:
        assert problems(json.loads(f.read_text(encoding="utf-8"))) == [], f.name


def _base():
    return json.loads((CIVIC_DIR / "bhopal.json").read_text(encoding="utf-8"))


def test_catches_unsourced_step_bad_label_and_wrong_status():
    d = _base()
    p = d["promises"][0]
    p["steps"]["funded"] = {"date": "2020", "text": "x", "sources": [], "label": "verified"}
    p["latest"]["label"] = "probably true"
    p["status"] = "gone_quiet"
    msgs = " | ".join(problems(d))
    assert "step funded: no source" in msgs
    assert "is not one of the seven" in msgs
    assert "but the records say" in msgs
    assert "promise_counts should be" in msgs


def test_status_rules():
    d = _base()
    p = copy.deepcopy(d["promises"][0])
    p.pop("completed")
    p["deadline"] = {"date": "2020-01-01", "sources": ["fpj-metro-cmrs"]}
    p["latest"]["date"] = "2026-12-01"
    d["promises"] = [dict(p, status="delayed")]
    assert problems(fill(d)) == []
    d["promises"][0]["latest"]["date"] = "2025-06-01"   # over a year without news beats a passed deadline
    d["promises"][0]["status"] = "gone_quiet"
    assert problems(fill(d)) == []


def test_null_figure_needs_reason():
    d = _base()
    d["money"]["spent_this_year"] = {"value": None}
    assert any("missing" in m for m in problems(d))
