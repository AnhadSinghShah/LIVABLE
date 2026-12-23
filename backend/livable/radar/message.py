"""What the owner reads. Plain text."""

from __future__ import annotations

import json

NAMES = {"daily_life": "Daily life", "size": "Size", "named_place": "Named place", "gap": "Gap", "rising": "Rising", "livable_edge": "LIVABLE's edge", "archive": "Archive"}


def alert(r: dict, was: str | None = None) -> str:
    """r: the stored result of a story."""
    top = [x for x in ("PRIORITY" if r["priority"] else None, f"{r['status']} · {r['format']} · {r['score']}/100" if r["format"] else f"{r['status']} · {r['score']}/100") if x]
    if was == "ALMOST" and r["status"] == "READY":
        top.append("Primary source done. This story is now READY.")
    elif was == "WATCH":
        top.append("It was on WATCH. A third source, or an official one, has arrived.")
    lines = [*top, f"{r['city']}: {r['title']}", ""]
    if r["status"] == "ALMOST":
        lines += ["DO THIS FIRST: check the primary source, then tap Primary checked.", f"Call: {r['office']}", ""]
    lines += steps(r) + ["", f"WHY {r['score']}"]
    lines += [f"+{p['points']} {NAMES[p['part']]}: {p['why']}" for p in r["parts"]]
    lines += ["", f"FORMAT: {r['format'] or 'none'}. {r['format_why']}"]
    if r.get("kit"):
        lines += ["", kit(r["kit"])]
    return "\n".join(lines)


def steps(r: dict) -> list[str]:
    names = ("1 Independent sources", "2 Primary source", "3 Consistency")
    out = [f"{'✓' if s['ok'] else '✗'} {n}: {s['why']}" for n, s in zip(names, r["steps"])]
    return out + [f"   note: {n}" for n in r["notes"]] + [f"   CONFLICT {c}" for c in r["conflicts"]]


def kit(k: dict) -> str:
    out = ["KIT" + (f" (prepared for: {k['prepared']})" if k["prepared"] else ""), f"Hook: {k['hook']}", f"हुक: {k['hook_hi']}", "",
           "What happened (DRAFT, reword):", *(f"- {x}" for x in k["what_happened"] or ["see the Hindi below"]), *(f"- {x}" for x in k["what_happened_hi"]),
           f"Why it matters to you: {k['why']}", f"What you can do: {k['what_you_can_do']}"]
    if k["archive"]:
        out.append(f"Before this: {k['archive']}")
    out += ["", f"{k['format']} SLOTS", *_slots(k.get("slots", {}))]
    if k.get("voice_over_hi"):
        out += ["", f"HINDI VOICE-OVER (about {k['voice_seconds']} s{'' if 30 <= k['voice_seconds'] <= 45 else ', aim for 30 to 45'})", k["voice_over_hi"],
                "", "SHOTS", *(f"- {x}" for x in k["shots"])]
    if k.get("audio"):
        a = k["audio"]
        out += ["", f"AUDIO, {a['mood']}: {' or '.join(a['tracks']) if a['tracks'] else 'no cleared track in your library fits'}",
                f"To search Instagram audio in Buffer: {', '.join(a['search'])}"]
    out += ["", "VISUALS from your library: " + ("; ".join(k["visuals"]) if k["visuals"] else "none with rights for this place"),
            "", "CAPTION, ENGLISH", k["caption_en"], "", "CAPTION, HINDI", k["caption_hi"], "", "SOURCES", *(f"- {x['name']}: {x['url']}" for x in k["sources"]),
            "", "BEFORE YOU POST", *(f"☐ {x}" for x in k["checklist"])]
    if k["machine_translated"]:
        out.append("☐ English lines marked machine translation checked against the Hindi")
    return "\n".join(out)


def _slots(slots: dict) -> list[str]:
    out = []
    for name, v in slots.items():
        label = name.replace("_", " ")
        if isinstance(v, list) and v and isinstance(v[0], dict):
            for i, x in enumerate(v, 1):
                if "fact" in x:
                    out.append(f"slide {i}: {x['fact']} [{x['source']}{', machine translation' if x['translated'] else ''}]")
                else:
                    out.append(f"{x['at']}: {x['text']}" + (f" | big number: {x['number']}" if x.get("number") else ""))
        elif isinstance(v, dict):
            out.append(f"{label}: " + " | ".join(str(x) for x in v.values() if x))
        elif isinstance(v, list):
            out.append(f"{label}: {', '.join(v)}")
        elif v:
            out.append(f"{label}: {v}")
    return out


def stop(r: dict, tap: str | None) -> str:
    head = "STOP. You posted this, and it no longer passes." if tap in ("posted", "reel") else "STOP. Do not post this story."
    if r["status"] == "BLOCKED":
        return f"{head}\n{r['city']}: story {r['id']} now breaks a safety rule: {', '.join(sorted({b[0] for b in r['blocks']}))}."
    return "\n".join([head, f"{r['city']}: {r['title']}", "", *steps(r)])


def followup(r: dict, posted: dict, day: str, new: list[dict]) -> str:
    return "\n".join([f"FOLLOW-UP: you posted this on {day}; here is what changed", f"You posted: {posted['title']}", "", "NEW",
                      *(f"- {d['title']} ({d['publisher']})\n  {d['url']}" for d in new), "", f"Its own check: {r['status']} · {r['score']}/100", *steps(r)])


def brief(r: dict) -> str:
    return f"{r['status']} {r['score']} {r['format'] or ''} {r['title']}".replace("  ", " ") + f"\n   {r['steps'][0]['why']}\n   {r['url']}"


def digest(city: str, day: str, ready: list[dict], watch: list[dict], conflicts: list[dict], follow: list[str]) -> str:
    def part(name: str, items: list[str], none: str) -> list[str]:
        return ["", name, *(items or [none])]

    return "\n".join([f"{city.upper()} · {day}",
                      *part("READY AND ALMOST", [brief(r) for r in ready], "Nothing has passed the check."),
                      *part("WATCH, two sources", [brief(r) for r in watch], "Nothing with two sources."),
                      *part("CONFLICT, do not post", [f"{r['title']}\n   {r['conflicts'][0]}" for r in conflicts], "None."),
                      *part("FOLLOW-UPS TO WHAT YOU POSTED", follow, "None.")])


def learning(rep: dict) -> str:
    out = ["WEEKLY LEARNING. Suggestions only, nothing was changed.", f"Your taps in 30 days: {json.dumps(rep['taps']) if rep['taps'] else 'none yet'}", "", "WEIGHTS",
           *(rep["suggestions"] or [rep["why_none"]]), "", "MARKED WRONG"]
    for w in rep["wrong"]:
        out += [f"- {w['title']}", *(f"   {s}" for s in steps(w))]
    out += [] if rep["wrong"] else ["None."]
    out += ["", f"BLOCKED THIS WEEK: {len(rep['blocked'])}", *(f"- story {b['id']}: {b['rule']}. {b['reason']}" + (f"\n   {b['url']}" if b["url"] else "") for b in rep["blocked"][:30])]
    return "\n".join(out)
