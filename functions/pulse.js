// GET /pulse: this morning's Bhopal Pulse as plain text, ready to paste into the WhatsApp Channel. Built when it is opened, from the same public reads as the website;
// nothing is paid for, stored or guessed. .github/workflows/pulse.yml sends it to the owner's Telegram after 7:30 am. A part that cannot be read says so.
import '../frontend/power-cuts.js'; // cutDay(): the day of a planned cut, from the headline

const DB = 'https://zmpjzdvcmwggvpdovdzw.supabase.co';
export const KEY = 'sb_publishable_WBhp8ZDYloyJBWSKtMhkDg_7TAcFRi6'; // the public ones in frontend/config.js (tested)
const SITE = 'https://livable.today', H = 36e5;
const IST = (o) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o });
const at = (v) => IST({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(v));
const day = (v) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(v));
const BANDS = [[30, 'Good'], [60, 'Satisfactory'], [90, 'Moderate'], [120, 'Poor'], [250, 'Very poor'], [Infinity, 'Severe']]; // as app.js
const LABELS = { verified: 'Verified', officially_reported: 'Officially reported', independently_reported: 'Independently reported' }; // strongest first; "Unconfirmed" is never sent
const PROBLEMS = { water: 'No water', water_dirty: 'Dirty water in the tap', sewage: 'Sewer overflowing', garbage: 'Garbage piled up', drainage: 'Water standing on the road', roads: 'Broken road', streetlight: 'Street light not working', power: 'Power supply problem', animals: 'Stray animals', other: 'Public space problem', municipal: 'Municipal problem' };

export function air(rows, now) {
  const r = rows.filter((x) => x.pollutant === 'pm25' && x.is_measured !== false && x.value != null).sort((a, b) => Date.parse(b.measured_at) - Date.parse(a.measured_at) || b.value - a.value)[0];
  if (!r || now - Date.parse(r.measured_at) > 24 * H) return 'No PM2.5 reading found in the last 24 hours.';
  const v = Math.round(r.value), old = now - Date.parse(r.measured_at) > 3 * H;
  return `PM2.5: ${v} ${r.unit} (${BANDS.find((b) => v <= b[0])[1]})\n${r.station_name}, ${at(r.measured_at)}${old ? '. This is the newest reading, but it is more than 3 hours old' : ''}\nSource: ${r.source_name}`;
}

export function power(rows, now) {
  const r = rows.find((x) => globalThis.cutDay(x.title, x.published_at) === day(now));
  return r ? `Planned cuts today: ${r.title}\n${r.publisher}: ${r.url}\nEvery list, today and tomorrow: ${SITE}/bhopal/power-cuts` : `No planned cuts found. That does not mean there are none.\nPower off? Call 1912. Lists: ${SITE}/bhopal/power-cuts`;
}

export function news(rows) {
  const ok = rows.filter((x) => LABELS[x.verification] && !(x.topics || []).includes('crime_safety')), order = Object.keys(LABELS);
  // the strongest label, then an English headline if there is one, then the newest. A machine translation is never sent: it has turned "escaped unhurt" into "killed".
  const r = ok.sort((a, b) => order.indexOf(a.verification) - order.indexOf(b.verification) || (b.language === 'en') - (a.language === 'en') || Date.parse(b.sort_date) - Date.parse(a.sort_date))[0];
  return r ? `${r.title}\n${LABELS[r.verification]}. ${r.publisher}, ${at(r.sort_date)}\n${r.url}` : 'No Bhopal headline from the last 24 hours is confirmed by a second newsroom or an official source yet.';
}

export function fixit(rows, now) {
  const r = [...rows].sort((a, b) => a.metoo - b.metoo || (a.made_on < b.made_on ? 1 : -1))[0]; // the one with the fewest taps, then the newest
  if (!r) return `No open complaint right now. Report one: ${SITE}/report`;
  const days = Math.round((Date.parse(day(now)) - Date.parse(r.made_on)) / 864e5), place = [r.area, r.ward && `Ward ${r.ward}`, r.pin].filter(Boolean).join(', ');
  return `${PROBLEMS[r.need] || 'City problem'}, ${place}. Open ${days < 1 ? 'since today' : days === 1 ? 'for 1 day' : `for ${days} days`}, ${r.metoo} “me too” so far.\nLive nearby? Tap “me too”: ${SITE}/track/${r.code}`;
}

export async function pulse(read, now) {
  const since = day(now - 3 * 24 * H), part = (p, f) => p.then((rows) => f(rows, now)).catch(() => 'Could not be read just now.');
  const search = (q) => read('rpc/search_documents', { city: 'Bhopal', ...q });
  const [a, p, n, f] = await Promise.all([
    part(read('rpc/latest_air_quality', { city: 'Bhopal' }), air),
    part(search({ q: '"power cut"', date_from: since, lim: 50 }), power),
    part(Promise.all(Object.keys(LABELS).map((label) => search({ label, date_from: since, lim: 50 }))).then((r) => r.flat().filter((x) => now - Date.parse(x.sort_date) <= 24 * H)), news),
    part(read('public_complaints', { city: 'eq.bhopal', status: 'in.(registered,sent,escalated)', select: 'code,need,area,ward,pin,made_on,metoo', limit: 200 }), fixit),
  ]);
  return `*Bhopal Pulse* · ${IST({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(now))}\n\n*Air*\n${a}\n\n*Power*\n${p}\n\n*News*\n${n}\n\n*Open cases: can you help?*\n${f}\n\n${SITE}\n`;
}

export async function onRequestGet() {
  const read = async (path, params, again = true) => {
    const r = await fetch(`${DB}/rest/v1/${path}?${new URLSearchParams(params)}`, { headers: { apikey: KEY }, signal: AbortSignal.timeout(20000) });
    if (r.status >= 500 && again) return read(path, params, false);
    if (!r.ok) throw new Error(r.status);
    return r.json();
  };
  return new Response(await pulse(read, Date.now()), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } });
}
