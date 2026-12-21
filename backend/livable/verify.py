"""Verification labels and story grouping (rule-based, no AI).

1. Group documents into stories: two headlines are the same story when they share
   enough distinctive words (a rare word such as a name counts for more than a common
   one), were published within 3 days of each other (1 day for the weather, which is
   reported anew every day), do not name different cities or states and do not give
   different numbers. Two Hindi headlines are compared in Hindi as well as
   in translation. A story that stands alone is tried again for a week, because a Hindi
   headline only gets its English translation after it is first grouped. The rule leans
   towards NOT grouping: a missed match only leaves a story "Unconfirmed", which is the
   cautious side; a wrong match would claim corroboration that does not exist.
2. Label every document from its story:
     officially_reported    a government body's own publication is in the story
     independently_reported 2+ outlets with different owners, headlines not copies
     unconfirmed            otherwise (one outlet, one owner, or only copies)
   verified, disputed, citizen_submitted and no_public_update_found are never set here.
   A person's label (applied_by 'user:...') always wins over these; see
   current_verification() in migration 0017.
3. When an automatic label changes, the change is written to record_history, which the
   public corrections page reads.

The label describes how a story is sourced, not whether it is true.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from urllib.parse import urlsplit

import psycopg

LABEL_RULE = "rule:verification-v1"
MATCH_RULE = "rule:headline-match-v2"
NEW_RULE = "rule:new-story"

WINDOW = timedelta(days=3)
RETRY = timedelta(days=7)  # a story standing alone is tried again for this long
MATCH_SCORE = 0.5      # share of the two headlines' distinctive words in common, rare words weighing more
MATCH_MIN_SHARED = 4   # and at least this many distinctive words in common
COPY_SCORE = 0.85      # near-identical headline (Jaccard): same wire copy or press release
COPY_MIN_WORDS = 5

STOP_EN = set("""
a an the and or but of in on at to for from by with without as is are was were be been being
it its this that these those has have had will would can could may might shall should do does did
not no new after before over under into out up down off about against amid among says said say
than then also more most less very just only all any some such own same so too yet per via
news latest today live update updates report reports reported city district state madhya pradesh
mp india indian bhopal dehradun delhi mumbai bengaluru bangalore uttarakhand karnataka maharashtra
lucknow uttar up
here what why how who when where which while during
""".split())
STOP_HI = set("""
का की के में से को पर और है हैं था थी थे ने भी तो ही एक यह वह इस उस लिए कर किया गया गई गए
होगा होगी होंगे रहा रही रहे साथ बाद पहले तक अब नहीं न हो हुआ हुई हुए जा जो कि या तथा व
भोपाल देहरादून दिल्ली मुंबई बेंगलुरु लखनऊ मप्र प्रदेश मध्य उत्तर शहर जिले जिला खबर
""".split())
WORD = re.compile(r"[a-z]+|[ऀ-ॿ]+")
NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?")
# Hosts that are government publications (a newspaper quoting officials is not one).
OFFICIAL_SUFFIXES = (".gov.in", ".nic.in", ".gov")
TWO_PART_TLDS = ("co.in", "org.in", "net.in", "ac.in", "gov.in", "nic.in", "co.uk")


# A state and its city count as one place. "MP" alone is left out: it also means a Member of Parliament.
REGIONS = {name: re.compile(p, re.I) for name, p in {
    "mp": r"madhya pradesh|bhopal|मध्य ?प्रदेश|मप्र|एमपी|भोपाल",
    "uttarakhand": r"uttarakhand|dehradun|उत्तराखंड|देहरादून",
    "delhi": r"\bdelhi|दिल्ली",
    "maharashtra": r"maharashtra|mumbai|महाराष्ट्र|मुंबई",
    "karnataka": r"karnataka|bengaluru|bangalore|कर्नाटक|बेंगलुरु",
    "up": r"uttar pradesh|lucknow|उत्तर प्रदेश|यूपी|लखनऊ",
}.items()}
WEATHER = re.compile(r"weather|temperature|cold wave|\bfog|\baqi\b|मौसम|ठंड|कोहरा|कोहरे|शीतलहर|तापमान", re.I)
WEATHER_WINDOW = timedelta(days=1)


def words(title: str) -> set[str]:
    out = set()
    for w in WORD.findall(title.lower()):
        if w in STOP_EN or w in STOP_HI:
            continue
        if w.isascii():
            if len(w) < 3:
                continue
            if len(w) > 4 and w.endswith("s") and not w.endswith("ss"):
                w = w[:-1]
        out.add(w)
    return out


NUMBER_WORDS = {w: str(i) for i, w in enumerate(
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen "
    "sixteen seventeen eighteen nineteen twenty".split())}
NUMBER_WORDS.update({"एक": "1", "दो": "2", "तीन": "3", "चार": "4", "पांच": "5", "पाँच": "5", "छह": "6",
                     "सात": "7", "आठ": "8", "नौ": "9", "दस": "10"})


def numbers(title: str) -> set[str]:
    found = {n.replace(",", "") for n in NUMBER.findall(title)}
    found |= {NUMBER_WORDS[w] for w in WORD.findall(title.lower()) if w in NUMBER_WORDS}
    return found


def similarity(a: set[str], b: set[str]) -> tuple[float, set[str]]:
    if not a or not b:
        return 0.0, set()
    shared = a & b
    return len(shared) / len(a | b), shared


def domain_of(url: str) -> str:
    host = (urlsplit(url).hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    return host


def registrable(host: str) -> str:
    parts = host.split(".")
    n = 3 if any(host.endswith("." + t) for t in TWO_PART_TLDS) else 2
    return ".".join(parts[-n:])


@dataclass
class Doc:
    id: int
    url: str
    title: str
    title_en: str | None
    language: str
    when: datetime
    publisher: str
    official_source: bool
    cities: set[str]
    story_id: int | None = None
    is_copy: bool = False
    matched: int | None = None
    domain: str = field(init=False)
    words: dict[str, set[str]] = field(init=False)  # by language: the original, and English if translated
    nums: set[str] = field(init=False)
    regions: set[str] = field(init=False)
    weather: bool = field(init=False)

    def __post_init__(self) -> None:
        self.domain = domain_of(self.url)
        self.words = {self.language: words(self.title)}
        if self.language != "en" and self.title_en:
            self.words["en"] = words(self.title_en)
        self.nums = numbers(self.title)
        self.regions = {name for name, p in REGIONS.items() if p.search(self.title)}
        self.weather = bool(WEATHER.search(self.title))


class Rarity:
    """How rare each word is among the headlines being compared, per language."""

    def __init__(self, docs: list[Doc]) -> None:
        self.df = Counter((lang, w) for d in docs for lang, ws in d.words.items() for w in ws)
        self.n = Counter(lang for d in docs for lang in d.words)

    def weight(self, lang: str, ws: set[str]) -> float:
        return sum(math.log(1 + self.n[lang] / max(1, self.df[lang, w])) for w in ws)


def same_story(a: Doc, b: Doc, rarity: Rarity | None = None) -> tuple[float, set[str], bool] | None:
    """Return (score, shared words, near-identical?) if a and b look like the same story, else None."""
    if abs(a.when - b.when) > (WEATHER_WINDOW if a.weather and b.weather else WINDOW):
        return None
    if a.regions and b.regions and not (a.regions & b.regions):
        return None
    if a.cities and b.cities and not (a.cities & b.cities):
        return None
    if a.nums and b.nums and not (a.nums & b.nums):
        return None
    best, copy = None, False
    for lang in a.words.keys() & b.words.keys():
        wa, wb = a.words[lang], b.words[lang]
        jaccard, shared = similarity(wa, wb)
        if len(shared) < MATCH_MIN_SHARED:
            continue
        rarity = rarity or Rarity([a, b])
        score = 2 * rarity.weight(lang, shared) / (rarity.weight(lang, wa) + rarity.weight(lang, wb))
        copy |= jaccard >= COPY_SCORE and min(len(wa), len(wb)) >= COPY_MIN_WORDS
        if score >= MATCH_SCORE and (best is None or score > best[0]):
            best = (score, shared)
    return (*best, copy) if best else None


def _load(conn: psycopg.Connection, where: str, params: tuple) -> list[Doc]:
    rows = conn.execute(
        f"""
        SELECT d.id, d.url, d.title,
               (SELECT t.title FROM document_translations t
                 WHERE t.document_id = d.id AND t.target_lang = 'en'
                 ORDER BY (t.method LIKE 'human:%%') DESC, t.translated_at DESC LIMIT 1),
               d.language,
               coalesce(d.published_at, d.source_seen_at, d.collected_at),
               coalesce(d.publisher, s.name), s.is_official,
               coalesce(array(SELECT DISTINCT place_city(dp.place_id) FROM document_places dp
                               WHERE dp.document_id = d.id), '{{}}'),
               sd.story_id, coalesce(sd.is_copy, false), sd.matched_document_id
          FROM documents d
          JOIN sources s ON s.id = d.source_id
          LEFT JOIN story_documents sd ON sd.document_id = d.id
         WHERE {where}
         ORDER BY 6, d.id
        """,
        params,
    ).fetchall()
    return [
        Doc(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], {c for c in r[8] if c is not None},
            r[9], r[10], r[11])
        for r in rows
    ]


def group_stories(conn: psycopg.Connection) -> set[int]:
    """Put every ungrouped document into a story, and try recent lone ones again.
    Returns the story ids touched.

    Matching runs in memory; the database is written in a few batched statements, so
    the first run over thousands of documents on a remote database stays fast.
    """
    new = _load(conn, "sd.document_id IS NULL", ())
    alone = _load(
        conn,
        """sd.method = %s AND coalesce(d.published_at, d.source_seen_at, d.collected_at) > now() - %s
           AND NOT EXISTS (SELECT 1 FROM story_documents x
                            WHERE x.story_id = sd.story_id AND x.document_id <> d.id)""",
        (NEW_RULE, RETRY),
    )
    todo = new + alone
    if not todo:
        return set()
    lo = min(d.when for d in todo) - WINDOW
    hi = max(d.when for d in todo) + WINDOW
    known = {d.id: d for d in alone}
    pool = [known.get(d.id, d) for d in _load(
        conn,
        "sd.document_id IS NOT NULL AND coalesce(d.published_at, d.source_seen_at, d.collected_at) BETWEEN %s AND %s",
        (lo, hi),
    )]
    rarity = Rarity(pool + new)
    # Only documents sharing enough words with this one are compared.
    index: dict[tuple[str, str], list[Doc]] = {}

    def add(doc: Doc) -> None:
        for lang, ws in doc.words.items():
            for w in ws:
                index.setdefault((lang, w), []).append(doc)

    for doc in pool:
        add(doc)
    members = Counter(d.story_id for d in pool)
    # New stories get temporary negative ids until they are inserted.
    links: list[tuple[Doc, float | None, str | None]] = []
    left: set[int] = set()  # stories a lone document moved out of
    next_tmp = -1
    for doc in todo:  # new ones first, each list oldest first
        if doc.story_id is not None and members[doc.story_id] > 1:
            continue  # another document has joined it meanwhile
        near: dict[int, Doc] = {}
        for lang, ws in doc.words.items():
            hits = Counter(o.id for w in ws for o in index.get((lang, w), ()))
            by_id = {o.id: o for w in ws for o in index.get((lang, w), ())}
            near.update({i: by_id[i] for i, n in hits.items() if n >= MATCH_MIN_SHARED and i != doc.id})
        best = None
        for other in near.values():
            m = same_story(doc, other, rarity)
            if m and (best is None or m[0] > best[0][0]):
                best = (m, other)
        if best:
            (score, shared, copy), other = best
            if doc.story_id is not None:
                left.add(doc.story_id)
                members[doc.story_id] -= 1
            doc.story_id, doc.matched = other.story_id, other.id
            doc.is_copy = copy and doc.domain != other.domain
            links.append((doc, round(score, 3), "shared words: " + ", ".join(sorted(shared))))
        elif doc.story_id is None:
            doc.story_id = next_tmp
            next_tmp -= 1
            links.append((doc, None, None))
        else:
            continue
        members[doc.story_id] += 1
        if doc.id not in known:
            add(doc)

    n_new = -next_tmp - 1
    real: dict[int, int] = {}
    if n_new:
        ids = [r[0] for r in conn.execute(
            "INSERT INTO stories (created_at) SELECT now() FROM generate_series(1, %s) RETURNING id", (n_new,))]
        real = {-(i + 1): sid for i, sid in enumerate(ids)}
    for doc, _, _ in links:
        if doc.story_id < 0:
            doc.story_id = real[doc.story_id]
    with conn.cursor() as cur:
        cur.executemany(
            """INSERT INTO story_documents (document_id, story_id, method, score, evidence,
                                            matched_document_id, is_copy)
               VALUES (%s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (document_id) DO UPDATE
                   SET story_id = EXCLUDED.story_id, method = EXCLUDED.method, score = EXCLUDED.score,
                       evidence = EXCLUDED.evidence, matched_document_id = EXCLUDED.matched_document_id,
                       is_copy = EXCLUDED.is_copy, added_at = now()""",
            [(d.id, d.story_id, MATCH_RULE if score is not None else NEW_RULE, score, ev,
              d.matched if score is not None else None, d.is_copy) for d, score, ev in links],
        )
    if left:
        conn.execute(
            """DELETE FROM stories s WHERE s.id = ANY(%s)
                  AND NOT EXISTS (SELECT 1 FROM story_documents sd WHERE sd.story_id = s.id)""",
            (sorted(left),),
        )
    conn.commit()
    return {d.story_id for d, _, _ in links}


def owners_map(conn: psycopg.Connection) -> dict[str, tuple[str, bool]]:
    return {r[0]: (r[1], r[2]) for r in conn.execute("SELECT domain, owner, is_official FROM outlet_owners")}


def owner_of(domain: str, owners: dict[str, tuple[str, bool]]) -> tuple[str, bool]:
    host = domain
    while host:
        if host in owners:
            return owners[host]
        if "." not in host:
            break
        host = host.split(".", 1)[1]
    return registrable(domain), domain.endswith(OFFICIAL_SUFFIXES)


def _names(docs: list[Doc]) -> str:
    seen: list[str] = []
    for d in docs:
        if d.publisher not in seen:
            seen.append(d.publisher)
    return ", ".join(seen[:-1]) + " and " + seen[-1] if len(seen) > 1 else seen[0]


def decide(docs: list[Doc], owners: dict[str, tuple[str, bool]]) -> tuple[str, str, int, int]:
    """Return (label, reason, outlets, independent owners) for one story's documents."""
    owner = {d.id: owner_of(d.domain, owners) for d in docs}
    official = [d for d in docs if d.official_source or owner[d.id][1]]
    # Owners joined by copies count once (union-find over owner names).
    parent: dict[str, str] = {o[0]: o[0] for o in owner.values()}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    by_id = {d.id: d for d in docs}
    for d in docs:
        if d.is_copy and d.matched in by_id:
            parent[find(owner[d.id][0])] = find(owner[d.matched][0])
    groups = {find(o[0]) for o in owner.values()}
    outlets = len({d.domain for d in docs})
    n = len(groups)
    if official:
        return ("officially_reported",
                f"Published by a government body: {_names(official)}. This says what the government says, not that it is true.",
                outlets, n)
    if n >= 2:
        return ("independently_reported",
                f"Reported separately by {n} outlets with different owners: {_names(docs)}.", outlets, n)
    if outlets == 1:
        return ("unconfirmed",
                f"Reported by one outlet so far: {_names(docs)}. No second independent report or official record found yet.",
                outlets, n)
    if len({o[0] for o in owner.values()}) == 1:
        return ("unconfirmed",
                f"Reported by {_names(docs)}, which have the same owner ({next(iter(owner.values()))[0]}), so they count as one source.",
                outlets, n)
    return ("unconfirmed",
            f"Reported by {_names(docs)}, but the headlines are near-identical (likely one wire report or press release), so they count as one source.",
            outlets, n)


def label_stories(conn: psycopg.Connection, story_ids: set[int] | None = None) -> int:
    """(Re)label the documents of the given stories, or of every story. Returns labels added."""
    owners = owners_map(conn)
    if story_ids is None:
        docs_all = _load(conn, "sd.story_id IS NOT NULL", ())
    elif not story_ids:
        return 0
    else:
        docs_all = _load(conn, "sd.story_id = ANY(%s)", (sorted(story_ids),))
    stories: dict[int, list[Doc]] = {}
    for d in docs_all:
        stories.setdefault(d.story_id, []).append(d)
    prev = {
        r[0]: (r[1], r[2], r[3])
        for r in conn.execute(
            """SELECT DISTINCT ON (document_id) document_id, id, value, reason FROM labels
                WHERE kind = 'verification' AND applied_by LIKE 'rule:%%'
                  AND document_id = ANY(%s)
                ORDER BY document_id, applied_at DESC, id DESC""",
            ([d.id for d in docs_all],),
        )
    }
    story_rows, inserts, reason_updates, history = [], [], [], []
    for sid, docs in stories.items():
        value, reason, outlets, n = decide(docs, owners)
        story_rows.append((outlets, n, sid))
        for d in docs:
            p = prev.get(d.id)
            if p and p[1] == value:
                if p[2] != reason:
                    reason_updates.append((reason, p[0]))
                continue
            inserts.append((d.id, value, LABEL_RULE, reason))
            if p:
                history.append((str(d.id), json.dumps({"value": p[1], "reason": p[2]}),
                                json.dumps({"value": value, "reason": reason}), LABEL_RULE,
                                "Automatic re-check after the story's sources changed."))
    with conn.cursor() as cur:
        if story_rows:
            cur.executemany("UPDATE stories SET outlets = %s, owners = %s WHERE id = %s", story_rows)
        if reason_updates:
            cur.executemany("UPDATE labels SET reason = %s WHERE id = %s", reason_updates)
        if inserts:
            cur.executemany(
                """INSERT INTO labels (document_id, kind, value, applied_by, reason)
                   VALUES (%s, 'verification', %s, %s, %s)""",
                inserts,
            )
        if history:
            cur.executemany(
                """INSERT INTO record_history (table_name, record_key, old_value, new_value, changed_by, reason)
                   VALUES ('labels.verification', %s, %s, %s, %s, %s)""",
                history,
            )
    conn.commit()
    return len(inserts)


def run(conn: psycopg.Connection, full: bool = False) -> tuple[int, int]:
    """Group new documents, then label. Returns (stories touched, labels added)."""
    touched = group_stories(conn)
    unlabelled = {
        r[0] for r in conn.execute(
            """SELECT DISTINCT sd.story_id FROM story_documents sd
                WHERE NOT EXISTS (SELECT 1 FROM labels l WHERE l.document_id = sd.document_id
                                    AND l.kind = 'verification')"""
        )
    }
    added = label_stories(conn, None if full else touched | unlabelled)
    return len(touched), added

