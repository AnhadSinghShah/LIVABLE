/* Runs the Ask Liv Worker (functions/api/ask.js) in Node with every outside service answered here, and prints JSON for test_ask.py.
   The pretend AI cites the record the test names if it was handed over, so what is tested is LIVABLE's own part: which records are found,
   what is sent, and what survives the check. How well the real model answers is a different test: ASK_URL=https://... node ask_run.mjs live */
import fs from 'node:fs';
import { register } from 'node:module';
// Node wants JSON imports marked; Cloudflare's bundler does not know the mark
register('data:text/javascript,' + encodeURIComponent(`export async function load(u, c, next) { return next(u, u.endsWith('.json') ? { ...c, importAttributes: { type: 'json' } } : c) }`));
const { onRequestPost } = await import('../../functions/api/ask.js');
const QS = JSON.parse(fs.readFileSync(new URL('./fixtures/ask_questions.json', import.meta.url)));
const A = globalThis.LIVABLE_ASK, ago = h => new Date(Date.now() - h * 36e5).toISOString();
const NEWS = [{ id: 1, url: 'https://news.test/1', title: 'SYNTHETIC Bhopal metro line opens', language: 'en', title_en: null, extract: 'SYNTHETIC 14 stations.', published_at: ago(3), sort_date: ago(3), publisher: 'Test Paper', verification: 'unconfirmed' }];
const AIR = [35, 45].map((value, i) => ({ pollutant: 'pm25', value, unit: 'µg/m³', is_measured: true, measured_at: ago(1), station_name: `SYNTHETIC ${i}, Bhopal - MPPCB`, operator: 'MPPCB' }));
let sent, answer, allow, stop;
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
if (process.argv[2] !== 'live') globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url.url || url), body = JSON.parse(o.body || (url.text ? await url.text() : '{}'));
  sent.push({ host: u.host, path: u.pathname, body, headers: Object.fromEntries(new Headers(o.headers)) });
  if (u.host === 'api.anthropic.com') {
    if (stop === 500) return json({ type: 'error', error: { type: 'api_error', message: 'x' } }, 500);
    const given = JSON.parse(body.messages[0].content).records.map(r => r.id);
    return json({ id: 'm', type: 'message', role: 'assistant', model: body.model, stop_reason: stop || 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(answer(given)) }] });
  }
  const f = u.pathname.split('/').pop();
  if (f === 'ask_allow') return allow === 'down' ? json({}, 500) : json(allow);
  if (f === 'latest_air_quality') return json(AIR);
  if (f === 'search_documents') return json(/metro|मेट्रो/.test(body.q || '') ? NEWS : []);
  throw new Error('unexpected ' + url);
};
async function post(question, { history = [], env = { ANTHROPIC_API_KEY: 'test-key' }, reply, allowed = true, stopped = null, origin = 'https://livable.test', raw } = {}) {
  sent = []; answer = reply || (() => ({ answer_text: '', record_ids: [], language: 'en' })); allow = allowed; stop = stopped;
  const r = await onRequestPost({ request: new Request('https://livable.test/api/ask', { method: 'POST', headers: { origin, 'cf-connecting-ip': '203.0.113.9' }, body: raw ?? JSON.stringify({ question, history }) }), env });
  return { status: r.status, cache: r.headers.get('cache-control'), ...(await r.json()), sent };
}
const cite = (ids, text) => () => ({ answer_text: text, record_ids: ids, language: 'en' });
if (process.argv[2] === 'live') {
  for (const t of QS) {
    const r = await (await fetch(process.env.ASK_URL + '/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: t.q, history: [] }) })).json(), ids = (r.records || []).map(x => x.id);
    console.log((t.id ? ids.includes(t.id) : r.none) ? 'ok  ' : 'MISS', t.q, '=>', r.answer_text || r.error, ids.join(' '));
  }
} else {
  const out = { questions: [], records: A.build().length };
  for (const t of QS) {
    const here = A.local(t.q), r = await post(t.q, { reply: given => ({ answer_text: 'SYNTHETIC answer. Call 9999999999.', record_ids: given.includes(t.id) ? [t.id] : given.slice(0, 1), language: 'en' }) });
    const ai = r.sent.find(x => x.host === 'api.anthropic.com');
    out.questions.push({ ...t, here: !!here && !here.ask, was_urgent: !!(here && here.urgent), got: (r.records || []).map(x => x.id), none: !!r.none, text: r.answer_text, phones: (r.records || []).flatMap(x => x.phones.map(p => p.n)), status: r.status,
      ai: !!ai, given: ai ? JSON.parse(ai.body.messages[0].content).records.map(x => x.id) : [], size: ai ? JSON.stringify(ai.body.messages).length + ai.body.system.length + JSON.stringify(ai.body.output_config).length : 0, sent: r.sent.map(x => x.host + x.path) });
  }
  const w = 'ward 48 ka parshad kaun hai';
  out.first = await post(w, { reply: cite(['ward-48'], 'Ward 48 ke parshad {ward-48} hain.') });
  out.follow = await post('aur unka number?', { history: [{ question: w, answer: 'x', ids: ['ward-48'] }], reply: cite(['ward-48'], 'LIVABLE does not hold it.') });
  out.newsFollow = await post('ye kab hua?', { history: [{ question: 'metro ki khabar', answer: 'x', ids: ['news-1'] }], reply: cite(['news-1'], '14 stations.') });
  out.made = await post(w, { reply: cite(['ward-48'], 'It is ward 48. Call 9876543210. Or call nine eight seven six five. See www.evil.test for more. The mayor is Malti Rai. Dial ९८७६५४३२१०.') });
  out.allMade = await post(w, { reply: cite(['ward-48'], 'Call 9876543210.') });
  out.badId = await post(w, { reply: cite(['ward-999', 'made-up'], 'Someone.') });
  out.noId = await post(w, { reply: cite([], 'The answer is Paris.') });
  out.limit = await post(w, { allowed: false }); out.counterDown = await post(w, { allowed: 'down' });
  out.noKey = await post(w, { env: {} }); out.noKeyWater = await post('paani nahi aaya', { env: {} });
  out.refused = await post(w, { stopped: 'refusal', reply: cite(['ward-48'], 'x') }); out.aiDown = await post(w, { stopped: 500 });
  out.foreign = await post(w, { origin: 'https://evil.test' }); out.junk = await post('', { raw: '{' }); out.huge = await post('', { raw: 'x'.repeat(7000) }); out.empty = await post(' ');
  out.haiku = await post(w, { env: { ANTHROPIC_API_KEY: 'k', ASK_MODEL: 'claude-haiku-5-5' }, reply: cite(['ward-48'], 'x') });
  out.urgent = Object.fromEntries(['aag lagi hai', 'accident ho gaya', 'ambulance', 'mera phone chori ho gaya', 'someone is hitting me', 'I want to kill myself', 'आत्महत्या', 'gas leak', 'live wire on the road', 'bachcha kho gaya', 'डूब रहा है', 'murder ho gaya', 'gunda peeche hai, attacked', 'chest pain', 'snake bite'].map(q => { const r = A.local(q); return [q, r && { urgent: r.urgent, phones: r.records.flatMap(x => x.phones.map(p => p.n)), text: r.answer_text }]; }));
  out.calm = ['thank you', 'kerwa dam', 'kolar dam', 'unka daftar kahan hai', 'hello'].filter(q => A.local(q));
  console.log(JSON.stringify(out));
}
