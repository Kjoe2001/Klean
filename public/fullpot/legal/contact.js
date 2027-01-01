// Fills in FULLPOT's support contact from the live settings, so the legal pages never go out of date.
(function () {
  var el = document.getElementById("contact");
  if (!el || !window.fetch) return;
  fetch("/api/fullpot/catalog").then(function (r) { return r.json(); }).then(function (d) {
    var c = (d && d.contact) || {}, parts = [];
    var t = function (s) { return String(s).replace(/[<>&"]/g, ""); };
    if (c.email) parts.push('Email <a href="mailto:' + t(c.email) + '">' + t(c.email) + "</a>");
    if (c.phone) parts.push('Call <a href="tel:' + t(c.phone).replace(/\s/g, "") + '">' + t(c.phone) + "</a>");
    if (c.whatsapp) parts.push('WhatsApp <a href="https://wa.me/' + t(c.whatsapp).replace(/\D/g, "").replace(/^0/, "233") + '" rel="noopener">' + t(c.whatsapp) + "</a>");
    if (parts.length) el.innerHTML = parts.join(" · ") + (c.hours ? '<br><span class="mut">' + t(c.hours) + "</span>" : "") + '<br><span class="mut">Or, in the app, go to Account → Help and support.</span>';
  }).catch(function () {});
})();
