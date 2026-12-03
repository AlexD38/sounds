import { lookupFreesoundSound } from '../_freesound.js';

/** Vercel serverless proxy: GET /api/freesound/:id → sanitized sound metadata. */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const { status, body } = await lookupFreesoundSound(
    String(req.query.id ?? ''),
    process.env.FREESOUND_API_KEY
  );
  if (status === 200) {
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  }
  res.status(status).json(body);
}
