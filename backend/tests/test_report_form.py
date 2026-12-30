"""The complaint form's checks on the phone (photo.js, civic.js, report.js). The limits it cannot be trusted with are in test_complaints_db.py."""
import base64
import json
import queue
import re
import shutil
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "frontend"
CHROME = next((c for c in ("google-chrome", "chromium", "chromium-browser", "/opt/pw-browsers/chromium") if shutil.which(c)), None)
REPORT = (SITE / "report.js").read_text(encoding="utf-8")


def node(code):
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    head = f"globalThis.window=globalThis;const store={{}};globalThis.localStorage={{getItem:k=>store[k]||null,setItem(k,v){{store[k]=v}},removeItem(k){{delete store[k]}}}};globalThis.location={{search:''}};"
    p = subprocess.run(["node", "-e", head + f"const out=(()=>{{{code}}})();console.log(JSON.stringify(out))"], capture_output=True, text=True, encoding="utf-8", cwd=SITE)
    assert not p.returncode, p.stderr
    return json.loads(p.stdout)


# a street of boxes, then the same one out of focus, in the dark, half the size, and another street
PIC = """require('./photo.js');const P=LIVABLE_PHOTO,W=400,H=300;
const make=(seed,light=1)=>{const g=new Float32Array(W*H).fill(210*light);let r=seed;const n=m=>(r=(r*1103515245+12345)%2147483648)%m;for(let k=0;k<60;k++){const x=n(W),y=n(H),w=20+n(80),h=20+n(60),v=n(255)*light;for(let j=y;j<Math.min(H,y+h);j++)for(let i=x;i<Math.min(W,x+w);i++)g[j*W+i]=v}return {g,w:W,h:H}};
const blur=(p,k)=>{let g=p.g;for(let t=0;t<3;t++){const o=new Float32Array(g.length);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,n=0;for(let j=-k;j<=k;j++)for(let i=-k;i<=k;i++){const a=x+i,b=y+j;if(a>=0&&b>=0&&a<W&&b<H){s+=g[b*W+a];n++}}o[y*W+x]=s/n}g=o}return {...p,g}};
const half=p=>{const g=new Float32Array(W*H/4);for(let y=0;y<H/2;y++)for(let x=0;x<W/2;x++)g[y*W/2+x]=(p.g[2*y*W+2*x]+p.g[2*y*W+2*x+1]+p.g[(2*y+1)*W+2*x]+p.g[(2*y+1)*W+2*x+1])/4;return {g,w:W/2,h:H/2}};"""


def test_a_blurry_photo_is_refused_and_a_dark_sharp_one_is_not():
    assert node(PIC + "const a=make(7);return [a,make(7,.12),blur(a,3),blur(make(7,.12),3)].map(P.blurry)") == [False, False, True, True]


def test_the_same_photo_is_known_after_a_resize_and_another_is_not():
    same, other, look = node(PIC + "const a=make(7),l=P.look(a);return [P.same(l,P.look(half(a))),P.same(l,P.look(make(99))),l]")
    assert same and not other and re.fullmatch("[0-9a-f]{16}", look)


def jpeg(*parts):
    return b"\xff\xd8" + b"".join(bytes([255, m]) + (len(d) + 2).to_bytes(2, "big") + d for m, d in parts)


def test_every_note_beside_the_picture_is_cut():
    raw = jpeg((0xE0, b"JFIF"), (0xE1, b"Exif\0\0GPS 23.25"), (0xE2, b"ICC"), (0xED, b"IPTC"), (0xFE, b"by Anhad"), (0xDB, b"table")) + b"\xff\xda\x00\x02data\xff\xd9"
    got = node(f"require('./photo.js');const s=LIVABLE_PHOTO.strip(new Uint8Array(Buffer.from('{base64.b64encode(raw).decode()}','base64')));return [Buffer.concat(s).toString('base64'),LIVABLE_PHOTO.strip(new Uint8Array([1,2,3,4,5,6,7]))]")
    assert base64.b64decode(got[0]) == jpeg((0xE0, b"JFIF"), (0xDB, b"table")) + b"\xff\xda\x00\x02data\xff\xd9"
    assert got[1] is None


def test_a_real_browser_sends_no_camera_notes(tmp_path):
    """The whole of prepare(), in Chrome: a photo with a GPS note goes in, what comes out has none and is at most 1600 px."""
    if not CHROME:
        pytest.skip("no Chrome here")
    page = """<!DOCTYPE html><script src="photo.js"></script><script>const tell=x=>fetch('done',{method:'POST',body:JSON.stringify(x)});(async()=>{
    const c=document.createElement('canvas');c.width=2400;c.height=1800;const x=c.getContext('2d');for(let i=0;i<400;i++){x.fillStyle=`hsl(${i*47},60%,${i*13%90}%)`;x.fillRect(i*131%2400,i*97%1800,140,110)}
    const b=new Uint8Array(await(await new Promise(k=>c.toBlob(k,'image/jpeg'))).arrayBuffer()),n=new TextEncoder().encode('Exif\\0\\0GPS 23.2599 Pixel'),f=new File([b.subarray(0,2),new Uint8Array([255,225,0,n.length+2]),n,b.subarray(2)],'a.jpg',{type:'image/jpeg'});
    const has=async z=>new TextDecoder('latin1').decode(await z.arrayBuffer()).includes('GPS'),r=await LIVABLE_PHOTO.prepare(f),i=await createImageBitmap(r.blob);
    tell([await has(f),await has(r.blob),i.width,i.height,r.look.length])})().catch(e=>tell(e.stack))</script>"""
    said = queue.Queue()

    class Site(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript" if self.path == "/photo.js" else "text/html")
            self.end_headers()
            self.wfile.write((SITE / "photo.js").read_bytes() if self.path == "/photo.js" else page.encode())

        def do_POST(self):
            said.put(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            self.send_response(204)
            self.end_headers()

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Site) as web:
        threading.Thread(target=web.serve_forever, daemon=True).start()
        chrome = subprocess.Popen([CHROME, "--headless", "--no-sandbox", "--disable-gpu", f"--user-data-dir={tmp_path}/u", "--remote-debugging-port=0", f"http://127.0.0.1:{web.server_port}/"],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            assert said.get(timeout=60) == [True, False, 1600, 1200, 16]
        finally:
            chrome.kill()
            chrome.wait()
            web.shutdown()


READ = "for(const f of ['nearme-services','nearme-needs'])require('./'+f+'.js');const N=LIVABLE_NEEDS;" + re.search(r"^const read=.*$", REPORT, re.M)[0].replace("X.needs", "KINDS")


def test_an_emergency_never_reaches_the_form():
    said = ["aag lag gayi", "fire in the shop", "chori ho gayi", "accident ho gaya", "behosh pada hai", "marpeet ho rahi hai", "gas leak", "एम्बुलेंस चाहिए", "ladki se chedkhani"]
    got = node("const KINDS=['garbage'];" + READ + f"return {json.dumps(said)}.map(read)")
    assert all("urgent" in g for g in got), list(zip(said, got))
    # with an emergency on screen the button is off and the calls are the page
    assert "$('cvGo').disabled=!!r.urgent||busy" in REPORT and 'href="tel:112"' in REPORT and ".cv-urgent .cv-go" in (SITE / "civic.css").read_text()


def test_the_office_is_read_from_the_line_or_asked():
    kinds = re.search(r"^const REPORT=(.*);$", (SITE / "nearme.js").read_text(encoding="utf-8"), re.M)[1].replace("'", '"')
    got = node(f"const KINDS={kinds};" + READ + "return ['kachra nahi utha','पानी नहीं आया','sadak pe pothole','hospital chahiye','kuch kharab hai'].map(read)")
    assert [g.get("need") for g in got[:3]] == ["garbage", "water", "roads"] and got[3]["other"]["id"] == "hospital" and got[4] == {}
    for city in ("bhopal", "dehradun"):
        assert set(json.loads(kinds)) == set(json.loads((SITE / city / "channels.json").read_text(encoding="utf-8"))["needs"])
    assert set(node("require('./civic.js');return LIVABLE_CIVIC.needs")) == set(json.loads(kinds))


def test_contacts_typed_by_mistake_are_removed():
    assert node("require('./civic.js');return ['call 98930-12345 now','mail me@x.in','ward 48, 5 din','९८९३०१२३४५'].map(LIVABLE_CIVIC.tidy)") == ["call [removed] now", "mail [removed]", "ward 48, 5 din", "[removed]"]


def test_one_switch_opens_and_closes_the_form():
    assert "reportOpen:true" in (SITE / "config.js").read_text() and 'content="noindex"' not in (SITE / "report.html").read_text()  # opened by the owner on 27 Dec 2026
    assert "CFG.reportOpen&&" in (SITE / "nearme.js").read_text(encoding="utf-8")


def test_the_tiles_cover_every_kind():
    """A kind an Around answer can send must be on a tile, or its link would show the wrong picture. municipal is what Other falls to."""
    kinds = json.loads(re.search(r"^const REPORT=(.*);$", (SITE / "nearme.js").read_text(encoding="utf-8"), re.M)[1].replace("'", '"'))
    tiles = set(re.findall(r"^ \{id:'(\w+)'", REPORT, re.M)) | {k for m in re.findall(r"more:\[([^\]]*)\]", REPORT) for k in re.findall(r"\w+", m)}
    assert set(kinds) - {"municipal"} <= tiles


def test_every_field_has_a_label_and_a_message_in_both_languages():
    ids = set(re.findall(r'<input[^>]*\bid="(\w+)"', REPORT))
    assert ids >= {"cvWhat", "cvArea", "cvPin", "cvName", "cvAnon"} and all(f'for="{i}"' in REPORT for i in ids)
    for name in ("report.js", "civic.js"):
        code = (SITE / name).read_text(encoding="utf-8")
        for en, hi in re.findall(r"L\('((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\)", code):
            assert not hi or hi in ("hi", "en", "hi-IN", "English", "hi/") or re.search("[ऀ-ॿ]", hi), en


def test_the_photo_is_looked_at_and_a_silent_ai_never_blocks_it():
    """functions/photo-check.js with a stand-in AI: what it lets through, what it asks, and that no answer means no refusal."""
    if not shutil.which("node"):
        pytest.skip("node is not installed")
    code = """import('./photo-check.mjs').then(async m=>{let said='',asked;const env={AI:{run:async(_,q)=>{asked=q;if(said==='down')throw new Error('x');return {response:said}}}};
const go=async(q,o={},n=3)=>{const b=new Uint8Array(n);b[0]=255;b[1]=o.png?0:216;const r=await m.onRequestPost({env,request:new Request('https://livable.today/photo-check?'+q,{method:'POST',body:b,headers:{Origin:o.from||'https://livable.today','Content-Length':String(n)}})});return [r.status,(await r.json()).match]};
const out=[];for(said of ['YES',' yes.','UNSURE','No','perhaps','','down'])out.push((await go('need=garbage&shot=photo'))[1]);said='YES';
out.push(await go('need=garbage&shot=photo',{from:'https://a.b'}),await go('need=toString&shot=photo'),await go('need=garbage&shot=x'),await go('need=garbage&shot=photo',{png:1}),await go('need=garbage&shot=photo',{},200001));
for(const k of process.argv[1].split(','))out.push((await go('need='+k+'&shot=place'))[1]);console.log(JSON.stringify(out))})"""
    kinds = node("require('./civic.js');return LIVABLE_CIVIC.needs")
    source = (SITE.parent / "functions" / "photo-check.js").read_text(encoding="utf-8")
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "photo-check.mjs").write_text(source, encoding="utf-8")
        p = subprocess.run(["node", "-e", code, ",".join(kinds)], capture_output=True, text=True, encoding="utf-8", cwd=d)
    assert not p.returncode, p.stderr
    out = json.loads(p.stdout)
    assert out[:7] == ["yes", "yes", "unsure", "no", None, None, None]
    assert [s for s, _ in out[7:12]] == [400, 400, 400, 400, 413]
    assert out[12:] == ["yes"] * len(kinds)  # every kind the form can send is known here
    assert "belongs(s,need,k)" in REPORT and "console" not in source  # nothing about a photo is written to a log
