// GET /track/<code>: one case with everything already in the page, so search engines, WhatsApp previews and phones without a working script can read it.
import { X, CASE, page, read } from '../_site.js';

const CODE = /^LIV-(BPL|DDN)-[A-HJ-NP-Z2-9]{6}$/;

export async function onRequestGet({ request, env, params }) {
  const url = new URL(request.url), code = String(params.code).toUpperCase(), hi = url.searchParams.has('hi');
  const got = CODE.test(code) ? await read('rpc/complaint_track', { p_code: code, p_owner: null }, 0, true) : { ok: false };
  X.hi = hi; // nothing is awaited between here and the last drawn word, so another request cannot change it
  const form = X.find();
  if (!got) return page(env, url, '/track', { parts: { tkT: code, tkL: X.L('This case could not be read just now. Try again in a minute.', 'यह शिकायत अभी नहीं खुल सकी। एक मिनट में फिर कोशिश करें।'), tk: form }, status: 503, index: false, hi, list: false });
  if (!got.ok) return page(env, url, '/track', { parts: { tkT: X.L('No case has this code', 'इस कोड की कोई शिकायत नहीं है'), tkL: X.L('Check the code and try again.', 'कोड देखकर फिर कोशिश करें।'), tk: form }, status: 404, index: false, hi, list: false });
  const t = got.data;
  if (t.status === 'removed') return page(env, url, '/track', { parts: { tkT: code, tkL: '', tk: CASE.html(t, { today: X.today() }) }, status: 410, index: false, hi, list: false });
  const parts = { tkT: X.need(t.need), tkL: '', tk: `${X.langBtn()}<p class="ar-row"><a class="btn" href="/track${hi ? '?hi' : ''}">${X.L('My slips', 'मेरी पर्चियां')}</a></p>${CASE.html(t, { today: X.today() })}` };
  const h = CASE.head(t), image = t.card ? `${globalThis.LIVABLE_CONFIG.supabaseUrl}/storage/v1/object/public/cases/${t.card}` : undefined;
  return page(env, url, '/track', { parts, title: h.title, desc: h.desc, canon: `/track/${t.code}`, image, hi, list: false });
}
