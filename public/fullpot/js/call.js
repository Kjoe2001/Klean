/* FullPot in-app voice calls (rider to customer). WebRTC audio, peer to peer; the server only relays the call setup.
   Rider:    FPCall.start({ name, photo, tel })   – rings the customer in their FullPot app.
   Customer: FPCall.ring(call)                    – shows the incoming call screen. */
(function () {
  "use strict";
  const API = "/api/fullpot/";
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }, { urls: "stun:global.stun.twilio.com:3478" }];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  async function api(path, body) {
    try {
      const r = await fetch(API + path, { method: body ? "POST" : "GET", credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      return r.ok ? j : { error: j.error || "Something went wrong.", status: r.status };
    } catch (_) { return { error: "No connection. Check your internet." }; }
  }

  /* ---------- Sounds: generated, no files ---------- */
  let actx = null, tone = null;
  function beep(pattern) {
    stopTone();
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch (_) { return; }
    const play = () => {
      const t = actx.currentTime, g = actx.createGain(); g.connect(actx.destination); g.gain.value = 0;
      pattern.f.forEach(f => { const o = actx.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + pattern.on); });
      g.gain.setValueAtTime(0.12, t); g.gain.setValueAtTime(0, t + pattern.on);
    };
    play(); tone = setInterval(play, pattern.every * 1000);
  }
  function stopTone() { clearInterval(tone); tone = null; if (navigator.vibrate) navigator.vibrate(0); }
  const RINGBACK = { f: [440, 480], on: 1.6, every: 4 };          // what the rider hears while it rings
  const RINGTONE = { f: [660, 880], on: 0.9, every: 2.2 };         // what the customer hears

  /* ---------- Screen ---------- */
  let ui = null, cur = null;
  function css() {
    if (document.getElementById("fpcall-css")) return;
    const s = document.createElement("style"); s.id = "fpcall-css";
    s.textContent = `#fpcall{position:fixed;inset:0;z-index:99999;background:linear-gradient(180deg,#0F4D33,#082a1c);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:64px 24px calc(40px + env(safe-area-inset-bottom));font-family:inherit;text-align:center}
#fpcall .fpc-av{width:112px;height:112px;border-radius:50%;background:#FFC52E;color:#121212;display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:900;margin:0 auto 18px;overflow:hidden;box-shadow:0 0 0 0 rgba(255,197,46,.5)}
#fpcall .fpc-av img{width:100%;height:100%;object-fit:cover}
#fpcall.ringing .fpc-av{animation:fpcpulse 1.6s infinite}
@keyframes fpcpulse{0%{box-shadow:0 0 0 0 rgba(255,197,46,.55)}70%{box-shadow:0 0 0 26px rgba(255,197,46,0)}100%{box-shadow:0 0 0 0 rgba(255,197,46,0)}}
#fpcall h2{font-size:28px;font-weight:900;margin:0;color:#fff}
#fpcall .fpc-s{margin-top:8px;font-size:16px;font-weight:700;opacity:.85}
#fpcall .fpc-n{margin-top:14px;font-size:13px;font-weight:600;opacity:.7;max-width:300px;margin-left:auto;margin-right:auto}
#fpcall .fpc-b{display:flex;gap:28px;justify-content:center;align-items:flex-start}
#fpcall .fpc-c{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:13px;font-weight:800;color:#fff;background:none;border:0;padding:0;cursor:pointer;text-decoration:none}
#fpcall .fpc-c i{width:68px;height:68px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.16)}
#fpcall .fpc-c.fpc-red i{background:#E5341D}#fpcall .fpc-c.fpc-grn i{background:#22a55a}#fpcall .fpc-c.fpc-on i{background:#fff;color:#0F4D33}
#fpcall .fpc-c svg{width:30px;height:30px}
#fpcall *{box-sizing:border-box}#fpcall i{font-style:normal}#fpcall .fpc-c{min-width:68px;box-shadow:none;width:auto;height:auto}
#fpcall .fpc-alt{display:inline-block;margin-top:22px;color:#fff;font-weight:800;font-size:14px;text-decoration:underline}`;
    document.head.appendChild(s);
  }
  const SV = {
    end: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14.5c5-4.7 13-4.7 18 0l-2.2 2.6-3.6-1.4v-2.6a10 10 0 0 0-6.4 0v2.6l-3.6 1.4z"/></svg>',
    ans: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  };
  function show(o) {
    css();
    if (!ui) { ui = document.createElement("div"); ui.id = "fpcall"; ui.setAttribute("role", "dialog"); ui.setAttribute("aria-label", "Call"); document.body.appendChild(ui); ui.addEventListener("click", onClick); }
    ui.className = o.state === "ringing" || o.state === "calling" ? "ringing" : "";
    const ini = esc(String(o.name || "?").trim().charAt(0).toUpperCase());
    const btn = (act, cls, svg, label) => `<button class="fpc-c ${cls}" data-fpc="${act}"><i>${svg}</i>${label}</button>`;
    let bt = "";
    if (o.state === "ringing") bt = btn("decline", "fpc-red", SV.end, "Decline") + btn("answer", "fpc-grn", SV.ans, "Answer");
    else if (o.state === "done") bt = o.tel && o.retry ? `<a class="fpc-c fpc-grn" href="${esc(o.tel)}"><i>${SV.ans}</i>Call by phone</a>` + btn("close", "", SV.end, "Close") : btn("close", "", SV.end, "Close");
    else bt = btn("mute", cur && cur.muted ? "fpc-on" : "", SV.mic, cur && cur.muted ? "Unmute" : "Mute") + btn("hang", "fpc-red", SV.end, "End") + btn("spk", cur && cur.loud ? "fpc-on" : "", SV.spk, "Speaker");
    ui.innerHTML = `<div><div class="fpc-av">${o.photo ? `<img src="${esc(o.photo)}" alt="">` : ini}</div><h2>${esc(o.name)}</h2><div class="fpc-s" id="fpc-st">${esc(o.status)}</div>${o.note ? `<div class="fpc-n">${esc(o.note)}</div>` : ""}</div>
<div><div class="fpc-b">${bt}</div>${o.tel && o.state !== "done" ? `<a class="fpc-alt" href="${esc(o.tel)}" data-fpc="phone">Call by phone instead</a>` : ""}</div>`;
  }
  function setStatus(t) { const el = document.getElementById("fpc-st"); if (el) el.textContent = t; }
  function close() { stopTone(); if (ui) { ui.remove(); ui = null; } }

  /* ---------- Call engine ---------- */
  function newCall(o) {
    cur = { ...o, pc: null, mic: null, audio: null, poll: null, timer: null, t0: 0, muted: false, loud: true, over: false };
    return cur;
  }
  async function getMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) throw new Error("nosupport");
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
  }
  function peer(c) {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    c.mic.getTracks().forEach(t => pc.addTrack(t, c.mic));
    c.audio = new Audio(); c.audio.autoplay = true; c.audio.setAttribute("playsinline", "");
    pc.ontrack = e => { c.audio.srcObject = e.streams[0]; c.audio.play().catch(() => {}); };
    pc.onconnectionstatechange = () => {
      if (c.over) return;
      const s = pc.connectionState;
      if (s === "connected") connected(c);
      if (s === "failed") finish(c, "failed", "The call didn't connect on this network.");
      if (s === "disconnected") { setStatus("Reconnecting…"); clearTimeout(c.dc); c.dc = setTimeout(() => { if (pc.connectionState === "disconnected") finish(c, "ended", "Call dropped."); }, 8000); }
    };
    c.pc = pc;
    return pc;
  }
  // Wait for all network candidates so one message carries the whole setup (no trickle needed).
  function gathered(pc, ms) {
    return new Promise(res => {
      if (pc.iceGatheringState === "complete") return res();
      const t = setTimeout(res, ms || 3500);
      pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); } });
    });
  }
  function connected(c) {
    if (c.t0) return;
    stopTone(); c.t0 = Date.now();
    show({ ...c, state: "live", status: "00:00" });
    c.timer = setInterval(() => { const s = Math.floor((Date.now() - c.t0) / 1000); setStatus(String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0")); }, 1000);
    clearTimeout(c.ct);
  }
  function teardown(c) {
    clearInterval(c.poll); clearInterval(c.timer); clearTimeout(c.ct); clearTimeout(c.dc); stopTone();
    try { c.pc && c.pc.close(); } catch (_) {}
    try { c.mic && c.mic.getTracks().forEach(t => t.stop()); } catch (_) {}
    if (c.audio) { c.audio.srcObject = null; }
  }
  // End locally, tell the server, show the result.
  function finish(c, why, note, silent) {
    if (c.over) return; c.over = true;
    const secs = c.t0 ? Math.round((Date.now() - c.t0) / 1000) : 0;
    teardown(c);
    if (!silent && c.id) api(c.role === "rider" ? "rider/call/end" : "call/end", { id: c.id, failed: why === "failed" });
    const label = { declined: "Call declined", missed: "No answer", failed: "Call didn't connect", ended: secs ? "Call ended · " + Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0") : "Call ended" }[why] || "Call ended";
    show({ ...c, state: "done", status: label, note: note || "", retry: why !== "ended" });
    if (c.onEnd) try { c.onEnd(why, secs); } catch (_) {}
    clearTimeout(c.cl); c.cl = setTimeout(() => { if (cur === c) close(); }, why === "ended" ? 2500 : 12000);
    if (typeof c.after === "function") c.after(why);
  }
  function onClick(e) {
    const b = e.target.closest("[data-fpc]"); if (!b || !cur) return;
    const a = b.dataset.fpc, c = cur;
    e.preventDefault();
    if (a === "phone") { const tel = c.tel; if (!c.over) finish(c, "ended", ""); close(); location.href = tel; return; }
    if (a === "close") { clearTimeout(c.cl); close(); }
    else if (a === "hang") finish(c, "ended", "");
    else if (a === "decline") finish(c, "declined", "");
    else if (a === "answer") answer(c);
    else if (a === "mute") { c.muted = !c.muted; c.mic && c.mic.getAudioTracks().forEach(t => (t.enabled = !c.muted)); b.classList.toggle("fpc-on", c.muted); b.lastChild.textContent = c.muted ? "Unmute" : "Mute"; }
    else if (a === "spk") { c.loud = !c.loud; if (c.audio) c.audio.volume = c.loud ? 1 : 0.35; b.classList.toggle("fpc-on", c.loud); }
  }
  const micNote = "Allow the microphone for this site in your browser settings, then try again.";

  /* ---------- Rider: place a call ---------- */
  async function start(o) {
    if (cur && !cur.over) return;
    const c = newCall({ ...o, role: "rider" });
    show({ ...c, state: "calling", status: "Starting call…" });
    try { c.mic = await getMic(); }
    catch (err) { c.over = true; show({ ...c, state: "done", retry: true, status: err && err.message === "nosupport" ? "This phone can't make app calls" : "Microphone is off", note: err && err.message === "nosupport" ? "Use Call by phone instead." : micNote }); return; }
    const pc = peer(c);
    await pc.setLocalDescription(await pc.createOffer({ offerToReceiveAudio: true }));
    await gathered(pc);
    if (c.over) return;
    const r = await api("rider/call/start", { sdp: pc.localDescription.sdp });
    if (r.error) { c.over = true; teardown(c); show({ ...c, state: "done", retry: true, status: "Couldn't call", note: r.error }); return; }
    c.id = r.id;
    show({ ...c, state: "calling", status: "Ringing…", note: r.push ? "" : "The customer may not see it if their FullPot app is closed. If they don't answer, call by phone." });
    beep(RINGBACK);
    let answered = false;
    c.poll = setInterval(async () => {
      if (c.over) return;
      const p = await api("rider/call/poll?id=" + encodeURIComponent(c.id));
      if (c.over || p.error) return;
      if (p.status === "answered" && !answered && p.answer) {
        answered = true; stopTone(); setStatus("Connecting…");
        try { await pc.setRemoteDescription({ type: "answer", sdp: p.answer }); } catch (_) { return finish(c, "failed", ""); }
        c.ct = setTimeout(() => { if (!c.t0) finish(c, "failed", "The call didn't connect on this network."); }, 15000);
      } else if (["ended", "declined", "missed", "failed"].includes(p.status)) {
        finish(c, p.status === "ended" && !c.t0 && !answered ? "ended" : p.status, p.status === "declined" ? "The customer is busy. Try again in a minute or send a text." : p.status === "missed" ? "They didn't pick up." : "", true);
      }
    }, 1500);
  }

  /* ---------- Customer: incoming call ---------- */
  const seen = {};
  function ring(k, o) {
    if (!k || !k.id || (cur && !cur.over)) return;
    if (k.status !== "ringing") {
      if (["missed", "ended", "declined"].includes(k.status) && seen[k.id] !== "shown-missed" && o && o.fromTap) { seen[k.id] = "shown-missed"; const c = newCall({ id: k.id, role: "cust", name: k.rider.name, photo: k.rider.photo, tel: o.tel }); c.over = true; show({ ...c, state: "done", retry: true, status: "Missed call from your rider", note: "Your rider can call you again in the app." }); }
      return;
    }
    if (seen[k.id]) return; seen[k.id] = 1;
    const c = newCall({ id: k.id, role: "cust", name: k.rider.name + " · your rider", photo: k.rider.photo, offer: k.offer, tel: o && o.tel, after: o && o.after });
    show({ ...c, state: "ringing", status: "FullPot call · order " + k.order });
    beep(RINGTONE);
    if (navigator.vibrate) { c.vib = setInterval(() => navigator.vibrate([500, 300, 500]), 2200); navigator.vibrate([500, 300, 500]); }
    const stopVib = () => { clearInterval(c.vib); if (navigator.vibrate) navigator.vibrate(0); };
    c.onEnd = stopVib;
    // Watch for the rider hanging up (or the ring timing out) before and during the call.
    c.poll = setInterval(async () => {
      if (c.over) return;
      const p = await api("call/incoming?id=" + encodeURIComponent(c.id));
      const st = p.call && p.call.status;
      if (c.over || !st) return;
      if (st === "missed" || (st === "ended" && !c.answering)) finish(c, "missed", "Your rider can call you again.", true);
      else if (["ended", "failed"].includes(st) && c.answering) finish(c, st, "", true);
    }, 2000);
    c.stopVib = stopVib;
  }
  async function answer(c) {
    if (c.answering) return; c.answering = true;
    c.stopVib && c.stopVib(); stopTone();
    setStatus("Connecting…"); show({ ...c, state: "live", status: "Connecting…" });
    try { c.mic = await getMic(); }
    catch (err) { return finish(c, "failed", err && err.message === "nosupport" ? "Your phone can't take app calls. Your rider will call your number." : micNote); }
    const pc = peer(c);
    try {
      await pc.setRemoteDescription({ type: "offer", sdp: c.offer });
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc);
    } catch (_) { return finish(c, "failed", ""); }
    if (c.over) return;
    const r = await api("call/answer", { id: c.id, sdp: pc.localDescription.sdp });
    if (r.error) { c.over = true; teardown(c); show({ ...c, state: "done", status: "Call ended", note: r.error }); return; }
    c.ct = setTimeout(() => { if (!c.t0) finish(c, "failed", "The call didn't connect on this network. Your rider may call your phone number."); }, 15000);
  }

  window.FPCall = { start, ring, busy: () => !!(cur && !cur.over), _api: api };
})();
