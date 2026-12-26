/* FullPot Riders: live trip map (Leaflet + OpenStreetMap tiles + OSRM road route via /api/fullpot/rider/route).
   One map instance lives for the whole session; rider.js moves it into #mapslot after each render. */
(function () {
  "use strict";
  const TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  let map, el, meMk, accCircle, routeCase, routeLine, pinLayer, destMk;
  let ctx = null, me = null, shown = null, heading = null, follow = true, raf = 0, pendFollow = false, legStart = null;
  let route = null, routeFrom = null, lastRouteAt = 0, routing = false, cum = [], stepIdx = [], curIdx = 0, offCount = 0, lastFixAt = 0;

  const R = 6371000, rad = Math.PI / 180;
  function dist(a, b) { const dl = (b[0] - a[0]) * rad, dg = (b[1] - a[1]) * rad; const x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  function bearing(a, b) { const y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad), x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad); return (Math.atan2(y, x) / rad + 360) % 360; }
  const fmtD = m => m < 1000 ? Math.max(10, Math.round(m / 10) * 10) + " m" : (m / 1000).toFixed(m < 10000 ? 1 : 0) + " km";
  const fmtT = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min"; };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function ensure() {
    if (map) return;
    el = document.createElement("div"); el.className = "lmap";
    map = L.map(el, { zoomControl: false, attributionControl: true, zoomSnap: 0.25, inertia: true, fadeAnimation: true, zoomAnimation: true }).setView([5.6, -0.19], 13);
    map.attributionControl.setPrefix(false);
    L.tileLayer(TILE, { maxZoom: 19, keepBuffer: 4, updateWhenIdle: false, crossOrigin: false, attribution: "© OpenStreetMap contributors" }).addTo(map);
    pinLayer = L.layerGroup().addTo(map);
    routeCase = L.polyline([], { color: "#fff", weight: 11, opacity: 0.95, lineJoin: "round", lineCap: "round", interactive: false }).addTo(map);
    routeLine = L.polyline([], { color: "#E5341D", weight: 6, opacity: 1, lineJoin: "round", lineCap: "round", interactive: false }).addTo(map);
    meMk = L.marker([5.6, -0.19], { icon: L.divIcon({ className: "", html: '<div class="mewrap"><div class="merot"><i></i></div><b></b></div>', iconSize: [44, 44], iconAnchor: [22, 22] }), interactive: false, zIndexOffset: 1000 });
    accCircle = L.circle([5.6, -0.19], { radius: 10, color: "#1a73e8", weight: 0, fillOpacity: 0.12, interactive: false });
    map.on("dragstart", () => { follow = false; pendFollow = false; ui(); });
    map.on("zoomstart", e => { if (e && e.originalEvent) follow = false; });
  }

  const pinIcon = (cls, txt) => L.divIcon({ className: "", html: `<div class="rpin ${cls}"><span><em>${esc(txt)}</em></span></div>`, iconSize: [34, 42], iconAnchor: [17, 40] });

  function drawPins() {
    pinLayer.clearLayers();
    ctx.stops.forEach(s => {
      const m = L.marker([s.lat, s.lng], { icon: pinIcon(s.kind + (s.done ? " done" : "") + (s.dest ? " dest" : ""), s.kind === "cust" ? "🏠" : s.n), zIndexOffset: s.dest ? 500 : 0 });
      m.bindTooltip(esc(s.label) + (s.approx ? " (approximate)" : ""), { direction: "top", offset: [0, -38], permanent: !!s.dest, className: "rtip" });
      pinLayer.addLayer(m);
    });
  }

  function fitAll() {
    const pts = ctx.stops.map(s => [s.lat, s.lng]);
    if (me) pts.push(me);
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { animate: false, maxZoom: 16, paddingTopLeft: [30, 96], paddingBottomRight: [70, 60] });
    else if (pts.length) map.setView(pts[0], 15, { animate: false });
  }

  /* ----- road route ----- */
  async function getRoute(force) {
    if (!ctx || !ctx.dest || routing) return;
    const from = me || ctx.from;
    if (!from) return;
    if (!force && route && Date.now() - lastRouteAt < 12000) return;
    routing = true;
    const key = ctx.key;
    try {
      const r = await fetch(`/api/fullpot/rider/route?from=${from[0].toFixed(5)},${from[1].toFixed(5)}&to=${ctx.dest[0].toFixed(5)},${ctx.dest[1].toFixed(5)}`, { credentials: "same-origin" });
      const d = await r.json();
      if (!ctx || ctx.key !== key) return;
      if (d.route && d.route.line && d.route.line.length > 1) {
        route = d.route; routeFrom = from; lastRouteAt = Date.now(); offCount = 0;
        cum = [0]; for (let i = 1; i < route.line.length; i++) cum.push(cum[i - 1] + dist(route.line[i - 1], route.line[i]));
        stepIdx = route.steps.map(s => nearestIdx(s.loc, 0, route.line.length));
        curIdx = 0; progress();
      } else if (!route) {
        route = null; routeCase.setLatLngs([from, ctx.dest]); routeLine.setLatLngs([from, ctx.dest]); routeLine.setStyle({ dashArray: "2 10" }); ui();
      }
    } catch (e) { /* keep the old route; try again on the next fix */ }
    finally { routing = false; }
  }
  function nearestIdx(p, a, b) {
    let best = a, bd = Infinity;
    for (let i = Math.max(0, a); i < Math.min(route.line.length, b); i++) { const d = (route.line[i][0] - p[0]) ** 2 + ((route.line[i][1] - p[1]) * Math.cos(p[0] * rad)) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  // Snap to the route, trim the part already ridden, re-plan when off route.
  function progress() {
    if (!route) { ui(); return; }
    routeLine.setStyle({ dashArray: null });
    if (me) {
      let i = nearestIdx(me, curIdx - 5, curIdx + 80);
      if (dist(me, route.line[i]) > 60) i = nearestIdx(me, 0, route.line.length);
      curIdx = i;
      const off = dist(me, route.line[i]);
      offCount = off > 45 ? offCount + 1 : 0;
      if (offCount >= 2 && Date.now() - lastRouteAt > 8000) getRoute(true);
      const rest = [me].concat(route.line.slice(i + 1));
      routeCase.setLatLngs(rest); routeLine.setLatLngs(rest);
    } else { routeCase.setLatLngs(route.line); routeLine.setLatLngs(route.line); }
    ui();
  }

  /* ----- turn-by-turn text ----- */
  function say(s) {
    const n = s.n ? " onto " + s.n : "", m = s.m || "";
    switch (s.t) {
      case "depart": return "Head off" + (s.n ? " on " + s.n : "");
      case "arrive": return "Arrive at " + (ctx.destLabel || "destination");
      case "roundabout": case "rotary": case "roundabout turn": return "At the roundabout, take exit " + (s.e || 1) + n;
      case "exit roundabout": case "exit rotary": return "Leave the roundabout" + n;
      case "merge": return "Merge" + n;
      case "fork": return "Keep " + (/left/.test(m) ? "left" : "right") + n;
      case "new name": case "continue": return (m && m !== "straight" ? "Continue " + m : "Continue") + n;
      default: return m === "uturn" ? "Make a U-turn" + n : m === "straight" ? "Go straight" + n : "Turn " + m + n;
    }
  }
  const arrow = s => {
    if (!s) return "↑";
    if (s.t === "arrive") return "🏁";
    if (/roundabout|rotary/.test(s.t)) return "⟳";
    return { left: "↰", right: "↱", "sharp left": "↰", "sharp right": "↱", "slight left": "↖", "slight right": "↗", uturn: "↶", straight: "↑" }[s.m] || "↑";
  };

  function ui() {
    const b = document.getElementById("navb"), rc = document.getElementById("recenter");
    if (rc) rc.classList.toggle("on", !follow && !!me);
    if (rc) rc.style.display = me ? "flex" : "none";
    if (!b || !ctx) return;
    const left = document.getElementById("nav_left");
    if (!me && !route) { b.innerHTML = `<div class="nb_ic">📍</div><div class="nb_tx"><b>Finding your GPS…</b><small>Allow location and stand outside for a better signal.</small></div>`; if (left) left.textContent = ""; return; }
    const dd = me ? dist(me, ctx.dest) : null;
    if (dd != null && dd < 45) { b.innerHTML = `<div class="nb_ic">🏁</div><div class="nb_tx"><b>You've arrived</b><small>${esc(ctx.destLabel)}</small></div>`; b.classList.add("arr"); if (left) left.textContent = "Here"; return; }
    b.classList.remove("arr");
    if (!route) { b.innerHTML = `<div class="nb_ic">↑</div><div class="nb_tx"><b>${dd != null ? fmtD(dd) + " to " + esc(ctx.destLabel) : esc(ctx.destLabel)}</b><small>Road route unavailable. Follow the line or use Google Maps.</small></div>`; return; }
    let k = stepIdx.findIndex((si, j) => j > 0 && si > curIdx + 1);
    if (k < 0) k = route.steps.length - 1;
    const s = route.steps[k], toTurn = Math.max(0, cum[stepIdx[k]] - cum[curIdx]);
    const restM = Math.max(0, cum[cum.length - 1] - cum[curIdx]), restS = route.secs * (route.dist ? restM / route.dist : 1);
    const nx = route.steps[k + 1];
    b.innerHTML = `<div class="nb_ic">${arrow(s)}</div><div class="nb_tx"><b>${fmtD(toTurn)}</b><span>${esc(say(s))}</span>${nx && nx.t !== "arrive" && toTurn < 250 ? `<small>Then ${esc(say(nx).charAt(0).toLowerCase()+say(nx).slice(1))}</small>` : ""}</div>`;
    if (left) left.textContent = fmtD(restM) + " · " + fmtT(restS);
  }

  /* ----- smooth rider marker ----- */
  function animateTo(target, ms) {
    cancelAnimationFrame(raf);
    const from = shown || target, t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      shown = [from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e];
      meMk.setLatLng(shown); accCircle.setLatLng(shown);
      if (follow && map && el.isConnected) map.setView(shown, map.getZoom(), { animate: false });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function setHeading(h) {
    const r = meMk.getElement() && meMk.getElement().querySelector(".merot");
    if (!r) return;
    if (h == null) { r.style.opacity = "0"; return; }
    r.style.opacity = "1"; r.style.transform = `rotate(${h}deg)`;
  }

  window.RMAP = {
    attach(slot, c) {
      ensure();
      if (el.parentNode !== slot) { slot.appendChild(el); setTimeout(() => map.invalidateSize({ pan: false }), 0); }
      if (!ctx || ctx.key !== c.key) {
        ctx = c; route = null; cum = []; stepIdx = []; curIdx = 0;
        routeCase.setLatLngs([]); routeLine.setLatLngs([]);
        drawPins();
        // Start each leg with the whole route in view; follow the rider once they start moving.
        follow = false; pendFollow = true; legStart = me; fitAll();
        getRoute(true);
      } else if (c.dest && (c.dest[0] !== ctx.dest[0] || c.dest[1] !== ctx.dest[1])) { ctx = c; drawPins(); getRoute(true); }
      if (me && !map.hasLayer(meMk)) { meMk.addTo(map); accCircle.addTo(map); setHeading(heading); }
      ui();
    },
    pos(c) {
      const p = [c.latitude, c.longitude], prev = me;
      me = p; lastFixAt = Date.now();
      if (c.heading != null && !isNaN(c.heading) && (c.speed || 0) > 1) heading = c.heading;
      else if (prev && dist(prev, p) > 8) heading = bearing(prev, p);
      if (!map) return;
      if (!map.hasLayer(meMk)) { meMk.addTo(map); accCircle.addTo(map); shown = p; meMk.setLatLng(p); if (ctx && pendFollow) fitAll(); }
      if (!legStart) legStart = p;
      if (pendFollow && dist(legStart, p) > 25) { pendFollow = false; follow = true; map.flyTo(p, 17, { duration: 0.8 }); }
      accCircle.setRadius(Math.min(c.accuracy || 10, 80));
      setHeading(heading);
      animateTo(p, prev ? 900 : 1);
      if (ctx) { if (!route && !routing) getRoute(true); else progress(); }
    },
    recenter() { follow = true; pendFollow = false; if (me) map.flyTo(me, Math.max(map.getZoom(), 17), { duration: 0.6 }); else if (ctx) fitAll(); ui(); },
    overview() { follow = false; pendFollow = false; if (ctx) fitAll(); ui(); },
    resize() { if (map) setTimeout(() => map.invalidateSize({ pan: false }), 60); },
    clear() { ctx = null; route = null; },
    hasFix: () => !!me && Date.now() - lastFixAt < 60000,
  };
})();
