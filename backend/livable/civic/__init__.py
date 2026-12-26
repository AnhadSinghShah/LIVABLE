"""What LIVABLE does with photo complaints after they arrive: the daily email, the nightly tidy-up, the public counts (docs/complaints.md).

Every log here is public (GitHub Actions), so programs print counts only: never a code, an area or an address.
"""
import datetime
import json
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[3] / "frontend"
CITIES = ("bhopal", "dehradun")
CITY = {"bhopal": ("Bhopal", "भोपाल"), "dehradun": ("Dehradun", "देहरादून")}
OPEN = ("registered", "sent", "escalated", "no_update")
# the same names the site uses (civic.js; test_civic_send.py keeps them equal)
NEED = {"water": ("No water", "पानी नहीं आ रहा"), "water_dirty": ("Dirty water in the tap", "नल में गंदा पानी"), "sewage": ("Sewer overflowing", "सीवर उफन रहा है"), "garbage": ("Garbage piled up", "कचरा जमा है"),
        "drainage": ("Water standing on the road", "सड़क पर पानी भरा है"), "roads": ("Broken road", "सड़क टूटी है"), "streetlight": ("Street light not working", "स्ट्रीट लाइट बंद है"),
        "power": ("Power supply problem", "बिजली की समस्या"), "animals": ("Stray animals", "आवारा जानवर"), "other": ("Public space problem", "सार्वजनिक जगह की समस्या"), "municipal": ("Municipal problem", "नगर निगम की समस्या")}


def channels() -> dict:
    return {c: json.loads((FRONTEND / c / "channels.json").read_text(encoding="utf-8")) for c in CITIES}


def today() -> datetime.date:
    return (datetime.datetime.now(datetime.UTC) + datetime.timedelta(hours=5, minutes=30)).date()


def needs_of(city: dict, dept: str) -> list[str]:
    return [n for n, v in city["needs"].items() if v["dept"] == dept]


def address(conn, name: str, city: dict, dept: str) -> str | None:
    """Where LIVABLE may write to this department: an "official" email whose page still shows it. Anything else is None, and nothing is sent."""
    email = city["departments"][dept]["email"]
    if email["status"] != "official":
        return None
    changed = conn.execute("SELECT 1 FROM civic.channel_checks WHERE city = %s AND source = %s AND state = 'changed'", (name, email["source"])).fetchone()
    return None if changed else email["to"]
