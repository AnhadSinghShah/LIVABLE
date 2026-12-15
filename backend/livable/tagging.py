"""Rule-based place tagging (first pass, no AI).

Tags a document to a city when the city's name appears in its title, in any spelling
listed in places.aliases (English or Hindi). The matched word is stored as evidence.
This says the story *mentions* the city; it does not claim the event happened there,
so confidence is moderate. AI-assisted tagging with ward-level places comes later.
"""

from __future__ import annotations

import psycopg

RULE = "rule:title-mentions-city"
CONFIDENCE = 0.6


def tag_city_mentions(conn: psycopg.Connection) -> int:
    """Tag untagged documents whose title mentions a city. Returns links added."""
    cur = conn.execute(
        """
        INSERT INTO document_places (document_id, place_id, precision, method, confidence, evidence)
        SELECT DISTINCT ON (d.id, p.id) d.id, p.id, 'city', %s, %s, a.alias
          FROM documents d
          JOIN places p ON p.level = 'city'
          CROSS JOIN LATERAL unnest(p.aliases || p.name) AS a(alias)
         WHERE d.title ILIKE '%%' || a.alias || '%%'
           AND NOT EXISTS (SELECT 1 FROM document_places x
                            WHERE x.document_id = d.id AND x.place_id = p.id)
        ON CONFLICT DO NOTHING
        """,
        (RULE, CONFIDENCE),
    )
    conn.commit()
    return cur.rowcount
