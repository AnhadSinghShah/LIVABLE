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
        assert f'<link rel="canonical" href="https://livable.pages.dev/nearme/{city}">' in page
        assert f'data-city="{city}"' in page and 'href="../styles.css"' in page and 'src="../nearme.js"' in page
        for s in c["services"]:
            assert build.esc(s["name"]) in page, s["id"]
        assert f"https://livable.pages.dev/nearme/{city}</loc>" in files["sitemap.xml"]
