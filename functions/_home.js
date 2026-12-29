// The home page and the scorecard: real cases and counts written into index.html, hi/index.html and scorecard.html when they are opened.
import { X, page, place, read } from './_site.js';

const { L, esc } = X, BHOPAL = 'public_complaints?city=eq.bhopal';
const q = () => (X.hi ? '?hi=1' : ''), days = (n) => (n < 1 ? L('since today', 'आज से') : L(`for ${X.daysText(n)}`, `${X.daysText(n)} से`));
const pic = (n) => `${X.CFG.supabaseUrl}/storage/v1/object/public/cases/${n}.jpg`;
const some = (list, empty) => (list.length ? `<ul class="cv-board">${list.map(X.card).join('')}</ul>` : `<p>${empty}</p>`);

// the oldest open case, as its receipt
function oldest(o) {
  if (!o) return `<div class="slip"><p class="sl-h">${L('No open case right now.', 'अभी कोई खुली शिकायत नहीं है।')}</p></div>`;
  return X.slip({ code: o.code, city: 'bhopal' }, {
    head: `<p class="sl-k">${L('Open the longest', 'सबसे पुरानी खुली शिकायत')}</p><p class="sl-h"><a href="/track/${esc(o.code)}${q()}">${X.need(o.need)}</a></p>`,
    rows: [[L('Place', 'जगह'), X.place(o)], [L('Reported', 'दर्ज'), X.day(o.made_on)], [L('Has to fix it', 'ठीक करना है'), X.fixer({ ...o, city: 'bhopal' })], [L('Neighbours', 'पड़ोसी'), L(`${+o.metoo} joined`, `${+o.metoo} जुड़े`)]],
    sum: o.days < 1 ? L('Open since today', 'आज से बाकी') : L(`Open ${days(o.days)}`, `${days(o.days)} बाकी`) });
}

const tiles = (rows) => `<dl class="cv-counts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const none = () => L('none yet', 'अभी नहीं');
const proof = (s) => tiles([[L('open cases', 'खुली शिकायतें'), s.open], [L('verified fixed', 'ठीक, पुष्टि हुई'), s.fixed], [L('with an official complaint number', 'सरकारी शिकायत नंबर के साथ'), s.official],
  [L('median days to fix', 'ठीक होने में मध्यिका दिन'), s.median_days === null ? `<span class="cv-few">${none()}</span>` : +(+s.median_days).toFixed(1)]]) + `<p class="small">${L(`Cases made on LIVABLE, counted ${X.day(s.on)}.`, `LIVABLE पर दर्ज शिकायतें, गिना: ${X.day(s.on)}।`)} <a href="/methodology#complaints">${L('How this is counted', 'यह कैसे गिना जाता है')}</a></p>`;

const proved = (c) => `<li class="pn dkp">${c.before_pic || c.after_pic ? `<div class="tk-pics">${[[c.before_pic, L('Before', 'पहले')], [c.after_pic, L('After', 'बाद में')]].filter(([n]) => n).map(([n, w]) => `<figure><img src="${pic(n)}" alt="${w}: ${X.need(c.need)}" width="800" height="600" loading="lazy" decoding="async"><figcaption>${w}</figcaption></figure>`).join('')}</div>` : ''}<h3><a href="/track/${esc(c.code)}${q()}">${X.need(c.need)}</a></h3><p>${X.place(c)}</p><p><b>${L(`Fixed in ${X.daysText(c.days)}`, `${X.daysText(c.days)} में ठीक`)}</b>, ${L('verified', 'पुष्टि')} ${X.day(c.fixed_on)}</p></li>`;

const week = (s) => tiles([[L('new this week', 'इस हफ्ते नई'), s.weeks[0].new], [L('verified fixed this week', 'इस हफ्ते ठीक, पुष्टि हुई'), s.weeks[0].fixed], [L('neighbours joined, all cases', 'कुल पड़ोसी जुड़े'), s.joined], [L('reopened, all cases', 'कुल फिर खुली'), s.reopened]]);

export async function home({ request, env }, hi) {
  const url = new URL(request.url), at = (url.searchParams.get('at') || '').trim(), where = place(at);
  const [s, near, fixed] = await Promise.all([read('rpc/fixit_scorecard?p_city=bhopal', null, 60), read(`${BHOPAL}&status=neq.fixed${where}&order=made_on.desc,code.asc&limit=3`, null, 60), read(`${BHOPAL}&status=eq.fixed&order=fixed_on.desc,code.asc&limit=3`, null, 60)]);
  X.hi = hi; // nothing is awaited while the parts are drawn, so another request cannot change it
  const parts = {};
  if (s && s.ok) Object.assign(parts, { hReceipt: oldest(s.data.oldest), hProof: proof(s.data), hScore: week(s.data) });
  if (near && near.ok) parts.hNear = some(near.data, where ? L(`No open case in ${esc(at)} on LIVABLE. That does not mean there is no problem.`, `${esc(at)} में LIVABLE पर कोई खुली शिकायत नहीं। इसका मतलब यह नहीं कि समस्या नहीं है।`) : L('No open case right now.', 'अभी कोई खुली शिकायत नहीं है।')) + `<p><a class="btn" href="/track${q()}">${L('Every open case', 'सभी खुली शिकायतें')}</a></p>`;
  if (fixed && fixed.ok) parts.hFixed = fixed.data.length ? `<ul class="cv-cards">${fixed.data.map(proved).join('')}</ul>` : `<p>${L('None yet. A case appears here only after LIVABLE has checked a photo of the repair, or two residents confirm it.', 'अभी कोई नहीं। शिकायत यहाँ तभी आती है जब LIVABLE मरम्मत की फ़ोटो जांच ले, या दो नागरिक पुष्टि करें।')}</p>`;
  const r = await page(env, url, hi ? '/hi/' : '/', { parts });
  return where ? new Response((await r.text()).replace('id="hAt"', `id="hAt" value="${at}"`), { headers: r.headers }) : r;
}

const row = (cells, head) => `<tr>${cells.map((c, i) => (head || !i ? `<th scope="${head ? 'col' : 'row'}">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`;
const table = (cap, head, rows) => `<section class="pn dkp cv-sheet" tabindex="0" aria-label="${cap}"><h2>${cap}</h2><table class="cv-table"><thead>${row(head, true)}</thead><tbody>${rows.map((r) => row(r)).join('')}</tbody></table></section>`;
const FEW = 20; // the same floor as public_receipts: below it a rate says more about who reported than about the office

/* Which department is slowest and which ward or department does best, only from places with 20 cases in the month. rows: public_receipts of one month.
   Best is the highest share verified fixed; slowest the highest median days. Null when fewer than two can be compared. */
export function rank(rows) {
  const have = (s) => rows.filter((r) => r.scope === s && r.counts), share = (r) => r.counts.fixed / r.counts.new, top = (l, f) => (l.length > 1 ? l.reduce((a, b) => (f(b) > f(a) ? b : a)) : null);
  return { slow: top(have('dept').filter((r) => r.counts.median !== null), (r) => +r.counts.median), dept: top(have('dept').filter((r) => r.counts.fixed), share), ward: top(have('ward').filter((r) => r.counts.fixed), share) };
}

export async function scorecard({ request, env }) {
  const url = new URL(request.url), hi = url.searchParams.has('hi'), month = X.today().slice(0, 7);
  const [s, m] = await Promise.all([read('rpc/fixit_scorecard?p_city=bhopal', null, 60), read(`public_receipts?city=eq.bhopal&month=eq.${month}-01`, null, 300)]);
  X.hi = hi;
  const parts = {};
  if (s && s.ok) {
    const d = s.data, r = rank(m && m.ok ? m.data : []), few = L(`Not enough cases yet. A department or ward is compared from ${FEW} cases in a month.`, `अभी पर्याप्त शिकायतें नहीं। विभाग या वार्ड की तुलना महीने की ${FEW} शिकायतों से होती है।`), dept = (x) => esc(X.T(X.CH.bhopal.departments[x.scope_id], 'short'));
    const best = [r.dept && `${dept(r.dept)}: ${r.dept.counts.fixed} / ${r.dept.counts.new} ${L('verified fixed', 'ठीक, पुष्टि हुई')}`, r.ward && `<a href="/bhopal/ward/${+r.ward.scope_id}">${L('Ward', 'वार्ड')} ${+r.ward.scope_id}</a>: ${r.ward.counts.fixed} / ${r.ward.counts.new} ${L('verified fixed', 'ठीक, पुष्टि हुई')}`].filter(Boolean);
    const say = d.open || d.fixed ? L(`Bhopal this week: ${d.weeks[0].new} new, ${d.weeks[0].fixed} fixed, ${d.open} still open.`, `भोपाल इस हफ्ते: ${d.weeks[0].new} नई, ${d.weeks[0].fixed} ठीक, ${d.open} अब भी खुली।`) : '';
    parts.sc = `<p class="ar-row"><a class="btn" href="/scorecard${hi ? '' : '?hi=1'}" lang="${hi ? 'en' : 'hi'}">${hi ? 'English' : 'हिंदी'}</a><a class="btn iv" href="${X.wa(`${say}\nhttps://livable.today/scorecard${hi ? '?hi=1' : ''}`)}" target="_blank" rel="noopener">${L('Share on WhatsApp', 'WhatsApp पर भेजें')}</a></p>
<section class="pn mint"><h2>${L('This week', 'यह हफ्ता')}</h2>${week(d)}${proof(d)}</section>
<div class="sc-two"><section>${oldest(d.oldest)}</section>
<section class="pn dkp"><h2>${L('Slowest department', 'सबसे धीमा विभाग')}</h2><p>${r.slow ? `${dept(r.slow)}: ${L(`${r.slow.counts.median} days, median`, `${r.slow.counts.median} दिन, मध्यिका`)}` : few}</p><h2>${L('Doing best', 'सबसे अच्छा काम')}</h2><p>${best.length ? best.join('<br>') : few}</p>
<h2>${L('Where the same problem comes back', 'जहां वही समस्या बार-बार')}</h2>${d.repeat.length ? `<ul>${d.repeat.map((x) => `<li><a href="/bhopal/pin/${esc(x.pin)}">${esc(x.pin)}</a>, ${X.need(x.need)}: ${L(`${x.n} cases in 90 days`, `90 दिन में ${x.n} शिकायतें`)}</li>`).join('')}</ul>` : `<p>${L('No PIN code has 3 cases of one kind in 90 days yet.', 'अभी किसी पिन कोड में 90 दिन में एक तरह की 3 शिकायतें नहीं हैं।')}</p>`}</section></div>
${table(L('The last 8 weeks', 'पिछले 8 हफ्ते'), [L('Week from', 'हफ्ता शुरू'), L('New', 'नई'), L('Verified fixed', 'ठीक, पुष्टि हुई')], d.weeks.map((w) => [X.day(w.from), w.new, w.fixed]))}
<p><a class="btn" href="/report/bhopal/${month}">${L('This month in detail', 'इस महीने की पूरी रिपोर्ट')}</a> <a class="btn" href="/track${q()}">${L('Every open case', 'सभी खुली शिकायतें')}</a></p>${X.note()}`;
  }
  return page(env, url, '/scorecard', { parts, hi });
}
