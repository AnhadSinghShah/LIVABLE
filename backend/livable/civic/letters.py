"""The monthly email to each department with its own numbers, and the owner's weekly Telegram list of the longest-ignored complaints."""
from __future__ import annotations

import datetime
from html import escape

from livable.civic import CITY, NEED, address
from livable.civic.digest import place
from livable.civic.outside import OutsideError
from livable.civic.receipts import month_of

MONTH_HI = "जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर".split()


def monthly_letter(city: str, dept: dict, n: dict, month: datetime.date) -> tuple[str, str, str]:
    en, hi = CITY[city]
    m_en, m_hi = f"{month:%B %Y}", f"{MONTH_HI[month.month - 1]} {month.year}"
    url = f"https://livable.today/report/{city}/{month:%Y-%m}"
    facts = [("खुली शिकायतें, महीने के अंत में / Open at the end of the month", n["open"]), ("नई / New", n["new"]), ("नागरिक ने ठीक बताई / Confirmed fixed by the resident", n["fixed"]),
             ("ठीक होने में औसत दिन (मध्यिका) / Median days to fix", "-" if n["median"] is None else f"{n['median']:g}"), ("सबसे पुरानी खुली, दिन / Longest open, days", n["longest"]),
             ("विभाग ने बंद बताई, नागरिक कहते हैं ठीक नहीं / Closed by the department, residents say not fixed", n["disputed"])]
    if n["late_of"]:
        facts.append(("आधिकारिक सीमा में ठीक नहीं हुई / Not fixed within the official time limit", f"{n['late']} / {n['late_of']}"))
    intro_hi = f"महोदय/महोदया, {hi} में {dept['name_hi']} से जुड़ी, LIVABLE पर दर्ज शिकायतों के {m_hi} के आंकड़े नीचे हैं। ये सिर्फ LIVABLE पर दर्ज शिकायतें हैं, विभाग की सभी शिकायतें नहीं।"
    intro_en = f"Dear Sir or Madam, these are the {m_en} figures for complaints registered with LIVABLE that concern {dept['name']} in {en}. They cover only complaints made on LIVABLE, not all complaints your department received."
    end_en = "The report and how each number is counted are at the link. If a number is wrong, please reply and LIVABLE will check it and correct it in public. LIVABLE is an independent citizens’ project, not a government website."
    end_hi = "रिपोर्ट और गिनती का तरीका लिंक पर है। कोई आंकड़ा गलत हो तो जवाब दें, LIVABLE जांचकर उसे सबके सामने सुधारेगा। LIVABLE नागरिकों की एक स्वतंत्र परियोजना है, सरकारी वेबसाइट नहीं।"
    html = (f"<div lang='hi' style='font:15px/1.5 Arial,sans-serif;color:#111;max-width:680px'><p>{escape(intro_hi)}</p><p lang='en'>{escape(intro_en)}</p><table cellpadding='6' style='border-collapse:collapse;width:100%'>"
            + "".join(f"<tr style='border-top:1px solid #bbb'><td>{k}</td><td><b>{v}</b></td></tr>" for k, v in facts) + f"</table><p><a href='{url}'>{url}</a></p><p>{end_hi}</p><p lang='en'>{end_en}</p></div>")
    text = "\n\n".join([intro_hi, intro_en, "\n".join(f"{k}: {v}" for k, v in facts), url, end_hi, end_en])
    return f"LIVABLE: {m_en}, {en}, {dept['short']} | {m_hi} के आंकड़े", html, text


def monthly(conn, data: dict, mail, today: datetime.date) -> dict:
    """In the first 10 days of a month: last month's numbers, once, to each official address that had any complaint."""
    out = {"months_sent": 0, "months_failed": 0}
    if today.day > 10:
        return out
    month = month_of(today, 1)
    for city, dept, n in conn.execute("SELECT city, scope_id, counts FROM civic.receipts WHERE month = %s AND scope = 'dept' AND final ORDER BY 1, 2", (month,)).fetchall():
        to = address(conn, city, data[city], dept)
        done = conn.execute("SELECT 1 FROM civic.sends WHERE kind = 'month' AND period = %s AND city = %s AND dept = %s AND sent_at IS NOT NULL", (month, city, dept)).fetchone()
        if done or not to or not (n["open"] or n["new"] or n["fixed"]):
            continue
        try:
            mail.send(to, *monthly_letter(city, data[city]["departments"][dept], n, month), once=f"month-{month}-{city}-{dept}")
        except OutsideError as exc:
            print(f"one monthly email not sent: {exc}")
            out["months_failed"] += 1
            continue
        conn.execute("INSERT INTO civic.sends (kind, period, city, dept, sent_to, sent_at) VALUES ('month', %s, %s, %s, %s, now()) ON CONFLICT (kind, period, city, dept) DO UPDATE SET sent_at = now()", (month, city, dept, to))
        conn.commit()
        out["months_sent"] += 1
    return out


def weekly(conn, data: dict, send, today: datetime.date) -> int:
    """Mondays, to the owner's private Telegram: the 10 longest-open complaints, every number from the records. Once a week."""
    monday = today - datetime.timedelta(today.weekday())
    if today.weekday() > 2 or conn.execute("SELECT 1 FROM civic.sends WHERE kind = 'week' AND period = %s", (monday,)).fetchone():
        return 0
    cur = conn.execute("SELECT code, city, need, area, pin, ward, zone, status, days, metoo, sent_on, closed_on, made_on FROM public_complaints WHERE status <> 'fixed' ORDER BY days DESC, metoo DESC LIMIT 10")
    names = [x.name for x in cur.description]
    rows = [dict(zip(names, r)) for r in cur]
    if not rows:
        return 0
    lines = []
    for i, r in enumerate(rows, 1):
        dept = data[r["city"]]["departments"][data[r["city"]]["needs"][r["need"]]["dept"]]["short"]
        told = f"sent to {dept} {r['sent_on']:%d %b}" if r["sent_on"] else f"not sent, no official address for {dept}" if data[r["city"]]["departments"][data[r["city"]]["needs"][r["need"]]["dept"]]["email"]["status"] != "official" else "not sent yet"
        lines.append(f"{i}. {NEED[r['need']][0]}, {place(r)}, {CITY[r['city']][0]}: {r['days']} days, {r['metoo']} say me too, {told}{', department says done' if r['closed_on'] else ''}\nhttps://livable.today/track/{r['code']}")
    send("Longest ignored this week. Numbers are LIVABLE’s own count today; check the page again before you post.\n\n" + "\n\n".join(lines))
    conn.execute("INSERT INTO civic.sends (kind, period, city, dept, sent_to, codes, sent_at) VALUES ('week', %s, '', '', 'owner', %s, now())", (monday, [r["code"] for r in rows]))
    conn.commit()
    return len(rows)
