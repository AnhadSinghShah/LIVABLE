"""Whole-word matching of city names in headlines, English and Hindi.

A plain substring test is wrong: the first live run (2026-12-15) matched "भोपालगढ़"
(Bhopalgarh, a town in Rajasthan) as Bhopal. A name only counts when it is not glued
to another letter on either side. The one allowed exception is the Hindi suffix
"वास" as in "भोपालवासी" (people of Bhopal).
"""

from __future__ import annotations

import re

LETTERS = r"a-zA-Z0-9ऀ-ॿ"
CITY_NAMES = (
    "Bhopal", "भोपाल", "Dehradun", "Dehra Dun", "देहरादून",
    "Delhi", "दिल्ली", "Mumbai", "Bombay", "मुंबई", "मुम्बई",
    "Bengaluru", "Bangalore", "बेंगलुरु", "बेंगलूरु", "बंगलूरू", "ಬೆಂಗಳೂರು",
    "Lucknow", "लखनऊ",
)


def pattern(name: str) -> str:
    """Regex usable in both Python and PostgreSQL (case-insensitive match)."""
    return rf"(^|[^{LETTERS}]){re.escape(name)}($|[^{LETTERS}]|वास)"


_ANY_CITY = re.compile("|".join(f"(?:{pattern(n)})" for n in CITY_NAMES), re.IGNORECASE)


def mentions_a_city(text: str) -> bool:
    return bool(_ANY_CITY.search(text))
