/* Downloads: one helper for every file the studio saves. */
window.saveBlob = async (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); return true; };
/* Access Bank Brand Studio: hosting layer.
   Demo mode (no Supabase settings): loads the studio as it is, with data kept in this browser.
   Cloud mode: Microsoft sign-in through Supabase Auth (Entra ID), shared workspace data,
   an append-only audit log on the server and video files in private storage. */
(() => {
'use strict';
const CFG = window.STUDIO_CONFIG || {};
const KEY = 'abx_studio_v1';
const WS = CFG.workspace || 'access-bank-ghana';
const BUCKET = CFG.videoBucket || 'access-studio-videos';

const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.body.append(s); });
const startStudio = () => load('js/create.js').then(() => load('js/studio.js'));
const fatal = text => { document.body.innerHTML = ''; const d = document.createElement('div'); d.style.cssText = 'font:15px/1.5 system-ui;max-width:560px;margin:15vh auto;padding:24px;border:1px solid #ddd;border-radius:14px'; d.textContent = text; document.body.append(d); };

if (!CFG.cloud) { startStudio().catch(e => fatal(e.message)); return; }
if (!window.supabase || !CFG.supabaseUrl || !CFG.supabaseAnonKey) { fatal('Cloud mode is on, but the Supabase settings or library are missing. Run "npm run build" with SUPABASE_URL and SUPABASE_ANON_KEY set. See README.md.'); return; }

const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { db: { schema: CFG.dbSchema || 'access_studio' }, auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'abx-studio-auth' } });
let session = null, myEmail = '', member = null, members = [], remoteAt = null, lastAuditT = 0, pending = null, pushT = null, pushing = false;

/* ---- small banner for sync messages ---- */
const banner = (text, action, fn) => {
  let b = document.getElementById('cloudBanner');
  if (!b) { b = document.createElement('div'); b.id = 'cloudBanner'; b.setAttribute('role', 'status'); b.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;background:#0E3A7E;color:#fff;padding:10px 14px;border-radius:12px;font:600 13px system-ui;display:flex;gap:12px;align-items:center;box-shadow:0 8px 30px #0003'; document.body.append(b); }
  b.textContent = text;
  if (action) { const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = action; btn.style.cssText = 'background:#F28A1E;color:#fff;border:0;border-radius:8px;padding:6px 10px;font:inherit;cursor:pointer'; btn.onclick = fn; b.append(btn); }
};

/* ---- push local saves to the server ---- */
const origSet = Storage.prototype.setItem;
Storage.prototype.setItem = function (k, v) {
  origSet.call(this, k, v);
  if (this === window.localStorage && k === KEY && session && member) { pending = v; clearTimeout(pushT); pushT = setTimeout(push, 1200); }
};
async function push() {
  if (!pending || pushing) return;
  pushing = true; const raw = pending; pending = null;
  try {
    const st = JSON.parse(raw);
    // 1. audit entries made in this session go to the append-only log
    const fresh = (st.audit || []).filter(a => a.t > lastAuditT).sort((a, b) => a.t - b.t);
    if (fresh.length) {
      const { error } = await sb.from('audit_log').insert(fresh.map(a => ({ workspace: WS, client_time: new Date(a.t).toISOString(), actor_email: myEmail, action: String(a.action || ''), target: String(a.target || '') })));
      if (error) throw error;
      lastAuditT = fresh[fresh.length - 1].t;
    }
    // 2. don't overwrite someone else's newer save
    const { data: cur, error: e1 } = await sb.from('workspace_state').select('updated_at,updated_by').eq('id', WS).maybeSingle();
    if (e1) throw e1;
    if (cur && remoteAt && cur.updated_at > remoteAt && cur.updated_by !== myEmail) {
      banner(`${cur.updated_by} saved changes at the same time. Reload to get them, then redo your last change.`, 'Reload', reloadFromServer);
      return;
    }
    const now = new Date().toISOString();
    const { error: e2 } = await sb.from('workspace_state').upsert({ id: WS, state: st, updated_at: now, updated_by: myEmail });
    if (e2) throw e2;
    remoteAt = now;
  } catch (e) {
    console.error(e); banner('Could not save to the server: ' + (e.message || e) + '. Your changes are kept in this browser.', 'Retry', () => { pending = pending || localStorage.getItem(KEY); document.getElementById('cloudBanner')?.remove(); push(); });
  } finally { pushing = false; if (pending) push(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pending) { clearTimeout(pushT); push(); } });

async function reloadFromServer() {
  const { data } = await sb.from('workspace_state').select('state').eq('id', WS).maybeSingle();
  if (data) origSet.call(localStorage, KEY, JSON.stringify(data.state));
  location.reload();
}
async function checkRemote() {
  if (!session || !member || pending || pushing) return;
  const { data } = await sb.from('workspace_state').select('updated_at,updated_by').eq('id', WS).maybeSingle();
  if (data && remoteAt && data.updated_at > remoteAt && data.updated_by !== myEmail) banner(`${data.updated_by} updated the workspace.`, 'Reload', reloadFromServer);
}

/* ---- API used by studio.js ---- */
window.StudioCloud = {
  // returns an error message, or reloads into the workspace
  signIn: async (login, password) => {
    let email = String(login || '').trim().toLowerCase();
    if (!email || !password) return 'Enter your username and password.';
    if (!email.includes('@')) email += '@' + (CFG.loginDomain || 'studio.zelvoo.app');
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return /invalid/i.test(error.message) ? 'That username and password do not match.' : 'Could not sign in: ' + error.message;
    location.reload(); return '';
  },
  signOut: async () => { clearTimeout(pushT); try { await push(); } catch {} try { localStorage.removeItem(KEY); sessionStorage.removeItem('abx_me'); } catch {} await sb.auth.signOut(); location.reload(); },
  token: async () => (await sb.auth.getSession()).data.session?.access_token || '',
  uploadVideo: async (id, blob) => {
    const ext = (blob.type || '').includes('webm') ? 'webm' : 'mp4', path = `${WS}/${id}.${ext}`;
    const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'video/mp4', upsert: false });
    if (error) throw error; return path;
  },
  videoUrl: async path => { const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600); return data?.signedUrl || ''; },
  onBoot(S) {
    if (!session) return {};
    if (!member) { sb.auth.signOut(); return { message: `${myEmail} has not been invited to this workspace. Ask a workspace admin to add you.` }; }
    if (member.status !== 'Active') { sb.auth.signOut(); return { message: 'Your account is suspended. Contact a workspace admin.' }; }
    // the members table decides who is in the workspace and what role they have
    const kept = (S.users || []).filter(u => members.some(m => m.email.toLowerCase() === String(u.email).toLowerCase()));
    members.forEach(m => {
      let u = kept.find(x => String(x.email).toLowerCase() === m.email.toLowerCase());
      if (!u) { u = { id: 'm_' + m.email.toLowerCase().replace(/[^a-z0-9]/g, '_'), email: m.email, last: 0 }; kept.push(u); }
      Object.assign(u, { name: m.name, title: m.title || '', role: m.role, region: m.region || '', status: m.status });
    });
    S.users = kept;
    S.settings = Object.assign(S.settings || {}, { sso: 'Microsoft Entra ID' });
    lastAuditT = Math.max(0, ...(S.audit || []).map(a => a.t || 0));
    const me = kept.find(u => u.email.toLowerCase() === myEmail);
    return { userId: me && me.id };
  }
};

/* ---- start ---- */
(async () => {
  const { data, error } = await sb.auth.getSession();
  if (error) console.error(error);
  session = data.session;
  if (session) {
    const u = session.user; myEmail = String(u.email || u.user_metadata?.email || '').toLowerCase();
    const { data: ms, error: me } = await sb.from('members').select('email,name,title,role,region,status');
    if (me) console.error(me);
    members = ms || []; member = members.find(m => m.email.toLowerCase() === myEmail) || null;
    if (member && member.status === 'Active') {
      const { data: row, error: re } = await sb.from('workspace_state').select('state,updated_at').eq('id', WS).maybeSingle();
      if (re) console.error(re);
      if (row) { origSet.call(localStorage, KEY, JSON.stringify(row.state)); remoteAt = row.updated_at; }
      else localStorage.removeItem(KEY); // first sign-in ever: the studio seeds a workspace and it is saved to the server
      setInterval(checkRemote, 60000); window.addEventListener('focus', checkRemote);
    }
  } else {
    try { localStorage.removeItem(KEY); sessionStorage.removeItem('abx_me'); } catch {}
  }
  await startStudio();
})().catch(e => fatal('The studio could not start: ' + e.message));
})();
