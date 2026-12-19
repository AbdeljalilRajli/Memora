// Sends an email when a row is inserted into public.contact_messages.
// It is meant to be called only by a Supabase Database Webhook, never from a browser.
//
// Required secrets (supabase secrets set NAME=value):
//   RESEND_API_KEY        Resend API key
//   WEBHOOK_SECRET        long random string; add it to the webhook as the header x-webhook-secret
//   CONTACT_TO            inbox that receives the messages
//   CONTACT_FROM          verified sender, e.g. "Memora <contact@yourdomain.com>"
//
// Deploy: supabase functions deploy send-contact-email --no-verify-jwt

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('WEBHOOK_SECRET') ?? '';
const CONTACT_TO = Deno.env.get('CONTACT_TO') ?? '';
const CONTACT_FROM = Deno.env.get('CONTACT_FROM') ?? 'Memora <onboarding@resend.dev>';

const MAX_MESSAGE = 5000;
const EMAIL_RE = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,24}$/i;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Constant-time comparison so the secret cannot be guessed byte by byte from timing.
function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  if (!WEBHOOK_SECRET || !safeEqual(req.headers.get('x-webhook-secret') ?? '', WEBHOOK_SECRET)) {
    return json(401, { error: 'Unauthorized' });
  }
  if (!RESEND_API_KEY || !CONTACT_TO) {
    console.error('send-contact-email: missing RESEND_API_KEY or CONTACT_TO');
    return json(500, { error: 'Server configuration error' });
  }

  let payload: { type?: string; table?: string; record?: { email?: unknown; message?: unknown } };
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  if (payload.type !== 'INSERT' || payload.table !== 'contact_messages' || !payload.record) {
    return json(400, { error: 'Unexpected payload' });
  }

  const email = String(payload.record.email ?? '').trim();
  const message = String(payload.record.message ?? '').trim().slice(0, MAX_MESSAGE);
  if (!EMAIL_RE.test(email) || !message) return json(400, { error: 'Invalid email or message' });

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${RESEND_API_KEY}` },
    body: JSON.stringify({
      from: CONTACT_FROM,
      to: CONTACT_TO,
      reply_to: email,
      subject: 'New message from the Memora contact form',
      text: `From: ${email}\n\n${message}`,
      html: `<p><strong>From:</strong> ${escapeHtml(email)}</p><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`,
    }),
  });

  if (!res.ok) {
    console.error('send-contact-email: Resend error', res.status, await res.text());
    return json(502, { error: 'Email provider error' });
  }
  return json(200, { ok: true });
});
