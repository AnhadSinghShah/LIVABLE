"""The rules shared by Today on /city, the card view and the saved copy: what is fresh, what is local, what is one event (frontend/brief.js)."""
import json
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "scripts"))
import snapshot  # noqa: E402

NOW = datetime.fromisoformat("2026-12-31T01:00:00+05:30")


def node(code, *args):
    head = "const assert=require('node:assert/strict');global.window={};for(const f of ['calm','brief','reel-cards'])require('./frontend/'+f+'.js');const b=window.LIVABLE_BRIEF,now=Date.parse('2026-12-31T01:00:00+05:30');"
    return subprocess.run(["node", "-e", head + code, *args], cwd=ROOT, check=True, capture_output=True, text=True, encoding="utf-8").stdout


def test_city_brief():
    node("""
const at=h=>new Date(now-h*36e5).toISOString();
const row=(title,h,extra={})=>({title,sort_date:at(h),...extra});
const pick=(rows,lang)=>b.select(rows,'bhopal',new Set(['health']),lang,now).map(x=>x.d.title);
// another city's story, one from yesterday and one dated in the future are left out; a repeated headline is one row; a followed topic comes first, as the page promises, then the cut
assert.deepEqual(pick([row('Delhi power cut',1),row('भोपाल में जलापूर्ति बंद',2,{topics:['water_sanitation']}),row('State budget passed',1,{topics:['civic_governance']}),
 row('Bhopal garden opens',2),row('Bhopal bridge opens',1),
 row('Bhopal bridge opens!',1),row('Bhopal archive',25),
 row('Bhopal future',-1),row('Bhopal clinics',1,{topics:['health']})]),
 ['Bhopal clinics','भोपाल में जलापूर्ति बंद','Bhopal bridge opens','Bhopal garden opens','State budget passed']);
assert.deepEqual(pick([row('Bhopal ward 1',24),row('Bhopal ward 2',24)]),['Bhopal ward 1','Bhopal ward 2']);
assert.deepEqual(pick([row('Bhopal road repaired',1),row('भोपाल की सड़क बनी',2,{language:'hi'})],'hi'),['भोपाल की सड़क बनी','Bhopal road repaired']);
const joined=(x,y)=>b.group([{title:x,publisher:'A'},{title:y,publisher:'B'}]).length===1;
assert.equal(b.group([{title:'Road',publisher:'A'},{title:'Road!',publisher:'B'}])[0].more[0],'B');
assert.ok(joined('Water supply stops across Kolar today','Kolar water supply stops today'));
assert.ok(!joined('Teachers strike at Shahjahani Park in Bhopal, two on hunger strike','Senior teacher passed away in Bhopal, strike goes on at Shahjahani Park'));
assert.ok(!joined('Bhopal power cut today in Kolar','Bhopal power cut today in Karond')&&!joined('Bhopal power cut today in Kolar','Bhopal power cut today in Kolar 6 hours'));
const sample={value:0,measured_at:at(3),station_name:'A'};
assert.ok(b.measured(sample,3,now));
for(const change of [{value:null},{value:-1},{is_measured:false},{measured_at:at(3.01)},
 {measured_at:at(-1)},{measured_at:'bad'}])assert.ok(!b.measured({...sample,...change},3,now));
assert.equal(b.hourly(Array(16).fill(sample),now).length,1);
assert.equal(b.hourly([sample,{...sample,station_name:'B'},{...sample,measured_at:at(25)}],now).length,2);
""")


def test_the_saved_copy_chooses_the_same_three_as_the_live_page():
    def d(title, hours, topic, lang="en", en=None):
        return {"url": f"https://x.in/{title}", "title": title, "language": lang, "title_en": en, "title_en_method": None, "publisher": "X", "verification": "unconfirmed",
                "topics": [topic], "sort_date": (NOW - timedelta(hours=hours)).isoformat()}
    rows = [d("Fog alert in Bhopal", 1, "disaster_weather"), d("Lucknow road closed", 1, "roads_transport"), d("State power tariff order", 1, "power_electricity"), d("Bhopal bus depot planned", 2, "roads_transport"),
            d("Bhopal road closed for repair", 9, "roads_transport"), d("Bhopal clears 21,255 flats", 20, "housing_land_construction"), d("भोपाल में नई पाइपलाइन", 3, "water_sanitation", "hi", "New pipeline in Bhopal"),
            d("Bhopal lake plan of ₹50 crore", 5, "lakes_rivers"), d("Bhopal lake old", 30, "lakes_rivers"), d("Bhopal lake tomorrow", -2, "lakes_rivers")]
    order = ["Bhopal road closed for repair", "Bhopal clears 21,255 flats", "Bhopal lake plan of ₹50 crore"]
    for some, want in ((rows, order), (rows[:3], ["Fog alert in Bhopal", "State power tariff order"]), (rows[1:3], ["State power tariff order"]), (rows[-2:], None)):
        live = json.loads(node("const r=JSON.parse(process.argv[1]).filter(window.LIVABLE_CALM);console.log(JSON.stringify(b.lead(b.select(r,'bhopal',new Set(),'en',now)).top.map(o=>o.d.title)))", json.dumps(some)))
        saved = snapshot.pick_stories(some, NOW)
        assert live == (want or []) and (saved and [x["title"] for x in saved["top"]]) == want
