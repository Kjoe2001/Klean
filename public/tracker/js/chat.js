/* Petra tracker: private messages between the BDM and each staff member.
   One conversation per staff member (petra_tracker.messages, keyed by staff_email).
   Staff see only their own; the BDM sees everyone's. Reminders from the server have sender 'system'.
   Loaded by backend.js after sign-in, which leaves { sb, me, profile } in window.__petraChat. */
(() => {
  const init = window.__petraChat; delete window.__petraChat;
  if (!init) return;
  const { sb, me, profile } = init;
  const bdm = profile.role === 'bdm';
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const hm = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const dayLabel = d => { const t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
    return d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const short = d => d.toDateString() === new Date().toDateString() ? hm(d) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  let msgs = [], names = {}, staff = [], bdmName = 'your BDM', current = bdm ? null : me, sending = false;

  $('#nav-chat').hidden = false;
  $('#c-wrap').classList.toggle('solo', !bdm);
  $('#c-list').hidden = !bdm;

  const visible = () => !$('#v-chat').hidden && document.visibilityState === 'visible';
  const nameOf = e => e === 'system' ? 'Tracker Homes Unit reminder' : e === me ? 'You' : names[e] || e.split('@')[0];
  const unreadFor = staffEmail => msgs.filter(m => m.staff_email === staffEmail && !m.read_at && m.sender_email !== me && (bdm ? m.sender_email === staffEmail : true)).length;

  async function loadPeople() {
    const { data } = await sb.from('members').select('email,name,role,status');
    for (const m of data || []) names[m.email] = m.name;
    staff = (data || []).filter(m => m.role === 'staff' && m.status === 'Active').sort((a, b) => a.name.localeCompare(b.name));
    if (!bdm) {
      const { data: b } = await sb.rpc('bdm_names');
      for (const x of b || []) names[x.email] = x.name;
      if (b?.length) bdmName = b.map(x => x.name).join(', ');
    }
  }
  async function loadMessages() {
    const since = new Date(Date.now() - 180 * 864e5).toISOString();
    const { data, error } = await sb.from('messages').select('id,staff_email,sender_email,body,created_at,read_at').gte('created_at', since).order('created_at').limit(3000);
    if (error) { $('#c-err').textContent = 'Messages couldn’t load: ' + error.message; return; }
    $('#c-err').textContent = '';
    msgs = data || [];
    render();
  }
  function upsert(row) {
    const i = msgs.findIndex(m => m.id === row.id);
    if (i >= 0) msgs[i] = row; else { msgs.push(row); msgs.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id); }
  }

  function renderBadge() {
    const n = bdm ? staff.reduce((t, s) => t + unreadFor(s.email), 0) : unreadFor(me);
    const b = $('#chat-badge'); b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n);
  }
  function renderList() {
    if (!bdm) return;
    const last = e => { for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].staff_email === e) return msgs[i]; return null; };
    const rows = staff.map(s => ({ ...s, last: last(s.email), unread: unreadFor(s.email) }))
      .sort((a, b) => (b.unread > 0) - (a.unread > 0) || (b.last?.created_at || '').localeCompare(a.last?.created_at || '') || a.name.localeCompare(b.name));
    $('#c-list').innerHTML = rows.map(r => `<button type="button" data-staff="${esc(r.email)}" aria-current="${r.email === current}">
      <b><span>${esc(r.name)}</span>${r.unread ? `<span class="nbadge">${r.unread}</span>` : r.last ? `<span class="m" style="font-weight:400">${esc(short(new Date(r.last.created_at)))}</span>` : ''}</b>
      <small>${r.last ? esc((r.last.sender_email === me ? 'You: ' : r.last.sender_email === 'system' ? 'Reminder: ' : '') + r.last.body.replace(/^Reminder: /, '')) : 'No messages yet'}</small></button>`).join('')
      || '<p class="m" style="padding:14px">No staff on the team yet.</p>';
  }
  function renderThread() {
    const wrap = $('#c-wrap');
    if (bdm) { wrap.classList.toggle('pick', !current); wrap.classList.toggle('open', !!current); $('#c-back').hidden = !current; }
    $('#c-lead').textContent = bdm ? 'Private one-to-one chats with each member of your team. Each person sees only their own conversation.'
                                   : `Your private chat with ${bdmName}. Only the two of you can see it.`;
    $('#c-title').textContent = bdm ? (current ? nameOf(current) : 'Pick a team member') : bdmName;
    $('#c-form').hidden = !current;
    if (!current) { $('#c-msgs').innerHTML = '<li class="empty">Choose someone on the left to read and send messages.</li>'; return; }
    const list = msgs.filter(m => m.staff_email === current);
    let html = '', lastDay = '';
    const mineIdx = list.map(m => m.sender_email).lastIndexOf(me);
    list.forEach((m, i) => {
      const d = new Date(m.created_at), dl = dayLabel(d);
      if (dl !== lastDay) { html += `<li class="day">${esc(dl)}</li>`; lastDay = dl; }
      const cls = m.sender_email === 'system' ? 'sys' : m.sender_email === me ? 'me' : '';
      const who = cls === 'me' ? '' : esc(nameOf(m.sender_email)) + ' · ';
      const seen = cls === 'me' && i === mineIdx && m.read_at ? ' · Seen' : '';
      html += `<li class="${cls}">${esc(m.body)}<small>${who}${esc(hm(d))}${seen}</small></li>`;
    });
    const box = $('#c-msgs'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    box.innerHTML = html || `<li class="empty">No messages yet. ${bdm ? 'Say hello to ' + esc(nameOf(current)) + '.' : 'Write to ' + esc(bdmName) + ' here.'}</li>`;
    if (atEnd || box.dataset.for !== current) box.scrollTop = box.scrollHeight;
    box.dataset.for = current;
  }
  async function markRead() {
    if (!current || !visible() || !unreadFor(current)) return;
    const now = new Date().toISOString();
    for (const m of msgs) if (m.staff_email === current && !m.read_at && m.sender_email !== me && (bdm ? m.sender_email === current : true)) m.read_at = now;
    renderBadge(); renderList();
    await sb.rpc('mark_read', { p_staff: current });
  }
  function render() { renderBadge(); renderList(); renderThread(); markRead(); }

  $('#c-list').addEventListener('click', e => {
    const b = e.target.closest('[data-staff]'); if (!b) return;
    current = b.dataset.staff; $('#c-err').textContent = ''; render(); $('#c-text').focus();
  });
  $('#c-back').addEventListener('click', () => { current = null; render(); });
  $('#c-form').addEventListener('submit', async e => {
    e.preventDefault();
    const t = $('#c-text').value.trim();
    if (!t || !current || sending) return;
    sending = true; $('#c-send').disabled = true; $('#c-err').textContent = '';
    const { data, error } = await sb.from('messages').insert({ staff_email: current, sender_email: me, body: t }).select().single();
    sending = false; $('#c-send').disabled = false;
    if (error) { $('#c-err').textContent = 'Couldn’t send: ' + error.message; return; }
    $('#c-text').value = ''; upsert(data); render();
  });
  $('#c-text').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); $('#c-form').requestSubmit(); }
  });
  addEventListener('hashchange', () => { if (location.hash === '#chat') { render(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadMessages(); });

  // Live: new messages and read receipts arrive over Supabase Realtime; a refresh every 20 s covers any gap.
  sb.channel('petra-messages')
    .on('postgres_changes', { event: '*', schema: 'petra_tracker', table: 'messages' }, p => { if (p.new?.id) { upsert(p.new); render(); } })
    .subscribe();
  setInterval(loadMessages, 20000);

  loadPeople().then(loadMessages).catch(e => { $('#c-err').textContent = 'Messages couldn’t load: ' + e.message; });
})();
