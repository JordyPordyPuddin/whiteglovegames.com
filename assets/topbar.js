(function () {
  var host = document.querySelector("header.wg-topbar-site, header.site");
  if (!host) return;
  var path = location.pathname || "/";
  function isCurr(href) {
    if (href === "/") return path === "/" || path === "/index.html";
    return path.indexOf(href) === 0;
  }
  var gloveSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5v-6a1.5 1.5 0 0 1 3 0V11"/><path d="M14 10.5V6.5a1.5 1.5 0 0 1 3 0V13"/><path d="M8 13l-1.6-2a1.5 1.5 0 0 0-2.3 1.9l3.1 5.6A5 5 0 0 0 11.6 21h2.9a4.5 4.5 0 0 0 4.5-4.5V10.5"/></svg>';

  host.className = "wg-topbar-site";
  host.setAttribute("role", "banner");
  host.setAttribute("data-state", "pinned");
  host.innerHTML =
    '<div class="wg-topbar-site-inner">' +
      '<a class="wg-tbs-brand" href="/" aria-label="White Glove Games — Table welcome">' +
        '<span class="wg-tbs-logo-slot" data-wg-logo-slot="animated-characters" data-wg-logo-state="poster" aria-hidden="true">' + gloveSvg + '<span class="wg-tbs-logo-tag">Logo slot</span></span>' +
        '<span class="wg-tbs-wordmark">White Glove Games</span>' +
      '</a>' +
      '<nav aria-label="Site navigation" style="flex:1 1 auto;display:flex;align-items:center">' +
        '<ul class="wg-tbs-nav">' +
          '<li><a class="wg-tbs-link" href="/"' + (isCurr("/") ? ' aria-current="page"' : '') + '>Table</a></li>' +
          '<li><button class="wg-tbs-btn" type="button" data-dd="games" aria-expanded="false" aria-haspopup="menu">Games ▾</button></li>' +
          '<li><a class="wg-tbs-link" href="/table/?game=kingmaker&mode=deckbuilder">Deck builder</a></li>' +
          '<li><a class="wg-tbs-link" href="/blog/"' + (isCurr("/blog/") ? ' aria-current="page"' : '') + '>Blog</a></li>' +
          '<li><a class="wg-tbs-link" href="/about/"' + (isCurr("/about/") ? ' aria-current="page"' : '') + '>About</a></li>' +
          '<li><button class="wg-tbs-btn" type="button" data-dd="more" aria-expanded="false" aria-haspopup="menu">More ▾</button></li>' +
        '</ul>' +
      '</nav>' +
      '<div class="wg-tbs-acct">' +
        '<button class="wg-tbs-btn wg-tbs-mobile-btn" type="button" data-dd="drawer" aria-expanded="false" aria-controls="wg-tbs-drawer">Menu</button>' +
        '<a class="wg-tbs-cta" href="/">Open Table</a>' +
      '</div>' +
    '</div>';

  var gamesDd = document.createElement("div");
  gamesDd.className = "wg-tbs-dd";
  gamesDd.hidden = true;
  gamesDd.setAttribute("role", "menu");
  gamesDd.innerHTML =
    '<div class="wg-tbs-dd-title">HedgeRow</div><div class="wg-tbs-dd-row"><a href="/table/?game=hedgerow">Play demo</a><a href="/hedgerow/rules/">Rules</a><a href="/table/?game=hedgerow&spectate=1">Spectate</a></div>' +
    '<div class="wg-tbs-dd-title">KingMaker</div><div class="wg-tbs-dd-row"><a href="/table/?game=kingmaker">Play demo</a><a href="/kingmaker/rules/">Rules</a><a href="/table/?game=kingmaker&spectate=1">Spectate</a></div>' +
    '<div class="wg-tbs-dd-title">AuroraVeil</div><div class="wg-tbs-dd-row"><a href="/table/?game=auroraveil">Play demo</a><a href="/auroraveil/rules/">Rules</a><a href="/table/?game=auroraveil&spectate=1">Spectate</a></div>';

  var moreDd = document.createElement("div");
  moreDd.className = "wg-tbs-dd";
  moreDd.hidden = true;
  moreDd.setAttribute("role", "menu");
  moreDd.innerHTML =
    '<div class="wg-tbs-dd-row"><a href="/contact/">Contact</a><a href="/press/">Press</a><a href="/privacy/">Privacy</a></div>';

  var drawer = document.createElement("div");
  drawer.className = "wg-tbs-drawer";
  drawer.id = "wg-tbs-drawer";
  drawer.hidden = true;
  drawer.innerHTML =
    '<div class="wg-tbs-dd-title">Navigation</div>' +
    '<div class="wg-tbs-dd-row">' +
      '<a href="/">Table</a><a href="/table/?game=hedgerow">HedgeRow</a><a href="/table/?game=kingmaker">KingMaker</a><a href="/table/?game=auroraveil">AuroraVeil</a>' +
      '<a href="/table/?game=kingmaker&mode=deckbuilder">Deck builder</a><a href="/blog/">Blog</a><a href="/about/">About</a><a href="/contact/">Contact</a><a href="/press/">Press</a><a href="/privacy/">Privacy</a>' +
    '</div>';

  document.body.append(gamesDd, moreDd, drawer);

  var openEl = null;
  var openBtn = null;
  function closeAll() {
    if (openEl) openEl.hidden = true;
    if (openBtn) openBtn.setAttribute("aria-expanded", "false");
    openEl = null;
    openBtn = null;
  }
  host.querySelectorAll("[data-dd]").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var kind = btn.getAttribute("data-dd");
      var target = kind === "games" ? gamesDd : kind === "more" ? moreDd : drawer;
      if (openEl === target) { closeAll(); return; }
      closeAll();
      target.hidden = false;
      if (target !== drawer) {
        var r = btn.getBoundingClientRect();
        target.style.left = Math.max(8, Math.min(window.innerWidth - target.offsetWidth - 8, r.left)) + "px";
      }
      btn.setAttribute("aria-expanded", "true");
      openEl = target;
      openBtn = btn;
    });
  });
  document.addEventListener("click", function (e) {
    if (openEl && !openEl.contains(e.target) && !host.contains(e.target)) closeAll();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAll();
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "m") {
      e.preventDefault();
      var first = host.querySelector("a, button");
      if (first) first.focus();
    }
  });
})();
