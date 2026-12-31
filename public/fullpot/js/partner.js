/* FULLPOT Partner: store staff see orders for their store, what to pack, and when the rider will collect. Talks to /api/fullpot/partner/*.
   Two views: Picture view (default, for people who don't read: photos, big buttons, voice in their language) and Words view (the full text list). */
(function () {
  "use strict";
  const API = "/api/fullpot/";
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I = (n, c) => (window.FPI ? FPI.svg(n, c) : "");
  const LS = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const LSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const S = { screen: "boot", phone: "", sent: false, busy: false, err: "", data: null, sound: LS("fpp_sound") !== "off", showOld: false, testCode: "",
    lang: LS("fpp_lang") || "tw", shop: "all", ask: null, menu: false, voice: null, view: "orders", pr: null, prShop: "", pphoto: "", prBusy: false };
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
  const cedi = n => "GH₵ " + Number(n || 0).toFixed(2);
  const easy = () => !S.data || S.data.partner.easy !== false;
  // Two layouts, always one tap away: pictures with words, or the plain list.
  const switcher = () => `<div class="vsw" role="group" aria-label="Layout"><button data-act="pictures" aria-pressed="${easy()}">${I("bag", "")}<span>Pictures + words</span></button><button data-act="words" aria-pressed="${!easy()}"><b>≡</b><span>List</span></button></div>`;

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
  function startRing(n, first) {
    if (!ring) {
      if (S.sound) chime(); try { navigator.vibrate && navigator.vibrate([400, 150, 400, 150, 400]); } catch (e) {}
      if (easy() && S.sound) setTimeout(() => say("new_order"), 1300);
      ring = setInterval(() => { if (S.sound) chime(); try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {} }, 4000);
    }
    if (!titleT) { let on = false; titleT = setInterval(() => { on = !on; document.title = on ? `(${n}) New FULLPOT order` : "FULLPOT Partner"; }, 1000); }
  }
  function stopRing() { clearInterval(ring); ring = null; clearInterval(titleT); titleT = null; document.title = "FULLPOT Partner"; }

  /* ---------- voice guide: clips recorded by FULLPOT in each language; English speech if a clip isn't recorded yet ---------- */
  const V = { lang: null, phrases: {}, have: {}, langs: { tw: "Twi", ga: "Ga", ee: "Ewe", ha: "Hausa", en: "English" }, el: null };
  async function loadVoice() {
    if (V.lang === S.lang) return;
    try { const r = await call("voice/list?lang=" + encodeURIComponent(S.lang)); V.lang = r.lang; V.have = r.have || {}; V.langs = r.langs || V.langs; r.phrases.forEach(p => V.phrases[p.key] = p.text); } catch (e) {}
  }
  function say(key) {
    stopVoice(); S.voice = key; paintVoice();
    const done = () => { if (S.voice === key) { S.voice = null; paintVoice(); } };
    if (V.have[key]) {
      const a = V.el = new Audio(`${API}voice/clip?lang=${encodeURIComponent(V.lang)}&key=${encodeURIComponent(key)}&v=${V.have[key]}`);
      a.onended = a.onerror = done; a.play().catch(done); return;
    }
    const t = V.phrases[key];
    if (t && window.speechSynthesis) { const u = new SpeechSynthesisUtterance(t); u.lang = "en-GB"; u.rate = 0.92; u.onend = u.onerror = done; speechSynthesis.speak(u); }
    else done();
  }
  function stopVoice() { try { if (V.el) { V.el.pause(); V.el = null; } window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }
  function paintVoice() { document.querySelectorAll("[data-say]").forEach(b => b.classList.toggle("talk", b.dataset.say === S.voice)); }
  const spk = (key, cls) => `<button class="spk${cls ? " " + cls : ""}${S.voice === key ? " talk" : ""}" data-say="${key}" aria-label="Listen">${SPK}</button>`;
  const CHK = `<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const XX = `<svg class="xx" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`;
  const IC = n => n === "done" ? CHK : n === "close" ? XX : I(n, "");
  const SPK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

  /* ---------- packing ticks, kept on this phone ---------- */
  const tickKey = (o, pid) => `fpp_t:${o.id}:${o.store ? o.store.id : ""}:${pid}`;
  const ticked = (o, pid) => LS(tickKey(o, pid)) === "1";

  /* ---------- data ---------- */
  async function load(quiet) {
    try {
      const d = await call("partner/me");
      S.data = d; S.screen = "home";
      if (d.partner.lang) S.lang = d.partner.lang;
      LSet("fpp_lang", S.lang);
      if (easy()) await loadVoice();
      const unseen = d.orders.filter(o => !o.seen && !["cancelled", "picked"].includes(o.status));
      if (unseen.length) startRing(unseen.length); else stopRing();
      render();
    } catch (e) {
      if (e.status === 401) { stopPoll(); stopRing(); S.screen = "login"; await loadVoice(); render(); }
      else if (!quiet) { S.err = e.message; render(); }
    }
  }
  function startPoll() { stopPoll(); poll = setInterval(() => load(true), 10000); }
  function stopPoll() { clearInterval(poll); poll = null; }
  const shopOrders = () => S.data.orders.filter(o => S.shop === "all" || (o.store && o.store.id === S.shop));

  /* ---------- sign-in ---------- */
  function login() {
    return `<div class="login"><div class="card">
      <div class="lrow"><img src="img/fp-logo.svg" alt="FULLPOT" style="filter:none">${spk("welcome", "lg")}</div>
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

  /* ---------- Picture view ---------- */
  function stateOf(o) {
    if (o.status === "cancelled") return { c: "x", ic: "close", t: "Cancelled", v: "cancelled", w: "Don't pack this order. Put the things back on the shelf." };
    if (o.status === "picked") return { c: "done", ic: "done", t: "Collected", v: "collected", w: "The rider collected the bags. Well done." };
    if (!o.seen) return { c: "new", ic: "alerts", t: "New order", v: "new_order", w: "A customer wants these things from your shop. Tap OK to start." };
    if (o.status === "at_store") return { c: "here", ic: "delivery", t: "Rider is here", v: "rider_here", w: "Give the packed bags to the rider." };
    if (o.ready) return { c: "ready", ic: "done", t: "Bags ready", v: o.rider ? "rider_coming" : "ready_done", w: o.rider ? "The rider is coming to collect the bags." : "We're finding a rider to collect the bags." };
    return { c: "pack", ic: "bag", t: "Pack the bag", v: "pack", w: "Put each thing in the bag and tap the green tick. Tap the red cross if it's finished." };
  }
  function eItem(o, i, active) {
    const m = (o.missing || {})[i.pid], out = !!m, tk = !out && ticked(o, i.pid);
    return `<div class="ei${out ? " out" : tk ? " tk" : ""}">
      <div class="pic"><img src="img/p-${encodeURIComponent(i.pid)}.webp" alt="" loading="lazy"><span class="qty">${i.kg ? i.qty + "kg" : i.qty}</span>${out ? `<span class="xmark">${IC("close")}</span>` : tk ? `<span class="okmark">${IC("done")}</span>` : ""}</div>
      <b class="nm">${esc(i.name)}</b><small class="nu">${i.kg ? `Weigh ${i.qty} kg` : `${i.qty} × ${esc(i.unit)}`}${i.level ? " · " + esc(i.level) : ""}</small>${i.kg ? `<span class="cold weigh">Protein · weigh it</span>` : ""}${i.cold ? `<span class="cold">Keep cold</span>` : ""}${out ? `<small class="nfin">Finished</small>` : ""}
      ${!active ? "" : out ? (m.choice === "refund" ? "" : `<button class="eb undo" data-act="instock" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}" data-pid="${esc(i.pid)}" aria-label="I have it after all">↺ <small>I have it</small></button>`)
        : `<div class="ebs"><button class="eb yes${tk ? " on" : ""}" data-act="tick" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}" data-pid="${esc(i.pid)}" aria-label="Packed ${esc(i.name)}">${IC("done")}<small>In bag</small></button><button class="eb no" data-act="askout" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}" data-pid="${esc(i.pid)}" aria-label="${esc(i.name)} is finished">${IC("close")}<small>Finished</small></button></div>`}
    </div>`;
  }
  function eCard(o) {
    const st = stateOf(o), active = !["picked", "cancelled"].includes(o.status);
    const live = o.items.filter(i => !(o.missing || {})[i.pid]), nt = live.filter(i => ticked(o, i.pid)).length;
    const rider = o.rider && active ? `<div class="erid">${I("delivery", "")}<span><b>${esc(o.rider.name)}</b>${o.status === "at_store" ? "" : o.eta ? ` · ${o.eta} min` : ""}</span>${o.rider.phone ? `<a class="rcall" href="tel:+233${esc(o.rider.phone)}" aria-label="Call the rider">${I("call", "")}</a>` : ""}</div>` : "";
    return `<article class="ec ${st.c}">
      <header class="eh">${IC(st.ic)}<span>${st.t}</span>${spk(st.v)}</header>
      <p class="ew">${st.w}</p>
      ${S.data.partner.helper ? `<div class="eshop">${I("store", "")}${esc(o.store.name)}</div>` : ""}
      ${active ? `<div class="emoney">${I("momo", "")}<span><small>You get on Mobile Money</small><b>${cedi(o.pay)}</b></span>${spk("money")}</div>` : ""}
      ${rider}
      ${o.status === "cancelled" ? `<div class="ecx">${IC("close")}</div>` : `<div class="eitems">${o.items.map(i => eItem(o, i, active && o.seen && !o.ready)).join("")}</div>`}
      ${active && o.seen && !o.ready && live.length ? `<div class="eprog">${live.map(i => `<i class="${ticked(o, i.pid) ? "on" : ""}"></i>`).join("")}<span>${nt} / ${live.length}</span>${spk("tick")}</div>` : ""}
      ${!active ? "" : !o.seen ? `<button class="big g" data-act="seen" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}">${IC("done")}OK</button>`
        : !o.ready ? `<button class="big${live.length && nt === live.length ? " g pulse" : ""}" data-act="ready" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}">${I("bag", "")}Bags are ready</button>`
        : `<div class="edone">${IC("done")}<button class="lnk" data-act="unready" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}">↺ Not ready yet</button></div>`}
      <small class="eid">${esc(o.id)} · ${day(o.at)} ${time(o.at)}</small>
    </article>`;
  }
  function eHome() {
    const d = S.data, os = shopOrders();
    const act = os.filter(o => !["picked", "cancelled"].includes(o.status)), old = os.filter(o => ["picked", "cancelled"].includes(o.status));
    const unseen = act.filter(o => !o.seen), today = new Date().toDateString();
    const todayPay = os.filter(o => o.status === "picked" && new Date(o.picked_at || o.at).toDateString() === today).reduce((a, o) => a + (o.pay || 0), 0);
    const needSound = S.sound && (!ac || ac.state !== "running");
    const k = d.contact || {}, wa = k.whatsapp ? String(k.whatsapp).replace(/\D/g, "").replace(/^0/, "233") : "";
    return `<header class="top etop"><img src="img/fp-logo.svg" alt="FULLPOT"><div class="st"><b>${esc(d.partner.helper ? d.partner.name : d.store.name)}</b></div>
      ${needSound ? `<button class="tb on" data-act="sound">${SPK}</button>` : ""}
      <button class="tb lang" data-act="menu" aria-label="Language and settings">${esc(V.langs[S.lang] || "Twi")} ▾</button></header>
    <div class="subbar">${switcher()}<button class="prb" data-act="prices">GH₵ <span>My prices</span></button></div>
    <main class="wrap ewrap">
      ${d.partner.helper ? `<nav class="shops"><button data-shop="all" aria-pressed="${S.shop === "all"}">All shops</button>${d.stores.map(s => { const n = d.orders.filter(o => o.store.id === s.id && !o.seen && !["picked", "cancelled"].includes(o.status)).length; return `<button data-shop="${esc(s.id)}" aria-pressed="${S.shop === s.id}">${esc(s.name)}${n ? `<i>${n}</i>` : ""}</button>`; }).join("")}</nav>` : ""}
      <div class="etoday">${I("momo", "")}<span><small>Money today, collected orders</small><b>${cedi(todayPay)}</b></span>${spk("money")}</div>
      ${act.length ? `<div class="egrid">${act.map(eCard).join("")}</div>`
        : `<div class="eempty">${I("bag", "")}<b>No orders now</b><small>When an order comes, this phone rings. Keep this page open.</small>${spk("no_orders", "lg")}</div>`}
      ${old.length ? `<button class="oldt" data-act="old">${IC("done")} ${old.length} ${S.showOld ? "▴" : "▾"}</button>${S.showOld ? `<div class="egrid">${old.map(eCard).join("")}</div>` : ""}` : ""}
      ${k.phone || wa ? `<section class="ehelp">${spk("help", "lg")}${k.phone ? `<a class="big" href="tel:${esc(k.phone)}">${I("call", "")}FULLPOT</a>` : ""}${wa ? `<a class="big g" href="https://wa.me/${wa}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 2a8 8 0 1 1-4.1 14.9l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 0 1 12 4zm-3.2 4c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4.9 2.9.8 3.4.7.6 0 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4l-.5-.3-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3v-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5z"/></svg>WhatsApp</a>` : ""}</section>` : ""}
    </main>
    ${unseen.length ? eAlert(unseen[0], unseen.length) : ""}${S.ask ? eAsk() : ""}${S.menu ? eMenu() : ""}`;
  }
  function eAlert(o, n) {
    return `<div class="alert ealert" role="alertdialog" aria-label="New order"><div class="card">
      <div class="big0">${I("bag", "")}</div><h3>${n > 1 ? n + " × " : ""}NEW ORDER</h3>${S.data.partner.helper ? `<p class="eshop">${esc(o.store.name)}</p>` : ""}
      <div class="strip">${o.items.slice(0, 8).map(i => `<span><img src="img/p-${encodeURIComponent(i.pid)}.webp" alt=""><i>${i.kg ? i.qty + "kg" : i.qty}</i></span>`).join("")}</div>
      <div class="arow">${spk("new_order", "lg")}<button class="big g" data-act="seen" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}">${IC("done")}OK</button></div></div></div>`;
  }
  function eAsk() {
    const a = S.ask, o = S.data.orders.find(x => x.id === a.id && x.store.id === a.store), i = o && o.items.find(x => x.pid === a.pid);
    if (!i) { S.ask = null; return ""; }
    return `<div class="alert"><div class="card eask">
      <div class="pic"><img src="img/p-${encodeURIComponent(i.pid)}.webp" alt=""><span class="xmark">${IC("close")}</span></div><h3>${esc(i.name)}</h3>
      <div class="arow">${spk("finished_sure", "lg")}</div>
      <button class="big r" data-act="oos" data-id="${esc(o.id)}" data-store="${esc(o.store.id)}" data-pid="${esc(i.pid)}">${IC("close")}Finished</button>
      <button class="big o" data-act="noask">← I have it</button></div></div>`;
  }
  function eMenu() {
    return `<div class="alert" data-act="menu"><div class="card emenu">
      <h3>Language</h3><div class="langs">${Object.entries(V.langs).map(([k, t]) => `<button data-lang="${k}" aria-pressed="${k === S.lang}">${esc(t)}</button>`).join("")}</div>
      <button class="big o" data-act="sound">${SPK}Sound ${S.sound ? "on" : "off"}</button>
      <button class="big o" data-act="prices">GH₵ · My prices</button>
      <button class="big o" data-act="logout">Log out</button>
      <button class="lnk" data-act="menu">Close</button></div></div>`;
  }

  /* ---------- My prices: the store sends new prices (or a photo of its price list); they change after FULLPOT approves ---------- */
  async function loadPrices() {
    const d = S.data, sid = S.prShop || (S.shop !== "all" ? S.shop : d.store.id);
    S.prShop = sid; S.prBusy = true; render();
    try { S.pr = await call("partner/prices?store=" + encodeURIComponent(sid)); } catch (e) { toast(e.message); S.pr = null; }
    S.prBusy = false; render();
  }
  const RQ = { pending: ["p-way", "Waiting for FULLPOT"], approved: ["p-done", "Approved, live now"], partial: ["p-done", "Partly approved"], rejected: ["p-x", "Not approved"] };
  function pricesView() {
    const d = S.data, P = S.pr, pend = {};
    (P && P.requests || []).filter(x => x.status === "pending").forEach(x => (x.lines || []).forEach(l => { pend[l.pid + ":" + l.tier] = l.price; }));
    const head = `<header class="top"><button class="tb" data-act="orders">← Orders</button><div class="st"><b>My prices</b><small>${esc(P ? P.store.name : "")}</small></div>${easy() ? spk("prices") : ""}</header>`;
    if (!P) return head + `<main class="wrap"><p>${S.prBusy ? "Loading…" : "Couldn't load prices."}</p></main>`;
    const shops = d.partner.helper ? `<nav class="shops">${d.stores.map(s => `<button data-prshop="${esc(s.id)}" aria-pressed="${S.prShop === s.id}">${esc(s.name)}</button>`).join("")}</nav>` : "";
    if (P.store.market) return head + `<main class="wrap">${shops}<div class="empty"><b>FULLPOT sets these prices</b>Pot pack prices come from the market cost.</div></main>`;
    const newOrder = S.data.orders.some(o => !o.seen && !["cancelled", "picked"].includes(o.status));
    return head + `<main class="wrap pwrap">${shops}
      <p class="pintro">Type a new price only where it changed, then tap <b>Send to FULLPOT</b>. Customers see the new prices after FULLPOT approves them. You can also send a photo of your price list.</p>
      <label class="pphoto">${S.pphoto ? `<img src="${S.pphoto}" alt="Your price list photo">` : `<span class="cam">📷</span>`}<span><b>${S.pphoto ? "Photo added" : "Photo of your price list"}</b><small>${S.pphoto ? "Tap to take it again" : "Optional. FULLPOT types the prices for you."}</small></span><input type="file" accept="image/*" capture="environment" id="pp_photo" hidden></label>
      <div class="plist">${P.items.map(it => `<div class="prow"><div class="pic sm"><img src="img/p-${encodeURIComponent(it.pid)}.webp" alt="" loading="lazy"></div><div class="pin"><b>${esc(it.name)}</b><small>${it.kg ? "Protein · price for 1 kg" : esc(it.unit)}</small>
        ${[0, 1, 2].map(t => it.prices[t] == null ? "" : `<label class="pt"><span>${esc((it.tiers || [])[t] || "Level " + (t + 1))}</span><em>now ${cedi(it.prices[t])}</em><input id="pp_${esc(it.pid)}_${t}" inputmode="decimal" placeholder="New price" data-pid="${esc(it.pid)}" data-tier="${t}">${pend[it.pid + ":" + t] != null ? `<i class="pwait">Waiting: ${cedi(pend[it.pid + ":" + t])}</i>` : ""}</label>`).join("")}</div></div>`).join("")}</div>
      <textarea id="pp_note" rows="2" maxlength="500" placeholder="Note for FULLPOT (optional)"></textarea>
      <button class="big g" data-act="sendprices"${S.prBusy ? " disabled" : ""}>${IC("done")}Send to FULLPOT</button>
      ${(P.requests || []).length ? `<h2>Price lists you sent</h2>${P.requests.map(x => `<div class="tk"><b>${new Date(x.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${(x.lines || []).length} price${(x.lines || []).length === 1 ? "" : "s"}${x.photo ? " + photo" : ""}</b> <span class="pill ${(RQ[x.status] || RQ.pending)[0]}">${(RQ[x.status] || RQ.pending)[1]}</span><small>${(x.lines || []).slice(0, 6).map(l => `${esc(l.name)}${l.level ? " (" + esc(l.level) + ")" : ""}: ${cedi(l.old)} → ${cedi(l.price)}${x.status === "partial" && l.ok === false ? " ✕" : ""}`).join(" · ")}</small>${x.admin_note ? `<small class="rep">FULLPOT: ${esc(x.admin_note)}</small>` : ""}</div>`).join("")}` : ""}
    </main>${newOrder ? `<button class="newbar" data-act="orders">${I("alerts", "")} New order! Tap to see it</button>` : ""}`;
  }
  function shrink(file) {
    return new Promise((res, rej) => { const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => { const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); let q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 390000 && q > 0.3) { q -= 0.1; d = c.toDataURL("image/jpeg", q); } res(d); };
      img.onerror = () => rej(new Error("That photo couldn't be opened. Try another.")); img.src = u; });
  }

  /* ---------- Words view ---------- */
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
  const CH = {
    backup: ["Pack the closest match", "Pack the closest match at the same price or less. We've told the customer."],
    call: ["FULLPOT is calling the customer", "Don't pack a swap yet. FULLPOT is calling the customer and will tell you what to pack."],
    refund: ["Left out, customer refunded", "Leave it out. We took it off the order and the customer gets their money back."],
  };
  function itemRow(o, i, active) {
    const m = (o.missing || {})[i.pid], canMark = active && !m, ds = `data-id="${esc(o.id)}" data-store="${esc(o.store.id)}" data-pid="${esc(i.pid)}"`;
    const right = !active ? "" : m ? (m.choice === "refund" ? "" : `<button class="lnk" style="font-size:12.5px" data-act="instock" ${ds}>Found it? Undo</button>`)
      : canMark ? `<button class="oos" data-act="oos" data-confirm="1" ${ds} data-name="${esc(i.name)}">Out of stock</button>` : "";
    return `<div class="it${m ? " miss" : ""}"><span><b>${esc(i.name)}</b>${i.cold ? `<span class="cold">Keep cold</span>` : ""}<small>${i.kg ? "Protein · weigh on the scale" : esc(i.unit)}${i.level ? " · " + esc(i.level) : ""}</small>${m ? `<span class="mnote">Out of stock: ${esc((CH[m.choice] || CH.backup)[1])}</span>` : ""}</span><span class="r"><span class="q">${i.kg ? i.qty + " kg" : "× " + i.qty}</span>${right}</span></div>`;
  }
  function card(o) {
    const s = ST[o.status] || ST.waiting, active = !["picked", "cancelled"].includes(o.status), n = o.items.reduce((a, i) => a + (i.kg ? 1 : i.qty), 0), ds = `data-id="${esc(o.id)}" data-store="${esc(o.store.id)}"`;
    const pill = !o.seen && active ? `<span class="pill p-new">New</span>` : o.ready && active ? `<span class="pill p-ok">Packed</span>` : `<span class="pill ${s[0]}">${s[1]}</span>`;
    return `<div class="card${!o.seen && active ? " new" : ""}${active ? "" : " done"}">
      <div class="ch"><div><b>${esc(o.id)}</b><small>${S.data.partner.helper ? esc(o.store.name) + " · " : ""}Placed ${day(o.at).toLowerCase()}, ${time(o.at)} · for ${esc(o.slot || "today")}</small></div>${pill}</div>
      ${riderLine(o)}
      <div class="items">${o.items.map(i => itemRow(o, i, active)).join("")}</div>
      ${(o.removed || []).length ? `<div class="rmv"><b>Don't pack:</b> ${o.removed.map(r => esc(r.name) + (r.reason === "store_out" ? " (out of stock)" : " (customer took it out)")).join(", ")}</div>` : ""}
      <small style="color:var(--mut);font-weight:600">${n} item${n === 1 ? "" : "s"} · you get ${cedi(o.pay)}${o.stops > 1 ? ` · the rider visits ${o.stops} stores on this trip` : ""}</small>
      ${!active ? "" : !o.seen ? `<button class="btn" data-act="seen" ${ds}>Got it, we'll pack it</button>`
        : !o.ready ? `<button class="btn g" data-act="ready" ${ds}>Packed and ready for the rider</button>`
        : `<button class="lnk" data-act="unready" ${ds}>Not packed yet? Undo</button>`}
    </div>`;
  }
  function home() {
    const d = S.data, os = shopOrders();
    const act = os.filter(o => !["picked", "cancelled"].includes(o.status)), old = os.filter(o => ["picked", "cancelled"].includes(o.status));
    const today = new Date().toDateString(), got = old.filter(o => o.status === "picked" && new Date(o.picked_at || o.at).toDateString() === today).length;
    const unseen = act.filter(o => !o.seen);
    const needSound = S.sound && (!ac || ac.state !== "running");
    return `<header class="top"><img src="img/fp-logo.svg" alt="FULLPOT"><div class="st"><b>${esc(d.partner.helper ? d.partner.name : d.store.name)}</b><small>${esc(d.partner.helper ? d.stores.length + " shops" : d.partner.name)} · orders update every 10 seconds</small></div>
      <button class="tb" data-act="prices">My prices</button>
      <button class="tb${S.sound && !needSound ? " on" : ""}" data-act="sound">${S.sound ? (needSound ? "Tap to turn on sound" : "Sound on") : "Sound off"}</button>
      <button class="tb" data-act="logout">Log out</button></header>
    <div class="subbar">${switcher()}</div>
    <main class="wrap">
      ${d.partner.helper ? `<nav class="shops"><button data-shop="all" aria-pressed="${S.shop === "all"}">All shops</button>${d.stores.map(s => `<button data-shop="${esc(s.id)}" aria-pressed="${S.shop === s.id}">${esc(s.name)}</button>`).join("")}</nav>` : ""}
      <div class="sum"><div><b>${unseen.length}</b><small>New orders</small></div><div><b>${act.length}</b><small>To pack or hand over</small></div><div><b>${got}</b><small>Collected today</small></div></div>
      <h2>Orders for ${d.partner.helper ? "your shops" : "your store"}</h2>
      ${act.length ? `<div class="grid">${act.map(card).join("")}</div>` : `<div class="empty"><b>No orders to pack right now</b>New orders appear here with a sound, and we also send you a text.</div>`}
      ${old.length ? `<h2>Collected and cancelled · last 7 days <button class="lnk" data-act="old" style="font-size:14px;margin-left:8px">${S.showOld ? "Hide" : "Show " + old.length}</button></h2>${S.showOld ? `<div class="grid">${old.map(card).join("")}</div>` : ""}` : ""}
      ${helpBox(d)}
      <p style="margin-top:26px;color:var(--mut);font-size:13.5px">Texts: ${d.partner.sms ? "on" : "off"} for this number. <button class="lnk" data-act="sms" style="font-size:13.5px">${d.partner.sms ? "Stop texts" : "Send me texts"}</button></p>
    </main>
    ${unseen.length ? `<div class="alert" role="alertdialog" aria-label="New order"><div class="card"><div class="big0">${I("bag", "")}</div>
      <h3>New order ${esc(unseen[0].id)}</h3><p>${d.partner.helper ? esc(unseen[0].store.name) + ": " : ""}${unseen[0].items.reduce((a, i) => a + (i.kg ? 1 : i.qty), 0)} items to pack for delivery ${esc(unseen[0].slot || "today")}. A FULLPOT rider will come to collect it.</p>
      <button class="btn" data-act="seen" data-id="${esc(unseen[0].id)}" data-store="${esc(unseen[0].store.id)}">Got it, we'll pack it</button>${unseen.length > 1 ? `<small style="color:var(--mut)">${unseen.length - 1} more new order${unseen.length > 2 ? "s" : ""} waiting</small>` : ""}</div></div>` : ""}`;
  }
  function helpBox(d) {
    const k = d.contact || {}, wa = k.whatsapp ? String(k.whatsapp).replace(/\D/g, "").replace(/^0/, "233") : "", tk = d.tickets || [];
    const ords = d.orders.filter(o => o.status !== "cancelled").slice(0, 20);
    return `<section class="help"><h2>Need FULLPOT?</h2>
      <p style="margin:0;color:var(--mut);font-size:14px">A problem with an order, a rider, or a payment? Call us or send a message and we'll reply here.</p>
      ${k.phone || wa ? `<div class="row">${k.phone ? `<a class="btn" href="tel:${esc(k.phone)}">${I("call", "")}Call FULLPOT</a>` : ""}${wa ? `<a class="btn g" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div>${k.hours ? `<small style="color:var(--mut)">${esc(k.hours)}</small>` : ""}` : ""}
      <select id="hx_o" aria-label="Order"><option value="">Not about one order</option>${ords.map(o => `<option value="${esc(o.id)}|${esc(o.store.id)}">${esc(o.id)}${d.partner.helper ? " · " + esc(o.store.name) : ""}</option>`).join("")}</select>
      <select id="hx_c" aria-label="Topic">${["Rider didn't come", "Rider problem", "Order problem", "Payment to my store", "Other"].map(c => `<option>${c}</option>`).join("")}</select>
      <textarea id="hx_m" rows="3" maxlength="2000" placeholder="Write your message"></textarea>
      <button class="btn o" data-act="msg">Send message</button>
      ${tk.length ? tk.slice(0, 6).map(t => `<div class="tk"><b>${esc(t.category)}${t.order_id ? " · " + esc(t.order_id) : ""}</b> <small>${esc(t.message)}</small>${t.reply ? `<small class="rep">FULLPOT: ${esc(t.reply)}</small>` : ""}<small>${t.status === "resolved" ? "Sorted" : t.status === "in_progress" ? "Working on it" : "Received"} · ${day(t.created_at)} ${time(t.created_at)}</small></div>`).join("") : ""}
    </section>`;
  }
  function render() {
    const app = $("app");
    document.body.classList.toggle("easy", S.screen === "home" && easy());
    if (S.screen === "login") app.innerHTML = login();
    else if (S.screen === "home" && S.data) {
      // Keep whatever was typed (messages, new prices) when the page refreshes every 10 seconds.
      const keep = {}; app.querySelectorAll("input[id],select[id],textarea[id]").forEach(x => { if (x.type !== "file") keep[x.id] = x.value; });
      const foc = document.activeElement && document.activeElement.id, y = scrollY;
      app.innerHTML = S.view === "prices" ? pricesView() : easy() ? eHome() : home();
      Object.entries(keep).forEach(([k, v]) => { const x = $(k); if (x && v !== "") x.value = v; });
      if (foc && $(foc)) $(foc).focus(); scrollTo(0, y);
    }
    else app.innerHTML = `<div class="login"><p>Loading…</p></div>`;
    const f = $("ph") || $("cd"); if (f && document.activeElement !== f && S.screen === "login") f.focus();
  }

  /* ---------- actions ---------- */
  document.addEventListener("click", async e => {
    const sb = e.target.closest("[data-say]"); if (sb) { audio(); if (S.voice === sb.dataset.say) { stopVoice(); S.voice = null; paintVoice(); } else say(sb.dataset.say); return; }
    const shop = e.target.closest("[data-shop]"); if (shop) { S.shop = shop.dataset.shop; render(); return; }
    const ps = e.target.closest("[data-prshop]"); if (ps) { S.prShop = ps.dataset.prshop; S.pphoto = ""; loadPrices(); return; }
    const lg = e.target.closest("[data-lang]");
    if (lg) { S.lang = lg.dataset.lang; LSet("fpp_lang", S.lang); V.lang = null; await loadVoice(); render(); call("partner/prefs", { lang: S.lang }).catch(() => {}); say("welcome"); return; }
    const b = e.target.closest("[data-act]"); if (!b) return;
    if (b.classList.contains("alert") && e.target !== b) return; // taps inside a sheet don't close it
    const a = b.dataset.act, id = b.dataset.id, store = b.dataset.store;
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
      else if (a === "seen") { stopRing(); await call("partner/seen", { id, store }); if (easy()) say("items"); else toast("Thanks. Pack it when you can."); await load(true); return; }
      else if (a === "ready") { await call("partner/ready", { id, store }); if (easy()) say("ready_done"); else toast("Marked packed. The rider can see it."); await load(true); return; }
      else if (a === "tick") { const k = tickKey({ id, store: { id: store } }, b.dataset.pid); LSet(k, LS(k) === "1" ? null : "1"); try { navigator.vibrate && navigator.vibrate(40); } catch (er) {} render(); return; }
      else if (a === "askout") { S.ask = { id, store, pid: b.dataset.pid }; render(); say("finished_sure"); return; }
      else if (a === "noask") { S.ask = null; stopVoice(); }
      else if (a === "oos") {
        if (b.dataset.confirm) { const o = S.data.orders.find(x => x.id === id), c = CH[(o && o.choice) || "backup"] || CH.backup; if (!confirm(`${b.dataset.name} is out of stock?\n\nWhat happens: ${c[1]}`)) return; }
        const r = await call("partner/missing", { id, store, pid: b.dataset.pid, missing: true }); S.ask = null;
        if (easy()) say("marked_out"); else toast((CH[r.choice] || CH.backup)[0]); await load(true); return;
      }
      else if (a === "instock") { await call("partner/missing", { id, store, pid: b.dataset.pid, missing: false }); if (!easy()) toast("Marked as in stock again"); await load(true); return; }
      else if (a === "msg") {
        const m = ($("hx_m").value || "").trim(); if (!m) return toast("Write your message first");
        const [oid, sid] = ($("hx_o").value || "|").split("|");
        b.disabled = true; const r = await call("partner/support", { message: m, order_id: oid, store: sid, category: $("hx_c").value });
        S.data.tickets = r.tickets; $("hx_m").value = ""; toast("Sent. FULLPOT will get back to you."); render(); return;
      }
      else if (a === "unready") { await call("partner/ready", { id, store, ready: false }); await load(true); return; }
      else if (a === "sound") { S.sound = !S.sound || (ac && ac.state !== "running"); LSet("fpp_sound", S.sound ? "on" : "off"); if (S.sound) chime(); }
      else if (a === "menu") S.menu = !S.menu;
      else if (a === "words" || a === "pictures") { S.menu = false; S.data.partner.easy = a === "pictures"; if (a === "pictures") await loadVoice(); call("partner/prefs", { easy: a === "pictures" }).catch(() => {}); }
      else if (a === "prices") { S.menu = false; S.view = "prices"; scrollTo(0, 0); if (easy()) say("prices"); await loadPrices(); return; }
      else if (a === "orders") { S.view = "orders"; S.pphoto = ""; scrollTo(0, 0); }
      else if (a === "sendprices") {
        const lines = [...document.querySelectorAll("[data-pid][data-tier]")].filter(x => x.value.trim()).map(x => ({ pid: x.dataset.pid, tier: +x.dataset.tier, price: Number(x.value.replace(/[^\d.]/g, "")) }));
        if (lines.some(l => !(l.price > 0))) return toast("Check the prices you typed. Use numbers only, like 12.50");
        if (!lines.length && !S.pphoto) return toast("Type a new price or add a photo of your price list first");
        S.prBusy = true; render();
        await call("partner/prices", { store: S.prShop, lines, photo: S.pphoto || undefined, note: ($("pp_note") || {}).value || "" });
        document.querySelectorAll("[data-pid][data-tier],#pp_note").forEach(x => { x.value = ""; }); S.pphoto = "";
        if (easy()) say("prices_sent"); toast("Sent. FULLPOT will check your prices."); await loadPrices(); return;
      }
      else if (a === "old") S.showOld = !S.showOld;
      else if (a === "sms") { await call("partner/sms", { sms: !S.data.partner.sms }); await load(true); return; }
      else if (a === "logout") { S.menu = false; await call("partner/logout", {}); stopPoll(); stopRing(); stopVoice(); S.data = null; S.screen = "login"; }
    } catch (err) { S.err = err.message; if (S.screen !== "login") toast(err.message); }
    S.busy = false; S.prBusy = false; render();
  });
  document.addEventListener("change", async e => {
    if (e.target.id !== "pp_photo" || !e.target.files[0]) return;
    try { S.pphoto = await shrink(e.target.files[0]); render(); } catch (err) { toast(err.message); }
  });
  // A missing product photo shows the bag icon instead.
  document.addEventListener("error", e => { const t = e.target; if (t.tagName === "IMG" && !t.dataset.f && t.closest(".pic,.strip")) { t.dataset.f = 1; t.replaceWith(Object.assign(document.createElement("span"), { className: "nopic", innerHTML: I("bag", "") })); } }, true);
  document.addEventListener("keydown", e => { if (e.key !== "Enter") return; const b = document.querySelector('[data-act="send"],[data-act="verify"]'); if (b && S.screen === "login") b.click(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.screen === "home") load(true); });

  load().then(() => { if (S.screen === "home") startPoll(); });
})();
