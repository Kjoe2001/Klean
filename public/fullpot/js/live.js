/* FullPot live layer: connects the app to /api/fullpot (catalogue, sign-in, profile, orders, payments, AI, activity). */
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
  });
  function mergeOrders(S, list) {
    const cur = S.orders && S.orders[0] && S.orders[0].id;
    const drafts = {}; (S.orders || []).forEach(o => { if (o.draft) drafts[o.id] = o.draft; });
    const next = list.map(mapOrder).map(o => (drafts[o.id] ? { ...o, draft: drafts[o.id] } : o));
    const i = next.findIndex(o => o.id === cur);
    if (i > 0) next.unshift(next.splice(i, 1)[0]);
    const changed = JSON.stringify(next.map(o => [o.id, o.stage, o.cancelled, o.payStatus])) !== JSON.stringify((S.orders || []).map(o => [o.id, o.stage, o.cancelled, o.payStatus]));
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
      return ({ paid: "Paid with " + o.pay, pending: "Waiting for payment on " + o.pay, failed: "Payment didn't go through. Tap Pay now", awaiting_setup: "FullPot will call you to arrange payment", refund_due: "Refund on its way", unpaid: "Waiting for payment" })[o.payStatus] || o.pay;
    },
    async boot(ctx) {
      FP.ctx = ctx;
      const { P, MEALS, STORES, SPOS, STAPLES, PANTRY, INFO, MCOL, SCOL } = ctx;
      let d = {};
      try { d = JSON.parse(localStorage.getItem(LS) || "{}"); } catch (_) { d = {}; }
      const [cat, me] = await Promise.all([call("catalog"), call("me")]);
      if (cat && cat.products) {
        const inactive = cat.products.filter(p => !p.active).map(p => p.id);
        Object.keys(P).forEach(k => delete P[k]);
        cat.products.forEach(p => { P[p.id] = { n: p.name, u: p.unit, c: p.cat, p: p.prices.map(Number), t: p.tiers }; });
        STAPLES.splice(0, STAPLES.length, ...cat.products.filter(p => p.staple && p.active).map(p => p.id));
        PANTRY.splice(0, PANTRY.length, ...cat.products.filter(p => p.pantry && p.active).map(p => p.id));
        MEALS.splice(0, MEALS.length, ...cat.meals.map(m => {
          const i = {}; Object.entries(m.ingredients || {}).forEach(([k, v]) => { if (P[k]) i[k] = Number(v); });
          INFO[m.id] = [Number(m.from_price) || 0, m.info || ""];
          if (!MCOL[m.id]) MCOL[m.id] = (m.colors && m.colors[0] ? m.colors[0] + "33" : "#f6efe5");
          return { id: m.id, n: m.name, c: m.colors && m.colors.length === 3 ? m.colors : ["#e2541f", "#f6b819", "#8a3b12"], i };
        }));
        STORES.splice(0, STORES.length, ...cat.stores.map(s => {
          SPOS[s.id] = [Number(s.lat), Number(s.lng)];
          if (!SCOL[s.id]) SCOL[s.id] = "#5b4636";
          return { id: s.id, n: s.name, at: s.area, m: { dry: +s.mult.dry || 1, fresh: +s.mult.fresh || 1, meat: +s.mult.meat || 1 }, fee: Number(s.fee), eta: 60, miss: [...(s.missing || []), ...inactive] };
        }));
        FP.px = {}; (cat.prices || []).forEach(r => { FP.px[r.store_id + ":" + r.product_id + ":" + r.tier] = Number(r.price); });
        const ids = new Set(MEALS.map(m => m.id));
        if (d.meals) d.meals = d.meals.filter(id => ids.has(id));
        if (!d.meals || !d.meals.length) d.meals = MEALS.length ? [MEALS[0].id] : [];
        if (d.pantry) d.pantry = d.pantry.filter(id => P[id]);
        if (d.cur && !ids.has(d.cur)) delete d.cur;
      }
      if (me && me.user) {
        d.user = me.user; d.known = me.user;
        const tmp = { orders: d.orders || [] }; applyState(tmp, me); Object.assign(d, tmp);
      } else { d.user = null; d.orders = []; d.addresses = []; d.pays = []; }
      if (!d.meals || !d.meals.length) d.meals = MEALS.length ? [MEALS[0].id] : ["jollof"];
      // Back from the Paystack payment page
      const ref = new URLSearchParams(location.search).get("pay");
      if (ref && d.user) {
        const o = (d.orders || []).find(x => x.payRef === ref) || (d.orders || [])[0];
        if (o) {
          const r = await call("orders/" + o.id + "/verify", {});
          if (r.orders) { const tmp = { orders: [o] }; mergeOrders(tmp, r.orders); d.orders = tmp.orders; }
          const n = d.orders.find(x => x.id === o.id); if (n) { d.orders = [n, ...d.orders.filter(x => x !== n)]; }
          d.tab = "track";
          setTimeout(() => ctx.note(n && n.payStatus === "paid" ? "Payment received" : "Payment not confirmed yet", n && n.payStatus === "paid" ? "Thank you. A shopper starts picking within 20 minutes." : "If you approved it on your phone, it will update in a moment."), 300);
        }
        history.replaceState(null, "", location.pathname);
      }
      if (d.tab && !d.user) d.tab = "onboard";
      ev("app_open", { returning: !!d.user, ref: document.referrer ? new URL(document.referrer).host : "" }, d.tab || "onboard");
      setInterval(() => { if (FP.ctx.S.user && ["orders", "track"].includes(FP.ctx.S.tab)) FP.refreshOrders(); }, 15000);
      return d;
    },
    saved(S, tab) {
      try { const { chat, ...rest } = S; localStorage.setItem(LS, JSON.stringify({ ...rest, chat: (chat || []).slice(-20) })); } catch (_) {}
      if (tab !== FP._tab) { FP._tab = tab; ev("screen", {}, tab); if (S.user && ["orders", "track"].includes(tab)) FP.refreshOrders(); }
      if (S.user) {
        const st = JSON.stringify([S.user.name, S.user.email, profileState(S)]);
        if (st !== FP._prof) { const first = FP._prof === undefined; FP._prof = st; if (!first) { clearTimeout(FP._pt); FP._pt = setTimeout(() => call("me", { name: S.user.name, email: S.user.email, state: profileState(S) }), 1200); } }
      } else FP._prof = undefined;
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
      if (!r.error) FP._prof = undefined;
      return r;
    },
    logout() { call("logout", {}); localStorage.removeItem(LS); FP._prof = undefined; },
    async place(o, c) {
      const items = c.r.assign.map(a => ({ pid: a.pid, qty: a.q, tier: a.t, store: a.s.id, unit: a.pr, extra: !!a.extra }));
      const r = await call("orders", { order: { ...o, sub: c.r.sub }, items });
      if (r.error) return r;
      ev("checkout_submitted", { order: r.order.id, total: r.order.total });
      return { order: mapOrder(r.order), pay_url: r.pay_url, notice: r.notice };
    },
    async cancel(o) { const r = await call("orders/" + o.id + "/cancel", {}); if (r.error) { FP.ctx.toast(r.error); return false; } return true; },
    async rate(o) { const r = await call("orders/" + o.id + "/rate", { rating: o.rating }); if (r.error) FP.ctx.toast(r.error); },
    async payNow(o) {
      FP.ctx.toast("Opening secure payment…");
      const r = await call("orders/" + o.id + "/pay", {});
      if (r.error) return FP.ctx.toast(r.error);
      if (r.pay_url) location.href = r.pay_url; else if (r.notice) FP.ctx.note("Payment", r.notice);
    },
    async support(msg) {
      const r = await call("support", { message: msg });
      if (r.error) return FP.ctx.toast(r.error);
      FP.ctx.note("We got your report", "Support will reply within 2 hours. Ref " + r.ref);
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

  /* Images for products or meals added by admin fall back to the FullPot coin. */
  addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && !t.dataset.fb) { t.dataset.fb = 1; t.src = "img/fp-coin.svg"; t.style.objectFit = "contain"; t.style.padding = "12%"; } }, true);

  /* Log taps on buttons, with what they do. */
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button,[data-go]");
    if (!b || !FP.ctx) return;
    const d = { ...b.dataset }; delete d.fb;
    const label = (b.getAttribute("aria-label") || b.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50);
    if (b.dataset.paynow !== undefined) { const o = FP.ctx.S.orders[0]; if (o) FP.payNow(o); }
    ev("tap", { label, ...d, id: b.id || undefined });
  }, true);
})();
