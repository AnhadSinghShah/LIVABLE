"""English machine translation of Hindi headlines.

Model: IndicTrans2 distilled Hindi->English (ai4bharat/indictrans2-indic-en-dist-200M),
by AI4Bharat. Model checkpoints are MIT-licensed (IndicTrans2 README). On Hugging Face
the model is gated, so the runner needs an HF_TOKEN from an account that accepted its
terms. Runs on CPU in GitHub Actions.

Each translation is stored in document_translations with method 'mt:<model>', so the
website always marks it "Machine-translated" and shows the Hindi original with it.
Sensitive stories are skipped: they are hidden from the public anyway.

Usage:  livable-translate --limit 300     (needs the 'translate' extra installed)
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from collections.abc import Callable, Sequence

import psycopg

MODEL = "ai4bharat/indictrans2-indic-en-dist-200M"
METHOD = f"mt:{MODEL.split('/', 1)[1]}"

Translator = Callable[[Sequence[str]], list[str]]


def pending(conn: psycopg.Connection, limit: int) -> list[tuple[int, str]]:
    return conn.execute(
        """
        SELECT d.id, d.title FROM documents d
         WHERE d.language = 'hi'
           AND NOT EXISTS (SELECT 1 FROM document_translations t
                            WHERE t.document_id = d.id AND t.target_lang = 'en')
           AND NOT EXISTS (SELECT 1 FROM labels l
                            WHERE l.document_id = d.id AND l.value LIKE 'sensitive%%')
         ORDER BY coalesce(d.published_at, d.source_seen_at, d.collected_at) DESC, d.id DESC
         LIMIT %s
        """,
        (limit,),
    ).fetchall()


def translate_pending(conn: psycopg.Connection, translate: Translator, method: str,
                      limit: int = 300, batch: int = 16) -> int:
    rows = pending(conn, limit)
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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Translate Hindi headlines to English.")
    parser.add_argument("--limit", type=int, default=300)
    args = parser.parse_args(argv)
    url = os.environ.get("DATABASE_URL")
    if not url:
        print("DATABASE_URL is not set.", file=sys.stderr)
        return 2
    with psycopg.connect(url) as conn:
        if not pending(conn, 1):
            print("nothing to translate")
            return 0
        t0 = time.time()
        translator = IndicTrans2()
        print(f"model loaded in {time.time() - t0:.0f}s")
        n = translate_pending(conn, translator, METHOD, args.limit)
        print(f"translated {n} headline(s) in {time.time() - t0:.0f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
