"""The 9 am email: one per department per day, to its official address only, with that department's new complaints and how many are still open."""
from __future__ import annotations

import datetime
from html import escape

from psycopg.types.json import Jsonb

from livable.civic import CITY, NEED, OPEN, address, needs_of
from livable.civic.outside import OutsideError, camera_notes

LINK_DAYS = 30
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


def letter(city: str, dept: dict, new: list, old: list, links: dict, day: datetime.date) -> tuple[str, str, str]:
    """(subject, html, text). Hindi first in the body, then English; the same facts in both."""
    en, hi = CITY[city]
    n = len(new)
    subject = f"LIVABLE: {n} new civic complaint{'s' if n > 1 else ''}, {en}, {d(day)} | {n} नई शिकायत"
    intro_hi = f"महोदय/महोदया, {hi} के नागरिकों ने LIVABLE पर {dept['name_hi']} से जुड़ी {n} नई शिकायत दर्ज की है। कृपया इन्हें देखें। हर शिकायत के साथ समस्या और जगह की फ़ोटो है। लिंक {LINK_DAYS} दिन चलेंगे।"
    intro_en = f"Dear Sir or Madam, residents of {en} have registered {n} new complaint{'s' if n > 1 else ''} with LIVABLE that concern{'' if n > 1 else 's'} {dept['name']}. Please look into {'them' if n > 1 else 'it'}. Each has a photo of the problem and one of the place. The links work for {LINK_DAYS} days."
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
        pics = [("समस्या की फ़ोटो / Photo of the problem", links[r["photo"]]), ("जगह की फ़ोटो / Photo of the place", links[r["photo_place"]])]
        h.append("<table cellpadding='6' style='border-collapse:collapse;border-top:2px solid #111;margin:0 0 18px;width:100%'>" + "".join(f"<tr><td style='color:#555;width:38%;vertical-align:top'>{k}</td><td>{escape(v)}</td></tr>" for k, v in facts)
                 + f"<tr><td colspan='2'>{' &nbsp; '.join(f'<a href={chr(34)}{escape(u)}{chr(34)}>{k}</a>' for k, u in pics)} &nbsp; <a href='{url}'>{url}</a></td></tr></table>")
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


def clean(conn, photos, new: list) -> list:
    """Only complaints whose photos are there and carry no camera notes. The rest wait for the owner; none is sent with a stranger's location in it."""
    good = []
    for r in new:
        try:
            why = "photo has camera notes" if any(camera_notes(photos.read(r[k])) for k in ("photo", "photo_place")) else None
        except OutsideError as exc:
            if "HTTP 40" not in str(exc):
                raise
            why = "photo missing"
        if why:
            conn.execute("UPDATE civic.complaints SET hold = %s WHERE id = %s", (why, r["id"]))
            conn.commit()
        else:
            good.append(r)
    return good


def run(conn, data: dict, photos, mail, day: datetime.date) -> dict:
    """Send today's emails. Safe to run again: a department gets one a day. Returns counts for the log and the owner's note."""
    out = {"sent": 0, "complaints": 0, "no_channel": 0, "failed": 0}
    for city, c in data.items():
        for dept, about in c["departments"].items():
            needs = needs_of(c, dept)
            if conn.execute("SELECT 1 FROM civic.sends WHERE kind = 'digest' AND period = %s AND city = %s AND dept = %s AND sent_at IS NOT NULL", (day, city, dept)).fetchone():
                continue
            new = rows(conn, city, needs, "sent_on IS NULL AND hold IS NULL AND status IN ('registered', 'escalated', 'no_update')")
            to = address(conn, city, c, dept)
            if not new or not to:
                out["no_channel"] += len(new) if not to else 0
                continue
            try:
                if not (new := clean(conn, photos, new)):
                    continue
                old = rows(conn, city, needs, "sent_on IS NOT NULL AND status = ANY(%s)", (list(OPEN),))
                links = photos.links([r[k] for r in new for k in ("photo", "photo_place")], LINK_DAYS)
                conn.execute("""INSERT INTO civic.sends (kind, period, city, dept, sent_to, codes) VALUES ('digest', %s, %s, %s, %s, %s)
                                ON CONFLICT (kind, period, city, dept) DO UPDATE SET codes = excluded.codes""", (day, city, dept, to, [r["code"] for r in new]))
                conn.commit()
                mail.send(to, *letter(city, about, new, old, links, day), once=f"digest-{day}-{city}-{dept}")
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
