"""Probe: which free, ungated Hindi->English model writes the best headlines on a free GitHub runner?

Compares the model in use (NLLB-200 600M) with two larger ones, both 8-bit through
CTranslate2 so they fit the runner's memory and disk. The headlines are real ones the
model in use got wrong (seen live 2026-12-21). IndicTrans2 is left out: it is gated on
Hugging Face and needs an account (see livable/translate.py).

Usage (from backend/, after the installs in .github/workflows/translate-probe.yml):
    python scripts/translate_probe.py
Prints load time, time per headline and the translations. Stores nothing.
"""

from __future__ import annotations

import time

from livable.translate import by_parts

HEADLINES = [
    "एमपी प्रदेश में राज्यपाल पर टिप्पणी से गरमाई सियासत, खंडेलवाल बोले- सिंघार सार्वजनिक रूप से माफी मांगे",
    "एमपी में उपभोक्ताओं को बिजली का झटका देने की तैयारी, स्मार्ट मीटरिंग के नाम पर वसूले जाएंगे 1001 करोड़",
    "लाइक-व्यूज के लिए श्मशान में तमाशा... नर्मदापुरम में चिताओं के बीच हॉरर रील बना रहे युवक, बच्चों की सुरक्षा भी दांव पर",
    "एमपी सिवनी में मूंग खरीदी में 21 लाख का फर्जीवाड़ा, दो समिति प्रबंधकों सहित आठ पर एफआईआर",
    "एमपी में बड़े पैमाने पर होगी कर्मचारियों की छंटनी, अपर मुख्य सचिव ने 22 इंजीनियरों को हटाया",
    "एआई ने पकड़ा आदिवासी किसानों के शेडनेट हाउस निर्माण में फर्जीवाड़ा, किसान एग्रोटेक का ठेका निलंबित",
    "भोपाल में कारतूस तस्करी गैंग का भंडाफोड़, पुणे फैक्ट्री के कारतूसों की सप्लाई; एक परिवार के 5 लोग शामिल",
    "भोपाल में अस्पताल के वार्ड ब्वॉय को 6 महीने से नहीं मिला वेतन, लकवाग्रस्त कर्मचारी को गोद में लेकर पहुंचे नेता",
    "NGT का सख्त आदेश: अब पेड़ों के चारों ओर एक मीटर खुली मिट्टी छोड़ना अनिवार्य, तनों तक नहीं बिछेगी कंक्रीट",
    "बड़े तालाब में सीवेज का पानी, नगर निगम ने शुरू की जांच",
]


def show(name: str, load) -> None:
    t0 = time.time()
    try:
        run = load()
        print(f"\n[{name}] loaded in {time.time() - t0:.0f}s")
        t1 = time.time()
        out = run(HEADLINES)
        print(f"{(time.time() - t1) / len(HEADLINES):.1f}s per headline")
        for src, en in zip(HEADLINES, out, strict=True):
            print(f"  {src}\n    -> {en}")
    except Exception as e:  # one model failing must not hide the others
        print(f"\n[{name}] FAILED: {type(e).__name__}: {str(e)[:300]}")


def nllb_ct2(repo: str):
    import ctranslate2
    from huggingface_hub import snapshot_download
    from transformers import AutoTokenizer

    model = ctranslate2.Translator(snapshot_download(repo), compute_type="int8")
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

    model = ctranslate2.Translator(snapshot_download(repo), compute_type="int8")
    sp = sentencepiece.SentencePieceProcessor(hf_hub_download("google/madlad400-3b-mt", "spiece.model"))

    def run(titles):
        src = [sp.encode(f"<2en> {t}", out_type=str) for t in titles]
        res = model.translate_batch(src, beam_size=4, max_decoding_length=128, repetition_penalty=1.1)
        return [sp.decode(r.hypotheses[0]) for r in res]

    return run


if __name__ == "__main__":
    show("in use: NLLB-200 600M", lambda: by_parts(nllb_ct2("OpenNMT/nllb-200-distilled-600M-ct2-int8")))
    show("NLLB-200 3.3B, whole headline", lambda: nllb_ct2("OpenNMT/nllb-200-3.3B-ct2-int8"))
    show("MADLAD-400 3B, whole headline", lambda: madlad_ct2("santhosh/madlad400-3b-ct2"))
