/**
 * GET /api/link-preview?url=https://...
 * Fetches a page server-side (browsers can't, because of CORS) and returns its
 * title, description, preview image and favicon from <meta> tags.
 * Many sites (Instagram, Pinterest) block bots; then we return the hostname + favicon only.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fail } from './_lib/http.js';

/** Refuse obviously internal addresses */
function isPublicHttpUrl(u: URL) {
  if (!['http:', 'https:'].includes(u.protocol)) return false;
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')) return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return false;
  if (h.startsWith('[') || h.includes(':')) return false; // raw IPv6
  return true;
}

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

function meta(html: string, keys: string[]): string | undefined {
  for (const k of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i');
    const m = html.match(re1) ?? html.match(re2);
    if (m?.[1]) return decode(m[1]);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const raw = String(req.query.url ?? '');
  let url: URL;
  try { url = new URL(raw); } catch { return fail(res, 400, 'That doesn’t look like a link'); }
  if (!isPublicHttpUrl(url)) return fail(res, 400, 'That link can’t be previewed');

  const favicon = `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=64`;
  const fallback = { url: url.href, title: url.hostname.replace(/^www\./, ''), favicon, hostname: url.hostname };

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PlannerLinkPreview/1.0)', Accept: 'text/html' },
    });
    clearTimeout(t);
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('html')) {
      res.setHeader('Cache-Control', 's-maxage=86400');
      return res.status(200).json(fallback);
    }
    // only read the start of the page: the <head> is all we need
    const html = (await r.text()).slice(0, 300_000);
    const title = meta(html, ['og:title', 'twitter:title']) ?? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '') ?? fallback.title;
    let image = meta(html, ['og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']);
    if (image) { try { image = new URL(image, r.url).href; } catch { image = undefined; } }
    const description = meta(html, ['og:description', 'description', 'twitter:description']);
    res.setHeader('Cache-Control', 's-maxage=86400');
    res.status(200).json({ ...fallback, title: title || fallback.title, description: description?.slice(0, 220), image });
  } catch {
    res.status(200).json(fallback);
  }
}
