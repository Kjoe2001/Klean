/* FULLPOT live layer: connects the app to /api/fullpot (catalogue, sign-in, profile, orders, payments, AI, activity). */
(function () {
  "use strict";
  const API = "/api/fullpot/";
  const LS = "fp_state_v1", ANON = "fp_anon";
  let anon = localStorage.getItem(ANON);
  if (!anon) { anon = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem(ANON, anon); }

  async function call(path, body, method) {
    try {
      const r = await fetch(API + path, {
        method: method || (body ? "POST" : "GET"), credentials: "same-origin",
        headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined,
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { error: j.error || "Something went wrong. Please try again.", status: r.status };
      return j;
    } catch (_) { return { error: "No connection. Check your internet and try again." }; }
  }

  /* ---------- Activity log ---------- */
  let queue = [], qt = null;
  function ev(type, data, screen) {
    queue.push({ type, data: data || {}, screen: screen || (FP.ctx && FP.ctx.S.tab) || null });
    clearTimeout(qt); qt = setTimeout(flush, queue.length > 15 ? 0 : 2500);
  }
  function flush() {
    if (!queue.length) return;
    const body = JSON.stringify({ anon, events: queue.splice(0, 40) });
    if (navigator.sendBeacon && document.visibilityState === "hidden") navigator.sendBeacon(API + "events", new Blob([body], { type: "application/json" }));
    else fetch(API + "events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  /* ---------- Orders ---------- */
  const mapOrder = o => ({
    id: o.id, stage: o.stage, tot: Number(o.total), hold: Number(o.total), pay: o.pay_method, slot: o.slot, addr: o.address, lm: o.landmark,
    stores: o.stores || [], km: Number(o.km) || 5, meals: o.meals, plan: o.plan, cancelled: o.cancelled, rating: o.rating || undefined,
    payStatus: o.pay_status, payRef: o.pay_ref, created: o.created_at,
    code: o.handover_code || null, rider: o.rider ? String(o.rider.name || '').split(' ')[0] : null, riderPhone: o.rider ? o.rider.phone : null, riderStatus: o.rider_status || null,
    items: Array.isArray(o.items) ? o.items : [], removed: Array.isArray(o.removed) ? o.removed : [],
    riderFee: o.fees && o.fees.rider_at_door ? Number(o.fees.collect) || 0 : 0,
  });
  function mergeOrders(S, list) {
    const cur = S.orders && S.orders[0] && S.orders[0].id;
    const drafts = {}; (S.orders || []).forEach(o => { if (o.draft) drafts[o.id] = o.draft; });
    const next = list.map(mapOrder).map(o => (drafts[o.id] ? { ...o, draft: drafts[o.id] } : o));
    const i = next.findIndex(o => o.id === cur);
    if (i > 0) next.unshift(next.splice(i, 1)[0]);
    const changed = JSON.stringify(next.map(o => [o.id, o.stage, o.cancelled, o.payStatus, o.code, o.riderStatus, o.tot, (o.items || []).length])) !== JSON.stringify((S.orders || []).map(o => [o.id, o.stage, o.cancelled, o.payStatus, o.code, o.riderStatus, o.tot, (o.items || []).length]));
    S.orders = next;
    return changed;
  }

  /* ---------- Profile state ---------- */
  const KEEP = ["addresses", "pays", "prefs", "rew", "inbox", "notif"];
  function profileState(S) { const o = {}; KEEP.forEach(k => { if (S[k] !== undefined) o[k] = S[k]; }); if (o.inbox) o.inbox = o.inbox.slice(0, 30); return o; }
  function applyState(S, r) {
    const st = r.state || {};
    KEEP.forEach(k => { if (st[k] !== undefined) S[k] = st[k]; });
    S.addresses = S.addresses || []; S.pays = S.pays || []; S.inbox = S.inbox || [];
    mergeOrders(S, r.orders || []);
  }

  /* ---------- Public API used by the app ---------- */
  const FP = window.FP = {
    px: {}, ctx: null, ev, call, applyState,
    payText(o) {
      if (/Cash on delivery/.test(o.pay)) return `Pay ${o.tot.toFixed ? "GH₵" + o.tot.toFixed(2) : o.tot} at the door`;
      return ({ paid: "Paid with " + o.pay, pending: "Waiting for payment on " + o.pay, failed: "Payment didn't go through. Tap Pay now", awaiting_setup: "FULLPOT will call you to arrange payment", refund_due: "Refund on its way", unpaid: "Waiting for payment" })[o.payStatus] || o.pay;
    },
    async boot(ctx) {
      const restoreCustom = d => {
        (d.custom || []).forEach(m => {
          const i = {}; Object.entries(m.i || {}).forEach(([k, v]) => { if (ctx.P[k]) i[k] = Number(v); });
          if (!Object.keys(i).length || ctx.MEALS.some(x => x.id === m.id)) return;
          ctx.MEALS.push({ id: m.id, n: m.n, c: m.c || ["#e2541f", "#f6b819", "#8a3b12"], i });
          ctx.INFO[m.id] = [m.min || 45, m.info || "Your own dish"]; if (!ctx.MCOL[m.id]) ctx.MCOL[m.id] = "#f6efe5";
        });
      };
      FP.ctx = ctx;
      if (window.FPInstall) { FPInstall.app = "FULLPOT"; FPInstall.onchange = () => ctx.render(); }
      if ("serviceWorker" in navigator) navigator.serviceWorker.register("/fullpot/sw.js", { scope: "/fullpot" }).catch(() => {});
      const { P, MEALS, STORES, SPOS, STAPLES, PANTRY, INFO, MCOL, SCOL } = ctx;
      let d = {};
      try { d = JSON.parse(localStorage.getItem(LS) || "{}"); } catch (_) { d = {}; }
      const [cat, me] = await Promise.all([call("catalog"), call("me")]);
      if (cat && cat.products) {
        const inactive = cat.products.filter(p => !p.active).map(p => p.id);
        Object.keys(P).forEach(k => delete P[k]);
        cat.products.forEach(p => { P[p.id] = { n: p.name, u: p.unit, c: p.cat, p: p.prices.map(Number), t: p.tiers, pot: Array.isArray(p.pot) ? p.pot.map(Number) : null, g: p.pgroup || null }; });
        STAPLES.splice(0, STAPLES.length, ...cat.products.filter(p => p.staple && p.active).map(p => p.id));
        PANTRY.splice(0, PANTRY.length, ...cat.products.filter(p => p.pantry && p.active).map(p => p.id));
        MEALS.splice(0, MEALS.length, ...cat.meals.map(m => {
          const i = {}; Object.entries(m.ingredients || {}).forEach(([k, v]) => { if (P[k]) i[k] = Number(v); });
          INFO[m.id] = [Number(m.from_price) || 0, m.info || ""];
          if (!MCOL[m.id]) MCOL[m.id] = (m.colors && m.colors[0] ? m.colors[0] + "33" : "#f6efe5");
          return { id: m.id, n: m.name, t: Array.isArray(m.tags) ? m.tags : [], c: m.colors && m.colors.length === 3 ? m.colors : ["#e2541f", "#f6b819", "#8a3b12"], i };
        }));
        STORES.splice(0, STORES.length, ...cat.stores.map(s => {
          SPOS[s.id] = [Number(s.lat), Number(s.lng)];
          if (!SCOL[s.id]) SCOL[s.id] = "#5b4636";
          return { id: s.id, n: s.name, at: s.area, m: { dry: +s.mult.dry || 1, fresh: +s.mult.fresh || 1, meat: +s.mult.meat || 1 }, fee: Number(s.fee), kind: s.kind || "store", eta: 60, miss: [...(s.missing || []), ...inactive] };
        }));
        FP.contact = cat.contact || {};
        if (cat.rev && window.REV) Object.assign(window.REV, cat.rev);
        if (window.DEALS) window.DEALS.splice(0, window.DEALS.length, ...(cat.deals || []));
        FP.px = {}; (cat.prices || []).forEach(r => { FP.px[r.store_id + ":" + r.product_id + ":" + r.tier] = Number(r.price); });
        restoreCustom(d);
        const ids = new Set(MEALS.map(m => m.id));
        if (d.meals) d.meals = d.meals.filter(id => ids.has(id));
        if (d.pantry) d.pantry = d.pantry.filter(id => P[id]);
        if (d.prot) d.prot = Object.fromEntries(Object.entries(d.prot).filter(([k, v]) => P[k] && P[k].g && v > 0));
        if (d.cur && !ids.has(d.cur)) delete d.cur;
      }
      if (!(cat && cat.products)) restoreCustom(d);
      if (me && me.user) {
        d.user = me.user; d.known = me.user;
        const tmp = { orders: d.orders || [] }; applyState(tmp, me); Object.assign(d, tmp);
      } else { d.user = null; d.orders = []; d.addresses = []; d.pays = []; }
      if (!Array.isArray(d.meals)) d.meals = [];
      // Back from the Paystack payment page
      const ref = new URLSearchParams(location.search).get("pay");
      if (ref && d.user) {
        const o = (d.orders || []).find(x => x.payRef === ref) || (d.orders || [])[0];
        if (o) {
          const r = await call("orders/" + o.id + "/verify", {});
          if (r.orders) { const tmp = { orders: [o] }; mergeOrders(tmp, r.orders); d.orders = tmp.orders; }
          const n = d.orders.find(x => x.id === o.id); if (n) { d.orders = [n, ...d.orders.filter(x => x !== n)]; }
          d.tab = "track";
          setTimeout(() => ctx.note(n && n.payStatus === "paid" ? "Payment received" : "Payment not confirmed yet", n && n.payStatus === "paid" ? "Thank you. A shopper starts picking within 20 minutes." + (n.riderFee ? ` Your rider fee is GH₵${n.riderFee.toFixed(2)}: pay it to your rider when your ingredients arrive.` : "") : "If you approved it on your phone, it will update in a moment."), 300);
        }
        history.replaceState(null, "", location.pathname);
      }
      const pref = new URLSearchParams(location.search).get("plus");
      if (pref && d.user) {
        const r = await call("plus/verify", { ref: pref });
        if (r.user) { d.user = r.user; d.known = r.user; }
        d.tab = "plus";
        setTimeout(() => ctx.note(r.paid ? "Welcome to FULLPOT Plus" : "Payment not confirmed yet", r.paid ? "Your time-slot rider fees are now cheaper." : "If you approved it on your phone, it will update in a moment."), 300);
        history.replaceState(null, "", location.pathname);
      }
      const oq = new URLSearchParams(location.search).get("order");
      if (oq && d.user) { const n = (d.orders || []).find(x => x.id === oq); if (n) { d.orders = [n, ...d.orders.filter(x => x !== n)]; d.tab = "track"; } history.replaceState(null, "", location.pathname); }
      // In-app calls from the rider: opened from the call notification, or rung while the app is open.
      const cq = new URLSearchParams(location.search).get("call");
      if (cq && d.user) { history.replaceState(null, "", location.pathname); setTimeout(() => FP.checkCall(cq, true), 600); }
      if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.fpNote && FP.ctx.openNote) FP.ctx.openNote(e.data.fpNote); if (e.data && e.data.fpCall && FP.ctx.S.user) FP.checkCall(e.data.fpCall, !!e.data.answer); });
      setInterval(() => { const S = FP.ctx.S; if (S.user && document.visibilityState === "visible" && (S.orders || []).some(o => o.rider && o.stage < 4 && !o.cancelled)) FP.checkCall(); }, 4000);
      if (d.tab && !d.user) d.tab = "onboard";
      if (d.user) setTimeout(() => { FP.syncInbox(); FP.push.refresh(); }, 1200);
      setInterval(() => { if (FP.ctx.S.user && document.visibilityState === "visible") FP.syncInbox(); }, 60000);
      addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && FP.ctx.S.user) { FP.syncInbox(); FP.refreshOrders(); } });
      ev("app_open", { returning: !!d.user, ref: document.referrer ? new URL(document.referrer).host : "" }, d.tab || "onboard");
      setInterval(() => { if (FP.ctx.S.user && ["orders", "track"].includes(FP.ctx.S.tab)) FP.refreshOrders(); }, 15000);
      return d;
    },
    saved(S, tab) {
      try { const { chat, ...rest } = S; localStorage.setItem(LS, JSON.stringify({ ...rest, chat: (chat || []).slice(-20) })); } catch (_) {}
      if (S.user) FP.push.decorate(tab);
      if (tab === "notif" && S.user && S.inbox.some(n => n.sid && !n.read)) { call("inbox/read", {}); }
      if (tab !== FP._tab) { FP._tab = tab; ev("screen", {}, tab);
        if (tab === "addrform") setTimeout(() => { const lat = document.getElementById("ad_lat"); if (!lat || lat.value) return; (navigator.permissions ? navigator.permissions.query({ name: "geolocation" }).then(p => p.state, () => "prompt") : Promise.resolve("prompt")).then(st => { if (st !== "denied") FP.locateAddr(); }); }, 300); if (S.user && ["orders", "track"].includes(tab)) FP.refreshOrders(); }
      if (S.user) {
        const st = JSON.stringify([S.user.name, S.user.email, profileState(S)]);
        if (st !== FP._prof) { const first = FP._prof === undefined; FP._prof = st; if (!first) { clearTimeout(FP._pt); FP._pt = setTimeout(() => call("me", { name: S.user.name, email: S.user.email, state: profileState(S) }), 1200); } }
      } else FP._prof = undefined;
    },
    async checkCall(id, fromTap) {
      if (!window.FPCall || FPCall.busy() || FP._cc) return; FP._cc = true;
      const r = await call("call/incoming" + (id ? "?id=" + encodeURIComponent(id) : "")); FP._cc = false;
      if (!r.call) return;
      const o = (FP.ctx.S.orders || []).find(x => x.id === r.call.order);
      FPCall.ring(r.call, { fromTap, tel: o && o.riderPhone ? "tel:+233" + o.riderPhone : "", after: () => FP.refreshOrders() });
      ev("call_ring", { call: r.call.id, status: r.call.status });
    },
    async refreshOrders() {
      if (FP._rb) return; FP._rb = true;
      const r = await call("orders"); FP._rb = false;
      if (r.orders && mergeOrders(FP.ctx.S, r.orders)) FP.ctx.render();
    },
    async sendOtp(pend, login) {
      const r = await call("otp/send", { phone: pend.phone, name: pend.name, mode: login ? "login" : "signup", anon });
      return r;
    },
    async verifyOtp(pend, code) {
      const r = await call("otp/verify", { phone: pend.phone, code, name: pend.name, anon });
      if (!r.error) { FP._prof = undefined; setTimeout(() => { FP.syncInbox(); FP.push.refresh(); }, 1500); }
      return r;
    },
    logout() { call("logout", {}); localStorage.removeItem(LS); FP._prof = undefined; },
    async place(o, c) {
      const items = c.r.assign.map(a => ({ pid: a.pid, qty: a.q, tier: a.t, store: a.s.id, unit: a.pr, extra: !!a.extra }));
      const r = await call("orders", { order: { ...o, sub: c.r.sub }, items });
      if (r.error) return r;
      ev("checkout_submitted", { order: r.order.id, total: r.order.total });
      const U = FP.ctx.S.user; if (U && (c.po || (U.plus && c.sv === 0)) && U.plusLeft > 0 && U.plusLeft < 99) U.plusLeft--;
      return { order: mapOrder(r.order), pay_url: r.pay_url, notice: r.notice };
    },
    async sendDelCode() { return call("otp/send", { phone: FP.ctx.S.user.phone, mode: "delete", anon }); },
    async deleteAccount(code) { const r = await call("account/delete", { code }); if (!r.error) { localStorage.removeItem(LS); FP._prof = undefined; } return r; },
    async cancel(o) { const r = await call("orders/" + o.id + "/cancel", {}); if (r.error) { FP.ctx.toast(r.error); return false; } return true; },
    async rate(o) { const r = await call("orders/" + o.id + "/rate", { rating: o.rating }); if (r.error) FP.ctx.toast(r.error); },
    async payNow(o) {
      FP.ctx.toast("Opening secure payment…");
      const r = await call("orders/" + o.id + "/pay", {});
      if (r.error) return FP.ctx.toast(r.error);
      if (r.pay_url) location.href = r.pay_url; else if (r.notice) FP.ctx.note("Payment", r.notice);
    },
    async joinPlus() {
      const r = await call("plus/join", {});
      if (r.error) return FP.ctx.toast(r.error);
      if (r.pay_url) { FP.ctx.toast("Opening secure payment…"); location.href = r.pay_url; } else if (r.notice) FP.ctx.toast(r.notice);
    },
    async support(x) {
      const r = await call("support", { message: x.message, order_id: x.order_id || null, category: x.category || "Other", photo: x.photo || null });
      if (r.error) { FP.ctx.toast(r.error); return false; }
      if (r.tickets) FP.ctx.S.tickets = r.tickets;
      FP.ctx.note("We got your message", "Ref " + r.ref + ". The FULLPOT team will reply here and on your phone.");
      FP.ctx.toast("Sent. We'll get back to you.");
      return true;
    },
    async tickets() {
      const r = await call("support");
      if (r.error) return false;
      if (r.contact) FP.contact = r.contact;
      FP.ctx.S.tickets = r.tickets || [];
      return true;
    },
    async removeItems(o, pids) {
      const r = await call("orders/" + o.id + "/remove", { pids });
      if (r.error) { FP.ctx.toast(r.error); return false; }
      if (r.orders) mergeOrders(FP.ctx.S, r.orders);
      FP.ctx.note("Order " + o.id + " updated", r.notice || "Your order was changed.");
      FP.ctx.toast(r.notice || "Order updated");
      return true;
    },
    /* Claude, through the server. Tools run here in the app, as before. */
    async ai(msgs, opt) {
      const tools = (opt.tools || []).map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
      const conv = msgs.map(m => ({ role: m.role, content: m.content }));
      let text = "";
      for (let step = 0; step < 8; step++) {
        if (opt.signal && opt.signal.aborted) { const e = new Error("aborted"); e.name = "AbortError"; e.text = text; throw e; }
        const r = await call("ai", { messages: conv, tools });
        if (r.error) { const e = new Error(r.error); e.code = r.status === 429 ? "rate_limited" : r.status === 503 ? "not_granted" : "error"; throw e; }
        const blocks = r.content || [];
        text = blocks.filter(b => b.type === "text").map(b => b.text).join("\n").trim() || text;
        if (opt.onText && text) opt.onText({ text });
        const uses = blocks.filter(b => b.type === "tool_use");
        if (r.stop_reason !== "tool_use" || !uses.length) break;
        conv.push({ role: "assistant", content: blocks });
        const results = [];
        for (const u of uses) {
          const t = (opt.tools || []).find(x => x.name === u.name);
          let out;
          try { out = t ? await t.execute(u.input || {}) : { error: "unknown tool" }; } catch (e) { out = { error: String(e && e.message || e) }; }
          results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out === undefined ? { ok: true } : out).slice(0, 20000) });
        }
        conv.push({ role: "user", content: results });
      }
      ev("ai_question", { q: String(msgs[msgs.length - 1].content).slice(-200) });
      return { text };
    },
  };



  /* ---------- Inbox from the server (admin messages, order updates) ---------- */
  FP.syncInbox = async function () {
    const r = await call("inbox"); if (!r.items) return;
    const S = FP.ctx.S;
    const fmt = t => { const d = new Date(t), now = new Date(); return d.toDateString() === now.toDateString() ? d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0") : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
    const server = r.items.map(n => { const old = (S.inbox || []).find(x => x.sid === n.id); return { sid: n.id, title: n.title, body: n.body, kind: n.kind, url: n.url, iso: n.created_at, at: fmt(n.created_at), read: !!n.read_at || !!(old && old.read) || (S.tab === "notif") }; });
    const local = (S.inbox || []).filter(n => !n.sid);
    const before = JSON.stringify((S.inbox || []).map(n => [n.sid, n.read]));
    S.inbox = [...server, ...local].slice(0, 60);
    if (JSON.stringify(S.inbox.map(n => [n.sid, n.read])) !== before) FP.ctx.render();
    return true;
  };
  FP.readNote = sid => call("inbox/read", { id: sid });

  /* ---------- Phone push notifications ---------- */
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const pushSupported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const u8 = b => { const s = atob(b.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b.length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); };
  FP.push = {
    state() {
      if (!pushSupported) return /iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone ? "ios-install" : "unsupported";
      if (Notification.permission === "denied") return "denied";
      return Notification.permission === "granted" && localStorage.getItem("fp_push") === "on" ? "on" : "off";
    },
    async enable() {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") { FP.ctx.toast("Notifications are off. You can allow them in your phone's settings."); FP.ctx.render(); return; }
        await FP.push.refresh(true);
        FP.ctx.toast("Notifications are on"); ev("push_on", {});
      } catch (e) { FP.ctx.toast("Couldn't turn on notifications on this phone."); }
      FP.ctx.render();
    },
    async refresh(force) {
      if (!pushSupported || Notification.permission !== "granted" || !FP.ctx.S.user) return;
      if (!force && localStorage.getItem("fp_push") !== "on") return;
      const reg = await navigator.serviceWorker.register("/fullpot/sw.js", { scope: "/fullpot" });
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) { const k = await call("push/key"); if (!k.key) throw new Error("no key"); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(k.key) }); }
      const r = await call("push/subscribe", sub.toJSON());
      if (!r.error) localStorage.setItem("fp_push", "on");
    },
    async disable() {
      try { const reg = await navigator.serviceWorker.getRegistration("/fullpot"); const sub = reg && await reg.pushManager.getSubscription(); if (sub) { await call("push/unsubscribe", { endpoint: sub.endpoint }); await sub.unsubscribe(); } } catch (_) {}
      localStorage.setItem("fp_push", "off"); FP.ctx.toast("Phone notifications turned off"); FP.ctx.render();
    },
    box(st, compact) {
      const t = { off: ["Get order updates on your phone", "Know when your shopper starts, when the rider is close, and hear about deals.", `<button class="cta" data-push="on" style="margin:8px 0 0;padding:10px 16px;font-size:14px">Turn on notifications</button>`],
        "ios-install": ["Get FULLPOT alerts on your iPhone", "iPhones only send app alerts once FULLPOT is on your Home Screen. Add it, open FULLPOT from there, then turn on notifications.", `<button class="cta" data-ins="ios" style="margin:8px 0 0;padding:10px 16px;font-size:14px">Show me how</button>`],
        denied: ["Notifications are blocked", /Android/.test(navigator.userAgent) ? "Tap the lock icon next to zelvoo.app, then Permissions → Notifications → Allow." : "Allow notifications for FULLPOT in your phone's Settings → Notifications.", ""],
        on: ["Phone notifications are on", "You'll get order updates on this phone.", `<button class="ghost2" data-push="off">Turn off</button>`] }[st];
      if (!t) return "";
      // On the home page the install card already covers iPhones; show this one only in settings.
      if (st === "ios-install" && !compact && window.FPInstall && FPInstall.card("top")) return "";
      return `<div class="pushbox" style="background:#fff6ef;border:1px solid #f3c9b8;border-radius:16px;padding:12px 14px;margin:${compact ? "10px 0" : "4px 0 14px"};position:relative">
        ${st === "off" || st === "ios-install" ? `<button data-push="hide" aria-label="Not now" style="position:absolute;right:8px;top:6px;border:0;background:none;font-size:18px;color:#9a8b7e">×</button>` : ""}
        <b style="display:block;margin-right:22px">${t[0]}</b><small style="display:block;margin-top:4px;color:#5b4f46;line-height:1.4">${t[1]}</small>${t[2]}</div>`;
    },
    decorate(tab) {
      const v = document.getElementById("view"); if (!v) return;
      const st = FP.push.state();
      if (tab === "home" && ["off", "ios-install"].includes(st) && !localStorage.getItem("fp_push_hide")) {
        const sheet = v.querySelector(".ksheet"), host = v.querySelector(".hdr") || v.firstElementChild;
        const el = document.createElement("div"); el.innerHTML = FP.push.box(st); sheet ? sheet.prepend(el.firstElementChild) : host ? host.after(el.firstElementChild) : v.prepend(el.firstElementChild);
      }
      if (tab === "notifset") { const el = document.createElement("div"); el.innerHTML = FP.push.box(st, true); const list = v.querySelector(".list"); if (list) list.before(el.firstElementChild); }
      if (tab === "track" && st === "off" && !localStorage.getItem("fp_push_hide_t")) { const el = document.createElement("div"); el.innerHTML = FP.push.box(st, true); v.appendChild(el.firstElementChild); }
    },
  };
  /* ---------- Cook any dish: the AI maps it to catalogue products ---------- */
  FP.addDish = function (x) {
    const { P, MEALS, INFO, MCOL, S } = FP.ctx;
    const name = String(x.name || "").trim().slice(0, 60);
    if (!name) return { error: "name is required" };
    const i = {}, unknown = [];
    (Array.isArray(x.ingredients) ? x.ingredients : []).forEach(g => { const id = String(g && g.id || ""); const q = Math.max(0.25, Math.min(10, Number(g && g.qty) || 1)); if (P[id]) i[id] = (i[id] || 0) + q; else unknown.push(id); });
    if (!Object.keys(i).length) return { error: "None of those ingredient ids are in the catalog. Call get_catalog and use product ids." };
    const id = "x-" + (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "dish");
    const meal = { id, n: name, c: ["#e2541f", "#f6b819", "#8a3b12"], i };
    const k = MEALS.findIndex(m => m.id === id); if (k >= 0) MEALS[k] = meal; else MEALS.push(meal);
    INFO[id] = [Math.max(5, Math.min(600, Number(x.minutes) || 45)), String(x.description || "Your own dish").slice(0, 120)];
    if (!MCOL[id]) MCOL[id] = "#f6efe5";
    S.custom = (S.custom || []).filter(m => m.id !== id).concat([{ ...meal, min: INFO[id][0], info: INFO[id][1], not: (x.not_stocked || []).slice(0, 20) }]).slice(-12);
    S.meals = x.replace_meals ? [id] : [...new Set([...S.meals, id])];
    FP.ctx.setChanged(); FP.ctx.render();
    ev("ai_dish", { name, items: Object.keys(i).length });
    return { added: name, meal_id: id, ignored_unknown_ids: unknown, not_stocked: x.not_stocked || [], basket: FP.ctx.summary(),
      next_step: "Ask the customer which of these they already have at home: " + Object.keys(i).map(k => P[k].n).join(", ") };
  };
  /* Ingredients of the chosen dishes, for "What do you already have at home?" */
  FP.homeItems = function (S) {
    const { P, MEALS, PANTRY } = FP.ctx, set = new Set();
    S.meals.forEach(id => { const m = MEALS.find(x => x.id === id); if (m) Object.keys(m.i).forEach(k => P[k] && !P[k].g && set.add(k)); });
    S.pantry.forEach(k => P[k] && set.add(k));
    const list = [...set];
    if (!list.length) return PANTRY.filter(k => P[k]);
    return list.sort((a, b) => (PANTRY.includes(b) - PANTRY.includes(a)) || P[a].n.localeCompare(P[b].n));
  };

  /* ---------- Pick the customer's location for an address ---------- */
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent), isAndroid = /Android/.test(navigator.userAgent);
  const STEPS = isIOS
    ? ["Open the iPhone <b>Settings</b> app, then <b>Privacy &amp; Security → Location Services</b>, and turn it on.", "Scroll to <b>Safari Websites</b> (or Chrome), choose <b>While Using the App</b>, and turn on <b>Precise Location</b>.", "Come back here and tap <b>Use my current location</b> again."]
    : isAndroid
      ? ["Tap the <b>lock icon</b> next to zelvoo.app in the address bar.", "Tap <b>Permissions → Location</b> and choose <b>Allow</b>.", "Make sure the phone's <b>Location</b> is on in quick settings, then tap the button again."]
      : ["Click the <b>lock icon</b> next to zelvoo.app in the address bar.", "Set <b>Location</b> to <b>Allow</b>, then reload the page and tap the button again."];
  FP.where = a => (a && (a.gps || a.street)) || "Pinned location";
  FP.locateAddr = function () {
    const msg = document.getElementById("ad_locmsg"), btn = document.getElementById("ad_loc"), box = document.getElementById("ad_box");
    if (!msg) return;
    const say = (h, bad) => { msg.innerHTML = h; msg.classList.toggle("bad", !!bad); };
    if (!navigator.geolocation || !window.isSecureContext) return say("This browser can't share its location. Type your GhanaPost GPS address below.", true);
    btn.disabled = true; say("Finding you… allow location if your phone asks.");
    let best = null, done = false, wid = null;
    const finish = async () => {
      if (done) return; done = true; navigator.geolocation.clearWatch(wid); clearTimeout(t1); btn.disabled = false;
      if (!best) return;
      const { latitude: lat, longitude: lng, accuracy: acc } = best.coords;
      if (!(lat > 4 && lat < 12 && lng > -4 && lng < 2)) return say("That location is outside Ghana. FULLPOT delivers in Ghana only, so type your GhanaPost GPS address instead.", true);
      document.getElementById("ad_lat").value = lat.toFixed(6); document.getElementById("ad_lng").value = lng.toFixed(6); document.getElementById("ad_acc").value = Math.round(acc);
      // nearest delivery area
      const sel = document.getElementById("ad_area");
      if (sel && typeof AREAS !== "undefined") { const open = typeof ZOPEN === "function" ? ZOPEN() : AREAS.map((a, i) => i); let bi = open[0], bd = 1e9; open.forEach(i => { const a = AREAS[i], d = Math.hypot(a[1] - lat, a[2] - lng); if (d < bd) { bd = d; bi = i; } }); sel.value = String(bi); }
      box.classList.add("on"); btn.textContent = "Update my location";
      // Launch area: warn straight away if this pin is outside it (saving is refused too).
      if (typeof inZone === "function" && !inZone(lat, lng)) { const z = zoneName(); return say(`This spot is about ${Math.round(zoneKm(lat, lng))} km from ${z}. FULLPOT delivers only in ${z} for now, so pin an address in ${z}.`, true); }
      const weak = acc > 100 ? " Accuracy is low: step outside or near a window and tap Update to improve it." : "";
      say(`Pinned your location · accurate to about ${Math.round(acc)} m.${weak}`, false);
      const r = await call("geo?lat=" + lat.toFixed(6) + "&lng=" + lng.toFixed(6));
      if (r.label) { document.getElementById("ad_street").value = r.label; say(`Pinned: <b>${r.label.replace(/[&<>]/g, "")}</b> · accurate to about ${Math.round(acc)} m.${weak}`); }
      else document.getElementById("ad_street").value = "Pinned location";
      ev("location_pinned", { acc: Math.round(acc) });
    };
    const t1 = setTimeout(() => { if (best) finish(); else { done = true; navigator.geolocation.clearWatch(wid); btn.disabled = false; say("We couldn't get a location fix. Turn on your phone's Location, step outside or near a window, and try again. Or type your GhanaPost GPS address below.", true); } }, 15000);
    wid = navigator.geolocation.watchPosition(p => {
      if (!best || p.coords.accuracy < best.coords.accuracy) best = p;
      if (best.coords.accuracy <= 25) finish();
      else if (!done) say(`Improving accuracy… now about ${Math.round(best.coords.accuracy)} m`);
    }, e => {
      if (done) return;
      if (e.code === 1) { done = true; navigator.geolocation.clearWatch(wid); clearTimeout(t1); btn.disabled = false;
        say(`<b>Location is blocked for this site.</b> To allow it:<ol class="locsteps">${STEPS.map(x => `<li>${x}</li>`).join("")}</ol>Or type your GhanaPost GPS address below.`, true);
        ev("location_denied", {}); }
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    setTimeout(() => { if (best && !done) finish(); }, 8000);
  };
  /* Images for products or meals added by admin fall back to the FULLPOT coin. */
  addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && !t.dataset.fb) { t.dataset.fb = 1; t.src = "img/fp-coin.svg"; t.style.objectFit = "contain"; t.style.padding = "12%"; } }, true);

  /* Log taps on buttons, with what they do. */
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button,[data-go]");
    if (!b || !FP.ctx) return;
    const d = { ...b.dataset }; delete d.fb;
    const label = (b.getAttribute("aria-label") || b.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50);
    if (b.dataset.paynow !== undefined) { const o = FP.ctx.S.orders[0]; if (o) FP.payNow(o); }
    if (b.id === "ad_loc") FP.locateAddr();
    if (b.dataset.push === "on") FP.push.enable();
    if (b.dataset.push === "off") FP.push.disable();
    if (b.dataset.push === "hide") { localStorage.setItem(FP.ctx.S.tab === "track" ? "fp_push_hide_t" : "fp_push_hide", "1"); b.closest(".pushbox").remove(); }
    ev("tap", { label, ...d, id: b.id || undefined });
  }, true);
})();
