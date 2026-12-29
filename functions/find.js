// GET /find?q=: what somebody typed, in English, Hindi or Hinglish, read by the same rules as the search in the browser (frontend/nearme-needs.js). Nothing typed is stored.
import { X, page } from './_site.js';

const N = globalThis.LIVABLE_NEEDS, S = globalThis.LIVABLE_SERVICES, { L, esc } = X;
const LINES = { ambulance: '108', fire: '101', police: '100', women: '1090', child: '1098' }; // as printed by District Bhopal (test_functions.py compares them with nearme-data/bhopal.js)

// the page a typed code, PIN code, ward or zone leads to
export function straight(q) {
  const s = q.replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966).trim();
  const code = /\bLIV-?(BPL|DDN)-?([A-HJ-NP-Z2-9]{6})\b/i.exec(s);
  if (code) return `/track/LIV-${code[1]}-${code[2]}`.toUpperCase().replace('/TRACK', '/track');
  const pin = /^\s*(462\d{3})\s*$/.exec(s);
  if (pin) return globalThis.LIVABLE_ZONES.pin[pin[1]] ? `/bhopal/pin/${pin[1]}` : `/track?at=${pin[1]}`;
  const w = /^(ward|वार्ड|zone|ज़ोन|जोन)\s*(?:no\.?|number|नंबर)?\s*(\d{1,2})$/i.exec(s.normalize('NFC')), zone = w && /^(z|ज)/i.test(w[1]);
  return w && +w[2] >= 1 && +w[2] <= (zone ? 21 : 85) ? `/bhopal/${zone ? 'zone-' : 'ward/'}${+w[2]}` : '';
}

const guide = (slug, s) => `<a class="btn" href="${X.hi ? '/hi' : ''}/guide/${slug}">${s}</a>`;
const call = (n, s) => `<a class="btn iv" href="tel:${n}">${s}</a>`;

function answer(n, q) {
  const slug = S.pages[n.id], g = S.guides.find((x) => x.id === n.id), hiq = X.hi ? '&amp;hi=1' : '', words = X.T(n, 'name');
  if (n.group === 'emergency') return `<section class="pn alert"><h2>${L('Call 112 now', 'अभी 112 पर कॉल करें')}</h2><p>${esc(words)}. ${L('Do not file a report: LIVABLE cannot send help.', 'शिकायत न लिखें: LIVABLE मदद नहीं भेज सकता।')}</p><p class="ar-row">${call('112', L('Call 112', '112 पर कॉल करें'))}${LINES[n.id] ? `<a class="btn" href="tel:${LINES[n.id]}">${esc(words)}: ${LINES[n.id]}</a>` : ''}${guide('emergency', L('All emergency numbers', 'सभी इमरजेंसी नंबर'))}</p></section>`;
  if (n.id === 'hospital') return `<section class="pn dkp"><h2>${esc(words)}</h2><p>${L('Bitten, hurt or very sick? Call 112 or go to the nearest hospital.', 'काटा है, चोट है या बहुत बीमार? 112 पर कॉल करें या पास के अस्पताल जाएं।')}</p><p class="ar-row">${call('112', L('Call 112', '112 पर कॉल करें'))}${guide('health', L('Government hospital numbers', 'सरकारी अस्पताल के नंबर'))}</p></section>`;
  const p = g && g.phones[0];
  return `<section class="pn dkp"><h2>${esc(words)}</h2>${g ? `<p>${L('Who handles it:', 'किसका काम है:')} <b>${esc(X.T(g, 'authority'))}</b></p>` : ''}<p class="ar-row">${X.needs.includes(n.id) ? `<a class="btn iv" href="/report?need=${n.id}${hiq}">${L('Report it with a photo', 'फ़ोटो के साथ बताएं')}</a>` : ''}${p ? `<a class="btn" href="tel:${esc(p.n)}">${L(`Call ${esc(p.n)}`, `${esc(p.n)} पर कॉल करें`)}, ${esc(X.T(p, 'label'))}</a>` : ''}${slug ? guide(slug, L('What to do, step by step', 'क्या करें, एक-एक कदम')) : `<a class="btn" href="/nearme/bhopal?q=${encodeURIComponent(q)}">${L('See the official numbers', 'आधिकारिक नंबर देखें')}</a>`}</p>${g ? `<p class="small">${L('Source:', 'स्रोत:')} ${g.src.map((x) => X.link(x.url, x.name)).join(', ')}, ${L('checked', 'जांचा')} ${X.day(g.checked)}</p>` : ''}</section>`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url), q = (url.searchParams.get('q') || '').slice(0, 120).trim(), to = straight(q);
  const hi = url.searchParams.has('hi') || /[\u0900-\u097f]/.test(q);
  if (to) return Response.redirect(new URL(to + (hi && to.startsWith('/track') ? `${to.includes('?') ? '&' : '?'}hi=1` : ''), url), 302);
  if (!q) return page(env, url, '/find', { hi });
  X.hi = hi;
  const r = N.find(q), danger = N.risky(q) && !(r.need && r.need.group === 'emergency');
  let html = danger ? `<section class="pn alert"><p><b>${L('Could someone get hurt? Call 112 first.', 'किसी को चोट लग सकती है? पहले 112 पर कॉल करें।')}</b></p><p>${call('112', L('Call 112', '112 पर कॉल करें'))}</p></section>` : '';
  html += r.need ? answer(r.need, q) + (r.also.length ? `<h2>${L('Or did you mean', 'या आपका मतलब था')}</h2>${r.also.map((n) => answer(n, q)).join('')}` : '')
    : `<p>${L('LIVABLE could not tell what this is about. Try one or two words, like “garbage”, “bijli” or “सड़क”, or pick from the list.', 'LIVABLE समझ नहीं पाया। एक-दो शब्द लिखें, जैसे “कचरा”, “bijli” या “सड़क”, या सूची से चुनें।')}</p><p class="ar-row"><a class="btn iv" href="/report${hi ? '?hi=1' : ''}">${L('Report a problem', 'समस्या बताएं')}</a><a class="btn" href="${hi ? '/hi' : ''}/guide">${L('Every office and number', 'सभी दफ्तर और नंबर')}</a></p>`;
  const out = await page(env, url, '/find', { parts: { fdT: r.need ? L('Here is who fixes it', 'इसे कौन ठीक करता है') : L('What is wrong?', 'क्या खराब है?'), fd: html }, title: L(`“${q}”: who fixes it in Bhopal · LIVABLE`, `“${q}”: भोपाल में कौन ठीक करता है · LIVABLE`), hi });
  return new Response((await out.text()).replace('id="hQ"', `id="hQ" value="${esc(q)}"`), { headers: out.headers });
}
