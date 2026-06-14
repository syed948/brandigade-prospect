import { kv } from '@vercel/kv';

export const config = { runtime: 'edge' };

export default async function handler(req) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };

  const secret = req.headers.get('x-admin-secret');
  if (secret !== process.env.ADMIN_SECRET) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors });
  }

  try {
    const raw    = await kv.lrange('searches', 0, 499);
    const parsed = raw.map(s => typeof s === 'string' ? JSON.parse(s) : s);
    return Response.json(parsed, { headers: cors });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500, headers: cors });
  }
}
