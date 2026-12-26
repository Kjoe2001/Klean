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
    go(tab);
  }
  function navBar(counts) {
    const T = [["overview", "Overview"], ["money", "Money"], ["orders", "Orders"], ["riders", "Riders"], ["customers", "Customers"], ["activity", "Activity"], ["notify", "Notifications"], ["catalog", "Catalogue"], ["support", "Support"], ["settings", "Settings"]];
    $("#nav").innerHTML = T.map(([k, t]) => `<button data-t="${k}"${tab === k ? " aria-current=page" : ""}>${t}${counts && counts[k] ? `<span class="n">${counts[k]}</span>` : ""}</button>`).join("");
    $("#nav").onclick = e => { const b = e.target.closest("button"); if (b) go(b.dataset.t); };
  }
  let counts = {};
  function go(t) {
    tab = t; clearInterval(timer); navBar(counts);
    const main = $("#main"); main.innerHTML = `<p class="muted">Loading…</p>`;
    const V = { overview, money, orders, riders, customers, activity, notify, catalog, support, settings }[t];
    const run = () => V(main).catch(e => { if (e.message !== "signed out") main.innerHTML = `<p class="err">${esc(e.message)}</p>`; });
    run();
    if (["overview", "activity", "orders", "riders"].includes(t)) timer = setInterval(() => { if (!document.querySelector(".modal")) run(); }, 10000);
  }

  async function overview(main) {
    const r = await call("admin/overview"); addNames(r.names);
    const s = r.stats; counts = { orders: s.ordersOpen, support: s.supportOpen }; navBar(counts);
    const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); days.push([d, r.days[d] || { orders: 0, revenue: 0 }]); }
    const max = Math.max(1, ...days.map(d => d[1].orders));
    main.innerHTML = `<div class="grid">
      <div class="stat live"><b>${s.activeNow}</b><span>Active right now (15 min)</span></div>
      <div class="stat"><b>${s.visitorsToday}</b><span>Visitors today</span></div>
      <div class="stat"><b>${s.custToday}</b><span>New customers today</span></div>
      <div class="stat"><b>${s.custTotal}</b><span>Customers in total</span></div>
      <div class="stat"><b>${s.ordersToday}</b><span>Orders today</span></div>
      <div class="stat"><b>${gh(s.revenueToday)}</b><span>Paid today</span></div>
      <div class="stat"><b>${s.ordersOpen}</b><span>Open orders</span></div>
      <div class="stat"><b>${s.supportOpen}</b><span>Open support requests</span></div></div>
      <div class="two"><div class="card"><h2>Live activity <span class="tag">updates every 10 s</span></h2><div class="feed">${feed(r.recent)}</div></div>
      <div class="card"><h2>Orders, last 14 days</h2><div class="chart">${days.map(([d, v]) => `<div style="height:${v.orders / max * 100}%" title="${d}: ${v.orders} orders, ${gh(v.revenue)}"><span>${d.slice(8)}</span></div>`).join("")}</div>
      <p class="muted" style="margin-top:28px">${s.eventsToday} actions recorded today.</p></div></div>`;
  }

  async function orders(main) {
    const st = orders.st || "open";
    const r = await call("admin/orders?status=" + st);
    orders.list = r.orders;
    main.innerHTML = `<div class="card"><h2>Orders</h2><div class="bar">${[["open", "Open"], ["all", "All"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]].map(([k, t]) => `<button class="btn ${k === st ? "g" : "o"} s" data-st="${k}">${t}</button>`).join("")}</div>
      <table><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Slot</th><th>Placed</th></tr>
      ${r.orders.map((o, i) => `<tr class="click" data-i="${i}"><td><b>${esc(o.id)}</b>${o.admin_note ? ` <span class="tag failed" title="${esc(o.admin_note)}">check</span>` : ""}</td><td>${esc(o.customers?.name)}<br><span class="muted">0${esc(o.customers?.phone)}</span></td><td>${gh(o.total)}</td><td>${esc(o.pay_method)}<br>${payTag(o)}</td><td>${stageTag(o)}${o.rider ? `<br><span class="muted">🛵 ${esc(o.rider.name)}</span>` : ""}</td><td>${esc(o.slot)}</td><td>${when(o.created_at)}</td></tr>`).join("") || `<tr><td colspan=7 class="muted">No orders here yet.</td></tr>`}</table></div>`;
    main.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { orders.st = b.dataset.st; go("orders"); });
    main.querySelectorAll("tr[data-i]").forEach(tr => tr.onclick = () => orderModal(orders.list[+tr.dataset.i]));
  }
  function modal(html) { const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div>${html}</div>`; m.onclick = e => { if (e.target === m || e.target.dataset.close !== undefined) m.remove(); }; document.body.appendChild(m); return m; }
  function orderModal(o) {
    const items = (o.items || []).map(it => `<tr><td>${esc(it.pid)}</td><td>${esc(it.store)}</td><td>${["Value", "Standard", "Premium"][it.tier] || it.tier}</td><td>${it.qty}</td><td>${gh(it.unit)}</td><td>${gh(it.unit * it.qty)}</td></tr>`).join("");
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
    const t = r.totals, margin = t.sales ? Math.round(t.profit / t.sales * 1000) / 10 : 0;
    const seg = (v, c, l) => t.sales > 0 && v > 0 ? `<div title="${l}: ${gh(v)}" style="width:${Math.max(.5, v / t.sales * 100)}%;background:${c}"></div>` : "";
    const maxD = Math.max(1, ...r.days.map(d => d.sales));
    const pt = (v, cls = "") => `<td class="${cls}" style="text-align:right">${gh(v)}</td>`;
    main.innerHTML = `<div class="card"><h2>Money</h2>
      <div class="bar">${[["today", "Today"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["month", "This month"], ["last", "Last month"], ["all", "All time"], ["custom", "Custom"]].map(([k, l]) => `<button class="btn ${k === P ? "g" : "o"} s" data-p="${k}">${l}</button>`).join("")}
      ${P === "custom" ? `<input type="date" id="mf" value="${esc(money.from || "")}" style="width:auto"> to <input type="date" id="mt" value="${esc(money.to || "")}" style="width:auto"><button class="btn g s" id="mgo">Show</button>` : ""}</div>
      <p class="muted">Delivered orders only, ${esc(new Date(r.from).toLocaleDateString("en-GB"))} to ${esc(new Date(r.to).toLocaleDateString("en-GB"))}. Cancelled orders are left out.${r.open.count ? ` Not counted yet: ${r.open.count} open order${r.open.count > 1 ? "s" : ""} worth ${gh(r.open.value)}${r.open.unpaid ? ` (${r.open.unpaid} not paid yet)` : ""}.` : ""}</p></div>
      <div class="grid">
        <div class="stat"><b>${gh(t.sales)}</b><span>Customers paid (${t.orders} order${t.orders === 1 ? "" : "s"})</span></div>
        <div class="stat"><b>${gh(t.stores)}</b><span>Goes to stores (groceries)</span></div>
        <div class="stat"><b>${gh(t.riders + t.tips)}</b><span>Rider pay${t.tips ? ` (incl. ${gh(t.tips)} tips)` : ""}</span></div>
        <div class="stat"><b>${gh(t.fees)}</b><span>Payment fees (${esc(r.cfg.card_pct)}% on MoMo/card)</span></div>
        <div class="stat"><b>${gh(t.refunds)}</b><span>Refunds for items left out</span></div>
        <div class="stat live" style="${t.profit < 0 ? "background:#fde0dc" : ""}"><b style="color:${t.profit < 0 ? "#a3200f" : "#0b6b3a"}">${gh(t.profit)}</b><span>FullPot profit · ${margin}% of sales${t.orders ? ` · ${gh(t.profit / t.orders)} per order` : ""}</span></div></div>
      <div class="card"><h2>Where each cedi goes</h2>
        <div style="display:flex;height:28px;border-radius:8px;overflow:hidden;background:#eee">${seg(t.stores, "#0f4d33", "Stores")}${seg(t.riders + t.tips, "#ffc52e", "Riders")}${seg(t.fees, "#7a6f66", "Fees")}${seg(t.refunds, "#e5a29a", "Refunds")}${seg(Math.max(0, t.profit), "#e5341d", "FullPot profit")}</div>
        <p class="muted" style="margin-top:8px"><span style="color:#0f4d33">■</span> Stores ${t.sales ? Math.round(t.stores / t.sales * 100) : 0}% &nbsp; <span style="color:#d4a017">■</span> Riders ${t.sales ? Math.round((t.riders + t.tips) / t.sales * 100) : 0}% &nbsp; <span style="color:#7a6f66">■</span> Fees ${t.sales ? Math.round(t.fees / t.sales * 100) : 0}% &nbsp; <span style="color:#e5a29a">■</span> Refunds ${t.sales ? Math.round(t.refunds / t.sales * 100) : 0}% &nbsp; <span style="color:#e5341d">■</span> FullPot ${margin}%</p>
        <p class="muted">Delivery and service fees collected from customers: ${gh(t.delivery)}.</p></div>
      ${r.days.length > 1 ? `<div class="card"><h2>By day</h2><div class="chart">${r.days.map(d => `<div style="height:${d.sales / maxD * 100}%;position:relative;background:#F6D3CB" title="${d.d}: ${d.orders} orders, sales ${gh(d.sales)}, profit ${gh(d.profit)}"><i style="position:absolute;left:0;right:0;bottom:0;height:${Math.max(0, d.profit) / Math.max(d.sales, 1) * 100}%;background:#e5341d;border-radius:4px"></i><span>${d.d.slice(8)}</span></div>`).join("")}</div><p class="muted" style="margin-top:26px">Full bar = sales, red part = FullPot profit.</p></div>` : ""}
      <div class="two"><div class="card"><h2>Stores</h2><table><tr><th>Store</th><th>Orders</th><th>Items</th><th style="text-align:right">Made</th></tr>
        ${r.stores.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${x.orders}</td><td>${x.items}</td>${pt(x.amount)}</tr>`).join("") || `<tr><td colspan=4 class="muted">No delivered orders in this period.</td></tr>`}
        ${r.stores.length ? `<tr><td colspan=3><b>Total to stores</b></td>${pt(t.stores, "b")}</tr>` : ""}</table><p class="muted">What FullPot owes each store for the groceries in delivered orders.</p></div>
      <div class="card"><h2>Riders</h2><table><tr><th>Rider</th><th>Trips</th><th style="text-align:right">Pay</th><th style="text-align:right">Tips</th><th style="text-align:right">Paid out (all time)</th></tr>
        ${r.riders.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${x.trips}</td>${pt(x.pay)}${pt(x.tips)}${pt(x.paidOut)}</tr>`).join("") || `<tr><td colspan=5 class="muted">No rider trips in this period.</td></tr>`}</table><p class="muted">Balances and payout requests are in the Riders tab.</p></div></div>
      <div class="card"><h2>Each order <button class="btn o s" id="csv" style="float:right">Download spreadsheet (CSV)</button></h2>
        <table><tr><th>Order</th><th>Delivered</th><th>Customer</th><th>Stores</th><th style="text-align:right">Paid</th><th style="text-align:right">Stores</th><th style="text-align:right">Rider</th><th style="text-align:right">Fees</th><th style="text-align:right">Refund</th><th style="text-align:right">Profit</th></tr>
        ${r.orders.slice(0, 300).map(o => `<tr><td><b>${esc(o.id)}</b></td><td>${when(o.at)}</td><td>${esc(o.customer)}</td><td>${esc(o.storeIds)}</td>${pt(o.total)}${pt(o.stores)}${pt(o.rider + o.tip)}${pt(o.fee)}${pt(o.refund)}<td style="text-align:right;font-weight:800;color:${o.profit < 0 ? "#a3200f" : "#0b6b3a"}">${gh(o.profit)}</td></tr>`).join("") || `<tr><td colspan=10 class="muted">No delivered orders in this period.</td></tr>`}</table>
        ${r.orders.length > 300 ? `<p class="muted">Showing the latest 300. The spreadsheet has all ${r.orders.length}.</p>` : ""}</div>
      <div class="card"><h2>Settings</h2><label>Payment fee on MoMo and card payments (%)</label><input id="fee" type="number" step="0.05" min="0" max="10" value="${esc(r.cfg.card_pct)}" style="max-width:140px">
        <p class="muted">Paystack's fee for Ghana mobile money is usually about 1.95%. Cash on delivery has no fee. Rider pay rates are set in the Riders tab.</p><div class="bar"><button class="btn g" id="fsv">Save</button></div></div>`;
    main.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { money.p = b.dataset.p; if (money.p === "custom" && !money.from) { money.from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10); money.to = new Date().toISOString().slice(0, 10); } go("money"); });
    const mg = main.querySelector("#mgo"); if (mg) mg.onclick = () => { money.from = main.querySelector("#mf").value; money.to = main.querySelector("#mt").value; if (!money.from || !money.to) return toast("Choose both dates"); go("money"); };
    main.querySelector("#fsv").onclick = async () => { try { await call("admin/finance-settings", { card_pct: Number(main.querySelector("#fee").value) }); toast("Saved"); go("money"); } catch (e) { toast(e.message); } };
    main.querySelector("#csv").onclick = () => {
      const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`, n = v => (Math.round(v * 100) / 100).toFixed(2);
      const lines = [["Order", "Delivered", "Customer", "Stores", "Payment", "Customer paid", "To stores", "Rider pay", "Tip", "Payment fee", "Refund", "FullPot profit"].map(q).join(",")]
        .concat(r.orders.map(o => [o.id, new Date(o.at).toLocaleString("en-GB"), o.customer, o.storeIds, o.pay, n(o.total), n(o.stores), n(o.rider), n(o.tip), n(o.fee), n(o.refund), n(o.profit)].map(q).join(",")));
      lines.push(["TOTAL", "", "", "", "", n(t.sales), n(t.stores), n(t.riders), n(t.tips), n(t.fees), n(t.refunds), n(t.profit)].map(q).join(","));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" }));
      a.download = `fullpot-money-${new Date(r.from).toISOString().slice(0, 10)}-to-${new Date(r.to).toISOString().slice(0, 10)}.csv`; a.click();
    };
  }
  async function riders(main) {
    const r = await call("admin/riders"); riders.list = r.riders;
    const pend = r.payouts.filter(p => p.status === "requested"), apps = r.riders.filter(x => x.status === "pending").length;
    counts.riders = apps + pend.length; navBar(counts);
    const tag = x => x.status === "active" ? (x.online ? `<span class="tag paid">Online</span>` : `<span class="tag">Offline</span>`) : x.status === "pending" ? `<span class="tag pending">Applied</span>` : `<span class="tag cx">Suspended</span>`;
    main.innerHTML = `<div class="card"><h2>Riders</h2><p class="muted">Riders sign in at <a href="/fullpot/rider" target="_blank">zelvoo.app/fullpot/rider</a> with their phone number. New applications appear here as "Applied".</p>
      <div class="bar"><button class="btn g s" id="add">Add rider</button><button class="btn o s" id="cp">Copy rider app link</button></div>
      <table><tr><th>Rider</th><th>Status</th><th>Zone</th><th>Bike</th><th>Trips</th><th>Rating</th><th>Earned</th><th>Balance</th><th>Last seen</th></tr>
      ${r.riders.map((x, i) => `<tr class="click" data-i="${i}"><td><b>${esc(x.name)}</b><br><span class="muted">0${esc(x.phone)}</span></td><td>${tag(x)}${x.active ? ` <span class="tag">On a trip</span>` : ""}</td><td>${esc(x.zone)}</td><td>${esc(x.bike)}<br><span class="muted">${esc(x.plate)}</span></td><td>${x.trips}</td><td>${x.rating || "-"}</td><td>${gh(x.earned)}</td><td>${gh(x.balance)}</td><td>${x.last_seen ? when(x.last_seen) : "-"}</td></tr>`).join("") || `<tr><td colspan=9 class="muted">No riders yet. Add one, or share the rider app link so riders can apply.</td></tr>`}</table></div>
      <div class="two"><div class="card"><h2>Payout requests</h2><table><tr><th>Rider</th><th>Amount</th><th>MoMo</th><th>Status</th><th></th></tr>
      ${r.payouts.slice(0, 40).map(p => `<tr><td>${esc(p.riders?.name)}</td><td>${gh(p.amount)}</td><td>${esc(p.momo)}</td><td>${esc(p.status)}<br><span class="muted">${when(p.created_at)}</span></td><td>${p.status === "requested" ? `<button class="btn g s" data-pay="${p.id}">Mark paid</button> <button class="btn o s" data-rej="${p.id}">Reject</button>` : ""}</td></tr>`).join("") || `<tr><td colspan=5 class="muted">No payout requests yet.</td></tr>`}</table>
      <p class="muted">Send the money by MoMo first, then tap Mark paid.</p></div>
      <div class="card"><h2>Rider pay</h2><p class="muted">Used for new trips. A trip already accepted keeps its pay.</p>
      ${[["base", "Per trip (GH₵)"], ["km", "Per km (GH₵)"], ["stop", "Each extra store (GH₵)"], ["cold", "Cold box items (GH₵)"]].map(([k, l]) => `<label>${l}</label><input id="rp_${k}" type="number" step="0.5" min="0" value="${esc(r.rates[k])}">`).join("")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="rps">Save pay rates</button></div></div></div>`;
    main.querySelector("#add").onclick = () => riderModal({ status: "active" });
    main.querySelector("#cp").onclick = () => { navigator.clipboard.writeText(location.origin + "/fullpot/rider").then(() => toast("Link copied")); };
    main.querySelectorAll("tr[data-i]").forEach(tr => tr.onclick = () => riderModal(riders.list[+tr.dataset.i]));
    const po = async (id, status) => { try { await call("admin/payout", { id, status }); toast("Saved"); go("riders"); } catch (e) { toast(e.message); } };
    main.querySelectorAll("[data-pay]").forEach(b => b.onclick = () => confirm("Did you send this payout by MoMo?") && po(+b.dataset.pay, "paid"));
    main.querySelectorAll("[data-rej]").forEach(b => b.onclick = () => confirm("Reject this payout? The amount goes back to the rider's balance.") && po(+b.dataset.rej, "rejected"));
    main.querySelector("#rps").onclick = async () => { const v = {}; ["base", "km", "stop", "cold"].forEach(k => v[k] = Number(main.querySelector("#rp_" + k).value)); try { await call("admin/rider-pay", v); toast("Pay rates saved"); } catch (e) { toast(e.message); } };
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
      $("#ct").innerHTML = `<tr><th>Name</th><th>Phone</th><th>Orders</th><th>Paid</th><th>Joined</th><th>Last seen</th><th></th></tr>` + L.map(c => `<tr class="click" data-id="${c.id}"><td><b>${esc(c.name)}</b>${c.email ? `<br><span class="muted">${esc(c.email)}</span>` : ""}</td><td>0${esc(c.phone)}</td><td>${c.orders}</td><td>${gh(c.spent)}</td><td>${when(c.created_at)}</td><td>${when(c.last_seen)}</td><td>${c.blocked ? `<span class="tag cx">On hold</span>` : ""}</td></tr>`).join("");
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
      <div class="bar" style="margin-top:12px"><button class="btn g" id="msg">Send a notification</button><button class="btn o" id="bl">${c.blocked ? "Remove hold" : "Put account on hold"}</button><button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#msg").onclick = () => { notify.to = { id: c.id, name: c.name, phone: c.phone }; m.remove(); go("notify"); };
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
      <table><tr><th>Product</th><th>Unit</th><th>Category</th><th>Value</th><th>Standard</th><th>Premium</th><th>Status</th></tr>${r.products.map((p, i) => `<tr class="click" data-p="${i}"><td><b>${esc(p.name)}</b><br><span class="muted">${esc(p.id)}</span></td><td>${esc(p.unit)}</td><td>${esc(p.cat)}</td>${p.prices.map(x => `<td>${gh(x)}</td>`).join("")}<td>${p.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
      <div class="card"><h2>Stores <button class="btn s" id="ns">+ Add store</button></h2><table><tr><th>Store</th><th>Area</th><th>Multipliers (dry / fresh / meat)</th><th>Fee</th><th>Doesn't stock</th><th>Status</th></tr>${r.stores.map((s, i) => `<tr class="click" data-s="${i}"><td><b>${esc(s.name)}</b><br><span class="muted">${esc(s.id)}</span></td><td>${esc(s.area)}</td><td>${s.mult.dry} / ${s.mult.fresh} / ${s.mult.meat}</td><td>${gh(s.fee)}</td><td>${esc((s.missing || []).join(", "))}</td><td>${s.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
      <div class="card"><h2>Meals <button class="btn s" id="nm">+ Add meal</button></h2><table><tr><th>Meal</th><th>Ingredients (for 4 people)</th><th>Cook time</th><th>Status</th></tr>${r.meals.map((m, i) => `<tr class="click" data-m="${i}"><td><b>${esc(m.name)}</b><br><span class="muted">${esc(m.info)}</span></td><td>${esc(Object.entries(m.ingredients).map(([k, v]) => k + " ×" + v).join(", "))}</td><td>${m.from_price} min</td><td>${m.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
      <div class="card"><h2>Exact store prices</h2><p class="muted">Set a store's real shelf price for one product and level. Leave blank to use the formula.</p>
      <div class="row"><div><label>Store</label><select id="xs">${r.stores.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select></div><div><label>Product</label><select id="xp">${r.products.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></div><div><label>Level</label><select id="xt"><option value="0">Value</option><option value="1">Standard</option><option value="2">Premium</option></select></div></div>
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
  const chk = (id, v, t) => `<label style="display:flex;gap:8px;align-items:center;color:var(--ink);font-size:14px"><input type="checkbox" id="${id}" style="width:auto"${v ? " checked" : ""}>${t}</label>`;
  function productModal(p) {
    const n = !p; p = p || { id: "", name: "", unit: "", cat: "dry", prices: [0, 0, 0], tiers: ["Value", "Standard", "Premium"], active: true, staple: false, pantry: false, sort: 100 };
    const m = modal(`<h3>${n ? "Add product" : "Edit " + esc(p.name)}</h3>
      <div class="row2"><div><label>Id (short, lowercase)</label><input id="f_id" value="${esc(p.id)}"${n ? "" : " disabled"}></div><div><label>Name</label><input id="f_n" value="${esc(p.name)}"></div></div>
      <div class="row2"><div><label>Unit</label><input id="f_u" value="${esc(p.unit)}" placeholder="1 kg"></div><div><label>Category</label><select id="f_c">${["dry", "fresh", "meat"].map(c => `<option${c === p.cat ? " selected" : ""}>${c}</option>`).join("")}</select></div></div>
      <div class="row">${[0, 1, 2].map(i => `<div><label>Level ${i + 1} name</label><input id="f_t${i}" value="${esc(p.tiers[i])}"><label>Price GH₵</label><input id="f_p${i}" type="number" step="0.5" min="0" value="${p.prices[i]}"></div>`).join("")}</div>
      ${chk("f_a", p.active, "Active (shown in the app)")}${chk("f_s", p.staple, "Household staple (used to top up baskets)")}${chk("f_h", p.pantry, "Customers can mark it as already at home")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button><button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#sv").onclick = async () => { const g = id => m.querySelector(id);
      try { await call("admin/product", { product: { id: g("#f_id").value.trim(), name: g("#f_n").value, unit: g("#f_u").value, cat: g("#f_c").value, prices: [0, 1, 2].map(i => +g("#f_p" + i).value), tiers: [0, 1, 2].map(i => g("#f_t" + i).value), active: g("#f_a").checked, staple: g("#f_s").checked, pantry: g("#f_h").checked, sort: p.sort } }); toast("Saved"); m.remove(); go("catalog"); } catch (e) { toast(e.message); } };
  }
  function storeModal(s) {
    const n = !s; s = s || { id: "", name: "", area: "", lat: 5.6, lng: -0.19, mult: { dry: 1, fresh: 1, meat: 1 }, fee: 20, missing: [], active: true, sort: 100 };
    const m = modal(`<h3>${n ? "Add store" : "Edit " + esc(s.name)}</h3>
      <div class="row2"><div><label>Id (short, lowercase)</label><input id="f_id" value="${esc(s.id)}"${n ? "" : " disabled"}></div><div><label>Name</label><input id="f_n" value="${esc(s.name)}"></div></div>
      <div class="row"><div><label>Area</label><input id="f_a" value="${esc(s.area)}"></div><div><label>Latitude</label><input id="f_la" type="number" step="0.0001" value="${s.lat}"></div><div><label>Longitude</label><input id="f_lo" type="number" step="0.0001" value="${s.lng}"></div></div>
      <div class="row"><div><label>Dry goods ×</label><input id="f_md" type="number" step="0.01" value="${s.mult.dry}"></div><div><label>Fresh ×</label><input id="f_mf" type="number" step="0.01" value="${s.mult.fresh}"></div><div><label>Meat and fish ×</label><input id="f_mm" type="number" step="0.01" value="${s.mult.meat}"></div></div>
      <div class="row2"><div><label>Store fee GH₵</label><input id="f_fee" type="number" step="1" value="${s.fee}"></div><div><label>Doesn't stock (product ids, comma separated)</label><input id="f_ms" value="${esc((s.missing || []).join(", "))}"></div></div>
      ${chk("f_ac", s.active, "Active (customers can buy from this store)")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button><button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#sv").onclick = async () => { const g = id => m.querySelector(id).value;
      try { await call("admin/store", { store: { id: g("#f_id").trim(), name: g("#f_n"), area: g("#f_a"), lat: +g("#f_la"), lng: +g("#f_lo"), mult: { dry: +g("#f_md"), fresh: +g("#f_mf"), meat: +g("#f_mm") }, fee: +g("#f_fee"), missing: g("#f_ms").split(",").map(x => x.trim()).filter(Boolean), active: m.querySelector("#f_ac").checked, sort: s.sort } }); toast("Saved"); m.remove(); go("catalog"); } catch (e) { toast(e.message); } };
  }
  function mealModal(x) {
    const n = !x; x = x || { id: "", name: "", info: "", from_price: 0, colors: ["#e2541f", "#f6b819", "#8a3b12"], ingredients: {}, active: true, sort: 100 };
    const m = modal(`<h3>${n ? "Add meal" : "Edit " + esc(x.name)}</h3>
      <div class="row2"><div><label>Id (short, lowercase)</label><input id="f_id" value="${esc(x.id)}"${n ? "" : " disabled"}></div><div><label>Name</label><input id="f_n" value="${esc(x.name)}"></div></div>
      <label>Description</label><input id="f_i" value="${esc(x.info)}">
      <div class="row2"><div><label>Cooking time (minutes)</label><input id="f_fp" type="number" value="${x.from_price}"></div><div><label>Colours (3 hex, comma separated)</label><input id="f_c" value="${esc((x.colors || []).join(", "))}"></div></div>
      <label>Ingredients for 4 people: one per line as <code>product_id quantity</code></label><textarea id="f_g" rows="8">${esc(Object.entries(x.ingredients).map(([k, v]) => k + " " + v).join("\n"))}</textarea>
      <p class="muted">Product ids: ${esc(catalog.r.products.map(p => p.id).join(", "))}</p>
      ${chk("f_a", x.active, "Active (shown in the app)")}
      <div class="bar" style="margin-top:12px"><button class="btn g" id="sv">Save</button><button class="btn o" data-close>Close</button></div>`);
    m.querySelector("#sv").onclick = async () => { const g = id => m.querySelector(id).value;
      const ing = {}; const ids = new Set(catalog.r.products.map(p => p.id));
      for (const line of g("#f_g").split("\n")) { const [k, v] = line.trim().split(/\s+/); if (!k) continue; if (!ids.has(k)) return toast("Unknown product id: " + k); ing[k] = +v || 1; }
      try { await call("admin/meal", { meal: { id: g("#f_id").trim(), name: g("#f_n"), info: g("#f_i"), from_price: +g("#f_fp"), colors: g("#f_c").split(",").map(c => c.trim()), ingredients: ing, active: m.querySelector("#f_a").checked, sort: x.sort } }); toast("Saved"); m.remove(); go("catalog"); } catch (e) { toast(e.message); } };
  }

  async function support(main) {
    const r = await call("admin/support");
    main.innerHTML = `<div class="card"><h2>Support requests</h2><table><tr><th>When</th><th>Customer</th><th>Message</th><th>Status</th></tr>${r.support.map(s => `<tr><td>${when(s.created_at)}<br><span class="muted">#${s.id}</span></td><td>${esc(s.customers?.name)}<br><span class="muted">0${esc(s.customers?.phone)}</span></td><td>${esc(s.message)}</td><td><select data-id="${s.id}" style="width:auto">${["open", "replied", "closed"].map(x => `<option${x === s.status ? " selected" : ""}>${x}</option>`).join("")}</select></td></tr>`).join("") || `<tr><td colspan=4 class="muted">No requests yet.</td></tr>`}</table></div>`;
    main.querySelectorAll("select[data-id]").forEach(sel => sel.onchange = async () => { await call("admin/support", { id: +sel.dataset.id, status: sel.value }); toast("Saved"); });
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
