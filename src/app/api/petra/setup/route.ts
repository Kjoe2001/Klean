import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/**
 * First-time account setup for the Petra daily activity tracker (public/petra).
 * A person on the Petra team list (petra_tracker.members) who has no login yet
 * enters their name (for example ama.mensah) and chooses a password; this creates their login.
 * Each name can be set up once: after that, only a password reset (by Zelvoo) changes it.
 */
export const runtime = 'nodejs';

const SUPABASE_URL = 'https://mjjgedhinugcismeenve.supabase.co';
const LOGIN_DOMAIN = 'petra.zelvoo.app';
const NAME_RE = /^[a-z0-9]+(?:[.\-][a-z0-9]+)*$/;

const json = (status: number, body: unknown) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return json(503, { error: 'Account setup is not available right now.' });

  let body: { username?: unknown; password?: unknown };
  try { body = await req.json(); } catch { return json(400, { error: 'Bad request.' }); }
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!username || username.length > 60 || !NAME_RE.test(username))
    return json(400, { error: 'Enter your name as it was given to you, for example ama.mensah.' });
  if (password.length < 8 || password.length > 72)
    return json(400, { error: 'Use a password of 8 to 72 characters.' });

  const email = `${username}@${LOGIN_DOMAIN}`;
  const admin = createClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: 'petra_tracker' },
  });

  const { data: member, error: mErr } = await admin
    .from('members').select('name,status').eq('email', email).maybeSingle();
  if (mErr) return json(502, { error: 'Could not reach the tracker. Try again shortly.' });
  if (!member || member.status !== 'Active')
    return json(404, { error: 'That name isn’t on the Tracker Homes Unit team list. Check the spelling (for example ama.mensah), or ask your BDM.' });

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: member.name, app: 'petra_tracker' },
  });
  if (error) {
    if (/already|exists|registered/i.test(error.message))
      return json(409, { error: 'This name already has a password. Sign in instead. If you’ve forgotten it, ask your BDM to reset it.' });
    if (/password/i.test(error.message)) return json(400, { error: error.message });
    return json(502, { error: 'Could not create your account. Try again shortly.' });
  }
  return json(200, { ok: true });
}
