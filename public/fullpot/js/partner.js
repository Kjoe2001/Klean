/* FULLPOT Partner: store staff see orders for their store, what to pack, and when the rider will collect. Talks to /api/fullpot/partner/*. */
(function () {
  "use strict";
  const API = "/api/fullpot/";
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I = (n, c) => (window.FPI ? FPI.svg(n, c) : "");
  const S = { screen: "boot", phone: "", sent: false, busy: false, err: "", data: null, sound: localStorage.getItem("fpp_sound") !== "off", showOld: false, testCode: "" };
  let poll = null, ac = null, ring = null, titleT = null;

  async function call(path, body) {
    const r = await fetch(API + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" } : { credentials: "same-origin" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || "Something went wrong. Please try again."); e.status = r.status; throw e; }
    return j;
  }
  function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600); }
  const time = iso => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = iso => { const d = new Date(iso), t = new Date(); const y = new Date(t); y.setDate(t.getDate() - 1);
    return d.toDateString() === t.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); };

  /* ---------- sound: a two-tone chime that repeats until someone taps Got it ---------- */
  function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) { ac = null; } return ac; }
  function chime() {
    const a = audio(); if (!a || a.state !== "running") return false;
    [[880, 0], [1175, 0.18], [880, 0.5], [1175, 0.68]].forEach(([f, t]) => {
      const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.4, a.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.16);
      o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.2);
    });
    return true;
  }
  function startRing(n) {
    if (!ring) { if (S.sound) chime(); try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {} ring = setInterval(() => { if (S.sound) chime(); }, 4000); }
    if (!titleT) { let on = false; titleT = setInterval(() => { on = !on; document.title = on ? `(${n}) New FULLPOT order` : "FULLPOT Partner"; }, 1000); }
  }
  function stopRing() { clearInterval(ring); ring = null; clearInterval(titleT); titleT = null; document.title = "FULLPOT Partner"; }

  /* ---------- data ---------- */
  async function load(quiet) {
    try {
      const d = await call("partner/me");
      S.data = d; S.screen = "home";
      const unseen = d.orders.filter(o => !o.seen && !["cancelled", "picked"].includes(o.status));
      if (unseen.length) startRing(unseen.length); else stopRing();
      render();
    } catch (e) {
      if (e.status === 401) { stopPoll(); stopRing(); S.screen = "login"; render(); }
      else if (!quiet) { S.err = e.message; render(); }
    }
  }
  function startPoll() { stopPoll(); poll = setInterval(() => load(true), 10000); }
  function stopPoll() { clearInterval(poll); poll = null; }

  /* ---------- views ---------- */
  function login() {
    return `<div class="login"><div class="card">
      <img src="img/fp-logo.svg" alt="FULLPOT" style="filter:none">
      <h1>Partner store sign-in</h1>
      <p>See FULLPOT orders for your store, what to pack, and when the rider is coming to collect.</p>
      ${S.sent ? `<label for="cd">Enter the 6-digit code sent to 0${esc(S.phone)}</label>
        <input id="cd" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" value="${esc(S.testCode)}">
        <div class="err">${esc(S.err)}</div>
        <button class="btn" data-act="verify"${S.busy ? " disabled" : ""}>${S.busy ? "Checking…" : "Sign in"}</button>
        <button class="lnk" data-act="back">Use another number</button>`
      : `<label for="ph">Your phone number</label><div class="ph"><span>+233</span><input id="ph" inputmode="tel" autocomplete="tel" placeholder="24 555 0123" value="${esc(S.phone)}"></div>
        <div class="err">${esc(S.err)}</div>
        <button class="btn" data-act="send"${S.busy ? " disabled" : ""}>${S.busy ? "Sending…" : "Text me a code"}</button>
        <p style="font-size:13.5px">Your number must be added by FULLPOT first. Ask your FULLPOT contact if you can't sign in.</p>`}
    </div></div>`;
  }
  const ST = {
    waiting: ["p-wait", "Waiting for a rider", "", "A rider hasn't taken this trip yet. Start packing so it's ready."],
    on_way: ["p-way", "Rider on the way", "way", ""],
    other_store: ["p-way", "Rider at another store first", "way", ""],
    at_store: ["p-at", "Rider is at your store", "at", "Hand over the packed bags."],
    picked: ["p-done", "Collected", "done", ""],
    cancelled: ["p-x", "Cancelled", "", "Don't pack this order. Put items back on the shelf."],
  };
  function riderLine(o) {
    const s = ST[o.status] || ST.waiting;
    let t = s[3];
    if (o.rider) {
      const n = esc(o.rider.name);
      t = o.status === "at_store" ? `<b>${n}</b> is at your store now. Hand over the packed bags.`
        : o.status === "picked" ? `<b>${n}</b> collected it${o.picked_at ? " at " + time(o.picked_at) : ""}.`
        : o.status === "other_store" ? `<b>${n}</b> is collecting from another store first${o.eta ? `, about <b>${o.eta} min</b> away` : ""}.`
        : `<b>${n}</b> is coming to collect${o.eta ? `, about <b>${o.eta} min</b> away` : ""}.`;
    }
    if (!t) return "";
    const tel = o.rider && o.rider.phone && !["picked", "cancelled"].includes(o.status) ? `<a href="tel:+233${esc(o.rider.phone)}">${I("call", "")}Call</a>` : "";
    return `<div class="rider ${s[2]}"><i class="dot"></i><span>${t}</span>${tel}</div>`;
  }
  function card(o) {
    const s = ST[o.status] || ST.waiting, active = !["picked", "cancelled"].includes(o.status), n = o.items.reduce((a, i) => a + i.qty, 0);
    const pill = !o.seen && active ? `<span class="pill p-new">New</span>` : o.ready && active ? `<span class="pill p-ok">Packed</span>` : `<span class="pill ${s[0]}">${s[1]}</span>`;
    return `<div class="card${!o.seen && active ? " new" : ""}${active ? "" : " done"}">
      <div class="ch"><div><b>${esc(o.id)}</b><small>Placed ${day(o.at).toLowerCase()}, ${time(o.at)} · for ${esc(o.slot || "today")}</small></div>${pill}</div>
      ${riderLine(o)}
      <div class="items">${o.items.map(i => `<div class="it"><span><b>${esc(i.name)}</b>${i.cold ? `<span class="cold">Keep cold</span>` : ""}<small>${esc(i.unit)}${i.level ? " · " + esc(i.level) : ""}</small></span><span class="q">× ${i.qty}</span></div>`).join("")}</div>
      <small style="color:var(--mut);font-weight:600">${n} item${n === 1 ? "" : "s"}${o.stops > 1 ? ` · the rider visits ${o.stops} stores on this trip` : ""}</small>
      ${!active ? "" : !o.seen ? `<button class="btn" data-act="seen" data-id="${esc(o.id)}">Got it, we'll pack it</button>`
        : !o.ready ? `<button class="btn g" data-act="ready" data-id="${esc(o.id)}">Packed and ready for the rider</button>`
        : `<button class="lnk" data-act="unready" data-id="${esc(o.id)}">Not packed yet? Undo</button>`}
    </div>`;
  }
  function home() {
    const d = S.data, os = d.orders;
    const act = os.filter(o => !["picked", "cancelled"].includes(o.status)), old = os.filter(o => ["picked", "cancelled"].includes(o.status));
    const today = new Date().toDateString(), got = old.filter(o => o.status === "picked" && new Date(o.picked_at || o.at).toDateString() === today).length;
    const unseen = act.filter(o => !o.seen);
    const needSound = S.sound && (!ac || ac.state !== "running");
    return `<header class="top"><img src="img/fp-logo.svg" alt="FULLPOT"><div class="st"><b>${esc(d.store.name)}</b><small>${esc(d.partner.name)} · orders update every 10 seconds</small></div>
      <button class="tb${S.sound && !needSound ? " on" : ""}" data-act="sound">${S.sound ? (needSound ? "Tap to turn on sound" : "Sound on") : "Sound off"}</button>
      <button class="tb" data-act="logout">Log out</button></header>
    <main class="wrap">
      <div class="sum"><div><b>${unseen.length}</b><small>New orders</small></div><div><b>${act.length}</b><small>To pack or hand over</small></div><div><b>${got}</b><small>Collected today</small></div></div>
      <h2>Orders for your store</h2>
      ${act.length ? `<div class="grid">${act.map(card).join("")}</div>` : `<div class="empty"><b>No orders to pack right now</b>New orders appear here with a sound, and we also send you a text.</div>`}
      ${old.length ? `<h2>Collected and cancelled · last 7 days <button class="lnk" data-act="old" style="font-size:14px;margin-left:8px">${S.showOld ? "Hide" : "Show " + old.length}</button></h2>${S.showOld ? `<div class="grid">${old.map(card).join("")}</div>` : ""}` : ""}
      <p style="margin-top:26px;color:var(--mut);font-size:13.5px">Texts: ${d.partner.sms ? "on" : "off"} for this number. <button class="lnk" data-act="sms" style="font-size:13.5px">${d.partner.sms ? "Stop texts" : "Send me texts"}</button></p>
    </main>
    ${unseen.length ? `<div class="alert" role="alertdialog" aria-label="New order"><div class="card"><div class="big">${I("bag", "")}</div>
      <h3>New order ${esc(unseen[0].id)}</h3><p>${unseen[0].items.reduce((a, i) => a + i.qty, 0)} items to pack for delivery ${esc(unseen[0].slot || "today")}. A FULLPOT rider will come to collect it.</p>
      <button class="btn" data-act="seen" data-id="${esc(unseen[0].id)}">Got it, we'll pack it</button>${unseen.length > 1 ? `<small style="color:var(--mut)">${unseen.length - 1} more new order${unseen.length > 2 ? "s" : ""} waiting</small>` : ""}</div></div>` : ""}`;
  }
  function render() {
    const app = $("app");
    if (S.screen === "login") app.innerHTML = login();
    else if (S.screen === "home" && S.data) app.innerHTML = home();
    else app.innerHTML = `<div class="login"><p>Loading…</p></div>`;
    const f = $("ph") || $("cd"); if (f && document.activeElement !== f && S.screen === "login") f.focus();
  }

  /* ---------- actions ---------- */
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id;
    audio(); // any tap unlocks sound on phones and tablets
    try {
      if (a === "send") {
        S.phone = ($("ph").value || "").replace(/\D/g, "").replace(/^233/, "").replace(/^0/, "");
        S.busy = true; S.err = ""; render();
        const r = await call("partner/otp/send", { phone: S.phone });
        S.sent = true; S.testCode = r.test ? r.code : "";
      } else if (a === "verify") {
        S.busy = true; S.err = ""; const code = $("cd").value; render();
        await call("partner/otp/verify", { phone: S.phone, code });
        S.sent = false; S.busy = false; await load(); startPoll(); return;
      } else if (a === "back") { S.sent = false; S.err = ""; }
      else if (a === "seen") { await call("partner/seen", { id }); toast("Thanks. Pack it when you can."); await load(true); return; }
      else if (a === "ready") { await call("partner/ready", { id }); toast("Marked packed. The rider can see it."); await load(true); return; }
      else if (a === "unready") { await call("partner/ready", { id, ready: false }); await load(true); return; }
      else if (a === "sound") { S.sound = !S.sound || (ac && ac.state !== "running"); localStorage.setItem("fpp_sound", S.sound ? "on" : "off"); if (S.sound) chime(); }
      else if (a === "old") S.showOld = !S.showOld;
      else if (a === "sms") { await call("partner/sms", { sms: !S.data.partner.sms }); await load(true); return; }
      else if (a === "logout") { await call("partner/logout", {}); stopPoll(); stopRing(); S.data = null; S.screen = "login"; }
    } catch (err) { S.err = err.message; if (S.screen !== "login") toast(err.message); }
    S.busy = false; render();
  });
  document.addEventListener("keydown", e => { if (e.key !== "Enter") return; const b = document.querySelector('[data-act="send"],[data-act="verify"]'); if (b && S.screen === "login") b.click(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.screen === "home") load(true); });

  load().then(() => { if (S.screen === "home") startPoll(); });
})();
