"""Around's need reader (frontend/nearme-needs.js), run in Node against phrases residents might type."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from test_nearme_data import DATA

ROOT = Path(__file__).resolve().parents[2]
CASES = json.loads((ROOT / "backend/tests/fixtures/around_queries.json").read_text(encoding="utf-8"))
JS = """
globalThis.window=globalThis;require(process.argv[1].replace('needs','services'));require(process.argv[1]);const N=globalThis.LIVABLE_NEEDS;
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
    pairs = [c for k in ("main", "held_out", "fresh", "field_2026_12_23", "near_me_2026_12_28") for c in CASES[k]]
    got = run([q for q, _ in pairs])["got"]
    assert [(q, w, g[0]) for (q, w), g in zip(pairs, got) if g[0] != w] == []


def test_held_out_phrases_score_no_worse_than_first_measured():
    """28 of 33 on 2026-12-23. Four were fixed on request; the 29 not tuned against score 24. Raise the floor when an unrelated fix lifts it."""
    cases = CASES["held_out_2026_12_23"]
    got = run([q for q, _ in cases])["got"]
    assert len(cases) == 33 and sum(g[0] == w for (_, w), g in zip(cases, got)) >= 28


def test_spelling_nukta_and_nasal_marks_do_not_change_the_reading():
    for need, spellings in {
        "water": "paani|pani|panee|पानी",
        "power": "bijli|bijlee|बिजली",
        "garbage": "kachra|kachda|कचरा|कूड़ा|कूडा|dead cow|kutta mara hua",
        "roads": "sadak|sarak|सड़क|सडक|स\u095cक",
        "sewage": "naali|nali|नाली|naali ka ganda paani|sadak par ganda paani beh raha hai",
        "water_dirty": "ganda paani|गंदा पानी|गन्दा पानी|गदा पानी|मटमैला पानी|kala paani|badbu wala paani|nal me naali ka paani",
        "power_bill": "bijli bill galat|bill zyada|बिल ज्यादा|बिल ज़्यादा|high bill|meter reading",
        "police": "loudspeaker|DJ|shor|dead body|aadmi mara hua hai",
    }.items():
        qs = spellings.split("|")
        assert [(q, g[0]) for q, g in zip(qs, run(qs)["got"]) if g[0] != need] == []
    # another office's bill, and "jal gayi" (burnt), are not read as the electricity company's or as water
    assert [g[0] for g in run(["paani ka bill zyada", "hospital ka bill zyada", "water meter kharab", "road jal gayi"])["got"]] == ["water", "hospital", "water", "roads"]


def test_a_warning_of_an_accident_is_not_an_accident():
    cases = {"road me gaddha hai kabhi bhi accident ho jayega": "roads", "broken road could cause an accident": "roads",
             "सड़क पर गड्ढा है एक्सीडेंट हो सकता है": "roads", "open manhole accident ho sakta hai": "sewage", "accident ho sakta hai": "none",
             "accident": "ambulance", "accident ho gaya": "ambulance", "एक्सीडेंट हो गया": "ambulance", "can you help accident": "ambulance",
             "accident ho gaya khadde se aur accident ho sakta hai": "ambulance"}
    assert [(q, g[0]) for q, g in zip(cases, run(list(cases))["got"]) if g[0] != cases[q]] == []


def test_insects_in_water_and_rain_in_the_house():
    cases = {"paani me keede": "water_dirty", "pani me kide": "water_dirty", "worms in tap water": "water_dirty", "पानी में कीड़े": "water_dirty",
             "keede": "water_dirty", "kachre me keede": "garbage", "kutte ko keede": "animals", "rain water entering house": "drainage",
             "baarish ka ganda paani ghar me ghus gaya": "drainage", "barsaat ka paani ghar me": "drainage", "naali ka paani ghar me": "sewage"}
    assert [(q, g[0]) for q, g in zip(cases, run(list(cases))["got"]) if g[0] != cases[q]] == []


def test_only_papers_another_office_issues_are_called_not_the_corporations():
    js = ("globalThis.window=globalThis;require(process.argv[1].replace('needs','services'));require(process.argv[1]);console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(globalThis.LIVABLE_NEEDS.notCity)))")
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    qs = ["aadhar update", "aadhaar card", "passport", "आधार कार्ड", "ration card", "school admission", "asdfgh", "aadha paani"]
    p = subprocess.run(["node", "-e", js, str(ROOT / "frontend/nearme-needs.js")], input=json.dumps(qs),
                       capture_output=True, text=True, check=True, encoding="utf-8")
    assert json.loads(p.stdout) == [True] * 4 + [False] * 4


def test_every_need_can_be_counted():
    """around_counts takes only letters as a need (migration 0022), so nearme.js drops the underscore."""
    assert "p_need:d.need.replace('_','')" in (ROOT / "frontend/nearme.js").read_text(encoding="utf-8")
    ids = [n["id"].replace("_", "", 1) for n in run([])["needs"]]
    assert len(set(ids)) == len(ids) and all(re.fullmatch("[a-z]{2,20}", i) for i in ids)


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
    js = ("globalThis.window=globalThis;require(process.argv[1].replace('needs','services'));require(process.argv[1]);const N=globalThis.LIVABLE_NEEDS;"
          "console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(q=>[N.waited(q),N.risky(q)])))")
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    cases = [("paani nahi aa raha 3 din se", 3, False), ("do hafte se kachra nahi utha", 14, False),
             ("दो दिन से बिजली नहीं", 2, False), ("kal se light nahi", 1, False), ("no water", 0, False), ("zone 5 water", 0, False),
             ("light ka taar gir gaya", 0, True), ("open manhole", 0, True), ("ped gir gaya", 0, True), ("पेड गिर गया", 0, True), ("tree fell on car", 0, True),
             ("pani ganda aa raha hai", 0, True), ("गंदा पानी", 0, True), ("current lag gaya", 0, True), ("khadda hai accident ho sakta hai", 0, True), ("broken road could cause an accident", 0, True), ("ped katwana hai", 0, False), ("road toot gayi", 0, False), ("street light band hai", 0, False)]
    p = subprocess.run(["node", "-e", js, str(ROOT / "frontend/nearme-needs.js")], input=json.dumps([c[0] for c in cases]),
                       capture_output=True, text=True, check=True, encoding="utf-8")
    assert json.loads(p.stdout) == [[d, r] for _, d, r in cases]
