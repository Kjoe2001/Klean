/* Petra Daily Activity Tracker: sign-in and data layer.
   Cloud mode (Supabase settings present): email + password sign-in through Supabase Auth,
   data in the petra_tracker schema, protected by Row Level Security (see supabase/schema.sql).
   Demo mode (no settings): "sign in as" buttons, data kept in this browser only.
   Either way it gives js/app.js the small document API it was written for
   (window.claude.use('db') and use('user')), then loads app.js. */
(() => {
'use strict';
const CFG = window.PETRA_CONFIG || { demo: true, cloud: false };
const $ = s => document.querySelector(s);
const BACK_DAYS = 120;              // how far back history and rosters are read
const POLL_MS = 20000;              // how often open screens refresh from the server
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const since = () => { const d = new Date(); d.setDate(d.getDate() - BACK_DAYS); return iso(d); };
const fatal = t => { const m = $('#si-msg'); if (m) m.textContent = t; else alert(t); };

/* ---------------- Storage back ends: the same small interface for cloud and demo ----------------
   members()                     -> [{email,name,role,status}] the signed-in person may see
   logs(email|null)              -> day_logs rows since BACK_DAYS (all visible rows when null)
   day(email, day)               -> one day_logs row or null
   putDay(row)                   -> insert or update one day_logs row
   shifts(email|null)            -> shifts rows since BACK_DAYS
   putShifts(rows), delShifts(email, days|null)                                                    */

function cloudStore(sb, me) {
  const chk = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    async members() { return chk(await sb.from('members').select('email,name,role,status,target_calls,target_emails,target_visits')); },
    async logs(email) { let q = sb.from('day_logs').select('user_email,day,acts,summary,outcomes,next_steps,sent_at,late').gte('day', since()); if (email) q = q.eq('user_email', email); return chk(await q); },
    async day(email, day) { return chk(await sb.from('day_logs').select('*').eq('user_email', email).eq('day', day).maybeSingle()); },
    async putDay(row) { chk(await sb.from('day_logs').upsert(row, { onConflict: 'user_email,day' })); },
    async shifts(email) { let q = sb.from('shifts').select('user_email,day,type,start_time,end_time,tasks').gte('day', since()); if (email) q = q.eq('user_email', email); return chk(await q); },
    async putShifts(rows) { if (rows.length) chk(await sb.from('shifts').upsert(rows, { onConflict: 'user_email,day' })); },
    async delShifts(email, days) { let q = sb.from('shifts').delete().eq('user_email', email); if (days) q = q.in('day', days); chk(await q); }
  };
}

const DEMO_KEY = 'petra_demo_v1';
const DEMO_PEOPLE = [
  { email: 'bdm@demo.petra', name: 'Demo BDM', role: 'bdm', status: 'Active' },
  { email: 'ama@demo.petra', name: 'Ama Mensah', role: 'staff', status: 'Active' },
  { email: 'kofi@demo.petra', name: 'Kofi Boateng', role: 'staff', status: 'Active' },
  { email: 'esi@demo.petra', name: 'Esi Owusu', role: 'staff', status: 'Active' }
];
function demoStore(me) {
  const read = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || { logs: {}, shifts: {} }; } catch { return { logs: {}, shifts: {} }; } };
  const write = s => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(s)); } catch {} };
  const role = DEMO_PEOPLE.find(p => p.email === me)?.role;
  const can = email => role === 'bdm' || email === me;
  const rows = (tbl, email) => { const s = read()[tbl], out = []; for (const e in s) if ((!email || e === email) && can(e)) for (const d in s[e]) if (d >= since()) out.push(s[e][d]); return out; };
  return {
    async members() { return DEMO_PEOPLE.filter(p => can(p.email)); },
    async logs(email) { return rows('logs', email); },
    async day(email, day) { return can(email) ? read().logs[email]?.[day] || null : null; },
    async putDay(row) {   // the same rules the database enforces (see supabase/schema.sql)
      if (row.user_email !== me || role !== 'staff') throw new Error('Not allowed.');
      const s = read(), old = s.logs[me]?.[row.day];
      if (old?.sent_at) throw new Error('This report was already sent and is locked.');
      const r = { ...row, updated_at: new Date().toISOString() };
      if (r.sent_at) {
        if (!r.acts?.length) throw new Error('Log at least one activity before sending.');
        if ((r.summary || '').trim().length < 60) throw new Error('Write a summary of at least 60 characters before sending.');
        r.sent_at = new Date().toISOString(); r.late = r.day < iso(new Date());
      } else r.late = false;
      (s.logs[me] ||= {})[row.day] = r; write(s);
    },
    async shifts(email) { return rows('shifts', email); },
    async putShifts(list) { if (role !== 'bdm') throw new Error('Not allowed.'); const s = read(); for (const r of list) (s.shifts[r.user_email] ||= {})[r.day] = r; write(s); },
    async delShifts(email, days) { if (role !== 'bdm') throw new Error('Not allowed.'); const s = read(); if (!days) delete s.shifts[email]; else for (const d of days) delete s.shifts[email]?.[d]; write(s); }
  };
}

/* ---------------- The document API app.js uses, mapped onto the tables ----------------
   logs                    collection: one doc per person, {days:{date:{c,e,v,len,sent,late}}}
   logs/<email>            that person's summary doc
   logs/<email>/days/<d>   one day: {acts,summary,outcomes,next,sentAt,late}
   sched                   collection: one doc per staff member, {days:{date:{type,start,end,tasks}}}
   sched/<email>           that person's roster                                                   */
function makeDb(store, me, refreshAll) {
  const summary = r => {
    const c = { call: 0, email: 0, visit: 0 };
    for (const a of Array.isArray(r.acts) ? r.acts : []) if (a && a.type in c) c[a.type]++;
    return { c: c.call, e: c.email, v: c.visit, len: (r.summary || '').trim().length, sent: r.sent_at ? Date.parse(r.sent_at) : 0, late: !!r.late };
  };
  const dayDoc = r => r ? { acts: Array.isArray(r.acts) ? r.acts : [], summary: r.summary || '', outcomes: r.outcomes || '', next: r.next_steps || '', sentAt: r.sent_at ? Date.parse(r.sent_at) : 0, late: !!r.late } : null;
  const shiftEntry = r => ({ type: r.type, start: r.start_time || '', end: r.end_time || '', tasks: r.tasks || '' });
  const group = (rows, fn) => { const o = {}; for (const r of rows) (o[r.user_email] ||= {})[String(r.day).slice(0, 10)] = fn(r); return o; };
  const docSnap = (id, data) => ({ id, exists: !!data, data: () => data || undefined, metadata: { fromCache: false, hasPendingWrites: false } });
  const qSnap = docs => ({ docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } });

  const parse = path => path.split('/');
  const fetchers = {
    async logsCollection() { const g = group(await store.logs(null), summary); return qSnap(Object.keys(g).map(e => docSnap(e, { days: g[e] }))); },
    async logsDoc(email) { const g = group(await store.logs(email), summary); return docSnap(email, g[email] ? { days: g[email] } : null); },
    async day(email, d) { return docSnap(d, dayDoc(await store.day(email, d))); },
    async schedCollection() {
      const [people, rows] = await Promise.all([store.members(), store.shifts(null)]), g = group(rows, shiftEntry);
      return qSnap(people.filter(p => p.role === 'staff' && p.status === 'Active').map(p => docSnap(p.email, { days: g[p.email] || {} })));
    },
    async schedDoc(email) { const g = group(await store.shifts(email), shiftEntry); return docSnap(email, { days: g[email] || {} }); }
  };
  const resolve = (segs, isDoc) => {
    if (segs[0] === 'logs') {
      if (!isDoc) return segs.length === 1 ? () => fetchers.logsCollection() : null;
      if (segs.length === 2) return () => fetchers.logsDoc(segs[1]);
      if (segs.length === 4 && segs[2] === 'days') return () => fetchers.day(segs[1], segs[3]);
    }
    if (segs[0] === 'sched') {
      if (!isDoc && segs.length === 1) return () => fetchers.schedCollection();
      if (isDoc && segs.length === 2) return () => fetchers.schedDoc(segs[1]);
    }
    return null;
  };

  const listeners = new Set();
  const run = async l => { try { const s = await l.fetch(); const key = JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : [s.exists, s.data()]); if (key !== l.last) { l.last = key; l.next(s); } } catch (e) { console.error(e); if (!l.failed) { l.failed = true; l.error?.({ code: 'unavailable', message: e.message }); } } };
  refreshAll.fn = () => listeners.forEach(run);
  const listen = (fetch, next, error) => { const l = { fetch, next, error, last: null }; listeners.add(l); run(l); return () => listeners.delete(l); };
  const changed = () => setTimeout(refreshAll.fn, 250);

  const docRef = path => {
    const segs = parse(path), fetch = resolve(segs, true);
    if (!fetch) throw new TypeError('Unknown document path: ' + path);
    const isDay = segs[0] === 'logs' && segs.length === 4, isLogDoc = segs[0] === 'logs' && segs.length === 2, isSched = segs[0] === 'sched';
    const writeDay = async b => {
      await store.putDay({ user_email: segs[1], day: segs[3], acts: Array.isArray(b.acts) ? b.acts : [], summary: b.summary || '', outcomes: b.outcomes || '', next_steps: b.next || '', sent_at: b.sentAt ? new Date(b.sentAt).toISOString() : null });
      changed();
    };
    const writeShifts = async days => {
      const put = [], del = [];
      for (const d in days) days[d] ? put.push({ user_email: segs[1], day: d, type: days[d].type, start_time: days[d].start || '', end_time: days[d].end || '', tasks: days[d].tasks || '' }) : del.push(d);
      await store.putShifts(put); if (del.length) await store.delShifts(segs[1], del); changed();
    };
    return {
      id: segs[segs.length - 1], path,
      get: fetch,
      onSnapshot: (next, error) => listen(fetch, next, error),
      async set(data) { if (isDay) return writeDay(data); if (isSched) return writeShifts(data.days || {}); if (isLogDoc) return; throw new Error('Read-only path'); },
      async update(data) { if (isDay) return writeDay({ ...dayDoc(await store.day(segs[1], segs[3])), ...data }); if (isSched) return writeShifts(data.days || {}); if (isLogDoc) return; throw new Error('Read-only path'); },
      async delete() { if (isSched) { await store.delShifts(segs[1], null); changed(); return; } throw new Error('Records cannot be deleted'); },
      collection: c => colRef(path + '/' + c)
    };
  };
  const colRef = path => {
    const fetch = resolve(parse(path), false);
    return { path, doc: id => docRef(path + '/' + id), get: () => fetch(), onSnapshot: (next, error) => fetch ? listen(fetch, next, error) : () => {} };
  };
  return Object.freeze({ doc: docRef, collection: colRef });
}

function makeUser(store, me, profile) {
  let cache = null;
  const people = async () => (cache ||= await store.members().catch(() => []));
  return Object.freeze({
    id: async () => me,
    me: async () => ({ id: me, name: profile.name }),
    isOwner: async () => profile.role === 'bdm' || profile.role === 'hod',
    canEdit: async () => profile.role === 'bdm' || profile.role === 'hod',
    readOnly: async () => profile.role === 'hod',
    can: async () => true,
    profiles: async ids => { const all = await people(); return Object.fromEntries(ids.map(i => [i, all.find(p => p.email === i) ? { id: i, name: all.find(p => p.email === i).name } : { id: i, name: '' }])); },
    targets: async () => Object.fromEntries((await people()).filter(p => p.target_calls != null || p.target_emails != null || p.target_visits != null).map(p => [p.email, { call: p.target_calls ?? null, email: p.target_emails ?? null, visit: p.target_visits ?? null }])),
    search: async q => (await people()).filter(p => p.role === 'staff' && p.name.toLowerCase().includes(String(q).toLowerCase())).map(p => ({ id: p.email, name: p.name }))
  });
}

/* ---------------- Start the app once someone is signed in ---------------- */
/* First sign-in on this device: a short "where to go" welcome, after any password step. */
function welcome(me) {
  const key = 'petra-welcome-v1:' + me;
  try { if (localStorage.getItem(key)) return; } catch { return; }
  const d = $('#wdlg'), pw = $('#pwdlg');
  const show = () => { d.showModal(); try { localStorage.setItem(key, '1'); } catch {} };
  d.addEventListener('close', () => { if (d.returnValue === 'guide') location.hash = 'help'; });
  setTimeout(() => {
    if (pw.open) pw.addEventListener('close', function f() { pw.removeEventListener('close', f); setTimeout(show, 300); });
    else show();
  }, 800);
}

function launch(store, me, profile, signOut, changePassword) {
  document.body.dataset.role = profile.role;
  { const y = $('#f-year'); if (y) y.textContent = new Date().getFullYear(); }
  const refresh = {};
  const db = makeDb(store, me, refresh), user = makeUser(store, me, profile);
  window.claude = Object.freeze({ use: async name => name === 'db' ? db : name === 'user' ? user : null });
  setInterval(() => refresh.fn?.(), POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh.fn?.(); });
  window.addEventListener('focus', () => refresh.fn?.());
  $('#signin').hidden = true; document.body.classList.remove('out');
  const out = $('#acct-out'); out.hidden = false; out.onclick = signOut;
  if (changePassword) { const b = $('#acct-pw'); b.hidden = false; b.onclick = changePassword; }
  { const r = $('#acct-refresh'); r.hidden = false; r.onclick = () => { r.disabled = true; r.textContent = '↻ Refreshing…'; location.reload(); }; }
  welcome(me);
  const s = document.createElement('script'); s.src = 'js/app.js'; s.onerror = () => fatal('Could not load js/app.js.'); document.body.append(s);
}

function showSignin() { document.body.classList.add('out'); $('#signin').hidden = false; }

/* Demo mode */
if (!CFG.cloud) {
  showSignin();
  $('#si-form').hidden = true; $('#si-demo').hidden = false;
  $('#si-people').innerHTML = '';
  for (const p of DEMO_PEOPLE) {
    const b = document.createElement('button'); b.type = 'button';
    const n = document.createElement('span'); n.textContent = p.name;
    const r = document.createElement('small'); r.textContent = p.role === 'bdm' ? 'Business Development Manager' : p.role === 'hod' ? 'Head of Department' : 'Staff';
    b.append(n, r);
    b.onclick = () => { try { sessionStorage.setItem('petra_demo_me', p.email); } catch {} launch(demoStore(p.email), p.email, p, () => { try { sessionStorage.removeItem('petra_demo_me'); } catch {} location.reload(); }); };
    $('#si-people').append(b);
  }
  let saved = null; try { saved = sessionStorage.getItem('petra_demo_me'); } catch {}
  const p = DEMO_PEOPLE.find(x => x.email === saved);
  if (p) launch(demoStore(p.email), p.email, p, () => { try { sessionStorage.removeItem('petra_demo_me'); } catch {} location.reload(); });
  return;
}

/* Cloud mode */
if (!window.supabase || !CFG.supabaseUrl || !CFG.supabaseAnonKey) { showSignin(); fatal('Cloud mode is on, but the Supabase settings or library are missing. See START-HERE.md.'); return; }
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { db: { schema: CFG.dbSchema || 'petra_tracker' }, auth: { persistSession: true, autoRefreshToken: true, storageKey: 'petra-tracker-auth' } });
const signOut = async () => { await sb.auth.signOut(); location.reload(); };

async function enter(session) {
  const me = String(session.user.email || '').toLowerCase();
  const { data, error } = await sb.from('members').select('email,name,role,status').eq('email', me).maybeSingle();
  if (error || !data || data.status !== 'Active') {
    await sb.auth.signOut(); showSignin();
    fatal(error ? 'Could not reach the tracker: ' + error.message : 'This account has not been added to Tracker Homes Unit yet. Ask your BDM to add you.');
    return;
  }
  launch(cloudStore(sb, me), me, data, signOut, changePassword);
  if (data.role === 'hod') { watchSignins(sb); $('#push-card').hidden = true; }
  else if (data.role === 'bdm') { watchSignins(sb, me); setupPush(sb).catch(e => { $('#push-msg').textContent = 'Alerts couldn’t start: ' + e.message; }); }
  else { $('#cpush-card').hidden = false; setupPush(sb, 'c', 'Get a notification when your BDM messages you, and a reminder when your report is due.', 'Alerts are on for this device. You’ll be notified when your BDM messages you and when your report is due.').catch(e => { $('#cpush-msg').textContent = 'Alerts couldn’t start: ' + e.message; }); }
  window.__petraChat = { sb, me, profile: data };
  // async=false keeps these in order: chat.js removes window.__petraChat, so it must run last.
  const load = src => { const s = document.createElement('script'); s.src = src; s.async = false; document.body.append(s); };
  load('js/presence.js');
  if (data.role === 'bdm' || data.role === 'hod') load('js/weekly.js');
  if (data.role !== 'hod') load('js/chat.js');
  if (session.user.user_metadata?.must_set_password) changePassword(true);
}

/* Installable app: the service worker shows phone alerts (registered for everyone; only the BDM subscribes). */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/tracker/sw.js', { scope: '/tracker' }).catch(() => {});

/* Pull down to refresh, for the iPhone Home Screen app (which has no reload button or built-in pull to refresh). */
(() => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!ios || !standalone) return;
  const bar = $('#ptr'), label = $('#ptr-t'), FAR = 120;
  let y0 = null, dy = 0;
  addEventListener('touchstart', e => {
    y0 = window.scrollY <= 0 && !document.querySelector('dialog[open]') && !e.target.closest('.c-msgs,.c-list,.scroll,textarea,select,input') ? e.touches[0].clientY : null;
    dy = 0;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0 || window.scrollY > 0) { bar.style.height = '0'; return; }
    bar.classList.add('drag'); bar.style.height = Math.min(dy / 2, 70) + 'px';
    label.textContent = dy > FAR ? 'Release to refresh' : 'Pull to refresh';
  }, { passive: true });
  addEventListener('touchend', () => {
    if (y0 === null) return;
    bar.classList.remove('drag'); y0 = null;
    if (dy > FAR) { bar.style.height = '44px'; label.textContent = 'Refreshing…'; location.reload(); }
    else bar.style.height = '0';
  });
})();

/* BDM only: phone alerts (Web Push). On iPhone this works once Petra is added to the Home Screen. */
async function setupPush(sb, p = '', what = 'Get a notification when someone signs in, sends their report, and a summary at 18:00.', onNote = 'Alerts are on for this device. You’ll be notified when someone signs in, sends their report, sends you a message, and at 18:00 each day.') {
  const msg = t => { $('#' + p + 'push-msg').textContent = t; };
  const on = $('#' + p + 'push-on'), test = $('#' + p + 'push-test'), off = $('#' + p + 'push-off');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!supported || (ios && !standalone)) {
    on.hidden = true;
    msg(ios ? 'To get alerts on this iPhone: tap the Share button, choose “Add to Home Screen”, then open Tracker Homes Unit from the new icon on your Home Screen and sign in. The “Turn on alerts” button appears there.'
            : 'This browser can’t show alerts. Use Chrome, Edge or Safari, or the Tracker Homes Unit app on your iPhone’s Home Screen.');
    return;
  }
  const key = (() => { const b = atob(CFG.vapidPublic.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); })();
  const reg = await navigator.serviceWorker.ready;
  const show = sub => {
    const live = !!sub && Notification.permission === 'granted';
    on.hidden = live; test.hidden = !live; off.hidden = !live;
    msg(live ? onNote
             : Notification.permission === 'denied' ? 'Alerts are blocked for Tracker Homes Unit. Allow notifications for Tracker Homes Unit in your phone’s Settings, then come back here.'
             : what);
  };
  let sub = await reg.pushManager.getSubscription();
  if (sub && Notification.permission === 'granted') await sb.rpc('save_push', { p_sub: sub.toJSON() });
  show(sub);
  on.onclick = async () => {
    on.disabled = true;
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { show(null); return; }
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const { error } = await sb.rpc('save_push', { p_sub: sub.toJSON() });
      if (error) throw new Error(error.message);
      show(sub);
    } catch (e) { msg('Couldn’t turn on alerts: ' + e.message); } finally { on.disabled = false; }
  };
  test.onclick = async () => {
    test.disabled = true;
    try {
      const { data } = await sb.auth.getSession();
      const r = await fetch('/api/petra/push', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + data.session.access_token }, body: '{}' });
      const out = await r.json().catch(() => ({}));
      msg(r.ok ? (out.sent ? `Test alert sent to ${out.sent} device${out.sent === 1 ? '' : 's'}. It should appear in a few seconds.` : 'No device has alerts on yet.') : (out.error || 'The test alert failed.'));
    } catch (e) { msg('The test alert failed: ' + e.message); } finally { test.disabled = false; }
  };
  off.onclick = async () => {
    const ep = sub?.endpoint; await sub?.unsubscribe().catch(() => {}); sub = null;
    if (ep) await sb.rpc('remove_push', { p_endpoint: ep });
    show(null);
  };
}

/* BDM only: when each staff member last signed in, with an alert when someone signs in. */
function watchSignins(sb, resetBy) {
  $('#s-signins').hidden = false; $('#j-signins').hidden = false;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const hm = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const isToday = d => d.toDateString() === new Date().toDateString();
  const when = t => { if (!t) return 'Not yet'; const d = new Date(t); return (isToday(d) ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })) + ', ' + hm(d); };
  let names = {}, seen = null;
  const toast = (title, text) => {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = `<b>${esc(title)}</b>${esc(text)}<button type="button" aria-label="Dismiss">×</button>`;
    t.querySelector('button').onclick = () => t.remove();
    $('#toasts').append(t); setTimeout(() => t.remove(), 15000);
  };
  async function tick() {
    if (!Object.keys(names).length) { const { data } = await sb.from('members').select('email,name'); for (const m of data || []) names[m.email] = m.name; }
    const { data, error } = await sb.rpc('team_signins'); if (error || !data) return;
    const rows = data.map(r => ({ ...r, name: names[r.email] || r.email.split('@')[0], at: r.last_sign_in_at ? Date.parse(r.last_sign_in_at) : 0 }))
      .sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
    if (seen) for (const r of rows) if (r.at && r.at > (seen[r.email] || 0))
      toast(`${r.name} signed in`, `at ${hm(new Date(r.at))}${r.password_set ? '' : ' (first sign-in: choosing their own password)'}`);
    seen = Object.fromEntries(rows.map(r => [r.email, r.at]));
    const today = rows.filter(r => r.at && isToday(new Date(r.at))).length, never = rows.filter(r => !r.at).length;
    $('#si-sum').textContent = `${today} of ${rows.length} signed in today.` + (never ? ` ${never} ${never === 1 ? 'has' : 'have'} never signed in.` : '');
    $('#si-tab').innerHTML = `<table class="stack"><thead><tr><th>Name</th><th>Last signed in</th><th>Own password</th>${resetBy ? '<th></th>' : ''}</tr></thead><tbody>${rows.map(r =>
      `<tr><td><b>${esc(r.name)}</b></td><td>${r.at && isToday(new Date(r.at)) ? `<span class="st sent">${esc(when(r.at))}</span>` : esc(when(r.at))}</td><td>${r.password_set ? 'Yes' : '<span class="m">Not yet</span>'}</td>${resetBy ? `<td>${r.email === resetBy ? '' : `<button class="ghost" type="button" data-reset="${esc(r.email)}" data-name="${esc(r.name)}">Reset password</button>`}</td>` : ''}</tr>`).join('')}</tbody></table>`;
  }
  /* BDM: reset anyone's password in two taps. They get a one-time starting password and choose their own when they sign in. */
  if (resetBy) {
    const dlg = document.createElement('dialog'); dlg.id = 'rsdlg'; dlg.className = 'rsdlg';
    document.body.append(dlg);
    const show = html => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); };
    $('#si-tab').addEventListener('click', e => {
      const b = e.target.closest('[data-reset]'); if (!b) return;
      const name = b.dataset.name, email = b.dataset.reset;
      show(`<h3>Reset ${esc(name)}’s password?</h3><p class="sub">${esc(name)} gets a new starting password. Their old password stops working. When they sign in with it, they choose their own password.</p>
        <p class="m" id="rs-msg" role="alert"></p><div class="btns"><button class="ghost" type="button" data-x>Cancel</button><button class="primary" type="button" id="rs-go">Reset password</button></div>`);
      dlg.querySelector('[data-x]').onclick = () => dlg.close();
      dlg.querySelector('#rs-go').onclick = async ev => {
        ev.target.disabled = true; ev.target.textContent = 'Resetting…';
        try {
          const { data: ss } = await sb.auth.getSession();
          const res = await fetch('/api/petra/reset', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (ss.session?.access_token || '') }, body: JSON.stringify({ email }) });
          const out = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(out.error || 'Could not reset the password. Try again.');
          const link = location.origin + '/tracker';
          const msg = `Hi ${out.name.split(' ')[0]}, your Tracker Homes Unit password has been reset.\nSign in at ${link}\nUsername: ${out.username}\nStarting password: ${out.password}\nYou'll choose your own password when you sign in.`;
          show(`<h3>New password for ${esc(out.name)}</h3><p class="sub">Give these to ${esc(out.name.split(' ')[0])}. This password is shown only once.</p>
            <div class="rsbox"><div><small>Username</small><b>${esc(out.username)}</b></div><div><small>Starting password</small><b class="rspw">${esc(out.password)}</b></div></div>
            <div class="btns"><button class="ghost" type="button" id="rs-copy">Copy message</button><a class="ghost btnlink" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Send on WhatsApp</a><button class="primary" type="button" data-x>Done</button></div>`);
          dlg.querySelector('[data-x]').onclick = () => { dlg.close(); run(); };
          dlg.querySelector('#rs-copy').onclick = async c => { try { await navigator.clipboard.writeText(msg); c.target.textContent = 'Copied'; } catch { c.target.textContent = 'Copy failed: write it down'; } };
        } catch (err) { ev.target.disabled = false; ev.target.textContent = 'Reset password'; const m = dlg.querySelector('#rs-msg'); if (m) m.textContent = err.message; }
      };
    });
  }
  const run = () => tick().catch(() => {});
  run(); setInterval(run, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
}

let pwFirst = false;
function changePassword(first) {
  pwFirst = first === true;
  const d = $('#pwdlg'); $('#pw-cur').value = ''; $('#pw-new').value = ''; $('#pw-again').value = ''; $('#pw-msg').textContent = '';
  $('#pw-title').textContent = pwFirst ? 'Choose your password' : 'Change password';
  $('#pw-cur-l').textContent = pwFirst ? 'Starting password you were given' : 'Current password';
  $('#pw-intro').hidden = !pwFirst; $('#pw-cancel').hidden = pwFirst;
  d.showModal();
}
$('#pwdlg').addEventListener('cancel', e => { if (pwFirst) e.preventDefault(); });
$('#pw-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'save') { if (pwFirst) e.preventDefault(); return; }
  e.preventDefault();
  const cur = $('#pw-cur').value, a = $('#pw-new').value, b = $('#pw-again').value;
  if (!cur) { $('#pw-msg').textContent = pwFirst ? 'Enter the starting password you were given.' : 'Enter your current password.'; return; }
  if (a.length < 8) { $('#pw-msg').textContent = 'Use at least 8 characters.'; return; }
  if (a !== b) { $('#pw-msg').textContent = 'The two passwords don’t match.'; return; }
  if (a === cur) { $('#pw-msg').textContent = 'Choose a password different from the current one.'; return; }
  $('#pw-save').disabled = true;
  const { error } = await sb.auth.updateUser(pwFirst ? { password: a, current_password: cur, data: { must_set_password: false } } : { password: a, current_password: cur });
  $('#pw-save').disabled = false;
  if (error) { $('#pw-msg').textContent = error.code === 'current_password_invalid' ? (pwFirst ? 'That starting password isn’t right.' : 'Your current password isn’t right.') : error.message; return; }
  pwFirst = false; $('#pwdlg').close(); $('#acct-pw').textContent = 'Password changed'; setTimeout(() => $('#acct-pw').textContent = 'Change password', 2500);
});

$('#si-form').addEventListener('submit', async e => {
  e.preventDefault();
  let email = $('#si-email').value.trim().toLowerCase(); const password = $('#si-pass').value;
  if (email && !email.includes('@') && CFG.loginDomain) email += '@' + CFG.loginDomain;
  if (!email || !password) { fatal('Enter your username or work email, and your password.'); return; }
  $('#si-go').disabled = true; $('#si-msg').textContent = '';
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  $('#si-go').disabled = false;
  if (error) { fatal(/invalid/i.test(error.message) ? 'That username and password don’t match. Check them, or ask your BDM to reset your password.' : error.message); return; }
  $('#si-pass').value = '';
  enter(data.session);
});

/* First-time setup: /tracker/join. The server creates the login for a name on the team list. */
const joinMode = on => {
  $('#si-form').hidden = on; $('#su-form').hidden = !on; $('#si-msg').textContent = ''; $('#su-msg').textContent = '';
  history.replaceState(null, '', on ? 'join' : './');
  (on ? $('#su-name') : $('#si-email')).focus();
};
$('#to-join').addEventListener('click', e => { e.preventDefault(); joinMode(true); });
$('#to-signin').addEventListener('click', e => { e.preventDefault(); joinMode(false); });
$('#su-form').addEventListener('submit', async e => {
  e.preventDefault();
  const say = t => { $('#su-msg').textContent = t; };
  let name = $('#su-name').value.trim().toLowerCase().replace(/\s+/g, '.');
  if (name.endsWith('@' + CFG.loginDomain)) name = name.slice(0, -(CFG.loginDomain.length + 1));
  const a = $('#su-pass').value, b = $('#su-again').value;
  if (!name) return say('Enter your name, for example ama.mensah.');
  if (a.length < 8) return say('Use at least 8 characters.');
  if (a !== b) return say('The two passwords don’t match.');
  $('#su-go').disabled = true; say('');
  try {
    const r = await fetch('/api/petra/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: a }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) { $('#su-go').disabled = false; return say(out.error || 'Could not set up your account. Try again.'); }
    const { data, error } = await sb.auth.signInWithPassword({ email: name + '@' + CFG.loginDomain, password: a });
    $('#su-go').disabled = false;
    if (error) return say('Your account is ready. Sign in with your name and new password.');
    $('#su-pass').value = ''; $('#su-again').value = '';
    history.replaceState(null, '', './');
    enter(data.session);
  } catch { $('#su-go').disabled = false; say('Could not reach the server. Check your connection and try again.'); }
});

sb.auth.getSession().then(({ data }) => {
  if (data.session) { if (/\/join\/?$/.test(location.pathname)) history.replaceState(null, '', './'); return enter(data.session); }
  showSignin();
  if (/\/join\/?$/.test(location.pathname)) joinMode(true);
});
})();
