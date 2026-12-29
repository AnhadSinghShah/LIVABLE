// GET /sitemap-cases.xml: every public case, for search engines. robots.txt names it beside sitemap.xml.
import { SITE, read } from './_site.js';

export async function onRequestGet() {
  const r = await read('public_complaints?select=code,made_on,fixed_on&order=made_on.desc&limit=5000');
  if (!r || !r.ok) return new Response('Try again later', { status: 503 });
  const rows = r.data.map((c) => `<url><loc>${SITE}/track/${c.code}</loc><lastmod>${c.fixed_on || c.made_on}</lastmod></url>\n`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
