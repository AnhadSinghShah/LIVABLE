# /// script
# dependencies = ["shapely>=2"]
# ///
"""Work out which Bhopal wards each colony and PIN code falls in, and write frontend/nearme-areas.js.

Run rarely, by hand (shapely is only for this, so it is not one of the project's dependencies):
  uv run backend/scripts/bhopal_areas.py wards.geojson pincodes.geojsonl
wards.geojson: Bhopal/Bhopal_wards.geojson from github.com/datameet/Municipal_Spatial_Data
pincodes.geojsonl: Datagov_Pincode_Boundaries from github.com/ramSeraph/indian_admin_boundaries, release "postal"
Colony outlines are fetched from OpenStreetMap by the ids below.
"""
import json
import math
import sys
import urllib.request
from datetime import date
from pathlib import Path

import shapely
from shapely.geometry import shape
from shapely.ops import unary_union

OUT = Path(__file__).resolve().parents[2] / "frontend" / "nearme-areas.js"
TOUCH = 0.05  # a ward counts when it holds at least this share of the colony or PIN: the outlines do not line up exactly
# The 50 biggest named residential outlines found by searching OpenStreetMap by name on 2026-12-23, by area. Left out: names many places share
# ("Sector A", "Railway Colony", "BDA Colony"), a small "MP Nagar" in Kolar and "New TT Nagar" in Mendora, both far from the places people mean, and places wholly outside the wards (Ratibad).
# name | spellings people type | OpenStreetMap ways (several when one name has several outlines)
COLONIES = """
BHEL Township|bhel | भेल | भेल टाउनशिप|419815994
Karond|करोंद|493217748
Neelbad|nilbad | नीलबड़|492550670
Arera Colony|अरेरा कॉलोनी | अरेरा कालोनी|488508964
Patel Nagar|पटेल नगर|513228343
Gopal Nagar|गोपाल नगर|513228756
Bawadiya Kalan|bawadia kalan | bawariya kalan | bawaria kalan | बावड़िया कलां | बावड़ियाकलां|488439752
Gulmohar Colony|gulmohar | गुलमोहर | गुलमोहर कॉलोनी|488438902
Katara Hills|कटारा हिल्स|499101291
Nehru Nagar|नेहरू नगर|488527840
Char Imli|chaar imli | चार इमली|488513067
Shivaji Nagar|shivaji ngr | शिवाजी नगर|488535551
Anand Nagar|आनंद नगर|513227278
Amrawad Khurd|amravad khurd | अमरावद खुर्द|512976749
Chuna Bhatti|chunabhatti | चूना भट्टी | चूनाभट्टी|487973463 483070429
TT Nagar|t t nagar | t.t. nagar | north tt nagar | south tt nagar | टीटी नगर|488549157 488548577
Rohit Nagar|रोहित नगर|488434009 487960380
Murli Nagar|मुरली नगर|493227408
Shakti Nagar|शक्ति नगर|498577250
Minal Residency|minal | मीनाल रेसीडेंसी | मीनाल|499559705
Tulsi Nagar|तुलसी नगर|488534630
Saket Nagar|साकेत नगर|498578726 498579957
Bharat Nagar|भारत नगर|488446092
Parthsarthy Enclave|parthsarthi enclave | पार्थसारथी एनक्लेव|499099323
MP Nagar|m.p. nagar | m p nagar | maharana pratap nagar | एमपी नगर | एम.पी. नगर | महाराणा प्रताप नगर|488540428
Semra|सेमरा|493018769
Teela Jamalpura|tila jamalpura | टीला जमालपुरा|493211049
Aradhana Nagar|आराधना नगर|488519024
BHEL Sangam Colony|bhel sangam | भेल संगम कॉलोनी|499096468
Kotra Sultanabad|kotra | कोटरा सुल्तानाबाद | कोटरा|488520795
Trilanga|त्रिलंगा|488436751
Arvind Vihar|अरविंद विहार|499100301
Janki Nagar|जानकी नगर|488514866
Raghunath Nagar|रघुनाथ नगर|488432796
Aish Bagh|aishbagh | ऐशबाग|492994656
Ram Nagar Colony|राम नगर कॉलोनी|492971024
Sonagiri|sona giri | सोनागिरी | सोनागिरि|513225772
Navjivan Colony|नवजीवन कॉलोनी|493207302
Vardhaman Colony|vardhman colony | वर्धमान कॉलोनी|512975754
Manak Vihar|माणक विहार | मानक विहार|513228053
Danish Nagar|दानिश नगर|499105090
Neel Sagar Colony|नील सागर कॉलोनी|492551879
Gautam Nagar|गौतम नगर|488542113
Raj Deo Colony|rajdeo colony | राजदेव कॉलोनी|493210153
Shahpura Sector A and B|shahpura sector a | shahpura sector b | शाहपुरा सेक्टर ए और बी | शाहपुरा सेक्टर ए | शाहपुरा सेक्टर बी|112445860
NRI Colony|एनआरआई कॉलोनी|492951413
Nishat Colony|निशात कॉलोनी|492986541
Mandakini Colony|मंदाकिनी कॉलोनी|487461607
Kasturba Nagar|कस्तूरबा नगर|488542631
Bijli Colony|बिजली कॉलोनी|493012363
""".strip().splitlines()
HEAD = """/* Which wards a Bhopal colony or PIN code falls in. Written by backend/scripts/bhopal_areas.py; do not edit by hand.
   Colonies: the 50 biggest named residential outlines found on OpenStreetMap by name search, © OpenStreetMap contributors, Open Database Licence 1.0
   (https://www.openstreetmap.org/copyright); this file is offered under the same licence. Each row: name, spellings, wards, OpenStreetMap object,
   and 1 when part of it is outside the city's wards.
   PIN codes: All India Pincode Boundary, Department of Posts, data.gov.in, Government Open Data License - India. Each row: wards, and 1 when
   part of the PIN is outside the city's wards.
   Wards: Bhopal_wards.geojson by DataMeet (CC BY-SA 2.5 IN), older than the 2022 ward-to-zone list in nearme-data/bhopal.js.
   A ward is listed when it holds at least 5% of the colony or PIN (or, for a PIN, when the PIN covers 5% of the ward). More than one ward
   means "crosses wards: ask first". A colony that is not here is "not confirmed": never add one without an outline. */
'use strict';
window.LIVABLE_AREAS="""
K = math.cos(math.radians(23.23)) * 111.32


def km(geometry):
    return shapely.transform(shapely.make_valid(shape(geometry)), lambda c: c * [K, 110.75])


def osm(ids):
    url = "https://nominatim.openstreetmap.org/lookup?format=json&polygon_geojson=1&osm_ids=" + ",".join("W" + i for i in ids)
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "livable-areas"}), timeout=60) as r:
        return {str(x["osm_id"]): km(x["geojson"]) for x in json.load(r)}


def main(wards_file, pins_file):
    shapes = {}
    for f in json.loads(Path(wards_file).read_text(encoding="utf-8"))["features"]:
        shapes.setdefault(int(f["properties"]["Ward_Number"]), []).append(km(f["geometry"]))
    wards = {n: unary_union(s) for n, s in sorted(shapes.items())}
    assert list(wards) == list(range(1, 86))
    city = unary_union(list(wards.values()))
    rows = [[x.strip() for x in line.rsplit("|", 1)] for line in COLONIES]
    ids = [i for _, w in rows for i in w.split()]
    outlines = {}
    for k in range(0, len(ids), 40):
        outlines |= osm(ids[k:k + 40])
    assert set(outlines) == set(ids), set(ids) - set(outlines)
    colonies = []
    for names, ways in rows:
        name, words = names.split("|", 1)
        hit = {n for i in ways.split() for n, w in wards.items() if w.intersection(outlines[i]).area >= TOUCH * outlines[i].area}
        outside = any(outlines[i].intersection(city).area < 0.95 * outlines[i].area for i in ways.split())
        colonies.append([name.strip(), words.strip(), sorted(hit), "way/" + ways.split()[0]] + ([1] if outside else []))
    pins = {}
    for line in Path(pins_file).read_text(encoding="utf-8").splitlines():
        if '"462' not in line:
            continue
        f = json.loads(line)
        g = km(f["geometry"])
        inside = g.intersection(city).area
        if inside < 0.02 * g.area:
            continue
        hit = [n for n, w in wards.items() if (a := w.intersection(g).area) >= TOUCH * inside or a >= TOUCH * w.area]
        pins[f["properties"]["Pincode"]] = [hit] + ([1] if inside < 0.95 * g.area else [])
    # "Kolar" is a whole road of colonies, not only the ward named after it, so it is read as its post office area
    colonies.append(["Kolar Road", "kolar | kolar rd | कोलार रोड | कोलार", pins["462042"][0], "pin/462042"])
    today = date.today().isoformat()
    data = {"bhopal": {
        "wardmap": {"name": "an older copy of BMC’s ward map (DataMeet)", "url": "https://github.com/datameet/Municipal_Spatial_Data/tree/master/Bhopal"},
        "colonies": {"src": {"name": "OpenStreetMap", "url": "https://www.openstreetmap.org/copyright"}, "checked": today, "list": colonies},
        "pins": {"src": {"name": "Department of Posts, PIN code boundaries", "url": "https://www.data.gov.in/catalog/all-india-pincode-boundary-geo-json"},
                 "checked": today, "list": dict(sorted(pins.items()))}}}
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace('"list":[[', '"list":[\n[').replace("],[\"", "],\n[\"")
    OUT.write_text(HEAD + text + ";\n", encoding="utf-8")
    print(len(colonies), "colonies,", len(pins), "PIN codes")


if __name__ == "__main__":
    main(*sys.argv[1:])
