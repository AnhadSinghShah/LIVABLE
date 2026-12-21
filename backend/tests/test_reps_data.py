"""Rules for the hand-collected representatives in frontend/representatives-data.js. No database needed."""
import re
from pathlib import Path

TEXT = (Path(__file__).resolve().parents[2] / "frontend" / "representatives-data.js").read_text(encoding="utf-8")
OFFICIAL = ("https://sansad.in/", "https://mplads.mospi.gov.in/", "https://mpvidhansabha.nic.in/",
            "https://results.eci.gov.in/", "https://lmc.up.nic.in/", "https://lucknow.nic.in/",
            "https://www.bmconline.gov.in/")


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


def test_every_mp_has_fund_works_with_a_date():
    mps = re.findall(r"\{id:(\d+),name:", TEXT)
    works = re.findall(r"works:\{recommended:\[(\d+),([\d.]+)\],sanctioned:\[(\d+),([\d.]+)\],completed:\[(\d+),([\d.]+)\],paid:\d+,asOf:'\d{4}-\d\d-\d\d'\}", TEXT)
    assert len(works) == len(mps)
    for rn, ra, sn, sa, cn, ca in works:
        # the portal's funnel: sanctioned is a subset of recommended, completed of sanctioned
        assert int(rn) >= int(sn) >= int(cn) and float(ra) >= float(sa) >= float(ca)


def test_bhopal_lists_every_ward_and_city_seat():
    bhopal = TEXT[TEXT.index("\n bhopal:{"):TEXT.index("\n dehradun:{")]
    wards = re.findall(r"\['([^']+)','([^']+)'\]", bhopal[bhopal.index("list:["):bhopal.index("mps:[")])
    assert len(wards) == 85
    assert [int(n) for n in re.findall(r"\{no:(\d+),", bhopal)] == list(range(150, 156))
