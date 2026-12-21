"""Probe: which free, ungated Hindi->English model writes the best headlines on a free GitHub runner?

Compares two larger models than NLLB-200 600M (in use until 2026-12-21), both 8-bit through
CTranslate2 so they fit the runner's memory and disk. Counts translations that lose a number, which
is the easiest serious mistake to check. IndicTrans2 is left out: it is gated on
Hugging Face and needs an account (see livable/translate.py).

Usage (from backend/, after the installs in .github/workflows/translate-probe.yml):
    python scripts/translate_probe.py
Prints load time, time per headline and the translations. Stores nothing.
"""

from __future__ import annotations

import re
import time
from pathlib import Path

import httpx

from livable.translate import by_parts

CONFIG = (Path(__file__).resolve().parents[2] / "frontend" / "config.js").read_text(encoding="utf-8")


def headlines(n: int = 60) -> list[str]:
    """The newest Hindi headlines on the public site, through its own read-only function."""
    url, key = (re.search(rf"{k}:'([^']+)'", CONFIG).group(1) for k in ("supabaseUrl", "supabaseAnonKey"))
    r = httpx.get(f"{url}/rest/v1/rpc/search_documents", params={"city": "Bhopal", "lang": "hi", "lim": n},
                  headers={"apikey": key}, timeout=30)
    r.raise_for_status()
    return [d["title"] for d in r.json()]


def digits(text: str) -> set[str]:
    return {n.replace(",", "") for n in re.findall(r"\d[\d,]*(?:\.\d+)?", text)}


def show(name: str, load, titles: list[str]) -> None:
    t0 = time.time()
    try:
        model = load()
        print(f"\n[{name}] loaded in {time.time() - t0:.0f}s")
        for how, run in (("whole headline", model), ("part by part", by_parts(model))):
            t1 = time.time()
            out = run(titles)
            lost = [i for i, (src, en) in enumerate(zip(titles, out, strict=True)) if digits(src) - digits(en)]
            print(f"\n== {name}, {how}: {(time.time() - t1) / len(titles):.1f}s each, {len(lost)} of {len(titles)} lost a number")
            for i, (src, en) in enumerate(zip(titles, out)):
                print(f"{'!' if i in lost else ' '} {src}\n    -> {en}")
    except Exception as e:  # one model failing must not hide the others
        print(f"\n[{name}] FAILED: {type(e).__name__}: {str(e)[:300]}")


def nllb_ct2(repo: str):
    import ctranslate2
    from huggingface_hub import snapshot_download
    from transformers import AutoTokenizer

    path = snapshot_download(repo)
    print("revision", Path(path).name)
    model = ctranslate2.Translator(path, compute_type="int8")
    tok = AutoTokenizer.from_pretrained("facebook/nllb-200-distilled-600M", src_lang="hin_Deva")

    def run(titles):
        src = [tok.convert_ids_to_tokens(tok.encode(t)) for t in titles]
        res = model.translate_batch(src, target_prefix=[["eng_Latn"]] * len(src), beam_size=4, max_decoding_length=128)
        return [tok.decode(tok.convert_tokens_to_ids(r.hypotheses[0][1:]), skip_special_tokens=True) for r in res]

    return run


def madlad_ct2(repo: str):
    import ctranslate2
    import sentencepiece
    from huggingface_hub import hf_hub_download, snapshot_download

    path = snapshot_download(repo)
    print("revision", Path(path).name)
    model = ctranslate2.Translator(path, compute_type="int8")
    sp = sentencepiece.SentencePieceProcessor(hf_hub_download("google/madlad400-3b-mt", "spiece.model"))

    def run(titles):
        src = [sp.encode(f"<2en> {t}", out_type=str) for t in titles]
        res = model.translate_batch(src, beam_size=4, max_decoding_length=128, no_repeat_ngram_size=4)
        return [sp.decode(r.hypotheses[0]) for r in res]

    return run


if __name__ == "__main__":
    titles = headlines()
    show("NLLB-200 3.3B", lambda: nllb_ct2("OpenNMT/nllb-200-3.3B-ct2-int8"), titles)
    show("MADLAD-400 3B", lambda: madlad_ct2("santhosh/madlad400-3b-ct2"), titles)
