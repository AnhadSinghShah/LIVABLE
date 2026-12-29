// A guide with the open cases of its kind written into it. Which needs a guide answers is in LIVABLE_SERVICES.pages (backend/scripts/guide_data.py).
import { X, page, read } from './_site.js';

export async function guide({ request, env, params }, hi) {
  const url = new URL(request.url), slug = String(params.slug), needs = Object.entries(globalThis.LIVABLE_SERVICES.pages).filter(([n, s]) => s === slug && X.needs.includes(n)).map(([n]) => n);
  const got = needs.length ? await read(`public_complaints?city=eq.bhopal&status=neq.fixed&need=in.(${needs})&order=made_on.asc,code.asc&limit=3`, null, 60) : null;
  X.hi = hi;
  const parts = {}, q = hi ? '?hi=1' : '', L = X.L;
  if (got && got.ok) parts.gdCases = `${got.data.length ? `<p>${L('The oldest first.', 'सबसे पुरानी पहले।')}</p><ul class="cv-board">${got.data.map(X.card).join('')}</ul>` : `<p>${L('No open case of this kind on LIVABLE right now. That does not mean there is no problem.', 'अभी LIVABLE पर इस तरह की कोई खुली शिकायत नहीं। इसका मतलब यह नहीं कि समस्या नहीं है।')}</p>`}<p><a class="btn" href="/track${q}">${L('See every open case', 'सभी खुली शिकायतें देखें')}</a></p>`;
  const r = await page(env, url, `${hi ? '/hi' : ''}/guide/${encodeURIComponent(slug)}`, { parts });
  return r;
}
