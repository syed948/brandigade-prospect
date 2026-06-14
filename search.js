import { kv } from '@vercel/kv';

export const config = { runtime: 'edge' };

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    });
  }

  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  };

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400, headers: cors });
  }

  const {
    product_name, product_desc, geography,
    employee_range, industry, count,
    email, company_name, session_id
  } = body;

  if (!product_name || !product_desc) {
    return Response.json({ error: 'Product name and description are required.' }, { status: 400, headers: cors });
  }

  const GROQ_API_KEY = process.env.GROQ_API_KEY;
  if (!GROQ_API_KEY) {
    return Response.json({ error: 'Server not configured — GROQ_API_KEY missing.' }, { status: 500, headers: cors });
  }

  const numCount = Math.min(parseInt(count) || 10, 25);
  const indLine  = industry ? `Industry focus: ${industry}` : 'Industry: any B2B vertical where this product fits';

  const systemMsg = 'You are a B2B sales intelligence analyst. Respond with a raw JSON array only — no markdown, no backticks, no explanation. Just the array starting with [ and ending with ].';

  const userMsg = `Find ${numCount} real prospect companies for this product.

Product: ${product_name}
Description: ${product_desc}
Geography: ${geography || 'North America'}
Company size: ${employee_range || '50–200 employees'}
${indLine}

Return a JSON array of exactly ${numCount} objects. Each must have:
- name: real company name (string)
- location: city, country (string)
- employees: estimated headcount e.g. "120" or "50–200" (string)
- industry: specific vertical e.g. "B2B SaaS", "precision manufacturing" (string)
- heat: exactly "Hot", "Warm", or "Cool" (string)
- intent_signal: 2–3 sentences with specific observable signals — funding rounds, hiring surges, expansion, new launches, leadership changes (string)

Heat: Hot = strong immediate need, Warm = near-term fit, Cool = longer cycle.
Respond with ONLY the raw JSON array.`;

  try {
    const groqResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.6,
        max_tokens: 4096,
        messages: [
          { role: 'system', content: systemMsg },
          { role: 'user',   content: userMsg   }
        ]
      })
    });

    if (!groqResp.ok) {
      const e = await groqResp.json().catch(() => ({}));
      throw new Error(e?.error?.message || `Groq error ${groqResp.status}`);
    }

    const groqData = await groqResp.json();
    let raw = groqData?.choices?.[0]?.message?.content || '';
    raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();

    const start = raw.indexOf('[');
    const end   = raw.lastIndexOf(']');
    if (start === -1 || end === -1) throw new Error('Unexpected AI response format. Please try again.');

    const companies = JSON.parse(raw.slice(start, end + 1));
    if (!Array.isArray(companies) || !companies.length) throw new Error('No results returned. Please try again.');

    // Save to KV store
    try {
      const sid       = session_id || crypto.randomUUID();
      const timestamp = new Date().toISOString();

      const searchRecord = {
        id: sid,
        timestamp,
        email:          email || '',
        company_name:   company_name || '',
        product_name,
        product_desc,
        geography:      geography || '',
        employee_range: employee_range || '',
        industry:       industry || '',
        count:          numCount,
        result_count:   companies.length
      };

      // Save search
      await kv.lpush('searches', JSON.stringify(searchRecord));
      await kv.ltrim('searches', 0, 999); // keep last 1000

      // Upsert lead
      if (email) {
        const leadKey  = `lead:${email}`;
        const existing = await kv.get(leadKey);
        if (existing) {
          const parsed = typeof existing === 'string' ? JSON.parse(existing) : existing;
          await kv.set(leadKey, JSON.stringify({
            ...parsed,
            last_search_at:  timestamp,
            total_searches:  (parsed.total_searches || 1) + 1,
            product_name
          }));
        } else {
          await kv.set(leadKey, JSON.stringify({
            email,
            company_name:    company_name || '',
            product_name,
            first_search_at: timestamp,
            last_search_at:  timestamp,
            total_searches:  1
          }));
          await kv.lpush('lead_emails', email);
        }
      }
    } catch (kvErr) {
      // KV errors should not fail the user response
      console.error('KV error:', kvErr.message);
    }

    return Response.json({ companies }, { headers: cors });

  } catch (err) {
    console.error('Search error:', err.message);
    return Response.json({ error: err.message }, { status: 500, headers: cors });
  }
}
