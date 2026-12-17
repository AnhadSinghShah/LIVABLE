"""Rules for the hand-collected representatives in frontend/representatives-data.js. No database needed."""
import re
from pathlib import Path

TEXT = (Path(__file__).resolve().parents[2] / "frontend" / "representatives-data.js").read_text(encoding="utf-8")
OFFICIAL = ("https://sansad.in/", "https://mplads.mospi.gov.in/", "https://mpvidhansabha.nic.in/")


def test_only_official_sources():
    for url in re.findall(r"https?://[^'\"\s)]+", TEXT):
        assert url.startswith(OFFICIAL), url


def test_no_personal_phone_numbers():
    assert not re.search(r"(?<!\d)[6-9]\d{9}(?!\d)", TEXT)


def test_every_mp_has_a_fund_figure_and_counts():
    mps = re.findall(r"\{id:(\d+),name:", TEXT)
    assert mps and len(mps) == len(set(mps))
    assert len(re.findall(r"fund:\{allocated:\d", TEXT)) == len(mps)
    assert len(re.findall(r"p:\{questions:\d+,debates:\d+", TEXT)) == len(mps)
