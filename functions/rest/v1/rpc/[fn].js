// GET /rest/v1/rpc/<name>?...: the website's public reads, kept for 90 seconds (city brief) or 5 minutes (other reads) in Cloudflare's cache so that many visitors make one database call.
// Only the read functions below, only GET. Complaints and counts that a tap changes are not here: they go straight to the database.
const DB = 'https://zmpjzdvcmwggvpdovdzw.supabase.co/rest/v1/rpc/'; // the same address as supabaseUrl in frontend/config.js (tested)
const READS = new Set(['search_documents', 'latest_air_quality', 'air_quality_series', 'crime_news_days', 'story_details', 'search_similar', 'search_archive', 'archive_coverage', 'public_corrections']);
const say = (body, status, cache) => new Response(body, { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } });

export async function onRequestGet({ request, params, waitUntil }) {
  if (!READS.has(params.fn)) return say('{"message":"not found"}', 404, 'no-store');
  const url = new URL(request.url), cache = caches.default, key = new Request(url);
  const kept = await cache.match(key);
  if (kept) return kept;
  // the last good answer, up to a day old: every row carries its own date, so an old one cannot pass for new
  const last = new Request(`${url.origin}/_last${url.pathname}${url.search}`), old = async () => {
    const o = await cache.match(last);
    return o && say(await o.text(), 200, 'no-store');
  };
  let r;
  try {
    r = await fetch(DB + params.fn + url.search, { headers: { apikey: request.headers.get('apikey') || '', Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
  } catch (e) {
    return (await old()) || say('{"message":"the database did not answer"}', 504, 'no-store');
  }
  // a failed read is never kept, so it cannot be shown as an answer later
  if (!r.ok) return (r.status >= 500 || r.status === 429) && (await old()) || say(await r.text(), r.status, 'no-store');
  // Only the shared first page of the city brief needs a short lifetime.
  const q = url.searchParams;
  const brief = params.fn === 'search_documents' && q.get('lim') === '100' && q.has('city') &&
    q.has('date_from') && [...q.keys()].every(k => ['city', 'date_from', 'lim'].includes(k));
  const out = say(await r.text(), 200, brief
    ? 'public, max-age=30, s-maxage=90, stale-while-revalidate=30'
    : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  waitUntil(Promise.all([cache.put(key, out.clone()), out.clone().text().then((t) => cache.put(last, say(t, 200, 'public, max-age=86400')))]));
  return out;
}
