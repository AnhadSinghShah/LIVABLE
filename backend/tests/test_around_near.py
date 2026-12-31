"""Around in an emergency: the bar that is always there, the nearest hospital, sending a location, large text, and where a paid card may stand."""
import re

from test_around_card import ADS, HINDI, see, words
from test_nearme_data import ROOT

# a phone at Bhopal Junction, and the two map files Around loads itself
SPOT = "navigator.geolocation={getCurrentPosition:ok=>ok({coords:{latitude:23.2665,longitude:77.4131,accuracy:12},timestamp:Date.parse('2026-12-28T10:00:00Z')})}"


def test_the_bar_has_the_city_s_own_lines_and_no_ad_can_enter_it():
    page = see("els.nm.innerHTML", ADS)
    bar = re.search(r'<nav class="ar-bar".*?</nav>', page, re.S)[0]
    assert re.findall(r'href="tel:(\d+)"', bar) == ["112", "100", "101", "108"] and len({re.sub(r"tel:\d+|aria-description=\"[^\"]*\"|>[^<>]+<", "", a) for a in re.findall(r"<a .*?</a>", bar)}) == 1 and "Sponsored" not in bar
    # The stub stores the original nav on nm and any subsequent replacement on arBar.
    after = see("(show('no water'),els.arBar?.innerHTML ?? els.nm.innerHTML)", ADS)
    assert re.search(r'<nav class="ar-bar".*?</nav>', after, re.S)[0] == bar
    assert 'data-g="women"' in page and 'href="tel:1090"' in see("show('women helpline')", ADS)
    hurt = see("show('ambulance')", ADS)  # the nearest hospital and sending a place come with the emergency answer
    assert "data-near" in hurt and "data-where" in hurt and "ar-ad" not in hurt
    assert words(re.search(r'<nav class="ar-bar".*?</nav>', see("els.nm.innerHTML", HINDI), re.S)[0]) == set()


def test_a_hospital_search_never_carries_a_paid_card_and_a_check_up_does():
    for q in ("hospital", "heart attack", "chest pain", "accident ct scan", "blood bank"):
        assert "ar-ad" not in see(f"show('{q}')", ADS), q
    page = see("show('mri scan')", ADS)
    assert "ar-ad" in page and page.index("ar-near") < page.index("ar-ad")  # the government hospitals come first


def test_verified_needs_a_fresh_dated_check():
    row = "window.LIVABLE_ADS=[{id:'x-y',city:'bhopal',place:'planned_care',by:'Shop',title:'t',text:'t',url:'https://x.test',from:'2020-01-01',to:'2099-01-01',verified:{on:%s,what:['Phone answered']}}]"
    fresh, lapsed = (see("show('mri')", row % on) for on in ("new Date().toISOString().slice(0,10)", "'2020-01-01'"))
    assert "Sponsored · Verified" in fresh and "Phone answered" in fresh
    assert "Sponsored</span>" in lapsed and "· Verified" not in lapsed and "has not checked this business" in lapsed


def test_the_position_is_never_stored_or_sent():
    js = (ROOT / "frontend/nearme.js").read_text(encoding="utf-8")
    assert not re.search(r"keep\.set\([^)]*spot|count\([^)]*spot|rpc\([^)]*spot", js)
    part = js[js.index("// ---------- where this phone is"):js.index("// ---------- new to the city")]
    assert "fetch(" not in part and "localStorage" not in part
