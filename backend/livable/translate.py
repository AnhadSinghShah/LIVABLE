"""English machine translation of Hindi (and other Indian-language) headlines.

Default model: NLLB-200 distilled 600M by Meta (facebook/nllb-200-distilled-600M),
CC BY-NC 4.0: free for LIVABLE's non-commercial use, with credit to Meta; it would have
to be replaced if LIVABLE ever earns money from the translations. Not gated, so it needs
no account. Live test on a GitHub runner (2026-12-15): place names kept, about 3 s per
headline on CPU. Rejected: opus-mt-hi-en (dropped place names). Possible upgrade:
IndicTrans2 (MIT) once someone with a Hugging Face account accepts its terms
(set HF_TOKEN and TRANSLATE_MODEL=indictrans2).

Each translation is stored in document_translations with method 'mt:<model>', so the
website always marks it "Machine-translated" and shows the Hindi original with it.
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
NLLB_MODEL = "facebook/nllb-200-distilled-600M"
METHOD = f"mt:{MODEL.split('/', 1)[1]}"
NLLB_METHOD = f"mt:{NLLB_MODEL.split('/', 1)[1]}"
# documents.language -> NLLB source code. Only these languages are translated.
NLLB_CODES = {"hi": "hin_Deva", "mr": "mar_Deva", "kn": "kan_Knda"}

Translator = Callable[[Sequence[str]], list[str]]


def pending(conn: psycopg.Connection, limit: int, languages: Sequence[str] = ("hi",)) -> list[tuple[int, str]]:
    return conn.execute(
        """
        SELECT d.id, d.title FROM documents d
         WHERE d.language = ANY(%s)
           AND NOT EXISTS (SELECT 1 FROM document_translations t
                            WHERE t.document_id = d.id AND t.target_lang = 'en')
           AND NOT EXISTS (SELECT 1 FROM labels l
                            WHERE l.document_id = d.id AND l.value LIKE 'sensitive%%')
         ORDER BY coalesce(d.published_at, d.source_seen_at, d.collected_at) DESC, d.id DESC
         LIMIT %s
        """,
        (list(languages), limit),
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


def by_parts(translate: Translator) -> Translator:
    def run(titles: Sequence[str]) -> list[str]:
        layout = [split_parts(t) for t in titles]
        flat = [p for parts, _ in layout for p in parts if p]
        done = iter(translate(flat) if flat else [])
        out = []
        for parts, seps in layout:
            en = [next(done).strip().rstrip(":-–—|").strip() if p else "" for p in parts]
            text = en[0]
            for sep, piece in zip(seps, en[1:]):
                text += (": " if sep == ":" else f" {sep} ") + piece
            out.append(text.strip(" :-–—|"))
        return out

    return run


def drop_truncated(conn: psycopg.Connection, method: str) -> int:
    """Delete machine translations that end in a dangling separator, so they are redone."""
    cur = conn.execute(
        """DELETE FROM document_translations
            WHERE method = %s AND target_lang = 'en' AND title ~ '[:\-–—|]\s*$'""",
        (method,),
    )
    conn.commit()
    return cur.rowcount


def translate_pending(conn: psycopg.Connection, translate: Translator, method: str,
                      limit: int = 300, batch: int = 16, language: str = "hi") -> int:
    rows = pending(conn, limit, (language,))
    saved = 0
    for i in range(0, len(rows), batch):
        chunk = rows[i:i + batch]
        outputs = translate([title for _, title in chunk])
        for (doc_id, _), en in zip(chunk, outputs, strict=True):
            en = " ".join((en or "").split())
            if not en:
                continue
            conn.execute(
                """INSERT INTO document_translations (document_id, target_lang, title, method)
                   VALUES (%s, 'en', %s, %s) ON CONFLICT DO NOTHING""",
                (doc_id, en, method),
            )
            saved += 1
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


class Nllb:
    def __init__(self, model: str = NLLB_MODEL) -> None:
        import torch
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        self.torch = torch
        self.model_name = model
        self.model = AutoModelForSeq2SeqLM.from_pretrained(model).eval()
        self.toks: dict[str, object] = {}

    def for_language(self, language: str) -> Translator:
        from transformers import AutoTokenizer

        tok = self.toks.setdefault(
            language, AutoTokenizer.from_pretrained(self.model_name, src_lang=NLLB_CODES[language]))

        def run(titles: Sequence[str]) -> list[str]:
            inputs = tok(list(titles), return_tensors="pt", padding=True, truncation=True, max_length=128)
            with self.torch.inference_mode():
                out = self.model.generate(**inputs, num_beams=4, max_length=128,
                                          forced_bos_token_id=tok.convert_tokens_to_ids("eng_Latn"))
            return tok.batch_decode(out, skip_special_tokens=True)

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
        if not pending(conn, 1, list(NLLB_CODES)):
            print("nothing to translate")
            return 0
        t0 = time.time()
        if os.environ.get("TRANSLATE_MODEL") == "indictrans2":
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
