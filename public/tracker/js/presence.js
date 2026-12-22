/* Office check-in.
   Staff on an Office shift check in with their phone's location when they arrive. The server measures the
   distance to the office, refuses check-ins from elsewhere, and locks an accepted check-in for the day.
   While the app is open during the shift it re-confirms the location every 20 minutes.
   The BDM sets the office location; the BDM and HOD see everyone's check-ins in Team monitor. */
(() => {
  const ctx = window.__petraChat;
  if (!ctx) return;
  const { sb, me, profile } = ctx;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = 'Africa/Accra';
  const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const hm = t => t ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(t)) : '';
  const nowHM = () => hm(Date.now());
  const far = m => m == null ? '' : m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m';
  const errText = e => String(e?.message || e || 'Something went wrong.');

  function getPos() {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error('This device can’t share its location. Use your phone.'));
      navigator.geolocation.getCurrentPosition(p => res(p.coords), e => rej(new Error(
        e.code === 1 ? 'Location is blocked for this app. Allow location access in your phone’s settings for this site/app, then try again.'
        : e.code === 3 ? 'Finding your location took too long. Step near a window or outside and try again.'
        : 'Your location couldn’t be found. Turn on Location / GPS and try again.')), { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 });
    });
  }

  /* ---------------- Staff: check in, stay locked, check out ---------------- */
  if (profile.role === 'staff') {
    const wrap = $('#ci-wrap'), card = $('#ci-card');
    let st = { shift: null, office: null, ci: null, pings: [], refused: 0 }, locked = false, busy = false, pingTimer = null;

    const onToday = () => $('#d-back')?.hidden !== false;
    const blockMsg = () => { const m = $('#formmsg'); if (m) m.textContent = 'Check in at the office first (top of this page).'; card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.classList.remove('nudge'); void card.offsetWidth; card.classList.add('nudge'); };
    const guard = e => { if (locked && onToday() && e.target.closest('#a-add, #send, #dlg-ok, #logform')) { e.preventDefault(); e.stopImmediatePropagation(); blockMsg(); } };
    document.addEventListener('click', guard, true);
    document.addEventListener('submit', guard, true);

    async function load() {
      const d = todayStr();
      const [s, o, c, p] = await Promise.all([
        sb.from('shifts').select('type,start_time,end_time').eq('user_email', me).eq('day', d).maybeSingle(),
        sb.from('office').select('name,lat,lng,radius_m').eq('id', 1).maybeSingle(),
        sb.from('checkins').select('*').eq('user_email', me).eq('day', d).maybeSingle(),
        sb.from('presence').select('kind,inside,at').eq('user_email', me).eq('day', d)
      ]);
      st = { shift: s.data, office: o.data, ci: c.data, pings: (p.data || []).filter(x => x.kind === 'ping'), refused: (p.data || []).filter(x => x.kind === 'refused').length };
      render();
    }

    function render(msg = '', bad = false) {
      const { shift, office, ci } = st;
      const isOffice = shift?.type === 'office';
      wrap.hidden = !isOffice;
      locked = isOffice && !!office && !ci;
      if (!isOffice) { stopPings(); return; }
      const hrs = shift.start_time && shift.end_time ? `${shift.start_time}–${shift.end_time}` : shift.start_time || '';
      let h;
      if (!office) {
        card.className = 'card ci';
        h = `<h2>Office check-in</h2><p class="sub">You’re on an office shift today${hrs ? ` (${esc(hrs)})` : ''}. Your BDM hasn’t set the office location yet, so there’s nothing to check in to. Log your activities as usual.</p>`;
      } else if (!ci) {
        card.className = 'card ci need';
        h = `<h2>Check in at the office</h2>
          <p class="sub">You’re on an office shift today${hrs ? ` (${esc(hrs)})` : ''}. When you arrive, tap the button: your phone’s location is checked against the office and your check-in is then locked for your shift. You need to check in before you can log activities or send your report.</p>
          <div class="btns" style="justify-content:flex-start"><button class="primary" id="ci-go" type="button"${busy ? ' disabled' : ''}>${busy ? 'Finding your location…' : '📍 Check in at the office'}</button></div>`;
      } else if (!ci.out_at) {
        card.className = 'card ci ok';
        const n = st.pings.length, inside = st.pings.filter(x => x.inside).length;
        h = `<h2>✓ Checked in at ${esc(hm(ci.in_at))}</h2>
          <p class="sub">At ${esc(office.name || 'the office')} (${esc(far(ci.in_dist))} from the pin). <b>Locked for your shift${shift.end_time ? ` until ${esc(shift.end_time)}` : ''}</b>: it can’t be changed. Keep this app open or check in on it during the day so your presence is confirmed.${n ? ` Presence checks so far: ${inside} of ${n} at the office.` : ''}</p>
          <div class="btns" style="justify-content:flex-start"><button class="ghost" id="ci-out" type="button"${busy ? ' disabled' : ''}>${busy ? 'Checking out…' : 'Check out'}</button></div>`;
      } else {
        card.className = 'card ci ok';
        h = `<h2>✓ Office day recorded</h2><p class="sub">Checked in at ${esc(hm(ci.in_at))}, checked out at ${esc(hm(ci.out_at))}${ci.left_early ? ' (before your shift ended)' : ''}. This record is locked.</p>`;
      }
      card.innerHTML = h + `<p class="ci-msg${bad ? ' bad' : ''}" role="status">${esc(msg)}</p>`;
      $('#ci-go')?.addEventListener('click', checkIn);
      $('#ci-out')?.addEventListener('click', checkOut);
      if (ci && !ci.out_at) startPings(); else stopPings();
    }

    async function checkIn() {
      if (busy) return; busy = true; render();
      try {
        const c = await getPos();
        const { data, error } = await sb.rpc('check_in', { p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy });
        if (error) throw error;
        if (!data?.ok) { busy = false; st.refused++; return render(data?.message || 'Check-in refused.', true); }
        st.ci = data.checkin; busy = false; render('You’re checked in. You can log activities now.');
        const m = $('#formmsg'); if (m && /Check in at the office/.test(m.textContent)) m.textContent = '';
      } catch (e) { busy = false; render(errText(e), true); }
    }

    async function checkOut() {
      if (busy) return;
      const end = st.shift?.end_time;
      if (end && /^\d\d:\d\d$/.test(end) && nowHM() < end && !confirm(`Your shift ends at ${end}. Checking out now records that you left early. Check out?`)) return;
      busy = true; render();
      let c = null; try { c = await getPos(); } catch {}
      const { data, error } = await sb.rpc('check_out', { p_lat: c?.latitude ?? null, p_lng: c?.longitude ?? null, p_acc: c?.accuracy ?? null });
      busy = false;
      if (error) return render(errText(error), true);
      st.ci = data; render('Checked out. Have a good evening.');
    }

    async function ping() {
      if (document.visibilityState !== 'visible' || !st.ci || st.ci.out_at) return;
      const end = st.shift?.end_time; if (end && /^\d\d:\d\d$/.test(end) && nowHM() > end) return;
      try {
        const c = await getPos();
        const { data } = await sb.rpc('presence_ping', { p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy });
        if (data !== null && data !== undefined) { st.pings.push({ kind: 'ping', inside: data }); render(); }
      } catch {}
    }
    function startPings() { if (!pingTimer) { pingTimer = setInterval(ping, 20 * 60 * 1000); setTimeout(ping, 15000); } }
    function stopPings() { clearInterval(pingTimer); pingTimer = null; }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { load().catch(() => {}); ping(); } });

    load().catch(() => {});
    setInterval(() => load().catch(() => {}), 5 * 60 * 1000);
    return;
  }

  /* ---------------- BDM and HOD: office location and everyone's check-ins ---------------- */
  if (profile.role !== 'bdm' && profile.role !== 'hod') return;
  const bdm = profile.role === 'bdm';
  $('#s-office').hidden = false; $('#j-office').hidden = false;
  let shownDay = '', office = null;

  async function loadTeam(force) {
    const d = $('#t-date')?.value || todayStr();
    if (!force && d === shownDay) return;
    shownDay = d;
    const [m, s, c, p, o] = await Promise.all([
      sb.from('members').select('email,name,role,status'),
      sb.from('shifts').select('user_email,type,start_time,end_time').eq('day', d),
      sb.from('checkins').select('*').eq('day', d),
      sb.from('presence').select('user_email,kind,inside,dist,at,note').eq('day', d).order('at'),
      sb.from('office').select('*').eq('id', 1).maybeSingle()
    ]);
    office = o.data;
    renderOffice();
    const names = Object.fromEntries((m.data || []).map(x => [x.email, x.name]));
    const shifts = Object.fromEntries((s.data || []).map(x => [x.user_email, x]));
    const cis = Object.fromEntries((c.data || []).map(x => [x.user_email, x]));
    const pres = {}; for (const x of p.data || []) (pres[x.user_email] ||= []).push(x);
    const ids = [...new Set([...(s.data || []).filter(x => x.type === 'office').map(x => x.user_email), ...Object.keys(cis)])]
      .filter(id => names[id]).sort((a, b) => names[a].localeCompare(names[b]));
    const isToday = d === todayStr(), past = d < todayStr();
    $('#off-sum').textContent = ids.length ? `${Object.keys(cis).filter(i => ids.includes(i)).length} of ${ids.length} on an office shift checked in.` : '';
    if (!ids.length) { $('#off-tab').innerHTML = '<div class="empty-state">No one is on an office shift on this day.</div>'; return; }
    $('#off-tab').innerHTML = `<table class="stack"><thead><tr><th>Name</th><th>Shift</th><th>Checked in</th><th>Distance</th><th>Presence checks</th><th>Checked out</th><th>Status</th></tr></thead><tbody>${ids.map(id => {
      const sh = shifts[id], ci = cis[id], pr = pres[id] || [], pings = pr.filter(x => x.kind === 'ping'), ref = pr.filter(x => x.kind === 'refused');
      const late = ci && sh?.start_time && /^\d\d:\d\d$/.test(sh.start_time) && hm(ci.in_at) > sh.start_time;
      const due = sh?.start_time && /^\d\d:\d\d$/.test(sh.start_time) ? sh.start_time : '08:00';
      let status;
      if (ci) status = ci.out_at ? (ci.left_early ? '<span class="st miss">Left early</span>' : '<span class="st sent">Checked out</span>')
        : isToday ? `<span class="st sent">At office</span>` : '<span class="st none">No check-out</span>';
      else status = (past || (isToday && nowHM() > due)) ? '<span class="st miss">Not checked in</span>' : '<span class="st none">Not yet</span>';
      if (late) status += ' <span class="st prog">Late</span>';
      const outside = pings.filter(x => !x.inside).length;
      const refNote = ref.length ? `<div class="m">${ref.length} refused attempt${ref.length > 1 ? 's' : ''}, last ${esc(far(ref[ref.length - 1].dist))} away at ${esc(hm(ref[ref.length - 1].at))}</div>` : '';
      return `<tr><td><b>${esc(names[id])}</b>${refNote}</td><td>${esc(sh ? (sh.type === 'office' ? 'Office' : sh.type) + (sh.start_time ? ` ${sh.start_time}–${sh.end_time || ''}` : '') : '—')}</td>
        <td>${ci ? esc(hm(ci.in_at)) : '—'}</td><td>${ci ? esc(far(ci.in_dist)) : '—'}</td>
        <td>${pings.length ? `${pings.length - outside} of ${pings.length} at office${outside ? ` <span class="st miss">${outside} away</span>` : ''}` : '—'}</td>
        <td>${ci?.out_at ? esc(hm(ci.out_at)) : '—'}</td><td>${status}</td></tr>`;
    }).join('')}</tbody></table>`;
  }

  function renderOffice() {
    const box = $('#off-loc');
    const map = office ? `<a href="https://www.google.com/maps?q=${office.lat},${office.lng}" target="_blank" rel="noopener">View on map</a>` : '';
    let h = office
      ? `<p class="sub" style="margin:0"><b>${esc(office.name)}</b>: staff must be within <b>${office.radius_m} m</b> of this point to check in. ${map}<br><span class="m">Set ${esc(new Date(office.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}.</span></p>`
      : `<p class="notice" style="margin:0">The office location isn’t set yet, so staff can’t check in. ${bdm ? 'Stand in the office and tap the button below.' : 'The BDM sets it.'}</p>`;
    if (bdm) h += `<details class="offset"${office ? '' : ' open'}><summary>${office ? 'Change the office location' : 'Set the office location'}</summary>
      <p class="m">Do this while you are standing inside the office, on your phone with Location turned on.</p>
      <div class="offrow"><label class="f">Office name<input id="off-name" value="${esc(office?.name || 'Head office')}" maxlength="120"></label>
      <label class="f">Allowed distance<select id="off-rad">${[75, 100, 150, 250, 500].map(r => `<option value="${r}"${(office?.radius_m || 150) === r ? ' selected' : ''}>${r} m</option>`).join('')}</select></label></div>
      <div class="btns" style="justify-content:flex-start"><button class="primary" id="off-set" type="button">📍 Set office location to where I am now</button></div>
      <p class="ci-msg" id="off-msg" role="status"></p></details>`;
    if (box.dataset.h === h) return;
    const open = box.querySelector('details')?.open;
    box.innerHTML = h; box.dataset.h = h;
    if (open) box.querySelector('details').open = true;
    $('#off-set')?.addEventListener('click', setOffice);
  }

  async function setOffice() {
    const b = $('#off-set'), msg = $('#off-msg');
    if (office && !confirm('Replace the office location with where you are now?')) return;
    b.disabled = true; b.textContent = 'Finding your location…'; msg.textContent = ''; msg.classList.remove('bad');
    try {
      const c = await getPos();
      if (c.accuracy > 100) throw new Error(`Your location is only accurate to about ${Math.round(c.accuracy)} m. Use your phone with GPS on, step near a window, and try again.`);
      const { data, error } = await sb.rpc('set_office', { p_name: $('#off-name').value, p_lat: c.latitude, p_lng: c.longitude, p_radius: +$('#off-rad').value });
      if (error) throw error;
      office = data; delete $('#off-loc').dataset.h; renderOffice();
      $('#off-msg').textContent = `Office location saved (accurate to about ${Math.round(c.accuracy)} m).`;
    } catch (e) { const m = $('#off-msg'); m.textContent = errText(e); m.classList.add('bad'); const bb = $('#off-set'); if (bb) { bb.disabled = false; bb.textContent = '📍 Set office location to where I am now'; } }
  }

  loadTeam(true).catch(() => {});
  setInterval(() => loadTeam(false).catch(() => {}), 1500);
  setInterval(() => loadTeam(true).catch(() => {}), 60 * 1000);
})();
