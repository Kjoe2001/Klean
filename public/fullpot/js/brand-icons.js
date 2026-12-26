// FULLPOT Brand Book 2.0 icon set: 64 grid, 4.5 ink stroke, round joins,
// fills only cream / red / gold. The hard ink drop is added in CSS (.bi.dp), never under 24 px.
(function () {
  var K = "#121212", C = "#FFF4E0", R = "#E5341D", G = "#FFC52E";
  var cedi = '<path d="M39.5 25.5a10 10 0 1 0 0 13" fill="none"/><path d="M32 18v28" fill="none"/>';
  var P = {
    home: '<path d="M10 30 32 11l22 19v24H10Z" fill="' + C + '"/><path d="M26 54V40h12v14" fill="' + R + '"/>',
    search: '<circle cx="28" cy="28" r="16" fill="' + C + '"/><path d="M40 40l14 14" stroke-width="7"/>',
    basket: '<path d="M8 27h48l-6 27H14Z" fill="' + C + '"/><path d="M20 27l8-15M44 27l-8-15M25 35v11M32 35v11M39 35v11"/><path d="M6 27h52" stroke-width="6"/>',
    budget: '<circle cx="32" cy="32" r="23" fill="' + G + '"/>' + cedi,
    meal: '<path d="M12 30h40v15a9 9 0 0 1-9 9H21a9 9 0 0 1-9-9Z" fill="' + C + '"/><path d="M9 30c4-12 42-12 46 0Z" fill="' + R + '"/><path d="M12 37H6M52 37h6M32 13v6"/>',
    delivery: '<rect x="6" y="15" width="22" height="19" rx="3" fill="' + G + '"/><path d="M10 41h24l7-17h9M41 24l7 24M23 48h18"/><circle cx="16" cy="48" r="7" fill="' + C + '"/><circle cx="48" cy="48" r="7" fill="' + C + '"/>',
    store: '<path d="M12 27h40v27H12Z" fill="' + C + '"/><path d="M8 27l6-15h36l6 15Z" fill="' + R + '"/><path d="M26 54V40h12v14" fill="' + G + '"/>',
    location: '<path d="M32 57S13 39 13 26a19 19 0 0 1 38 0c0 13-19 31-19 31Z" fill="' + R + '"/><circle cx="32" cy="26" r="7" fill="' + C + '"/>',
    time: '<circle cx="32" cy="33" r="22" fill="' + C + '"/><path d="M32 21v12l9 6"/>',
    wallet: '<rect x="8" y="16" width="46" height="36" rx="7" fill="' + C + '"/><path d="M38 28h18v12H38a6 6 0 0 1 0-12Z" fill="' + G + '"/><path d="M8 24h38"/>',
    bag: '<path d="M14 23h36l4 33H10Z" fill="' + G + '"/><path d="M24 23v-4a8 8 0 0 1 16 0v4"/>',
    account: '<circle cx="32" cy="22" r="11" fill="' + C + '"/><path d="M11 56a21 19 0 0 1 42 0Z" fill="' + R + '"/>',
    askai: '<path d="M14 11h36a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H31L19 53V43h-5a6 6 0 0 1-6-6V17a6 6 0 0 1 6-6Z" fill="' + C + '"/><circle cx="22" cy="27" r="3.4" fill="' + K + '" stroke="none"/><circle cx="32" cy="27" r="3.4" fill="' + K + '" stroke="none"/><circle cx="42" cy="27" r="3.4" fill="' + K + '" stroke="none"/>',
    deals: '<path d="M8 33 31 10h23v23L31 56Z" fill="' + R + '"/><circle cx="43" cy="21" r="4.5" fill="' + C + '"/>',
    momo: '<rect x="17" y="7" width="30" height="50" rx="7" fill="' + C + '"/><circle cx="32" cy="29" r="10" fill="' + G + '"/><path d="M28 48h8"/>',
    alerts: '<path d="M17 45V31a15 15 0 0 1 30 0v14l5 5H12Z" fill="' + G + '"/><path d="M27 54a5 5 0 0 0 10 0"/>',
    settings: '<path d="M10 18h44M10 32h44M10 46h44"/><circle cx="22" cy="18" r="6" fill="' + G + '"/><circle cx="42" cy="32" r="6" fill="' + R + '"/><circle cx="26" cy="46" r="6" fill="' + C + '"/>',
    rating: '<path d="M32 7l7.6 15.4 17 2.5-12.3 12 2.9 16.9L32 45.8l-15.2 8 2.9-16.9-12.3-12 17-2.5Z" fill="' + G + '"/>',
    gift: '<rect x="11" y="28" width="42" height="26" rx="3" fill="' + R + '"/><rect x="8" y="19" width="48" height="10" rx="3" fill="' + C + '"/><path d="M32 19v35M32 19c-6-11-17-7-12 0M32 19c6-11 17-7 12 0"/>',
    saved: '<path d="M32 55S8 40 8 24a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 16-24 31-24 31Z" fill="' + R + '"/>',
    call: '<path d="M19 9h8l4 13-6 4c3 7 7 11 14 14l4-6 13 4v8a6 6 0 0 1-6 6C30 50 14 34 12 15a6 6 0 0 1 7-6Z" fill="' + C + '"/>',
    receipt: '<path d="M14 7h36v50l-6-4-6 4-6-4-6 4-6-4-6 4Z" fill="' + C + '"/><path d="M22 20h20M22 29h20M22 38h12"/>',
    filter: '<path d="M8 11h48L38 32v18l-12 6V32Z" fill="' + R + '"/>',
    add: '<circle cx="32" cy="32" r="23" fill="' + G + '"/><path d="M32 21v22M21 32h22" stroke-width="5.5"/>',
    done: '<circle cx="32" cy="32" r="23" fill="' + R + '"/><path d="M21 33l8 8 15-17" stroke-width="5.5"/>',
    close: '<path d="M17 17l30 30M47 17 17 47" stroke-width="6.5"/>',
    coin: '<circle cx="32" cy="32" r="23" fill="' + G + '"/>' + cedi
  };
  function svg(n, cls) {
    var p = P[n] || P.meal;
    return '<svg class="bi ' + (cls || "") + '" viewBox="0 0 64 64" fill="none" stroke="' + K + '" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + p + "</svg>";
  }
  window.FPI = { svg: svg, names: Object.keys(P) };
})();
