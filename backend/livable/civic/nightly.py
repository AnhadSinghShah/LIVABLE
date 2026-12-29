"""Every night: delete what LIVABLE promised to delete, and say "no update" where nothing has happened for 60 days."""
from __future__ import annotations

import datetime

KEEP_DAYS = 90
QUIET_DAYS = 60


def tidy(conn, photos) -> dict:
    """photos=None: no photo key yet, so only what the database holds alone is tidied."""
    out = {}
    quiet = conn.execute("""UPDATE civic.complaints SET status = 'no_update' WHERE status IN ('registered', 'sent', 'escalated') AND last_on <= civic.today() - %s::int RETURNING id""", (QUIET_DAYS,)).fetchall()
    for (cid,) in quiet:
        conn.execute("SELECT civic.log(%s, 'no_update')", (cid,))
    out["no_update"] = len(quiet)
    conn.execute("DELETE FROM civic.phones WHERE on_day <= civic.today() - 3")
    conn.execute("DELETE FROM civic.corrections WHERE done AND on_day <= civic.today() - %s::int", (KEEP_DAYS,))
    conn.execute("DELETE FROM civic.pushes p USING civic.complaints c WHERE c.id = p.complaint_id AND c.status IN ('fixed', 'removed') AND NOT p.due")
    # what a person typed goes with the photos; a complaint the owner removed is emptied the same night
    out["emptied"] = conn.execute("""UPDATE civic.complaints c SET emptied_on = civic.today(), what = '', name = NULL, official_no = NULL, area = CASE WHEN area_ok THEN area ELSE '' END
         WHERE emptied_on IS NULL AND (status = 'fixed' AND fixed_on <= civic.today() - %(keep)s::int OR status = 'closed' AND last_on <= civic.today() - %(keep)s::int
              OR status = 'no_update' AND last_on <= civic.today() - %(quiet)s::int - %(keep)s::int OR status = 'removed')""", {"keep": KEEP_DAYS, "quiet": QUIET_DAYS}).rowcount
    conn.execute("DELETE FROM civic.complaints WHERE status = 'uploading' AND started_at < now() - interval '1 day'")
    conn.commit()
    if photos:
        # every photo no complaint needs any more: closed ones, unfinished ones, and after-photos replaced by a newer one
        gone = [n for (n,) in conn.execute("""SELECT o.name FROM storage.objects o WHERE o.bucket_id = 'complaints' AND o.created_at < now() - interval '1 day' AND NOT EXISTS (
            SELECT 1 FROM civic.complaints c WHERE c.emptied_on IS NULL AND o.name IN (c.photo || '.jpg', c.photo_place || '.jpg', c.photo_after || '.jpg', c.photo_still || '.jpg'))""")]
        photos.delete(gone)
        out["photos_deleted"] = len(gone)
        conn.execute("DELETE FROM civic.photo_checks k WHERE NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'complaints' AND o.name = k.name)")
        conn.commit()
    return out


def remind(conn, data: dict) -> int:
    """"Is it fixed?" to phones that asked to be told: on the day to check, and once more 7 days later. The day is the one the tracking page shows (clock() in track.js)."""
    n = 0
    for cid, city, need, start, to, on, told, told_on, today in conn.execute("""SELECT id, city, need, coalesce(sent_on, made_on), official_to, official_on, reminded, reminded_on, civic.today()
            FROM civic.complaints WHERE status IN ('registered', 'sent', 'escalated', 'closed') AND reminded < 2 AND after_on IS NULL""").fetchall():
        limit = data[city]["needs"][need].get("limit")
        day = on + datetime.timedelta(limit["days"]) if limit and on and (limit["from"] == "helpline") == (to == "cm") else start + datetime.timedelta(data[city]["check_days"])
        if today < (day if not told else told_on + datetime.timedelta(7)):
            continue
        conn.execute("UPDATE civic.complaints SET reminded = reminded + 1, reminded_on = civic.today() WHERE id = %s", (cid,))
        n += conn.execute("UPDATE civic.pushes SET due = true WHERE complaint_id = %s", (cid,)).rowcount
    conn.commit()
    return n
