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

  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMobile = isIOS || /Android/i.test(navigator.userAgent);
  const BLOCKED = isIOS
    ? 'Location is blocked. On your iPhone: Settings → Privacy & Security → Location Services → turn it On, then Safari Websites → “While Using the App” and turn on Precise Location. Then come back and tap the button again.'
    : /Android/i.test(navigator.userAgent)
      ? 'Location is blocked. Pull down from the top of the screen and turn Location on. Then tap the ⓘ or lock icon next to the web address (or long-press the app icon → App info → Permissions) and allow Location. Then tap the button again.'
      : 'This computer won’t share its location. Please check in on your phone instead: open zelvoo.app/tracker on your phone, sign in, and tap Check in.';
  const errCode = e => e?.code || 0;
  const ua = navigator.userAgent, isAndroid = /Android/i.test(ua), iosChrome = isIOS && /CriOS/.test(ua);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const RADIUS = 45;
  /* Step-by-step "allow location" instructions for this phone and browser. */
  const STEPS = isIOS ? (iosChrome ? [
      'Open <b>Settings</b> → <b>Privacy &amp; Security</b> → <b>Location Services</b> and turn it <b>On</b>.',
      'On the same screen tap <b>Chrome</b> → choose <b>While Using the App</b> and turn on <b>Precise Location</b>.',
      'Come back here, reload the page and tap <b>Check in</b>. When asked, tap <b>Allow</b>.'
    ] : [
      'Open <b>Settings</b> → <b>Privacy &amp; Security</b> → <b>Location Services</b> and turn it <b>On</b>.',
      'On the same screen scroll to <b>Safari Websites</b> → choose <b>While Using the App</b> (or <b>Ask Next Time</b>) and turn on <b>Precise Location</b>.',
      standalone ? 'Come back to the Tracker Homes app and tap <b>Check in</b>. When asked, tap <b>Allow</b>.'
                 : 'In Safari, tap <b>aA</b> (or the icon) beside the web address → <b>Website Settings</b> → <b>Location</b> → <b>Allow</b>.',
      ...(standalone ? [] : ['Tap <b>Check in</b> again. When asked, tap <b>Allow</b>.'])
    ]) : isAndroid ? [
      'Pull down from the top of the screen and turn <b>Location</b> on.',
      standalone ? 'Press and hold the <b>Tracker Homes</b> app icon → <b>App info</b> → <b>Permissions</b> → <b>Location</b> → <b>Allow only while using the app</b>, and turn on <b>Use precise location</b>.'
                 : 'In Chrome, tap the icon to the left of the web address → <b>Permissions</b> (or <b>Site settings</b>) → <b>Location</b> → <b>Allow</b>.',
      'Come back here and tap <b>Check in</b>. When asked, tap <b>Allow</b> and choose <b>Precise</b>.'
    ] : [
      'Computers can’t give an exact location. Open <b>zelvoo.app/tracker</b> on your <b>phone</b>, sign in and check in there.'
    ];
  const stepsHTML = () => `<ol class="ci-steps">${STEPS.map(x => `<li>${x}</li>`).join('')}</ol>`;
  let perm = 'unknown';
  const watchPerm = cb => { try { navigator.permissions?.query({ name: 'geolocation' }).then(r => { perm = r.state; cb(); r.onchange = () => { perm = r.state; cb(); }; }, () => {}); } catch {} };

  /* Listens for up to `maxMs`, keeping the most precise reading; stops early once it's good enough.
     onProgress gets the accuracy (metres) of each reading so the button can show it improving. */
  function getPos(onProgress, goodEnough = 15, maxMs = 45000) {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) { const e = new Error(BLOCKED); e.code = 'none'; return rej(e); }
      let best = null, done = false, id = null;
      const finish = (ok, err) => {
        if (done) return; done = true; clearTimeout(timer);
        if (id !== null) navigator.geolocation.clearWatch(id);
        ok ? res(best) : rej(err);
      };
      const timer = setTimeout(() => best ? finish(true) : finish(false, Object.assign(new Error(
        isMobile ? 'Your phone couldn’t find its location. Turn on Location / GPS, step near a window or the door for a moment, and try again.'
                 : 'This computer couldn’t find its location. Please check in on your phone instead.'), { code: 'timeout' })), maxMs);
      id = navigator.geolocation.watchPosition(p => {
        if (!best || p.coords.accuracy < best.accuracy) best = p.coords;
        onProgress?.(Math.round(best.accuracy));
        if (best.accuracy <= goodEnough) finish(true);
      }, e => {
        if (e.code === 1) finish(false, Object.assign(new Error(BLOCKED), { code: 'blocked' }));
        // other errors: keep listening until the time limit, a later reading may still arrive
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: maxMs });
    });
  }

  /* ---------------- Staff: check in, stay locked, check out ---------------- */
  if (profile.role === 'staff') {
    const wrap = $('#ci-wrap'), card = $('#ci-card');
    let st = { shift: null, office: null, ci: null, pings: [], refused: 0 }, locked = false, busy = false, pingTimer = null, blockedNow = false, reminded = false;
    // Same rule as the server (shift_end_hm): empty or unlikely end times count as 17:00.
    const endHM = e => /^\d\d:\d\d$/.test(e || '') && e >= '12:00' && e <= '18:00' ? e : '17:00';
    watchPerm(() => { if (perm === 'granted') blockedNow = false; if (!busy) render(); });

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
        card.className = 'card ci need';
        h = `<h2>Record the office location and check in</h2>
          <p class="sub">You’re on an office shift today${hrs ? ` (${esc(hrs)})` : ''}. The exact location of the office at <b>113 Airport West</b> hasn’t been recorded yet. If you are <b>inside the office now</b>, tap the button: your current location becomes the office pin and you’re checked in. Everyone will then need to be within <b>${RADIUS} m</b> of it to check in, and <b>it can’t be changed</b>, so only do this from inside the office.</p>
          <div class="btns" style="justify-content:flex-start"><button class="primary" id="ci-pin" type="button"${busy ? ' disabled' : ''}>${busy ? 'Finding your exact location…' : '📍 I’m in the office: record it and check me in'}</button></div>
          <p class="m">Not in the office yet? Log your activities as usual and do this when you arrive.</p>`;
      } else if (!ci) {
        card.className = 'card ci need';
        h = `<h2>Check in at the office</h2>
          <p class="sub">You’re on an office shift today${hrs ? ` (${esc(hrs)})` : ''}. When you arrive, tap the button: your phone’s location must be within ${st.office?.radius_m || RADIUS} m of the office at 113 Airport West, and your check-in is then locked for your shift. You need to check in before you can log activities or send your report.</p>
          <div class="btns" style="justify-content:flex-start"><button class="primary" id="ci-go" type="button"${busy ? ' disabled' : ''}>${busy ? 'Finding your location…' : '📍 Check in at the office'}</button></div>`;
      } else if (!ci.out_at && nowHM() >= endHM(shift.end_time)) {
        // Closing time: remind them to check out; the server checks everyone out at 18:00.
        card.className = 'card ci need';
        h = `<h2>⏰ Time to check out</h2>
          <p class="sub">Your shift ${nowHM() > endHM(shift.end_time) ? 'ended' : 'ends'} at <b>${esc(endHM(shift.end_time))}</b>. Tap <b>Check out</b> before you leave the office. If you don’t, you’ll be checked out automatically at <b>18:00</b>.</p>
          <div class="btns" style="justify-content:flex-start"><button class="primary" id="ci-out" type="button"${busy ? ' disabled' : ''}>${busy ? 'Checking out…' : 'Check out now'}</button></div>`;
        if (!reminded) { reminded = true; setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300); }
      } else if (!ci.out_at) {
        card.className = 'card ci ok';
        const n = st.pings.length, inside = st.pings.filter(x => x.inside).length;
        h = `<h2>✓ Checked in at ${esc(hm(ci.in_at))}</h2>
          <p class="sub">At ${esc(office.name || 'the office')} (${esc(far(ci.in_dist))} from the pin). <b>Locked for your shift${shift.end_time ? ` until ${esc(shift.end_time)}` : ''}</b>: it can’t be changed. Keep this app open or check in on it during the day so your presence is confirmed.${n ? ` Presence checks so far: ${inside} of ${n} at the office.` : ''}</p>
          <div class="btns" style="justify-content:flex-start"><button class="ghost" id="ci-out" type="button"${busy ? ' disabled' : ''}>${busy ? 'Checking out…' : 'Check out'}</button></div>`;
      } else {
        card.className = 'card ci ok';
        h = ci.auto_out
          ? `<h2>Office day recorded</h2><p class="sub">Checked in at ${esc(hm(ci.in_at))}. You didn’t check out, so you were <b>checked out automatically at 18:00</b>. Remember to tap Check out when you leave. This record is locked.</p>`
          : `<h2>✓ Office day recorded</h2><p class="sub">Checked in at ${esc(hm(ci.in_at))}, checked out at ${esc(hm(ci.out_at))}${ci.left_early ? ' (before your shift ended)' : ''}. This record is locked.</p>`;
      }
      let help = '';
      if (!ci) {
        if (blockedNow || perm === 'denied') help = `<div class="ci-help bad"><b>📍 Location is turned off for Tracker Homes Unit.</b> You can’t check in until you allow it:${stepsHTML()}</div>`;
        else if (!isMobile) help = `<div class="ci-help"><b>📍 Check in on your phone.</b> ${STEPS[0]}</div>`;
        else if (perm !== 'granted') help = `<div class="ci-help"><b>📍 Allow your location.</b> When you tap the button, your phone will ask to use your location: tap <b>Allow</b>${isIOS ? ' (or <b>Allow While Using App</b>)' : ''} and keep <b>Precise</b> on. Make sure Location / GPS is switched on. <details><summary>Not asked, or tapped Don’t Allow?</summary>${stepsHTML()}</details></div>`;
      }
      card.innerHTML = h + `<p class="ci-msg${bad ? ' bad' : ''}" role="status">${esc(msg)}</p>` + help;
      $('#ci-go')?.addEventListener('click', checkIn);
      $('#ci-pin')?.addEventListener('click', pinAndCheckIn);
      $('#ci-out')?.addEventListener('click', checkOut);
      if (ci && !ci.out_at) startPings(); else stopPings();
    }

    async function checkIn() {
      if (busy) return; busy = true; render();
      const prog = acc => { const b = $('#ci-go'); if (b) b.textContent = `Finding your location… ±${acc} m`; };
      let c;
      try { c = await getPos(prog, 15, 45000); blockedNow = false; }
      catch (e) {
        busy = false; blockedNow = e.code === 'blocked' || e.code === 'none';
        render(blockedNow ? 'Your phone refused to share your location. Follow the steps below, then tap the button again.' : errText(e), true);
        sb.rpc('log_checkin_problem', { p_note: `phone: ${e.code || 'error'} (${isIOS ? 'iPhone' : /Android/i.test(navigator.userAgent) ? 'Android' : 'computer'})` }).then(() => {}, () => {});
        return;
      }
      try {
        const { data, error } = await sb.rpc('check_in', { p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy });
        if (error) throw error;
        if (!data?.ok) { busy = false; st.refused++; return render(data?.message || 'Check-in refused.', true); }
        st.ci = data.checkin; busy = false; render('You’re checked in. You can log activities now.');
        const m = $('#formmsg'); if (m && /Check in at the office/.test(m.textContent)) m.textContent = '';
      } catch (e) { busy = false; render(errText(e), true); }
    }

    async function pinAndCheckIn() {
      if (busy) return;
      if (!confirm('Are you inside the office at 113 Airport West right now? Your current location will be locked as the office for everyone.')) return;
      busy = true; render();
      let c;
      try { c = await getPos(acc => { const b = $('#ci-pin'); if (b) b.textContent = `Finding your exact location… ±${acc} m`; }, 10, 60000); blockedNow = false; }
      catch (e) {
        busy = false; blockedNow = e.code === 'blocked' || e.code === 'none';
        render(blockedNow ? 'Your phone refused to share your location. Follow the steps below, then tap the button again.' : errText(e), true);
        sb.rpc('log_checkin_problem', { p_note: `phone: ${e.code || 'error'} while recording office` }).then(() => {}, () => {});
        return;
      }
      const set = await sb.rpc('set_office', { p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy });
      if (set.error && !/locked/.test(set.error.message)) { busy = false; return render(errText(set.error), true); }
      if (set.data) st.office = set.data;
      else { const o = await sb.from('office').select('name,lat,lng,radius_m').eq('id', 1).maybeSingle(); st.office = o.data; }
      const { data, error } = await sb.rpc('check_in', { p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy });
      busy = false;
      if (error) return render(errText(error), true);
      if (!data?.ok) return render(data?.message || 'Check-in refused.', true);
      st.ci = data.checkin;
      render(set.data ? 'Office location recorded and locked. You’re checked in.' : 'You’re checked in.');
    }

    async function checkOut() {
      if (busy) return;
      const end = st.shift?.end_time;
      if (end && /^\d\d:\d\d$/.test(end) && nowHM() < end && !confirm(`Your shift ends at ${end}. Checking out now records that you left early. Check out?`)) return;
      busy = true; render();
      let c = null; try { c = await getPos(null, 30, 20000); } catch {}
      const { data, error } = await sb.rpc('check_out', { p_lat: c?.latitude ?? null, p_lng: c?.longitude ?? null, p_acc: c?.accuracy ?? null });
      busy = false;
      if (error) return render(errText(error), true);
      st.ci = data; render('Checked out. Have a good evening.');
    }

    async function ping() {
      if (document.visibilityState !== 'visible' || !st.ci || st.ci.out_at) return;
      const end = st.shift?.end_time; if (end && /^\d\d:\d\d$/.test(end) && nowHM() > end) return;
      try {
        const c = await getPos(null, 20, 30000);
        const { data } = await sb.rpc('presence_ping', { p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy });
        if (data !== null && data !== undefined) { st.pings.push({ kind: 'ping', inside: data }); render(); }
      } catch {}
    }
    function startPings() { if (!pingTimer) { pingTimer = setInterval(ping, 20 * 60 * 1000); setTimeout(ping, 15000); } }
    function stopPings() { clearInterval(pingTimer); pingTimer = null; }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { load().catch(() => {}); ping(); } });

    load().catch(() => {});
    setInterval(() => load().catch(() => {}), 5 * 60 * 1000);
    setInterval(() => { if (!busy && st.ci && !st.ci.out_at) render(); }, 60 * 1000);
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
      if (ci) status = ci.out_at ? (ci.auto_out ? '<span class="st prog">Auto check-out 18:00</span>' : ci.left_early ? '<span class="st miss">Left early</span>' : '<span class="st sent">Checked out</span>')
        : isToday ? `<span class="st sent">At office</span>` : '<span class="st none">No check-out</span>';
      else status = (past || (isToday && nowHM() > due)) ? '<span class="st miss">Not checked in</span>' : '<span class="st none">Not yet</span>';
      if (late) status += ' <span class="st prog">Late</span>';
      const outside = pings.filter(x => !x.inside).length;
      const last = ref[ref.length - 1];
      const refNote = ref.length ? `<div class="m">${ref.length} failed attempt${ref.length > 1 ? 's' : ''}; last at ${esc(hm(last.at))}: ${last.dist != null ? esc(far(last.dist)) + ' away' : esc(last.note || 'location failed on the phone')}</div>` : '';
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
      ? `<p class="sub" style="margin:0"><b>🔒 ${esc(office.name)}</b>: staff on an Office shift must be within <b>${office.radius_m} m</b> of this point to check in. ${map}<br><span class="m">Pinned ${esc(new Date(office.updated_at).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}. The office location is locked and can’t be changed.</span></p>`
      : `<p class="notice" style="margin:0">Office: <b>113 Airport West, Accra</b>. Its exact pin hasn’t been recorded yet. The first person on an Office shift to arrive can record it from their phone (My day)${bdm ? ', or you can do it below' : ', or the BDM can'}. It must be done from inside the office and is then locked.</p>`;
    if (bdm && !office) h += `<div class="offset">
      <p class="sub"><b>Record the office pin (one time only).</b> Stand inside the office at 113 Airport West on your phone, with Location / GPS on, and wait a few seconds. Staff will need to be within <b>${RADIUS} m</b> of this exact spot to check in. <b>Once recorded it’s locked and can’t be changed</b>, so make sure you’re in the office.</p>
      <div class="btns" style="justify-content:flex-start"><button class="primary" id="off-set" type="button">📍 I’m in the office: record and lock the pin</button></div>
      <p class="ci-msg" id="off-msg" role="status"></p></div>`;
    if (box.dataset.h === h) return;
    box.innerHTML = h; box.dataset.h = h;
    $('#off-set')?.addEventListener('click', setOffice);
  }

  async function setOffice() {
    const b = $('#off-set'), msg = $('#off-msg');
    if (!confirm('Record your current location as the office at 113 Airport West? It will be locked permanently. Only do this while you are inside the office.')) return;
    b.disabled = true; b.textContent = 'Finding your exact location…'; msg.textContent = ''; msg.classList.remove('bad');
    try {
      const c = await getPos(acc => { const bb = $('#off-set'); if (bb) bb.textContent = `Finding your exact location… ±${acc} m`; }, 10, 60000);
      const { data, error } = await sb.rpc('set_office', { p_lat: c.latitude, p_lng: c.longitude, p_acc: c.accuracy });
      if (error) throw error;
      office = data; delete $('#off-loc').dataset.h; renderOffice();
    } catch (e) { const m = $('#off-msg'); m.textContent = errText(e); m.classList.add('bad'); const bb = $('#off-set'); if (bb) { bb.disabled = false; bb.textContent = '📍 I’m in the office: record and lock the pin'; } }
  }

  loadTeam(true).catch(() => {});
  setInterval(() => loadTeam(false).catch(() => {}), 1500);
  setInterval(() => loadTeam(true).catch(() => {}), 60 * 1000);
})();
