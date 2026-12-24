"""The decisions: which sources are independent and agree, the city-impact score, the tone. Every refusal says why."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from livable.radar import CONFIG, facts, safety
from livable.verify import COPY_MIN_WORDS, COPY_SCORE, Doc, owner_of, similarity

OFFICIAL = "an official body"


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
    copies: set[tuple[int, int]] = field(default_factory=set)  # pairs of documents with the same text

    def official(self, d: Doc) -> bool:
        return d.official_source or owner_of(d.domain, self.owners)[1]

    def known(self, d: Doc) -> bool:
        """An outlet whose owner nobody has looked up cannot be called independent."""
        host = d.domain
        return self.official(d) or any(host == k or host.endswith("." + k) for k in self.owners)

    def owner(self, d: Doc) -> str:
        return OFFICIAL if self.official(d) else owner_of(d.domain, self.owners)[0]


def copied(a: Doc, b: Doc) -> bool:
    """Near-identical headlines, by the same limits as grouping."""
    return any(similarity(a.words[k], b.words[k])[0] >= COPY_SCORE and min(len(a.words[k]), len(b.words[k])) >= COPY_MIN_WORDS
               for k in a.words.keys() & b.words.keys())


def sources(s: Story, docs: list[Doc]) -> dict[int, str]:
    """Document id -> its independent source. One owner is one source, all official bodies together are one,
    and owners whose headlines or articles are copies of each other are one."""
    pairs = set(s.copies) | {(d.matched, d.id) for d in docs if d.is_copy}
    pairs |= {(a.id, b.id) for i, a in enumerate(docs) for b in docs[i + 1:] if copied(a, b)}
    out = {d.id: s.owner(d) for d in docs}
    for a, b in pairs:
        if a in out and b in out and out[a] != out[b]:
            old = out[b]
            out = {k: out[a] if v == old else v for k, v in out.items()}
    return out


def _clash(s: Story, a: Doc, b: Doc) -> list[str]:
    out = facts.differences([(a.publisher, a.title), (b.publisher, b.title)], s.city)
    ra, rb = s.readings.get(a.id, {}), s.readings.get(b.id, {})
    if a.publisher != b.publisher and ra.get("ok") and rb.get("ok"):
        for unit in ("dead", "injured"):  # compared inside the articles too
            va, vb = set(ra["toll"][unit]), set(rb["toll"][unit])
            if va and vb and not va & vb:
                out.append(f"{unit}, in the articles: {a.publisher} says {_nums(va)}, {b.publisher} says {_nums(vb)}")
    return out


def _nums(v) -> str:
    return "/".join(f"{x:g}" for x in sorted(v))


def latest(docs: list[Doc]) -> list[Doc]:
    """Each outlet's newest report, newest first: an outlet that corrects itself does not disagree with itself."""
    out: dict[str, Doc] = {}
    for d in sorted(docs, key=lambda d: d.when, reverse=True):
        out.setdefault(d.domain, d)
    return list(out.values())


def check(s: Story, now: datetime) -> dict:
    """READY needs 2 independent sources that agree with each other, under 48 hours old; VERIFIED needs 3. Sources
    that disagree with 3 or more go under NOT CONFIRMED. With only 2, any disagreement stops the story."""
    group = sources(s, s.docs)
    docs = latest([d for d in s.docs if s.known(d)])
    clash = {(a.id, b.id): c for a in docs for b in docs if a.id != b.id and (c := _clash(s, a, b))}
    best: list[Doc] = []
    for seed in docs:
        agreed = [seed]
        for d in docs:
            if d is not seed and not any((d.id, x.id) in clash for x in agreed):
                agreed.append(d)
        if len({group[d.id] for d in agreed}) > len({group[d.id] for d in best}):
            best = agreed
    n = len({group[d.id] for d in best})
    against = [d for d in docs if d not in best] + [d for d in s.rivals if s.known(d)]
    conflicts = list(dict.fromkeys(line for d in against for x in best for line in _clash(s, d, x)))
    age = now - min(d.when for d in s.docs)
    need, disagree = CONFIG["sources_to_send"], len({s.owner(d) for d in against})
    if disagree >= (n if n >= CONFIG["sources_needed"] else 1):
        status, why = "CONFLICT", "too many sources disagree"
    elif n < need:
        status, why = "HOLD", f"{n} independent source{'s' * (n != 1)}, needs {need}"
    elif age > timedelta(hours=CONFIG["max_age_hours"]):
        status, why = "HOLD", f"first reported over {CONFIG['max_age_hours']} hours ago"
    else:
        status, why = "READY", f"{n} independent sources agree"
    return {"status": status, "why": why, "independent": n, "verified": n >= CONFIG["sources_needed"] and status != "CONFLICT", "agreed": best, "group": group, "conflicts": conflicts}


def blocked(s: Story) -> list[tuple[str, str]]:
    return safety.blocks([{
        "publisher": d.publisher, "owner": owner_of(d.domain, s.owners)[0],
        "texts": [d.title, *([d.title_en] if d.title_en else []), re.sub(r"[-_/]", " ", d.url.split("//", 1)[-1].partition("/")[2])],
        "body": s.readings.get(d.id, {}).get("rules", {}),
        "sensitive": "sensitive" in s.flags.get(d.id, ()), "disputed": "disputed" in s.flags.get(d.id, ()),
    } for d in s.docs], any(s.official(d) for d in s.docs))


def numbers(docs: list[Doc], group: dict[int, str]) -> list[dict]:
    """Every number with a unit in the headlines, in the source's own words, with the outlets that give it."""
    out: list[dict] = []
    for d in docs:
        for q in facts.quantities(d.title):
            if q.unit in (None, "clock", "age"):
                continue
            n = next((x for x in out if x["unit"] == q.unit and facts.same_value(x["value"], q.value)), None)
            if not n:
                out.append(n := {"unit": q.unit, "value": q.value, "text": q.text, "outlets": [], "groups": set()})
            if d.publisher not in n["outlets"]:
                n["outlets"].append(d.publisher)
            n["groups"].add(group[d.id])
    return out


_CITY = {"Bhopal": re.compile(r"bhopal|भोपाल", re.I), "Dehradun": re.compile(r"dehradun|doon\b|देहरादून|दून", re.I)}


def names_city(s: Story, docs: list[Doc]) -> bool:
    return any(facts.places(d.title, s.city) or _CITY[s.city].search(d.title) for d in docs)


_RISK = re.compile(r"\b(?:virus|outbreak|contaminated|epidemic|dengue|malaria|cholera|gas leak|collapse[ds]?|flood\w*|water[ -]?logg\w+|unsafe|alert|fire|blaze|blast"
                   r"|explosion|accident|crash\w*|collision|mishap|landslide|earthquake|heat ?wave|cold ?wave)\b"
                   r"|वायरस|संक्रमण|दूषित|डेंगू|मलेरिया|हैजा|गैस लीक|गैस रिसाव|ढहा|बाढ़|जलभराव|अलर्ट|खतरा|आग लग|आगजनी|विस्फोट|धमाका|हादसा|हादसे|दुर्घटना|टक्कर|भूस्खलन|भूकंप|शीतलहर|हीट ?वेव", re.I)


def score(s: Story, chk: dict, now: datetime) -> tuple[int, list[dict]]:
    """City impact from 1 to 10, with the reason for every part. The parts add up to 100."""
    w, docs = CONFIG["weights"], chk["agreed"]
    parts: list[dict] = []

    def add(name: str, share: float, why: str) -> None:
        parts.append({"part": name, "points": round(w[name] * share), "of": w[name], "why": why})

    size: dict[str, dict] = {}
    for n in numbers(docs, chk["group"]):
        if n["unit"] not in size or n["value"] > size[n["unit"]]["value"]:
            size[n["unit"]] = n
    here = names_city(s, docs)
    topic = max(sorted(s.topics & CONFIG["daily_life_share"].keys()), key=CONFIG["daily_life_share"].get, default=None)
    share = CONFIG["daily_life_share"].get(topic, 0)
    why = f"topic: {topic}" if topic else "no daily-life topic"
    if "rupees" in size and size["rupees"]["value"] >= 1e7 and share < 0.6:
        share, why = 0.6, "a crore of rupees or more"
    if not here:
        share, why = share * CONFIG["state_news_share"], why + f", but no headline names {s.city}"
    add("daily_life", share, why)
    best = (0.0, "no large number")
    for unit, steps in CONFIG["size_steps"].items():
        for least, sh in steps:
            if unit in size and size[unit]["value"] >= least and sh > best[0]:
                best = (sh, size[unit]["text"])
    add("size", best[0] if here else best[0] * CONFIG["state_news_share"], best[1])
    risk = next((m[0] for d in docs if (m := _RISK.search(d.title))), None) or next((size[u]["text"] for u in ("dead", "injured") if u in size), None)
    add("safety", bool(risk) and here, risk or "no risk to safety or health")
    places = sorted(set().union(*(facts.places(d.title, s.city) for d in docs)))
    add("named_place", bool(places), ", ".join(places) or "no colony, ward, lake or hospital named")
    firsts: dict[str, datetime] = {}
    for d in s.docs:
        g = chk["group"][d.id]
        firsts[g] = min(firsts.get(g, d.when), d.when)
    new = [g for g, t in sorted(firsts.items(), key=lambda kv: kv[1])[1:] if now - t <= timedelta(hours=CONFIG["rising_hours"])]
    add("rising", bool(new), f"{len(new)} new in the last {CONFIG['rising_hours']} h")
    return max(1, min(10, int(sum(p["points"] for p in parts) / 10 + 0.5))), parts


_SERIOUS_TOPICS = {"crime_safety", "health", "disaster_weather", "air_pollution"}
_LIGHT_TOPICS = {"civic_governance", "roads_transport", "waste_cleanliness", "housing_land_construction", "trees_forests_wildlife", "lakes_rivers"}


def tone(s: Story) -> str:
    """Satire only when nothing at all points to harm, crime, health, disaster, religion or caste. When in doubt, not."""
    docs = s.docs + s.rivals
    texts = [t for d in docs for t in (d.title, d.title_en) if t]
    if s.topics & _SERIOUS_TOPICS or any(safety.grave(t) or _RISK.search(t) or any(q.unit in ("dead", "injured", "arrested") for q in facts.quantities(t)) for t in texts):
        return "serious"
    in_articles = any(r.get("rules") or any(r.get("toll", {}).values()) for r in s.readings.values())
    return "light satire OK" if s.topics and s.topics <= _LIGHT_TOPICS and not in_articles else "neutral"
