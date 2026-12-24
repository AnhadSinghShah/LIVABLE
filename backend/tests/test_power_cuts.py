"""The day of a planned power cut is read from the headline, or not at all."""
import json
import subprocess
from pathlib import Path

JS = Path(__file__).resolve().parents[2] / "frontend" / "power-cuts.js"


def test_the_day_comes_from_the_headline():
    cases = [
        ("Bhopal Power Cut December 24: Power To Remain Disrupted In Old PHQ", "2026-12-23T14:28:59+00:00", "2026-12-24"),
        ("Bhopal Power Cut Plan June 5: Power To Remain Disrupted", "2027-06-04T14:00:00+00:00", "2027-06-05"),
        ("Bhopal Power Cut January 1: Power To Remain Disrupted", "2026-12-31T14:00:00+00:00", "2027-01-01"),
        ("Bhopal Power Cut: आज 7 घंटे तक गुल रहेगी बिजली", "2026-12-19T20:00:00+00:00", "2026-12-20"),  # already the 20th in India
        ("Bhopal Power Cut: 40 colonies angry", "2026-12-19T02:00:00+00:00", ""),
        ("Patients suffer as Bhopal power cut hits hospital on December 24", "2026-12-24T02:00:00+00:00", ""),
        (None, None, ""),
    ]
    code = JS.read_text(encoding="utf-8") + f";console.log(JSON.stringify({json.dumps([c[:2] for c in cases])}.map(c=>cutDay(...c))))"
    out = subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == [c[2] for c in cases]
