"""Fill LIVABLE's fixed templates. A kit is a set of named slots, never a design.

The look (night, ivory, lavender, mint, blush; Inter Tight; a source beside every claim; the LIVABLE* wordmark)
is fixed in docs/design-language.md. Words that do not fit are shortened, the type never shrinks.

Every factual line is a piece of a headline, with its outlet: nothing is written by a model and nothing is guessed.
Headlines belong to their publishers, so the lines marked DRAFT must be put in LIVABLE's own words before posting.
"""

from __future__ import annotations

import re

from livable.radar import events, facts
from livable.radar.events import WHY, action
from livable.radar.rules import Story
from livable.verify import owner_of, similarity, words

TEMPLATES = {
    "POST": ("kicker", "headline", "key_number", "why", "source_line", "wordmark"),
    "CAROUSEL": ("cover", "slides", "what_you_can_do", "sources", "wordmark"),
    "REEL": ("beats", "lower_third", "end_card"),
    "STORY": ("line", "link_sticker"),
}
HEADLINE_WORDS = 9
WORDMARK = "LIVABLE*"
MT = "machine translation, check the Hindi"
_PREFIX = re.compile(r"^(?:[\w ]{2,24} News|Breaking(?: News)?|Exclusive|Video|Watch)\s*[:|]?\s+(?=\S)|^[A-Za-z][\w ]{2,24}\s?:\s", re.I)
_LOUD = re.compile(r"!|\?|shock\w*|sensation\w*|horr\w+|terror|panic|sweetheart|आतंक|सनसनी|हड़कंप|दहशत|बवाल|खौफ|बल्ले-बल्ले", re.I)
_CLAUSE = re.compile(r"\s*(?:,(?!\d)|[;|।]|\.\.+|\s[-–—]\s|:(?!\d))\s*")


def fit(text: str, most: int = HEADLINE_WORDS) -> str:
    w = text.split()
    return text if len(w) <= most else " ".join(w[:most]) + "…"


def clauses(s: Story, lang: str) -> list[dict]:
    """Pieces of the headlines, each with its outlet. No loud wording. lang 'en' falls back to the
    machine translation. The latest report comes first: a morning's "will decide today" is stale by evening."""
    out: list[dict] = []
    for d in sorted(s.docs, key=lambda d: (d.language != lang, -d.when.timestamp())):
        text = d.title if d.language == lang else d.title_en if lang == "en" else None
        if not text:
            continue
        text = _PREFIX.sub("", text)
        for part in _CLAUSE.split(text):
            part = part.strip(" '\"‘’“”.")
            if len(part.split()) < 4 or _LOUD.search(part):
                continue
            new = {"text": part, "publisher": d.publisher, "url": d.url, "translated": d.language != lang, "doc": d.id}
            if not any(_alike(part, o["text"]) for o in out):
                out.append(new)
    return out


def _alike(a: str, b: str) -> bool:
    wa, wb = words(a), words(b)
    na, nb = ({q.value for q in facts.quantities(t)} for t in (a, b))
    if na and nb and not na & nb:
        return False
    return similarity(wa, wb)[0] >= 0.4 or bool(wa and wb) and len(wa & wb) / min(len(wa), len(wb)) >= 0.5


def facts_for(s: Story, lead: dict | None = None) -> list[dict]:
    """The separate facts a carousel can show: headline pieces, without the one already on the cover."""
    return _rest(s, clauses(s, "en") or clauses(s, "hi"), lead)


def _rest(s: Story, items: list[dict], lead: dict | None) -> list[dict]:
    return [c for c in items if not lead or s.event or c["text"] != lead["text"]]


def first(items: list[dict]) -> dict | None:
    """The piece that fits a cover: short, and in its outlet's own words if possible."""
    short = [c for c in items if len(c["text"].split()) <= HEADLINE_WORDS]
    return ([c for c in short if not c["translated"]] or short or items or [None])[0]


def cover(s: Story) -> dict | None:
    return first(clauses(s, "en"))


def key_number(s: Story) -> dict | None:
    """A number at least two independent owners give, with its unit. None is better than one outlet's number."""
    for unit, _ in facts.UNITS:
        if unit in ("clock", "age"):
            continue
        given: dict[float, set[str]] = {}
        shown: dict[float, str] = {}
        for d in s.docs:
            for q in facts.quantities(d.title):
                if q.unit == unit:
                    given.setdefault(q.value, set()).add(owner_of(d.domain, s.owners)[0])
                    shown.setdefault(q.value, q.text)
        for value, who in sorted(given.items(), key=lambda kv: -len(kv[1])):
            if len(who) >= 2:
                return {"value": value, "unit": unit, "text": f"{number(value)} {unit}" if unit != "rupees" else f"₹{number(value)}"}
    return None


def number(v: float) -> str:
    for size, name in ((1e7, "crore"), (1e5, "lakh")):
        if v >= size:
            return f"{v / size:,.2f}".rstrip("0").rstrip(".") + f" {name}"
    return f"{v:,.0f}" if v == int(v) else f"{v:g}"


def _ordinal(n: int) -> str:
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def build(s: Story, chk: dict, fmt: str, library: dict | None = None) -> dict:
    en, hi = clauses(s, "en"), clauses(s, "hi")
    place = next(iter(sorted(s.places)), s.city)
    place_hi = place if place != s.city else {"Bhopal": "भोपाल", "Dehradun": "देहरादून"}[s.city]
    ev = s.event
    topic = next((t for t in WHY if t in s.topics), None)
    why, why_hi = (ev["why"], ev["why_hi"]) if ev else WHY.get(topic, (f"It is a decision or event in {s.city} worth knowing about.", "यह आपके शहर की एक जरूरी खबर है।"))
    todo, todo_hi = action(s.city, ev, [d.title for d in s.docs]) or ("Nothing yet, we're following it.", "अभी कुछ नहीं, हम इस पर नजर रख रहे हैं।")

    lead, lead_hi = cover(s), first(hi)
    hook = fit(ev["hook"].format(place=place)) if ev else fit(lead["text"]) if lead else fit(lead_hi["text"]) if lead_hi else f"{s.city}: what we know"
    hook_hi = ev["hook_hi"].format(place=place_hi) if ev else fit(lead_hi["text"]) if lead_hi else hook
    num = key_number(s)

    outlets = list(dict.fromkeys(d.publisher for d in s.docs))
    sources = [{"name": n, "url": next(d.url for d in s.docs if d.publisher == n)} for n in outlets]
    if s.primary:
        sources.insert(0, {"name": "Official page" if s.primary_matches or s.confirmed else "Official page, NOT CONFIRMED", "url": s.primary})
    line = "Sources: " + ", ".join(x["name"] for x in sources if "NOT CONFIRMED" not in x["name"])
    source_line = line if len(line) <= 90 else f"Sources: {outlets[0]} and {len(outlets) - 1} more"
    kicker = f"{s.city} · {(ev['name'] if ev else (topic or 'city').replace('_', ' ')).capitalize()}"

    more, more_hi = _best(_rest(s, en, lead)), _best(_rest(s, hi, lead_hi))  # what the hook has not said yet
    happened = [_cite(c) for c in (more or en)[:2]]
    happened_hi = [_cite(c) for c in (more_hi or hi)[:2]]
    what = (events.problem([d.title for d in s.docs]) or ("",))[0]
    context = f"{_ordinal(s.earlier + 1)} {what} story naming {place} in LIVABLE's records in 90 days" if s.earlier else None
    drafted = any(c["translated"] for c in ([lead] if lead and not ev else []) + (more or en)[:2])

    kit = {
        "format": fmt, "hook": hook, "hook_hi": hook_hi, "what_happened": happened, "what_happened_hi": happened_hi, "why": why, "why_hi": why_hi,
        "what_you_can_do": todo, "what_you_can_do_hi": todo_hi, "archive": context,
        "caption_en": _caption(hook, happened, why, todo, context, outlets), "caption_hi": _caption_hi(hook_hi, happened_hi, why_hi, todo_hi, outlets),
        "sources": sources, "machine_translated": drafted, "prepared": ev["name"] if ev else None,
        "checklist": ["Opened every link", "Numbers match in every source", f"Under 48 hours old (first reported {chk['hours']} h ago)",
                      "Image and video rights checked: nothing in the sources may be reused without permission", "Lines rewritten in LIVABLE's own words"],
    }
    if fmt == "POST":
        kit["slots"] = {"kicker": kicker, "headline": hook, "key_number": num["text"] if num else None, "why": fit(why, 14), "source_line": source_line, "wordmark": WORDMARK}
    elif fmt == "CAROUSEL":
        kit["slots"] = {"cover": {"hook": hook, "number": num["text"] if num else None},
                        "slides": [{"fact": fit(c["text"], 16), "source": c["publisher"], "translated": c["translated"]} for c in _best(facts_for(s, lead))[:6]],
                        "what_you_can_do": todo, "sources": [x["name"] for x in sources], "wordmark": WORDMARK}
    elif fmt == "STORY":
        kit["slots"] = {"line": fit(hook, 12), "link_sticker": "See today's answer on LIVABLE" if ev else "Read the sources"}
    elif fmt == "REEL":
        end = f"Follow LIVABLE for verified {s.city} news"
        ending = [why_hi, todo_hi, f"{'भोपाल' if s.city == 'Bhopal' else 'देहरादून'} की जांची हुई खबरों के लिए लिवेबल को फॉलो करें।"]
        said = [hook_hi + "।"]
        for c in more_hi:  # facts until it fills 30 seconds
            if len(said) > 1 and _seconds([*said, *ending]) >= 30:
                break
            said.append(c["text"] + "।")
        voice, seconds = " ".join([*said, *ending]), _seconds([*said, *ending])
        fact = (more or more_hi or en or hi or [{"text": hook}])[0]["text"]
        kit["slots"] = {
            "beats": [{"at": "0-3 s", "text": hook}, {"at": "3-15 s", "text": fit(fact, 14), "number": num["text"] if num else None},
                      {"at": "15-30 s", "text": f"{fit(why, 14)} {todo}"}, {"at": "last 5 s", "text": f"{line}. {end}"}],
            "lower_third": source_line, "end_card": f"{WORDMARK} {end}"}
        kit["voice_over_hi"], kit["voice_seconds"] = voice, seconds
        kit["shots"] = ["On-screen text on night, ivory type"] + ([f"Screenshot of the official page: {s.primary}"] if s.primary else []) + \
            [f"Map of {place}", "Your own footage, or footage with clear rights (see below)", "Never AI-made images of real events or people"]
    if fmt in ("REEL", "STORY"):
        kit["audio"] = suggest_tracks(s, fmt, bool(ev and ev["practical"] and not ev["risk"]), (library or {}).get("tracks", []))
    kit["visuals"] = suggest_visuals(s, (library or {}).get("visuals", []))
    return kit


def _seconds(parts: list[str]) -> int:
    return round(len(" ".join(parts).split()) / 2.4)  # an unhurried Hindi reading speed, words a second


def _best(items: list[dict]) -> list[dict]:
    """Original wording before machine translation, and one piece from each outlet before a second from any."""
    seen: dict[str, int] = {}
    ranked = []
    for c in items:
        seen[c["publisher"]] = seen.get(c["publisher"], 0) + 1
        ranked.append((c["translated"], seen[c["publisher"]], c))
    return [c for *_, c in sorted(ranked, key=lambda r: r[:2])]


def _cite(c: dict) -> str:
    return f"{c['text']} ({c['publisher']}{', ' + MT if c['translated'] else ''})"


def _caption(hook, happened, why, todo, context, outlets) -> str:
    return "\n\n".join(filter(None, [hook + ".", "\n".join(happened), context and context + ".", why, f"What you can do: {todo}",
                                     f"Sources: {', '.join(outlets)}.", "LIVABLE* Know your city. livable.pages.dev"]))


def _caption_hi(hook, happened, why, todo, outlets) -> str:
    return "\n\n".join(filter(None, [hook + "।", "\n".join(happened), why, f"आप क्या कर सकते हैं: {todo}", f"सोर्स: {', '.join(outlets)}।",
                                     "LIVABLE* अपने शहर को जानें। livable.pages.dev"]))


# --- the owner's library ----------------------------------------------------------------------------------------

_NOT_CLEARED = re.compile(r"\bnot\b|^\s*no\b(?! copyright)|\bun(?:cleared|known|licen[cs]ed|sure)\b|\bpending\b|\bexpired\b|\bto (?:check|clear|ask)\b|\?|\basked\b|\brefused\b|\bnone\b|\bn/?a\b|\btbd\b", re.I)
MOODS = {"urgent": ("urgent", "serious", "tense", "dramatic", "dark"), "practical": ("light", "neutral", "calm", "warm"),
         "other": ("serious", "neutral", "calm")}


def cleared(value: str) -> bool:
    return bool(value.strip()) and not _NOT_CLEARED.search(value)


def suggest_tracks(s: Story, fmt: str, practical: bool, tracks: list[dict]) -> dict:
    from livable.radar.rules import risk

    kind = "practical" if practical else "urgent" if risk(s) else "other"
    moods = MOODS[kind]

    def rank(t: dict) -> int | None:
        return next((i for i, m in enumerate(moods) if m in t["mood"].lower()), None)

    fits = [t for t in tracks if t["name"] and cleared(t["licence"]) and rank(t) is not None and (not t["formats"] or fmt.lower() in t["formats"].lower())]
    return {"mood": "/".join(moods[:2]), "tracks": [t["name"] for t in sorted(fits, key=rank)[:2]],
            "search": {"urgent": ["tense documentary", "serious news", "dark ambient"], "practical": ["light lofi", "calm morning"],
                       "other": ["documentary piano", "minimal beat"]}[kind]}


def suggest_visuals(s: Story, visuals: list[dict]) -> list[str]:
    here = {p.lower() for p in s.places} | {s.city.lower()}
    fits = []
    for v in visuals:
        place = v["place"].lower().strip()
        named = facts.places(v["place"], s.city)
        if v["name"] and cleared(v["rights"]) and place and (place in here or {n.lower() for n in named} & here):
            fits.append((place == s.city.lower(), f"{v['name']} ({', '.join(x for x in (v['type'], v['place'], v['rights']) if x)})"))
    return [n for _, n in sorted(fits)[:3]]
