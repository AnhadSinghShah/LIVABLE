"""The daily crime story counts: grouped stories count once, days are India time, and nothing but a count comes out."""
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from test_search import _city, _doc

ROOT = Path(__file__).resolve().parents[2]


def test_counts_stories_by_india_day(conn):
    noon = datetime.now(timezone.utc).replace(hour=6, minute=0, second=0, microsecond=0) - timedelta(days=3)
    late = noon.replace(hour=20)  # already the next day in India
    docs = [_doc(conn, "https://x.test/1", "SYNTHETIC murder case", noon), _doc(conn, "https://x.test/2", "SYNTHETIC हत्या", late),
            _doc(conn, "https://x.test/3", "SYNTHETIC theft", late), _doc(conn, "https://x.test/4", "SYNTHETIC grape harvest", noon),
            _doc(conn, "https://x.test/5", "SYNTHETIC rape case", noon), _doc(conn, "https://x.test/6", "SYNTHETIC murder long ago", noon - timedelta(days=60))]
    for d in docs:
        conn.execute("INSERT INTO document_places VALUES (%s, %s, 'city', 'rule', 0.9, 'Bhopal')", (d, _city(conn, "Bhopal")))
    _doc(conn, "https://x.test/7", "SYNTHETIC murder elsewhere", noon)
    conn.execute("INSERT INTO labels (document_id, kind, value, applied_by) VALUES (%s, 'category', 'sensitive_sexual_violence', 'rule:test')", (docs[4],))
    story = conn.execute("INSERT INTO stories DEFAULT VALUES RETURNING id").fetchone()[0]
    for d in docs[:2]:
        conn.execute("INSERT INTO story_documents (document_id, story_id, method) VALUES (%s, %s, 'rule:test')", (d, story))
    day = noon.date()
    cur = conn.execute("SELECT * FROM crime_news_days('Bhopal')")
    assert [c.name for c in cur.description] == ["kind", "day", "stories"]  # never a headline, link or id
    assert cur.fetchall() == [("murder", day, 1), ("rape", day, 1), ("theft", day + timedelta(days=1), 1)]
    assert conn.execute("SELECT * FROM crime_news_days('Dehradun')").fetchall() == []


def test_words_told_to_readers_match():
    sql = (ROOT / "db/migrations/0039_crime_news_days.sql").read_text(encoding="utf-8")
    js = (ROOT / "frontend/city-numbers.js").read_text(encoding="utf-8")
    for kind in ("murder", "rape", "kidnap", "theft"):
        words = set(re.search(rf"\('{kind}',\s+websearch_to_tsquery\('simple', '([^']+)'", sql)[1].split(" or "))
        told = re.search(rf"id:'{kind}'.*?crimeNews:'([^']+)'", js, re.S)[1]
        assert set(re.split(r", | or ", told)) <= words, kind


@pytest.mark.parametrize("name", ["bhopal_press", "bhopal_money"])
def test_press_alert_reports_only_newer_stories(monkeypatch, name):
    sys.path.insert(0, str(ROOT / "backend/scripts"))
    import check_stat_releases as c
    seen = {}
    monkeypatch.setattr(c, "ask", lambda path, **kw: seen.update(kw) or [{"title": "SYNTHETIC Bhopal crime rate", "url": "https://x.test/a", "publisher": "P"}])
    found, problem = getattr(c, name)()
    assert "https://x.test/a" in found and problem is None and seen["date_from"] > c.LATEST_READ[name]
    monkeypatch.setattr(c, "ask", lambda path, **kw: [])
    assert getattr(c, name)() == (None, None)
