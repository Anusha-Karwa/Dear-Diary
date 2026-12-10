import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * GET /api/health: tells the app which server-side keys are configured
 * (never the keys themselves).
 */
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({
    ok: true,
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    unsplash: Boolean(process.env.UNSPLASH_ACCESS_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    database: Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL),
  });
}
