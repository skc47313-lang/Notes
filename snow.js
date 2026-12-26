/* Notes Bazar - winter snowfall (light version for low-end phones)

   What it does
   - White flakes fall on the page (one canvas, pointer-events:none, so clicks / scrolling are never blocked).
   - Snow builds up slowly (25-40 seconds) in only 3 places: on top of the hero banner, as a thin lip under the
     header, and on the ground (bottom of the screen, above the bottom bar). After a few minutes it melts away
     slowly and starts again from zero.
   - Snow is strongest over the hero, softer elsewhere, and only ~30% over reading areas (PDF lists, search results).
   - Move the mouse (or finger) over a pile to wipe a little of it away. It slowly grows back.

   Who sees it
   - Automatic from 20 December to 5 January.
   - A user can switch it on/off in Settings ("Snowfall"). The choice is remembered (localStorage: nb_snow_user).
   - ?snow=0 / ?snow=1 in the address also sets that choice.
   - The admin can switch it off for everybody (Admin > Maintenance tab). Firebase value: notes_bazar_cfg/snow
     (false = off for all, true = on for all even out of season, missing = automatic). Checked at most every 8 minutes.
   - Off automatically for: prefers-reduced-motion, Data Saver, (Lite mode is allowed but minimal).
   - Lite animation mode: only a few flakes, no piles.
   - Paused while the tab is hidden, a menu / dialog is open, or the user is typing in a field.

   No libraries, no shadowBlur (flakes are pre-drawn sprites), no periodic DOM scanning. */
(function () {
  'use strict';
  var d = document, w = window, de = d.documentElement;
  var DB = ((w.NB_SEC_CONFIG || {}).firebase || {}).databaseURL || 'https://notes-market-d309b-default-rtdb.firebaseio.com';
  var USER_KEY = 'nb_snow_user', CFG_KEY = 'nb_snow_cfg', POLL_MS = 8 * 60 * 1000;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

  /* ---------- should snow be on? ---------- */
  function inSeason() {                                   /* 20 Dec - 5 Jan */
    var n = new Date(), m = n.getMonth(), day = n.getDate();
    return (m === 11 && day >= 20) || (m === 0 && day <= 5);
  }
  var q = /[?&]snow=([01])/.exec(location.search);
  if (q) lsSet(USER_KEY, q[1]);
  if (lsGet(USER_KEY) === null && lsGet('nb_snow_me') === '0') lsSet(USER_KEY, '0');   /* old setting from an earlier version */

  var adminState = null;                                  /* true / false / null (= automatic) */
  try { var cc = JSON.parse(lsGet(CFG_KEY) || 'null'); if (cc && (cc.v === true || cc.v === false)) adminState = cc.v; } catch (e) { }

  function blocked() {                                    /* the device asks for less motion / less data */
    try { if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return true; } catch (e) { }
    var c = navigator.connection; if (c && c.saveData) return true;
    return false;
  }
  function want() {
    if (blocked() || adminState === false) return false;
    var u = lsGet(USER_KEY);
    if (u === '0') return false;
    if (u === '1') return true;
    if (adminState === true) return true;
    return inSeason();
  }
  function isLite() { return false; }   /* phones default to site Lite mode, but snow has its own on/off switch, so it stays on (weak phones get fewer flakes) */

  /* ---------- canvas ---------- */
  var cv = d.createElement('canvas');
  cv.id = 'nbSnow';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:40;display:none';
  var cx = cv.getContext('2d');
  if (!cx) return;

  var W = 0, H = 0, DPR = 1;
  var piles = [];
  function size() {
    DPR = Math.min(w.devicePixelRatio || 1, 1.5);
    W = w.innerWidth; H = w.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    makeSprites();
    for (var i = 0; i < piles.length; i++) { piles[i].grad = null; piles[i].dirty = true; }
  }

  /* ---------- flake sprites (drawn once, then copied with drawImage) ---------- */
  var BUCKETS = [1, 1.5, 2, 2.5, 3, 3.5], sprites = [];
  function makeSprites() {
    sprites = [];
    for (var i = 0; i < BUCKETS.length; i++) {
      var r = BUCKETS[i] * 1.25, R = r * 2.2, S = Math.ceil(R * 2) + 2, c = d.createElement('canvas');
      c.width = c.height = Math.ceil(S * DPR);
      var g = c.getContext('2d'); g.scale(DPR, DPR);
      var halo = g.createRadialGradient(S / 2, S / 2, r * 0.5, S / 2, S / 2, R);
      halo.addColorStop(0, 'rgba(120,165,230,0.6)'); halo.addColorStop(1, 'rgba(180,205,240,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(S / 2, S / 2, R, 0, 6.2832); g.fill();      /* soft icy-blue halo */
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(S / 2, S / 2, r, 0, 6.2832); g.fill();   /* white core */
      sprites.push({ c: c, S: S, r: r });
    }
  }

  /* ---------- flakes ---------- */
  /* three depth layers: small = slow + faint, big = a bit faster + brighter */
  var LAYERS = [
    { r0: 1.0, r1: 1.7, v0: 25, v1: 32, a0: 0.35, a1: 0.5, p: 0.45 },
    { r0: 1.7, r1: 2.6, v0: 32, v1: 43, a0: 0.5, a1: 0.7, p: 0.35 },
    { r0: 2.6, r1: 3.5, v0: 43, v1: 55, a0: 0.7, a1: 0.9, p: 0.2 }
  ];
  var flakes = [], scale = 1;
  function newFlake(anywhere) {
    var rn = Math.random(), li = rn < LAYERS[0].p ? 0 : (rn < LAYERS[0].p + LAYERS[1].p ? 1 : 2), L = LAYERS[li];
    var r = L.r0 + Math.random() * (L.r1 - L.r0), b = 0;
    for (var i = 0; i < BUCKETS.length; i++) if (Math.abs(BUCKETS[i] - r) < Math.abs(BUCKETS[b] - r)) b = i;
    return {
      bx: Math.random() * (W + 60) - 30, y: anywhere ? Math.random() * H : -8 - Math.random() * 40,
      r: r, b: b, vy: L.v0 + Math.random() * (L.v1 - L.v0), a: L.a0 + Math.random() * (L.a1 - L.a0),
      ph: Math.random() * 6.28, fq: 1.0 + Math.random() * 1.4, sw: 8 + Math.random() * 12, m: 0.6, x: 0
    };
  }
  function maxFlakes() {
    var n = W < 768 ? 40 : 80, hc = navigator.hardwareConcurrency;
    if (hc && hc <= 4) n = Math.min(n, 25);
    if (isLite()) n = Math.min(n, 20);
    return Math.max(10, Math.round(n * scale));
  }

  /* ---------- the page elements we care about (looked up on load / resize / route change, never by a timer) ---------- */
  var heroEl = null, headEl = null, navEl = null, denseEls = [], heroRad = 20;
  var DENSE_IDS = ['homeTrendingSection', 'homeLatestSection', 'homeResults', 'notesGrid', 'booksGrid', 'pyqGrid'];
  function resolve() {
    heroEl = d.getElementById('heroSlider'); headEl = d.getElementById('nbHeader'); navEl = d.getElementById('nbBottomNav');
    denseEls = [];
    for (var i = 0; i < DENSE_IDS.length; i++) { var e = d.getElementById(DENSE_IDS[i]); if (e) denseEls.push(e); }
    heroRad = 20;
    if (heroEl) { try { heroRad = Math.min(30, parseFloat(getComputedStyle(heroEl).borderTopLeftRadius) || 20); } catch (e) { } }
  }

  /* ---------- piles (hero top / under header / ground) ---------- */
  var STEP = 6, NMAX = 700;
  function mkProfile(seed) {                         /* smooth, gentle unevenness 0.5 .. 1 */
    var a = new Float32Array(NMAX), s1 = seed * 1.7, s2 = seed * 3.1, s3 = seed * 5.3;
    for (var i = 0; i < NMAX; i++) {
      var v = 0.5 * Math.sin(i * 0.17 + s1) + 0.3 * Math.sin(i * 0.06 + s2) + 0.2 * Math.sin(i * 0.41 + s3);
      a[i] = Math.max(0.5, Math.min(1, 0.76 + 0.24 * v));
    }
    return a;
  }
  function mkWipe() { var a = new Float32Array(NMAX); for (var i = 0; i < NMAX; i++) a[i] = 1; return a; }
  function mkPile(id, type, max, maxS, build, hold, melt, rest, off, seed) {
    return { id: id, type: type, max: max, maxS: maxS, build: build, hold: hold, melt: melt, rest: rest, off: off,
      prof: mkProfile(seed), m: mkWipe(), dirty: true, path: null, grad: null, g: null, lastBuild: 0, fill: 0, wiped: false };
  }
  piles = [
    mkPile('hero', 'rise', 9, 7, 30, 150, 90, 10, 0, 1),     /* top of the hero banner */
    mkPile('head', 'hang', 7, 5, 25, 160, 80, 12, 4, 7),     /* thin lip under the header */
    mkPile('ground', 'rise', 14, 12, 40, 180, 100, 15, 9, 13) /* bottom of the screen */
  ];
  function smooth(x) { x = x < 0 ? 0 : (x > 1 ? 1 : x); return x * x * (3 - 2 * x); }
  function fillAt(p, t) {                             /* 0 -> 1 slowly, stays, melts slowly, rests, repeats */
    var cyc = p.build + p.hold + p.melt + p.rest, a = (t + p.off) % cyc;
    if (a < p.build) return smooth(a / p.build);
    a -= p.build; if (a < p.hold) return 1;
    a -= p.hold; if (a < p.melt) return 1 - smooth(a / p.melt);
    return 0;
  }
  function maxOf(p) { return W < 768 ? p.maxS : p.max; }

  /* where is each pile right now (screen coordinates) */
  var hdrBottom = 0, groundY = 0, heroRect = null, denseRects = [];
  function readLayout() {
    var rc;
    hdrBottom = 0;
    if (headEl) { rc = headEl.getBoundingClientRect(); if (rc.height > 0 && rc.bottom > 0 && rc.bottom < 220) hdrBottom = rc.bottom; }
    groundY = H;
    if (navEl) { rc = navEl.getBoundingClientRect(); if (rc.height > 0 && rc.top > H * 0.5 && rc.top < H) groundY = rc.top; }   /* sit above a bottom bar, never on it */
    heroRect = null;
    if (heroEl) { rc = heroEl.getBoundingClientRect(); if (rc.width > 200 && rc.height > 60 && rc.top < H - 20 && rc.bottom > hdrBottom + 20) heroRect = rc; }
    denseRects.length = 0;
    for (var i = 0; i < denseEls.length; i++) { rc = denseEls[i].getBoundingClientRect(); if (rc.width > 50 && rc.height > 30 && rc.bottom > 0 && rc.top < H) denseRects.push(rc); }
    piles[0].g = (heroRect && heroRect.top >= hdrBottom - 1) ? { x0: heroRect.left + heroRad, x1: heroRect.right - heroRad, y: heroRect.top, taper: 32 } : null;
    piles[1].g = hdrBottom > 20 ? { x0: 0, x1: W, y: hdrBottom, taper: 0 } : null;
    piles[2].g = { x0: 0, x1: W, y: groundY, taper: 0 };
  }

  function buildPath(p, f) {
    var g = p.g, wd = g.x1 - g.x0, n = Math.max(2, Math.ceil(wd / STEP) + 1), hx = [], hy = [], mx = maxOf(p), i;
    if (wd < 30) return null;
    for (i = 0; i < n; i++) {
      var px = Math.min(i * STEP, wd), h = mx * f * p.prof[i % NMAX] * p.m[i % NMAX];
      if (g.taper) h *= smooth(Math.min(px, wd - px) / g.taper);          /* round the two ends so card corners are never cut */
      hx.push(px); hy.push(h);
    }
    var path = new Path2D(), sg = p.type === 'rise' ? -1 : 1, mid;
    if (p.type === 'rise') {
      path.moveTo(0, 1); path.lineTo(0, sg * hy[0]);
      for (i = 1; i < n; i++) { mid = (hx[i - 1] + hx[i]) / 2; path.quadraticCurveTo(hx[i - 1], sg * hy[i - 1], mid, sg * (hy[i - 1] + hy[i]) / 2); }
      path.lineTo(hx[n - 1], sg * hy[n - 1]); path.lineTo(wd, 1); path.closePath();
    } else {                                                                /* hanging lip under the header: flat top, soft bottom edge */
      path.moveTo(0, -1); path.lineTo(wd, -1); path.lineTo(wd, hy[n - 1]);
      for (i = n - 2; i >= 0; i--) { mid = (hx[i + 1] + hx[i]) / 2; path.quadraticCurveTo(hx[i + 1], hy[i + 1], mid, (hy[i + 1] + hy[i]) / 2); }
      path.lineTo(0, hy[0]); path.closePath();
    }
    return path;
  }
  function gradFor(p) {                                                     /* made once, reused every frame */
    var mx = maxOf(p), gr = p.type === 'rise' ? cx.createLinearGradient(0, -mx, 0, 1) : cx.createLinearGradient(0, -1, 0, mx);
    gr.addColorStop(0, 'rgba(244,249,255,0.75)'); gr.addColorStop(1, 'rgba(150,184,230,0.85)');   /* white top, icy-blue base so it shows on white pages too */
    return gr;
  }
  function drawPile(p, now, fillV) {
    if (!p.g || fillV < 0.02) return;
    if ((p.dirty || Math.abs(fillV - p.fill) > 0.012) && (p.dirty || now - p.lastBuild > 180)) {   /* rebuild the shape only ~5x a second */
      p.path = buildPath(p, fillV); p.fill = fillV; p.dirty = false; p.lastBuild = now;
      if (!p.grad) p.grad = gradFor(p);
    }
    if (!p.path) return;
    cx.save();
    if (p.id === 'hero') { cx.beginPath(); cx.rect(0, hdrBottom, W, H); cx.clip(); }   /* never draw over the header */
    cx.translate(p.g.x0, p.g.y);
    cx.fillStyle = p.grad; cx.fill(p.path);
    cx.restore();
  }

  /* wipe a little snow where the pointer moves; it grows back slowly */
  var px0 = -999, py0 = -999, pmoved = false;
  function onMove(e) { var t = e.touches && e.touches[0] ? e.touches[0] : e; px0 = t.clientX; py0 = t.clientY; pmoved = true; }
  function wipeAt(x, y) {
    for (var k = 0; k < piles.length; k++) {
      var p = piles[k], g = p.g; if (!g) continue;
      if (Math.abs(y - g.y) > maxOf(p) + 30 || x < g.x0 - 30 || x > g.x1 + 30) continue;
      var n = Math.ceil((g.x1 - g.x0) / STEP) + 1;
      for (var i = 0; i < n; i++) { var xx = g.x0 + i * STEP; if (Math.abs(xx - x) < 34) { p.m[i] = Math.max(0, p.m[i] - 0.3); p.dirty = true; p.wiped = true; } }
    }
  }

  /* ---------- main loop ---------- */
  var running = false, rafId = 0, last = 0, activeT = 0, slow = 0, wind = 0;
  function frame(t) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);
    var dt = last ? Math.min((t - last) / 1000, 0.05) : 0.016; last = t;
    activeT += dt;
    if (dt > 0.04) { if (++slow > 60) { slow = 0; scale = Math.max(0.4, scale * 0.7); } } else if (slow > 0) slow--;   /* very slow phone: fewer flakes */

    readLayout();
    var lite = isLite(), nF = maxFlakes();
    while (flakes.length < nF) flakes.push(newFlake(false));
    if (flakes.length > nF) flakes.length = nF;
    wind = Math.sin(activeT / 9) * 5;                                   /* slight drift */

    if (pmoved) { pmoved = false; wipeAt(px0, py0); }
    cx.clearRect(0, 0, W, H);

    var heroP = piles[0], heroF = 0;
    if (!lite) {
      for (var k = 0; k < piles.length; k++) {
        var p = piles[k], f = fillAt(p, activeT);
        if (p.wiped) {                                                   /* wiped snow slowly grows back */
          var all = true, nn = Math.ceil(W / STEP) + 2;
          for (var i = 0; i < nn; i++) { if (p.m[i] < 1) { p.m[i] = Math.min(1, p.m[i] + dt * 0.012); all = false; } }
          p.dirty = true; if (all) p.wiped = false;
        }
        if (k === 0) heroF = f;
        drawPile(p, t, f);
      }
    }

    for (var j = 0; j < flakes.length; j++) {
      var s = flakes[j], y0 = s.y;
      s.y += s.vy * dt;
      s.bx += wind * (0.4 + s.r / 4) * dt;
      s.ph += s.fq * dt;
      s.x = s.bx + Math.sin(s.ph) * s.sw;
      var gone = s.y > H + 6 || s.bx < -60 || s.bx > W + 60;
      if (!gone && !lite) {
        if (s.y >= groundY - 1 && piles[2].g) gone = true;               /* lands on the ground */
        else if (heroF > 0.08 && heroP.g && y0 < heroP.g.y && s.y >= heroP.g.y && s.x > heroP.g.x0 && s.x < heroP.g.x1 && Math.random() < 0.2) gone = true;   /* some land on the hero */
      }
      if (gone) { flakes[j] = newFlake(false); continue; }
      /* strongest over the hero, faint over reading areas */
      var tgt = 0.85, X = s.x, Y = s.y;
      if (heroRect && X > heroRect.left && X < heroRect.right && Y > heroRect.top && Y < heroRect.bottom) tgt = 1;
      else for (var z = 0; z < denseRects.length; z++) { var dr = denseRects[z]; if (X > dr.left && X < dr.right && Y > dr.top && Y < dr.bottom) { tgt = 0.3; break; } }
      s.m += (tgt - s.m) * Math.min(1, dt * 5);
      var sp = sprites[s.b], sz = sp.S * (s.r * 1.25 / sp.r);
      cx.globalAlpha = s.a * s.m;
      cx.drawImage(sp.c, X - sz / 2, Y - sz / 2, sz, sz);
    }
    cx.globalAlpha = 1;
  }

  /* ---------- start / stop ---------- */
  var started = false;
  function startRun() {
    if (running) return;
    if (!started) { started = true; size(); resolve(); d.body.appendChild(cv); }
    if (!flakes.length) for (var i = 0; i < Math.round(maxFlakes() * 0.7); i++) flakes.push(newFlake(true));
    cv.style.display = 'block'; running = true; last = 0; rafId = requestAnimationFrame(frame);
  }
  function stopRun() { running = false; cancelAnimationFrame(rafId); cv.style.display = 'none'; }

  function typing() {
    var a = d.activeElement, t = a && a.tagName;
    return !!a && (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || a.isContentEditable === true);
  }
  function menuOpen() { return !!d.querySelector('.fixed.inset-0.z-50:not(.hidden), .nbo.open'); }
  function check() {                                                       /* decides if the animation should run right now */
    var go = !!d.body && want() && !d.hidden && !typing() && !menuOpen();
    if (go && !running) startRun(); else if (!go && running) stopRun();
  }

  /* ---------- Settings toggle (button id="togSnow", hint id="togSnowHint") ---------- */
  function syncUI() {
    var b = d.getElementById('togSnow'); if (!b) return;
    b.setAttribute('aria-checked', want() ? 'true' : 'false');
    var off = adminState === false || blocked();
    b.disabled = off; b.style.opacity = off ? '.5' : '';
    var h = d.getElementById('togSnowHint');
    if (h) h.textContent = adminState === false ? 'Snowfall is paused by the site admin.' : (blocked() ? 'Off because your device asks for less motion or data saving.' : 'Falling snow on the home screen. Your choice is remembered.');
  }
  function toggle() {
    var next = !want();
    lsSet(USER_KEY, next ? '1' : '0');
    check(); syncUI();
    return next;
  }

  /* ---------- admin kill-switch (read at most every 8 minutes, cached) ---------- */
  function load(force) {
    var c = null; try { c = JSON.parse(lsGet(CFG_KEY) || 'null'); } catch (e) { }
    if (!force && c && Date.now() - c.t < POLL_MS) return Promise.resolve();
    return fetch(DB + '/notes_bazar_cfg/snow.json')
      .then(function (r) { return r.ok ? r.json() : undefined; })
      .then(function (v) {
        if (v === undefined) return;
        adminState = (v === true || v === false) ? v : null;
        lsSet(CFG_KEY, JSON.stringify({ v: adminState, t: Date.now() }));
        check(); syncUI();
      })
      .catch(function () { });
  }

  w.NBSnow = {
    seasonal: inSeason,
    state: function () { return adminState; },
    effective: want,
    refresh: function () { return load(true); },
    toggle: toggle,
    sync: syncUI
  };

  function boot() {
    resolve(); size(); check(); syncUI(); load(false);
    setInterval(check, 500);
    setInterval(function () { load(false); }, POLL_MS);
    var rt = 0;
    function later() { clearTimeout(rt); rt = setTimeout(function () { resolve(); if (started) size(); syncUI(); }, 250); }
    w.addEventListener('resize', later);
    w.addEventListener('hashchange', later);
    w.addEventListener('popstate', later);
    w.addEventListener('load', later);
    d.addEventListener('click', later, true);                               /* the app changes pages on click */
    d.addEventListener('visibilitychange', check);
    d.addEventListener('focusin', check);
    d.addEventListener('focusout', function () { setTimeout(check, 50); });
    w.addEventListener('mousemove', onMove, { passive: true });
    w.addEventListener('touchstart', onMove, { passive: true });
    w.addEventListener('touchmove', onMove, { passive: true });
  }
  if (d.body) boot(); else d.addEventListener('DOMContentLoaded', boot);
})();
