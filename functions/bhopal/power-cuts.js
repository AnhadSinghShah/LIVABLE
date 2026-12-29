// GET /bhopal/power-cuts, and /hi/bhopal/power-cuts in Hindi (functions/hi/bhopal/power-cuts.js): the page with today's and tomorrow's lists already in it, and today's date in its title when a list for today was found.
// The page in the repository only says that the lists load; search engines and WhatsApp read it that way. If the lists do not come within 3 seconds, that page is sent and power-cuts.js tries again.
import '../../frontend/power-cuts.js'; // cuts.query() and cuts.show()
import { KEY } from '../pulse.js';
import { onRequestGet as read } from '../rest/v1/rpc/[fn].js'; // kept for 5 minutes, with the reads of every visitor

export async function onRequestGet({ request, next, waitUntil }) {
  const page = await next(new Request(request.url)); // without the visitor's If-None-Match: a "not modified" would keep yesterday's lists on the phone
  const spare = page.clone(), now = Date.now();
  try {
    const url = new URL('/rest/v1/rpc/search_documents', request.url);
    url.search = new URLSearchParams(globalThis.cuts.query(now));
    const late = new Promise((_, no) => setTimeout(no, 3000, new Error('late')));
    const r = await Promise.race([read({ request: new Request(url, { headers: { apikey: KEY } }), params: { fn: 'search_documents' }, waitUntil }), late]);
    if (!page.ok || !r.ok) return spare;
    const hi = new URL(request.url).pathname.startsWith('/hi/');
    const { any, html } = globalThis.cuts.show(await r.json(), now, hi), date = new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long' }).format(now);
    let text = (await page.text()).replace(/(<div id="cuts"[^>]*>).*?<\/div>/s, (_, open) => `${open}${html}</div>`);
    if (any) text = text.replaceAll('Bhopal power cut today and tomorrow:', `Bhopal power cut today, ${date}:`).replaceAll('भोपाल बिजली कटौती आज और कल:', `भोपाल बिजली कटौती आज, ${date}:`);
    const headers = new Headers(page.headers);
    for (const h of ['etag', 'content-length', 'last-modified']) headers.delete(h);
    return new Response(text, { status: 200, headers });
  } catch (e) {
    return spare;
  }
}
