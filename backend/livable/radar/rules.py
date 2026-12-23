"""The decisions: three-step check, city-impact score and format. Every point and every refusal says why."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from livable.radar import CONFIG, events, facts, safety
from livable.verify import Doc, decide, owner_of


@dataclass
class Story:
    id: int
    city: str
    docs: list[Doc]
    topics: set[str]
    owners: dict[str, tuple[str, bool]]          # outlet_owners: domain -> (owner, official)
    readings: dict[int, dict] = field(default_factory=dict)  # document id -> article.Reader.read()
    flags: dict[int, set[str]] = field(default_factory=dict)  # document id -> {"sensitive", "disputed"}
    rivals: list[Doc] = field(default_factory=list)  # same story by its words, kept out of the group by its numbers
    primary: str | None = None                   # an official page found
    primary_matches: bool = False                # and LIVABLE read it and it speaks of this story
    confirmed: bool = False                      # the owner tapped "Primary checked"
    earlier: int = 0                             # earlier stories, same problem and same place
    own_data: str | None = None                  # e.g. "LIVABLE holds 24 h of air readings"
    exclusive: str | None = None                 # e.g. Around's own phone checks

    @property
    def headlines(self) -> str:
        return " \n".join(d.title for d in self.docs)

    @property
    def places(self) -> set[str]:
        return set().union(*(facts.places(d.title, self.city) for d in self.docs))

    @property
    def event(self):
        return events.match([d.title for d in self.docs])

    def official(self, d: Doc) -> bool:
        return d.official_source or owner_of(d.domain, self.owners)[1]

    def known(self, d: Doc) -> bool:
        host = d.domain
        return any(host == k or host.endswith("." + k) for k in self.owners)


def independent(s: Story) -> tuple[int, bool, list[str], list[str]]:
    """(independent news owners, official publication present, outlets that count, notes)."""
    notes = []
    news = [d for d in s.docs if not s.official(d)]
    strangers = sorted({d.domain for d in news if not s.known(d)})
    if strangers:
        notes.append(f"not counted, owner unknown: {', '.join(strangers)} (add it to outlet_owners once you know who owns it)")
    counted = [d for d in news if s.known(d)]
    n = decide(counted, s.owners)[3] if counted else 0
    if (outlets := len({d.domain for d in counted})) > n:
        notes.append(f"{outlets} outlets, but only {n} independent (same owner or the same text)")
    return n, len(news) < len(s.docs), list(dict.fromkeys(d.publisher for d in counted)), notes


def _conflicts(s: Story) -> list[str]:
    everyone = s.docs + s.rivals
    out = facts.differences([(d.publisher, d.title) for d in everyone], s.city)
    # Dead and injured are compared inside the articles too.
    for unit in ("dead", "injured"):
        said = [(d.publisher, set(r["toll"][unit])) for d in s.docs if (r := s.readings.get(d.id)) and r.get("ok") and r["toll"][unit]]
        for i, (a, va) in enumerate(said):
            for b, vb in said[i + 1:]:
                if not va & vb:
                    out.append(f"{unit}, in the articles: {a} says {_nums(va)}, {b} says {_nums(vb)}")
    return out


def _nums(v) -> str:
    return "/".join(f"{x:g}" for x in sorted(v))


def check(s: Story, now: datetime) -> dict:
    """Three steps and the status."""
    n, official_doc, outlets, notes = independent(s)
    official = official_doc or (bool(s.primary) and s.primary_matches)
    step1 = n >= 3 or (official and n >= 2)
    one = f"{n} independent outlet{'s' * (n != 1)}" + (" and an official source" if official else "") + (f": {', '.join(outlets)}" if outlets else "")

    step2 = official or s.confirmed
    if official_doc:
        two = "an official publication is among the sources"
    elif s.primary and s.primary_matches:
        two = f"official page found and it matches: {s.primary}"
    elif s.confirmed:
        two = "you checked the primary source"
    elif s.primary:
        two = f"needs primary check. An article links to {s.primary}, but LIVABLE could not confirm it is about this story"
    else:
        two = "needs primary check. No official document is linked in the articles LIVABLE could read"
    named = sorted({w for r in s.readings.values() for w in r.get("named", [])})
    if not step2 and named:
        two += f". The articles mention: {', '.join(named[:4])}"
    unread = [d.publisher for d in s.docs if not s.readings.get(d.id, {}).get("ok")]
    if unread:
        notes.append(f"headline only, article not readable: {', '.join(dict.fromkeys(unread))}")

    conflicts = _conflicts(s)
    first = min(d.when for d in s.docs)
    age = now - first
    fresh = age <= timedelta(hours=CONFIG["max_age_hours"])
    three = "; ".join(conflicts) if conflicts else "numbers, dates, places and offices named in the headlines agree"
    hours = max(0, int(age.total_seconds() // 3600))
    three += f". First reported {hours} h ago" + ("" if fresh else f", over the {CONFIG['max_age_hours']} h limit")

    sources = n + bool(official)
    if conflicts and (sources >= 2 or s.rivals):
        status = "CONFLICT"
    elif not fresh:
        status = "HOLD"
    elif step1:
        status = "READY" if step2 else "ALMOST"
    elif sources >= 2:
        status = "WATCH"
    else:
        status = "HOLD"
    return {"status": status, "independent": n, "official": official, "conflicts": conflicts, "hours": hours, "notes": notes,
            "steps": [{"ok": step1, "why": one}, {"ok": step2, "why": two}, {"ok": fresh and not conflicts, "why": three}]}


def blocked(s: Story, official: bool) -> list[tuple[str, str]]:
    return safety.blocks([{
        "publisher": d.publisher, "owner": owner_of(d.domain, s.owners)[0],
        "texts": [d.title, *([d.title_en] if d.title_en else []), re.sub(r"[-_/]", " ", d.url.split("//", 1)[-1].partition("/")[2])],
        "body": s.readings.get(d.id, {}).get("rules", {}),
        "sensitive": "sensitive" in s.flags.get(d.id, ()), "disputed": "disputed" in s.flags.get(d.id, ()),
    } for d in s.docs], official)


def biggest(s: Story) -> dict[str, facts.Quantity]:
    out: dict[str, facts.Quantity] = {}
    for d in s.docs:
        for q in facts.quantities(d.title):
            if q.unit and (q.unit not in out or q.value > out[q.unit].value):
                out[q.unit] = q
    return out


def names_city(s: Story) -> bool:
    return any(facts.places(d.title, s.city) or re.search({"Bhopal": r"bhopal|भोपाल", "Dehradun": r"dehradun|doon\b|देहरादून|दून"}[s.city], d.title, re.I)
               for d in s.docs)


def score(s: Story, chk: dict, now: datetime) -> tuple[int, list[dict]]:
    w = CONFIG["weights"]
    parts: list[dict] = []

    def add(name: str, share: float, why: str) -> None:
        parts.append({"part": name, "points": round(w[name] * share), "of": w[name], "why": why})

    topic = max(s.topics & CONFIG["daily_life_share"].keys(), key=CONFIG["daily_life_share"].get, default=None)
    share = CONFIG["daily_life_share"].get(topic, 0)
    why = f"topic: {topic.replace('_', ' ')}" if topic else "no daily-life topic in the headlines"
    size = biggest(s)
    if "rupees" in size and size["rupees"].value >= 1e7 and share < 0.6:
        share, why = 0.6, "public money of a crore or more"
    if share and not names_city(s):
        share, why = share * CONFIG["state_news_share"], why + f", but no headline names {s.city}: state news"
    add("daily_life", share, why)

    best = (0.0, "no large number in the headlines")
    for unit, steps in CONFIG["size_steps"].items():
        for least, sh in steps:
            if unit in size and size[unit].value >= least and sh > best[0]:
                best = (sh, f'"{size[unit].text}"')
    add("size", *best)

    places = sorted(s.places)
    add("named_place", bool(places), ", ".join(places) if places else "no colony, ward, lake or hospital named")

    outlets = {d.domain for d in s.docs}
    english = sorted({d.publisher for d in s.docs if d.language == "en"})
    few = len(outlets) <= CONFIG["few_outlets"]
    add("gap", not english or few, "only Hindi outlets so far, among those LIVABLE collects" if not english
        else f"only {len(outlets)} outlets so far" if few else f"already in English: {', '.join(english)}")

    firsts: dict[str, datetime] = {}
    for d in s.docs:
        o = owner_of(d.domain, s.owners)[0]
        firsts[o] = min(firsts.get(o, d.when), d.when)
    late = sorted(firsts.items(), key=lambda kv: kv[1])[1:]
    new = [o for o, t in late if now - t <= timedelta(hours=CONFIG["rising_hours"])]
    add("rising", bool(new), f"new in the last {CONFIG['rising_hours']} h: {', '.join(new)}" if new else f"no new outlet in the last {CONFIG['rising_hours']} h")

    edge = s.exclusive or s.own_data or ("an official record" + (" is attached" if chk["official"] else ", checked by you") if chk["steps"][1]["ok"] else None)
    add("livable_edge", bool(edge), edge or "no LIVABLE data, official record or phone check")
    add("archive", bool(s.earlier), f"{s.earlier} earlier with the same problem and place in {CONFIG['archive_days']} days"
        if s.earlier else f"no earlier story with the same problem and place in LIVABLE's last {CONFIG['archive_days']} days")
    return min(100, sum(p["points"] for p in parts)), parts


_RISK = re.compile(r"\b(?:virus|outbreak|contaminated|epidemic|dengue|malaria|cholera|gas leak|collapse[ds]?|flood\w*|unsafe|alert)\b"
                   r"|वायरस|संक्रमण|दूषित|डेंगू|मलेरिया|हैजा|गैस लीक|गैस रिसाव|ढहा|बाढ़|अलर्ट|खतरा", re.I)


def risk(s: Story) -> str | None:
    """A risk to health or safety, or None."""
    size = biggest(s)
    for unit in ("dead", "injured"):
        if unit in size:
            return f'{unit}: "{size[unit].text}"'
    if s.event and s.event["risk"]:
        return s.event["name"]
    m = _RISK.search(s.headlines)
    return f'"{m[0]}"' if m else None


def choose_format(s: Story, status: str, points: int, facts_n: int) -> tuple[str | None, str]:
    """(format, why). ALMOST gets the format it would have once the primary source is checked."""
    f, need, size = CONFIG["formats"], CONFIG["reel_needs"], biggest(s)
    if status not in ("READY", "ALMOST"):
        return None, f"{status}: not for posting"
    given = f"score {points}"
    if points >= f["reel"]:
        people, money = size.get("people"), size.get("rupees")
        why = next(filter(None, (
            (r := risk(s)) and f"risk to health or safety ({r})",
            people and people.value >= need["people"] and f'many people affected ("{people.text}")',
            money and money.value >= need["rupees"] and f'public money of a crore or more ("{money.text}")',
            s.exclusive and f"our own exclusive data ({s.exclusive})")), None)
        if why:
            return "REEL", f"{given}, and {why}"
        given += ", but no health risk, large number of people, crore of public money or exclusive data, so not a reel"
    if points >= f["post"]:
        if facts_n >= f["carousel_facts"]:
            return "CAROUSEL", f"{given}, with {facts_n} separate facts, one for each slide"
        return "POST", f"{given}, with {facts_n} separate fact{'s' * (facts_n != 1)}: too few for a carousel"
    if points >= f["story"]:
        return "STORY", f"{given}: a short update"
    if s.event and s.event["practical"]:
        return "STORY", f"{given}, but a practical update ({s.event['name']})"
    return "DIGEST", f"{given}: below {f['story']}, digest only"
