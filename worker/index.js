// Easy Realty site Worker.
// Serves the static site (via the ASSETS binding) and handles POST /api/lead,
// which saves form submissions into the Cloudflare D1 database (binding: DB).
// No email is sent yet; leads are stored only.

const LIMITS = { name: 100, contact: 200, topic: 200, property_address: 300, price_range: 100, message: 3000 };
const SOURCES = new Set(['sell', 'contact']);

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const clean = (value, max) => (typeof value === 'string' ? value.replace(/\u0000/g, '').trim().slice(0, max) : '');

async function handleLead(request, env, url) {
  // Only accept posts coming from this site's own pages.
  const origin = request.headers.get('origin');
  if (origin) {
    let originHost = '';
    try { originHost = new URL(origin).host; } catch {}
    if (originHost !== url.host) return json({ ok: false, error: 'forbidden' }, 403);
  }
  if (!(request.headers.get('content-type') || '').includes('application/json')) {
    return json({ ok: false, error: 'bad_request' }, 415);
  }

  const raw = await request.text();
  if (raw.length > 12000) return json({ ok: false, error: 'too_large' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, error: 'bad_request' }, 400); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad_request' }, 400);

  // Hidden honeypot field: real people never fill it in, bots do. Pretend success, store nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') return json({ ok: true });

  const source = clean(body.source, 20);
  const lead = {
    name: clean(body.name, LIMITS.name),
    contact: clean(body.contact, LIMITS.contact),
    topic: clean(body.topic, LIMITS.topic),
    property_address: clean(body.property_address, LIMITS.property_address),
    price_range: clean(body.price_range, LIMITS.price_range),
    message: clean(body.message, LIMITS.message),
  };
  const digits = lead.contact.replace(/\D/g, '');
  if (!SOURCES.has(source) || !lead.name || !lead.contact || !(lead.contact.includes('@') || digits.length >= 7)) {
    return json({ ok: false, error: 'invalid' }, 400);
  }

  // Simple abuse guards: cap total volume and repeats from the same contact.
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS total, SUM(contact = ?1) AS same FROM leads WHERE created_at > datetime('now', '-10 minutes')`
  ).bind(lead.contact).first();
  if ((recent?.total ?? 0) >= 25 || (recent?.same ?? 0) >= 3) return json({ ok: false, error: 'rate_limited' }, 429);

  await env.DB.prepare(
    `INSERT INTO leads (source, name, contact, topic, property_address, price_range, message, user_agent)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
  ).bind(
    source, lead.name, lead.contact, lead.topic || null, lead.property_address || null,
    lead.price_range || null, lead.message || null, clean(request.headers.get('user-agent') || '', 300) || null
  ).run();

  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/lead') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
      try {
        return await handleLead(request, env, url);
      } catch (err) {
        console.error('lead error', err);
        return json({ ok: false, error: 'server' }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
