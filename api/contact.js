/**
 * POST /api/contact  — sends a portfolio enquiry to your inbox via Resend.
 * GET  /api/contact  — tells the page whether the form should be shown.
 *
 * Environment variables (Vercel → Project → Settings → Environment Variables):
 *   RESEND_API_KEY   required  API key from https://resend.com
 *   CONTACT_TO       required  where enquiries go, e.g. vedanshsri007@gmail.com
 *   CONTACT_FROM     optional  verified sender, e.g. "Portfolio <hello@ved-designs.tech>"
 *                              (defaults to Resend's test sender, which only delivers to your own Resend account email)
 *
 * Without the required variables the endpoint reports { enabled: false } and the page keeps the form hidden.
 */

const ALLOWED_HOSTS = ['www.ved-designs.tech', 'ved-designs.tech', 'localhost'];
const LIMIT = { windowMs: 10 * 60 * 1000, max: 5 };
const hits = new Map(); // best-effort, per warm instance

const json = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

function allowedOrigin(req) {
  const src = req.headers.origin || req.headers.referer;
  if (!src) return false;
  try {
    const host = new URL(src).hostname;
    return ALLOWED_HOSTS.includes(host) || host.endsWith('.vercel.app');
  } catch (_) { return false; }
}

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < LIMIT.windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > LIMIT.max;
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw Object.assign(new Error('too large'), { status: 413 }); }
  return JSON.parse(raw || '{}');
}

module.exports = async function handler(req, res) {
  const configured = Boolean(process.env.RESEND_API_KEY && process.env.CONTACT_TO);

  if (req.method === 'GET') return json(res, 200, { enabled: configured });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return json(res, 405, { error: 'Method not allowed.' }); }
  if (!configured) return json(res, 503, { error: 'The contact form is not switched on yet.' });
  if (!allowedOrigin(req)) return json(res, 403, { error: 'Requests from this site only.' });
  if (!String(req.headers['content-type'] || '').includes('application/json')) return json(res, 415, { error: 'Send JSON.' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) return json(res, 429, { error: 'Too many messages. Please try again in a few minutes.' });

  let body;
  try { body = await readBody(req); }
  catch (err) { return json(res, err.status || 400, { error: err.status === 413 ? 'Message too long.' : 'Could not read the message.' }); }

  // bots: honeypot filled in, or submitted faster than a person can type
  if (clean(body.company, 200) || Number(body.t) < 3000) return json(res, 200, { ok: true });

  const name = clean(body.name, 80);
  const email = clean(body.email, 120);
  const message = clean(body.message, 2000);
  if (!name) return json(res, 400, { error: 'Please add your name.' });
  if (!EMAIL.test(email)) return json(res, 400, { error: 'Please check your email address.' });
  if (message.length < 10) return json(res, 400, { error: 'Please write a little more about the role or project.' });

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'Portfolio <onboarding@resend.dev>',
        to: [process.env.CONTACT_TO],
        reply_to: email,
        subject: `Portfolio enquiry from ${name}`,
        text: `${message}\n\n— ${name} <${email}>\nSent from www.ved-designs.tech`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      console.error('[contact] resend error', r.status, await r.text().catch(() => ''));
      return json(res, 502, { error: 'The message could not be delivered right now.' });
    }
    return json(res, 200, { ok: true });
  } catch (err) {
    console.error('[contact] send failed', err);
    return json(res, 502, { error: 'The message could not be delivered right now.' });
  }
};
