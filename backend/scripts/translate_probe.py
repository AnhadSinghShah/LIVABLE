"""One-off: are doubtful translations separable, and what do the corporation's pages print? Stores nothing."""
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).parent))
import check_records as cr
from check_channels import plain
from livable.translate import NLLB_TOKENIZER, Nllb, split_parts

CONFIG = (cr.FRONTEND / "config.js").read_text(encoding="utf-8")

S = json.loads((cr.FRONTEND / "bhopal/services.json").read_text())["sources"]


def page(k):
    try:
        return k, plain(re.sub(r"<(script|style).*?</\1>|<[^>]+>", " ", cr.Read().get(S[k]["url"]).content.decode("utf-8", "replace"), flags=re.S | re.I))[:3500]
    except Exception as e:
        return k, f"FAILED {type(e).__name__} {e}"


with ThreadPoolExecutor(6) as p:
    for k, t in p.map(page, [k for k in S if "zbmcprdhome" not in S[k]["url"] and "fpj" not in k and "district" not in k and not S[k]["url"].endswith(".pdf")]):
        print("##PAGE", k, len(t), t)
try:
    js = cr.Read().get(cr.BMC_HOME).content.decode("utf-8", "replace")
    print("##JS", len(js))
    for w in ("Building Permission", "New Water Connection", "public light", "Street Light", "sweeping", "malaria", "dengue", "flood", "Govardhan", "Kanji", "Encroachment", "Property Tax", "Licen", "Fire Brigade", "Registrar", "register", "without", "penalty", "155304", "drain"):
        for m in list(re.finditer(re.escape(w), js, re.I))[:3]:
            print("##W", w, "|", js[max(0, m.start() - 130):m.end() + 130].replace("\n", " "))
except Exception as e:
    print("##JS FAILED", e)
for kind in ("01", "02", "03", "04", "05"):
    try:
        rows = cr.telephone(cr.Read(), kind)
        print("##TEL", kind, len(rows), sorted({r["Designation"].strip() for r in rows})[:90])
    except Exception as e:
        print("##TEL", kind, "FAILED", e)

from transformers import AutoTokenizer  # noqa: E402

url, key = (re.search(rf"{k}:'([^']+)'", CONFIG).group(1) for k in ("supabaseUrl", "supabaseAnonKey"))
rows = httpx.get(f"{url}/rest/v1/rpc/search_documents", params={"city": "Bhopal", "lang": "hi", "lim": 100}, headers={"apikey": key}, timeout=60).json()
titles = [r["title"] for r in rows] + ["घिरी निगम की कार्रवाई छत पर", "गरजा निगम का बुलडोजर", "खूंखार बाघ रसोई में घुसा, मां-बेटी ने भागकर बचाई जान"]
model = Nllb().model
hi, en = AutoTokenizer.from_pretrained(NLLB_TOKENIZER, src_lang="hin_Deva"), AutoTokenizer.from_pretrained(NLLB_TOKENIZER, src_lang="eng_Latn")


def go(tok, target, texts):
    src = [tok.convert_ids_to_tokens(tok.encode(t, truncation=True, max_length=128)) for t in texts]
    out = model.translate_batch(src, target_prefix=[[target]] * len(src), beam_size=4, max_decoding_length=128, return_scores=True, max_batch_size=16)
    return [(tok.decode(tok.convert_tokens_to_ids(o.hypotheses[0][1:]), skip_special_tokens=True), o.scores[0]) for o in out]


flat = [(i, p) for i, t in enumerate(titles) for p in split_parts(t)[0] if p]
fwd = go(hi, "eng_Latn", [p for _, p in flat])
back = go(en, "hin_Deva", [t for t, _ in fwd])
words = lambda s: re.findall(r"[\wऀ-ॿ]+", s)  # noqa: E731
for i, t in enumerate(titles):
    parts = [(p, f, b) for (j, p), f, b in zip(flat, fwd, back) if j == i]
    a, z = words(" ".join(p for p, _, _ in parts)), words(" ".join(b[0] for _, _, b in parts))
    shared = 2 * len(set(a) & set(z)) / (len(set(a)) + len(set(z)) or 1)
    print("##T", json.dumps([i, round(min(f[1] for _, f, _ in parts), 3), round(min(b[1] for _, _, b in parts), 3), round(shared, 3), round(SequenceMatcher(None, " ".join(a), " ".join(z)).ratio(), 3), t, " | ".join(f[0] for _, f, _ in parts), " | ".join(b[0] for _, _, b in parts)], ensure_ascii=False))
