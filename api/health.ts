import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * GET /api/health: tells the app which server-side keys are configured
 * (never the keys themselves). /api/moodboard and /api/link-preview arrive in stage 4.
 */
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({
    ok: true,
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    unsplash: Boolean(process.env.UNSPLASH_ACCESS_KEY),
  });
}
