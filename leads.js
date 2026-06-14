import { kv } from '@vercel/kv';

export const config = { runtime: 'edge' };

export default async function handler(req) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };

  const secret = req.headers.get('x-admin-secret');
  if (secret !== process.env.ADMIN_SECRET) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors });
  }

  try {
    const emails = await kv.lrange('lead_emails', 0, -1);
    const leads  = await Promise.all(
      emails.map(async email => {
        const data = await kv.get(`lead:${email}`);
        return data ? (typeof data === 'string' ? JSON.parse(data) : data) : null;
      })
    );
    const sorted = leads
      .filter(Boolean)
      .sort((a, b) => new Date(b.last_search_at) - new Date(a.last_search_at));

    return Response.json(sorted, { headers: cors });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500, headers: cors });
  }
}
