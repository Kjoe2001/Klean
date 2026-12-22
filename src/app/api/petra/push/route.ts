import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

/**
 * Phone alerts for the Petra tracker's BDM (Web Push, RFC 8291 / RFC 8292).
 * Called by the database (petra_tracker.wa_send) with the shared secret, or by a signed-in
 * BDM with their session token to send a test alert to their own phones.
 * Keys and the secret live in petra_tracker.notify_settings, readable only with the service role.
 */
export const runtime = 'nodejs';

const SUPABASE_URL = 'https://mjjgedhinugcismeenve.supabase.co';
const SUPABASE_KEY = 'sb_publishable_AHRbmn87KhU5wb6yBkwB1g_asYDA6kI';
const TITLES: Record<string, string> = { signin: 'Sign-in', report: 'Report sent', daily: 'Daily summary', test: 'Test alert', chat: 'New message', reminder: 'Reminder: send your report', checkin: 'Office check-in', checkin_due: 'Check in at the office', weekly: 'Weekly report' };

const json = (status: number, body: unknown) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const b64u = (b: Buffer) => b.toString('base64url');
const unb64u = (s: string) => Buffer.from(s, 'base64url');
const hmac = (key: Buffer, data: Buffer) => crypto.createHmac('sha256', key).update(data).digest();

type Settings = { push_secret: string; vapid_public: string; vapid_d: string; vapid_x: string; vapid_y: string };
type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

function vapidHeader(endpoint: string, s: Settings) {
  const aud = new URL(endpoint).origin;
  const head = b64u(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(Buffer.from(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://www.zelvoo.app' })));
  const key = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: s.vapid_d, x: s.vapid_x, y: s.vapid_y }, format: 'jwk' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${s.vapid_public}`;
}

// aes128gcm content encoding for one push message (RFC 8291).
function encrypt(sub: Sub, payload: Buffer) {
  const uaPublic = unb64u(sub.keys.p256dh), authSecret = unb64u(sub.keys.auth);
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey(), shared = ecdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);
  const prkKey = hmac(authSecret, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([payload, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

async function memberEmail(token: string): Promise<string | null> {
  const ur = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  if (!ur.ok) return null;
  const email = String((await ur.json()).email || '').toLowerCase();
  const mr = await fetch(`${SUPABASE_URL}/rest/v1/members?select=role,status&email=eq.${encodeURIComponent(email)}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Accept-Profile': 'petra_tracker' },
  });
  if (!mr.ok) return null;
  const [m] = await mr.json();
  return m && m.status === 'Active' ? email : null;
}

export async function POST(req: NextRequest) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return json(503, { error: 'Alerts are not available right now.' });
  const admin = createClient(SUPABASE_URL, serviceKey, { auth: { persistSession: false, autoRefreshToken: false }, db: { schema: 'petra_tracker' } });
  const { data: s } = await admin.from('notify_settings').select('push_secret,vapid_public,vapid_d,vapid_x,vapid_y').eq('id', 1).maybeSingle<Settings>();
  if (!s?.vapid_d) return json(503, { error: 'Alerts are not set up.' });

  let body: { kind?: unknown; body?: unknown; to?: unknown };
  try { body = await req.json(); } catch { return json(400, { error: 'Bad request.' }); }

  // Either the database (shared secret) or a signed-in BDM sending a test to their own phones.
  const secret = req.headers.get('x-petra-secret') || '';
  let onlyEmail: string | null = null, kind = String(body.kind || ''), text = String(body.body || '');
  const okSecret = secret.length === s.push_secret.length && crypto.timingSafeEqual(Buffer.from(secret), Buffer.from(s.push_secret));
  if (!okSecret) {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    onlyEmail = token ? await memberEmail(token).catch(() => null) : null;
    if (!onlyEmail) return json(401, { error: 'Not allowed.' });
    kind = 'test'; text = 'Alerts are on for this device.';
  }
  if (!text || text.length > 3500) return json(400, { error: 'Missing or too long.' });

  // Who gets it: the caller (test), the listed people (chat), or else the BDMs (team alerts).
  let to: string[];
  if (onlyEmail) to = [onlyEmail];
  else if (Array.isArray(body.to) && body.to.length) to = body.to.map(e => String(e).toLowerCase()).slice(0, 100);
  else {
    const { data: bdms } = await admin.from('members').select('email').eq('role', 'bdm').eq('status', 'Active');
    to = (bdms || []).map((m: { email: string }) => m.email);
  }
  if (!to.length) return json(200, { sent: 0 });
  const q = admin.from('push_subs').select('endpoint,sub,email').in('email', to);
  const { data: subs } = await q;
  if (!subs?.length) return json(200, { sent: 0, note: 'No phone has turned on alerts.' });

  const payload = Buffer.from(JSON.stringify({
    title: `Tracker Homes Unit · ${TITLES[kind] || 'Alert'}`,
    body: text.replace(/\*/g, '').slice(0, 1800),
    tag: kind === 'reminder' || kind === 'checkin_due' ? kind : kind === 'signin' || kind === 'test' || kind === 'chat' ? undefined : `${kind}-${Date.now()}`,
    url: kind === 'chat' ? '/tracker#chat' : kind === 'reminder' || kind === 'checkin_due' ? '/tracker#day' : kind === 'checkin' ? '/tracker#team' : kind === 'weekly' ? '/tracker#weekly' : '/tracker',
  }));
  let sent = 0;
  const gone: string[] = [];
  await Promise.all(subs.map(async ({ endpoint, sub }: { endpoint: string; sub: Sub }) => {
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: vapidHeader(endpoint, s), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' },
        body: encrypt(sub, payload),
      });
      if (r.status === 404 || r.status === 410) gone.push(endpoint); else if (r.ok) sent++;
      else console.error('push failed', r.status, await r.text().catch(() => ''));
    } catch (e) { console.error('push error', e); }
  }));
  if (gone.length) await admin.from('push_subs').delete().in('endpoint', gone);
  return json(200, { sent, removed: gone.length });
}
