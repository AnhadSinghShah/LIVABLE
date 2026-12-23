"""Ask Liv: the Worker (functions/api/ask.js) with a pretend AI, and the sheet (frontend/liv.js) in a real browser.
How well the real AI answers is not tested here: see "To check the real answers" in docs/ask-liv.md."""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "frontend"
HERE = Path(__file__).parent
PAGES = [p for p in [*SITE.glob("*.html"), *SITE.glob("*/*.html")] if not p.name.startswith("google")]


def node(*a, timeout=280):
    return subprocess.run(["node", *map(str, a)], capture_output=True, text=True, encoding="utf-8", timeout=timeout)


def need(ok, why):
    """Skipped on a laptop without the tools, but never in CI."""
    if not ok:
        assert not os.environ.get("CI"), why
        pytest.skip(why)


@pytest.fixture(scope="module")
def w():
    need(shutil.which("node") and (ROOT / "node_modules/@anthropic-ai/sdk").exists(), "run npm ci in the repository root")
    r = node(HERE / "ask_run.mjs")
    assert r.returncode == 0, r.stderr[-2000:]
    return json.loads(r.stdout)


@pytest.fixture(scope="module")
def b():
    need(shutil.which("node") and not node("-e", "require('playwright')").returncode, "Playwright is not installed")
    r = node(HERE / "ask_browser.cjs")
    assert r.returncode == 0, r.stderr[-2000:]
    out = json.loads(r.stdout)
    assert not {k: v["failed"] for k, v in out.items() if isinstance(v, dict) and "failed" in v}
    return out


def known_numbers():
    text = "".join((SITE / f).read_text(encoding="utf-8") for f in ("nearme-data.js", "nearme-services.js", "bhopal/services.json"))
    return {re.sub(r"\D", "", n) for n in re.findall(r'"?\bn"?\s*:\s*[\'"]([^\'"]+)[\'"]', text)}


def ai_call(r):
    return next((x for x in r["sent"] if x["host"] == "api.anthropic.com"), None)


# ---------- the 30 questions
def test_thirty_questions_find_the_right_record(w):
    assert len(w["questions"]) == 30
    for q in w["questions"]:
        assert q["status"] == 200, q
        if q["id"]:
            assert q["id"] in q["got"], q
        else:
            assert q["none"] and not q["got"] and re.search("I don’t have that yet|मेरे पास यह अभी नहीं है|Mere paas ye abhi nahi hai", q["text"]), q
        assert q["ai"] == (q["by"] == "ai"), q


def test_every_number_shown_is_livable_data(w):
    known = known_numbers()
    assert len(known) > 20
    shown = [n for q in w["questions"] for n in q["phones"]]
    assert shown and {re.sub(r"\D", "", n) for n in shown} <= known
    assert not any("9999999999" in q["text"] for q in w["questions"])  # the pretend AI wrote it in every answer


def test_emergencies_show_112_without_the_ai(w):
    for q in w["questions"]:
        assert q["was_urgent"] == q.get("urgent", False), q
        if q["was_urgent"]:
            assert q["here"] and q["sent"] == [] and q["phones"][0] == "112"
    for text, r in w["urgent"].items():
        assert r and r["urgent"] and r["phones"][0] == "112", text
    assert w["calm"] == []  # ordinary words that a forgiving spelling reader once took for an emergency


# ---------- the check on what the AI wrote
def test_invented_facts_are_dropped(w):
    assert w["made"]["answer_text"] == "It is ward 48."  # number, spelt-out number, link, another official's name, Hindi digits: all gone
    assert w["allMade"]["answer_text"] == "LIVABLE ke paas ye jaankari hai:" and [r["id"] for r in w["allMade"]["records"]] == ["ward-48"]
    assert w["badId"]["none"] and w["noId"]["none"] and "Paris" not in w["noId"]["answer_text"]
    assert w["first"]["records"][0]["name"] in w["first"]["answer_text"] and "{" not in w["first"]["answer_text"]


def test_follow_up_keeps_the_record(w):
    assert w["follow"]["records"][0]["id"] == "ward-48"
    assert w["newsFollow"]["records"][0]["id"] == "news-1" and w["newsFollow"]["answer_text"] == "14 stations."


def test_failures_say_so(w):
    got = {k: w[k]["status"] for k in ("limit", "counterDown", "noKey", "refused", "aiDown", "foreign", "junk", "huge", "empty", "noKeyWater")}
    assert got == {"limit": 429, "counterDown": 503, "noKey": 503, "refused": 502, "aiDown": 502, "foreign": 403, "junk": 400, "huge": 413, "empty": 400, "noKeyWater": 200}
    assert not any(ai_call(w[k]) for k in ("limit", "counterDown", "noKey", "foreign", "junk", "huge", "empty"))


# ---------- privacy
def test_only_the_question_and_records_are_sent(w):
    call = ai_call(w["follow"])
    said = json.loads(call["body"]["messages"][0]["content"])
    assert set(said) == {"records", "earlier_turns", "question"} and len(said["records"]) <= 12
    everything = json.dumps(w["follow"]["sent"])
    assert "203.0.113.9" not in everything  # the visitor's address goes nowhere, not even to the limiter
    assert "user" not in call["body"] and "metadata" not in call["body"]
    limiter = next(x for x in w["follow"]["sent"] if x["path"].endswith("/ask_allow"))
    assert list(limiter["body"]) == ["p_who"] and re.fullmatch("[0-9a-f]{64}", limiter["body"]["p_who"])
    assert "test-key" not in json.dumps([x for x in w["follow"]["sent"] if x["host"] != "api.anthropic.com"])
    assert w["first"]["cache"] == "no-store"


def test_nothing_is_stored_or_logged():
    code = "".join(p.read_text(encoding="utf-8") for p in (ROOT / "functions").rglob("*.js"))
    assert not re.search(r"console\.|waitUntil|\bcaches\b|env\.(?!ANTHROPIC_API_KEY|ASK_MODEL)", code)
    assert set(re.findall(r"rpc\('(\w+)'", code)) == {"ask_allow", "latest_air_quality", "search_documents"}
    page = (SITE / "liv.js").read_text(encoding="utf-8")
    assert set(re.findall(r"keep\.set\('([\w-]+)'", page)) == {"livable-liv-mic", "livable-liv-mute"}
    assert "sk-ant" not in code + page and "ANTHROPIC" not in "".join(p.read_text(encoding="utf-8") for p in SITE.glob("*.js"))


# ---------- the pages
def test_every_page_has_the_orb_and_may_ask():
    assert len(PAGES) > 20
    for p in PAGES:
        s = p.read_text(encoding="utf-8")
        assert re.search(r'<script src="[./]*liv\.js" defer>', s) and re.search(r'<link rel="stylesheet" href="[./]*liv\.css">', s), p
        assert "voice.js" not in s and "data-liv" not in s, p
        csp = re.search(r'Content-Security-Policy" content="([^"]+)', s).group(1)
        assert "connect-src 'self'" in csp or "connect-src" not in csp and "default-src 'self'" in csp, p


def test_sheet(b):
    s = b["sheet"]
    assert b["errors"] == []
    assert s["orb"] == {"label": "Ask Liv, voice assistant", "right": 16, "bottom": 16, "height": 56}
    assert s["modal"] and s["full"] and s["focus"] == "Hi, I’m Liv. Ask me anything about Bhopal." and s["chips"] == 3 and s["small"] == []
    assert s["back"] == "liv-orb" and s["starts"] == 0 and b["shortcut"]["open"] == 1
    assert all(v == ["tel:155304", "tel:18002330014"] for v in b["pages"].values()) and len(b["pages"]) == 14


def test_problems_and_emergencies_stay_in_the_browser(b):
    x = b["local"]
    assert x["asked"] == [] and x["cards"][0]["tel"][0] == "tel:155304" and "one five five three zero four" in x["said"]
    assert x["cards"][1]["urgent"] and x["cards"][1]["tel"] == ["tel:112", "tel:101"]
    assert x["later"] == [{"question": "aur unka daftar kahan hai?", "history": [{"question": "", "answer": "", "ids": ["need-water"]}]}]  # no word of the three before it
    assert b["instant"]["first"] == 1 and b["instant"]["cards"][0]["tel"][0] == "tel:112"  # before the AI has answered


def test_conversation_lives_in_the_open_sheet_only(b):
    a = b["ai"]
    assert a["asked"][0]["history"] == [] and a["asked"][1]["history"][0]["ids"] == ["ward-48"]
    assert a["after"] == 0 and a["fresh"]["history"] == []
    assert a["store"] == {} and a["session"] == {} and a["cookies"] == ""
    assert "Unconfirmed" in a["said"] and "Test source" in a["said"] and not a["online"]


def test_microphone_only_after_a_tap_and_the_notice(b):
    m = b["mic"]
    assert m["one"]["starts"] == 0 and m["one"]["note"].startswith("When you tap the mic, your voice goes to Google or Apple to understand it")
    assert m["two"]["starts"] == 1 and m["two"]["state"] == "listening"
    assert m["three"]["starts"] == 1 and m["stopped"]["state"] == "idle" and m["released"]
    assert "can’t listen" in b["deaf"]["note"]


def test_spoken_language_and_silence(b):
    assert b["hindi"]["langs"] == ["hi-IN"] and "नंबर: शून्य सात पांच" in b["hindi"]["said"] and "अपुष्ट" in b["hindi"]["said"]
    for k in ("novoice", "muted"):  # not spoken: the card goes to the screen reader
        assert b[k]["said"] == "" and b[k]["cards"][0]["focus"], k
    assert "30 questions" in b["limit"]["cards"][0]["text"] and b["down"]["cards"][1]["tel"][0] == "tel:155304"
