/* Weekly report (BDM and HOD).
   One complete picture of a Mon–Sun week: team totals against target, a scorecard per person,
   a day-by-day grid, office attendance, the activity mix, every site visit, and each person's
   end-of-day reports. Printable (Save as PDF) and downloadable as CSV.
   A summary of it is also sent to the BDM's phone every Saturday at 08:00. */
(() => {
  const ctx = window.__petraChat;
  if (!ctx || !['bdm', 'hod'].includes(ctx.profile?.role)) return;
  const { sb } = ctx;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const TZ = 'Africa/Accra';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const add = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const monday = s => add(s, -((parse(s).getDay() + 6) % 7));
  const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const hm = t => t ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(t)) : '';
  const fd = (s, o) => parse(s).toLocaleDateString('en-GB', o || { weekday: 'short', day: 'numeric', month: 'short' });
  const DUTY = new Set(['office', 'field', 'remote']);
  const SHIFT = { office: 'Office', field: 'Field', remote: 'Remote', off: 'Off', leave: 'Leave' };
  const TYPES = [['call', 'Calls'], ['email', 'Emails'], ['visit', 'Site visits']];
  const pct = (a, b) => b ? Math.round(100 * a / b) : null;

  /* Monday to Wednesday: open last week (it has just finished). Thursday onwards: this week. */
  const defaultWeek = () => { const t = todayStr(), m = monday(t); return (parse(t).getDay() + 6) % 7 <= 2 ? add(m, -7) : m; };
  let ws = defaultWeek(), data = null, loading = false, loadedKey = '';

  const fmtRange = () => { const e = add(ws, 6), M = s => parse(s).toLocaleDateString('en-GB', { month: 'long' }); return `Monday ${parse(ws).getDate()}${M(ws) !== M(e) ? ' ' + M(ws) : ''} – Sunday ${parse(e).getDate()} ${M(e)} ${parse(e).getFullYear()}`; };

  async function load(force) {
    const key = ws;
    if (loading || (!force && loadedKey === key && data)) return;
    loading = true;
    const we = add(ws, 6);
    try {
      const [m, s, l, c, o] = await Promise.all([
        sb.from('members').select('email,name,role,status,target_calls,target_emails,target_visits'),
        sb.from('shifts').select('user_email,day,type,start_time,end_time').gte('day', ws).lte('day', we),
        sb.from('day_logs').select('user_email,day,acts,summary,outcomes,next_steps,sent_at,late').gte('day', ws).lte('day', we),
        sb.from('checkins').select('user_email,day,in_at,in_dist,out_at,left_early,shift_start').gte('day', ws).lte('day', we),
        sb.from('office').select('id').eq('id', 1).maybeSingle()
      ]);
      for (const r of [m, s, l, c]) if (r.error) throw r.error;
      if (key !== ws) return;
      data = compute(m.data || [], s.data || [], l.data || [], c.data || [], !!o.data);
      loadedKey = key;
      render();
    } catch (e) {
      $('#wr-body').innerHTML = `<p class="notice">The weekly report couldn’t load: ${esc(e.message || e)}. Tap ↻ Refresh to try again.</p>`;
    } finally { loading = false; }
  }

  function compute(members, shifts, logs, cis, officeSet) {
    const t = todayStr(), days = Array.from({ length: 7 }, (_, i) => add(ws, i));
    const key = (e, d) => e + '|' + d;
    const S = new Map(shifts.map(x => [key(x.user_email, x.day), x]));
    const L = new Map(logs.map(x => [key(x.user_email, x.day), x]));
    const C = new Map(cis.map(x => [key(x.user_email, x.day), x]));
    const people = [], visits = [], purposes = {};
    for (const m of members.filter(x => x.role === 'staff')) {
      const p = { email: m.email, name: m.name, active: m.status === 'Active', days: [], c: 0, e: 0, v: 0, tc: 0, te: 0, tv: 0,
        duty: 0, sent: 0, late: 0, miss: 0, hitDays: 0, offDays: 0, ciN: 0, ciLate: 0, ciEarly: 0, ciNoOut: 0, ciMiss: 0, idle: 0 };
      for (const d of days) {
        const sh = S.get(key(m.email, d)), lg = L.get(key(m.email, d)), ci = C.get(key(m.email, d));
        const acts = Array.isArray(lg?.acts) ? lg.acts : [];
        const n = { call: 0, email: 0, visit: 0 };
        for (const a of acts) {
          if (!(a.type in n)) continue;
          n[a.type]++;
          const pu = (a.purpose || 'Other').trim() || 'Other';
          (purposes[pu] ||= { call: 0, email: 0, visit: 0 })[a.type]++;
          if (a.type === 'visit') visits.push({ day: d, time: a.time || '', name: m.name, who: a.who || '', where: a.where || '', purpose: a.purpose || '', outcome: a.outcome || '' });
        }
        const duty = DUTY.has(sh?.type), counted = duty && d <= t;
        const tg = counted ? { call: m.target_calls ?? 0, email: m.target_emails ?? 0, visit: m.target_visits ?? 0 } : null;
        const sent = !!lg?.sent_at, missed = duty && !sent && d < t;
        const office = sh?.type === 'office';
        const ciLate = !!(ci && sh?.start_time && /^\d\d:\d\d$/.test(sh.start_time) && hm(ci.in_at) > sh.start_time);
        const day = { d, sh, lg, ci, n, tg, duty, sent, late: sent && lg.late, missed, office, ciLate,
          hit: !!tg && n.call >= tg.call && n.email >= tg.email && n.visit >= tg.visit && tg.call + tg.email + tg.visit > 0 };
        p.days.push(day);
        p.c += n.call; p.e += n.email; p.v += n.visit;
        if (tg) { p.tc += tg.call; p.te += tg.email; p.tv += tg.visit; }
        if (duty) p.duty++;
        if (sent) { p.sent++; if (lg.late) p.late++; }
        if (missed) p.miss++;
        if (day.hit) p.hitDays++;
        if (counted && n.call + n.email + n.visit === 0 && d < t) p.idle++;
        if (office && d <= t) {
          p.offDays++;
          if (ci) { p.ciN++; if (ciLate) p.ciLate++; if (ci.left_early) p.ciEarly++; if (!ci.out_at && d < t) p.ciNoOut++; }
          else if (officeSet && d < t) p.ciMiss++;
        }
      }
      p.all = p.c + p.e + p.v;
      const T = p.tc + p.te + p.tv;
      p.score = T ? Math.round(100 * (Math.min(p.c, p.tc) + Math.min(p.e, p.te) + Math.min(p.v, p.tv)) / T) : null;
      if (p.active || p.all || p.sent) if (p.duty || p.all || p.sent) people.push(p);
    }
    people.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.all - a.all || a.name.localeCompare(b.name));
    visits.sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
    const sum = k => people.reduce((s, p) => s + p[k], 0);
    const T = Object.fromEntries(['c', 'e', 'v', 'tc', 'te', 'tv', 'all', 'duty', 'sent', 'late', 'miss', 'hitDays', 'offDays', 'ciN', 'ciLate', 'ciEarly', 'ciNoOut', 'ciMiss', 'idle'].map(k => [k, sum(k)]));
    const tt = T.tc + T.te + T.tv;
    T.score = tt ? Math.round(100 * people.reduce((s, p) => s + Math.min(p.c, p.tc) + Math.min(p.e, p.te) + Math.min(p.v, p.tv), 0) / tt) : null;
    const dutyToDate = people.reduce((s, p) => s + p.days.filter(x => x.duty && x.d < t).length, 0);
    return { days, people, visits, purposes, T, officeSet, inProgress: add(ws, 6) >= t, today: t, dutyToDate };
  }

  const vt = (n, t) => t ? `<span class="${n >= t ? 'hit' : 'low'}">${n}</span><small>/${t}</small>` : String(n);
  const bar = p => p == null ? '—' : `<div class="wbar wr-bar ${p >= 80 ? 'ok' : p >= 50 ? 'mid' : 'bad'}"><i style="width:${Math.min(100, p)}%"></i><b>${p}%</b></div>`;

  function highlights(D) {
    const P = D.people, out = [];
    const scored = P.filter(p => p.score != null);
    if (scored.length) {
      const b = scored[0];
      out.push(`<b>Top performer:</b> ${esc(b.name)}, ${b.score}% of target (${b.c} calls, ${b.e} emails, ${b.v} site visits).`);
    }
    const most = (k, label) => { const x = [...P].sort((a, b) => b[k] - a[k])[0]; if (x && x[k] > 0) out.push(`<b>Most ${label}:</b> ${esc(x.name)} (${x[k]}).`); };
    most('c', 'calls'); most('v', 'site visits');
    const full = P.filter(p => p.duty && p.hitDays === p.days.filter(d => d.tg).length && p.hitDays > 0);
    if (full.length) out.push(`<b>Met every daily target:</b> ${full.map(p => esc(p.name)).join(', ')}.`);
    const low = scored.filter(p => p.score < 50);
    if (low.length) out.push(`<b>Below 50% of target:</b> ${low.map(p => `${esc(p.name)} (${p.score}%)`).join(', ')}.`);
    const miss = P.filter(p => p.miss);
    if (miss.length) out.push(`<b>Missed reports:</b> ${miss.map(p => `${esc(p.name)} (${p.miss})`).join(', ')}.`);
    const late = P.filter(p => p.late);
    if (late.length) out.push(`<b>Late reports:</b> ${late.map(p => `${esc(p.name)} (${p.late})`).join(', ')}.`);
    const idle = P.filter(p => p.idle);
    if (idle.length) out.push(`<b>Duty days with nothing logged:</b> ${idle.map(p => `${esc(p.name)} (${p.idle})`).join(', ')}.`);
    if (D.officeSet) {
      const nc = P.filter(p => p.ciMiss), lt = P.filter(p => p.ciLate), le = P.filter(p => p.ciEarly);
      if (nc.length) out.push(`<b>Didn’t check in at the office:</b> ${nc.map(p => `${esc(p.name)} (${p.ciMiss})`).join(', ')}.`);
      if (lt.length) out.push(`<b>Late to the office:</b> ${lt.map(p => `${esc(p.name)} (${p.ciLate})`).join(', ')}.`);
      if (le.length) out.push(`<b>Left the office early:</b> ${le.map(p => `${esc(p.name)} (${p.ciEarly})`).join(', ')}.`);
    } else if (D.T.offDays) out.push('<span class="m">Office check-ins start once the office pin at 113 Airport West is recorded.</span>');
    if (!miss.length && D.dutyToDate) out.push(`<b>Every report was sent</b> on the ${D.dutyToDate} duty days so far.`);
    return out;
  }

  function render() {
    const D = data; if (!D) return;
    $('#wr-range').textContent = fmtRange() + (D.inProgress ? ' · week in progress, figures to date' : '');
    $('#wr-this').disabled = ws === monday(todayStr());
    const T = D.T;
    $('#wr-stats').innerHTML = [
      [`${T.sent}<small>/${T.duty}</small>`, 'Reports sent (duty days)'],
      [T.score == null ? '—' : T.score + '%', 'Of target achieved'],
      [`${T.c}<small>/${T.tc}</small>`, 'Calls'],
      [`${T.e}<small>/${T.te}</small>`, 'Emails'],
      [`${T.v}<small>/${T.tv}</small>`, 'Site visits'],
      ...(D.officeSet && T.offDays ? [[`${T.ciN}<small>/${T.offDays}</small>`, 'Office check-ins']] : [])
    ].map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('');
    if (!D.people.length) { $('#wr-body').innerHTML = '<div class="empty-state">No one was on duty and nothing was logged in this week.</div>'; return; }

    const P = D.people, today = D.today;
    const hl = highlights(D);
    let h = `<div class="wrap sect"><h2>Highlights</h2><ul class="wr-hl card">${hl.map(x => `<li>${x}</li>`).join('') || '<li>Nothing to flag.</li>'}</ul></div>`;

    h += `<div class="wrap sect"><h2>Scorecard</h2><p class="sub">Targets count on duty days (Office, Field or Remote)${D.inProgress ? ' up to today' : ''}. “Of target” caps each activity at its target, so extra calls can’t hide missing site visits.</p>
      <table class="stack wr-tab"><thead><tr><th>Name</th><th>Of target</th><th class="n">Calls</th><th class="n">Emails</th><th class="n">Site visits</th><th class="n">Duty days</th><th class="n">Days all targets met</th><th class="n">Reports sent</th><th class="n">Missed</th>${D.officeSet ? '<th class="n">Office check-ins</th>' : ''}</tr></thead><tbody>
      ${P.map(p => `<tr><td><b>${esc(p.name)}</b>${p.active ? '' : ' <span class="m">(inactive)</span>'}</td><td>${bar(p.score)}</td>
        <td class="n">${vt(p.c, p.tc)}</td><td class="n">${vt(p.e, p.te)}</td><td class="n">${vt(p.v, p.tv)}</td>
        <td class="n">${p.duty}</td><td class="n">${p.hitDays}</td>
        <td class="n">${p.sent}${p.late ? ` <span class="m">(${p.late} late)</span>` : ''}</td>
        <td class="n">${p.miss ? `<span class="st miss">${p.miss}</span>` : '0'}</td>
        ${D.officeSet ? `<td class="n">${p.offDays ? `${p.ciN}/${p.offDays}${p.ciLate ? ` <span class="st prog">${p.ciLate} late</span>` : ''}${p.ciEarly ? ` <span class="st miss">${p.ciEarly} left early</span>` : ''}` : '—'}</td>` : ''}</tr>`).join('')}
      <tr class="tot"><td>Team</td><td>${T.score == null ? '—' : T.score + '%'}</td><td class="n">${T.c}/${T.tc}</td><td class="n">${T.e}/${T.te}</td><td class="n">${T.v}/${T.tv}</td><td class="n">${T.duty}</td><td class="n">${T.hitDays}</td><td class="n">${T.sent}</td><td class="n">${T.miss}</td>${D.officeSet ? `<td class="n">${T.ciN}/${T.offDays}</td>` : ''}</tr>
      </tbody></table></div>`;

    h += `<div class="wrap sect"><h2>Day by day</h2><p class="sub">Calls · emails · site visits each day, with the shift and report status. Green: all targets met. Red: report missed.</p>
      <div class="scroll"><table class="wr-grid"><thead><tr><th>Name</th>${D.days.map(d => `<th class="${d === today ? 'is-today' : ''}">${esc(fd(d))}</th>`).join('')}</tr></thead><tbody>
      ${P.map(p => `<tr><td><b>${esc(p.name)}</b></td>${p.days.map(x => {
        const sh = x.sh ? SHIFT[x.sh.type] || x.sh.type : '';
        const any = x.n.call + x.n.email + x.n.visit;
        if (!x.duty && !any && !x.sent) return `<td class="off">${esc(sh || '—')}</td>`;
        const rep = x.sent ? (x.late ? '<span class="st prog">Sent late</span>' : '<span class="st sent">Sent</span>') : x.missed ? '<span class="st miss">No report</span>' : x.d === today && x.duty ? '<span class="st none">Pending</span>' : '';
        const ci = x.office && data.officeSet ? (x.ci ? `<div class="m">In ${esc(hm(x.ci.in_at))}${x.ciLate ? ' (late)' : ''}${x.ci.out_at ? ` · out ${esc(hm(x.ci.out_at))}${x.ci.left_early ? ' (early)' : ''}` : ''}</div>` : x.d < today ? '<div class="m bad">No check-in</div>' : '') : '';
        return `<td class="${x.hit ? 'hitc' : x.missed ? 'missc' : ''}"><div class="m">${esc(sh)}</div><b>${x.n.call} · ${x.n.email} · ${x.n.visit}</b>${rep ? `<div>${rep}</div>` : ''}${ci}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div></div>`;

    const pu = Object.entries(D.purposes).map(([k, v]) => ({ k, ...v, t: v.call + v.email + v.visit })).sort((a, b) => b.t - a.t);
    if (pu.length) h += `<div class="wrap sect"><h2>What the team worked on</h2><p class="sub">Every logged activity, grouped by purpose.</p>
      <table class="stack wr-tab"><thead><tr><th>Purpose</th><th class="n">Calls</th><th class="n">Emails</th><th class="n">Site visits</th><th class="n">Total</th></tr></thead><tbody>
      ${pu.map(r => `<tr><td>${esc(r.k)}</td><td class="n">${r.call}</td><td class="n">${r.email}</td><td class="n">${r.visit}</td><td class="n"><b>${r.t}</b></td></tr>`).join('')}</tbody></table></div>`;

    h += `<div class="wrap sect"><h2>Site visits (${D.visits.length})</h2>${D.visits.length ? `<table class="stack wr-tab"><thead><tr><th>Day</th><th>Staff</th><th>Met</th><th>Where</th><th>Purpose</th><th>Outcome</th></tr></thead><tbody>
      ${D.visits.map(v => `<tr><td>${esc(fd(v.day))}${v.time ? ' ' + esc(v.time) : ''}</td><td>${esc(v.name)}</td><td>${esc(v.who)}</td><td>${esc(v.where)}</td><td>${esc(v.purpose)}</td><td>${esc(v.outcome)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state">No site visits were logged this week.</div>'}</div>`;

    h += `<div class="wrap sect"><h2>End-of-day reports</h2><p class="sub">What each person wrote each day. Tap a name to open it; when you print, they all open.</p>
      ${P.map(p => {
        const ds = p.days.filter(x => x.lg && (x.sent || x.lg.summary || x.lg.outcomes || x.lg.next_steps));
        return `<details class="wr-rep card"><summary><b>${esc(p.name)}</b> <span class="m">${p.sent} sent${p.miss ? ` · ${p.miss} missed` : ''}</span></summary>
          ${ds.length ? ds.map(x => `<div class="wr-day"><h4>${esc(fd(x.d, { weekday: 'long', day: 'numeric', month: 'long' }))} <span class="m">${x.n.call} calls · ${x.n.email} emails · ${x.n.visit} site visits · ${x.sent ? `sent ${esc(hm(x.lg.sent_at))}${x.late ? ' (late)' : ''}` : 'draft, not sent'}</span></h4>
            ${x.lg.summary ? `<p><b>Summary:</b> ${esc(x.lg.summary)}</p>` : ''}${x.lg.outcomes ? `<p><b>Outcomes:</b> ${esc(x.lg.outcomes)}</p>` : ''}${x.lg.next_steps ? `<p><b>Next steps:</b> ${esc(x.lg.next_steps)}</p>` : ''}</div>`).join('') : '<p class="m">No reports written this week.</p>'}
        </details>`;
      }).join('')}</div>`;
    h += `<p class="wrap m wr-gen">Generated ${esc(new Date().toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }))} · Tracker Homes Unit</p>`;
    $('#wr-body').innerHTML = h;
  }

  function summaryText() {
    const D = data; if (!D) return '';
    const T = D.T;
    const strip = s => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
    return [`Tracker Homes Unit · Weekly report`, fmtRange() + (D.inProgress ? ' (to date)' : ''),
      `Reports sent: ${T.sent} of ${T.duty} duty days${T.late ? ` (${T.late} late)` : ''}`,
      `Calls ${T.c}/${T.tc} · Emails ${T.e}/${T.te} · Site visits ${T.v}/${T.tv}${T.score != null ? ` · ${T.score}% of target` : ''}`,
      ...(D.officeSet && T.offDays ? [`Office check-ins: ${T.ciN} of ${T.offDays}`] : []), '',
      ...highlights(D).map(x => '• ' + strip(x)), '',
      ...D.people.map(p => `${p.name}: ${p.score ?? '—'}% · calls ${p.c}/${p.tc} · emails ${p.e}/${p.te} · visits ${p.v}/${p.tv} · reports ${p.sent}/${p.duty}${p.miss ? ` (${p.miss} missed)` : ''}`)
    ].join('\n');
  }

  function csv() {
    const D = data; if (!D) return;
    const q = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Name', 'Date', 'Shift', 'Calls', 'Call target', 'Emails', 'Email target', 'Site visits', 'Visit target', 'All targets met', 'Report sent', 'Sent at', 'Late', 'Checked in', 'Check-in late', 'Checked out', 'Left early', 'Summary', 'Outcomes', 'Next steps']];
    for (const p of D.people) for (const x of p.days) {
      if (!x.sh && !x.lg) continue;
      rows.push([p.name, x.d, x.sh ? SHIFT[x.sh.type] || x.sh.type : '', x.n.call, x.tg?.call ?? '', x.n.email, x.tg?.email ?? '', x.n.visit, x.tg?.visit ?? '',
        x.tg ? (x.hit ? 'Yes' : 'No') : '', x.sent ? 'Yes' : x.missed ? 'Missed' : 'No', x.sent ? hm(x.lg.sent_at) : '', x.late ? 'Yes' : '',
        x.ci ? hm(x.ci.in_at) : '', x.ciLate ? 'Yes' : '', x.ci?.out_at ? hm(x.ci.out_at) : '', x.ci?.left_early ? 'Yes' : '',
        x.lg?.summary || '', x.lg?.outcomes || '', x.lg?.next_steps || '']);
    }
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `tracker-homes-weekly-${ws}.csv`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  const go = n => { ws = n; data = null; $('#wr-body').innerHTML = '<p class="wrap m">Loading…</p>'; $('#wr-range').textContent = fmtRange(); load(true); };
  $('#wr-prev').addEventListener('click', () => go(add(ws, -7)));
  $('#wr-next').addEventListener('click', () => go(add(ws, 7)));
  $('#wr-this').addEventListener('click', () => go(monday(todayStr())));
  $('#wr-last').addEventListener('click', () => go(add(monday(todayStr()), -7)));
  $('#wr-print').addEventListener('click', () => { document.querySelectorAll('.wr-rep').forEach(d => d.open = true); window.print(); });
  $('#wr-csv').addEventListener('click', csv);
  $('#wr-copy').addEventListener('click', async () => {
    const b = $('#wr-copy');
    try { await navigator.clipboard.writeText(summaryText()); b.textContent = 'Copied ✓'; } catch { b.textContent = 'Copy failed'; }
    setTimeout(() => { b.textContent = 'Copy summary'; }, 1800);
  });
  window.addEventListener('beforeprint', () => document.querySelectorAll('.wr-rep').forEach(d => d.open = true));

  const visible = () => !$('#v-weekly').hidden;
  const tick = () => { if (visible()) load(false); };
  window.addEventListener('hashchange', () => setTimeout(tick, 0));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible()) load(true); });
  setInterval(() => { if (visible() && !document.hidden && data?.inProgress) load(true); }, 5 * 60 * 1000);
  $('#wr-range').textContent = fmtRange();
  setTimeout(tick, 0);
})();
