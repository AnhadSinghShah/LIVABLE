// GET /track: open and fixed cases in Bhopal, with the order and the place chosen by plain links and a form. ?code= leads to the case.
import { X, page, place, read } from '../_site.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url), q = url.searchParams, hi = q.has('hi'), code = (q.get('code') || '').trim().toUpperCase();
  if (code) return Response.redirect(new URL(`/track/${encodeURIComponent(code)}${hi ? '?hi' : ''}`, url), 302);
  const at = (q.get('at') || '').trim(), where = place(at), newest = q.get('sort') === 'new';
  const [open, fixed] = await Promise.all([
    read(`public_complaints?city=eq.bhopal&status=neq.fixed${where}&order=made_on.${newest ? 'desc' : 'asc'},code.asc&limit=30`),
    read(`public_complaints?city=eq.bhopal&status=eq.fixed${where}&order=fixed_on.desc,code.asc&limit=9`)]);
  X.hi = hi;
  const parts = { tk: X.find(at) };
  if (open && open.ok && fixed && fixed.ok) parts.wkBody = X.board(open.data, fixed.data, { at: where ? at : '', newest, hi });
  return page(env, url, '/track', { parts, canon: '/track', hi });
}
