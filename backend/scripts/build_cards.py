"""The pictures shown when the home page or a guide is shared: frontend/img/guide/*.png, words only. Run after changing guide_data.py: uv run --with pillow python scripts/build_cards.py"""
from pathlib import Path

from guide_data import GUIDES

from livable.civic.cards import card

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
OUT = FRONTEND / "img/guide"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "home.png").write_bytes(card("Bhopal", "Every Bhopal civic problem, tracked publicly until it is fixed.", "", "livable.today · Not a government website"))
    for slug, (_, name, _, head, *_) in GUIDES.items():
        (OUT / f"{slug}.png").write_bytes(card("Who to call", head[0], name[0], f"livable.today/guide/{slug}"))


if __name__ == "__main__":
    main()
