/**
 * Unsplash search (server-side, key stays here).
 * Unsplash's API guidelines ask for photographer credit with links that carry
 * utm_source/utm_medium, and for photos to be shown from their own URLs (hotlinked).
 */
const APP = 'my_2027_planner';
const utm = (url: string) => `${url}${url.includes('?') ? '&' : '?'}utm_source=${APP}&utm_medium=referral`;

export interface BoardImage {
  id: string;
  url: string; // regular size, for the board
  thumb: string;
  alt: string;
  width: number;
  height: number;
  query: string;
  credit: { name: string; link: string };
  unsplashLink: string;
}

interface UnsplashPhoto {
  id: string;
  width: number;
  height: number;
  alt_description: string | null;
  description: string | null;
  urls: { regular: string; small: string };
  links: { html: string };
  user: { name: string; links: { html: string } };
}

/** One photo for a search query, skipping ids already on the board */
export async function searchPhoto(query: string, exclude: Set<string>, page = 1): Promise<BoardImage | null> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return null;
  const url = new URL('https://api.unsplash.com/search/photos');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', '10');
  url.searchParams.set('page', String(page));
  url.searchParams.set('content_filter', 'high');
  const r = await fetch(url, { headers: { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' } });
  if (!r.ok) throw new Error(`Unsplash ${r.status}`);
  const data = (await r.json()) as { results: UnsplashPhoto[] };
  const fresh = data.results.filter((p) => !exclude.has(p.id));
  if (!fresh.length) return null;
  // a little randomness so "regenerate" gives new photos
  const p = fresh[Math.floor(Math.random() * Math.min(fresh.length, 5))];
  exclude.add(p.id);
  return {
    id: p.id,
    url: p.urls.regular,
    thumb: p.urls.small,
    alt: p.alt_description ?? p.description ?? query,
    width: p.width,
    height: p.height,
    query,
    credit: { name: p.user.name, link: utm(p.user.links.html) },
    unsplashLink: utm('https://unsplash.com'),
  };
}
