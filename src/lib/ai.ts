/**
 * Client for the planner's own /api functions. The secret keys stay on the server;
 * these just POST/GET and turn errors into friendly messages.
 */
export interface BoardImage {
  id: string; url: string; thumb: string; alt: string; width: number; height: number; query: string;
  credit: { name: string; link: string }; unsplashLink: string;
}
export interface BoardResult {
  title: string; palette: string[]; shotIdeas: string[]; outfitIdeas: string[]; places: string[];
  imageQueries: string[]; images: BoardImage[]; warnings: string[];
}
export type BoardSection = 'images' | 'palette' | 'shotIdeas' | 'outfitIdeas' | 'places';

export class ApiError extends Error {
  constructor(message: string, public code?: string) { super(message); }
}

async function call<T>(input: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(input, init);
  } catch {
    throw new ApiError('You seem to be offline. Try again when you’re connected 📶', 'offline');
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 404 && !data) throw new ApiError('The AI helper isn’t running here. Use `vercel dev` locally, or the deployed site.', 'no_api');
    throw new ApiError(data?.error ?? `Something went wrong (${r.status})`, data?.code);
  }
  return data as T;
}

export function moodboardAI(body: {
  mode: 'create' | 'add' | 'regenerate';
  section?: BoardSection;
  dream: string;
  transcripts: string[];
  current?: { title?: string; palette?: string[]; shotIdeas?: string[]; outfitIdeas?: string[]; places?: string[]; imageQueries?: string[] };
  excludeImageIds?: string[];
}) {
  return call<BoardResult>('/api/moodboard', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

export interface LinkPreview { url: string; title: string; description?: string; image?: string; favicon: string; hostname: string }

/** Title/description/image for a link. Never throws: falls back to the hostname. */
export async function linkPreview(url: string): Promise<LinkPreview> {
  const u = new URL(url);
  const fallback: LinkPreview = { url: u.href, title: u.hostname.replace(/^www\./, ''), hostname: u.hostname, favicon: `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=64` };
  try {
    return { ...fallback, ...(await call<LinkPreview>(`/api/link-preview?url=${encodeURIComponent(u.href)}`)) };
  } catch {
    return fallback;
  }
}

/** Make "goa-tourism.com" or "www.x.com/y" into a proper URL, or null */
export function normaliseUrl(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.hostname.includes('.') ? u.href : null;
  } catch {
    return null;
  }
}

export interface AssistantAction {
  type: string; title: string; date?: string; time?: string; endTime?: string;
  personType?: 'birthday' | 'anniversary' | 'other'; birthYear?: number; cycleAction?: 'start' | 'end';
  notes?: string; emoji?: string; priority?: 'low' | 'medium' | 'high'; dreamTitle?: string;
}

/** Ask Gemini (via /api/assistant) what you meant */
export function assistantAI(body: { text: string; now: string; timezone: string; dreams: string[] }) {
  return call<{ actions: AssistantAction[]; reply: string; model: string }>('/api/assistant', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}
