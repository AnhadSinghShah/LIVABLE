// Shared by the pages the server writes: /track, /track/<code>, /find and the sitemap of cases. No route of its own.
import './_browser.js';
import '../frontend/nearme-services.js';
import '../frontend/nearme-needs.js';
import '../frontend/channels.js';
import '../frontend/zones.js';
import '../frontend/civic.js';
import '../frontend/ladder.js';
import '../frontend/case.js';

export const X = globalThis.LIVABLE_CIVIC, CASE = globalThis.LIVABLE_CASE, SITE = 'https://livable.today';
const C = globalThis.LIVABLE_CONFIG;

// a public read, or null when the database does not answer in time: every page then keeps what is written in it. keep: seconds one answer may serve everybody
export async function read(path, body, keep = 0, again = !body) { // a read is asked twice; a write never is
  const cache = keep && globalThis.caches && caches.default, key = `${SITE}/_read/${path}`;
  try {
    const had = cache && await cache.match(key);
    if (had) return { ok: true, data: await had.json() };
    const r = await fetch(`${C.supabaseUrl}/rest/v1/${path}`, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(4000), headers: { apikey: C.supabaseAnonKey, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    const data = await r.json();
    if (cache && r.ok) await cache.put(key, new Response(JSON.stringify(data), { headers: { 'Cache-Control': `max-age=${keep}` } }));
    if (r.status >= 500 && again) return read(path, body, keep, false);
    return { ok: r.ok, data };
  } catch (e) {
    return again ? read(path, body, keep, false) : null;
  }
}

// "462016" or "45" as a filter on the public cases, or nothing
export const place = (at) => /^\d{6}$/.test(at) ? `&pin=eq.${at}` : /^\d{1,2}$/.test(at) ? `&ward=eq.${+at}` : '';

// a page of the site as text, with new contents in some of its elements: parts = {id: html}. Contents must be safe HTML already.
export async function page(env, url, path, { list = true, status = 200, parts = {}, title, desc, canon, image, index = true, hi = false } = {}) {
  const r = await env.ASSETS.fetch(new Request(new URL(path, url)));
  let s = await r.text();
  const attr = (v) => X.esc(X.plain(v)), put = (re, v) => { s = s.replace(re, (_, a) => `${a}${attr(v)}"`); };
  for (const [id, html] of Object.entries(parts)) s = s.replace(new RegExp(`(<(\\w+)[^>]*\\bid="${id}"[^>]*>)(?:<!--in-->[\\s\\S]*?<!--/in-->|[^<]*)(?=</\\2>)`), (_, open) => open.replace(/ data-hi="[^"]*"/, '') + html); // the new words are in the page's language already
  if (title) { s = s.replace(/<title>[^<]*/, `<title>${attr(title)}`); put(/(property="og:title" content=")[^"]*"/, title); }
  if (desc) { put(/(name="description" content=")[^"]*"/, desc); put(/(property="og:description" content=")[^"]*"/, desc); }
  if (canon) { put(/(property="og:url" content=")[^"]*"/, SITE + canon); put(/(rel="canonical" href=")[^"]*"/, SITE + canon); }
  if (image) { put(/(property="og:image" content=")[^"]*"/, image); put(/(property="og:image:alt" content=")[^"]*"/, title); }
  if (!list) s = s.replace(/ <section id="working"[\s\S]*?<\/section>\n/, '');
  if (!index) s = s.replace('</head>', '<meta name="robots" content="noindex">\n</head>');
  if (hi) s = s.replace('<html lang="en">', '<html lang="hi">').replace(/<([a-z0-9]+)([^>]*?) data-hi="([^"]*)"([^>]*)>([^<]*)</g, (_, tag, a, h, b, en) => `<${tag}${a} data-en="${en}"${b} lang="hi">${h}<`);
  const headers = new Headers(r.headers);
  for (const h of ['etag', 'content-length', 'last-modified']) headers.delete(h);
  return new Response(s, { status, headers });
}
