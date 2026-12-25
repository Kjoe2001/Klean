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
    if (r.status === 401 && path !== "admin/login") { me = null; login(); throw new Error("signed out"); }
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

  function login() {
    clearInterval(timer);
    app.innerHTML = `<form class="login" id="lf"><img src="img/fp-logo.svg" alt="FullPot"><h1>Admin sign in</h1><p class="muted">See every order, customer and action on FullPot.</p>
      <label>Username</label><input id="u" autocomplete="username" required><label>Password</label><input id="p" type="password" autocomplete="current-password" required>
      <div class="err" id="le"></div><button class="btn" style="width:100%;margin-top:8px">Sign in</button></form>`;
    $("#lf").onsubmit = async e => {
      e.preventDefault();
      try { const r = await call("admin/login", { username: $("#u").value, password: $("#p").value }); me = r.admin; shell(); }
      catch (err) { $("#le").textContent = err.message; }
    };
  }
  function shell() {
    app.innerHTML = `<header><img src="img/fp-logo.svg" alt=""><div><b>FullPot Admin</b><br><small>Live platform activity</small></div><span class="sp"></span><small>${esc(me.name)}</small><button class="btn o s" id="lo">Sign out</button></header>
      <nav id="nav"></nav><main id="main"></main>`;
    $("#lo").onclick = async () => { await call("admin/logout", {}).catch(() => {}); me = null; login(); };
    go(tab);
  }
  function navBar(counts) {
    const T = [["overview", "Overview"], ["orders", "Orders"], ["customers", "Customers"], ["activity", "Activity"], ["catalog", "Catalogue"], ["support", "Support"], ["settings", "Settings"]];
    $("#nav").innerHTML = T.map(([k, t]) => `<button data-t="${k}"${tab === k ? " aria-current=page" : ""}>${t}${counts && counts[k] ? `<span class="n">${counts[k]}</span>` : ""}</button>`).join("");
    $("#nav").onclick = e => { const b = e.target.closest("button"); if (b) go(b.dataset.t); };
  }
  let counts = {};
  function go(t) {
    tab = t; clearInterval(timer); navBar(counts);
    const main = $("#main"); main.innerHTML = `<p class="muted">Loading…</p>`;
    const V = { overview, orders, customers, activity, catalog, support, settings }[t];
    const run = () => V(main).catch(e => { if (e.message !== "signed out") main.innerHTML = `<p class="err">${esc(e.message)}</p>`; });
    run();
    if (["overview", "activity", "orders"].includes(t)) timer = setInterval(() => { if (!document.querySelector(".modal")) run(); }, 10000);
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
      ${r.orders.map((o, i) => `<tr class="click" data-i="${i}"><td><b>${esc(o.id)}</b>${o.admin_note ? ` <span class="tag failed" title="${esc(o.admin_note)}">check</span>` : ""}</td><td>${esc(o.customers?.name)}<br><span class="muted">0${esc(o.customers?.phone)}</span></td><td>${gh(o.total)}</td><td>${esc(o.pay_method)}<br>${payTag(o)}</td><td>${stageTag(o)}</td><td>${esc(o.slot)}</td><td>${when(o.created_at)}</td></tr>`).join("") || `<tr><td colspan=7 class="muted">No orders here yet.</td></tr>`}</table></div>`;
    main.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { orders.st = b.dataset.st; go("orders"); });
    main.querySelectorAll("tr[data-i]").forEach(tr => tr.onclick = () => orderModal(orders.list[+tr.dataset.i]));
  }
  function modal(html) { const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div>${html}</div>`; m.onclick = e => { if (e.target === m || e.target.dataset.close !== undefined) m.remove(); }; document.body.appendChild(m); return m; }
  function orderModal(o) {
    const items = (o.items || []).map(it => `<tr><td>${esc(it.pid)}</td><td>${esc(it.store)}</td><td>${["Value", "Standard", "Premium"][it.tier] || it.tier}</td><td>${it.qty}</td><td>${gh(it.unit)}</td><td>${gh(it.unit * it.qty)}</td></tr>`).join("");
    const m = modal(`<h3>Order ${esc(o.id)} ${stageTag(o)} ${payTag(o)}</h3>
      <p><b>${esc(o.customers?.name)}</b> · 0${esc(o.customers?.phone)}<br>${esc(o.address)}${o.landmark ? " · " + esc(o.landmark) : ""}<br>Slot: ${esc(o.slot)} · Stores: ${esc((o.stores || []).join(", "))}<br>Meals: ${esc(o.meals)}<br>Payment: ${esc(o.pay_method)}${o.pay_ref ? " · ref <code>" + esc(o.pay_ref) + "</code>" : ""}${o.pay_message ? " · " + esc(o.pay_message) : ""}</p>
      ${o.admin_note ? `<p class="no">${esc(o.admin_note)}</p>` : ""}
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
      <div class="bar" style="margin-top:12px"><button class="btn o" id="bl">${c.blocked ? "Remove hold" : "Put account on hold"}</button><button class="btn o" data-close>Close</button></div>`);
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

  async function catalog(main) {
    const r = await call("admin/catalog"); catalog.r = r;
    const over = {}; (r.prices || []).forEach(p => { over[p.store_id + ":" + p.product_id + ":" + p.tier] = p.price; });
    main.innerHTML = `<div class="card"><h2>Products <button class="btn s" id="np">+ Add product</button></h2><p class="muted">Base prices per brand level. Each store's price is the base × the store's category multiplier, unless you set an exact store price.</p>
      <table><tr><th>Product</th><th>Unit</th><th>Category</th><th>Value</th><th>Standard</th><th>Premium</th><th>Status</th></tr>${r.products.map((p, i) => `<tr class="click" data-p="${i}"><td><b>${esc(p.name)}</b><br><span class="muted">${esc(p.id)}</span></td><td>${esc(p.unit)}</td><td>${esc(p.cat)}</td>${p.prices.map(x => `<td>${gh(x)}</td>`).join("")}<td>${p.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
      <div class="card"><h2>Stores <button class="btn s" id="ns">+ Add store</button></h2><table><tr><th>Store</th><th>Area</th><th>Multipliers (dry / fresh / meat)</th><th>Fee</th><th>Doesn't stock</th><th>Status</th></tr>${r.stores.map((s, i) => `<tr class="click" data-s="${i}"><td><b>${esc(s.name)}</b><br><span class="muted">${esc(s.id)}</span></td><td>${esc(s.area)}</td><td>${s.mult.dry} / ${s.mult.fresh} / ${s.mult.meat}</td><td>${gh(s.fee)}</td><td>${esc((s.missing || []).join(", "))}</td><td>${s.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
      <div class="card"><h2>Meals <button class="btn s" id="nm">+ Add meal</button></h2><table><tr><th>Meal</th><th>Ingredients (for 4 people)</th><th>From</th><th>Status</th></tr>${r.meals.map((m, i) => `<tr class="click" data-m="${i}"><td><b>${esc(m.name)}</b><br><span class="muted">${esc(m.info)}</span></td><td>${esc(Object.entries(m.ingredients).map(([k, v]) => k + " ×" + v).join(", "))}</td><td>${gh(m.from_price)}</td><td>${m.active ? "Active" : `<span class="tag cx">Hidden</span>`}</td></tr>`).join("")}</table></div>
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
      <div class="row2"><div><label>"From" price per person GH₵</label><input id="f_fp" type="number" value="${x.from_price}"></div><div><label>Colours (3 hex, comma separated)</label><input id="f_c" value="${esc((x.colors || []).join(", "))}"></div></div>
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
    const h = await call("health");
    const row = (ok, t, how) => `<tr><td>${t}</td><td class="${ok ? "ok" : "no"}">${ok ? "Connected" : "Not connected"}</td><td class="muted">${ok ? "" : how}</td></tr>`;
    main.innerHTML = `<div class="card"><h2>Connections</h2><table>
      ${row(h.db, "Database", "Server key missing")}
      ${row(h.sms, "SMS sign-in codes (Arkesel)", "Add ARKESEL_API_KEY in Vercel. Until then, codes show on screen (test mode).")}
      <tr><td>Payments (Paystack)</td><td class="${h.payments ? "ok" : "no"}">${h.payments ? "Connected · " + h.payments_mode + " mode" : "Not connected"}</td><td class="muted">${h.payments ? (h.payments_mode === "test" ? "Test keys: no real money moves. Switch to your live secret key after Paystack approves your business." : "") : "Add FullPot's own Paystack secret key (FULLPOT_PAYSTACK_SECRET_KEY in Vercel). Until then, MoMo and card orders are saved as 'awaiting setup'."}</td></tr>
      ${row(h.ai, "AI assistant (Claude)", "Add ANTHROPIC_API_KEY in Vercel.")}</table>
      <p class="muted">Paystack webhook URL: <code>https://www.zelvoo.app/api/fullpot/paystack/webhook</code></p></div>
      <div class="card"><h2>Change your password</h2><div class="row2"><div><label>Current password</label><input id="op" type="password"></div><div><label>New password (8+ characters)</label><input id="np2" type="password"></div></div><button class="btn g" id="cp" style="margin-top:12px">Change password</button></div>`;
    $("#cp").onclick = async () => { try { await call("admin/password", { old: $("#op").value, new: $("#np2").value }); toast("Password changed"); $("#op").value = $("#np2").value = ""; } catch (e) { toast(e.message); } };
  }

  call("admin/me").then(r => { me = r.admin; shell(); }).catch(() => { if (!me) login(); });
})();
