import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

/**
 * AI Brain for the Access Bank Brand Studio (public/access-bank).
 * The studio sends its planning prompt; Claude answers with a JSON array of plan items.
 * Only signed-in, active members of the access_studio workspace with a planning role may call it.
 * The Anthropic key stays on the server.
 */
export const maxDuration = 300;
export const runtime = 'nodejs';

// The studio's own Supabase project and publishable key (public by design; RLS protects the data).
const SUPABASE_URL = 'https://mjjgedhinugcismeenve.supabase.co';
const SUPABASE_KEY = 'sb_publishable_AHRbmn87KhU5wb6yBkwB1g_asYDA6kI';
const PLANNING_ROLES = ['admin', 'brand', 'media'];

const json = (status: number, body: unknown) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function memberRole(token: string): Promise<string | null> {
  const ur = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  if (!ur.ok) return null;
  const user = await ur.json();
  const email = String(user.email || user.user_metadata?.email || '').toLowerCase();
  if (!email) return null;
  const mr = await fetch(`${SUPABASE_URL}/rest/v1/members?select=role,status&email=eq.${encodeURIComponent(email)}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Accept-Profile': 'access_studio' },
  });
  if (!mr.ok) return null;
  const [m] = await mr.json();
  return m && m.status === 'Active' ? String(m.role) : null;
}

export async function POST(req: NextRequest) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json(503, { error: 'AI is not configured on the server' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Sign in first' });
  const role = await memberRole(token).catch(() => null);
  if (!role) return json(401, { error: 'Session expired or not a workspace member' });
  if (!PLANNING_ROLES.includes(role)) return json(403, { error: 'Your role cannot use the AI Brain' });

  let body: { prompt?: unknown };
  try { body = await req.json(); } catch { return json(400, { error: 'Bad JSON' }); }
  const prompt = String(body.prompt || '');
  if (!prompt || prompt.length > 30000) return json(400, { error: 'Prompt missing or too long' });

  const client = new Anthropic({ apiKey: key });
  try {
    const msg = await client.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      system: 'You are the AI Brain of a bank\'s brand studio. You plan social media content. Answer with only the JSON array the user asks for: no code fences, no text before or after it.',
      messages: [{ role: 'user', content: prompt }],
    });
    if ((msg.stop_reason as string) === 'refusal') return json(502, { error: 'The AI declined this request' });
    const text = msg.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    const start = text.indexOf('['), end = text.lastIndexOf(']');
    if (start < 0 || end <= start) return json(502, { error: 'No plan in the answer' });
    const plan = text.slice(start, end + 1);
    JSON.parse(plan); // must be valid before the studio gets it
    return json(200, { text: plan });
  } catch (e: any) {
    console.error('access-bank ai-plan', e?.status, e?.message);
    return json(502, { error: 'The AI did not answer' });
  }
}
