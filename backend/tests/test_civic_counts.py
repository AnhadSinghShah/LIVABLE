"""The public counts of complaints, against a small set of records with answers worked out by hand; and the letters made from them."""
import datetime

import httpx
import psycopg
import pytest
from complaint_db import Visitor, db, roles  # noqa: F401 fixtures
from test_civic_send import World, confirmed, one, send
from test_radar import add
from test_report_form import SITE, node

from livable.civic import channels, letters, receipts

D = lambda m, d: datetime.date(2026, m, d)  # noqa: E731
NOV, END = D(11, 1), D(11, 30)


def row(made, need="garbage", fixed=None, closed=None, denied=(), acts=(), to=None, on=None, ward=80, zone=18, pin="462042", city="bhopal"):
    return {"city": city, "need": need, "pin": pin, "ward": ward, "zone": zone, "made_on": made, "closed_on": closed, "fixed_on": fixed,
            "official_to": to, "official_on": on, "denied": list(denied), "acts": list(acts)}


def one_all(db, sql, args=()):  # noqa: F811
    return db.execute(sql, args).fetchall()


def limit(need):
    return channels()["bhopal"]["needs"][need]["limit"]["days"]


def test_known_numbers():
    n = limit("garbage")
    late = END - datetime.timedelta(n)  # the official limit ends on the last day of the month
    rows = [
        row(D(10, 20), fixed=D(11, 4)),                      # 15 days
        row(D(11, 1), fixed=D(11, 4)),                       # 3 days
        row(D(11, 2), fixed=D(11, 12), need="roads"),        # 10 days, another department or the same, ward 80
        row(D(11, 5), fixed=D(12, 2)),                       # still open when November ended
        row(D(9, 1), fixed=D(10, 1)),                        # fixed before: not in November at all
        row(D(8, 1), closed=D(11, 10), denied=[D(11, 11)], acts=[D(11, 11)]),  # marked closed, reported open after: 121 days open
        row(D(11, 6), closed=D(11, 20), denied=[D(11, 7)]),  # denied only before the closing: closed, not confirmed
        row(D(11, 2), closed=D(11, 9)),                      # marked closed, nobody has said otherwise
        row(D(9, 2)),                                        # nothing for 60 days: no update, not "not fixed"
        row(D(9, 3), acts=[D(11, 1)]),                       # a neighbour wrote on 1 November: open
        row(late, to="cm", on=late),                         # past its limit
        row(D(12, 1)),                                       # December
    ]
    got = receipts.receipts(rows, channels(), NOV, END)
    assert got["bhopal", "city", ""] == {"open": 4, "closed": 2, "no_update": 1, "new": 5 + (late >= NOV), "fixed": 3, "median": 10, "late_of": 1, "late": 1, "marked": 3, "reopened": 1, "longest": 121}
    assert {k[1] for k in got} == {"city", "dept", "zone", "ward", "pin"} and got["bhopal", "ward", "80"]["open"] == 4


def test_the_median_uses_only_fixes_the_resident_confirmed():
    rows = [row(D(11, 1), closed=D(11, 2)), row(D(11, 1), fixed=D(11, 21))]
    assert receipts.receipts(rows, channels(), NOV, END)["bhopal", "city", ""]["median"] == 20
    assert receipts.receipts(rows[:1], channels(), NOV, END)["bhopal", "city", ""]["median"] is None


def test_the_official_limit_counts_only_where_an_official_office_took_it():
    n = limit("garbage")
    on = END - datetime.timedelta(n)
    c = lambda **k: receipts.receipts([row(on, **k)], channels(), NOV, END)["bhopal", "city", ""]  # noqa: E731
    assert (c()["late_of"], c(to="dept", on=on)["late_of"], c(to="cm", on=on)["late_of"]) == (0, 0, 1)
    assert c(to="cm", on=on, fixed=END)["late"] == 0
    # its limit ends in November, so it is November's, however it was made
    assert receipts.receipts([row(on, to="cm", on=on)], channels(), D(12, 1), D(12, 31))["bhopal", "city", ""]["late_of"] == 0


def test_unknown_wards_are_not_guessed():
    got = receipts.receipts([row(D(11, 1), ward=None, zone=None)], channels(), NOV, END)
    assert {k[1] for k in got} == {"city", "dept", "pin"}


def age(db, code, **on):  # noqa: F811
    for k, v in on.items():
        db.execute(psycopg.sql.SQL("UPDATE civic.complaints SET {} = %s WHERE code = %s").format(psycopg.sql.Identifier(k)), (v, code))
    db.commit()


def file20(db, need="garbage"):  # noqa: F811
    """20 complaints of one kind, the fewest a ward or department needs before it has public figures."""
    codes = [Visitor(db, f"49.36.7.{i}").file(need=need, p_ward=80, p_zone=18)[0] for i in range(20)]
    db.execute("UPDATE civic.complaints SET made_on = %s, last_on = %s WHERE code = ANY(%s)", (D(11, 10), D(11, 10), codes))
    db.commit()
    return codes


def test_from_the_records_and_a_changed_month_is_shown(db):  # noqa: F811
    a, _ = Visitor(db).file(p_ward=80, p_zone=18)
    b, _ = Visitor(db, "49.36.1.2").file(p_ward=80, p_zone=18)
    Visitor(db, "49.36.1.3").new()  # never finished: not counted
    gone, _ = Visitor(db, "49.36.1.4").file()
    age(db, a, made_on=D(11, 10))
    age(db, b, made_on=D(11, 12), closed_on=D(11, 20))
    age(db, gone, made_on=D(11, 12), status="removed")
    db.execute("INSERT INTO civic.metoo (complaint_id, who, on_day) SELECT id, 'a'::bytea, %s FROM civic.complaints WHERE code = %s", (D(11, 21), b))
    db.execute("INSERT INTO civic.complaint_events (complaint_id, kind, on_day) SELECT id, 'reopened', %s FROM civic.complaints WHERE code = %s", (D(11, 21), b))
    today = D(12, 5)
    assert receipts.make(db, channels(), today)["changed"] == 0
    look = lambda: one_all(db, "SELECT counts, final FROM civic.receipts WHERE month = %s AND scope = 'ward' AND scope_id = '80'", (NOV,))  # noqa: E731
    assert look() == [({"open": 2, "new": 2, "fixed": 0, "median": None, "late_of": 0, "late": 0, "closed": 0, "no_update": 0, "marked": 1, "reopened": 1, "longest": 20}, True)]
    assert receipts.make(db, channels(), today)["changed"] == 0
    age(db, a, status="fixed", fixed_on=D(11, 25))  # its photo was approved after the month ended
    assert receipts.make(db, channels(), today)["changed"] == 5  # city, department, zone, ward, PIN
    assert look()[0][0]["fixed"] == 1 and look()[0][0]["median"] == 15
    assert one_all(db, "SELECT was, became FROM civic.receipt_changes WHERE scope = 'ward'") == [({"open": 2, "fixed": 0, "median": None, "longest": 20}, {"open": 1, "fixed": 1, "median": 15, "longest": 18})]
    age(db, a, status="removed")
    age(db, b, status="removed")
    receipts.make(db, channels(), today)
    assert look()[0][0]["open"] == 0 and look()[0][0]["new"] == 0


def test_the_public_can_read_counts_and_change_nothing(db):  # noqa: F811
    for sql in ("SELECT * FROM civic.receipts", "DELETE FROM public_receipts", "INSERT INTO public_receipt_changes (on_day) VALUES (civic.today())"):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            Visitor(db).sql(sql)


def test_monthly_email_once_to_official_addresses_only(db):  # noqa: F811
    file20(db)
    file20(db, "power")  # an official address, but not in the pilot
    receipts.make(db, channels(), D(12, 1))
    w = World()
    assert letters.monthly(db, confirmed(), w.mail, D(12, 1)) == {"months_sent": 1, "months_failed": 0}
    assert letters.monthly(db, confirmed(), w.mail, D(12, 2))["months_sent"] == 0
    m = w.mails[0]
    assert m["to"] == ["sanitation@example.gov.in"] and "नवंबर 2026" in m["subject"] and "https://livable.today/report/bhopal/2026-11" in m["text"]
    assert "Open at the end of the month: 20" in m["text"] and "official time limit" not in m["text"]  # no limit ended, so none is claimed


def test_a_failed_monthly_email_is_tried_again(db):  # noqa: F811
    file20(db)
    receipts.make(db, channels(), D(12, 1))
    assert letters.monthly(db, confirmed(), World(mail_status=500).mail, D(12, 1))["months_failed"] == 1
    assert letters.monthly(db, confirmed(), World().mail, D(12, 2))["months_sent"] == 1
    assert letters.monthly(db, confirmed(), World().mail, D(12, 25)) == {"months_sent": 0, "months_failed": 0}


def test_weekly_list_is_ten_longest_once_with_real_numbers(db):  # noqa: F811
    for i in range(20):
        code, _ = Visitor(db, f"49.36.2.{i}").file(p_name="Asha", what="Naam Sharma ka ghar")
        db.execute("UPDATE civic.complaints SET made_on = civic.today() - %s, hold = NULL WHERE code = %s", (i, code))
    said, monday = [], D(12, 21)
    assert letters.weekly(db, channels(), said.append, monday) == 10 and letters.weekly(db, channels(), said.append, D(12, 22)) == 0
    assert said[0].index("19 days") < said[0].index("12 days") and "Asha" not in said[0] and "Sharma" not in said[0]
    assert letters.weekly(db, channels(), said.append, D(12, 31)) == 0  # a Thursday


def test_a_weekly_list_that_did_not_arrive_is_not_marked_sent(db):  # noqa: F811
    file20(db)
    db.execute("UPDATE civic.complaints SET made_on = civic.today()")

    def fails(text):
        raise httpx.ConnectError("no")
    with pytest.raises(httpx.ConnectError):
        letters.weekly(db, channels(), fails, D(12, 21))
    assert one(db, "SELECT count(*) FROM civic.sends")[0] == 0


def test_news_cards_are_civic_dated_and_never_a_death(db):  # noqa: F811
    now = datetime.datetime.now(datetime.UTC)
    add(db, "a.in", "Garbage uncollected in Kolar for a week", at=now, topic="waste_cleanliness")
    add(db, "a.in", "Biker killed after hitting pothole", at=now, topic="roads_transport")
    add(db, "a.in", "Film festival opens", at=now, topic="education")
    assert Visitor(db).sql("SELECT * FROM civic_news('bhopal')") == []  # one outlet alone is not shown
    db.execute("INSERT INTO labels (document_id, kind, value, applied_by) SELECT id, 'verification', 'independently_reported', 'rule:t' FROM documents ON CONFLICT DO NOTHING")
    db.commit()
    got = Visitor(db).sql("SELECT title, publisher, published_on IS NOT NULL FROM civic_news('bhopal')")
    assert [r[0] for r in got] == ["Garbage uncollected in Kolar for a week"]
    assert Visitor(db).sql("SELECT * FROM civic_news('dehradun')") == [] and Visitor(db).sql("SELECT * FROM civic_news('delhi')") == []


CARD = "require('./civic.js');const X=LIVABLE_CIVIC;"


def test_a_card_has_words_only_and_every_language():
    c = '{city:"bhopal",code:"LIV-BPL-7K4M9Q",need:"garbage",area:"Kolar <b>",pin:"462042",ward:80,zone:18,days:5,metoo:12,status:"sent"}'
    en, hi = node(CARD + f"const a=X.card({c});X.flip();return [a,X.card({c})]")
    for part in ("Garbage piled up", "462042", "5 days", "12 others reported it too", "/track/LIV-BPL-7K4M9Q#abuse"):
        assert part in en
    assert "<img" not in en and "<b>&" not in en and "Kolar <b>" not in en
    assert hi != en
    assert 'class="slip"' in en and all("X.slip(" in (SITE / f).read_text(encoding="utf-8") for f in ("report.js", "track.js"))  # the same receipt everywhere


def test_the_section_and_pages_stay_closed_until_the_owner_opens_them():
    for f in ("working.js", "wards.js", "month.js"):
        assert "X.open" in (SITE / f).read_text(encoding="utf-8")
    assert "if(!X.open){sec.classList.add('hide')" in (SITE / "working.js").read_text(encoding="utf-8") and "working" not in (SITE / "city.html").read_text(encoding="utf-8")  # Fix It is its own section, not part of Know your city
    assert "/report/:city/:month /month 200" in (SITE / "_redirects").read_text(encoding="utf-8")
    assert 'id="complaints"' in (SITE / "methodology.html").read_text(encoding="utf-8")
