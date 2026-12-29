"""English machine translation of Hindi (and other Indian-language) headlines.

Default model: NLLB-200 3.3B by Meta, 8-bit build by OpenNMT (OpenNMT/nllb-200-3.3B-ct2-int8),
CC BY-NC 4.0: non-commercial use only, with credit to Meta. LIVABLE plans to sell ad spaces
(docs/decisions.md, 2026-12-23), so this has to be replaced before the first one is sold. Not gated, so it needs
no account. Chosen on 2026-12-21 over 60 live headlines on a GitHub runner: clearly
better than the 600M model used before (which wrote "9310 crore" as "93.1 crore") and
faster, about 0.8 s per headline. Rejected: MADLAD-400 3B (more fluent, but turned
"11.33 lakh" into "11.33 million" and "bitten" into "killed"); opus-mt-hi-en (dropped
place names). It still gets some meanings wrong, which is why the website shows the
Hindi headline first. Possible upgrade: IndicTrans2 (MIT) once someone with a Hugging
Face account accepts its terms (set HF_TOKEN and TRANSLATE_MODEL=indictrans2, install
the 'indictrans' extra).

Each translation is stored in document_translations with method 'mt:<model>', so the
website always marks it "Machine-translated" under the Hindi original. Headlines from
the last REDO_DAYS that only have an older machine translation are translated again;
the older one is kept and the newest is shown.
Sensitive stories are skipped: they are hidden from the public anyway.

Usage:  livable-translate --limit 300     (needs the 'translate' extra installed)
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import time
from collections.abc import Callable, Sequence

import psycopg

MODEL = "ai4bharat/indictrans2-indic-en-dist-200M"
NLLB_MODEL = "OpenNMT/nllb-200-3.3B-ct2-int8"
NLLB_REVISION = "28d998cc8548ad62f4f98cf8860928c3af99b97b"
NLLB_TOKENIZER = "facebook/nllb-200-distilled-600M"  # the same vocabulary for every NLLB-200 size
METHOD = f"mt:{MODEL.split('/', 1)[1]}"
NLLB_METHOD = "mt:nllb-200-3.3B"
REDO_DAYS = 14
# documents.language -> NLLB source code. Only these languages are translated.
NLLB_CODES = {"hi": "hin_Deva", "mr": "mar_Deva", "kn": "kan_Knda"}

Translator = Callable[[Sequence[str]], list[str]]


def pending(conn: psycopg.Connection, limit: int, languages: Sequence[str] = ("hi",),
            method: str = NLLB_METHOD) -> list[tuple[int, str]]:
    """Headlines with no translation first, then recent ones with only an older machine translation."""
    return conn.execute(
        """
        SELECT d.id, d.title FROM documents d
          LEFT JOIN LATERAL (SELECT count(*) AS n, bool_or(t.method = %s OR t.method LIKE 'human:%%') AS good
                               FROM document_translations t
                              WHERE t.document_id = d.id AND t.target_lang IN ('en', 'en-unsure')) tr ON true
         WHERE d.language = ANY(%s)
           AND (tr.n = 0 OR (NOT tr.good AND coalesce(d.published_at, d.source_seen_at, d.collected_at)
                                             > now() - make_interval(days => %s)))
           AND NOT EXISTS (SELECT 1 FROM labels l
                            WHERE l.document_id = d.id AND l.value LIKE 'sensitive%%')
         ORDER BY tr.n = 0 DESC, coalesce(d.published_at, d.source_seen_at, d.collected_at) DESC, d.id DESC
         LIMIT %s
        """,
        (method, list(languages), REDO_DAYS, limit),
    ).fetchall()


# NLLB often stops at a dash or colon inside a headline: "…, कमलेश्वर पटेल बोले- सुविधाएं
# नहीं तो कर किस बात का" came back as "…, Kamleshwar Patel said:" (seen live 2026-12-16).
# So headlines are translated part by part, split at a separator followed by a space.
SEPARATOR = re.compile(r"\s*([:\-–—|])\s+")


def split_parts(title: str) -> tuple[list[str], list[str]]:
    """Return (parts, separators) so that parts[0] sep[0] parts[1] ... rebuilds the title."""
    pieces = SEPARATOR.split(title)
    parts, seps = pieces[0::2], pieces[1::2]
    return [p.strip() for p in parts], seps


# Headline idioms the model gets wrong, some of them into an accusation, and the plain words it is given instead (all seen live, 2026-12-29):
# "MP asked for a bribe" (the state, not a member of parliament), a living MLA "was killed", "Digvijaya's cleanliness" (his clarification),
# "surrounded the government on the streets" (criticised it), "Love will break the hands and legs of the jihadists", 33 dead cheetahs as leopards.
PLAIN = [(re.compile(a), b) for a, b in (
    (r"बाल[\s\-–]*बाल(?=\s+बच)", "सुरक्षित"),
    (r"^एमपी(?=\s)(?!\s+(?:में|के|की|का|से|को|ने|पर|हाई|सरकार|पुलिस|बोर्ड)(?!\w))", "मध्य प्रदेश:"),  # a place label, as Nai Dunia prints it
    (r"(?<!\w)(?:एमपी|MP)(?=\s|$)(?!\s+(?:News|Weather|Top|Madrasa|Board|\d+(?:st|nd|rd|th)))", "मध्य प्रदेश"),
    (r"की सफाई(?=\s*[,;]?\s*(?:बोले|कहा))|(?<=दी )सफाई|सफाई(?= (?:दी|में कहा))", lambda m: "का स्पष्टीकरण" if m[0].startswith("की") else "स्पष्टीकरण"),
    (r"को घेरा(?!\w)", "की आलोचना की"),
    (r"की खैर नहीं", "पर कार्रवाई होगी"),
    (r"लव जिहादियों", "Love Jihad करने वालों"),
    (r"(?<!साल की )मासूम(?=\s+(?:का|की|के|को|ने|से)\s)", "मासूम बच्चे"),
    (r"(?<!\w)चीत(?:ा|े|ों)(?!\w)", "cheetah"),
    (r"खूंखार", "खतरनाक"),
    (r"क्या बोली सरकार", "सरकार ने क्या कहा"),
    (r"(?<=समय) - (?=सारणी)|(?<=\d) - (?=\d)|(?<=\w) - (?=ए - )|(?<= - ए) - ", "-"),
)]
# The model's own score of a part (mean log probability of its words). Of 103 headlines, the four below this were the least readable.
# It catches gibberish, not a fluent mistake, so the site still puts the Hindi first and says "Machine-translated".
UNSURE = -0.9


def plain(title: str) -> str:
    for pattern, words in PLAIN:
        title = pattern.sub(words, title)
    return title


def by_parts(translate: Translator) -> Translator:
    def run(titles: Sequence[str]) -> list[str]:
        layout = [split_parts(plain(t)) for t in titles]
        flat = [p for parts, _ in layout for p in parts if p]
        done = iter(translate(flat) if flat else [])
        out = []
        for parts, seps in layout:
            en = [next(done).strip().rstrip(":-–—|").strip() if p else "" for p in parts]
            if any(p and not e for p, e in zip(parts, en)):  # one part it was not sure of spoils the whole
                out.append("")
                continue
            text = en[0]
            for sep, piece in zip(seps, en[1:]):
                text += (": " if sep == ":" else f" {sep} ") + piece
            out.append(text.strip(" :-–—|"))
        return out

    return run


def drop_truncated(conn: psycopg.Connection, method: str) -> int:
    """Delete machine translations that end in a dangling separator, so they are redone."""
    cur = conn.execute(
        r"""DELETE FROM document_translations
            WHERE method = %s AND target_lang = 'en' AND title ~ '[:\-–—|]\s*$'""",
        (method,),
    )
    conn.commit()
    return cur.rowcount


def translate_pending(conn: psycopg.Connection, translate: Translator, method: str,
                      limit: int = 300, batch: int = 16, language: str = "hi") -> int:
    rows = pending(conn, limit, (language,), method)
    saved = 0
    for i in range(0, len(rows), batch):
        chunk = rows[i:i + batch]
        outputs = translate([title for _, title in chunk])
        for (doc_id, _), en in zip(chunk, outputs, strict=True):
            en = " ".join((en or "").split())
            conn.execute(  # an empty one is kept apart from the site's 'en', so that it is neither shown nor tried again
                """INSERT INTO document_translations (document_id, target_lang, title, method)
                   VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING""",
                (doc_id, "en" if en else "en-unsure", en, method),
            )
            saved += bool(en)
        conn.commit()  # keep finished batches even if a later one fails
    return saved


class IndicTrans2:
    def __init__(self, model: str = MODEL) -> None:
        import torch
        from IndicTransToolkit.processor import IndicProcessor
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        self.torch = torch
        self.tok = AutoTokenizer.from_pretrained(model, trust_remote_code=True)
        self.model = AutoModelForSeq2SeqLM.from_pretrained(model, trust_remote_code=True).eval()
        self.ip = IndicProcessor(inference=True)

    def __call__(self, titles: Sequence[str]) -> list[str]:
        batch = self.ip.preprocess_batch(list(titles), src_lang="hin_Deva", tgt_lang="eng_Latn")
        inputs = self.tok(batch, truncation=True, padding="longest", return_tensors="pt")
        with self.torch.inference_mode():
            out = self.model.generate(**inputs, num_beams=4, max_length=128, use_cache=False)
        decoded = self.tok.batch_decode(out, skip_special_tokens=True, clean_up_tokenization_spaces=True)
        return self.ip.postprocess_batch(decoded, lang="eng_Latn")


def tidy(title: str, en: str) -> str:
    """Undo the model's stray spaces: "11. 33 lakh", "e - bus", "Indore 's"."""
    for whole, part in re.findall(r"(\d+)\.(\d+)", title):
        en = en.replace(f"{whole}. {part}", f"{whole}.{part}")
    return re.sub(r"(?<=\w) - (?=\w)", "-", en).replace(" 's ", "'s ")


class Nllb:
    def __init__(self, model: str = NLLB_MODEL) -> None:
        import ctranslate2
        from huggingface_hub import snapshot_download

        self.model = ctranslate2.Translator(snapshot_download(model, revision=NLLB_REVISION), compute_type="int8")

    def for_language(self, language: str) -> Translator:
        from transformers import AutoTokenizer

        tok = AutoTokenizer.from_pretrained(NLLB_TOKENIZER, src_lang=NLLB_CODES[language])

        def run(titles: Sequence[str]) -> list[str]:
            src = [tok.convert_ids_to_tokens(tok.encode(t, truncation=True, max_length=128)) for t in titles]
            out = self.model.translate_batch(src, target_prefix=[["eng_Latn"]] * len(src), beam_size=4,
                                             max_decoding_length=128, return_scores=True)
            return ["" if o.scores[0] < UNSURE else
                    tidy(t, tok.decode(tok.convert_tokens_to_ids(o.hypotheses[0][1:]), skip_special_tokens=True))
                    for t, o in zip(titles, out, strict=True)]

        return by_parts(run)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Translate Hindi headlines to English.")
    parser.add_argument("--limit", type=int, default=300)
    args = parser.parse_args(argv)
    url = os.environ.get("DATABASE_URL")
    if not url:
        print("DATABASE_URL is not set.", file=sys.stderr)
        return 2
    with psycopg.connect(url) as conn:
        redo = drop_truncated(conn, NLLB_METHOD)
        if redo:
            print(f"{redo} cut-off translation(s) queued to be redone")
        indic = os.environ.get("TRANSLATE_MODEL") == "indictrans2"
        if not pending(conn, 1, list(NLLB_CODES), METHOD if indic else NLLB_METHOD):
            print("nothing to translate")
            return 0
        t0 = time.time()
        if indic:
            n = translate_pending(conn, IndicTrans2(), METHOD, args.limit)
        else:
            nllb = Nllb()
            print(f"model loaded in {time.time() - t0:.0f}s")
            n = 0
            for lang in NLLB_CODES:
                if pending(conn, 1, (lang,)):
                    n += translate_pending(conn, nllb.for_language(lang), NLLB_METHOD, args.limit, language=lang)
        print(f"translated {n} headline(s) in {time.time() - t0:.0f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
