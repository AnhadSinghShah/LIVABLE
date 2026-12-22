"""The per-city Near Me pages and sitemap.xml are generated; they must match their sources."""
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("build_site_pages", ROOT / "backend" / "scripts" / "build_site_pages.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


def test_generated_pages_are_up_to_date():
    for name, text in build.build().items():
        path = ROOT / "frontend" / name
        assert path.exists() and path.read_text(encoding="utf-8") == text, \
            f"{name} is stale: run python backend/scripts/build_site_pages.py"


def test_city_pages_carry_their_city_and_entries():
    data = build.load_data()
    files = build.build()
    for city, c in data["cities"].items():
        page = files[f"nearme/{city}.html"]
        address = "" if city == "bhopal" else f"nearme/{city}"  # Bhopal's page repeats the home page
        assert f'<link rel="canonical" href="https://livable.pages.dev/{address}">' in page
        assert f'data-city="{city}"' in page and 'href="../styles.css' in page and 'src="../nearme.js' in page
        for s in c["services"]:
            assert build.esc(s["name"]) in page, s["id"]
        assert f"https://livable.pages.dev/{address}</loc>" in files["sitemap.xml"]


def test_home_is_around_for_bhopal_and_each_answer_has_its_own_card():
    data, files = build.load_data(), build.build()
    home = files["index.html"]
    assert "data-home" in home and "What’s wrong?" in home and f"<title>{build.THESIS}" in home
    assert "city.html#news" in home and "What’s wrong?" not in (ROOT / "frontend" / "city.html").read_text(encoding="utf-8")
    for g in data["cities"]["bhopal"]["guides"]:
        page = files[f"fix/{g['id']}.html"]
        assert f'data-need="{g["id"]}"' in page and 'src="../nearme.js' in page and f"https://livable.pages.dev/fix/{g['id']}</loc>" in files["sitemap.xml"]
        assert not g["phones"] or f'<title>{build.TITLES[g["id"]][0]}: call {g["phones"][0]["n"]}' in page
        assert f'<h1 id="nmTitle">{build.esc(g["title"])} in Bhopal</h1>' in page
        assert f'href="fix/{g["id"]}"' in home and f'href="../fix/{g["id"]}"' in files["nearme/bhopal.html"]


def test_the_written_list_survives_the_script():
    # search engines read the page after nearme.js has drawn over it
    js = (ROOT / "frontend" / "nearme.js").read_text(encoding="utf-8")
    assert "${fallback}</details>" in js and "const fallback=box.innerHTML" in js
