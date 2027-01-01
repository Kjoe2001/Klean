/* FullPot install helper, shared by the customer app and the rider app.
   Shows an "Install the app" card until the app is on the home screen, with the right steps for each phone and browser:
   Android Chrome install button (when Chrome offers it), otherwise the ⋮ menu steps; iPhone Share → Add to Home Screen;
   WhatsApp / Facebook / Instagram in-app browsers can't install, so it asks to open the link in Chrome or Safari. */
(function () {
  const ua = navigator.userAgent;
  const IOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const ANDROID = /Android/.test(ua);
  const INAPP = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Snapchat|TikTok|Twitter|; wv\)/.test(ua);
  const SAMSUNG = /SamsungBrowser/.test(ua), IOS_OTHER = IOS && /CriOS|FxiOS|EdgiOS/.test(ua);
  const MOBILE = IOS || ANDROID;
  let bip = null;
  const I = window.FPInstall = { onchange: null, app: "FULLPOT" };
  const changed = () => { try { I.onchange && I.onchange(); } catch (_) {} };
  const key = () => "fpi_" + I.app.replace(/\W/g, "");
  I.installed = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); bip = e; changed(); });
  addEventListener("appinstalled", () => { bip = null; localStorage.setItem(key() + "_done", String(Date.now())); changed(); });
  I.hidden = () => Number(localStorage.getItem(key() + "_hide") || 0) > Date.now();
  // Card HTML. where: "top" (dismissable, phones only) or "settings" (always, until installed).
  I.card = (where, o = {}) => {
    if (I.installed()) return "";
    const done = localStorage.getItem(key() + "_done");
    if (where === "top" && (!MOBILE || I.hidden() || done)) return "";
    if (done && !bip) return `<div class="fpi" style="margin:${o.margin || "14px 0"};padding:12px 16px;border-radius:18px;background:#fff;border:1px solid #e8e0d4;font-weight:600;font-size:13px">✓ ${I.app} is installed. Open it from your home screen.</div>`;
    const bg = o.bg || "#E5341D", icon = o.icon || "img/icon-192.png";
    let steps, btn = "";
    if (INAPP) { steps = `This page is open inside another app. To install, open it in ${IOS ? "Safari" : "Chrome"}: tap <b>⋯</b> or <b>⋮</b> and choose <b>Open in ${IOS ? "Safari" : "browser"}</b>.`; btn = `<button data-ins="copy" style="${B(o)}">Copy link</button>`; }
    else if (bip && !IOS) { steps = "Put it on your home screen. It opens full screen, like any app."; btn = `<button data-ins="install" style="${B(o)}">Install app</button>`; }
    else if (IOS) { steps = `On iPhone it takes 3 taps: <b>Share ⬆︎</b>, then <b>Add to Home Screen</b>, then <b>Add</b>. You also get order alerts once it is there.`; btn = `<button data-ins="ios" style="${B(o)}">Show me how</button>`; }
    else if (SAMSUNG) steps = `Tap the menu <b>≡</b> at the bottom, then <b>Add page to</b> → <b>Home screen</b>.`;
    else if (ANDROID) steps = `Tap the menu <b>⋮</b> at the top right, then <b>Install app</b> or <b>Add to Home screen</b>.`;
    else steps = `In Chrome or Edge, click the install icon <b>⊕</b> at the right of the address bar. On a phone, open this page and add it to your home screen.`;
    const close = where === "top" ? `<button data-ins="hide" aria-label="Not now" style="position:absolute;right:8px;top:6px;border:0;background:none;color:inherit;font-size:22px;font-weight:900;opacity:.75;cursor:pointer">×</button>` : "";
    return `<div class="fpi" style="position:relative;margin:${o.margin || "14px 0"};padding:14px 16px;border-radius:18px;background:${bg};color:#fff;font-weight:600;line-height:1.35">${close}
      <div style="display:flex;gap:12px;align-items:center;padding-right:18px"><img src="${icon}" alt="" style="width:50px;height:50px;border-radius:12px;flex:none">
      <div><b style="font-size:16px">Install ${I.app}</b><div style="font-size:13px;margin-top:3px;opacity:.92">${steps}</div></div></div>${btn}</div>`;
  };

  // iPhone / iPad: Safari has no install button, so show the three taps with pictures and point at where Share is.
  const o0 = b => ({ icon: (b.closest(".fpi")?.querySelector("img")?.getAttribute("src")) || "img/icon-192.png" });
  const SH = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#0A84FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9H6v12h12V9h-2"/><path d="M12 3v12M8 7l4-4 4 4"/></svg>';
  const AD = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#121212" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  function showIOS(o) {
    if (document.getElementById("fpios")) return;
    const top = IOS_OTHER || /iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const where = top ? "next to the address bar at the top" : "at the bottom of Safari";
    const g = document.createElement("div"); g.id = "fpios"; g.setAttribute("role", "dialog"); g.setAttribute("aria-label", "Add " + I.app + " to your Home Screen");
    g.innerHTML = `<style>#fpios{position:fixed;inset:0;z-index:9999;background:rgba(18,18,18,.62);display:flex;align-items:${top ? "flex-start" : "flex-end"};justify-content:center;font-family:inherit}
      #fpios .s{width:100%;max-width:460px;background:#FFF4E0;color:#121212;border-radius:${top ? "0 0 26px 26px" : "26px 26px 0 0"};padding:20px 20px ${top ? "20px" : "calc(86px + env(safe-area-inset-bottom,0px))"};position:relative}
      #fpios h3{margin:0 0 4px;font-size:21px;font-weight:800}#fpios p{margin:0 0 14px;font-size:14px;color:#5a5048}
      #fpios ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
      #fpios li{display:flex;align-items:center;gap:12px;background:#fff;border-radius:16px;padding:12px 14px}
      #fpios li>span:nth-child(2){width:46px;height:46px;border-radius:12px;background:#F2F2F7;display:grid;place-items:center;flex:none}
      #fpios li img{width:46px;height:46px;border-radius:12px}
      #fpios b{display:block;font-size:16px}#fpios small{display:block;font-size:13px;color:#6E655C;margin-top:2px}
      #fpios li>.n{width:24px;height:24px;border-radius:50%;background:#E5341D;color:#fff;font-size:13px;font-weight:900;display:grid;place-items:center;flex:none}
      #fpios .x{position:absolute;right:12px;top:10px;width:40px;height:40px;border:0;border-radius:50%;background:#fff;font-size:22px;font-weight:900;color:#121212}
      #fpios .ar{position:fixed;${top ? "top:6px;right:22px" : "bottom:calc(14px + env(safe-area-inset-bottom,0px));left:50%;margin-left:-22px"};width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:#FFC52E;box-shadow:0 6px 16px rgba(0,0,0,.3);animation:fpb 1s ease-in-out infinite}
      @keyframes fpb{0%,100%{transform:translateY(0)}50%{transform:translateY(${top ? "-6px" : "6px"})}}@media (prefers-reduced-motion:reduce){#fpios .ar{animation:none}}</style>
      <div class="s"><button class="x" data-ins="iosx" aria-label="Close">×</button><h3>Add ${I.app} to your iPhone</h3><p>Then open it from your Home Screen, like any app.</p>
      <ol><li><span class="n">1</span><span>${SH}</span><span><b>Tap Share</b><small>It is ${where}. If you can't see it, tap <b style="display:inline">⋯</b> first, then Share.</small></span></li>
      <li><span class="n">2</span><span>${AD}</span><span><b>Tap Add to Home Screen</b><small>Scroll down the list if you don't see it.</small></span></li>
      <li><span class="n">3</span><img src="${o.icon}" alt=""><span><b>Tap Add</b><small>${I.app} is now on your Home Screen.</small></span></li></ol></div>
      <div class="ar" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#121212" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${top ? "M12 19V5M6 11l6-6 6 6" : "M12 5v14M6 13l6 6 6-6"}"/></svg></div>`;
    g.addEventListener("click", e => { if (e.target === g) g.remove(); });
    document.body.appendChild(g);
  }
  I.isIOS = IOS;
  const B = o => `margin-top:12px;width:100%;border:0;border-radius:14px;padding:12px;font-weight:800;font-size:15px;background:${o.btn || "#fff"};color:${o.btnInk || "#121212"};cursor:pointer`;
  document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("[data-ins]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const a = b.dataset.ins;
    if (a === "install" && bip) { bip.prompt(); const c = await bip.userChoice.catch(() => null); bip = null; if (c && c.outcome === "accepted") localStorage.setItem(key() + "_done", String(Date.now())); changed(); }
    else if (a === "ios") showIOS(o0(b));
    else if (a === "iosx") { const g = document.getElementById("fpios"); if (g) g.remove(); }
    else if (a === "hide") { localStorage.setItem(key() + "_hide", String(Date.now() + 3 * 864e5)); changed(); }
    else if (a === "copy") { try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copied. Paste it in your browser"; } catch (_) { prompt("Copy this link and open it in your browser:", location.href); } }
  }, true);
})();
