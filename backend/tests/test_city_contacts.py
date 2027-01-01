"""City-specific public routes and the service worker's storage boundary."""
import re
import subprocess
from pathlib import Path

WEB = Path(__file__).resolve().parents[2] / "frontend"


def test_city_sheets_stand_alone_and_link_to_each_other():
    sitemap = (WEB / "sitemap.xml").read_text()
    for city, count in (("bhopal", 3), ("dehradun", 16)):
        for lang in ("", "hi/"):
            path = f"{lang}{city}/contacts"
            page = (WEB / f"{path}.html").read_text()
            assert f'https://livable.today/{path}</loc>' in sitemap
            assert f'rel="canonical" href="https://livable.today/{path}"' in page
            assert f'report?city={city}' in page
            assert f'href="{city}/contacts"' in (WEB / lang / 'everything.html').read_text()
            main = page.split("<main")[1].split("</main>")[0]
            assert main.count('class="source-link" href="https://') == count
            assert len(re.findall('href="tel:', main)) >= count + 1
            assert all(f'hreflang="{k}" href="https://livable.today/{prefix}{city}/contacts"' in page
                       for k, prefix in (("en", ""), ("hi", "hi/")))
            if city == "dehradun":
                assert 'href="tel:155304"' not in main and 'href="tel:1916"' in main
                assert "Rajpur Road" in main and "Pithuwala" in main


def test_worker_only_saves_public_resources():
    # Run the real listener with a stand-in network. No live site or user data.
    script = """
    const assert=require('node:assert/strict'), events={}, writes=[];
    const self={addEventListener:(name,cb)=>events[name]=cb},location=new URL('https://example.org/');
    const caches={open:async()=>({put:key=>writes.push(key)}),match:async()=>undefined};
    let policy='';
    const fetch=async()=>new Response('test',{headers:{'Cache-Control':policy}});
    """ + (WEB / "sw.js").read_text() + """
    ;(async()=>{
      async function visit(path,headers={}){
        const tasks=[];
        events.fetch({request:new Request(new URL(path,location),{headers}),respondWith:p=>tasks.push(p),waitUntil:p=>tasks.push(p)});
        for(const task of tasks)await task;
      }
      for(const path of ['/admin','/track?code=sample','/report','/rest/items','/find?q=sample','/?q=sample','/nearme/dehradun?need=water','https://elsewhere.example/'])await visit(path);
      await visit('/',{Authorization:'test'});
      for(policy of ['private','no-store'])await visit('/');
      assert.deepEqual(writes,[]);
      policy='public';
      for(const path of ['/','/hi/','/dehradun/contacts','/hi/bhopal/contacts','/nearme/dehradun'])await visit(path);
      assert.deepEqual(writes,['/','/hi/','/dehradun/contacts','/hi/bhopal/contacts','/nearme/dehradun']);
    })().catch(e=>{console.error(e);process.exitCode=1});
    """
    subprocess.run(["node", "-e", script], check=True)


def test_numbers_keep_their_visible_name_for_voice_control():
    for folder in ("bhopal", "dehradun", "hi/bhopal", "hi/dehradun"):
        page = (WEB / folder / "contacts.html").read_text()
        phones = re.findall(r'<a href="tel:[^"]+" aria-description="([0-9 ]+)">([^<]+)</a>', page)
        assert len(phones) >= 3
        for spoken, visible in phones:
            assert spoken == " ".join(re.findall("[0-9]", visible))
