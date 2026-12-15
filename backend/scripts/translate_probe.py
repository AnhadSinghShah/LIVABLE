"""Probe: can a free Hindi->English model run on a free GitHub runner?

Tries Helsinki-NLP/opus-mt-hi-en (CC BY 4.0, not gated) first, then IndicTrans2
(MIT, gated on Hugging Face: needs HF_TOKEN).

Usage (from backend/, with the 'translate' extra installed):
    python scripts/translate_probe.py
Prints model load time, per-batch time and the translations of a few test headlines.
Stores nothing.
"""

from __future__ import annotations

import sys
import time

MODEL = "ai4bharat/indictrans2-indic-en-dist-200M"
HEADLINES = [
    "भोपाल मेट्रो निर्माण से बदला ट्रैफिक रूट, घर से निकलने से पहले देखें",
    "देहरादून में दृष्टि दिव्यांग छात्रों का हंगामा",
    "बड़े तालाब में सीवेज का पानी, नगर निगम ने शुरू की जांच",
    "उत्तराखंड में सुबह-शाम कोहरे और शीतलहर ने बढ़ाई ठंड",
    "भोपाल में जन्म-मृत्यु पंजीयन में एक साल बाद तहसीलदार का आदेश जरूरी",
]


def opus() -> None:
    from transformers import MarianMTModel, MarianTokenizer

    name = "Helsinki-NLP/opus-mt-hi-en"
    t0 = time.time()
    tok = MarianTokenizer.from_pretrained(name)
    model = MarianMTModel.from_pretrained(name)
    print(f"\n[{name}] loaded in {time.time() - t0:.1f}s")
    t1 = time.time()
    out = model.generate(**tok(HEADLINES, return_tensors="pt", padding=True), num_beams=4, max_length=128)
    result = tok.batch_decode(out, skip_special_tokens=True)
    dt = time.time() - t1
    print(f"{len(HEADLINES)} headlines in {dt:.1f}s ({dt / len(HEADLINES):.2f}s each)")
    for src, en in zip(HEADLINES, result):
        print(f"  {src}\n    -> {en}")


def nllb(name: str) -> None:
    import torch
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

    t0 = time.time()
    tok = AutoTokenizer.from_pretrained(name, src_lang="hin_Deva")
    model = AutoModelForSeq2SeqLM.from_pretrained(name).eval()
    print(f"\n[{name}] loaded in {time.time() - t0:.1f}s")
    t1 = time.time()
    with torch.inference_mode():
        out = model.generate(**tok(HEADLINES, return_tensors="pt", padding=True),
                             forced_bos_token_id=tok.convert_tokens_to_ids("eng_Latn"),
                             num_beams=4, max_length=128)
    result = tok.batch_decode(out, skip_special_tokens=True)
    dt = time.time() - t1
    print(f"{len(HEADLINES)} headlines in {dt:.1f}s ({dt / len(HEADLINES):.2f}s each)")
    for src, en in zip(HEADLINES, result):
        print(f"  {src}\n    -> {en}")


def main() -> int:
    import os

    nllb("facebook/nllb-200-distilled-600M")
    nllb("facebook/nllb-200-distilled-1.3B")
    if not os.environ.get("HF_TOKEN"):
        print("\nHF_TOKEN not set: skipping gated IndicTrans2")
        return 0
    t0 = time.time()
    import torch
    from IndicTransToolkit.processor import IndicProcessor
    from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

    tok = AutoTokenizer.from_pretrained(MODEL, trust_remote_code=True)
    model = AutoModelForSeq2SeqLM.from_pretrained(MODEL, trust_remote_code=True)
    model.eval()
    ip = IndicProcessor(inference=True)
    print(f"loaded in {time.time() - t0:.1f}s, torch {torch.__version__}, threads {torch.get_num_threads()}")

    t1 = time.time()
    batch = ip.preprocess_batch(HEADLINES, src_lang="hin_Deva", tgt_lang="eng_Latn")
    inputs = tok(batch, truncation=True, padding="longest", return_tensors="pt")
    with torch.inference_mode():
        out = model.generate(**inputs, num_beams=4, max_length=128, use_cache=False)
    decoded = tok.batch_decode(out, skip_special_tokens=True, clean_up_tokenization_spaces=True)
    result = ip.postprocess_batch(decoded, lang="eng_Latn")
    dt = time.time() - t1
    print(f"{len(HEADLINES)} headlines in {dt:.1f}s ({dt / len(HEADLINES):.2f}s each)")
    for src, en in zip(HEADLINES, result):
        print(f"  {src}\n    -> {en}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
