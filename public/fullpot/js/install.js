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
  const I = window.FPInstall = { onchange: null, app: "FullPot" };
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
    const bg = o.bg || "#0F4D33", icon = o.icon || "img/icon-192.png";
    let steps, btn = "";
    if (INAPP) { steps = `This page is open inside another app. To install, open it in ${IOS ? "Safari" : "Chrome"}: tap <b>⋯</b> or <b>⋮</b> and choose <b>Open in ${IOS ? "Safari" : "browser"}</b>.`; btn = `<button data-ins="copy" style="${B(o)}">Copy link</button>`; }
    else if (bip) { steps = "Put it on your home screen. It opens full screen, like any app."; btn = `<button data-ins="install" style="${B(o)}">Install app</button>`; }
    else if (IOS) steps = IOS_OTHER ? `Tap the Share button <b>⬆︎</b> next to the address bar, then <b>Add to Home Screen</b>.` : `Tap the Share button <b>⬆︎</b> at the bottom of Safari, scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.`;
    else if (SAMSUNG) steps = `Tap the menu <b>≡</b> at the bottom, then <b>Add page to</b> → <b>Home screen</b>.`;
    else if (ANDROID) steps = `Tap the menu <b>⋮</b> at the top right, then <b>Install app</b> or <b>Add to Home screen</b>.`;
    else steps = `In Chrome or Edge, click the install icon <b>⊕</b> at the right of the address bar. On a phone, open this page and add it to your home screen.`;
    const close = where === "top" ? `<button data-ins="hide" aria-label="Not now" style="position:absolute;right:8px;top:6px;border:0;background:none;color:inherit;font-size:22px;font-weight:900;opacity:.75;cursor:pointer">×</button>` : "";
    return `<div class="fpi" style="position:relative;margin:${o.margin || "14px 0"};padding:14px 16px;border-radius:18px;background:${bg};color:#fff;font-weight:600;line-height:1.35">${close}
      <div style="display:flex;gap:12px;align-items:center;padding-right:18px"><img src="${icon}" alt="" style="width:50px;height:50px;border-radius:12px;flex:none">
      <div><b style="font-size:16px">Install ${I.app}</b><div style="font-size:13px;margin-top:3px;opacity:.92">${steps}</div></div></div>${btn}</div>`;
  };
  const B = o => `margin-top:12px;width:100%;border:0;border-radius:14px;padding:12px;font-weight:800;font-size:15px;background:${o.btn || "#fff"};color:${o.btnInk || "#121212"};cursor:pointer`;
  document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("[data-ins]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const a = b.dataset.ins;
    if (a === "install" && bip) { bip.prompt(); const c = await bip.userChoice.catch(() => null); bip = null; if (c && c.outcome === "accepted") localStorage.setItem(key() + "_done", String(Date.now())); changed(); }
    else if (a === "hide") { localStorage.setItem(key() + "_hide", String(Date.now() + 3 * 864e5)); changed(); }
    else if (a === "copy") { try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copied. Paste it in your browser"; } catch (_) { prompt("Copy this link and open it in your browser:", location.href); } }
  }, true);
})();
