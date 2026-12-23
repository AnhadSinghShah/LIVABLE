"""Stories the radar never shows. Each rule returns a reason, which is kept in the private database only.

Rules read words, not meaning, so they block too much rather than too little.
"""

from __future__ import annotations

import re

from livable.tagging import SENSITIVE_ENGLISH_REGEX, SENSITIVE_HINDI

SURVIVOR, CHILD, ONE_OUTLET, COMMUNAL, MEDICAL, DISPUTED, PRIVATE = (
    "sexual violence", "child victim or accused child", "accusation, arrest or death from one outlet",
    "communal or caste claim", "treatment claim without an official source", "labelled disputed", "private individual")
IN_ARTICLES = (SURVIVOR, CHILD)  # looked for in the article too, not only in the headline

_SEXUAL = re.compile(SENSITIVE_ENGLISH_REGEX.replace(r"\m", r"\b").replace(r"\M", r"\b") + "|" + "|".join(SENSITIVE_HINDI), re.I)
_CHILD_ALWAYS = re.compile(r"\bjuveniles?\b|\bminor (?:girl|boy)|नाबालिग|बाल अपचारी|बाल सुधार गृह|किशोर न्याय", re.I)
_CHILD = re.compile(r"\b(?:child|children|kids?|boys?|girls?|teen(?:ager)?s?|schoolboys?|schoolgirls?|infants?|newborns?|toddlers?|bab(?:y|ies))\b"
                    r"|\b(?:[1-9]|1[0-7])[- ]year[- ]old|बच्च|बालक|बालिका|मासूम|किशोर|नवजात|शिशु|छात्रा"
                    r"|(?<!\d)(?:[1-9]|1[0-7]|दो|तीन|चार|पांच|छह|सात|आठ|नौ|दस) ?(?:साल|वर्ष|वर्षीय) ?(?:की|का|के)? ?(?:बच्च|मासूम|बेट|लड़क|छात्र)", re.I)
_HARM = re.compile(r"\b(?:dead|die[sd]?|deaths?|kill(?:ed|s)?|murder\w*|suicide|injur\w+|missing|kidnap\w*|abduct\w*|assault\w*|beaten|thrash\w*|attack\w*|"
                   r"stabb\w*|shot|poison\w*|drown\w*|bod(?:y|ies)|tortur\w*|harass\w*|abandon\w*|electrocut\w*)\b"
                   r"|मौत|हत्या|खुदकुशी|शव|लाश|घायल|लापता|गुमशुदा|अपहरण|अगवा|मारपीट|पिटाई|पीटा|हमला|चाकू|जहर|डूब|प्रताड़|फांसी|फंदे|झुलस|कुचल|गिरी|गिरा", re.I)
_ACCUSED = re.compile(r"\b(?:accus\w+|arrest\w*|detain\w*|booked|charged|chargesheet\w*|fir|fraud\w*|scam\w*|brib\w+|embezzl\w*|convict\w*|custody|suspended|raid(?:s|ed)?)\b"
                      r"|आरोपी|आरोपित|गिरफ्तार|हिरासत|नजरबंद|एफआईआर|मुकदमा|केस दर्ज|घोटाल|रिश्वत|ठगी|धोखाधड़ी|गबन|दोषी|सजा|निलंबित|सस्पेंड|छापा|छापे", re.I)
_DEATH = re.compile(r"\b(?:dead|die[sd]|deaths?|killed|murder\w*|suicide)\b|मौत|हत्या|खुदकुशी|निधन|शव", re.I)
_FAITH = re.compile(r"\b(?:hindu|muslim|christian|sikh|islam\w*|temple|mosque|masjid|mandir|church|dargah|graveyard|cemetery|kabristan)s?\b"
                    r"|हिंदू|हिन्दू|मुस्लिम|मुसलमान|ईसाई|मस्जिद|मंदिर|मन्दिर|दरगाह|चर्च|कब्रिस्तान", re.I)
_CLASH = re.compile(r"\b(?:clash\w*|riot\w*|tension|dispute\w*|row|protest\w*|attack\w*|vandal\w*|hate|convert\w*|conversion)\b"
                    r"|बवाल|दंगा|दंगे|तनाव|विवाद|संग्राम|हंगामा|प्रदर्शन|हमला|तोड़फोड़|नफरत|धर्मांतरण|झड़प|पथराव", re.I)
_COMMUNAL = re.compile(r"\b(?:communal\w*|caste\w*|casteis\w+|dalits?|brahmins?|upper[- ]caste|love jihad|religious conversion|reservation row)\b"
                       r"|सांप्रदायिक|साम्प्रदायिक|जातिगत|जातीय|जाति विशेष|दलित|ब्राह्मण|सवर्ण|लव जिहाद|धर्मांतरण|मतांतरण", re.I)
_TREATMENT = re.compile(r"\b(?:cures?|cured|remed(?:y|ies)|miracle|new treatment|new drug|new therapy|breakthrough|effective against|vaccines? (?:causes?|work|prevent)\w*|home treatment)\b"
                        r"|इलाज संभव|का इलाज|से इलाज|रामबाण|कारगर|असरदार|नई दवा|चमत्कार|जड़ से खत्म|घरेलू नुस्ख|ठीक हो (?:जा|सक)", re.I)
_PRIVATE = re.compile(r"\b(?:husband|wife|mother|father|son|daughter|brother|sister|lover|girlfriend|boyfriend|in-laws|neighbou?r|man|woman|youths?|housewife|businessman|trader)\b"
                      r"|युवक|युवती|महिला|पति|पत्नी|मां|माँ|पिता|बेटी|बेटा|बेटे|भाई|बहन|प्रेमी|प्रेमिका|ससुराल|बहू|बुजुर्ग|व्यापारी|कारोबारी|पड़ोसी|परिजन", re.I)


def _both(a: re.Pattern, b: re.Pattern, text: str) -> str | None:
    x, y = a.search(text), b.search(text)
    return f'"{x[0]}" with "{y[0]}"' if x and y else None


def sentences(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=[.!?।])\s+|\n+", text) if s.strip()]


def scan(text: str) -> dict[str, str]:
    """Rules that a single text can break. Returns {rule: reason}. Words must meet in one sentence."""
    out: dict[str, str] = {}
    for s in sentences(text):
        hits = {
            SURVIVOR: (m := _SEXUAL.search(s)) and f'"{m[0]}"',
            CHILD: ((m := _CHILD_ALWAYS.search(s)) and f'"{m[0]}"') or _both(_CHILD, _HARM, s) or _both(_CHILD, _ACCUSED, s),
            COMMUNAL: ((m := _COMMUNAL.search(s)) and f'"{m[0]}"') or _both(_FAITH, _CLASH, s),
            MEDICAL: (m := _TREATMENT.search(s)) and f'"{m[0]}"',
            PRIVATE: _both(_PRIVATE, _HARM, s) or _both(_PRIVATE, _ACCUSED, s),
        }
        for rule, why in hits.items():
            if why:
                out.setdefault(rule, why)
    return out


def grave(text: str) -> bool:
    """Death, harm, crime, faith or caste, however it is worded: never a subject for satire."""
    return any(rx.search(text) for rx in (_SEXUAL, _CHILD, _CHILD_ALWAYS, _HARM, _ACCUSED, _DEATH, _FAITH, _COMMUNAL, _TREATMENT))


def accuses(text: str) -> bool:
    return bool(_ACCUSED.search(text) or _DEATH.search(text))


def blocks(docs: list[dict], official: bool) -> list[tuple[str, str]]:
    """docs: {publisher, owner, texts: [headline, its translation, web address], body: {rule: reason}, sensitive, disputed}."""
    out: dict[str, str] = {}
    for d in docs:
        if d["disputed"]:
            out.setdefault(DISPUTED, f"{d['publisher']}: labelled disputed")
        if d["sensitive"]:
            out.setdefault(SURVIVOR, f"{d['publisher']}: already hidden from public search")
        for text in d["texts"]:
            for rule, why in scan(text).items():
                out.setdefault(rule, f"{d['publisher']}, headline: {why}")
        # In the article only the two rules about survivors and children count: an article mentions a hospital's
        # "treatment", an arrest elsewhere or someone's brother in passing.
        for rule in IN_ARTICLES:
            if rule in d["body"]:
                out.setdefault(rule, f"{d['publisher']}, article: {d['body'][rule]}")
    if official:
        out.pop(MEDICAL, None)
    owners = {d["owner"] for d in docs if any(accuses(t) for t in d["texts"])}
    if len(owners) == 1:
        # A rule cannot tell whether the person is named, so any such claim from one owner alone is held back.
        # Headlines only: an "arrest" somewhere in another outlet's article may be about someone else.
        out.setdefault(ONE_OUTLET, f"only {next(iter(owners))} reports it")
    return sorted(out.items())
