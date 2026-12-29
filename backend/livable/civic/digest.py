"""The 6:30 pm email: one per department per day, to its official address only, with the complaints the owner approved, their photos attached, and how many are still open.
Only the kinds of complaint listed under "sending" in the city's channels.json go out."""
from __future__ import annotations

import datetime
from html import escape

from psycopg.types.json import Jsonb

from livable.civic import CITY, NEED, OPEN, address, needs_of
from livable.civic.outside import OutsideError, stamped

PHOTO_MOST = 300_000  # bytes, each
EMAIL_MOST = 15_000_000  # bytes of photos in one email; a Gmail inbox takes 25 MB, and an attachment grows by a third on the way
OLD_ROWS = 25


def d(x: datetime.date) -> str:
    return f"{x.day} {x:%b %Y}"


def place(r) -> str:
    return ", ".join(x for x in (r["area"], r["pin"], r["ward"] and f"Ward {r['ward']}", r["zone"] and f"Zone {r['zone']}") if x)


def rows(conn, city: str, needs: list[str], where: str, args=()):
    cur = conn.execute(f"""SELECT id, code, need, what, area, pin, ward, zone, name, made_on, sent_on, civic.today() - made_on AS days, photo || '.jpg' AS photo, photo_place || '.jpg' AS photo_place,
                                  (SELECT count(*) FROM civic.metoo m WHERE m.complaint_id = c.id) AS metoo
                             FROM civic.complaints c WHERE city = %s AND need = ANY(%s) AND {where} ORDER BY made_on, id""", (city, needs, *args))  # noqa: S608 the condition is written below, never typed by anyone
    names = [x.name for x in cur.description]
    return [dict(zip(names, r)) for r in cur]


def names(r) -> list[str]:
    """The files of one complaint; the photo of the place is only there when one was sent."""
    return [f"{r['code']}-problem.jpg"] + ([f"{r['code']}-place.jpg"] if r["photo_place"] else [])


def letter(city: str, dept: dict, new: list, old: list, day: datetime.date) -> tuple[str, str, str]:
    """(subject, html, text). Hindi first in the body, then English; the same facts in both."""
    en, hi = CITY[city]
    n = len(new)
    subject = f"LIVABLE Fix It: {n} new civic complaint{'s' if n > 1 else ''}, {en}, {d(day)} | {n} नई शिकायत"
    intro_hi = f"महोदय/महोदया, {hi} के नागरिकों ने LIVABLE पर {dept['name_hi']} से जुड़ी {n} नई शिकायत दर्ज की है। कृपया इन्हें देखें। हर शिकायत की फ़ोटो साथ लगी है, और जहां भेजी गई, वहां जगह की भी। फ़ोटो पर शिकायत का कोड लिखा है।"
    intro_en = f"Dear Sir or Madam, residents of {en} have registered {n} new complaint{'s' if n > 1 else ''} with LIVABLE that concern{'' if n > 1 else 's'} {dept['name']}. Please look into {'them' if n > 1 else 'it'}. A photo of each is attached, and one of the place where it was sent, marked with its code."
    ask_hi = "अगर आप इसका शिकायत नंबर दें या बताएं कि काम हो गया, तो इसी ईमेल का जवाब दें और कोड लिखें। LIVABLE उसे शिकायत के पेज पर दिखाएगा।"
    ask_en = "To give a complaint number, or to say the work is done, reply to this email with the code. LIVABLE will show it on the complaint’s page."
    who_hi = "LIVABLE नागरिकों की एक स्वतंत्र परियोजना है, सरकारी वेबसाइट नहीं। यह पता आपकी आधिकारिक वेबसाइट से लिया गया है। अगर शिकायतें किसी दूसरे पते पर भेजनी हों, तो कृपया बताएं।"
    who_en = "LIVABLE is an independent citizens’ project, not a government website. Your address is from your own official website. If complaints should go to another address, please tell us."
    h, t = [], []
    for r in new:
        ne, nh = NEED[r["need"]]
        url = f"https://livable.today/track/{r['code']}"
        facts = [("कोड / Code", r["code"]), ("समस्या / Problem", f"{nh} / {ne}"), ("विवरण / Details", r["what"]), ("जगह / Place", place(r)), ("तारीख / Date", d(r["made_on"])),
                 ("कितने दिन से / Days open", str(r["days"])), ("और कितनों ने कहा / Others who said the same", str(r["metoo"]))] + ([("नाम / Name", r["name"])] if r["name"] else [])
        pics = [("फ़ोटो / Photos", ", ".join(names(r)))]
        h.append("<table cellpadding='6' style='border-collapse:collapse;border-top:2px solid #111;margin:0 0 18px;width:100%'>" + "".join(f"<tr><td style='color:#555;width:38%;vertical-align:top'>{k}</td><td>{escape(v)}</td></tr>" for k, v in [*facts, *pics])
                 + f"<tr><td colspan='2'><a href='{url}'>{url}</a></td></tr></table>")
        t.append("\n".join(f"{k}: {v}" for k, v in [*facts, *pics, ("पेज / Page", url)]))
    more = ""
    if old:
        lines = [f"{r['code']}, {NEED[r['need']][0]}, {place(r)}, {r['days']} days, {r['metoo']} others" for r in old[:OLD_ROWS]]
        head = f"पहले भेजी गई, अब भी बाकी / Sent earlier, still open: {len(old)}"
        more = f"<h3>{head}</h3><ul>{''.join(f'<li>{escape(x)}</li>' for x in lines)}</ul>"
        t.append(head + "\n" + "\n".join(lines))
    html = (f"<div lang='hi' style='font:15px/1.5 Arial,sans-serif;color:#111;max-width:680px'><p>{escape(intro_hi)}</p><p lang='en'>{escape(intro_en)}</p>{''.join(h)}{more}"
            f"<p>{ask_hi}</p><p lang='en'>{ask_en}</p><p style='color:#555;font-size:13px'>{who_hi}<br><span lang='en'>{who_en}</span></p></div>")
    return subject, html, "\n\n".join([intro_hi, intro_en, *t, ask_hi, ask_en, who_hi, who_en])


def attach(conn, photos, new: list) -> tuple[list, dict[str, bytes]]:
    """The complaints whose photos can be sent, and the files. One whose photo is missing or unreadable goes back to the owner."""
    good, files, most = [], {}, min(PHOTO_MOST, EMAIL_MOST // (2 * len(new)))
    for r in new:
        try:
            pair = [stamped(photos.read(r[k]), r["code"], most) for k in ("photo", "photo_place") if r[k]]
        except (OutsideError, ValueError) as exc:
            if isinstance(exc, OutsideError) and "HTTP 40" not in str(exc):
                raise
            conn.execute("UPDATE civic.complaints SET hold = 'photo missing or unreadable', approved_on = NULL WHERE id = %s", (r["id"],))
            conn.commit()
        else:
            good.append(r)
            files.update(zip(names(r), pair))
    return good, files


def run(conn, data: dict, photos, mail, day: datetime.date) -> dict:
    """Send today's emails. Safe to run again: a department gets one a day. Returns counts for the log and the owner's note."""
    out = {"sent": 0, "complaints": 0, "no_channel": 0, "failed": 0}
    for city, c in data.items():
        for dept, about in c["departments"].items():
            needs = [n for n in needs_of(c, dept) if n in c["sending"]]
            if not needs or conn.execute("SELECT 1 FROM civic.sends WHERE kind = 'digest' AND period = %s AND city = %s AND dept = %s AND sent_at IS NOT NULL", (day, city, dept)).fetchone():
                continue
            new = rows(conn, city, needs, "approved_on IS NOT NULL AND emptied_on IS NULL AND sent_on IS NULL AND hold IS NULL AND status IN ('registered', 'escalated', 'no_update')")
            to = address(conn, city, c, dept)
            if not new or not to:
                out["no_channel"] += len(new) if not to else 0
                continue
            try:
                # a second try today carries the same complaints as the first, which may have arrived; any approved since wait for tomorrow
                tried = conn.execute("SELECT codes FROM civic.sends WHERE kind = 'digest' AND period = %s AND city = %s AND dept = %s", (day, city, dept)).fetchone()
                new = [r for r in new if not tried or r["code"] in tried[0]]
                if not new:
                    continue
                new, files = attach(conn, photos, new)
                if not new:
                    continue
                old = rows(conn, city, needs, "sent_on IS NOT NULL AND status = ANY(%s)", (list(OPEN),))
                conn.execute("""INSERT INTO civic.sends (kind, period, city, dept, sent_to, codes) VALUES ('digest', %s, %s, %s, %s, %s)
                                ON CONFLICT (kind, period, city, dept) DO UPDATE SET codes = excluded.codes""", (day, city, dept, to, [r["code"] for r in new]))
                conn.commit()
                mail.send(to, *letter(city, about, new, old, day), once=f"digest-{day}-{city}-{dept}", files=files)
            except OutsideError as exc:
                conn.rollback()
                print(f"one department not sent: {exc}")
                out["failed"] += 1
                continue
            for r in new:
                conn.execute("UPDATE civic.complaints c SET sent_on = %s, last_on = %s, status = CASE WHEN c.official_to = 'cm' THEN 'escalated' ELSE 'sent' END WHERE id = %s", (day, day, r["id"]))
                conn.execute("SELECT civic.log(%s, 'sent', %s)", (r["id"], Jsonb({"dept": dept, "to": to, "by": "email"})))
            conn.execute("UPDATE civic.sends SET sent_at = now() WHERE kind = 'digest' AND period = %s AND city = %s AND dept = %s", (day, city, dept))
            conn.commit()
            out["sent"] += 1
            out["complaints"] += len(new)
    return out


def tell_browsers(conn, push) -> int:
    """Everyone who asked to be told, once per change. A browser that stopped taking messages is forgotten."""
    told = 0
    for cid, end in conn.execute("SELECT complaint_id, endpoint FROM civic.pushes WHERE due").fetchall():
        try:
            alive = push.send(end)
        except OutsideError as exc:
            print(f"one message not sent: {exc}")
            continue
        conn.execute("UPDATE civic.pushes SET due = false WHERE complaint_id = %s AND endpoint = %s" if alive else "DELETE FROM civic.pushes WHERE complaint_id = %s AND endpoint = %s", (cid, end))
        conn.commit()
        told += alive
    return told
