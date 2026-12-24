"""What the owner reads. Plain text. Every fact is a source's own headline, or a piece of one, with its outlet:
nothing is written by a model, translated or guessed."""

from __future__ import annotations

import re
from datetime import datetime

from livable.radar import CONFIG, facts
from livable.radar.rules import Story, latest, names_city, numbers, tone
from livable.radar.telegram import TELEGRAM_MAX
from livable.verify import Doc, words

HEADLINE_WORDS = 12
UNVERIFIED = "2 sources, not verified"
_PREFIX = re.compile(r"^(?:[\w ]{2,24} News|Breaking(?: News)?|Exclusive|Video|Watch)\s*[:|]?\s+(?=\S)", re.I)
_LOUD = re.compile(r"!|\?|shock\w*|sensation\w*|horr\w+|terror|panic|सनसनी|हड़कंप|दहशत|बवाल|खौफ|बल्ले-बल्ले", re.I)
_CLAUSE = re.compile(r"\s*(?:,(?!\d)|[;|।]|\.\.+|\s[-–—]\s|:(?!\d))\s*")

WHY = {
    "water_sanitation": "Daily life: water and drains at home",
    "power_electricity": "Daily life: power at home, or the bill for it",
    "health": "Safety: staying well, or getting care",
    "air_pollution": "Safety: the air people breathe",
    "disaster_weather": "Safety: weather or a disaster",
    "roads_transport": "Daily life: getting around",
    "education": "Daily life: anyone who studies or teaches",
    "waste_cleanliness": "Daily life: how clean the streets stay",
    "crime_safety": "Safety: crime or danger",
    "housing_land_construction": "Daily life: homes and land",
    "civic_governance": "Daily life: a public decision",
    "lakes_rivers": "Daily life: lakes and rivers",
    "trees_forests_wildlife": "Daily life: trees and wildlife",
}
_GROUPS = {k: re.compile(p, re.I) for k, p in {
    "residents": r"\bresidents?\b|\blocals\b|रहवासी|रहवासियों|निवासी|निवासियों", "students": r"\bstudents?\b|छात्र|विद्यार्थ|स्टूडेंट", "patients": r"\bpatients?\b|मरीज",
    "passengers": r"\bpassengers?\b|\bcommuters?\b|यात्री|यात्रियों", "farmers": r"\bfarmers?\b|किसान", "drivers": r"\bdrivers?\b|\bmotorists?\b|वाहन चालक|ड्राइवर",
    "shopkeepers": r"\bshopkeepers?\b|\btraders?\b|दुकानदार|व्यापारी", "workers": r"\bworkers?\b|\bemployees\b|कर्मचारी|कर्मचारियों|मजदूर",
}.items()}


def ago(when: datetime, now: datetime) -> str:
    m = max(1, int((now - when).total_seconds() // 60))
    return f"{m} min ago" if m < 60 else f"{m // 60} h ago" if m < 2880 else f"{m // 1440} days ago"


def _title(d: Doc) -> str:
    return " ".join(_PREFIX.sub("", d.title).split())


def _who(outlets: list[str]) -> str:
    return ", ".join(dict.fromkeys(outlets))


def _by_group(docs: list[Doc], group: dict[int, str]) -> list[Doc]:
    """One document from each independent source."""
    out: dict[str, Doc] = {}
    for d in docs:
        out.setdefault(group[d.id], d)
    return list(out.values())


def _source(d: Doc, now: datetime) -> str:
    return f"{d.publisher} · {ago(d.when, now)} · {d.url}"


def headline(docs: list[Doc]) -> Doc:
    """A source's own headline: calm wording first, then one that fits whole, then English."""
    return min(docs, key=lambda d: (bool(_LOUD.search(d.title)), len(_title(d).split()) > HEADLINE_WORDS, d.language != "en"))


def _claims(docs: list[Doc], group: dict[int, str], given: list[dict]) -> list[str]:
    """Pieces of a headline that no other independent source's headline says, where the languages can be compared.
    A piece about a given number is left out: that number is listed already, as confirmed or not."""
    out = []
    for d in docs:
        for part in _CLAUSE.split(_title(d)):
            mine = words(part)
            if any(n["unit"] == q.unit and facts.same_value(n["value"], q.value) for q in facts.quantities(part) for n in given):
                continue
            others = [x.words[d.language] for x in docs if group[x.id] != group[d.id] and d.language in x.words]
            if len(part.split()) >= 4 and mine and others and not any(len(mine & o) * 2 >= len(mine) for o in others):
                out.append(f'"{part.strip()}" (only {d.publisher})')
    return out


def build(s: Story, chk: dict, points: int, now: datetime, photo: str | None = None) -> str:
    docs, group = chk["agreed"], chk["group"]
    lead = headline(docs)
    title = _title(lead).split()
    head = " ".join(title[:HEADLINE_WORDS]) + ("…" if len(title) > HEADLINE_WORDS else "")
    each = _by_group(docs, group)
    calm = sorted(each, key=lambda d: (bool(_LOUD.search(d.title)), d.language != "en"))
    what = [f"{_title(d)} ({d.publisher})" for d in calm if d is not lead or len(title) > HEADLINE_WORDS][:3]

    given = numbers(docs, group)
    sure, unsure = [n for n in given if len(n["groups"]) >= 2], [n for n in given if len(n["groups"]) < 2]
    big = next((n for u in ("dead", "injured", "people", "rupees") for n in sure if n["unit"] == u), None)
    topic = next((t for t in CONFIG["daily_life_share"] if t in s.topics), None)
    why = "; ".join(filter(None, [WHY.get(topic), big and f'"{big["text"]}" ({_who(big["outlets"])})'])) or "not stated in the sources"

    named: dict[str, list[Doc]] = {}
    for d in docs:
        for p in facts.places(d.title, s.city):
            named.setdefault(p, []).append(d)
    areas = [p if len({group[d.id] for d in ds}) >= 2 else f"{p} (only {ds[0].publisher})" for p, ds in sorted(named.items(), key=lambda kv: -len(kv[1]))]
    people = [g for g, rx in _GROUPS.items() if any(rx.search(d.title) for d in docs)]
    affected = ", ".join([*areas, *([s.city] if names_city(s, docs) else [])]) + (f" / {', '.join(people)}" if people else "")

    doubts = [*chk["conflicts"][:3], *(f'"{n["text"]}" (only {_who(n["outlets"])})' for n in unsure), *_claims(docs, group, given)][:6]
    top = [f"{'🟢' if points >= CONFIG['breaking_score'] else '🟡'} POST-WORTHY · {points}/10 · {s.city}{'' if chk['verified'] else f" · {UNVERIFIED}"}", head, "",
           "WHAT: " + "\n".join(what), f"WHY IT MATTERS: {why}", f"WHO'S AFFECTED: {affected.strip(' /') or 'not stated in the sources'}", "",
           f"VERIFIED ✅✅✅ ({chk['independent']} independent sources)" if chk["verified"] else f"⚠️ {UNVERIFIED}"]
    end = ["", "NUMBERS TO USE: " + ("; ".join(f'"{n["text"]}" ({_who(n["outlets"])})' for n in sure) or "none"),
           "NOT CONFIRMED: " + ("; ".join(doubts) or "none"),
           f"FORMAT: {'Reel' if points >= CONFIG['breaking_score'] else 'Story'} · TONE: {tone(s)}", f"PHOTO: {photo or 'none found'}"]
    listed = [f"{i}. {_source(d, now)}" for i, d in enumerate(each, 1)]
    while len(listed) > CONFIG["sources_needed"] and len("\n".join([*top, *listed, *end])) > TELEGRAM_MAX - 100:
        listed.pop()  # links in Hindi can be very long; the first three always stay
    return "\n".join([*top, *listed, *end])


def told(s: Story, docs: list[Doc]) -> dict:
    """What the owner knows once a message about these documents is sent."""
    return {"documents": sorted(d.id for d in docs), "owners": sorted({s.owner(d) for d in docs}),
            "numbers": [[n["unit"], n["value"]] for n in numbers(docs, {d.id: "" for d in docs})]}


def update(s: Story, chk: dict, before: dict, now: datetime, same: bool = True) -> str | None:
    """Only what is new since the last message about this story: sources, numbers, and a third source that verifies it.
    None when nothing is. `same` is false for a neighbouring story, whose sources verify nothing about this one."""
    group = {**chk["group"], **{d.id: s.owner(d) for d in s.rivals}}
    docs = latest([d for d in s.docs + s.rivals if s.known(d)])
    known = {group[d.id] for d in s.docs if d.id in before["documents"]}
    fresh = [d for d in _by_group([d for d in docs if d in s.docs], group)
             if d.id not in before["documents"] and s.owner(d) not in before["owners"] and group[d.id] not in known]
    lines = [f'NEW NUMBER: "{n["text"]}" ({_who(n["outlets"])}' + ("" if len(n["groups"]) >= 2 else " only, NOT CONFIRMED") + ")"
             for n in numbers(docs, group) if not any(n["unit"] == u and facts.same_value(n["value"], v) for u, v in before["numbers"])]
    lines += [f"NEW SOURCE: {_source(d, now)}" for d in fresh]
    if same and chk["verified"] and not before.get("verified", True):
        lines.insert(0, f"NOW VERIFIED ✅✅✅ ({chk['independent']} independent sources)")
    return "\n".join([f"🔁 UPDATE · {s.city}", *lines])[:TELEGRAM_MAX] if lines else None


def stop(s: Story) -> str:
    return f"⛔ UPDATE · {s.city}\nDo not post this. It now breaks a safety rule."
