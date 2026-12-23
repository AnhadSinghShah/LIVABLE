"""Liv, the voice mode (frontend/voice.js): what commands mean, how text is spoken, and what a real browser says on each page."""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "frontend"
PAGES = [p for p in [*SITE.glob("*.html"), *SITE.glob("*/*.html")] if not p.name.startswith("google")]
JS = """
globalThis.window=undefined;require(process.argv[1]);const L=globalThis.LIVABLE_LIV,d=JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify({got:(d.match||[]).map(t=>L.match(t)),loose:(d.loose||[]).map(t=>L.match(t,true)),said:(d.say||[]).map(a=>L.natural(...a)),cmd:L.CMD}))
"""


def liv(**d):
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    return json.loads(subprocess.run(["node", "-e", JS, str(SITE / "voice.js")], input=json.dumps(d), capture_output=True, text=True, check=True, encoding="utf-8").stdout)


@pytest.fixture(scope="module")
def seen():
    def node(*a):
        return subprocess.run(["node", *a], capture_output=True, text=True, encoding="utf-8", timeout=280)
    if not os.environ.get("CHROME_CHANNEL") and (not shutil.which("node") or node("-e", "require('playwright')").returncode):
        pytest.skip("Playwright is not installed")
    p = node(str(ROOT / "backend/tests/voice_browser.cjs"))
    assert p.returncode == 0, p.stderr[-2000:]
    out = json.loads(p.stdout)
    assert out["errors"] == [] and not {k: v["failed"] for k, v in out.items() if isinstance(v, dict) and "failed" in v}
    return out


def test_every_command_in_every_language_goes_to_its_own_action():
    for action, said in liv()["cmd"].items():
        phrases = said.split("|")
        assert liv(match=phrases)["got"] == [action] * len(phrases), action
        if action != "sos":
            assert any(re.search("[a-z]", p) for p in phrases) and any(re.search("[ऀ-ॿ]", p) for p in phrases), action


def test_commands_inside_everyday_sentences():
    want = {"mera parshad kaun hai": "reps", "aaj ki khabar sunao": "news", "today’s news": "news", "hawa kaisi hai": "air", "go to city memory": "memory",
            "मेरे पार्षद कौन हैं": "reps", "आज की खबर सुनाओ": "news", "Liv, next please": "next", "Call 112": "sos"}
    assert liv(match=list(want))["got"] == list(want.values())


def test_a_problem_is_never_taken_for_a_command():
    problems = ["paani nahi aaya", "dog next to my home", "पानी नहीं आ रहा", "bijli ka number", "open manhole", "call police", "nobody came back to fix the road"]
    assert liv(match=problems)["got"] == [""] * len(problems)


def test_numbers_and_units_are_spoken_naturally():
    say = [["Call 155304"], ["155304 पर कॉल करें", "hi"], ["0755-2982607", "en", 1], ["35 µg/m³ fine dust"], ["checked 2026-12-19, 2024-25"], ["₹1,235 crore"], ["1,912 cases in 2022"], ["BMC prints 155304 as Help"]]
    assert liv(say=say)["said"] == ["Call one five five three zero four", "एक पांच पांच तीन शून्य चार पर कॉल करें", "zero seven five five two nine eight two six zero seven",
                                    "35 micrograms per cubic metre fine dust", "checked 2026-12-19, 2024-25", "1235 crore rupees", "1912 cases in 2022", "BMC prints one five five three zero four as Help"]


def test_every_page_has_the_button_first_and_the_skip_links():
    for p in PAGES:
        html = p.read_text(encoding="utf-8")
        body = html[html.index("<body"):]
        assert re.search(r"<(?:button|a)\b[^>]*>", body)[0].count("data-liv") == 1, p
        assert html.count("data-liv") == 2 and html.count("voice.js") == 1 and html.count("voice.css") == 1, p
        assert re.search(r'class="sr skip" href="[^"]*">(?:Skip|Go) to Around<', html) and re.search(r'class="sr skip" href="[^"]*">(?:Skip|Go) to news<', html), p


def test_home_screen_shortcuts_open_with_the_voice_on():
    for name in ("around.webmanifest", "manifest.webmanifest"):
        cuts = json.loads((SITE / name).read_text(encoding="utf-8"))["shortcuts"]
        assert [(c["name"], c["url"]) for c in cuts] == [("LIVABLE voice", "/?voice=1"), ("Around voice", "/nearme/bhopal?voice=1")]


def test_the_voice_script_makes_no_request_of_its_own():
    assert not re.search(r"fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?://", (SITE / "voice.js").read_text(encoding="utf-8"))


def spoken(x):
    if isinstance(x, dict) and "pieces" in x:
        yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from spoken(v)


def test_everything_read_as_the_page_is_on_the_page(seen):
    heard = [x for x in spoken(seen) if x["pieces"]]
    assert len(heard) > 50
    for x in heard:
        assert x["strays"] == [], x["said"]


def test_only_voices_on_the_device_are_used_and_no_words_are_sent(seen):
    assert not any(x["online"] for x in spoken(seen))
    assert {h.split(" ")[1] for h in seen["hosts"]} <= {"search_documents", "latest_air_quality", "air_quality_series", "story_details", "public_corrections", "beacon.min.js", "1"}
    assert not re.search("paani|parshad|xylophone|atlantis|kachra|manhole|council", " ".join(seen["hosts"]), re.I)


def test_off_by_default_and_the_microphone_waits_for_a_tap(seen):
    x = seen["off"]
    assert x["quiet"] == {"said": 0, "starts": 0, "dock": False}
    assert "Google or Apple" in x["first"]["said"] and x["starts"] == 0 and x["after"] == 1  # told first, listens only after Talk
    assert x["stored"] == "on" and "About" in x["about"]["said"] and x["gone"]
    assert "You can say: air, today’s news, around, my councillor, numbers, city memory, or help." in x["first"]["said"]


def test_home_and_news(seen):
    x = seen["home"]
    assert "35 micrograms per cubic metre" in x["air"]["said"] and "Source: OpenAQ" in x["air"]["said"]
    s = x["news"]["said"]
    assert s.index("bridge") < s.index("Test Paper") < s.index("Unconfirmed") < s.index("3 hours ago") < s.index("Say next, repeat, open, or stop")
    assert "Machine-translated" in x["second"]["said"] and x["repeat"]["said"] == x["second"]["said"] and x["prev"]["said"] == s and x["rate"] == 0.8
    assert "I didn’t get that" in x["nope"]["said"] and "In danger" in x["help"]["said"] and "micrograms" in x["airAgain"]["said"]
    assert seen["open"]["url"] == "https://news.test/1"


def test_unconfirmed_news_is_always_called_unconfirmed(seen):
    told = [x for x in spoken(seen) if any("Kolar opens" in p for p in x["pieces"])]
    assert len(told) >= 5 and all("Unconfirmed" in x["said"] or "अपुष्ट" in x["said"] for x in told)


def test_call_dials_the_number_just_read(seen):
    a, h = seen["around"], seen["home"]
    assert "one five five three zero four" in a["water"]["said"] and a["call"]["calls"] == ["tel:155304"]
    assert "one eight one" in h["step"]["said"] and h["callStep"]["calls"] == ["tel:181"]
    assert a["sos"]["calls"][-1] == "tel:112"
    assert a["url"] == "/nearme/bhopal" and "Boil it" in a["dirty"]["said"] and a["fire"]["said"].index("one one two") < a["fire"]["said"].index("Police")
    assert "Say call, repeat, next step, or stop." in a["water"]["said"] and "Checked 19 December 2026" in a["water"]["said"] and "Source:" in a["water"]["said"]


def test_hindi_and_a_phone_without_a_hindi_voice(seen):
    h, n = seen["hindi"], seen["nohindi"]
    assert "hi-IN" in h["water"]["langs"] and "एक पांच पांच तीन शून्य चार" in h["water"]["said"] and "भोपाल में नकली" in h["second"]["said"]
    assert "no Hindi voice" in n["first"]["said"] and "no Hindi voice" not in n["second"]["said"] and "Water supply" in n["water"]["said"] and n["after"] == "hi"


def test_representatives_use_the_saved_ward_and_never_guess_the_mla(seen):
    x = seen["reps"]
    assert "Your MP is" in x["ask"]["said"] and "Say your ward number or colony." in x["ask"]["said"]
    assert "ward 48 is Arvind Kumar Verma" in x["ward"]["said"] == x["again"]["said"] and "will not guess" in x["mla"]["said"] and x["stored"] == "48"
    assert "more than one ward" in x["colony"]["said"]


def test_city_memory_sections(seen):
    x = seen["city"]
    assert "newspaper figure" in x["numbers"]["said"] and "published" in x["source"]["said"] and "Kolar" in x["map"]["said"]
    assert x["lake"]["url"] == "/memory" and "2002" in x["lake"]["said"] and x["corrections"]["url"] == "/corrections" and x["problem"]["url"] == "/"
    assert "Garbage" in x["problem"]["said"]


def test_every_page_reads_itself(seen):
    for url, x in seen["pages"].items():
        assert x["hello"]["said"] and x["read"]["pieces"], url
    assert "microphone" not in seen["deaf"]["a"]["said"] and "cannot listen" in seen["deaf"]["a"]["said"] and "Unconfirmed" in seen["deaf"]["next"]["said"]
