"""After the call: the next step, a complaint number kept on this phone only, and an RTI only past an official limit."""
import html
import json
import re

from test_around_areas import SITE
from test_around_card import HINDI, see, words

DAY = "Date.now=()=>Date.parse('2027-03-01T06:00:00Z')"
# taps inside a panel that is already on the page, and a filled-in form
TAP = """const panel=d=>({dataset:d,innerHTML:'',focus(){},parentNode:null}),
 tap=(d,on)=>{const s=panel(on);els.hit=s;const b={dataset:d,closest:()=>s};h.click({target:{closest:q=>q.startsWith('button')?b:null}});return s.innerHTML},
 save=(need,no,date,to)=>{const s=panel({});h.submit({preventDefault(){},target:{classList:{contains:()=>true},dataset:{need},closest:()=>s,elements:{no:{value:no},on:{value:date},to:{value:to}}}});return s.innerHTML},h=on;"""


def go(steps, before=""):
    return see(f"(()=>{{{TAP}return {steps}}})()", DAY + ";" + before)


def saved(*rows):
    rows = [{"id": str(i), "city": "bhopal", "need": "water", "no": "AB/12", "on": on, "to": to} for i, (on, to) in enumerate(rows)]
    return f"store['livable-complaints']={json.dumps(json.dumps(rows))};"


def numbers(page):
    return re.findall(r'href="tel:(\d+)"', page)


def test_no_gives_the_next_number_then_181():
    first, last = go("[tap({w:'failed'},{need:'water',n:'155304',next:'18002330014'}),tap({w:'failed'},{need:'water',n:'18002330014',next:'181'})]")
    assert numbers(first) == ["18002330014", "181"] and "Keep the complaint number" in first
    assert numbers(last) == ["181"] and "Keep the complaint number" in last
    form = go("tap({w:'worked'},{need:'water',n:'155304',next:'181'})")
    assert "ar-save" in form and "ar-w" not in form  # ar-w is the ward box: its change handler would read the number as a ward


def test_a_saved_complaint_survives_a_reload_and_clears_with_one_tap():
    said, stored = go("[save('water',' <b>12 ','2027-02-20',''),store['livable-complaints']]")
    assert "Saved on this phone only" in said and json.loads(stored)[0]["no"] == "<b>12"
    before = f"store['livable-complaints']={json.dumps(stored)};"  # the page opened again
    first, answer, other = go("[els.nm.innerHTML,show('no water'),show('kachra nahi utha')]", before)
    for page in (first, answer):
        assert "You complained on 20 Feb 2027. Fixed?" in page and "&lt;b&gt;12" in page and "<b>12" not in page
    assert "You complained on" not in other
    id_ = json.loads(stored)[0]["id"]
    for tap in ("drop", "yes"):
        assert go(f"(tap({{c:'{tap}'}},{{id:'{id_}'}}),store['livable-complaints']||'')", before) == ""


def test_a_bad_row_or_date_is_ignored():
    assert go("(save('water','1','2027-03-02',''),save('water','','2027-02-01',''),store['livable-complaints']||'')") == ""
    for bad in ("not json", "[null]", '[{"id":"1","city":"x","need":"water","no":"1","on":"2027-02-01"}]', "{}"):
        assert "You complained on" not in go("els.nm.innerHTML", f"store['livable-complaints']={json.dumps(bad)};")


def test_the_rti_comes_only_past_an_official_limit():
    # one to an office with no known limit, one to the helpline on its 30th day, one on its 31st
    office, inside, past = go("['0','1','2'].map(id=>tap({c:'no'},{id}))", saved(("2026-06-01", ""), ("2027-01-30", "cm"), ("2027-01-29", "cm")))
    assert "RTI" not in office and numbers(office) == ["181"] and "has not found an official time limit" in office
    assert "RTI" not in inside and "until 1 Mar 2027" in inside
    draft = html.unescape(re.search(r'<textarea[^>]*lang="en"[^>]*>(.*?)</textarea>', past, re.S)[1])
    assert "Date of complaint: 2027-01-29" in draft and "Complaint number: AB/12" in draft
    assert "Bhopal Municipal Corporation" in draft and "7 to 30 days" in past


def test_every_follow_up_is_in_hindi():
    rows = saved(("2026-06-01", ""), ("2027-02-20", "cm"), ("2027-01-01", "cm"))
    pages = go("[...['0','1','2'].map(id=>tap({c:'no'},{id})),tap({w:'failed'},{need:'water',next:'181'}),tap({w:'worked'},{need:'water',next:'181'}),show('no water'),save('water','1','2027-02-02','cm')]", rows + HINDI)
    for page in pages:
        assert words(page.replace("AB/12", "")) == set()


def test_a_complaint_never_leaves_the_browser():
    js = (SITE / "nearme.js").read_text(encoding="utf-8")
    part = js[js.index("// ---------- complaints"):js.index("// ---------- paid spaces")] + js[js.index("box.addEventListener('submit'"):js.index("box.addEventListener('change'")]
    assert not re.search(r"rpc\(|fetch\(|count\(|use\(|sendBeacon|wa\.me|location", part)
    assert len(re.findall(r"KEPT", js)) == len(re.findall(r"KEPT", part))  # nothing else reads it
