import type { VercelRequest, VercelResponse } from '@vercel/node';

/** Send a JSON error the app can show as a friendly message */
export function fail(res: VercelResponse, status: number, message: string, code?: string) {
  res.status(status).json({ error: message, code });
}

/** Read a JSON body whether or not Vercel already parsed it */
export function jsonBody<T>(req: VercelRequest): T | null {
  try {
    if (typeof req.body === 'string') return JSON.parse(req.body) as T;
    return (req.body ?? null) as T | null;
  } catch {
    return null;
  }
}
