"""Checks the hand-researched civic records in web/data/civic/<city>.json.

The website renders these files as they are, so this is the only gate between a
researcher's typo and a false public claim. Rules (docs/civic-data.md):
  * every step, figure and update names at least one source id, and every source has a URL,
    a publisher, the date it was published (or null with a note) and the date LIVABLE checked it;
  * labels come from LIVABLE's fixed list of seven;
  * a promise's status follows from its records (status_for), never from a hunch;
  * promise_counts are recomputed here, so the headline numbers can never drift from the list.

Usage: python -m livable.civic_data [--write] [files...]   (default: every file in web/data/civic)
       --write fills promise_counts and water.by_month from the records before checking.
"""

from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path

LABELS = {"verified", "officially_reported", "independently_reported", "citizen_submitted",
          "unconfirmed", "disputed", "no_public_update_found"}
STEPS = ("announced", "funded", "tendered", "spent", "checked")
STATUSES = {"delivered", "in_progress", "delayed", "gone_quiet"}
QUIET_AFTER_DAYS = 365
CIVIC_DIR = Path(__file__).resolve().parents[2] / "web" / "data" / "civic"


def _date(s: str) -> dt.date:
    # Dates may be a day (2025-05-18), a month (2025-05) or a year (2025) when the source is no finer.
    parts = [int(p) for p in s.split("-")]
    return dt.date(parts[0], parts[1] if len(parts) > 1 else 1, parts[2] if len(parts) > 2 else 1)


def status_for(p: dict, checked: dt.date) -> str:
    """delivered: a public record says the work is complete.
    gone_quiet: not complete and no public update for a year (LIVABLE shows "No public update found").
    delayed: not complete and the first public deadline has passed.
    in_progress: otherwise."""
    if p.get("completed"):
        return "delivered"
    if (checked - _date(p["latest"]["date"])).days > QUIET_AFTER_DAYS:
        return "gone_quiet"
    if p.get("deadline") and _date(p["deadline"]["date"]) < checked:
        return "delayed"
    return "in_progress"


def counts(data: dict) -> dict:
    ps = data["promises"]
    return {
        "tracked": len(ps),
        "delivered": sum(p["status"] == "delivered" for p in ps),
        "delivered_checked": sum(p["status"] == "delivered" and p["steps"].get("checked") is not None for p in ps),
        "in_progress": sum(p["status"] == "in_progress" for p in ps),
        "delayed": sum(p["status"] == "delayed" for p in ps),
        "gone_quiet": sum(p["status"] == "gone_quiet" for p in ps),
    }


def by_month(data: dict) -> dict:
    """Water events per month (YYYY-MM), counting each event once, in the month it started."""
    out: dict[str, int] = {}
    for e in (data.get("water") or {}).get("events", []):
        m = e["date"][:7]
        out[m] = out.get(m, 0) + 1
    return dict(sorted(out.items()))


def fill(data: dict) -> dict:
    """Write the derived fields, so nobody types a count by hand."""
    if data.get("promises") is not None:
        data["promise_counts"] = counts(data)
    if data.get("water") and "events" in data["water"]:
        data["water"]["by_month"] = by_month(data)
    return data


def problems(data: dict) -> list[str]:
    out: list[str] = []
    srcs = data.get("sources", {})
    checked = _date(data["checked"])

    for sid, s in srcs.items():
        for k in ("name", "url", "publisher", "checked"):
            if not s.get(k):
                out.append(f"source {sid}: missing {k}")
        if not str(s.get("url", "")).startswith("https://") and not str(s.get("url", "")).startswith("http://"):
            out.append(f"source {sid}: url must be a web address")
        if s.get("published") is None and not s.get("note"):
            out.append(f"source {sid}: no published date and no note saying why")
        if "official" not in s:
            out.append(f"source {sid}: say whether it is a government publication (official)")

    def ref(where: str, rec: dict | None, need_label: bool = True, future_ok: bool = False) -> None:
        if rec is None:
            return
        ids = rec.get("sources") or []
        if not ids:
            out.append(f"{where}: no source")
        for i in ids:
            if i not in srcs:
                out.append(f"{where}: unknown source {i!r}")
        if need_label and rec.get("label") not in LABELS:
            out.append(f"{where}: label {rec.get('label')!r} is not one of the seven")
        if "date" in rec and rec["date"] is not None:
            try:
                if _date(rec["date"]) > checked and not future_ok:
                    out.append(f"{where}: date {rec['date']} is after the checked date")
            except ValueError:
                out.append(f"{where}: bad date {rec['date']!r}")

    seen = set()
    for p in data.get("promises", []):
        w = f"promise {p.get('id')}"
        if p.get("id") in seen:
            out.append(f"{w}: duplicate id")
        seen.add(p.get("id"))
        for k in ("title", "summary", "latest", "steps", "status", "status_why"):
            if not p.get(k) and k != "steps":
                out.append(f"{w}: missing {k}")
        for st in p.get("steps", {}):
            if st not in STEPS:
                out.append(f"{w}: unknown step {st}")
        for st in STEPS:
            ref(f"{w} step {st}", p.get("steps", {}).get(st))
        ref(f"{w} latest", p.get("latest"))
        ref(f"{w} deadline", p.get("deadline"), need_label=False, future_ok=True)
        ref(f"{w} cost", p.get("cost"), need_label=False)
        ref(f"{w} completed", p.get("completed"))
        if p.get("status") not in STATUSES:
            out.append(f"{w}: status {p.get('status')!r} unknown")
        elif p.get("latest") and p["status"] != status_for(p, checked):
            out.append(f"{w}: status is {p['status']!r} but the records say {status_for(p, checked)!r}")

    if data.get("promises") is not None and data.get("promise_counts") != counts(data):
        out.append(f"promise_counts should be {counts(data)} (run with --write)")
    if data.get("water") and "events" in data["water"] and data["water"].get("by_month") != by_month(data):
        out.append("water.by_month is out of date (run with --write)")

    # Every figure in the other blocks: either a value with sources, or null with a 'missing' sentence.
    def figures(where: str, node) -> None:
        if isinstance(node, dict):
            if "value" in node:
                if node["value"] is None:
                    if not node.get("missing"):
                        out.append(f"{where}: null figure needs a 'missing' sentence")
                else:
                    ref(where, node)
                return
            for k, v in node.items():
                figures(f"{where}.{k}", v)
        elif isinstance(node, list):
            for i, v in enumerate(node):
                figures(f"{where}[{i}]", v)

    for block in ("money", "complaints", "water"):
        figures(block, data.get(block))
    for i, r in enumerate(data.get("recurring", [])):
        for j, e in enumerate(r.get("events", [])):
            ref(f"recurring[{i}].events[{j}]", e)
    return out


def main(argv: list[str] | None = None) -> int:
    args = list(argv if argv is not None else sys.argv[1:])
    write = "--write" in args
    files = [Path(a) for a in args if a != "--write"] or sorted(CIVIC_DIR.glob("*.json"))
    bad = 0
    for f in files:
        data = json.loads(f.read_text(encoding="utf-8"))
        if write:
            fill(data)
            f.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        for msg in problems(data):
            print(f"{f.name}: {msg}")
            bad += 1
        print(f"{f.name}: {counts(data) if data.get('promises') is not None else 'no promises'}")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
