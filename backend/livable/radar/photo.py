"""A freely licensed file photo of a place, from Wikimedia Commons. Never presented as a photo of the event."""

from __future__ import annotations

import html
import re

import httpx

from livable.fetch import USER_AGENT

_LICENCE = re.compile(r"CC0|Public domain|CC BY(?:-SA)? \d(?:\.\d)?", re.I)  # all of it: "CC BY-NC 4.0" must not pass


def find(place: str, city: str, client: httpx.Client) -> str | None:
    """"credit, licence, link", or None. The file name must hold both the place and the city."""
    query = {"action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": 10,
             "gsrsearch": f'intitle:"{place}" intitle:"{city}"', "prop": "imageinfo", "iiprop": "extmetadata|url|mime",
             "iiextmetadatafilter": "LicenseShortName|Artist|Restrictions"}
    try:
        # One quick try: a story that is ready must not wait for a picture.
        r = client.get("https://commons.wikimedia.org/w/api.php", params=query, headers={"User-Agent": USER_AGENT}, timeout=10)
        pages = r.json()["query"]["pages"].values() if r.status_code == 200 else ()
        for p in sorted(pages, key=lambda p: p["index"]):
            info = p["imageinfo"][0]
            meta = {k: html.unescape(re.sub(r"<[^>]+>", "", str(v["value"]))).strip() for k, v in info["extmetadata"].items()}
            licence, artist = meta.get("LicenseShortName", ""), " ".join(meta.get("Artist", "").split())
            title = p["title"].lower()
            if place.lower() in title and city.lower() in title and info["mime"] in ("image/jpeg", "image/png", "image/webp") \
                    and _LICENCE.fullmatch(licence) and artist and not meta.get("Restrictions"):
                return f"file photo of {place}, not of the event. {artist[:80]}, {licence}, {info['descriptionurl']}"
    except Exception:  # no photo must never stop a story
        pass
    return None
