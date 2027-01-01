"""Around's answer card: one call first, danger before everything, no ad beside it, Hindi on every label, a clean WhatsApp text."""
import html
import json
import re
import subprocess
from urllib.parse import unquote

from test_around_areas import browse
from test_nearme_data import DATA, build

NEEDS = [n["id"] for n in build.load_services()["needs"]]
# a paid ad in every place that can be sold, so "no ad" below means it was held back and not that there was none
ADS = ("window.LIVABLE_ADS=['home','area','water','power','sewage','planned_care','hospital','ambulance'].map(place=>({city:'bhopal',place,by:'Shop',title:'t',text:'t',url:'https://x.test',from:'2020-01-01',to:'2099-01-01'}))")
SHOW = "const show=t=>{on.input({target:{id:'nmQ',value:t}});return els.nmRes.innerHTML},press=d=>{const b={dataset:{},...d};on.click({target:{closest:s=>s.startsWith('button')?b:null}});return els.nmRes.innerHTML}"
HINDI = "store['livable-lang']='hi'"


def see(steps, before=""):
    return browse(f"(()=>{{{SHOW};return {steps}}})()", before)


def closed(page):
    """What is on the card before anything is opened."""
    while (new := re.sub(r"<details(?:(?!<details).)*?<summary[^>]*>((?:(?!</summary>).)*)</summary>(?:(?!<details).)*?</details>", r"\1", page, flags=re.S)) != page:
        page = new
    return page


def test_one_call_comes_first_and_the_rest_are_closed():
    for page in see("['no water','paani nahi ward 48','kachra nahi utha'].map(show)"):
        face = closed(page)
        assert re.findall(r'class="([^" ]+)[^"]*" href="tel:', face) == ["ar-call"]
        assert face.index("ar-call") < face.index("ar-cover") < face.index("ar-who")
        assert "Other numbers" in face and 'id="nmCity"' not in page


def test_statistics_and_sources_are_only_under_how_we_know():
    for g in DATA["cities"]["bhopal"]["guides"]:
        page = see(f"press({{dataset:{{g:'{g['id']}'}}}})")
        assert "Source:" not in closed(page) and "Why?" not in page
        if t := g.get("takes"):
            assert t["text"] not in html.unescape(closed(page)) and t["text"] in html.unescape(page.split('class="ar-know"')[1])


def test_danger_comes_before_everything_and_never_with_an_ad():
    risky = ["ganda paani", "bijli ka taar toot gaya", "khula manhole", "transformer spark"]
    urgent = ["aag lag gayi", "ambulance", "police", "women helpline", "child helpline", "emergency"]
    pages = see(f"{json.dumps(risky + urgent)}.map(show)", ADS)
    for q, page in zip(risky + urgent, pages):
        assert "ar-ad" not in page, q
        assert re.match(r'\s*<section class="pn alert ar-(risk|sos)"', page), q
        assert re.search(r'href="tel:(\d+)"', page)[1] == ("1090" if "women" in q else "1098" if "child" in q else "112"), q
    assert "ar-ad" in see("show('no water')", ADS)  # the same page does carry one when nobody is in danger


ENGLISH_OK = set("OpenStreetMap SMS BMC MPCZ MPEB LIVABLE RTI PWD UPAY FSSAI AHO WhatsApp English AIIMS PIN Help Around Fix It".split())


def words(page):
    """Latin words a Hindi reader would see, leaving out what is printed that way: linked page names, hospital names and the English letter."""
    page = re.sub(r"<textarea.*?</textarea>|<a [^>]*target=.*?</a>|<button[^>]*class=\"ar-opt\".*?</button>", " ", page, flags=re.S)
    page = re.sub(r"[\w.]+\.gov\.in", " ", page)  # an address is an address
    spoken = " ".join(re.findall(r'(?:aria-label|placeholder)="([^"]*)"', page))
    return set(re.findall(r"[A-Za-z]{2,}", html.unescape(re.sub(r"<[^>]*>", " ", page) + " " + spoken))) - ENGLISH_OK


def test_hindi_changes_every_label_on_every_card():
    for area in ("", ";store['livable-ward-bhopal']='48';store['livable-zone-bhopal']='Zone 6'"):
        pages = see(f"{json.dumps(NEEDS)}.map(g=>press({{dataset:{{g}}}}))", HINDI + area)
        for need, page in zip(NEEDS, pages):
            assert words(page) == set(), need
    for q in ("zzqq", "passport", "complaint", "bijli ka taar toot gaya", "paani nahi 3 din se"):
        assert words(see(f"show('{q}')", HINDI)) == set(), q
    assert words(see("(press({dataset:{g:'other'}}),els.nm.innerHTML)", HINDI + ";document.body.dataset.city='x'").split('<datalist')[0]) <= {"Beta"}


def test_the_language_is_kept_in_the_browser_and_switches_back():
    en, hi, kept, back, gone = see("[show('no water'),press({id:'arLang'}),store['livable-lang'],press({id:'arLang'}),store['livable-lang']||'']")
    assert "Call now: 1 5 5 3 0 4" in en and "अभी कॉल करें: 1 5 5 3 0 4" in hi and "Call now" not in hi
    assert kept == "hi" and back == en and gone == ""


def shared(steps, before=""):
    return unquote(re.search(r'href="https://wa\.me/\?text=([^"]*)"', see(steps, before))[1]).split("\n")


def test_whatsapp_sends_problem_number_zone_and_source_and_no_ward():
    home = next(s for s in DATA["cities"]["bhopal"]["services"] if s["id"] == "bpl-bmc-helpline")["src"]["url"]
    zone6 = next(s for s in DATA["cities"]["bhopal"]["services"] if s.get("area") == "Zone 6")
    number = next(p["n"] for p in zone6["phones"] if p["label"].startswith("Water works"))
    assert shared("show('no water')") == [
        "Water supply, Bhopal", "Call 155304 (BMC Help)", "Zone: not needed for this number", f"Source: {home}", "Next steps: https://livable.today/guide/water-sewage"]
    text = shared("show('paani nahi ward 48')")
    assert text[1] == f"Call {number} (Water works and sewage, assistant engineer)" and text[2] == "Zone: likely Zone 6" and text[3] == f"Source: {zone6['src']['url']}"
    assert not re.search(r"ward|48\b", "\n".join(text[:3]), re.I)
    assert shared("show('no water')", HINDI)[:2] == ["पानी की सप्लाई, भोपाल", "कॉल करें: 155304 (BMC हेल्प)"]


def test_a_hindi_page_opens_in_hindi_and_shares_and_links_hindi_pages():
    page = "document.documentElement.lang='hi';document.body.dataset.need='water'"
    hi, en = see("[els.nmTitle.innerHTML+els.nm.innerHTML+els.nmRes.innerHTML,(press({id:'arLang'}),els.nmTitle.innerHTML+els.nm.innerHTML)]", page)
    assert "पानी की सप्लाई, भोपाल" in hi and "अभी कॉल करें: 1 5 5 3 0 4" in hi and "livable.today%2Fhi%2Fguide%2Fwater-sewage" in hi
    assert "Water shortage or no supply in Bhopal" in en and "Try “no water” or “power cut”" in en


def test_numbers_are_grouped_for_the_eye_and_dialled_as_plain_digits():
    want = {"18002330014": "1800 233 0014", "0755-2556812": "0755 255 6812", "9424499806": "94244 99806", "155304": "155304", "112": "112",
            "1800117118": "1800 117 118", "180018041111": "1800 1804 1111", "080-25591362": "080 2559 1362", "+91-755-2701222": "+91 755 270 1222", "+91- 011 2616 5060": "+91 11 2616 5060", "24107000": "2410 7000"}
    assert {n: build.num(n) for n in want} == want
    # the page's own list groups every number in the data the same way
    js = (build.FRONTEND / "nearme.js").read_text(encoding="utf-8")
    part = js[js.index("const GROUP="):js.index("const say=")]
    found = {p["n"] for c in DATA["cities"].values() for s in c["services"] + DATA["national"] for p in s["phones"]} | set(want)
    out = subprocess.run(["node", "-e", part + f"console.log(JSON.stringify({json.dumps(sorted(found))}.map(num)))"], capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == [build.num(n) for n in sorted(found)]
    page = see("show('no water')")
    assert 'href="tel:18002330014" data-need="water" aria-description="Call 1 8 0 0 2 3 3 0 0 1 4">1800 233 0014</a>' in page
    page_ = re.sub(r"<svg.*?</svg>", "", page)
    assert '<span class="ar-num" aria-hidden="true">155304</span>' in page_ and 'href="tel:155304" data-need="water" aria-label="Call now: 1 5 5 3 0 4">Call now</a>' in page_
    assert not re.search(r'href="tel:[^"]*[^\d+"]', page)


def test_no_empty_ad_box_and_saving_a_complaint_number_is_a_button():
    page = see("show('no water')")
    assert "ar-ad" not in page and "Ad space" not in page
    assert '<summary class="btn ar-dd"><span>${L(\'Got a complaint number? Save it\'' in (build.FRONTEND / "nearme.js").read_text(encoding="utf-8")


def test_a_refresh_returns_to_the_same_answer():
    """The answer is kept in the tab's history entry, so a refresh draws it again; a position is never asked for without a tap."""
    kept = "history.state={on:1,city:'bhopal',%s,folds:[],y:300};history.replaceState=s=>{history.state=s};var went;scrollTo=o=>{went=o.top}"
    page, y = see("[els.nmRes.innerHTML,went]", kept % "pick:'power',q:''")
    assert 'href="tel:1912"' in page and y == 300
    assert 'href="tel:155304"' in see("els.nmRes.innerHTML", kept % "pick:'',q:'paani nahi aaya'")
    assert see("els.nmRes.innerHTML", kept % "pick:'',q:'',all:'loc'") == ""


def test_what_to_do_next_opens_below_the_question_and_says_so():
    page = see("show('no water')")
    assert page.index("What happened?") < page.index("What to do next") and re.search(r"What to do next</span><svg[^>]*class=\"i ch\"|What to do next</span><svg class=\"i ch\"", page)  # the ▾ that says it opens
    assert "Not fixed yet" in page and "Still open" not in page


def test_the_first_screen_shows_six_problems_and_folds_the_rest():
    page = see("els.nm.innerHTML")
    shown, folded = page[page.index('id="arTiles"'):page.index("nmRes")].split('<details class="ar-morep">')
    needs = lambda part: re.findall(r'data-g="(\w+)"', part)
    assert needs(shown) == ["water", "power", "garbage", "sewage", "hospital", "roads"]
    assert len(set(needs(page))) == 20
    # The DOM stub records writes to children separately from the initial markup.
    for query in ("no water", "power cut", "pani nahi aa raha", "पानी नहीं आया"):
        assert see(f"(show('{query}'),[els.arTiles?.innerHTML || '',els.arBar?.innerHTML || ''])") == ["", ""]
    assert "More problems" in folded and folded.index('id="arAll"') < folded.index('id="arArea0"')  # links, then the area lookup, last


def test_the_heading_holds_the_city_menu():
    first = see("els.nmTitle.innerHTML")
    assert first.startswith("Who to call in ") and first.count("<option") == 6 and "What do you need?" not in first
    title = see("(show('no water'),els.nmTitle.innerHTML)")
    assert title == first and 'id="nmCity"' in title


def test_foreign_city_or_pin_never_shows_the_home_city_answer():
    for q in ("Dehradun water", "देहरादून में पानी", "248001 garbage", "पानी २४८००१"):
        page = see(f"show('{q}')")
        assert 'data-city="dehradun"' in page and 'data-here' in page
        assert "tel:155304" not in page and "BMC Help" not in page
    assert 'tel:155304' in see("show('no watr')")
    assert 'tel:155304' in see("show('Bhopal water')")


def test_water_bill_is_not_an_outage():
    for q in ("water bill","paani ka bil","पानी का बिल"):
        page = see(f"show('{q}')")
        assert "Water bill" in page and "general contact" in page
        assert 'tel:155304' in page and "There is no water at my home" not in page
    assert "पानी का बिल" in see("show('पानी का बिल')", HINDI)
    assert "There is no water at my home" in see("show('no water')")
