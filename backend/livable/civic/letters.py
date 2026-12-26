"""The monthly email to each department with its own numbers, and the owner's weekly Telegram list of the complaints open the longest."""
from __future__ import annotations

import datetime
from html import escape

from livable.civic import CITY, NEED, address, needs_of
from livable.civic.digest import place
from livable.civic.outside import OutsideError
from livable.civic.receipts import ENOUGH, month_of

MONTH_HI = "जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर".split()


def monthly_letter(city: str, dept: dict, n: dict, month: datetime.date) -> tuple[str, str, str]:
    en, hi = CITY[city]
    m_en, m_hi = f"{month:%B %Y}", f"{MONTH_HI[month.month - 1]} {month.year}"
    url = f"https://livable.today/report/{city}/{month:%Y-%m}"
    facts = [("खुली, महीने के अंत में / Open at the end of the month", n["open"]), ("नई / New", n["new"]), ("ठीक, नागरिकों ने पुष्टि की / Fixed (resident-confirmed)", n["fixed"]), ("विभाग ने बंद बताई, पुष्टि नहीं / Closed by department (not confirmed)", n["closed"]), ("60 दिन से कोई खबर नहीं / No update", n["no_update"]),
             ("ठीक होने में औसत दिन (मध्यिका) / Median days to fix", "-" if n["median"] is None else f"{n['median']:g}"), ("सबसे पुरानी खुली, दिन / Longest open, days", n["longest"]),
             ("विभाग ने बंद बताई / Marked closed by department", n["marked"]), ("बाद में नागरिकों ने फिर खुली बताई / Residents later reported it still open", n["reopened"])]
    if n["late_of"]:
        facts.append(("आधिकारिक सीमा में ठीक नहीं हुई / Not fixed within the official time limit", f"{n['late']} / {n['late_of']}"))
    intro_hi = f"महोदय/महोदया, {hi} में {dept['name_hi']} से जुड़ी, LIVABLE पर दर्ज शिकायतों के {m_hi} के आंकड़े नीचे हैं। ये सिर्फ LIVABLE पर दर्ज शिकायतें हैं, विभाग की सभी शिकायतें नहीं।"
    intro_en = f"Dear Sir or Madam, these are the {m_en} figures for complaints registered with LIVABLE that concern {dept['name']} in {en}. They cover only complaints made on LIVABLE, not all complaints your department received."
    end_en = "The report and how each number is counted are at the link. Departments can send corrections by replying to this email; LIVABLE publishes them. LIVABLE is an independent citizens’ project, not a government website."
    end_hi = "रिपोर्ट और गिनती का तरीका लिंक पर है। विभाग इस ईमेल का जवाब देकर सुधार भेज सकते हैं; LIVABLE उन्हें प्रकाशित करता है। LIVABLE नागरिकों की एक स्वतंत्र परियोजना है, सरकारी वेबसाइट नहीं।"
    html = (f"<div lang='hi' style='font:15px/1.5 Arial,sans-serif;color:#111;max-width:680px'><p>{escape(intro_hi)}</p><p lang='en'>{escape(intro_en)}</p><table cellpadding='6' style='border-collapse:collapse;width:100%'>"
            + "".join(f"<tr style='border-top:1px solid #bbb'><td>{k}</td><td><b>{v}</b></td></tr>" for k, v in facts) + f"</table><p><a href='{url}'>{url}</a></p><p>{end_hi}</p><p lang='en'>{end_en}</p></div>")
    text = "\n\n".join([intro_hi, intro_en, "\n".join(f"{k}: {v}" for k, v in facts), url, end_hi, end_en])
    return f"LIVABLE Fix It: {m_en}, {en}, {dept['short']} | {m_hi} के आंकड़े", html, text


def monthly(conn, data: dict, mail, today: datetime.date) -> dict:
    """In the first 10 days of a month: last month's numbers, once, to each department LIVABLE sends to that had enough complaints for fair figures."""
    out = {"months_sent": 0, "months_failed": 0}
    if today.day > 10:
        return out
    month = month_of(today, 1)
    for city, dept, n in conn.execute("SELECT city, scope_id, counts FROM civic.receipts WHERE month = %s AND scope = 'dept' AND final ORDER BY 1, 2", (month,)).fetchall():
        to = address(conn, city, data[city], dept)
        done = conn.execute("SELECT 1 FROM civic.sends WHERE kind = 'month' AND period = %s AND city = %s AND dept = %s AND sent_at IS NOT NULL", (month, city, dept)).fetchone()
        if done or not to or n["new"] < ENOUGH or not set(needs_of(data[city], dept)) & set(data[city]["sending"]):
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
    # only departments with enough complaints in the last 30 days for the numbers to be fair
    many = [(c, n) for c in data for d in data[c]["departments"] if (ns := needs_of(data[c], d)) and conn.execute(
        "SELECT count(*) FROM public_complaints WHERE city = %s AND need = ANY(%s) AND made_on > %s", (c, ns, today - datetime.timedelta(30))).fetchone()[0] >= ENOUGH for n in ns]
    cur = conn.execute("""SELECT code, city, need, area, pin, ward, zone, days, metoo, sent_on, closed_on FROM public_complaints
        WHERE status IN ('registered', 'sent', 'escalated') AND city || ' ' || need = ANY(%s) ORDER BY days DESC, metoo DESC LIMIT 10""", ([f"{c} {n}" for c, n in many],))
    names = [x.name for x in cur.description]
    rows = [dict(zip(names, r)) for r in cur]
    if not rows:
        return 0
    lines = []
    for i, r in enumerate(rows, 1):
        dept = data[r["city"]]["departments"][data[r["city"]]["needs"][r["need"]]["dept"]]["short"]
        told = f"sent to {dept} {r['sent_on']:%d %b}" if r["sent_on"] else f"not sent to {dept}"
        lines.append(f"{i}. {NEED[r['need']][0]}, {place(r)}, {CITY[r['city']][0]}, waiting for {dept}: {r['days']} days, {r['metoo']} others reported it too, {told}{', marked closed by department and later reported still open' if r['closed_on'] else ''}\nhttps://livable.today/track/{r['code']}")
    send("Fix It: open the longest this week. Numbers are LIVABLE’s own count today; check the page again before you post.\n\n" + "\n\n".join(lines))
    conn.execute("INSERT INTO civic.sends (kind, period, city, dept, sent_to, codes, sent_at) VALUES ('week', %s, '', '', 'owner', %s, now())", (monday, [r["code"] for r in rows]))
    conn.commit()
    return len(rows)
