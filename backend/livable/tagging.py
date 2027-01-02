"""Rule-based place tagging (first pass, no AI).

Tags a document to a city when the city's name appears in its title, in any spelling
listed in places.aliases (English or Hindi), as a whole word (see citywords.py). The
matched word is stored as evidence.
This says the story *mentions* the city; it does not claim the event happened there,
so confidence is moderate. AI-assisted tagging with ward-level places comes later.
"""

from __future__ import annotations

import psycopg

from livable.citywords import LETTERS

RULE = "rule:title-mentions-city"
CONFIDENCE = 0.6


def tag_city_mentions(conn: psycopg.Connection, *, only=None) -> int:
    """Tag untagged documents whose title mentions a city. Returns links added."""
    cur = conn.execute(
        """
        INSERT INTO document_places (document_id, place_id, precision, method, confidence, evidence)
        SELECT DISTINCT ON (d.id, p.id) d.id, p.id, 'city', %s, %s, a.alias
          FROM documents d
          JOIN places p ON p.level = 'city'
          CROSS JOIN LATERAL unnest(p.aliases || p.name) AS a(alias)
         WHERE (%s OR d.id = ANY(%s)) AND d.title ~* ('(^|[^' || %s || '])' || a.alias || '($|[^' || %s || ']|वास)')
           AND NOT EXISTS (SELECT 1 FROM document_places x
                            WHERE x.document_id = d.id AND x.place_id = p.id)
        ON CONFLICT DO NOTHING
        """,
        (RULE, CONFIDENCE, only is None, only or [], LETTERS, LETTERS),
    )
    if only is None:
        conn.commit()
    return cur.rowcount


DESK_RULE = "rule:filed-under-publisher-city-desk"
DESK_CONFIDENCE = 0.4


def tag_city_desks(conn: psycopg.Connection) -> int:
    """Tag documents filed under a publisher's city desk (from the web address).

    Weaker than a headline mention: a capital-city desk also files state-wide news.
    Evidence is the desk path. Skips documents already linked to that city.
    """
    from urllib.parse import urlsplit

    from livable.sources.news_sitemap import CITY_DESKS

    added = 0
    for (host, prefix), city in CITY_DESKS.items():
        cur = conn.execute(
            """
            INSERT INTO document_places (document_id, place_id, precision, method, confidence, evidence)
            SELECT d.id, p.id, 'city', %s, %s, %s
              FROM documents d
              JOIN places p ON p.level = 'city' AND p.name = %s
             WHERE d.url LIKE %s
               AND NOT EXISTS (SELECT 1 FROM document_places x
                                WHERE x.document_id = d.id AND x.place_id = p.id)
            ON CONFLICT DO NOTHING
            """,
            (DESK_RULE, DESK_CONFIDENCE, f"{host}{prefix}", city,
             "https://" + host + prefix.replace("%", r"\%").replace("_", r"\_") + "%"),
        )
        added += cur.rowcount
    conn.commit()
    return added


SENSITIVE_RULE = "rule:sexual-violence-keywords"
SENSITIVE_VALUE = "sensitive_sexual_violence"
# Hindi words are matched anywhere in the headline. English words are matched as whole
# words in the headline or web address (so "grape" never matches "rape"). The list
# leans towards over-hiding: a hidden story can be reviewed and released, a survivor
# exposed by a public listing cannot be un-exposed.
SENSITIVE_HINDI = (
    "दुष्कर्म", "बलात्कार", "रेप", "गैंगरेप", "यौन", "छेड़छाड़", "छेड़खानी", "पॉक्सो",
    "पाक्सो", "दरिंदगी", "हैवानियत", "अस्मत", "अश्लील",
)
SENSITIVE_ENGLISH_REGEX = (
    r"\m(rape[ds]?|raping|rapist|gang-?rape[ds]?|pocso|molest(ed|ation|ing)?|"
    r"sexual(ly)?|sex-?abuse|eve-?teasing|outraging modesty|obscene)\M"
)


def label_sensitive(conn: psycopg.Connection, commit: bool = True) -> int:
    """Label sexual-violence stories so they never appear in public search.

    Ingestion calls this with commit=False inside the same transaction that inserts the
    documents, so a new story is never visible publicly before this rule has seen it.
    """
    cur = conn.execute(
        """
        INSERT INTO labels (document_id, kind, value, applied_by, reason)
        SELECT d.id, 'category', %s, %s,
               'headline or web address contains: ' || coalesce(
                   (SELECT w FROM unnest(%s::text[]) AS w WHERE d.title LIKE '%%' || w || '%%' LIMIT 1),
                   substring(lower(d.title || ' ' || replace(d.url, '-', ' ')) FROM %s))
          FROM documents d
         WHERE (d.title LIKE ANY (SELECT '%%' || w || '%%' FROM unnest(%s::text[]) AS w)
                OR lower(d.title || ' ' || replace(d.url, '-', ' ')) ~ %s)
           AND NOT EXISTS (SELECT 1 FROM labels l
                            WHERE l.document_id = d.id AND l.value = %s)
        """,
        (SENSITIVE_VALUE, SENSITIVE_RULE, list(SENSITIVE_HINDI), SENSITIVE_ENGLISH_REGEX,
         list(SENSITIVE_HINDI), SENSITIVE_ENGLISH_REGEX, SENSITIVE_VALUE),
    )
    if commit:
        conn.commit()
    return cur.rowcount
