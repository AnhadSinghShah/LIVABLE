"""Rule-based topic labels (first pass, no AI).

A story gets a topic when its headline contains one of the topic's words, in English or
Hindi. The matched word is stored as the reason, so every topic can be checked. These
are deliberately plain keyword lists: they will miss some stories and occasionally
mislabel one; AI-assisted labelling can replace them later, with the same label names.

Label names are stable: the website filters on them (search_documents(topic => ...)).
"""

from __future__ import annotations

import psycopg

RULE = "rule:topic-keywords"

# topic -> (English whole words / phrases, Hindi words matched anywhere in the headline)
TOPICS: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "air_pollution": (
        ("air quality", "aqi", "pollution", "smog", "pm2.5", "pm 2.5", "pm10", "stubble", "dust"),
        ("प्रदूषण", "एक्यूआई", "धुंध", "पराली", "धूल", "वायु गुणवत्ता"),
    ),
    "water_sanitation": (
        ("water supply", "drinking water", "sewage", "sewer", "drain", "drains", "drainage",
         "water crisis", "water shortage", "contaminated water", "pipeline"),
        ("पेयजल", "पानी", "जल आपूर्ति", "सीवेज", "सीवर", "नाला", "नाले", "जलभराव", "दूषित जल"),
    ),
    "lakes_rivers": (
        ("lake", "lakes", "river", "rivers", "upper lake", "bada talab", "rispana", "bindal",
         "betwa", "kaliyasot", "kerwa", "wetland"),
        ("तालाब", "झील", "नदी", "रिस्पना", "बिंदाल", "बड़ा तालाब", "छोटा तालाब", "कलियासोत", "केरवा"),
    ),
    "trees_forests_wildlife": (
        ("tree", "trees", "tree felling", "forest", "forests", "green cover", "wildlife",
         "leopard", "tiger", "elephant", "van vihar", "deforestation"),
        ("पेड़", "पेड़ों", "वृक्ष", "जंगल", "वन ", "वन विभाग", "तेंदुआ", "तेंदुए", "बाघ", "हाथी",
         "वन विहार", "हरियाली", "पेड़ कटाई"),
    ),
    "waste_cleanliness": (
        ("garbage", "waste", "landfill", "dumping", "swachh", "cleanliness", "sanitation"),
        ("कचरा", "कूड़ा", "कूड़े", "स्वच्छता", "सफाई", "लैंडफिल"),
    ),
    "roads_transport": (
        ("road", "roads", "pothole", "potholes", "traffic", "metro", "flyover", "bus", "buses",
         "accident", "highway", "parking"),
        ("सड़क", "सड़कों", "गड्ढे", "ट्रैफिक", "यातायात", "मेट्रो", "फ्लाईओवर", "बस ", "बसों",
         "हादसा", "दुर्घटना", "हाईवे", "पार्किंग"),
    ),
    "housing_land_construction": (
        ("encroachment", "illegal construction", "demolition", "bulldozer", "land acquisition",
         "land mafia", "government land", "housing",
         "colony", "colonies", "builder", "real estate", "master plan"),
        ("अतिक्रमण", "अवैध निर्माण", "बुलडोजर", "जमीन", "भूमि", "आवास", "कॉलोनी", "मास्टर प्लान", "प्लॉट"),
    ),
    "disaster_weather": (
        ("landslide", "flood", "floods", "cloudburst", "earthquake", "cold wave", "heatwave",
         "heat wave", "rain", "fog", "weather", "avalanche"),
        ("भूस्खलन", "बाढ़", "बादल फटा", "भूकंप", "शीतलहर", "लू ", "बारिश", "कोहरा", "कोहरे", "मौसम", "हिमस्खलन"),
    ),
    "health": (
        ("hospital", "hospitals", "doctor", "doctors", "health", "dengue", "malaria", "disease",
         "aiims", "medical"),
        ("अस्पताल", "डॉक्टर", "चिकित्सक", "स्वास्थ्य", "डेंगू", "मलेरिया", "बीमारी", "एम्स", "इलाज"),
    ),
    "power_electricity": (
        ("electricity", "power cut", "power supply", "tariff", "smart meter", "solar"),
        ("बिजली", "विद्युत", "स्मार्ट मीटर", "सोलर", "टैरिफ"),
    ),
    "civic_governance": (
        ("municipal", "nagar nigam", "municipal corporation", "council", "mayor", "ward", "collector",
         "smart city", "budget", "cabinet", "tender"),
        ("नगर निगम", "महापौर", "पार्षद", "वार्ड", "कलेक्टर", "स्मार्ट सिटी", "बजट",
         "कैबिनेट", "टेंडर", "निविदा"),
    ),
    "crime_safety": (
        ("police", "murder", "theft", "robbery", "arrested", "arrest", "fraud", "crime"),
        ("पुलिस", "हत्या", "चोरी", "लूट", "गिरफ्तार", "धोखाधड़ी", "अपराध", "ठगी"),
    ),
    "education": (
        ("school", "schools", "college", "university", "students", "exam", "teachers"),
        ("स्कूल", "विद्यालय", "कॉलेज", "विश्वविद्यालय", "छात्र", "परीक्षा", "शिक्षक"),
    ),
}


def _regex(english: tuple[str, ...], hindi: tuple[str, ...]) -> str:
    def esc(w: str) -> str:
        return "".join("\\" + c if c in ".^$*+?()[]{}|\\" else c for c in w)

    eng = "|".join(esc(w) for w in english)
    hin = "|".join(esc(w) for w in hindi)
    return rf"(\m({eng})\M|{hin})"


def label_topics(conn: psycopg.Connection, *, only=None) -> int:
    """Add topic labels to documents. Idempotent. Returns labels added."""
    params = []
    for topic, (english, hindi) in TOPICS.items():
        rx = _regex(english, hindi)
        params.append((topic, RULE, rx, only is None, only or [], rx, topic))
    with conn.cursor() as cur:
        cur.executemany(
            """
            INSERT INTO labels (document_id, kind, value, applied_by, reason)
            SELECT d.id, 'category', %s, %s, 'headline contains: ' || substring(lower(d.title) FROM %s)
              FROM documents d
             WHERE (%s OR d.id = ANY(%s)) AND lower(d.title) ~ %s
               AND NOT EXISTS (SELECT 1 FROM labels l WHERE l.document_id = d.id AND l.value = %s)
            """, params)
        added = cur.rowcount
    if only is None:
        conn.commit()
    return added
