/* FullPot admin backend */
(function () {
  "use strict";
  const API = "/api/fullpot/";
  const $ = s => document.querySelector(s);
  const app = $("#app");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const gh = x => "GH₵" + Number(x || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const when = t => { const d = new Date(t), s = (Date.now() - d) / 1000; return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
  const STAGES = ["Placed", "Picking", "Packed", "On the way", "Delivered"];
  let me = null, tab = "overview", timer = null, names = {};
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2400); }
  async function call(path, body) {
    const r = await fetch(API + path, { method: body ? "POST" : "GET", credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && !/^admin\/(login|forgot|reset)/.test(path)) { me = null; login(j.error); throw new Error("signed out"); }
    if (!r.ok) throw new Error(j.error || "Request failed");
    return j;
  }
  const addNames = list => (list || []).forEach(c => { names[c.id] = c; });
  const who = e => e.customer_id && names[e.customer_id] ? esc(names[e.customer_id].name || names[e.customer_id].phone) : e.customer_id ? "Customer" : e.anon_id ? "Visitor " + esc(String(e.anon_id).slice(0, 4)) : "System";
  function describe(e) {
    const d = e.data || {};
    switch (e.type) {
      case "screen": return "opened <b>" + esc(e.screen) + "</b>";
      case "tap": return "tapped <b>" + esc(d.label || d.go || d.act || d.id || "button") + "</b>" + (e.screen ? " on " + esc(e.screen) : "");
      case "app_open": return "opened the app" + (d.ref ? " from " + esc(d.ref) : "");
      case "otp_sent": return "requested a sign-in code (" + esc(d.phone) + (d.test ? ", test mode" : "") + ")";
      case "signup": return "<b>signed up</b>";
      case "login": return "signed in";
      case "logout": return "signed out";
      case "order_placed": return "<b>placed order " + esc(d.order) + "</b> · " + gh(d.total) + " · " + esc(d.pay);
      case "checkout_submitted": return "submitted checkout " + esc(d.order);
      case "order_cancelled": return "<b>cancelled</b> " + esc(d.order);
      case "order_rated": return "rated " + esc(d.order) + " " + "★".repeat(d.stars || 0);
      case "order_stage": return esc(d.order) + " moved to <b>" + STAGES[d.stage] + "</b> by " + esc(d.by);
      case "payment_paid": return "<b>paid</b> " + esc(d.order) + " · " + gh(d.total);
      case "payment_failed": return "payment failed for " + esc(d.order);
      case "ai_question": return "asked AI: <i>" + esc(d.q) + "</i>";
      case "ai_call": return "used the AI assistant";
      case "support_request": return "<b>sent a support request</b>";
      default: return esc(e.type.replace(/_/g, " ")) + (Object.keys(d).length ? " <span class='d'>" + esc(JSON.stringify(d).slice(0, 120)) + "</span>" : "");
    }
  }
  const feed = list => list.length ? list.map(e => `<div class="ev"><time>${when(e.created_at)}</time><div><span class="who">${who(e)}</span> ${describe(e)}</div></div>`).join("") : `<p class="muted">Nothing yet.</p>`;
  const payTag = o => `<span class="tag ${esc(o.pay_status)}">${esc(String(o.pay_status).replace(/_/g, " "))}</span>`;
  const stageTag = o => o.cancelled ? `<span class="tag cx">Cancelled</span>` : `<span class="tag s${o.stage}">${STAGES[o.stage]}</span>`;

  function login(msg) {
    clearInterval(timer);
    app.innerHTML = `<form class="login" id="lf"><img src="img/fp-logo.svg" alt="FullPot"><h1>Admin sign in</h1><p class="muted">See every order, customer and action on FullPot.</p>
      <label>Username or email</label><input id="u" autocomplete="username" required><label>Password</label><input id="p" type="password" autocomplete="current-password" required>
      <div class="err" id="le">${esc(msg || "")}</div><button class="btn" style="width:100%;margin-top:8px">Sign in</button>
      <p style="text-align:center;margin:14px 0 0"><a href="#" id="fg" style="color:var(--mute)">Forgot password?</a></p></form>`;
    $("#fg").onclick = e => { e.preventDefault(); forgot($("#u").value); };
    $("#lf").onsubmit = async e => {
      e.preventDefault(); const b = e.target.querySelector("button"); b.disabled = true;
      try {
        const r = await call("admin/login", { username: $("#u").value.trim(), password: $("#p").value });
        if (r.need_code) return codeStep(r);
        me = r.admin; shell();
      } catch (err) { $("#le").textContent = err.message; b.disabled = false; }
    };
  }
  function codeStep(r) {
    app.innerHTML = `<form class="login" id="cf"><img src="img/fp-logo.svg" alt="FullPot"><h1>Check your email</h1><p class="muted">We sent a 6-digit sign-in code to <b>${esc(r.email)}</b>. It expires in 10 minutes.</p>
      <label>Sign-in code</label><input id="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>
      <div class="err" id="ce"></div><button class="btn" style="width:100%;margin-top:8px">Verify and sign in</button>
      <p style="text-align:center;margin:14px 0 0"><a href="#" id="bk" style="color:var(--mute)">Back</a></p></form>`;
    $("#c").focus(); $("#bk").onclick = e => { e.preventDefault(); login(); };
    $("#cf").onsubmit = async e => {
      e.preventDefault();
      try { const x = await call("admin/login/code", { ticket: r.ticket, code: $("#c").value }); me = x.admin; shell(); }
      catch (err) { $("#ce").textContent = err.message; }
    };
  }
  function forgot(prefill) {
    app.innerHTML = `<form class="login" id="ff"><img src="img/fp-logo.svg" alt="FullPot"><h1>Reset password</h1><p class="muted">We'll email a reset code to the address saved on your admin account.</p>
      <label>Username or email</label><input id="fl" value="${esc(prefill || "")}" required>
      <div class="err" id="fe"></div><button class="btn" style="width:100%;margin-top:8px">Email me a code</button>
      <p style="text-align:center;margin:14px 0 0"><a href="#" id="bk" style="color:var(--mute)">Back to sign in</a></p></form>`;
    $("#bk").onclick = e => { e.preventDefault(); login(); };
    $("#ff").onsubmit = async e => {
      e.preventDefault(); const l = $("#fl").value.trim();
      try { await call("admin/forgot", { login: l }); } catch (err) { return ($("#fe").textContent = err.message); }
      app.innerHTML = `<form class="login" id="rf"><img src="img/fp-logo.svg" alt="FullPot"><h1>Enter your reset code</h1><p class="muted">If that account has an email address, a code is on its way.</p>
        <label>Reset code</label><input id="rc" inputmode="numeric" maxlength="6" required><label>New password (10+ characters)</label><input id="rp" type="password" autocomplete="new-password" minlength="10" required>
        <div class="err" id="re"></div><button class="btn" style="width:100%;margin-top:8px">Set new password</button></form>`;
      $("#rf").onsubmit = async ev => {
        ev.preventDefault();
        try { await call("admin/reset", { login: l, code: $("#rc").value, password: $("#rp").value }); login("Password changed. Sign in with your new password."); $("#le").style.color = "#0b6b3a"; }
        catch (err) { $("#re").textContent = err.message; }
      };
    };
  }
  function shell() {
    app.innerHTML = `<header><img src="img/fp-logo.svg" alt=""><div><b>FullPot Admin</b><br><small>Live platform activity</small></div><span class="sp"></span><small>${esc(me.name)}</small><button class="btn o s" id="lo">Sign out</button></header>
      <nav id="nav"></nav><main id="main"></main>`;
    $("#lo").onclick = async () => { await call("admin/logout", {}).catch(() => {}); me = null; login(); };
    // Links from FULLPOT emails: ?tab=support, ?tab=orders&q=FP-123
    const qs = new URLSearchParams(location.search), qt = qs.get("tab"), qo = qs.get("q");
    if (["overview", "money", "revenue", "orders", "riders", "customers", "activity", "notify", "catalog", "partners", "support", "settings"].includes(qt)) tab = qt;
    if (qt || qo) history.replaceState(null, "", location.pathname);
    go(tab);
    if (qo && /^FP-\d+$/.test(qo)) call("admin/orders?q=" + encodeURIComponent(qo)).then(x => { const o = (x.orders || []).find(y => y.id === qo); if (o) orderModal(o); }).catch(() => {});
  }
  function navBar(counts) {
    const T = [["overview", "Overview"], ["money", "Money"], ["revenue", "Revenue"], ["orders", "Orders"], ["riders", "Riders"], ["customers", "Customers"], ["activity", "Activity"], ["notify", "Notifications"], ["catalog", "Catalogue"], ["partners", "Partners"], ["support", "Support"], ["settings", "Settings"]];
    $("#nav").innerHTML = T.map(([k, t]) => `<button data-t="${k}"${tab === k ? " aria-current=page" : ""}>${t}${counts && counts[k] ? `<span class="n">${counts[k]}</span>` : ""}</button>`).join("");
    $("#nav").onclick = e => { const b = e.target.closest("button"); if (b) go(b.dataset.t); };
  }
  let counts = {};
  function go(t) {
    tab = t; clearInterval(timer); navBar(counts);
    const main = $("#main"); main.onclick = null; main.innerHTML = `<p class="muted">Loading…</p>`;
    const V = { overview, money, revenue, orders, riders, customers, activity, notify, catalog, partners, support, settings }[t];
    const run = () => V(main).catch(e => { if (e.message !== "signed out") main.innerHTML = `<p class="err">${esc(e.message)}</p>`; });
    run();
    if (["overview", "activity", "orders", "riders"].includes(t)) timer = setInterval(() => { if (!document.querySelector(".modal")) run(); }, 10000);
  }

  /* ---------- Overview: the pro dashboard ---------- */
  const ghc = x => { const n = Number(x || 0); return "GH₵" + (n >= 10000 ? (n / 1000).toFixed(1) + "K" : n.toLocaleString("en-GH", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })); };
  const dayKey = i => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
  function spark(vals) {
    const w = 120, h = 34, mx = Math.max(1, ...vals), st = w / Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => [i * st, h - 3 - (v / mx) * (h - 8)]);
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const last = pts[pts.length - 1];
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d} L${w} ${h} L0 ${h}Z" fill="var(--red)" opacity=".08"/><path d="${d}" fill="none" stroke="var(--red)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="var(--red)" stroke="#fff" stroke-width="2"/></svg>`;
  }
  function delta(now, before, money) {
    if (!before && !now) return `<span class="dl flat">No change vs yesterday</span>`;
    if (!before) return `<span class="dl up">▲ New today</span>`;
    const p = Math.round((now - before) / before * 100);
    return `<span class="dl ${p > 0 ? "up" : p < 0 ? "down" : "flat"}">${p > 0 ? "▲" : p < 0 ? "▼" : "•"} ${Math.abs(p)}% <em>vs ${money ? ghc(before) : before} yesterday</em></span>`;
  }
  function barChart(days, key) {
    const W = 720, H = 240, L = 62, B = 26, T = 12, R = 8, n = days.length, iw = W - L - R, ih = H - T - B;
    const vals = days.map(d => d[1][key]), mx0 = Math.max(...vals, key === "revenue" ? 100 : 4);
    const step = Math.pow(10, Math.floor(Math.log10(mx0 / 3))), nice = [1, 2, 2.5, 5, 10].map(m => m * step).find(s => mx0 / s <= 4) || step * 10, mx = Math.ceil(mx0 / nice) * nice;
    const bw = Math.min(30, iw / n * 0.62), y = v => T + ih - v / mx * ih, fmt = v => key === "revenue" ? ghc(v) : String(v);
    let g = "";
    for (let v = 0; v <= mx + 1e-9; v += nice) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? "#f0e8de" : "#d9cdbf"}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
    const bars = days.map(([d, v], i) => {
      const cx = L + iw / n * (i + .5), val = v[key], top = y(val), hgt = T + ih - top, r = Math.min(4, hgt);
      const path = hgt > 0.5 ? `M${cx - bw / 2} ${T + ih} V${top + r} Q${cx - bw / 2} ${top} ${cx - bw / 2 + r} ${top} H${cx + bw / 2 - r} Q${cx + bw / 2} ${top} ${cx + bw / 2} ${top + r} V${T + ih}Z` : "";
      const lab = new Date(d + "T12:00:00Z"), today = i === n - 1;
      return `<g class="bx" data-tip="${esc(lab.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }))}|${esc(v.orders + " order" + (v.orders === 1 ? "" : "s"))}|${esc(ghc(v.revenue))}">
        <rect x="${cx - iw / n / 2}" y="${T}" width="${iw / n}" height="${ih}" fill="transparent"/>${path ? `<path d="${path}" fill="${today ? "var(--red)" : "#f2a597"}"/>` : ""}
        <text x="${cx}" y="${H - 8}" text-anchor="middle"${today ? ' class="td"' : ""}>${today ? "Today" : lab.getUTCDate()}</text></g>`;
    }).join("");
    return `<svg class="bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${key === "revenue" ? "Money taken" : "Orders"} for the last ${n} days">${g}${bars}</svg>`;
  }
  async function overview(main) {
    const r = await call("admin/overview"); addNames(r.names);
    const s = r.stats; counts = { orders: s.ordersOpen, support: (s.supportOpen || 0) + (s.alertsOpen || 0) }; navBar(counts);
    const days = []; for (let i = 13; i >= 0; i--) { const d = dayKey(i); days.push([d, r.days[d] || { orders: 0, revenue: 0 }]); }
    const yd = r.days[dayKey(1)] || { orders: 0, revenue: 0 }, td = r.days[dayKey(0)] || { orders: 0, revenue: 0 };
    const key = overview.key || "revenue", m = r.m30 || {}, pipe = r.pipeline || [0, 0, 0, 0], pmax = Math.max(1, ...pipe);
    const tot14 = days.reduce((a, d) => a + d[1][key], 0), conv = s.visitorsToday ? Math.round(s.ordersToday / s.visitorsToday * 100) : 0;
    const hr = new Date().getHours(), hi = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
    const attn = (s.alertsOpen || 0) + (s.supportOpen || 0) + (s.refundsDue || 0);
    const meals = r.topMeals || [], mmax = Math.max(1, ...meals.map(x => x.n));
    main.innerHTML = `
      <div class="dhead"><div><h1>${hi}, ${esc((me.name || "").split(" ")[0])}</h1><p class="muted">${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p></div>
        <span class="livep"><i></i>Live · updated ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span></div>
      ${attn ? `<div class="attn"><b>${attn} thing${attn > 1 ? "s" : ""} need${attn > 1 ? "" : "s"} you</b><span>${[s.alertsOpen ? `${s.alertsOpen} store or rider alert${s.alertsOpen > 1 ? "s" : ""}` : "", s.supportOpen ? `${s.supportOpen} open complaint${s.supportOpen > 1 ? "s" : ""}` : "", s.refundsDue ? `${s.refundsDue} refund${s.refundsDue > 1 ? "s" : ""} to send` : ""].filter(Boolean).join(" · ")}</span><button class="btn s" data-goto="support">Open Support →</button></div>` : `<div class="attn ok"><b>All clear</b><span>No alerts, complaints or refunds waiting.</span></div>`}
      <div class="kpis">
        <div class="kpi"><span class="kl">Paid today</span><b class="kv">${ghc(s.revenueToday)}</b>${delta(td.revenue, yd.revenue, true)}${spark(days.map(d => d[1].revenue))}</div>
        <div class="kpi"><span class="kl">Orders today</span><b class="kv">${s.ordersToday}</b>${delta(td.orders, yd.orders)}${spark(days.map(d => d[1].orders))}</div>
        <div class="kpi"><span class="kl">Open orders</span><b class="kv">${s.ordersOpen}</b><span class="dl flat">${s.ridersOnline || 0} rider${s.ridersOnline === 1 ? "" : "s"} online now</span><button class="kgo" data-goto="orders">View orders →</button></div>
        <div class="kpi live"><span class="kl"><i class="pulse"></i>Active right now</span><b class="kv">${s.activeNow}</b><span class="dl flat">People using the app in the last 15 min</span></div>
      </div>
      <div class="minis">
        <div><b>${s.visitorsToday}</b><span>Visitors today</span></div>
        <div><b>${conv}%</b><span>Visitors who ordered</span></div>
        <div><b>${s.custToday}</b><span>New customers today</span></div>
        <div><b>${s.custTotal}</b><span>Customers in total</span></div>
        <div><b>${m.delivered ? ghc(m.value / m.delivered) : "—"}</b><span>Average delivered basket, 30 days</span></div>
      </div>
      <div class="dgrid">
        <div class="card chartc"><div class="ch2"><div><h2>${key === "revenue" ? "Money taken" : "Orders"}, last 14 days</h2><p class="muted">${key === "revenue" ? ghc(tot14) + " paid or delivered" : tot14 + " orders placed"} · today in red</p></div>
          <div class="seg" role="group" aria-label="Measure">${[["revenue", "Money"], ["orders", "Orders"]].map(([k, l]) => `<button data-key="${k}" aria-pressed="${k === key}">${l}</button>`).join("")}</div></div>
          <div class="cwrap">${barChart(days, key)}<div class="tip" hidden></div></div>
          <details class="tbl"><summary>Show as a table</summary><table><tr><th>Day</th><th>Orders</th><th>Money</th></tr>${days.slice().reverse().map(([d, v]) => `<tr><td>${d}</td><td>${v.orders}</td><td>${ghc(v.revenue)}</td></tr>`).join("")}</table></details></div>
        <div class="card"><h2>Orders in progress</h2><p class="muted" style="margin:-6px 0 12px">Paid or cash orders not yet delivered</p>
          <div class="pipe">${["Placed, waiting for shopper", "Being picked", "Packed, waiting for rider", "Rider on the way"].map((l, i) => `<div><span>${l}</span><div class="pb"><i style="width:${pipe[i] / pmax * 100}%"></i></div><b>${pipe[i]}</b></div>`).join("")}</div>
          <h2 style="margin-top:22px">Last 30 days</h2>
          <div class="m30"><div><b>${m.orders || 0}</b><span>Orders</span></div><div><b>${m.delivered || 0}</b><span>Delivered</span></div><div><b>${m.orders ? Math.round((m.cancelled || 0) / m.orders * 100) : 0}%</b><span>Cancelled</span></div><div><b>${ghc(m.value)}</b><span>Delivered value</span></div></div></div>
      </div>
      <div class="dgrid">
        <div class="card"><h2>Live activity <span class="tag">updates every 10 s</span></h2><div class="feed">${feed(r.recent)}</div><p class="muted" style="margin:10px 0 0">${s.eventsToday} actions recorded today.</p></div>
        <div class="card"><h2>Most ordered meals</h2><p class="muted" style="margin:-6px 0 12px">Last 30 days</p>
          ${meals.length ? `<div class="pipe">${meals.map(x => `<div><span>${esc(x.name)}</span><div class="pb"><i style="width:${x.n / mmax * 100}%;background:var(--green)"></i></div><b>${x.n}</b></div>`).join("")}</div>` : `<p class="muted">No orders yet.</p>`}</div>
      </div>`;
    main.querySelectorAll("[data-goto]").forEach(b => b.onclick = () => go(b.dataset.goto));
    main.querySelectorAll("[data-key]").forEach(b => b.onclick = () => { overview.key = b.dataset.key; overview(main); });
    const wrap = main.querySelector(".cwrap"), tip = wrap.querySelector(".tip"); wrap.scrollLeft = wrap.scrollWidth;
    wrap.querySelectorAll(".bx").forEach(g => {
      g.onmouseenter = () => { const [d, o, v] = g.dataset.tip.split("|"); tip.innerHTML = `<b>${d}</b><span>${v}</span><span>${o}</span>`; tip.hidden = false; g.classList.add("on");
        const rb = g.getBoundingClientRect(), rw = wrap.getBoundingClientRect(); let x = rb.left - rw.left + rb.width / 2; x = Math.max(70, Math.min(rw.width - 70, x)); tip.style.left = x + "px"; };
      g.onmouseleave = () => { tip.hidden = true; g.classList.remove("on"); };
    });
  }

  /* ---------- Orders: live list and full sales history ---------- */
  const PERIODS = [["all", "All time"], ["today", "Today"], ["yday", "Yesterday"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["month", "This month"], ["lmonth", "Last month"], ["year", "This year"], ["custom", "Pick dates"]];
  function periodRange(p, f) {
    const d0 = new Date(), iso = d => d.toISOString().slice(0, 10), back = n => iso(new Date(Date.now() - n * 864e5));
    const y = d0.getUTCFullYear(), m = d0.getUTCMonth();
    return { today: [back(0), back(0)], yday: [back(1), back(1)], "7d": [back(6), back(0)], "30d": [back(29), back(0)],
      month: [iso(new Date(Date.UTC(y, m, 1))), back(0)], lmonth: [iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0)))],
      year: [y + "-01-01", back(0)], custom: [f.from || back(29), f.to || back(0)] }[p] || [null, null];
  }
  const dayHead = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  async function orders(main) {
    const f = orders.f ||= { st: orders.st || "open", per: "all", pay: "", q: "", page: 0 };
    if (orders.st) { f.st = orders.st; orders.st = null; }
    const [from, to] = periodRange(f.per, f);
    const qs = new URLSearchParams({ status: f.st, page: f.page, per: 50 });
    if (from) { qs.set("from", from); qs.set("to", to); }
    if (f.pay) qs.set("pay", f.pay);
    if (f.q) qs.set("q", f.q);
    const r = await call("admin/orders?" + qs);
    orders.list = r.orders;
    const S = r.summary || { orders: 0, days: {} }, pages = Math.max(1, Math.ceil((r.count || 0) / r.per));
    const csvQs = new URLSearchParams(qs); csvQs.delete("page"); csvQs.delete("per"); csvQs.set("format", "csv");
    const chip = (k, t, cur, attr) => `<button class="btn ${k === cur ? "g" : "o"} s" ${attr}="${k}" aria-pressed="${k === cur}">${t}</button>`;
    let lastDay = "";
    const rows = r.orders.map((o, i) => {
      const d = String(o.created_at).slice(0, 10), g = S.days[d];
      const head = d !== lastDay ? `<tr class="dayrow"><td colspan=7><div class="dh"><b>${dayHead(d)}</b><span>${g ? `${g.n} order${g.n === 1 ? "" : "s"} · ${gh(g.v)}` : ""}</span></div></td></tr>` : "";
      lastDay = d;
      return head + `<tr class="click" data-i="${i}"><td class="oid"><b>${esc(o.id)}</b>${o.admin_note ? ` <span class="tag failed" title="${esc(o.admin_note)}">check</span>` : ""}<br><span class="muted">${new Date(o.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} GMT</span></td><td>${esc(o.customers?.name)}<br><span class="muted">0${esc(o.customers?.phone)}</span></td><td class="mealc">${esc(o.meals || "")}</td><td><b>${gh(o.total)}</b></td><td>${esc(o.pay_method)}<br>${payTag(o)}</td><td>${stageTag(o)}${o.rider ? `<br><span class="muted">🛵 ${esc(o.rider.name)}</span>` : ""}</td><td>${o.rating ? "★ " + esc(o.rating) : `<span class="muted">${esc(o.slot || "")}</span>`}</td></tr>`;
    }).join("");
    const avg = S.orders - S.cancelled > 0 ? S.value / (S.orders - S.cancelled) : 0;
    main.innerHTML = `<div class="card ohist">
      <div class="ohead"><div><h2>Orders &amp; sales history</h2><p class="muted">${from ? (from === to ? dayHead(from) : dayHead(from) + " – " + dayHead(to)) : "Every order since FULLPOT started"} · times in GMT (Ghana time)</p></div>
        <a class="btn o s" id="ocsv" href="${API}admin/orders?${csvQs}" download>⬇ Download CSV</a></div>
      <div class="bar">${[["open", "Open now"], ["all", "All"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]].map(([k, t]) => chip(k, t, f.st, "data-st")).join("")}</div>
      <div class="bar">${PERIODS.map(([k, t]) => chip(k, t, f.per, "data-per")).join("")}</div>
      ${f.per === "custom" ? `<div class="bar"><label>From <input type="date" id="ofrom" value="${from}"></label><label>To <input type="date" id="oto" value="${to}"></label><button class="btn g s" id="odates">Show</button></div>` : ""}
      <form class="bar" id="osearch"><input id="oq" type="search" placeholder="Order number, customer name or phone" value="${esc(f.q)}" style="flex:1;min-width:220px">
        <select id="opay"><option value="">Any payment</option>${[["momo", "Mobile money"], ["cash", "Cash"], ["failed", "Payment failed"], ["refund", "Refunds"]].map(([k, t]) => `<option value="${k}"${f.pay === k ? " selected" : ""}>${t}</option>`).join("")}</select>
        <button class="btn g s">Search</button>${f.q || f.pay ? `<button type="button" class="btn o s" id="oclear">Clear</button>` : ""}</form>
      <div class="minis"><div><b>${S.orders}</b><span>Orders</span></div><div><b>${gh(S.sales)}</b><span>Sales delivered (${S.delivered})</span></div><div><b>${gh(S.value)}</b><span>Order value, not cancelled</span></div><div><b>${gh(avg)}</b><span>Average order</span></div><div><b>${S.cancelled}</b><span>Cancelled</span></div></div>
      <div class="scroll"><table><tr><th>Order</th><th>Customer</th><th>Meals</th><th>Total</th><th>Payment</th><th>Status</th><th>Rating / slot</th></tr>
      ${rows || `<tr><td colspan=7 class="muted">No orders match. Try another period or clear the search.</td></tr>`}</table></div>
      ${r.count > r.per ? `<div class="pager"><button class="btn o s" id="oprev"${f.page ? "" : " disabled"}>← Newer</button><span>Showing ${f.page * r.per + 1}–${Math.min(r.count, (f.page + 1) * r.per)} of ${r.count}</span><button class="btn o s" id="onext"${f.page + 1 < pages ? "" : " disabled"}>Older →</button></div>` : r.count ? `<p class="muted pager">${r.count} order${r.count === 1 ? "" : "s"}</p>` : ""}
    </div>`;
    const re = () => go("orders"), $m = s => main.querySelector(s);
    main.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { f.st = b.dataset.st; f.page = 0; re(); });
    main.querySelectorAll("[data-per]").forEach(b => b.onclick = () => { f.per = b.dataset.per; f.page = 0; if (f.per !== "all" && f.st === "open") f.st = "all"; re(); });
    $m("#osearch").onsubmit = e => { e.preventDefault(); f.q = $m("#oq").value.trim(); f.pay = $m("#opay").value; f.page = 0; re(); };
    const cl = $m("#oclear"); if (cl) cl.onclick = () => { f.q = ""; f.pay = ""; f.page = 0; re(); };
    const od = $m("#odates"); if (od) od.onclick = () => { const a = $m("#ofrom").value, b = $m("#oto").value; if (!a || !b) return toast("Choose both dates"); if (a > b) return toast("The start date must be before the end date"); f.from = a; f.to = b; f.page = 0; re(); };
    const pv = $m("#oprev"); if (pv) pv.onclick = () => { f.page--; re(); };
    const nx = $m("#onext"); if (nx) nx.onclick = () => { f.page++; re(); };
    main.querySelectorAll("tr[data-i]").forEach(tr => tr.onclick = () => orderModal(orders.list[+tr.dataset.i]));
  }
  function modal(html) { const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div>${html}</div>`; m.onclick = e => { if (e.target === m || e.target.dataset.close !== undefined) m.remove(); }; document.body.appendChild(m); return m; }
  function orderModal(o) {
    const items = (o.items || []).map(it => `<tr><td>${esc(it.pid)}${it.kg ? ` <span class="tag">Protein</span>` : ""}</td><td>${esc(it.store)}</td><td>${["Value", "Standard", "Premium"][it.tier] || it.tier}</td><td>${it.kg ? it.qty + " kg" : it.qty}</td><td>${gh(it.unit)}${it.kg ? "/kg" : ""}</td><td>${gh(it.unit * it.qty)}</td></tr>`).join("");
    const m = modal(`<h3>Order ${esc(o.id)} ${stageTag(o)} ${payTag(o)}</h3>
      <p><b>${esc(o.customers?.name)}</b> · 0${esc(o.customers?.phone)}<br>${esc(o.address)}${o.landmark ? " · " + esc(o.landmark) : ""}${o.lat ? ` · <a href="https://www.google.com/maps?q=${o.lat},${o.lng}" target="_blank" rel="noopener">📍 Open in Google Maps</a>${o.loc_acc ? ` <span class="muted">(±${Math.round(o.loc_acc)} m)</span>` : ""}` : ""}<br>Slot: ${esc(o.slot)} · Stores: ${esc((o.stores || []).join(", "))}<br>Meals: ${esc(o.meals)}<br>Payment: ${esc(o.pay_method)}${o.pay_ref ? " · ref <code>" + esc(o.pay_ref) + "</code>" : ""}${o.pay_message ? " · " + esc(o.pay_message) : ""}</p>
      ${o.admin_note ? `<p class="no">${esc(o.admin_note)}</p>` : ""}
      <div id="rd"></div>
      <b>Move to</b><div class="steps">${STAGES.map((s, i) => `<button data-stage="${i}" class="${o.stage === i ? "on" : ""}">${s}</button>`).join("")}</div>
      <table><tr><th>Item</th><th>Store</th><th>Level</th><th>Qty</th><th>Unit</th><th>Line</th></tr>${items}<tr><td colspan=5><b>Total charged</b></td><td><b>${gh(o.total)}</b></td></tr></table>
      ${o.rating ? `<p>Rating: ${"★".repeat(o.rating.stars || 0)} ${esc((o.rating.tags || []).join(", "))} ${esc(o.rating.msg || "")}${o.rating.tip ? " · tip " + gh(o.rating.tip) : ""}</p>` : ""}
      <label>Payment status</label><select id="ps">${["unpaid", "pending", "paid", "cash", "failed", "awaiting_setup", "refund_due", "refunded"].map(s => `<option${s === o.pay_status ? " selected" : ""}>${s}</option>`).join("")}</select>
      <label>Admin note</label><textarea id="an">${esc(o.admin_note)}</textarea>
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button>${o.pay_ref ? `<button class="btn o" id="vf">Check payment with Paystack</button>` : ""}${o.cancelled ? `<button class="btn o" id="uc">Restore order</button>` : `<button class="btn o" id="cx">Cancel order</button>`}<button class="btn o" data-close>Close</button></div>`);
    const save = async patch => { try { await call("admin/order", { id: o.id, ...patch }); toast("Saved"); m.remove(); go("orders"); } catch (e) { toast(e.message); } };
    m.querySelectorAll("[data-stage]").forEach(b => b.onclick = () => save({ stage: +b.dataset.stage }));
    m.querySelector("#sv").onclick = () => save({ pay_status: m.querySelector("#ps").value, admin_note: m.querySelector("#an").value });
    m.querySelector("#vf") && (m.querySelector("#vf").onclick = () => save({ verify: true }));
    m.querySelector("#cx") && (m.querySelector("#cx").onclick = () => confirm("Cancel order " + o.id + "?") && save({ cancelled: true }));
    m.querySelector("#uc") && (m.querySelector("#uc").onclick = () => save({ cancelled: false }));
    riderBox(o, m.querySelector("#rd"), m);
  }
  const RS = { accepted: "Heading to store", at_store: "At the store, checking bags", to_customer: "On the way to customer", outside: "Outside the customer's door", delivered: "Delivered (code checked)", left_at_door: "Left at door (photo)" };
  async function riderBox(o, el, m) {
    const ch = Object.entries(o.rider_checks || {}).filter(([, v]) => v && v.problem);
    el.innerHTML = `<div class="card" style="margin:10px 0;padding:12px"><b>Rider</b> ${o.rider ? `<br>🛵 <b>${esc(o.rider.name)}</b> · 0${esc(o.rider.phone)} · ${esc(RS[o.rider_status] || o.rider_status || "")}<br>Pot code <code>${esc(o.handover_code || "-")}</code> · Rider pay ${gh(o.rider_pay || 0)}${o.delivered_at ? " · delivered " + when(o.delivered_at) : ""}${ch.length ? `<br>Item problems: ${ch.map(([k, v]) => esc(k + ": " + v.problem + (v.action === "swap" ? " → " + v.note : " → left out"))).join("; ")}` : ""}${o.rider_photo ? `<br><a href="#" id="ph">View doorstep photo</a>` : ""}` : `<span class="muted">No rider yet. Paid or cash orders at "Picking" or "Packed" show to online riders automatically.</span>`}
      ${o.stage < 4 && !o.cancelled ? `<div class="bar" style="margin-top:8px"><select id="ar" style="max-width:260px"><option value="">Loading riders…</option></select><button class="btn o s" id="as">${o.rider ? "Reassign" : "Assign rider"}</button>${o.rider ? `<button class="btn o s" id="ua">Remove rider</button>` : ""}</div>` : ""}</div>`;
    const ph = el.querySelector("#ph"); if (ph) ph.onclick = e => { e.preventDefault(); modal(`<h3>Doorstep photo · ${esc(o.id)}</h3><img src="${esc(o.rider_photo)}" style="max-width:100%;border-radius:12px"><div class="bar" style="margin-top:12px"><button class="btn o" data-close>Close</button></div>`); };
    const sel = el.querySelector("#ar"); if (!sel) return;
    try { const r = await call("admin/riders"); sel.innerHTML = `<option value="">Choose a rider</option>` + r.riders.filter(x => x.status === "active").map(x => `<option value="${esc(x.id)}">${esc(x.name)}${x.online ? " · online" : ""}${x.active ? " · on a trip" : ""}</option>`).join(""); } catch (e) { sel.innerHTML = `<option>${esc(e.message)}</option>`; }
    el.querySelector("#as").onclick = async () => { if (!sel.value) return toast("Choose a rider"); try { await call("admin/assign", { order: o.id, rider_id: sel.value }); toast("Rider assigned"); m.remove(); go("orders"); } catch (e) { toast(e.message); } };
    const ua = el.querySelector("#ua"); if (ua) ua.onclick = async () => { if (!confirm("Remove the rider from " + o.id + "? The trip goes back to the offer list.")) return; try { await call("admin/assign", { order: o.id, rider_id: null }); toast("Rider removed"); m.remove(); go("orders"); } catch (e) { toast(e.message); } };
  }
  async function money(main) {
    const P = money.p || "30d", now = new Date(), day0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
    let from, to = new Date();
    if (P === "today") from = day0(now);
    else if (P === "7d") from = day0(Date.now() - 6 * 864e5);
    else if (P === "30d") from = day0(Date.now() - 29 * 864e5);
    else if (P === "month") from = new Date(now.getFullYear(), now.getMonth(), 1);
    else if (P === "last") { from = new Date(now.getFullYear(), now.getMonth() - 1, 1); to = new Date(now.getFullYear(), now.getMonth(), 1); }
    else if (P === "all") from = new Date(2024, 0, 1);
    else { from = new Date(money.from + "T00:00:00"); to = new Date(money.to + "T23:59:59"); }
    const r = await call(`admin/finance?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`);
    money.data = r;
    const t = r.totals, n = t.orders || 0, per = v => n ? gh(v / n) : "–";
    const margin = t.sales ? Math.round(t.profit / t.sales * 1000) / 10 : 0;
    const pt = (v, cls = "") => `<td class="${cls}" style="text-align:right">${gh(v)}</td>`;
    const COL = { pot: "#0e9f8e", commission: "#2563eb", service: "#e5341d", delivery: "#ffc52e", small: "#c47f00", plus: "#7c3aed", deals: "#db2777" };
    const maxS = Math.max(1, ...r.streams.map(s => s.v)), maxD = Math.max(1, ...r.days.map(d => d.sales));
    const dvr = t.delivery + t.legacyFees - t.riders - (t.bonuses || 0);
    main.innerHTML = `<div class="card"><h2>Money</h2>
      <div class="bar">${[["today", "Today"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["month", "This month"], ["last", "Last month"], ["all", "All time"], ["custom", "Custom"]].map(([k, l]) => `<button class="btn ${k === P ? "g" : "o"} s" data-p="${k}">${l}</button>`).join("")}
      ${P === "custom" ? `<input type="date" id="mf" value="${esc(money.from || "")}" style="width:auto"> to <input type="date" id="mt" value="${esc(money.to || "")}" style="width:auto"><button class="btn g s" id="mgo">Show</button>` : ""}</div>
      <p class="muted">Delivered orders only, ${esc(new Date(r.from).toLocaleDateString("en-GB"))} to ${esc(new Date(r.to).toLocaleDateString("en-GB"))}. Cancelled orders are left out. Plus and brand deals count in the period they cover.${r.open.count ? ` Not counted yet: ${r.open.count} open order${r.open.count > 1 ? "s" : ""} worth ${gh(r.open.value)}${r.open.unpaid ? ` (${r.open.unpaid} not paid yet)` : ""}.` : ""} Rates and fees are set in the <a href="#" id="toRev">Revenue</a> tab.</p></div>
      <div class="grid">
        <div class="stat"><b>${gh(t.sales)}</b><span>Customers paid (${n} order${n === 1 ? "" : "s"})</span></div>
        <div class="stat"><b>${gh(t.revenue)}</b><span>FullPot revenue · ${per(t.revenue)} per order</span></div>
        <div class="stat"><b>${gh(t.costs)}</b><span>FullPot costs · ${per(t.costs)} per order</span></div>
        <div class="stat live" style="${t.profit < 0 ? "background:#fde0dc" : ""}"><b style="color:${t.profit < 0 ? "#a3200f" : "#0b6b3a"}">${gh(t.profit)}</b><span>FullPot profit · ${margin}% of sales · ${per(t.profit)} per order</span></div>
        <div class="stat"><b>${gh(t.stores)}</b><span>Owed to stores${t.commission ? ` (after ${gh(t.commission)} commission)` : ""}</span></div>
        <div class="stat"><b>${gh(t.riders + t.tips)}</b><span>Owed to riders${t.tips ? ` (incl. ${gh(t.tips)} tips)` : ""}</span></div>
        <div class="stat"><b>${gh(t.protein || 0)}</b><span>Protein sold · ${Math.round((t.proteinKg || 0) * 10) / 10} kg · FULLPOT earned ${gh(t.proteinFee || 0)} on it (fee in price + commission)</span></div></div>
      <div class="two"><div class="card"><h2>Where the profit comes from</h2><table>
        ${r.streams.map(s => `<tr><td style="width:38%"><b>${esc(s.l)}</b><br><span class="muted">${esc(s.n)}</span></td><td><div style="height:14px;border-radius:6px;background:${COL[s.k]};width:${s.v > 0 ? Math.max(2, s.v / maxS * 100) : 0}%"></div></td>${pt(s.v, "b")}<td class="muted" style="text-align:right">${per(s.v)}</td></tr>`).join("")}
        <tr><td><b>Revenue</b></td><td></td>${pt(t.revenue, "b")}<td></td></tr>
        ${r.costs.map(c => `<tr><td>− ${esc(c.l)}</td><td></td><td style="text-align:right;color:#a3200f">−${gh(c.v)}</td><td class="muted" style="text-align:right">${per(c.v)}</td></tr>`).join("")}
        <tr><td><b>Profit</b></td><td></td><td style="text-align:right;font-weight:800;color:${t.profit < 0 ? "#a3200f" : "#0b6b3a"}">${gh(t.profit)}</td><td class="muted" style="text-align:right">${per(t.profit)}</td></tr></table>
        ${t.legacyFees ? `<p class="muted">${gh(t.legacyFees)} of delivery fees comes from older orders placed before the fee breakdown was recorded (delivery and service together).</p>` : ""}</div>
      <div><div class="card"><h2>Health checks</h2><table>
        <tr><td>Delivery fees vs rider pay + goal bonuses</td><td style="text-align:right">${gh(t.delivery + t.legacyFees)} vs ${gh(t.riders + (t.bonuses || 0))}</td><td class="${dvr >= 0 ? "ok" : "no"}">${dvr >= 0 ? "Covered" : "Short " + gh(-dvr)}</td></tr>
        <tr><td>Pot packs: sold / market cost</td><td style="text-align:right">${gh(t.potSales)} / ${gh(t.potCost)}</td><td class="${t.potSales ? "ok" : "muted"}">${t.potSales ? Math.round(t.potMargin / t.potSales * 100) + "% margin" : "None yet"}</td></tr>
        <tr><td>Packing cost on pot packs</td><td style="text-align:right">${gh(t.packing)}</td><td class="${t.potMargin >= t.packing ? "ok" : "no"}">${t.potMargin >= t.packing ? "Covered by margin" : "More than the margin"}</td></tr>
        <tr><td>Refunds for items left out</td><td style="text-align:right">${gh(t.refunds)}</td><td class="muted">Not charged; stores not paid</td></tr></table>
        <p class="muted">The model: delivery should pay the riders, not make profit. Profit comes from pot pack margin, store commission, the service fee, Plus and brand deals.</p></div>
      ${r.deals.length ? `<div class="card"><h2>Brand deals this period</h2><table><tr><th>Brand</th><th>Placement</th><th>Days</th><th style="text-align:right">Earned</th></tr>${r.deals.map(d => `<tr><td><b>${esc(d.brand)}</b></td><td>${esc(d.label)}</td><td>${d.days}</td>${pt(d.earned)}</tr>`).join("")}</table></div>` : ""}</div></div>
      ${r.days.length > 1 ? `<div class="card"><h2>By day</h2><div class="chart">${r.days.map(d => `<div style="height:${d.sales / maxD * 100}%;position:relative;background:#F6D3CB" title="${d.d}: ${d.orders} orders, sales ${gh(d.sales)}, profit ${gh(d.profit)}"><i style="position:absolute;left:0;right:0;bottom:0;height:${Math.max(0, d.profit) / Math.max(d.sales, 1) * 100}%;background:#e5341d;border-radius:4px"></i><span>${d.d.slice(8)}</span></div>`).join("")}</div><p class="muted" style="margin-top:26px">Full bar = sales, red part = FullPot profit from orders.</p></div>` : ""}
      <div class="two"><div class="card"><h2>Stores</h2><table><tr><th>Store</th><th>Orders</th><th>Items</th><th style="text-align:right">Sales</th><th style="text-align:right">Commission</th><th style="text-align:right">Pay store</th></tr>
        ${r.stores.map(x => `<tr><td><b>${esc(x.name)}</b>${x.pct ? `<br><span class="muted">${x.pct}% commission</span>` : `<br><span class="muted">no commission yet</span>`}</td><td>${x.orders}</td><td>${x.items}</td>${pt(x.gross)}${pt(x.commission)}${pt(x.amount, "b")}</tr>`).join("") || `<tr><td colspan=6 class="muted">No delivered orders in this period.</td></tr>`}
        ${r.stores.length ? `<tr><td colspan=3><b>Total</b></td>${pt(t.storeGross, "b")}${pt(t.commission, "b")}${pt(t.stores, "b")}</tr>` : ""}</table><p class="muted">Set each store's commission (4–7% once they sign) in Catalogue → Stores. Pot packs are FullPot's own and are not in this list.</p></div>
      <div class="card"><h2>Riders</h2><table><tr><th>Rider</th><th>Trips</th><th style="text-align:right">Delivery fees</th><th style="text-align:right">Pay</th><th style="text-align:right">Bonus</th><th style="text-align:right">Tips</th><th style="text-align:right">Paid out (all time)</th></tr>
        ${r.riders.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${x.trips}</td>${pt(x.delivery)}${pt(x.pay)}${pt(x.bonus || 0)}${pt(x.tips)}${pt(x.paidOut || 0)}</tr>`).join("") || `<tr><td colspan=7 class="muted">No rider trips in this period.</td></tr>`}</table><p class="muted">Balances and payout requests are in the Riders tab.</p></div></div>
      <div class="card"><h2>Each order <button class="btn o s" id="csv" style="float:right">Download spreadsheet (CSV)</button></h2>
        <table><tr><th>Order</th><th>Delivered</th><th>Customer</th><th>From</th><th style="text-align:right">Paid</th><th style="text-align:right">Pot margin</th><th style="text-align:right">Commission</th><th style="text-align:right">Service</th><th style="text-align:right">Delivery</th><th style="text-align:right">Rider</th><th style="text-align:right">Packing + fees</th><th style="text-align:right">Profit</th></tr>
        ${r.orders.slice(0, 300).map(o => `<tr><td><b>${esc(o.id)}</b>${o.plus ? ` <span class="tag">Plus</span>` : ""}${o.kind === "asap" ? ` <span class="tag">Right now</span>` : ""}</td><td>${when(o.at)}</td><td>${esc(o.customer)}</td><td>${esc(o.storeIds)}</td>${pt(o.total)}${pt(o.potMargin)}${pt(o.commission)}${pt(o.service + o.small)}${pt(o.delivery)}${pt(o.rider + o.tip)}${pt(o.packing + o.fee)}<td style="text-align:right;font-weight:800;color:${o.profit < 0 ? "#a3200f" : "#0b6b3a"}">${gh(o.profit)}</td></tr>`).join("") || `<tr><td colspan=12 class="muted">No delivered orders in this period.</td></tr>`}</table>
        ${r.orders.length > 300 ? `<p class="muted">Showing the latest 300. The spreadsheet has all ${r.orders.length}.</p>` : ""}</div>`;
    main.querySelector("#toRev").onclick = e => { e.preventDefault(); go("revenue"); };
    main.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { money.p = b.dataset.p; if (money.p === "custom" && !money.from) { money.from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10); money.to = new Date().toISOString().slice(0, 10); } go("money"); });
    const mg = main.querySelector("#mgo"); if (mg) mg.onclick = () => { money.from = main.querySelector("#mf").value; money.to = main.querySelector("#mt").value; if (!money.from || !money.to) return toast("Choose both dates"); go("money"); };
    main.querySelector("#csv").onclick = () => {
      const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`, f = v => (Math.round(v * 100) / 100).toFixed(2);
      const H = ["Order", "Delivered", "Customer", "From", "Payment", "Delivery type", "Plus", "Customer paid", "Refund", "Pay stores", "Store commission", "Pot pack margin", "Service fee", "Small basket fee", "Delivery fee", "Rider pay", "Tip", "Packing", "Payment fee", "FullPot profit"];
      const lines = [H.map(q).join(",")].concat(r.orders.map(o => [o.id, new Date(o.at).toLocaleString("en-GB"), o.customer, o.storeIds, o.pay, o.kind === "asap" ? "Right now" : o.kind ? "Slot" : "", o.plus ? "Yes" : "", f(o.total), f(o.refund), f(o.stores), f(o.commission), f(o.potMargin), f(o.service), f(o.small), f(o.delivery), f(o.rider), f(o.tip), f(o.packing), f(o.fee), f(o.profit)].map(q).join(",")));
      lines.push(["Plus memberships", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", f(t.plus)].map(q).join(","));
      lines.push(["Brand deals", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", f(t.deals)].map(q).join(","));
      lines.push(["TOTAL", "", "", "", "", "", "", f(t.sales), f(t.refunds), f(t.stores), f(t.commission), f(t.potMargin), f(t.service), f(t.small), f(t.delivery + t.legacyFees), f(t.riders), f(t.tips), f(t.packing), f(t.fees), f(t.profit)].map(q).join(","));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" }));
      a.download = `fullpot-money-${new Date(r.from).toISOString().slice(0, 10)}-to-${new Date(r.to).toISOString().slice(0, 10)}.csv`; a.click();
    };
  }

  // Same delivery formula as the app and server: booking fee + per road km of the rider's route, minimum, right-now extra, each extra store, cap.
  const delFee = (V, km, stops, asap) => Math.round(Math.min(Number(V.del_max) || 999, Math.max(Number(V.del_min) || 0, (Number(V.del_base) || 0) + (Number(V.del_km) || 0) * km) + (asap ? Number(V.del_now) || 0 : 0) + (Number(V.extra_store) || 0) * Math.max(0, stops - 1)));
  async function revenue(main) {
    const [r, fin] = await Promise.all([call("admin/revenue"), call("admin/finance?from=" + encodeURIComponent(new Date(Date.now() - 29 * 864e5).toISOString()))]);
    const R = r.rev, rp = r.riderPay, card = fin.cfg.card_pct;
    const inp = (k, l, step = 1, hint = "") => `<div><label>${l}</label><input id="rv_${k}" type="number" step="${step}" min="0" value="${esc(R[k])}">${hint ? `<small class="muted">${hint}</small>` : ""}</div>`;
    // A worked example from the PDF: a GH₵350 basket, 5 km, slot delivery, with today's settings.
    const ex = () => { const g = k => Number($("#rv_" + k).value) || 0, items = 350, potShare = 80, potM = potShare - potShare / (1 + g("pot_margin") / 100);
      const Vf = { del_base: g("del_base"), del_km: g("del_km"), del_min: g("del_min"), del_now: g("del_now"), del_max: g("del_max"), extra_store: g("extra_store") };
      const del = delFee(Vf, 5, 1, false), rider = Math.max(rp.min_trip || 0, rp.base + rp.km * 5 + rp.stop * 1);
      const comm = (items - potShare) * 0.05, fee = (items + del + g("service")) * card / 100, prof = potM + comm + g("service") + del - rider - g("packing") - fee;
      const rpay = km => Math.max(rp.min_trip || 0, rp.base + rp.km * km);
      $("#rvdel").innerHTML = `<table><tr><th>Trip</th><th>Time slot</th><th>Right now</th><th>Rider gets</th></tr>${[[3, 1, "3 km, 1 store"], [5, 1, "5 km, 1 store"], [10, 1, "10 km, 1 store"], [10, 2, "10 km, 2 stores"], [20, 1, "20 km, 1 store"], [25, 2, "25 km, 2 stores"]].map(([k, n, t]) => { const a = delFee(Vf, k, n, false), b = delFee(Vf, k, n, true), c = $("#rv_rider_at_door").checked ? a : rpay(k) + rp.stop * (n - 1); return `<tr><td>${t}</td><td>${gh(a)}</td><td>${gh(b)}</td><td class="${a >= c ? "" : "err"}">${gh(c)}</td></tr>`; }).join("")}</table><p class="muted" style="margin:6px 0 0">For comparison, a Yango trip of about 4 km in Spintex costs around GH₵19.</p>`;
      { const m = g("markup_pct"), pf = g("pay_fee_pct"), food = 290, k = (1 + m / 100) / (1 - pf / 100), base = food / k, ours = base * m / 100, ps = food * pf / 100, d5 = delFee(Vf, 5, 1, false);
        $("#rvsell").innerHTML = `<table><tr><td>Jollof and stew basket: customer pays online</td><td style="text-align:right"><b>${gh(food)}</b></td></tr><tr><td>Stores and pot packs get their full price</td><td style="text-align:right">${gh(base)}</td></tr><tr><td>FULLPOT fee (${m}%)</td><td style="text-align:right;color:#0f4d33"><b>${gh(ours)}</b></td></tr><tr><td>Paystack takes (${pf}%)</td><td style="text-align:right;color:#a3200f">−${gh(ps)}</td></tr><tr><td>Then, after paying: rider fee at the door (5 km)</td><td style="text-align:right">${gh(d5)}</td></tr></table><p class="muted">Store commission and pot pack margin come on top of the FULLPOT fee. A store item priced GH₵100 shows as ${gh(100 * k)}.</p>`; }
      // At-door model: the GH₵350 is what the customer pays for food online; the rider fee goes straight to the rider.
      const door = $("#rv_rider_at_door").checked, kk = (1 + g("markup_pct") / 100) / (1 - g("pay_fee_pct") / 100), bse = items / kk, potB = potShare / kk;
      const dRows = [[`FULLPOT fee in prices (${g("markup_pct")}%)`, bse * g("markup_pct") / 100], ["Pot pack margin (fresh produce)", potB - potB / (1 + g("pot_margin") / 100)], ["Store commission at 5% (once signed)", (bse - potB) * 0.05], ["Packing", -g("packing")], [`Payment fee ${card}%`, -items * card / 100]];
      const rows = door ? dRows : [["Pot pack margin (GH₵80 of fresh produce)", potM], ["Store commission at 5% (once signed)", comm], ["Service fee", g("service")], ["Delivery slot, 5 km", del], ["Rider pay (base + 5 km + pot pack stop)", -rider], ["Packing", -g("packing")], [`Payment fee ${card}%`, -fee]];
      const prof2 = rows.reduce((x, [, v]) => x + v, 0);
      $("#rvex").innerHTML = `<table>${rows.map(([l, v]) => `<tr><td>${l}</td><td style="text-align:right;color:${v < 0 ? "#a3200f" : "inherit"}">${v < 0 ? "−" : "+"}${gh(Math.abs(v))}</td></tr>`).join("")}<tr><td><b>Profit on this order</b></td><td style="text-align:right;font-weight:800;color:${prof2 < 0 ? "#a3200f" : "#0b6b3a"}">${gh(prof2)}</td></tr></table>
        <p class="${del >= rider ? "ok" : "no"}">${(() => { const save = 300 - 300 / (1 + g("markup_pct") / 100), cap = g("plus_max_orders"), most = cap ? save * cap : null; $("#rvplus").innerHTML = `Members pay no FULLPOT fee on items. On a GH₵300 basket that is about ${gh(save)} less. The rider fee does not change (FULLPOT does not pay riders). ${cap ? `With the ${cap}-order cap the most a member can save is ${gh(most)} a month against the ${gh(g("plus_price"))} fee: ${most <= g("plus_price") ? "<b class=ok>the fee covers the FULLPOT fee members skip.</b>" : most <= g("plus_price") + 5 ? "<b class=ok>about break-even: FullPot still earns its commission and pot pack margin on those orders.</b>" : "<b class=no>members can save more than they pay. Lower the cap or the discount, or raise the price.</b>"}` : `<b class=no>No cap: the fee is used up after ${Math.ceil(g("plus_price") / (save || 1))} orders.</b>`}`; return ""; })()}${del >= rider ? "Delivery covers the rider." : `Delivery (${gh(del)}) is less than rider pay (${gh(rider)}). Raise the slot fee or lower rider rates in the Riders tab.`}</p>`; };
    const pname = id => (r.products.find(p => p.id === id) || {}).name || id, mname = id => (r.meals.find(m => m.id === id) || {}).name || id;
    main.innerHTML = `<div class="two"><div>
      <div class="card"><h2>What customers pay</h2><p class="muted">Customers see one price for their food. FULLPOT's fee and Paystack's cut are built into every item price, so stores always get their full price and FULLPOT's fee is never eaten by Paystack.</p>
        <div class="row">${inp("markup_pct", "FULLPOT fee in prices %", 0.5, "Added to each store price")}${inp("pay_fee_pct", "Paystack cut covered %", 0.05, "Ghana MoMo and card: 1.95%")}<div><label>&nbsp;</label>${chk("rv_rider_at_door", R.rider_at_door !== false, "Rider fee paid to the rider at the door")}</div></div>
        <div id="rvsell"></div>
        <details style="margin-top:8px"><summary class="muted">Old separate fees (only used when the rider fee is not paid at the door)</summary>
        <div class="row">${inp("service", "Service fee GH₵", 0.5, "Model: GH₵3–5")}${inp("small_min", "Small basket under GH₵", 5)}${inp("small_fee", "Small basket fee GH₵", 1)}</div></details>
        <h3 style="margin:14px 0 4px">Rider fee, by the rider's real route</h3><p class="muted" style="margin:0 0 6px">The customer sees this only after paying for the food, and pays it to the rider at the door. The rider keeps all of it.</p><p class="muted" style="margin:0 0 8px">Road km from the farthest store, store to store, then to the customer. Fee = booking fee + per km, never below the minimum, plus the right-now extra and each extra store, up to the most.</p>
        <div class="row">${inp("del_base", "Booking fee GH₵", 0.5, "Yango-style base")}${inp("del_km", "Per road km GH₵", 0.1, "Model: GH₵2–2.5")}${inp("del_min", "Minimum delivery GH₵", 1, "Short trips")}</div>
        <div class="row">${inp("del_now", "Right now extra GH₵", 1, "Rider leaves at once")}${inp("extra_store", "Each extra store GH₵", 1, "Rider stops again")}${inp("del_max", "Most a delivery costs GH₵", 1)}</div>
        <div class="row">${inp("zone_km", "Delivery area: km from " + esc(R.zone_name || "Spintex"), 0.5, "Customers further away can't order yet")}</div>
        <div id="rvdel"></div></div>
      <div class="card"><h2>Pot packs</h2><p class="muted">Fresh produce FullPot buys at the market and packs. Customers pay market cost + margin. Set each product's market cost in Catalogue → Products.</p>
        <div class="row2">${inp("pot_margin", "Pot pack margin %", 0.5, "Model: 15–20%")}${inp("packing", "Packing cost per order GH₵", 0.5, "Market agent / packing")}</div></div>
      <div class="card"><h2>FullPot Plus</h2>
        <div class="row">${inp("plus_price", "Price per month GH₵", 1, "Model: GH₵29–39")}<div hidden>${inp("plus_slot_off", "Off each slot delivery GH₵", 1)}</div>${inp("plus_max_orders", "Plus orders per 30 days", 1, "0 = no limit")}<div hidden>${chk("rv_plus_service_free", R.plus_service_free, "No service fee for members")}</div></div>
        <p class="muted">Members now: <b>${r.members.length}</b>${r.members.length ? " · " + r.members.slice(0, 12).map(m => esc(m.name) + " (to " + new Date(m.plus_until).toLocaleDateString("en-GB") + ")").join(", ") : ""}. Give or remove Plus from a customer's page in Customers.</p><p class="muted" id="rvplus"></p></div>
      <div class="bar"><button class="btn g" id="rvsv">Save fees</button></div>
      <div class="card"><h2>Payment fee</h2><label>Paystack fee on MoMo and card (%)</label><input id="fee" type="number" step="0.05" min="0" max="10" value="${esc(card)}" style="max-width:140px">
        <p class="muted">Used in Money to count what Paystack took. Paystack Ghana charges 1.95% on local MoMo and cards. Cash on delivery has no fee.</p><button class="btn g s" id="fsv">Save</button></div>
      </div><div>
      <div class="card"><h2>One GH₵350 order with these settings</h2><div id="rvex"></div><p class="muted">Rider pay: base ${gh(rp.base)} + ${gh(rp.km)}/km + ${gh(rp.stop)} per extra stop${rp.cold ? ` + ${gh(rp.cold)} cold items` : ""} (change it in Riders).</p></div>
      <div class="card"><h2>FullPot Deals <button class="btn s" id="nd">+ Add deal</button></h2><p class="muted">Brands pay a monthly fee to be featured. Customers see a small "Sponsored" label. Income counts day by day in Money.</p>
        <table><tr><th>Brand</th><th>Where</th><th>Per month</th><th>Dates</th><th>Status</th></tr>${r.deals.map((d, i) => `<tr class="click" data-d="${i}"><td><b>${esc(d.brand)}</b>${d.label ? `<br><span class="muted">${esc(d.label)}</span>` : ""}</td><td>${d.product_id ? "Product: " + esc(pname(d.product_id)) : ""}${d.meal_id ? "Meal: " + esc(mname(d.meal_id)) : ""}${!d.product_id && !d.meal_id ? esc(d.kind) : ""}</td><td>${gh(d.fee_month)}</td><td>${esc(d.starts)} → ${esc(d.ends || "open")}</td><td>${d.active ? "Running" : `<span class="tag cx">Stopped</span>`}</td></tr>`).join("") || `<tr><td colspan=5 class="muted">No brand deals yet.</td></tr>`}</table></div>
      <div class="card"><h2>Coming later</h2><p class="muted"><b>Business contracts</b> (offices, schools, chop bars: month 6+) and <b>Insights</b> reports for brands will plug into Money when they start.</p></div>
      </div></div>`;
    main.querySelectorAll("input[id^=rv_]").forEach(x => x.oninput = ex); ex();
    $("#rvsv").onclick = async () => { const v = {}; ["service", "del_base", "del_km", "del_min", "del_now", "del_max", "extra_store", "small_min", "small_fee", "pot_margin", "packing", "plus_price", "plus_slot_off", "plus_max_orders", "zone_km", "markup_pct", "pay_fee_pct"].forEach(k => v[k] = Number($("#rv_" + k).value)); v.plus_service_free = $("#rv_plus_service_free").checked; v.rider_at_door = $("#rv_rider_at_door").checked;
      try { await call("admin/revenue", v); toast("Saved. The app uses the new fees within a minute."); go("revenue"); } catch (e) { toast(e.message); } };
    $("#fsv").onclick = async () => { try { await call("admin/finance-settings", { card_pct: Number($("#fee").value) }); toast("Saved"); } catch (e) { toast(e.message); } };
    $("#nd").onclick = () => dealModal(null, r); main.querySelectorAll("[data-d]").forEach(tr => tr.onclick = () => dealModal(r.deals[+tr.dataset.d], r));
  }
  function dealModal(d, r) {
    const n = !d; d = d || { brand: "", kind: "placement", product_id: "", meal_id: "", label: "", fee_month: 500, starts: new Date().toISOString().slice(0, 10), ends: "", active: true, note: "" };
    const m = modal(`<h3>${n ? "Add brand deal" : "Edit " + esc(d.brand)}</h3>
      <div class="row2"><div><label>Brand</label><input id="d_b" value="${esc(d.brand)}" placeholder="e.g. Gino tomato paste"></div><div><label>Type</label><select id="d_k">${[["placement", "Featured product"], ["sponsored_meal", "Sponsored meal"], ["sampling", "Sampling in pot packs"]].map(([k, l]) => `<option value="${k}"${k === d.kind ? " selected" : ""}>${l}</option>`).join("")}</select></div></div>
      <div class="row2"><div><label>Product (optional)</label><select id="d_p"><option value="">None</option>${r.products.map(p => `<option value="${esc(p.id)}"${p.id === d.product_id ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div><div><label>Meal (optional)</label><select id="d_m"><option value="">None</option>${r.meals.map(x => `<option value="${esc(x.id)}"${x.id === d.meal_id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div></div>
      <div class="row"><div><label>Label customers see</label><input id="d_l" value="${esc(d.label)}" placeholder="Jollof night by Gino"></div><div><label>Fee per month GH₵</label><input id="d_f" type="number" step="10" min="0" value="${esc(d.fee_month)}"></div><div></div></div>
      <div class="row2"><div><label>Starts</label><input id="d_s" type="date" value="${esc(d.starts)}"></div><div><label>Ends (optional)</label><input id="d_e" type="date" value="${esc(d.ends || "")}"></div></div>
      <label>Notes</label><input id="d_n" value="${esc(d.note)}">
      ${chk("d_a", d.active, "Running (shows the Sponsored label in the app)")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button>${n ? "" : `<button class="btn o" id="del">Delete</button>`}<button class="btn o" data-close>Close</button></div>`);
    const g = id => m.querySelector(id);
    g("#sv").onclick = async () => { try { await call("admin/deal", { deal: { id: d.id, brand: g("#d_b").value, kind: g("#d_k").value, product_id: g("#d_p").value, meal_id: g("#d_m").value, label: g("#d_l").value, fee_month: +g("#d_f").value, starts: g("#d_s").value, ends: g("#d_e").value, note: g("#d_n").value, active: g("#d_a").checked } }); toast("Saved"); m.remove(); go("revenue"); } catch (e) { toast(e.message); } };
    const del = g("#del"); if (del) del.onclick = async () => { if (!confirm("Delete this deal? Its income disappears from Money.")) return; await call("admin/deal", { deal: { id: d.id, delete: true } }); toast("Deleted"); m.remove(); go("revenue"); };
  }
  async function riders(main) {
    const r = await call("admin/riders"); riders.list = r.riders;
    const pend = r.payouts.filter(p => p.status === "requested"), apps = r.riders.filter(x => x.status === "pending").length;
    counts.riders = apps + pend.length; navBar(counts);
    const tag = x => x.status === "active" ? (x.online ? `<span class="tag paid">Online</span>` : `<span class="tag">Offline</span>`) : x.status === "pending" ? `<span class="tag pending">Applied</span>` : `<span class="tag cx">Suspended</span>`;
    main.innerHTML = `<div class="card"><h2>Riders</h2><p class="muted">Riders sign in at <a href="/fullpot/rider" target="_blank">zelvoo.app/fullpot/rider</a> with their phone number. New applications appear here as "Applied".</p>
      <div class="bar"><button class="btn g s" id="add">Add rider</button><button class="btn o s" id="cp">Copy rider app link</button></div>
      <table><tr><th>Rider</th><th>Status</th><th>Zone</th><th>Bike</th><th>Trips</th><th>Today</th><th>Rating</th><th>Earned</th><th>Balance</th><th>Last seen</th></tr>
      ${r.riders.map((x, i) => `<tr class="click" data-i="${i}"><td><b>${esc(x.name)}</b><br><span class="muted">0${esc(x.phone)}</span></td><td>${tag(x)}${x.active ? ` <span class="tag">On a trip</span>` : ""}</td><td>${esc(x.zone)}</td><td>${esc(x.bike)}<br><span class="muted">${esc(x.plate)}</span></td><td>${x.trips}</td><td>${x.tripsToday || 0}${(r.rates.goals || []).length ? ` / ${r.rates.goals[r.rates.goals.length - 1][0]}` : ""}</td><td>${x.rating || "-"}</td><td>${gh(x.earned)}${x.bonus ? `<br><span class="muted">incl. ${gh(x.bonus)} bonuses</span>` : ""}</td><td>${gh(x.balance)}</td><td>${x.last_seen ? when(x.last_seen) : "-"}</td></tr>`).join("") || `<tr><td colspan=10 class="muted">No riders yet. Add one, or share the rider app link so riders can apply.</td></tr>`}</table></div>
      <div class="two"><div class="card"><h2>Payout requests</h2><table><tr><th>Rider</th><th>Amount</th><th>MoMo</th><th>Status</th><th></th></tr>
      ${r.payouts.slice(0, 40).map(p => `<tr><td>${esc(p.riders?.name)}</td><td>${gh(p.amount)}</td><td>${esc(p.momo)}</td><td>${esc(p.status)}<br><span class="muted">${when(p.created_at)}</span></td><td>${p.status === "requested" ? `<button class="btn g s" data-pay="${p.id}">Mark paid</button> <button class="btn o s" data-rej="${p.id}">Reject</button>` : ""}</td></tr>`).join("") || `<tr><td colspan=5 class="muted">No payout requests yet.</td></tr>`}</table>
      <p class="muted">Send the money by MoMo first, then tap Mark paid.</p></div>
      <div class="card"><h2>Rider pay and goals</h2>${(() => { const R = r.rates, G = R.goals || [];
        return `<p>Per trip: <b>${gh(R.base)}</b> pickup + drop-off, <b>${gh(R.km)}</b>/km, <b>${gh(R.stop)}</b> per extra store, <b>${gh(R.cold)}</b> cold box${R.peak_add ? `, <b>+${gh(R.peak_add)}</b> at peak (${esc(R.peak_hours)})` : ""}. Never less than <b>${gh(R.min_trip)}</b>. Wait pay ${gh(R.wait_rate)}/min after ${R.wait_free} min. Tips: 100% to the rider.</p>
        <p>Daily goals: ${G.map(g => `<b>${g[0]} trips → ${gh(g[1])}</b>`).join(" · ") || "none"}</p>
        <p class="muted">Today: ${r.riders.filter(x => x.tripsToday).map(x => `${esc(x.name.split(" ")[0])} ${x.tripsToday} trip${x.tripsToday > 1 ? "s" : ""}`).join(", ") || "no trips yet"}.</p>`; })()}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="rps">Change pay, goals and see a rider's day</button></div></div></div>`;
    main.querySelector("#add").onclick = () => riderModal({ status: "active" });
    main.querySelector("#cp").onclick = () => { navigator.clipboard.writeText(location.origin + "/fullpot/rider").then(() => toast("Link copied")); };
    main.querySelectorAll("tr[data-i]").forEach(tr => tr.onclick = () => riderModal(riders.list[+tr.dataset.i]));
    const po = async (id, status) => { try { await call("admin/payout", { id, status }); toast("Saved"); go("riders"); } catch (e) { toast(e.message); } };
    main.querySelectorAll("[data-pay]").forEach(b => b.onclick = () => confirm("Did you send this payout by MoMo?") && po(+b.dataset.pay, "paid"));
    main.querySelectorAll("[data-rej]").forEach(b => b.onclick = () => confirm("Reject this payout? The amount goes back to the rider's balance.") && po(+b.dataset.rej, "rejected"));
    main.querySelector("#rps").onclick = () => riderPayModal().catch(e => toast(e.message));
  }
  async function riderPayModal() {
    const [rr, rv] = await Promise.all([call("admin/riders"), call("admin/revenue")]);
    const R = rr.rates, V = rv.rev, goals = (R.goals || []).concat([[0, 0], [0, 0], [0, 0]]).slice(0, Math.max(3, (R.goals || []).length));
    const f = (k, l, step, hint) => `<div><label>${l}</label><input id="rq_${k}" type="number" step="${step}" min="0" value="${esc(R[k])}">${hint ? `<small class="muted">${hint}</small>` : ""}</div>`;
    const s = (k, l, v, step, hint) => `<div><label>${l}</label><input id="sim_${k}" type="number" step="${step}" min="0" value="${v}">${hint ? `<small class="muted">${hint}</small>` : ""}</div>`;
    const m = modal(`<h3>Rider pay and daily goals</h3>
      <p class="muted">Built like Uber Eats, Bolt Food and Yango: a pickup and drop-off fee, pay for distance, extra stops and waiting, a peak boost, a minimum per trip, goals for more trips, and 100% of tips. New trips use these rates; a trip already accepted keeps its pay.</p>
      <div class="two"><div>
        <h4>Every trip</h4>
        <div class="row">${f("base", "Pickup + drop-off GH₵", 0.5)}${f("km", "Per km of route GH₵", 0.1)}${f("stop", "Each extra store GH₵", 0.5)}</div>
        <div class="row">${f("cold", "Cold box items GH₵", 0.5)}${f("min_trip", "Minimum per trip GH₵", 0.5, "Short trips never pay less")}${f("peak_add", "Peak boost GH₵", 0.5)}</div>
        <div class="row2"><div><label>Peak hours</label><input id="rq_peak_hours" value="${esc(R.peak_hours || "")}" placeholder="11-14,17-20"><small class="muted">Lunch and after work</small></div><div></div></div>
        <h4>Waiting at the store</h4>
        <div class="row">${f("wait_free", "Free wait (minutes)", 1)}${f("wait_rate", "Then per minute GH₵", 0.05)}${f("wait_cap", "Most wait pay per trip GH₵", 0.5)}</div>
        <h4>Daily goals <small class="muted">(total bonus for the day once the trips are reached)</small></h4>
        <div class="row">${goals.map((g, i) => `<div><label>Goal ${i + 1}: trips</label><input id="gq_n${i}" type="number" min="0" step="1" value="${g[0] || ""}"><label>Total bonus GH₵</label><input id="gq_v${i}" type="number" min="0" step="1" value="${g[1] || ""}"></div>`).join("")}</div>
        <p class="muted">Goals step up, so a rider who can't reach the top still earns at the lower steps. Bonuses go into the balance the moment a step is hit and can be cashed out the same day.</p>
      </div><div>
        <h4>A rider's day</h4>
        <div class="row">${s("trips", "Trips in the day", 18, 1)}${s("km", "Average route km", 6, 0.5)}${s("wait", "Average wait (min)", 12, 1)}</div>
        <div class="row">${s("pot", "% with a pot pack stop", 50, 5)}${s("peak", "% in peak hours", 40, 5)}${s("cold", "% with cold items", 50, 5)}</div>
        <div class="row2">${s("fuel", "Rider fuel per km GH₵", 0.4, 0.05, "Includes riding back")}${s("now", "% Right now deliveries", 15, 5)}</div>
        <div id="simout"></div>
      </div></div>
      <div class="bar" style="margin-top:12px"><button class="btn g" id="rps">Save pay and goals</button><button class="btn o" data-close>Close</button></div>`);
    const g = id => Number(m.querySelector(id).value) || 0;
    const sim = () => {
      const r = { base: g("#rq_base"), km: g("#rq_km"), stop: g("#rq_stop"), cold: g("#rq_cold"), min: g("#rq_min_trip"), peak: g("#rq_peak_add"), wf: g("#rq_wait_free"), wr: g("#rq_wait_rate"), wc: g("#rq_wait_cap") };
      const L = goals.map((_, i) => [g("#gq_n" + i), g("#gq_v" + i)]).filter(x => x[0] > 0 && x[1] > 0).sort((a, b) => a[0] - b[0]);
      const T = g("#sim_trips"), km = g("#sim_km"), pc = x => g("#sim_" + x) / 100;
      const wait = Math.min(r.wc, Math.max(0, g("#sim_wait") - r.wf) * r.wr);
      const trip = Math.max(r.min, r.base + r.km * km + r.stop * pc("pot") + r.cold * pc("cold") + r.peak * pc("peak")) + wait;
      const hit = L.filter(x => T >= x[0]), bonus = hit.length ? hit[hit.length - 1][1] : 0, nxt = L.find(x => T < x[0]);
      const hours = T * (12 + km * 3.2) / 60, fuel = T * km * 1.5 * g("#sim_fuel"), day = trip * T + bonus;
      // What the customer pays for delivery on the same trip (farthest store about 80% of the route).
      const slot = delFee(V, km, 1, false), now = delFee(V, km, 1, true);
      const fee = slot * (1 - pc("now")) + now * pc("now"), surplus = fee - trip, fund = T ? bonus / T : 0;
      const row = (a, b, c = "") => `<tr><td>${a}</td><td style="text-align:right" class="${c}">${b}</td></tr>`;
      m.querySelector("#simout").innerHTML = `<table>
        ${row("Average pay per trip", gh(trip))}${row(`Trip pay for ${T} trips`, gh(trip * T))}${row(`Goal bonus${hit.length ? ` (reached ${hit[hit.length - 1][0]} trips)` : ""}`, gh(bonus))}
        ${row("<b>Rider earns in the day</b>", `<b>${gh(day)}</b> + tips`)}${row(`About ${hours.toFixed(1)} hours on the road`, gh(day / Math.max(hours, .1)) + " an hour")}
        ${row("Less fuel (estimate)", "−" + gh(fuel))}${row("<b>Rider keeps</b>", `<b>${gh(day - fuel)}</b> · ${gh((day - fuel) / Math.max(hours, .1))} an hour`, "ok")}
        ${nxt ? row(`Next goal: ${nxt[0]} trips`, `${nxt[0] - T} more trips for +${gh(nxt[1] - bonus)}`) : ""}</table>
        <h4 style="margin-top:12px">Does FullPot afford it?</h4><table>
        ${row("Customer delivery fee per trip (average)", gh(fee))}${row("Rider trip pay", "−" + gh(trip))}${row("Left from delivery per trip", gh(surplus), surplus >= 0 ? "ok" : "no")}
        ${row("Goal bonus per trip", "−" + gh(fund))}${row("<b>After the bonus, per trip</b>", `<b>${gh(surplus - fund)}</b>`, surplus - fund >= 0 ? "ok" : "no")}</table>
        <p class="${surplus - fund >= 0 ? "ok" : "no"}">${surplus - fund >= 0 ? "The bonus is paid out of the delivery fee FullPot already collects, not out of the rider's trip pay. A rider who misses a goal keeps every cedi of their trip pay." : `Delivery fees don't cover trip pay plus the bonus here (short ${gh(fund - surplus)} a trip). FullPot pays the gap from its other margins: raise the slot fee in Revenue, or lower a rate or the goal bonus.`}</p>`;
    };
    m.querySelectorAll("input").forEach(x => x.oninput = sim); sim();
    m.querySelector("#rps").onclick = async () => {
      const v = { peak_hours: m.querySelector("#rq_peak_hours").value.trim(), goals: goals.map((_, i) => [g("#gq_n" + i), g("#gq_v" + i)]).filter(x => x[0] > 0 && x[1] > 0) };
      ["base", "km", "stop", "cold", "min_trip", "wait_free", "wait_rate", "wait_cap", "peak_add"].forEach(k => v[k] = g("#rq_" + k));
      try { await call("admin/rider-pay", v); toast("Rider pay and goals saved"); m.remove(); go("riders"); } catch (e) { toast(e.message); }
    };
  }
  function riderModal(x) {
    const n = !x.id, d = x.docs || {}, D = [["ghana_card", "Ghana Card"], ["licence", "Rider licence"], ["insurance", "Bike insurance"], ["roadworthy", "Roadworthy"]];
    const m = modal(`<h3>${n ? "Add rider" : esc(x.name)}</h3>${n ? "" : `<div id="rph" class="muted">Loading photos…</div>`}
      ${[["name", "Full name"], ["phone", "Phone (e.g. 245550123)"], ["zone", "Zone"], ["bike", "Motorbike"], ["plate", "Number plate"], ["momo", "MoMo number for payouts"]].map(([k, l]) => `<label>${l}</label><input id="r_${k}" value="${esc(x[k] || "")}">`).join("")}
      <label>Status</label><select id="r_status">${[["active", "Active (can ride)"], ["pending", "Applied (not approved)"], ["suspended", "Suspended"]].map(([k, l]) => `<option value="${k}"${x.status === k ? " selected" : ""}>${l}</option>`).join("")}</select>
      <b style="display:block;margin-top:12px">Documents</b><p class="muted">Type "Verified", "Verified · exp. Aug 2028", "Renew by …" etc. The rider sees this in their app.</p>
      ${D.map(([k, l]) => `<label>${l}</label><input id="d_${k}" value="${esc(d[k] || "")}">`).join("")}
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="r_notify" ${x.status !== "active" || n ? "checked" : ""} style="width:auto"> Text the rider that they're approved (only when Active)</label>
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button><button class="btn o" data-close>Close</button></div>`);
    if (!n) call("admin/rider-photos?id=" + encodeURIComponent(x.id)).then(r => {
      const box = m.querySelector("#rph"); if (!box) return;
      const ph = Object.entries(r.docs || {});
      box.innerHTML = `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;margin:6px 0 10px">${r.photo ? `<figure style="margin:0;text-align:center"><img src="${esc(r.photo)}" style="width:90px;height:90px;border-radius:50%;object-fit:cover"><figcaption class="muted">Profile</figcaption></figure>` : `<span>No profile photo yet.</span>`}
        ${ph.map(([k, d]) => `<figure style="margin:0;text-align:center"><a href="#" data-big="${esc(k)}"><img src="${esc(d)}" style="width:120px;height:90px;object-fit:cover;border-radius:8px;border:1px solid #ddd"></a><figcaption class="muted">${esc((D.find(z => z[0] === k) || [k, k])[1])}</figcaption></figure>`).join("") || `<span>No document photos yet.</span>`}</div>`;
      box.querySelectorAll("[data-big]").forEach(a => a.onclick = e => { e.preventDefault(); modal(`<h3>${esc(x.name)} · ${esc((D.find(z => z[0] === a.dataset.big) || ["", a.dataset.big])[1])}</h3><img src="${esc(r.docs[a.dataset.big])}" style="max-width:100%;border-radius:10px"><div class="bar" style="margin-top:12px"><button class="btn o" data-close>Close</button></div>`); });
    }).catch(e => { const box = m.querySelector("#rph"); if (box) box.textContent = e.message; });
    m.querySelector("#sv").onclick = async () => {
      const v = k => m.querySelector("#r_" + k).value, docs = {}; D.forEach(([k]) => { const t = m.querySelector("#d_" + k).value.trim(); if (t) docs[k] = t; });
      const notify = m.querySelector("#r_notify").checked && v("status") === "active" && x.status !== "active";
      try { await call("admin/rider", { rider: { id: x.id, name: v("name"), phone: v("phone"), zone: v("zone"), bike: v("bike"), plate: v("plate"), momo: v("momo"), status: v("status"), docs, notify } }); toast("Rider saved"); m.remove(); go("riders"); } catch (e) { toast(e.message); }
    };
  }

  async function customers(main) {
    const r = await call("admin/customers"); addNames(r.customers);
    const draw = q => { const L = r.customers.filter(c => !q || (c.name + " " + c.phone + " " + c.email).toLowerCase().includes(q));
      $("#ct").innerHTML = `<tr><th>Name</th><th>Phone</th><th>Orders</th><th>Paid</th><th>Joined</th><th>Last seen</th><th></th></tr>` + L.map(c => `<tr class="click" data-id="${c.id}"><td><b>${esc(c.name)}</b>${c.email ? `<br><span class="muted">${esc(c.email)}</span>` : ""}</td><td>0${esc(c.phone)}</td><td>${c.orders}</td><td>${gh(c.spent)}</td><td>${when(c.created_at)}</td><td>${when(c.last_seen)}</td><td>${c.blocked ? `<span class="tag cx">On hold</span>` : ""}${c.plus_until && new Date(c.plus_until) > new Date() ? `<span class="tag">Plus</span>` : ""}</td></tr>`).join("");
      $("#ct").querySelectorAll("tr[data-id]").forEach(tr => tr.onclick = () => customerModal(tr.dataset.id)); };
    main.innerHTML = `<div class="card"><h2>Customers <span class="tag">${r.customers.length}</span></h2><div class="bar"><input id="cq" placeholder="Search name, phone or email"></div><table id="ct"></table></div>`;
    draw(""); $("#cq").oninput = e => draw(e.target.value.toLowerCase().trim());
  }
  async function customerModal(id) {
    const r = await call("admin/customer?id=" + encodeURIComponent(id)); const c = r.customer; names[c.id] = c;
    const st = c.state || {};
    const m = modal(`<h3>${esc(c.name)} ${c.blocked ? `<span class="tag cx">On hold</span>` : ""}</h3>
      <p>0${esc(c.phone)}${c.email ? " · " + esc(c.email) : ""}<br>Joined ${when(c.created_at)} · last seen ${when(c.last_seen)}</p>
      <p><b>Addresses:</b> ${(st.addresses || []).map(a => esc(a.label + " " + a.gps + (a.lm ? " (" + a.lm + ")" : ""))).join("; ") || "none"}<br><b>Wallets:</b> ${(st.pays || []).map(p => esc(p.net + " 0" + p.num)).join("; ") || "none"}<br><b>Avoids:</b> ${esc((st.prefs?.avoid || []).join(", ") || "none")}</p>
      <h3>Orders (${r.orders.length})</h3><table><tr><th>Order</th><th>Total</th><th>Status</th><th>Payment</th><th>When</th></tr>${r.orders.map(o => `<tr><td>${esc(o.id)}</td><td>${gh(o.total)}</td><td>${stageTag(o)}</td><td>${payTag(o)}</td><td>${when(o.created_at)}</td></tr>`).join("")}</table>
      <h3 style="margin-top:14px">Activity</h3><div class="feed" style="max-height:300px">${feed(r.events)}</div>
      <div class="card" style="background:#f6f0ff;margin:12px 0"><b>FullPot Plus:</b> ${c.plus_until && new Date(c.plus_until) > new Date() ? "member until " + new Date(c.plus_until).toLocaleDateString("en-GB") : "not a member"}
        <div class="bar" style="margin-top:8px"><select id="pm" style="width:auto">${[1, 3, 6, 12].map(x => `<option value="${x}">Give ${x} month${x > 1 ? "s" : ""} free</option>`).join("")}${c.plus_until ? `<option value="0">Remove Plus</option>` : ""}</select><button class="btn o s" id="pg">Apply</button></div></div>
      <div class="bar" style="margin-top:12px"><button class="btn g" id="msg">Send a notification</button><button class="btn o" id="bl">${c.blocked ? "Remove hold" : "Put account on hold"}</button><button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#msg").onclick = () => { notify.to = { id: c.id, name: c.name, phone: c.phone }; m.remove(); go("notify"); };
    m.querySelector("#pg").onclick = async () => { try { await call("admin/customer", { id: c.id, plus_months: +m.querySelector("#pm").value }); toast("Saved"); m.remove(); customerModal(c.id); } catch (e) { toast(e.message); } };
    m.querySelector("#bl").onclick = async () => { await call("admin/customer", { id: c.id, blocked: !c.blocked }); toast("Saved"); m.remove(); go("customers"); };
  }

  async function activity(main) {
    const type = activity.type || "";
    const r = await call("admin/events" + (type ? "?type=" + encodeURIComponent(type) : "")); addNames(r.names);
    const types = ["", "screen", "tap", "app_open", "signup", "login", "otp_sent", "order_placed", "payment_paid", "order_cancelled", "ai_question", "support_request", "order_stage"];
    main.innerHTML = `<div class="card"><h2>All activity <span class="tag">updates every 10 s</span></h2><div class="bar"><select id="ty">${types.map(t => `<option value="${t}"${t === type ? " selected" : ""}>${t ? t.replace(/_/g, " ") : "Everything"}</option>`).join("")}</select><span class="muted">Latest 300</span></div>
      <div class="feed" style="max-height:none">${r.events.map(e => `<div class="ev"><time>${when(e.created_at)}</time><div><span class="who">${who(e)}</span> ${describe(e)} <span class="d">${e.ua ? esc(/iPhone|Android|Windows|Mac/.exec(e.ua)?.[0] || "") : ""}</span></div></div>`).join("") || "<p class='muted'>Nothing yet.</p>"}</div></div>`;
    $("#ty").onchange = e => { activity.type = e.target.value; go("activity"); };
  }


  async function notify(main) {
    const r = await call("admin/notifications"); const to = notify.to; notify.to = null;
    const ou = r.order_updates;
    const chans = n => (n.channels || []).map(c => ({ push: "Phone", inbox: "In-app", sms: "SMS" }[c] || c)).join(", ");
    const cnt = c => c ? `${c.customers} people · ${c.push_sent || 0} phone${c.sms ? ` · ${c.sms} SMS` : ""}${c.skipped_by_choice ? ` · ${c.skipped_by_choice} opted out` : ""}` : "";
    main.innerHTML = `<div class="grid"><div class="stat"><b>${r.customers}</b><span>Customers</span></div><div class="stat live"><b>${r.push_customers}</b><span>Have phone notifications on</span></div><div class="stat"><b>${r.push_devices}</b><span>Phones connected</span></div><div class="stat"><b>${r.sms_balance ?? "–"}</b><span>SMS credits left</span></div></div>
      <div class="two"><div class="card"><h2>Send a notification</h2>
        <label>Who gets it</label><select id="na">${to ? `<option value="customer">${esc(to.name)} (0${esc(to.phone)})</option>` : ""}<option value="all">All customers</option><option value="open_orders">Customers with an order in progress</option><option value="ordered">Customers who have ordered before</option><option value="no_orders">Customers who haven't ordered yet</option><option value="inactive">Customers not seen for 14+ days</option></select>
        <label>Type</label><select id="nk"><option value="update">Update or announcement</option><option value="deal">Deal or offer (only people who allow deals)</option><option value="order">Order-related</option></select>
        <label>Title</label><input id="nt" maxlength="80" placeholder="Fresh tilapia is back">
        <label>Message</label><textarea id="nb" maxlength="400" placeholder="Get 10% off tilapia at Marina Fresh this weekend. Open FullPot to add it to your basket."></textarea>
        <p class="muted" id="nlen"></p>
        <label>Send by</label>
        ${chk("cp", true, "📱 Phone notification (free, for customers who turned them on)")}${chk("ci", true, "📥 In-app inbox (free, everyone sees it next time they open FullPot)")}${chk("cs", false, "💬 SMS (1 credit per person, reaches every phone)")}
        <p id="nprev" class="muted"></p>
        <div class="bar" style="margin-top:12px"><button class="btn o" id="nchk">Check who it reaches</button><button class="btn" id="nsend">Send now</button></div></div>
      <div><div class="card"><h2>Automatic order updates</h2><p class="muted">Sent to the customer when you move their order (picking, packed, on the way, delivered), when it's cancelled, and when payment is received.</p>
        ${chk("op", ou.push, "📱 Phone notification")}${chk("oi", ou.inbox, "📥 In-app inbox")}${chk("os", ou.sms, "💬 SMS (1 credit each)")}<button class="btn g s" id="osv" style="margin-top:10px">Save</button></div>
      <div class="card"><h2>How customers turn on phone notifications</h2><p class="muted"><b>Android:</b> FullPot shows a "Turn on notifications" card on the home screen. One tap.<br><b>iPhone:</b> they add FullPot to the home screen (Share → Add to Home Screen), open it from there, then tap Turn on. Apple only allows this from the home-screen app.<br>Everyone still gets in-app messages and SMS.</p></div></div></div>
      <div class="card"><h2>Sent notifications</h2><table><tr><th>When</th><th>Message</th><th>To</th><th>By</th><th>Reached</th></tr>${r.history.map(n => `<tr><td>${when(n.created_at)}</td><td><b>${esc(n.title)}</b><br><span class="muted">${esc(n.body)}</span></td><td>${esc({ all: "All customers", customer: "One customer", open_orders: "Orders in progress", ordered: "Ordered before", no_orders: "Not ordered yet", inactive: "Inactive" }[n.audience?.type] || "")}<br><span class="muted">${chans(n)}</span></td><td>${esc(n.created_by)}</td><td>${cnt(n.counts)}</td></tr>`).join("") || `<tr><td colspan=5 class="muted">Nothing sent yet.</td></tr>`}</table></div>`;
    const payload = dry => ({ title: $("#nt").value, body: $("#nb").value, kind: $("#nk").value, audience: $("#na").value === "customer" ? { type: "customer", id: to.id } : $("#na").value === "inactive" ? { type: "inactive", days: 14 } : { type: $("#na").value }, channels: { push: $("#cp").checked, inbox: $("#ci").checked, sms: $("#cs").checked }, dry_run: dry });
    const len = () => { const n = ($("#nt").value + ": " + $("#nb").value).length; $("#nlen").textContent = $("#cs").checked ? `SMS length ${n} characters (${Math.ceil(n / 153) || 1} credit${n > 160 ? "s" : ""} per person)` : ""; };
    ["#nt", "#nb"].forEach(x => $(x).oninput = len); $("#cs").onchange = len;
    const check = async () => { const x = await call("admin/notify", payload(true)); $("#nprev").innerHTML = `Reaches <b>${x.recipients}</b> customer${x.recipients === 1 ? "" : "s"} · <b>${x.with_push}</b> with phone notifications on${$("#cs").checked ? ` · <b>${x.sms_count}</b> SMS` : ""}.`; return x; };
    $("#nchk").onclick = () => check().catch(e => toast(e.message));
    $("#nsend").onclick = async () => {
      try {
        if (!$("#nt").value.trim() || !$("#nb").value.trim()) return toast("Add a title and a message.");
        const x = await check();
        if (!confirm(`Send "${$("#nt").value}" to ${x.recipients} customer(s)${$("#cs").checked ? `, including ${x.sms_count} SMS` : ""}?`)) return;
        $("#nsend").disabled = true;
        const res = await call("admin/notify", payload(false));
        toast(`Sent: ${res.counts.push_sent} phones, ${res.counts.inbox} inboxes${res.counts.sms ? `, ${res.counts.sms} SMS` : ""}`); go("notify");
      } catch (e) { toast(e.message); $("#nsend").disabled = false; }
    };
    $("#osv").onclick = async () => { await call("admin/order-updates", { push: $("#op").checked, inbox: $("#oi").checked, sms: $("#os").checked }); toast("Saved"); };
  }
  async function catalog(main) {
    const r = await call("admin/catalog"); catalog.r = r;
    const over = {}; (r.prices || []).forEach(p => { over[p.store_id + ":" + p.product_id + ":" + p.tier] = p.price; });
    main.innerHTML = `<div class="card"><h2>Products <button class="btn s" id="np">+ Add product</button></h2><p class="muted">Base prices per brand level. Each store's price is the base × the store's category multiplier, unless you set an exact store price.</p>
      <table><tr><th>Product</th><th>Unit</th><th>Category</th><th>Value</th><th>Standard</th><th>Premium</th><th>Status</th></tr>${r.products.map((p, i) => `<tr class="click" data-p="${i}"><td><b>${esc(p.name)}</b><br><span class="muted">${esc(p.id)}</span></td><td>${esc(p.unit)}</td><td>${esc(p.cat)}${p.pgroup ? `<br><span class="tag">Protein · ${esc(p.pgroup)}</span>` : ""}</td>${p.prices.map(x => `<td>${gh(x)}</td>`).join("")}<td>${p.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
      <div class="card"><h2>Stores <button class="btn s" id="ns">+ Add store</button></h2><p class="muted">Customers see only the active stores. Open a switched-off store and tick Active to bring it back.</p>${[true, false].map(on => { const L = r.stores.map((s, i) => [s, i]).filter(([s]) => !!s.active === on); if (!L.length) return ""; const t = `<table><tr><th>Store</th><th>Area</th><th>Multipliers (dry / fresh / meat)</th><th>Fee</th><th>Doesn't stock</th><th>Status</th></tr>${L.map(([s, i]) => `<tr class="click" data-s="${i}"><td><b>${esc(s.name)}</b><br><span class="muted">${esc(s.id)}${s.kind === "market" ? " · FullPot pot packs" : ` · ${s.commission_pct || 0}% commission`}</span></td><td>${esc(s.area)}</td><td>${s.mult.dry} / ${s.mult.fresh} / ${s.mult.meat}</td><td>${gh(s.fee)}</td><td>${esc((s.missing || []).join(", "))}</td><td>${s.active ? "Active" : `<span class="tag cx">Switched off</span>`}</td></tr>`).join("")}</table>`; return on ? t : `<details style="margin-top:10px"><summary class="muted">Switched off (${L.length})</summary>${t}</details>`; }).join("")}</div>
      <div class="card"><h2>Meals <button class="btn s" id="nm">+ Add meal</button></h2><table><tr><th>Meal</th><th>Ingredients (for 4 people)</th><th>Cook time</th><th>Status</th></tr>${r.meals.map((m, i) => `<tr class="click" data-m="${i}"><td><b>${esc(m.name)}</b><br><span class="muted">${esc(m.info)}</span></td><td>${esc(Object.entries(m.ingredients).map(([k, v]) => k + " ×" + v).join(", "))}</td><td>${m.from_price} min</td><td>${m.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
      <div class="card"><h2>Exact store prices</h2><p class="muted">Set a store's real shelf price for one product and level. Leave blank to use the formula.</p>
      <div class="row"><div><label>Store</label><select id="xs">${r.stores.filter(s => s.active).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select></div><div><label>Product</label><select id="xp">${r.products.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></div><div><label>Level</label><select id="xt"><option value="0">Value</option><option value="1">Standard</option><option value="2">Premium</option></select></div></div>
      <div class="row2"><div><label>Price (GH₵)</label><input id="xv" type="number" step="0.5" min="0"></div><div style="display:flex;align-items:flex-end"><button class="btn g" id="xsv">Save price</button></div></div>
      <p class="muted" id="xcur"></p>
      <table><tr><th>Store</th><th>Product</th><th>Level</th><th>Price</th></tr>${(r.prices || []).map(p => `<tr><td>${esc(p.store_id)}</td><td>${esc(p.product_id)}</td><td>${["Value", "Standard", "Premium"][p.tier]}</td><td>${gh(p.price)}</td></tr>`).join("") || `<tr><td colspan=4 class="muted">None yet: every price uses the formula.</td></tr>`}</table></div>`;
    main.querySelectorAll("[data-p]").forEach(t => t.onclick = () => productModal(r.products[+t.dataset.p]));
    main.querySelectorAll("[data-s]").forEach(t => t.onclick = () => storeModal(r.stores[+t.dataset.s]));
    main.querySelectorAll("[data-m]").forEach(t => t.onclick = () => mealModal(r.meals[+t.dataset.m]));
    $("#np").onclick = () => productModal(null); $("#ns").onclick = () => storeModal(null); $("#nm").onclick = () => mealModal(null);
    const showCur = () => { const k = $("#xs").value + ":" + $("#xp").value + ":" + $("#xt").value; $("#xv").value = over[k] ?? ""; $("#xcur").textContent = over[k] != null ? "Exact price set." : "Using the formula."; };
    ["#xs", "#xp", "#xt"].forEach(s => $(s).onchange = showCur); showCur();
    $("#xsv").onclick = async () => { try { await call("admin/price", { store_id: $("#xs").value, product_id: $("#xp").value, tier: +$("#xt").value, price: $("#xv").value === "" ? null : +$("#xv").value }); toast("Price saved"); go("catalog"); } catch (e) { toast(e.message); } };
  }
  async function partners(main) {
    const r = await call("admin/partners"), stores = r.stores.filter(s => s.kind !== "market" && s.active !== false);
    const sname = id => (r.stores.find(s => s.id === id) || {}).name || id;
    const ago = t => { if (!t) return "Never"; const m = Math.round((Date.now() - Date.parse(t)) / 60000); return m < 2 ? "Just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
    main.innerHTML = `<div class="card"><h2>Partner store staff <button class="btn s" id="npt">+ Add staff</button></h2>
      <p class="muted">Staff sign in at <b>zelvoo.app/fullpot/partner</b> with their phone number. They see each paid or cash order for their store, what to pack, and when the rider is coming. They also get a text for each new order, and a text if it's cancelled.</p>
      <table><tr><th>Name</th><th>Store</th><th>Phone</th><th>Role</th><th>Texts</th><th>Last seen</th><th>Status</th></tr>${r.partners.map((p, i) => `<tr class="click" data-pt="${i}"><td><b>${esc(p.name)}</b><br><span class="muted">${p.easy === false ? "Words view" : "Picture view"} · ${esc(LANGS[p.lang] || "Twi")}</span></td><td>${esc(sname(p.store_id))}${(p.extra_stores || []).length ? `<br><span class="muted">+ ${esc(p.extra_stores.map(sname).join(", "))}</span>` : ""}</td><td>0${esc(p.phone)}</td><td>${p.role === "manager" ? "Manager" : p.role === "helper" ? "Market helper" : "Staff"}</td><td>${p.sms ? "On" : "Off"}</td><td>${ago(p.last_seen)}</td><td>${p.active ? "Active" : "Off"}</td></tr>`).join("") || `<tr><td colspan=7 class="muted">No partner staff yet. Add someone from each store.</td></tr>`}</table></div>
      <div class="card"><h2>Store response, last 30 days</h2><table><tr><th>Store</th><th>Orders sent</th><th>Seen</th><th>Packed before pickup</th><th>Typical time to see</th><th>Staff</th></tr>${stores.map(s => { const x = r.stats[s.id] || {}; const n = r.partners.filter(p => (p.store_id === s.id || (p.extra_stores || []).includes(s.id)) && p.active).length;
        return `<tr><td><b>${esc(s.name)}</b></td><td>${x.orders || 0}</td><td>${x.seen || 0}</td><td>${x.ready || 0}</td><td>${x.median_seen_min != null ? x.median_seen_min + " min" : "–"}</td><td>${n || `<span class="err">None</span>`}</td></tr>`; }).join("")}</table></div>`;
    main.querySelectorAll("[data-pt]").forEach(t => t.onclick = () => partnerModal(r.partners[+t.dataset.pt], stores));
    $("#npt").onclick = () => partnerModal(null, stores);
    main.insertAdjacentHTML("afterbegin", `<div class="card" id="pq"></div>`);
    priceQueue(main.querySelector("#pq"));
    main.insertAdjacentHTML("beforeend", `<div class="card" id="vg"></div>`);
    voiceGuide(main.querySelector("#vg"));
  }
  /* Price changes sent by stores. Nothing changes for customers until approved here. */
  async function priceQueue(el) {
    let r; try { r = await call("admin/prices"); } catch (e) { el.innerHTML = `<h2>Price changes</h2><p class="err">${esc(e.message)}</p>`; return; }
    const when = t => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const pct = l => l.old ? Math.round((l.price - l.old) / l.old * 100) : null;
    const ST = { approved: ["paid", "Approved"], partial: ["paid", "Partly approved"], rejected: ["failed", "Rejected"], pending: ["pending", "Waiting"] };
    el.innerHTML = `<h2>Price changes waiting ${r.pending.length ? `<span class="tag pending">${r.pending.length}</span>` : ""}</h2>
      <p class="muted">Stores send new prices from their partner page. Customers keep seeing the old price until you approve. Untick any line you don't accept. Changes above 25% are marked.</p>
      ${r.pending.map(q => `<div class="pq" data-q="${q.id}"><div class="pqh"><b>${esc((q.stores || {}).name || q.store_id)}</b><span class="muted">${esc((q.partners || {}).name || "Staff")}${(q.partners || {}).phone ? " · 0" + esc(q.partners.phone) : ""} · ${when(q.created_at)}</span></div>
        ${q.note ? `<p>“${esc(q.note)}”</p>` : ""}${q.photo ? `<a href="${esc(q.photo)}" target="_blank" rel="noopener"><img class="pqimg" src="${esc(q.photo)}" alt="Price list photo"></a>` : ""}
        ${(q.lines || []).length ? `<table><tr><th></th><th>Item</th><th>Level</th><th>Now</th><th>New</th><th>Change</th></tr>${q.lines.map((l, i) => { const p = pct(l), big = p != null && Math.abs(p) > 25;
          return `<tr><td><input type="checkbox" data-k="${i}" checked></td><td>${esc(l.name)}</td><td>${esc(l.level || "")}</td><td>${ghc(l.old)}</td><td><b>${ghc(l.price)}</b></td><td class="${big ? "err" : ""}">${p == null ? "–" : (p > 0 ? "+" : "") + p + "%"}${big ? " ⚠" : ""}</td></tr>`; }).join("")}</table>` : `<p class="muted">Photo only. Type the prices in Catalog → exact price, then approve to tell the store.</p>`}
        <div class="bar"><input placeholder="Note to the store (optional)" data-n style="flex:1;min-width:180px"><button class="btn g s" data-ap>Approve ticked</button><button class="btn o s" data-rj>Reject</button></div></div>`).join("") || `<p class="muted">Nothing waiting.</p>`}
      ${r.recent.length ? `<details><summary class="muted">Recent decisions (${r.recent.length})</summary><table><tr><th>When</th><th>Store</th><th>Prices</th><th>Result</th></tr>${r.recent.map(q => `<tr><td>${when(q.decided_at || q.created_at)}</td><td>${esc((q.stores || {}).name || q.store_id)}</td><td>${(q.lines || []).filter(l => l.ok !== false).length} of ${(q.lines || []).length}</td><td><span class="tag ${(ST[q.status] || ST.pending)[0]}">${(ST[q.status] || ST.pending)[1]}</span></td></tr>`).join("")}</table></details>` : ""}`;
    el.querySelectorAll("[data-q]").forEach(box => {
      const send = async action => { const keep = [...box.querySelectorAll("[data-k]")].filter(c => c.checked).map(c => +c.dataset.k);
        if (action === "approve" && box.querySelector("[data-k]") && !keep.length) return toast("Tick at least one price, or press Reject");
        try { await call("admin/prices", { id: +box.dataset.q, action, keep, note: box.querySelector("[data-n]").value }); toast(action === "approve" ? "Approved. New prices are live." : "Rejected. The store was told."); priceQueue(el); } catch (e) { toast(e.message); } };
      box.querySelector("[data-ap]").onclick = () => send("approve");
      box.querySelector("[data-rj]").onclick = () => { if (confirm("Reject this price list?")) send("reject"); };
    });
  }
  const LANGS = { tw: "Twi", ga: "Ga", ee: "Ewe", ha: "Hausa", en: "English" };
  /* Voice guide: record each short phrase in each language. The partner page plays them in Picture view. */
  async function voiceGuide(el) {
    const lang = voiceGuide.lang || "tw";
    const r = await call("voice/list?lang=" + lang);
    const done = r.phrases.filter(p => r.have[p.key]).length;
    el.innerHTML = `<h2>Voice guide for partner stores</h2>
      <p class="muted">Market staff who don't read tap the speaker buttons on the partner page and hear these in their language. Record each phrase in a calm, clear voice: you, a staff member or a trusted market woman. You can also upload a WhatsApp voice note. Until a phrase is recorded, the page reads the English words aloud.</p>
      <div class="bar">${Object.entries(r.langs).map(([k, t]) => `<button class="btn ${k === lang ? "g" : "o"} s" data-vl="${k}">${esc(t)}</button>`).join("")}<span class="muted" style="margin-left:6px"><b>${done} of ${r.phrases.length}</b> recorded in ${esc(r.langs[lang])}</span></div>
      <table class="vt"><tr><th>#</th><th>Say this in ${esc(r.langs[lang])}</th><th>Clip</th><th></th></tr>${r.phrases.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.text)}</td><td>${r.have[p.key] ? `<span class="tag paid">Recorded</span>` : `<span class="tag pending">Not yet</span>`}</td>
        <td><div class="vbtns"><button class="btn s" data-rec="${p.key}">● Record</button><label class="btn o s">Upload<input type="file" accept="audio/*,.opus,.ogg,.m4a,.mp3,.wav" data-up="${p.key}" hidden></label>${r.have[p.key] ? `<button class="btn o s" data-play="${p.key}" data-v="${r.have[p.key]}">▶ Play</button><button class="btn o s" data-del="${p.key}">Delete</button>` : ""}</div></td></tr>`).join("")}</table>`;
    const save = async (key, audio) => { try { await call("admin/voice", { lang, key, audio }); toast("Saved"); voiceGuide(el); } catch (e) { toast(e.message); } };
    el.querySelectorAll("[data-vl]").forEach(b => b.onclick = () => { voiceGuide.lang = b.dataset.vl; voiceGuide(el); });
    el.querySelectorAll("[data-play]").forEach(b => b.onclick = () => new Audio(`${API}voice/clip?lang=${lang}&key=${b.dataset.play}&v=${b.dataset.v}`).play().catch(() => toast("Couldn't play this clip")));
    el.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { if (!confirm("Delete this recording?")) return; try { await call("admin/voice", { lang, key: b.dataset.del, remove: true }); voiceGuide(el); } catch (e) { toast(e.message); } });
    el.querySelectorAll("[data-up]").forEach(inp => inp.onchange = () => { const f = inp.files[0]; if (!f) return; if (f.size > 500000) return toast("That file is too big. Keep it under 30 seconds.");
      const fr = new FileReader(); fr.onload = () => { let d = String(fr.result); if (/^data:(application\/octet-stream|);/.test(d) || /^data:;/.test(d)) d = d.replace(/^data:[^;]*;/, "data:audio/ogg;"); save(inp.dataset.up, d); }; fr.readAsDataURL(f); });
    el.querySelectorAll("[data-rec]").forEach(b => b.onclick = async () => {
      if (voiceGuide.rec) { voiceGuide.rec.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) return toast("This browser can't record. Use Upload with a voice note instead.");
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast("Allow the microphone to record."); }
      const rec = voiceGuide.rec = new MediaRecorder(stream), parts = []; let secs = 0;
      const tick = setInterval(() => { secs++; b.textContent = "■ Stop " + secs + "s"; if (secs >= 25) rec.stop(); }, 1000);
      b.textContent = "■ Stop 0s"; b.classList.add("rec");
      rec.ondataavailable = e => parts.push(e.data);
      rec.onstop = () => { clearInterval(tick); stream.getTracks().forEach(t => t.stop()); voiceGuide.rec = null;
        const blob = new Blob(parts, { type: rec.mimeType || "audio/webm" }); if (blob.size < 1500) { toast("That was too short. Try again."); voiceGuide(el); return; }
        const fr = new FileReader(); fr.onload = () => save(b.dataset.rec, String(fr.result)); fr.readAsDataURL(blob); };
      rec.start();
    });
  }
  function partnerModal(p, stores) {
    const n = !p; p = p || { name: "", phone: "", store_id: stores[0] ? stores[0].id : "", role: "staff", sms: true, active: true, extra_stores: [], lang: "tw", easy: true };
    const m = modal(`<h3>${n ? "Add partner staff" : "Edit " + esc(p.name)}</h3>
      <div class="row2"><div><label>Name</label><input id="f_n" value="${esc(p.name)}"></div><div><label>Phone</label><input id="f_ph" inputmode="tel" placeholder="024 555 0123" value="${p.phone ? "0" + esc(p.phone) : ""}"></div></div>
      <div class="row2"><div><label>Store</label><select id="f_s">${stores.map(s => `<option value="${esc(s.id)}"${s.id === p.store_id ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div><div><label>Role</label><select id="f_r"><option value="staff">Staff</option><option value="manager"${p.role === "manager" ? " selected" : ""}>Manager</option><option value="helper"${p.role === "helper" ? " selected" : ""}>Market helper (several shops)</option></select></div></div>
      <div id="f_xw"${p.role === "helper" || (p.extra_stores || []).length ? "" : " hidden"}><label>Also looks after these shops</label><div class="xs">${stores.map(s => `<label><input type="checkbox" value="${esc(s.id)}"${(p.extra_stores || []).includes(s.id) ? " checked" : ""}> ${esc(s.name)}</label>`).join("")}</div>
        <p class="muted" style="margin:4px 0 0">A helper signs in once and sees orders for every shop ticked here, plus the shop above. Pay them per order outside the app.</p></div>
      <div class="row2"><div><label>Voice language</label><select id="f_l">${Object.entries(LANGS).map(([k, t]) => `<option value="${k}"${(p.lang || "tw") === k ? " selected" : ""}>${t}</option>`).join("")}</select></div><div><label>Partner page style</label><select id="f_e"><option value="1">Picture view (photos, big buttons, voice)</option><option value="0"${p.easy === false ? " selected" : ""}>Words view (text list)</option></select></div></div>
      ${chk("f_sms", p.sms, "Text them about each new order")}${chk("f_ac", p.active, "Can sign in")}${n ? chk("f_inv", true, "Send them a text with the sign-in link now") : ""}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button>${n ? "" : `<button class="btn o" id="rm">Remove</button>`}<button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#sv").onclick = async () => { const g = id => m.querySelector(id);
      try { await call("admin/partner", { partner: { id: p.id, name: g("#f_n").value, phone: g("#f_ph").value, store_id: g("#f_s").value, role: g("#f_r").value, extra_stores: [...m.querySelectorAll(".xs input:checked")].map(x => x.value), lang: g("#f_l").value, easy: g("#f_e").value === "1", sms: g("#f_sms").checked, active: g("#f_ac").checked, invite: n ? g("#f_inv").checked : false } }); m.remove(); toast("Saved"); go("partners"); } catch (e) { toast(e.message); } };
    m.querySelector("#f_r").onchange = e => { m.querySelector("#f_xw").hidden = e.target.value !== "helper"; };
    if (!n) m.querySelector("#rm").onclick = async () => { if (!confirm("Remove " + p.name + "? They won't be able to sign in.")) return; try { await call("admin/partner", { remove: p.id }); m.remove(); toast("Removed"); go("partners"); } catch (e) { toast(e.message); } };
  }
  const chk = (id, v, t) => `<label style="display:flex;gap:8px;align-items:center;color:var(--ink);font-size:14px"><input type="checkbox" id="${id}" style="width:auto"${v ? " checked" : ""}>${t}</label>`;
  function productModal(p) {
    const n = !p; p = p || { id: "", name: "", unit: "", cat: "dry", prices: [0, 0, 0], tiers: ["Value", "Standard", "Premium"], active: true, staple: false, pantry: false, sort: 100 };
    const m = modal(`<h3>${n ? "Add product" : "Edit " + esc(p.name)}</h3>
      <div class="row2"><div><label>Id (short, lowercase)</label><input id="f_id" value="${esc(p.id)}"${n ? "" : " disabled"}></div><div><label>Name</label><input id="f_n" value="${esc(p.name)}"></div></div>
      <div class="row2"><div><label>Unit</label><input id="f_u" value="${esc(p.unit)}" placeholder="1 kg"></div><div><label>Category</label><select id="f_c">${["dry", "fresh", "meat"].map(c => `<option${c === p.cat ? " selected" : ""}>${c}</option>`).join("")}</select></div></div>
      <div class="row2"><div><label>Protein group (sold by the kilo on the protein page)</label><select id="f_pg">${["", "Chicken", "Beef", "Goat", "Cow"].map(c => `<option value="${c}"${c === (p.pgroup || "") ? " selected" : ""}>${c || "Not a protein"}</option>`).join("")}</select></div><div></div></div>
      <div class="row">${[0, 1, 2].map(i => `<div><label>Level ${i + 1} name</label><input id="f_t${i}" value="${esc(p.tiers[i])}"><label>Price GH₵</label><input id="f_p${i}" type="number" step="0.5" min="0" value="${p.prices[i]}"></div>`).join("")}</div>
      <div class="card" style="background:#f3faf6;margin:10px 0">${chk("f_pot", p.pot, "Pot pack: FullPot buys this at the market and packs it")}
        <div class="row">${[0, 1, 2].map(i => `<div><label>Market cost, level ${i + 1} GH₵</label><input id="f_mc${i}" type="number" step="0.5" min="0" value="${p.market_cost ? p.market_cost[i] : ""}"><small class="muted" id="f_sp${i}"></small></div>`).join("")}</div></div>
      ${chk("f_a", p.active, "Active (shown in the app)")}${chk("f_s", p.staple, "Household staple (used to top up baskets)")}${chk("f_h", p.pantry, "Customers can mark it as already at home")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button><button class="btn o" data-close>Close</button></div>`);
    const mg = Number(catalog.r.rev?.pot_margin ?? 18), sp = () => [0, 1, 2].forEach(i => { const v = m.querySelector("#f_mc" + i).value; m.querySelector("#f_sp" + i).textContent = v === "" ? "" : "Customers pay " + gh(Math.round(+v * (1 + mg / 100) * 2) / 2) + ` (${mg}% margin)`; });
    [0, 1, 2].forEach(i => m.querySelector("#f_mc" + i).oninput = sp); sp();
    m.querySelector("#sv").onclick = async () => { const g = id => m.querySelector(id);
      try { await call("admin/product", { product: { id: g("#f_id").value.trim(), name: g("#f_n").value, unit: g("#f_u").value, cat: g("#f_c").value, prices: [0, 1, 2].map(i => +g("#f_p" + i).value), tiers: [0, 1, 2].map(i => g("#f_t" + i).value), active: g("#f_a").checked, staple: g("#f_s").checked, pantry: g("#f_h").checked, sort: p.sort, pgroup: g("#f_pg").value, pot: g("#f_pot").checked, market_cost: [0, 1, 2].every(i => g("#f_mc" + i).value !== "") ? [0, 1, 2].map(i => +g("#f_mc" + i).value) : null } }); toast("Saved"); m.remove(); go("catalog"); } catch (e) { toast(e.message); } };
  }
  function storeModal(s) {
    const n = !s; s = s || { id: "", name: "", area: "", lat: 5.6, lng: -0.19, mult: { dry: 1, fresh: 1, meat: 1 }, fee: 20, missing: [], active: true, sort: 100 };
    const m = modal(`<h3>${n ? "Add store" : "Edit " + esc(s.name)}</h3>
      <div class="row2"><div><label>Id (short, lowercase)</label><input id="f_id" value="${esc(s.id)}"${n ? "" : " disabled"}></div><div><label>Name</label><input id="f_n" value="${esc(s.name)}"></div></div>
      <div class="row"><div><label>Area</label><input id="f_a" value="${esc(s.area)}"></div><div><label>Latitude</label><input id="f_la" type="number" step="0.0001" value="${s.lat}"></div><div><label>Longitude</label><input id="f_lo" type="number" step="0.0001" value="${s.lng}"></div></div>
      <div class="row"><div><label>Dry goods ×</label><input id="f_md" type="number" step="0.01" value="${s.mult.dry}"></div><div><label>Fresh ×</label><input id="f_mf" type="number" step="0.01" value="${s.mult.fresh}"></div><div><label>Meat and fish ×</label><input id="f_mm" type="number" step="0.01" value="${s.mult.meat}"></div></div>
      <div class="row"><div><label>Type</label><select id="f_k"><option value="store"${s.kind !== "market" ? " selected" : ""}>Partner store</option><option value="market"${s.kind === "market" ? " selected" : ""}>FullPot pot packs (sells only pot pack products)</option></select></div><div><label>Commission %</label><input id="f_cm" type="number" step="0.5" min="0" max="30" value="${s.commission_pct || 0}"><small class="muted">0 until the store signs; model 4–7%</small></div><div></div></div>
      <div class="row2"><div><label>Store fee GH₵</label><input id="f_fee" type="number" step="1" value="${s.fee}"></div><div><label>Doesn't stock (product ids, comma separated)</label><input id="f_ms" value="${esc((s.missing || []).join(", "))}"></div></div>
      ${chk("f_ac", s.active, "Active (customers can buy from this store)")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button><button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#sv").onclick = async () => { const g = id => m.querySelector(id).value;
      try { await call("admin/store", { store: { id: g("#f_id").trim(), name: g("#f_n"), area: g("#f_a"), lat: +g("#f_la"), lng: +g("#f_lo"), mult: { dry: +g("#f_md"), fresh: +g("#f_mf"), meat: +g("#f_mm") }, fee: +g("#f_fee"), missing: g("#f_ms").split(",").map(x => x.trim()).filter(Boolean), active: m.querySelector("#f_ac").checked, sort: s.sort, kind: g("#f_k"), commission_pct: +g("#f_cm") } }); toast("Saved"); m.remove(); go("catalog"); } catch (e) { toast(e.message); } };
  }
  function mealModal(x) {
    const n = !x; x = x || { id: "", name: "", info: "", from_price: 0, colors: ["#e2541f", "#f6b819", "#8a3b12"], ingredients: {}, active: true, sort: 100 };
    const m = modal(`<h3>${n ? "Add meal" : "Edit " + esc(x.name)}</h3>
      <div class="row2"><div><label>Id (short, lowercase)</label><input id="f_id" value="${esc(x.id)}"${n ? "" : " disabled"}></div><div><label>Name</label><input id="f_n" value="${esc(x.name)}"></div></div>
      <label>Description</label><input id="f_i" value="${esc(x.info)}">
      <label>Tags (comma separated): cuisine gh, ng, in, af and type rice, soup, stew, beans, swallow</label><input id="f_t" value="${esc((x.tags || []).join(", "))}">
      <div class="row2"><div><label>Cooking time (minutes)</label><input id="f_fp" type="number" value="${x.from_price}"></div><div><label>Colours (3 hex, comma separated)</label><input id="f_c" value="${esc((x.colors || []).join(", "))}"></div></div>
      <label>Ingredients for 4 people: one per line as <code>product_id quantity</code></label><textarea id="f_g" rows="8">${esc(Object.entries(x.ingredients).map(([k, v]) => k + " " + v).join("\n"))}</textarea>
      <p class="muted">Product ids: ${esc(catalog.r.products.map(p => p.id).join(", "))}</p>
      ${chk("f_a", x.active, "Active (shown in the app)")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button><button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#sv").onclick = async () => { const g = id => m.querySelector(id).value;
      const ing = {}; const ids = new Set(catalog.r.products.map(p => p.id));
      for (const line of g("#f_g").split("\n")) { const [k, v] = line.trim().split(/\s+/); if (!k) continue; if (!ids.has(k)) return toast("Unknown product id: " + k); ing[k] = +v || 1; }
      try { await call("admin/meal", { meal: { id: g("#f_id").trim(), name: g("#f_n"), info: g("#f_i"), from_price: +g("#f_fp"), colors: g("#f_c").split(",").map(c => c.trim()), ingredients: ing, tags: g("#f_t").split(",").map(t => t.trim().toLowerCase()).filter(Boolean), active: m.querySelector("#f_a").checked, sort: x.sort } }); toast("Saved"); m.remove(); go("catalog"); } catch (e) { toast(e.message); } };
  }

  async function support(main) {
    const r = await call("admin/support");
    const open = r.alerts.filter(a => a.status === "open"), done = r.alerts.filter(a => a.status !== "open").slice(0, 15);
    const due = r.refunds.filter(x => x.status === "due" || x.status === "failed"), past = r.refunds.filter(x => !(x.status === "due" || x.status === "failed")).slice(0, 30);
    const ST = { open: "open", replied: "in_progress", closed: "resolved" }, stOf = t => ST[t.status] || t.status;
    const k = r.contact || {}, W = r.watch || {};
    const lvl = { urgent: "failed", warn: "pending", info: "" };
    const src = t => t.source === "rider" ? `Rider<br><b>${esc(t.riders?.name)}</b><br><span class="muted">0${esc(t.riders?.phone)}</span>`
      : t.source === "partner" ? `Store staff<br><b>${esc(t.partners?.name)}</b><br><span class="muted">0${esc(t.partners?.phone)}</span>`
      : `Customer<br><b>${esc(t.customers?.name || "")}</b><br><span class="muted">0${esc(t.customers?.phone)}</span>`;
    main.innerHTML = `
      <div class="card"><h2>Needs attention <span class="tag">${open.length} open</span></h2>
        <p class="muted">Raised automatically when a store hasn't opened an order, a rider stops responding or is late, no rider takes an order, or an item runs out and the customer asked to be called. Checked every minute.</p>
        <table><tr><th>When</th><th>What</th><th>Order</th><th></th></tr>${open.map(a => `<tr><td>${when(a.created_at)}</td><td><span class="tag ${lvl[a.level] || ""}">${esc(a.level)}</span> ${esc(a.message)}</td><td>${esc(a.order_id || "")}</td><td><button class="btn o s" data-res="${a.id}">Resolve</button></td></tr>`).join("") || `<tr><td colspan=4 class="muted">Nothing needs attention right now.</td></tr>`}</table>
        ${done.length ? `<details style="margin-top:10px"><summary class="muted">Recently resolved</summary><table>${done.map(a => `<tr><td>${when(a.resolved_at || a.created_at)}</td><td class="muted">${esc(a.message)}</td><td class="muted">${esc(a.resolved_by || "auto")}</td></tr>`).join("")}</table></details>` : ""}</div>
      <div class="card"><h2>Refunds to send <span class="tag">${due.length}</span></h2>
        <p class="muted">Created when a paid order is cancelled, a customer takes items out, or a store runs out and the customer chose a refund. Send through Paystack, or pay another way and mark it paid.</p>
        <table><tr><th>When</th><th>Order</th><th>Customer</th><th>Amount</th><th>Why</th><th></th></tr>${due.map(x => `<tr><td>${when(x.created_at)}</td><td>${esc(x.order_id)}<br><span class="muted">${esc(x.orders?.pay_method || "")}</span></td><td>${esc(x.orders?.customers?.name || "")}<br><span class="muted">0${esc(x.orders?.customers?.phone || "")}</span></td><td><b>${gh(x.amount)}</b></td><td>${esc(x.reason)}${x.status === "failed" ? `<br><span class="no">Failed: ${esc(x.message)}</span>` : ""}</td>
          <td style="white-space:nowrap">${x.orders?.pay_ref ? `<button class="btn g s" data-rsend="${x.id}">Send via Paystack</button> ` : ""}<button class="btn o s" data-rman="${x.id}">Mark paid</button> <button class="btn o s" data-rx="${x.id}">Cancel</button></td></tr>`).join("") || `<tr><td colspan=6 class="muted">No refunds waiting.</td></tr>`}</table>
        ${past.length ? `<details style="margin-top:10px"><summary class="muted">Past refunds</summary><table>${past.map(x => `<tr><td>${when(x.sent_at || x.created_at)}</td><td>${esc(x.order_id)}</td><td>${gh(x.amount)}</td><td>${esc({ sent: "Sent via Paystack", manual: "Paid manually", cancelled: "Cancelled" }[x.status] || x.status)}</td><td class="muted">${esc(x.reason)}</td></tr>`).join("")}</table></details>` : ""}</div>
      <div class="card"><h2>Complaints and messages</h2>
        <table><tr><th>When</th><th>From</th><th>Message</th><th>Reply</th></tr>${r.support.map(t => `<tr><td>${when(t.created_at)}<br><span class="muted">#${t.id}</span></td><td>${src(t)}</td>
          <td><b>${esc(t.category || "Message")}</b>${t.order_id ? ` · <a href="#" data-ord="${esc(t.order_id)}">${esc(t.order_id)}</a>` : ""}<br>${esc(t.message)}${t.photo ? `<br><a href="${esc(t.photo)}" target="_blank" rel="noopener"><img src="${esc(t.photo)}" alt="Photo" style="max-width:120px;max-height:120px;border-radius:8px;margin-top:6px"></a>` : ""}${t.reply ? `<br><span class="ok">Replied: ${esc(t.reply)}</span>` : ""}</td>
          <td style="min-width:240px"><select data-st="${t.id}" style="margin-bottom:6px">${[["open", "Open"], ["in_progress", "Working on it"], ["resolved", "Resolved"]].map(([v, l]) => `<option value="${v}"${v === stOf(t) ? " selected" : ""}>${l}</option>`).join("")}</select>
            <textarea data-rp="${t.id}" placeholder="Reply${t.source === "customer" ? " (sent to their app and phone)" : " (sent by SMS)"}"></textarea>
            ${t.source === "customer" ? `<label class="muted" style="display:flex;gap:6px;align-items:center;font-size:12px;margin-top:4px"><input type="checkbox" data-sms="${t.id}" style="width:auto"> Also send as SMS</label>` : ""}
            <div style="display:flex;gap:6px;margin-top:6px"><button class="btn g s" data-send="${t.id}">Send reply</button>${t.order_id && t.source === "customer" ? `<button class="btn o s" data-refund="${t.id}" data-o="${esc(t.order_id)}">Refund…</button>` : ""}</div></td></tr>`).join("") || `<tr><td colspan=4 class="muted">No messages yet.</td></tr>`}</table></div>
      <div class="two"><div class="card"><h2>How to reach FULLPOT</h2><p class="muted">Shown in the customer app (Help), the rider app (Me) and the store page. Leave a field empty to hide it.</p>
        <div class="row2"><div><label>Support phone</label><input id="kp" value="${esc(k.phone || "")}" placeholder="0241234567"></div><div><label>WhatsApp number</label><input id="kw" value="${esc(k.whatsapp || "")}" placeholder="0241234567"></div></div>
        <div class="row2"><div><label>Support email</label><input id="ke" value="${esc(k.email || "")}" placeholder="help@…"></div><div><label>Hours</label><input id="kh" value="${esc(k.hours || "")}" placeholder="Every day, 7 am to 9 pm"></div></div>
        <button class="btn g" id="ksv" style="margin-top:12px">Save contact details</button></div>
      <div class="card"><h2>What happens when something goes wrong</h2><table>
        <tr><td>Store hasn't opened a new order</td><td>Reminder text at ${W.storeRemind} min · you're alerted at ${W.storeTeam} min</td></tr>
        <tr><td>Store has no staff set up</td><td>You're alerted as soon as the order is paid</td></tr>
        <tr><td>Rider waiting at the store, bags not packed</td><td>Store texted and you're alerted at ${W.storeUnpacked} min</td></tr>
        <tr><td>Item out of stock</td><td>Follows the customer's choice: similar item, call them first (you're alerted), or leave out and refund</td></tr>
        <tr><td>No rider takes an ASAP order</td><td>You're alerted at ${W.noRiderAsap} min · customer told at ${W.noRiderCustomer} min</td></tr>
        <tr><td>No rider for a time slot</td><td>You're alerted ${W.slotTeamBefore} min before · customer told when the slot starts</td></tr>
        <tr><td>Rider stops responding</td><td>Rider texted at ${W.riderPing} min · you're alerted at ${W.riderTeam} min · trip given to another rider at ${W.riderRelease} min if nothing was collected</td></tr>
        <tr><td>Rider late</td><td>You're alerted ${W.riderLateToStore} min after accepting with no pickup, or ${W.riderLateToCustomer} min after the last pickup</td></tr>
        <tr><td>Customer wants to take items out</td><td>Allowed until the rider collects them · store texted · refund created if paid</td></tr></table></div></div>`;
    const again = () => support(main);
    const act = async (fn, msg) => { try { await fn(); if (msg) toast(msg); again(); } catch (e) { toast(e.message); } };
    main.onclick = e => {
      const b = e.target.closest("button,a[data-ord]"); if (!b) return; const d = b.dataset;
      if (d.ord) { e.preventDefault(); call("admin/orders?q=" + encodeURIComponent(d.ord)).then(x => { const o = (x.orders || []).find(y => y.id === d.ord); if (o) orderModal(o); else toast("Order not found"); }).catch(err => toast(err.message)); return; }
      if (d.res) return act(() => call("admin/alert", { id: +d.res }), "Resolved");
      if (d.rsend) { if (!confirm("Send this refund to the customer through Paystack now? Real money is returned.")) return; b.disabled = true; return act(() => call("admin/refund/send", { id: +d.rsend }), "Refund sent through Paystack"); }
      if (d.rman) { const note = prompt("How did you pay the customer? (e.g. MoMo from the office phone)"); if (note === null) return; return act(() => call("admin/refund/mark", { id: +d.rman, status: "manual", note }), "Marked as paid"); }
      if (d.rx) { if (!confirm("Cancel this refund? The customer won't be paid.")) return; return act(() => call("admin/refund/mark", { id: +d.rx, status: "cancelled" }), "Refund cancelled"); }
      if (d.send) { const id = +d.send, reply = main.querySelector(`[data-rp="${id}"]`).value.trim(), sms = !!main.querySelector(`[data-sms="${id}"]`)?.checked;
        if (!reply) return toast("Write a reply first"); b.disabled = true; return act(() => call("admin/support", { id, reply, sms, status: main.querySelector(`[data-st="${id}"]`).value === "open" ? "in_progress" : main.querySelector(`[data-st="${id}"]`).value }), "Reply sent"); }
      if (d.refund) { const amt = prompt("Refund how much for order " + d.o + "? (GH₵)"); if (!amt) return; const reason = prompt("Reason", "Complaint #" + d.refund) || "Complaint #" + d.refund;
        return act(() => call("admin/refund", { order_id: d.o, amount: Number(amt), reason, support_id: +d.refund }), "Refund added to the list above"); }
      if (b.id === "ksv") return act(() => call("admin/contact", { phone: $("#kp").value, whatsapp: $("#kw").value, email: $("#ke").value, hours: $("#kh").value }), "Contact details saved");
    };
    main.querySelectorAll("select[data-st]").forEach(sel => sel.onchange = async () => { try { await call("admin/support", { id: +sel.dataset.st, status: sel.value }); toast("Saved"); } catch (e) { toast(e.message); } });
  }

  async function settings(main) {
    const [h, m, sec] = await Promise.all([call("health"), call("admin/me"), call("admin/security")]);
    const A = m.admin;
    const smsTxt = { sending: ["ok", "Sending real texts"], sender_not_registered: ["no", "Not sending: the sender name FullPot isn't approved on your Arkesel account yet. In Arkesel go to Sender IDs and request FullPot."], no_sms_credit: ["no", "Not sending: the Arkesel account is out of SMS credit."], provider_error: ["no", "Last text failed at Arkesel. Try again shortly."], untested: ["muted", "Key saved. No code sent yet."], test: ["no", "Test mode"] }[h.sms_status] || ["muted", h.sms_status];
    const row = (ok, t, how) => `<tr><td>${t}</td><td class="${ok ? "ok" : "no"}">${ok ? "Connected" : "Not connected"}</td><td class="muted">${ok ? "" : how}</td></tr>`;
    const secRows = sec.events.map(e => { const d = e.data || {}; const t = { admin_login: "Signed in", admin_login_fail: d.locked ? "Blocked: account locked" : "Wrong password", admin_password: "Password changed", admin_password_reset: "Password reset by email", admin_reset_requested: "Password reset requested", admin_signout_all: "Signed out everywhere", admin_profile: "Profile updated" }[e.type] || e.type.replace(/^admin_/, "").replace(/_/g, " ");
      return `<tr><td>${when(e.created_at)}</td><td>${esc(t)}${d.u && e.type !== "admin_login" ? ` <span class="muted">(${esc(d.u)})</span>` : ""}</td><td>${esc(d.device || (/iPhone|Android|Windows|Mac/.exec(e.ua || "") || [""])[0])}</td><td class="muted">${esc(e.ip || "")}</td></tr>`; }).join("");
    main.innerHTML = `<div class="two"><div>
      <div class="card"><h2>Your admin profile</h2>
        <div class="row2"><div><label>Full name</label><input id="pn" value="${esc(A.name)}"></div><div><label>Email address</label><input id="pe" type="email" value="${esc(A.email || "")}" placeholder="you@example.com"></div></div>
        <p class="muted">You can sign in with your username <code>${esc(A.username)}</code> or this email. It also gets sign-in codes, reset codes and new sign-in alerts.</p>
        ${chk("p2", A.twofa, "Two-step sign-in: email me a code every time I sign in")}
        ${!m.email_ready ? `<p class="no">Email sending isn't set up on the server, so codes and alerts can't be sent yet.</p>` : !A.email ? `<p class="no">Add an email address to turn on two-step sign-in, password reset and sign-in alerts.</p>` : ""}
        <label>Current password (needed to save)</label><input id="pp" type="password" autocomplete="current-password">
        <button class="btn g" id="ps2" style="margin-top:12px">Save profile</button></div>
      <div class="card"><h2>Change your password</h2><div class="row2"><div><label>Current password</label><input id="op" type="password" autocomplete="current-password"></div><div><label>New password (10+ characters)</label><input id="np2" type="password" autocomplete="new-password"></div></div><button class="btn g" id="cp" style="margin-top:12px">Change password</button><p class="muted">Changing it signs out every other device.</p></div>
      <div class="card"><h2>Sessions</h2><p class="muted">Sign-ins last 12 hours. 5 wrong passwords lock the account for 15 minutes.</p><button class="btn o" id="soa">Sign out everywhere</button></div>
      </div><div>
      <div class="card"><h2>Connections</h2><table>
        ${row(h.db, "Database", "Server key missing")}
        <tr><td>SMS sign-in codes (Arkesel)</td><td class="${smsTxt[0]}">${h.sms ? (smsTxt[0] === "ok" ? "Working" : "Key saved") : "Not connected"}</td><td class="muted">${h.sms ? esc(smsTxt[1]) : "Add the Arkesel API key."}</td></tr>
        <tr><td>Payments (Paystack)</td><td class="${h.payments ? "ok" : "no"}">${h.payments ? "Connected · " + h.payments_mode + " mode" : "Not connected"}</td><td class="muted">${h.payments ? (h.payments_mode === "test" ? "Test keys: no real money moves." : "") : "Add FullPot's own Paystack secret key. Until then MoMo and card orders are saved as 'awaiting setup'."}</td></tr>
        ${row(h.email, "Admin emails (codes and alerts)", "Email service key missing on the server")}
        ${row(h.ai, "AI assistant (Claude)", "Add ANTHROPIC_API_KEY in Vercel.")}</table>
        <p class="muted">Paystack webhook URL: <code>https://www.zelvoo.app/api/fullpot/paystack/webhook</code></p></div>
      <div class="card"><h2>Security log</h2><div class="feed" style="max-height:420px"><table><tr><th>When</th><th>What</th><th>Device</th><th>IP</th></tr>${secRows || `<tr><td colspan=4 class="muted">Nothing yet.</td></tr>`}</table></div></div>
      </div></div>`;
    $("#ps2").onclick = async () => { try { await call("admin/profile", { name: $("#pn").value, email: $("#pe").value, twofa: $("#p2").checked, password: $("#pp").value }); toast("Profile saved"); me.name = $("#pn").value; shell(); } catch (e) { toast(e.message); } };
    $("#cp").onclick = async () => { try { await call("admin/password", { old: $("#op").value, new: $("#np2").value }); toast("Password changed. Other devices signed out."); $("#op").value = $("#np2").value = ""; } catch (e) { toast(e.message); } };
    $("#soa").onclick = async () => { if (!confirm("Sign out of FullPot Admin on every device, including this one?")) return; await call("admin/signout-all", {}).catch(() => {}); me = null; login("Signed out everywhere."); };
  }

  call("admin/me").then(r => { me = r.admin; shell(); }).catch(() => { if (!me) login(); });
})();
