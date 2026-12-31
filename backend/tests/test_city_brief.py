"""Offline regression cases for the city and reel bundles."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]


def test_city_brief():
    subprocess.run(["node", "-e", """
const assert=require('node:assert/strict');
global.window={};
require('./frontend/brief.js');
const b=window.LIVABLE_BRIEF, now=Date.parse('2026-12-31T01:00:00+05:30');
const at=h=>new Date(now-h*36e5).toISOString();
const row=(title,h,extra={})=>({title,sort_date:at(h),...extra});
const pick=rows=>b.select(rows,'bhopal',new Set(['health']),now).map(x=>x.d.title);
assert.deepEqual(pick([row('Delhi power cut',1),row('भोपाल में जलापूर्ति बंद',2),
 row('Bhopal bridge opens',1),row('Bhopal garden opens',1),
 row('Bhopal bridge opens!',1),row('Bhopal archive',25),
 row('Bhopal future',-1),row('Bhopal clinics',1,{topics:['health']})]),
 ['भोपाल में जलापूर्ति बंद','Bhopal clinics','Bhopal bridge opens','Bhopal garden opens']);
assert.deepEqual(pick([row('Bhopal ward 1',24),row('Bhopal ward 2',24)]),['Bhopal ward 1','Bhopal ward 2']);
assert.equal(b.group([{title:'Road',publisher:'A'},{title:'Road!',publisher:'B'}])[0].more[0],'B');
const sample={value:0,measured_at:at(3),station_name:'A'};
assert.ok(b.measured(sample,3,now));
for(const change of [{value:null},{value:-1},{is_measured:false},{measured_at:at(3.01)},
 {measured_at:at(-1)},{measured_at:'bad'}])assert.ok(!b.measured({...sample,...change},3,now));
assert.equal(b.hourly(Array(16).fill(sample),now).length,1);
assert.equal(b.hourly([sample,{...sample,station_name:'B'},{...sample,measured_at:at(25)}],now).length,2);
"""], cwd=ROOT, check=True)
