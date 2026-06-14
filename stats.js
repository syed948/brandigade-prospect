import { kv } from '@vercel/kv';

export const config = { runtime: 'edge' };

export default async function handler(req) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };

  const secret = req.headers.get('x-admin-secret');
  if (secret !== process.env.ADMIN_SECRET) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors });
  }

  try {
    const searches = await kv.lrange('searches', 0, 999);
    const parsed   = searches.map(s => typeof s === 'string' ? JSON.parse(s) : s);

    const total_searches = parsed.length;
    const today          = new Date().toISOString().slice(0, 10);
    const today_count    = parsed.filter(s => s.timestamp?.startsWith(today)).length;

    // Count geographies
    const geoMap = {};
    parsed.forEach(s => {
      if (s.geography) geoMap[s.geography] = (geoMap[s.geography] || 0) + 1;
    });
    const top_geos = Object.entries(geoMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([geography, c]) => ({ geography, count: c }));

    // Count leads
    const leadEmails = await kv.lrange('lead_emails', 0, -1);
    const total_leads = leadEmails.length;

    return Response.json({ total_searches, total_leads, today: today_count, top_geos }, { headers: cors });

  } catch (err) {
    return Response.json({ error: err.message }, { status: 500, headers: cors });
  }
}
