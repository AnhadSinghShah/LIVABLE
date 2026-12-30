"""Around's area reader: a ward number, colony or PIN code to a zone (place() in nearme-needs.js, lists in nearme-areas.js)."""
import json
import re
import shutil
import subprocess

import pytest

from test_nearme_data import DATA, ROOT

SITE = ROOT / "frontend"
JS = """
globalThis.window=globalThis;for(const f of ['services','needs','areas'])require(process.argv[1]+'/nearme-'+f+'.js');
const d=JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify({areas:LIVABLE_AREAS,got:d.qs.map(q=>LIVABLE_NEEDS.place(q,d.city,LIVABLE_AREAS.bhopal))}))
"""


def run(queries, city="bhopal"):
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    p = subprocess.run(["node", "-e", JS, str(SITE)], input=json.dumps({"qs": queries, "city": DATA["cities"][city]}),
                       capture_output=True, text=True, check=True, encoding="utf-8")
    return json.loads(p.stdout)


def test_ward_numbers_give_their_own_zone():
    zone = {w[0]: f"Zone {w[1]}" for w in DATA["cities"]["bhopal"]["wards"]["list"]}
    for form in ("{}", "ward {}", "Ward no. {}", "वार्ड {}", "kachra ward {} me"):
        got = run([form.format(n) for n in zone])["got"]
        assert [(g["wards"], g["zone"]) for g in got] == [([n], z) for n, z in zone.items()], form


def test_colonies_give_a_zone_only_when_all_their_wards_agree():
    got = dict(zip(qs := ["Tulsi Nagar", "tulsi nagar me paani nahi aa raha", "तुलसी नगर", "Karond", "Arera Colony", "saket nagar", "kolar", "katara hills", "48 · Arera Colony"],
                   run(qs)["got"]))
    for q in qs[:3]:
        assert (got[q]["wards"], got[q]["zone"]) == ([31], "Zone 7")
    assert len(got["Karond"]["wards"]) > 1 and got["Karond"]["zone"] == "Zone 17"  # crosses wards, one zone
    for q in ("Arera Colony", "saket nagar", "kolar"):
        assert got[q]["zone"] == "" and len(got[q]["zones"]) > 1, q
    assert got["katara hills"]["zone"] == "" and got["katara hills"]["out"]
    assert got["48 · Arera Colony"]["wards"] == [48]  # a ward picked from the list is that ward


def test_pin_codes_give_a_zone_only_when_all_their_wards_agree():
    one, many, edge = run(["462027", "paani nahi 462016", "462045"])["got"]
    assert one["zone"] == "Zone 12" and one["label"] == "PIN 462027"
    assert many["zone"] == "" and len(many["zones"]) > 1
    assert edge["zone"] == "" and edge["out"]  # one ward touches it, but most of it is outside the city


def test_an_unknown_place_is_not_confirmed_never_guessed():
    assert run(["Xyz Enclave", "Tulsi", "nagar", "colony", "", "ward 86", "0", "999999", "110001", "9424499901", "paani nahi aa raha"])["got"] == [None] * 11
    assert run(["31", "Tulsi Nagar"], "delhi")["got"] == [None, None]  # only for a city with a ward list
    assert "Not confirmed. LIVABLE has no source for that place yet." in (SITE / "nearme.js").read_text(encoding="utf-8")


def test_every_colony_and_pin_has_a_source_and_real_wards():
    a = run([])["areas"]["bhopal"]
    rows = a["colonies"]["list"]
    assert len(rows) == 51 and len({r[0].lower() for r in rows}) == 51  # 50, and Kolar Road read as its PIN
    assert all(re.fullmatch(r"way/\d+|pin/462\d{3}", r[3]) for r in rows)
    assert all(re.fullmatch(r"462\d{3}", p) for p in a["pins"]["list"])
    for wards in [r[2] for r in rows] + [p[0] for p in a["pins"]["list"].values()]:
        assert wards and set(wards) <= set(range(1, 86)) and wards == sorted(set(wards))
    for part in (a["colonies"], a["pins"]):
        assert part["src"]["url"].startswith("https://") and re.fullmatch(r"\d{4}-\d\d-\d\d", part["checked"])
    # one spelling never means two places
    words = [w.strip().lower() for r in rows for w in [r[0], *r[1].split("|")] if w.strip()]
    assert len(words) == len(set(words))


def test_the_area_stays_in_the_browser():
    js = (SITE / "nearme.js").read_text(encoding="utf-8")
    sent = re.findall(r"rpc\((.*?)\)\.catch", js) + re.findall(r"body:JSON\.stringify\((.*?)\)", js)
    sent = [s.replace("p_place:a.dataset.place", "") for s in sent]  # the space a paid card stood in, such as "water"
    assert sent and not any(re.search(r"\b(place|ward|area|spot|lat|lon)\b", s) for s in sent)


# Around's own script on a stand-in page: enough of a browser to type a search, tap a button and read the answer card.
PAGE = """
const S=process.argv[1],els={},store={},on={};
const el=()=>({dataset:{},value:'',innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){},contains:()=>false},setAttribute(){},focus(){},remove(){},querySelector:()=>null,
 addEventListener(k,f){on[k]=f}});
const set=(k,v)=>Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
set('window',globalThis);set('document',{documentElement:el(),body:{dataset:{home:'',city:'bhopal',base:''}},addEventListener(){},getElementById:i=>els[i]||(els[i]=el()),querySelector:()=>null,querySelectorAll:()=>[]});
set('location',{search:'',hash:'',hostname:'test',protocol:'http:',pathname:'/',href:'http://test/'});set('history',{state:null,pushState(){},replaceState(){}});
set('localStorage',{getItem:k=>store[k]||null,setItem(k,v){store[k]=v},removeItem(k){delete store[k]}});set('navigator',{userAgent:''});set('scrollTo',()=>{});set('addEventListener',()=>{});
for(const f of ['nearme-data','nearme-data/bhopal','nearme-services','nearme-areas','nearme-needs','nearme-ads','config'])require(S+'/'+f+'.js');
BEFORE;require(S+'/nearme.js');
const card=()=>{const h=els.nmRes.innerHTML;return {area:/ar-cover">.*?<h3>(.*?)<\\/h3>/s.exec(h)[1],call:/class="ar-call[^"]*" href="tel:(\\d+)"/.exec(h)[1],wards:[...h.matchAll(/data-ward="(\\d+)"/g)].map(m=>m[1])}};
const type=t=>{on.input({target:{id:'nmQ',value:t}});return card()};
const tap=w=>{const b={dataset:{ward:w}};on.click({target:{closest:s=>s.startsWith('button')?b:null}});return card()};
require('fs').writeSync(1,JSON.stringify(STEPS));process.exit()
"""


def browse(steps, before=""):
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    p = subprocess.run(["node", "-e", PAGE.replace("BEFORE", before).replace("STEPS", steps), str(SITE)],
                       capture_output=True, text=True, encoding="utf-8")
    assert p.returncode == 0, p.stderr
    return json.loads(p.stdout)


def test_a_tapped_ward_changes_the_card_though_the_search_still_names_the_colony():
    before, w48, w49, other, later = browse(
        "[type('paani nahi arera colony'),tap('48'),tap('49'),type('paani nahi tulsi nagar'),type('kachra nahi utha')]")
    water = {s["area"]: next(x["n"] for x in s["phones"] if x["label"].startswith("Water works"))
             for s in DATA["cities"]["bhopal"]["services"] if s.get("area")}
    assert "crosses zones" in before["area"] and before["call"] == "155304" and before["wards"] == ["45", "48", "49"]
    assert w48 == {"area": "Ward 48 · likely Zone 6", "call": water["Zone 6"], "wards": []}
    assert w49 == {"area": "Ward 49 · likely Zone 10", "call": water["Zone 10"], "wards": []}
    assert other["area"] == "Ward 31 · likely Zone 7" and other["call"] == water["Zone 7"]  # new words naming a place count again
    assert later["area"] == "Ward 49 · likely Zone 10"  # and the tapped ward is the one remembered
