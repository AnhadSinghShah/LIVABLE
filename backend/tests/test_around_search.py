"""Around's need reader (frontend/nearme-needs.js), run in Node against phrases residents might type."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from test_nearme_data import DATA

ROOT = Path(__file__).resolve().parents[2]
CASES = json.loads((ROOT / "backend/tests/fixtures/around_queries.json").read_text(encoding="utf-8"))
JS = """
require(process.argv[1]);const N=globalThis.LIVABLE_NEEDS;
const qs=JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify({needs:N.NEEDS.map(n=>({id:n.id,group:n.group,cats:n.cats||[],say:n.say||''})),
 got:qs.map(q=>{const r=N.find(q);return [r.need?r.need.id:'none',r.also.map(n=>n.id)]})}))
"""


def run(queries):
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    p = subprocess.run(["node", "-e", JS, str(ROOT / "frontend/nearme-needs.js")], input=json.dumps(queries),
                       capture_output=True, text=True, check=True, encoding="utf-8")
    return json.loads(p.stdout)


def test_phrases_are_read_as_the_right_need():
    pairs = [c for k in ("main", "held_out", "fresh") for c in CASES[k]]
    got = run([q for q, _ in pairs])["got"]
    assert [(q, w, g[0]) for (q, w), g in zip(pairs, got) if g[0] != w] == []


def test_two_readings_are_both_offered():
    got = run(["light", "no water and no electricity"])["got"]
    assert got[0] == ["power", ["streetlight"]]
    assert {got[1][0], *got[1][1]} == {"power", "water"}


def test_every_need_links_to_real_categories_and_every_guide_to_a_need():
    needs = {n["id"]: n for n in run([])["needs"]}
    cats = {c["id"] for c in DATA["cats"]}
    for n in needs.values():
        assert n["group"] in {g["id"] for g in DATA["groups"]} and set(n["cats"]) <= cats, n["id"]
    for c in [*DATA["cities"].values(), DATA]:
        assert {g["id"] for g in c.get("guides", [])} <= set(needs)


def test_waiting_time_and_danger_are_read():
    js = ("require(process.argv[1]);const N=globalThis.LIVABLE_NEEDS;"
          "console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(q=>[N.waited(q),N.risky(q)])))")
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    cases = [("paani nahi aa raha 3 din se", 3, False), ("do hafte se kachra nahi utha", 14, False),
             ("दो दिन से बिजली नहीं", 2, False), ("kal se light nahi", 1, False), ("no water", 0, False), ("zone 5 water", 0, False),
             ("light ka taar gir gaya", 0, True), ("open manhole", 0, True), ("road toot gayi", 0, False), ("street light band hai", 0, False)]
    p = subprocess.run(["node", "-e", js, str(ROOT / "frontend/nearme-needs.js")], input=json.dumps([c[0] for c in cases]),
                       capture_output=True, text=True, check=True, encoding="utf-8")
    assert json.loads(p.stdout) == [[d, r] for _, d, r in cases]
