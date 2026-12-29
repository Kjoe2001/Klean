import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

/**
 * Password reset for Tracker Homes Unit (public/tracker), done by the BDM.
 * The BDM sends their session token and the team member's email. The server checks that the caller is an
 * active BDM, gives the member a new one-time starting password and returns it once, so the BDM can pass it on.
 * At their next sign-in the member must choose their own password (user_metadata.must_set_password).
 * Someone on the team list with no login yet gets one created the same way.
 */
export const runtime = 'nodejs';

const SUPABASE_URL = 'https://mjjgedhinugcismeenve.supabase.co';
const LOGIN_DOMAIN = 'petra.zelvoo.app';

const json = (status: number, body: unknown) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Easy to read out or type on a phone: no 0/O, 1/l/I.
function tempPassword() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ', D = '23456789', pick = (s: string) => s[crypto.randomInt(s.length)];
  const part = (n: number, s: string) => Array.from({ length: n }, () => pick(s)).join('');
  return `Home-${part(4, A)}-${part(4, D)}`;
}

export async function POST(req: NextRequest) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return json(503, { error: 'Password reset is not available right now.' });
  const admin = createClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: 'petra_tracker' },
  });

  // Only a signed-in, active BDM may reset passwords.
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Sign in again.' });
  const { data: who } = await admin.auth.getUser(token);
  const me = String(who?.user?.email || '').toLowerCase();
  if (!me) return json(401, { error: 'Sign in again.' });
  const { data: caller } = await admin.from('members').select('role,status').eq('email', me).maybeSingle();
  if (!caller || caller.status !== 'Active' || caller.role !== 'bdm')
    return json(403, { error: 'Only the BDM can reset passwords.' });

  let body: { email?: unknown };
  try { body = await req.json(); } catch { return json(400, { error: 'Bad request.' }); }
  const email = String(body.email || '').trim().toLowerCase();
  if (!email.endsWith('@' + LOGIN_DOMAIN) || email.length > 120) return json(400, { error: 'Choose a team member.' });
  if (email === me) return json(400, { error: 'To change your own password, use Change password at the top.' });

  const { data: member } = await admin.from('members').select('name,status').eq('email', email).maybeSingle();
  if (!member) return json(404, { error: 'That person isn’t on the team list.' });
  if (member.status !== 'Active') return json(400, { error: `${member.name} is not active on the team list.` });

  // Find their login (the team is small, so one page covers it).
  type Login = { id: string; email?: string; user_metadata?: Record<string, unknown> };
  let user: Login | undefined;
  for (let page = 1; page <= 5 && !user; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return json(502, { error: 'Could not reach the login service. Try again shortly.' });
    const list = data.users as Login[];
    user = list.find(u => String(u.email || '').toLowerCase() === email);
    if (list.length < 1000) break;
  }

  const password = tempPassword();
  if (user) {
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      password,
      user_metadata: { ...(user.user_metadata || {}), must_set_password: true },
    });
    if (error) return json(502, { error: 'Could not reset the password. Try again shortly.' });
  } else {
    const { error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { full_name: member.name, app: 'petra_tracker', must_set_password: true },
    });
    if (error) return json(502, { error: 'Could not create the login. Try again shortly.' });
  }
  console.log('tracker password reset', { by: me, for: email, created: !user });
  return json(200, { ok: true, name: member.name, username: email.split('@')[0], password, created: !user });
}
