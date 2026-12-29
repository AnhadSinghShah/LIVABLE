"""What a case page may show in public, made every hour: copies of the photos the reporter agreed to show and the owner looked at, and the share picture.
Copies go in the public bucket "cases" under new random names. Whatever is no longer allowed there is deleted in the same run."""
from __future__ import annotations

import datetime
import uuid

from livable.civic import CITY, NEED
from livable.civic.cards import card
from livable.civic.outside import OutsideError, clean

SIDE = 1000  # px: enough for a phone, small on a slow network


def words(r: dict) -> tuple[str, str]:
    """(where it stands, the line below) in the words of the case page."""
    def d(x: datetime.date) -> str:
        return f"{x.day} {x:%b %Y}"
    if r["status"] == "fixed":
        n = (r["fixed_on"] - r["made_on"]).days
        return f"Verified fixed in {n} day{'' if n == 1 else 's'}", "Confirmed by residents. LIVABLE is not the government."
    state = "Work claimed done, not verified" if r["status"] == "closed" else f"Open since {d(r['made_on'])}"
    return state, "Same problem? Open the link and tap “I face this too”. LIVABLE is not the government."


def run(conn, photos, cases) -> dict:
    out = {"published": 0, "cards": 0, "taken_down": 0, "publish_failed": 0}
    cur = conn.execute("""SELECT id, city, need, pin, status, made_on, fixed_on, photo, photo_after, pub_before, pub_after, card, CASE WHEN area_ok THEN area END AS area,
                                 show_on IS NOT NULL AND photos_ok IS NOT NULL AND emptied_on IS NULL AS shown
                            FROM civic.complaints WHERE status NOT IN ('uploading', 'removed') ORDER BY id""")
    names = [x.name for x in cur.description]
    for r in [dict(zip(names, x)) for x in cur.fetchall()]:
        try:
            for column, source, want in (("pub_before", r["photo"], r["shown"]), ("pub_after", r["photo_after"], r["shown"] and r["status"] == "fixed" and r["photo_after"])):
                if want and not r[column]:
                    copy = uuid.uuid4()
                    cases.add(f"{copy}.jpg", clean(photos.read(f"{source}.jpg"), SIDE))
                    conn.execute(f"UPDATE civic.complaints SET {column} = %s WHERE id = %s AND show_on IS NOT NULL", (copy, r["id"]))  # noqa: S608 one of the two names above; consent may have been taken back meanwhile
                    out["published"] += 1
            state, foot = words(r)
            where = ", ".join(x for x in (r["area"] and r["area"].title() if r["area"] and r["area"].isascii() else None, r["pin"]) if x)
            key = f"{uuid.uuid5(uuid.NAMESPACE_URL, repr((r['id'], r['made_on'], where, state, foot)))}.png"
            if r["card"] != key:
                cases.add(key, card(f"Public case, {CITY[r['city']][0]}", f"{NEED[r['need']][0]}, {where}", state, foot, r["status"] == "fixed"), "image/png")
                conn.execute("UPDATE civic.complaints SET card = %s WHERE id = %s", (key, r["id"]))
                out["cards"] += 1
        except (OutsideError, ValueError) as exc:
            print(f"one case not published: {type(exc).__name__} {exc}")
            out["publish_failed"] += 1
        conn.commit()
    gone = [n for (n,) in conn.execute("""SELECT o.name FROM storage.objects o WHERE o.bucket_id = 'cases' AND NOT EXISTS (
        SELECT 1 FROM civic.complaints c WHERE c.status <> 'removed' AND o.name IN (c.pub_before || '.jpg', c.pub_after || '.jpg', c.card))""")]
    if gone:
        try:
            cases.delete(gone)
            out["taken_down"] = len(gone)
        except OutsideError as exc:
            print(f"old copies not deleted: {exc}")
            out["publish_failed"] += 1
    return out
