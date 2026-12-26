/* Notes Bazar: winter snow.
   - Small flakes fall all the time, in three depth layers (tiny/slow ... bigger/faster).
   - A flake that meets the top edge of a card / box / header settles there and builds a soft cap.
   - A flake that meets no box falls to the bottom of the screen and builds a snow bank (up to a level).
   - Move the mouse (or drag a finger) over any snow to wipe it away.
   - The admin can switch it off for everybody (Admin > Maintenance tab). State: notes_bazar_cfg/snow
     (true = on, false = off, missing = automatic: on in Dec, Jan and Feb).
   - Personal override: add ?snow=0 to the address to switch it off in that browser (?snow=1 to undo).
   Pure canvas, no libraries. */
(function () {
  'use strict';
  var d = document, w = window;
  var DB = ((w.NB_SEC_CONFIG || {}).firebase || {}).databaseURL || 'https://notes-market-d309b-default-rtdb.firebaseio.com';

  function seasonal() { var m = new Date().getMonth(); return m === 11 || m === 0 || m === 1; }
  function personalOff() {
    try {
      var q = /[?&]snow=([01])/.exec(location.search);
      if (q) localStorage.setItem('nb_snow_me', q[1]);
      return localStorage.getItem('nb_snow_me') === '0';
    } catch (e) { return false; }
  }
  try { if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) { }
  var mePersonalOff = personalOff();

  var cv = d.createElement('canvas');
  cv.id = 'nbSnow';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:49;display:none';
  var cx = cv.getContext('2d');
  if (!cx) return;

  var W = 0, H = 0, DPR = 1, COL = 3;
  var adminState = null;          /* true / false / null (= automatic) */
  var enabled = false, running = false, rafId = 0, last = 0, started = false;
  var flakes = [], bursts = [], ledges = [], piles = new WeakMap(), styleCache = new WeakMap();
  var ground = { l: 0, r: 0, top: 0, ground: true, maxh: 30, pile: { h: new Float32Array(1) } };
  var lastScan = 0, mx = -999, my = -999, pmx = -999, pmy = -999, moved = false;
  var slow = 0, good = 0, scale = 1, wind = 0;

  function want() { return !mePersonalOff && (adminState === null ? seasonal() : adminState === true); }

  function size() {
    DPR = Math.min(w.devicePixelRatio || 1, 2);
    W = w.innerWidth; H = w.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var n = Math.ceil(W / COL), old = ground.pile.h;
    if (old.length !== n) {
      var nh = new Float32Array(n);
      for (var i = 0; i < n; i++) nh[i] = old[Math.min(old.length - 1, Math.floor(i * old.length / n))] || 0;
      ground.pile.h = nh;
    }
    ground.l = 0; ground.r = W; ground.top = H; ground.maxh = W < 700 ? 9 : 12;
  }
  function count() { return Math.round(Math.min(260, Math.max(70, W * H / 5200)) * scale); }

  var LAYERS = [
    { r0: 1.0, r1: 1.6, v0: 24, v1: 38, a: 0.7, p: 0.5 },
    { r0: 1.6, r1: 2.4, v0: 40, v1: 58, a: 0.88, p: 0.35 },
    { r0: 2.4, r1: 3.3, v0: 60, v1: 84, a: 1, p: 0.15 }
  ];
  function newFlake(fromTop) {
    var rnd = Math.random(), li = rnd < LAYERS[0].p ? 0 : (rnd < LAYERS[0].p + LAYERS[1].p ? 1 : 2), Ly = LAYERS[li];
    return {
      x: Math.random() * (W + 80) - 40, y: fromTop ? -4 - Math.random() * 30 : Math.random() * H,
      r: Ly.r0 + Math.random() * (Ly.r1 - Ly.r0), vy: Ly.v0 + Math.random() * (Ly.v1 - Ly.v0),
      ph: Math.random() * 6.28, sw: 4 + Math.random() * 10, sp: 0.5 + Math.random() * 0.9, li: li, skip: null
    };
  }

  /* ---------- which elements are "boxes" that can hold snow ---------- */
  function insideOverlay(el) { return !!(el.closest && el.closest('.fixed.inset-0, [id$="Modal"], .nbo, #nbMaint, #nbSnow')); }
  function boxInfo(el) {
    var c = styleCache.get(el);
    if (c !== undefined) return c;
    var cs = getComputedStyle(el), r = parseFloat(cs.borderTopLeftRadius) || 0, a = 0, m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor);
    if (m) { var p = m[1].split(','); a = p.length > 3 ? parseFloat(p[3]) : 1; }
    var hasBg = a > 0.35 || (cs.backgroundImage && cs.backgroundImage !== 'none');
    var hasEdge = (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') || (cs.boxShadow && cs.boxShadow !== 'none');
    c = ((hasBg || hasEdge) && cs.visibility !== 'hidden' && cs.display !== 'inline') ? { r: Math.min(r, 28) } : null;
    styleCache.set(el, c);
    return c;
  }
  function scan() {
    var out = [], els = d.querySelectorAll('div,section,article,a,li,header,nav,aside,form,label');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], rc = el.getBoundingClientRect();
      if (rc.width < 90 || rc.height < 40 || rc.top < 8 || rc.top > H - 8) continue;
      if (rc.width > W * 1.02 && rc.height > H * 0.9) continue;
      var info = boxInfo(el);
      if (!info || insideOverlay(el)) continue;
      var op = 1; try { op = parseFloat(getComputedStyle(el).opacity); } catch (e) { }
      if (op < 0.4) continue;
      var ins = Math.max(info.r, 6), n = Math.max(2, Math.floor((rc.width - ins * 2) / COL)), pr = piles.get(el);
      if (!pr || pr.h.length !== n) { pr = { h: new Float32Array(n) }; piles.set(el, pr); }
      out.push({ el: el, l: rc.left + ins, r: rc.right - ins, top: rc.top, ins: ins, pile: pr, kids: false, maxh: 6 });
    }
    for (var a = 0; a < out.length; a++) {            /* boxes that hold other boxes let some flakes through */
      for (var b = 0; b < out.length; b++) {
        if (a !== b && out[b].top > out[a].top + 10 && out[b].l >= out[a].l - 2 && out[b].r <= out[a].r + 2 && out[a].el.contains(out[b].el)) { out[a].kids = true; break; }
      }
    }
    ledges = out;
  }
  function refreshRects() {
    for (var i = 0; i < ledges.length; i++) {
      var L = ledges[i], rc = L.el.getBoundingClientRect();
      L.l = rc.left + L.ins; L.r = rc.right - L.ins; L.top = rc.top;
    }
  }
  function modalOpen() {
    var m = d.querySelector('.fixed.inset-0.z-50:not(.hidden)');
    return !!m && getComputedStyle(m).visibility !== 'hidden';
  }

  /* ---------- piles ---------- */
  function addSnow(L, x) {
    var h = L.pile.h, n = h.length, c = Math.floor((x - L.l) / COL), mh = L.maxh, gr = L.ground;
    if (c < 0 || c >= n) return false;
    if (h[c] >= mh) {
      var best = -1, bh = h[c];
      for (var k = -4; k <= 4; k++) { var j = c + k; if (j >= 0 && j < n && h[j] < bh - 0.4) { bh = h[j]; best = j; } }
      if (best < 0) return true;
      c = best;
    }
    var R = gr ? 9 : 5, amt = gr ? 8 : 6.5, sg = gr ? 30 : 9;
    for (var k2 = -R; k2 <= R; k2++) {
      var j2 = c + k2; if (j2 < 0 || j2 >= n) continue;
      h[j2] = Math.min(mh, h[j2] + amt * Math.exp(-(k2 * k2) / sg));
    }
    return true;
  }
  function settle(L) {
    var h = L.pile.h, n = h.length, rate = L.ground ? 0.1 : 0.06;
    for (var z = 1; z < n - 1; z++) {
      var m = (h[z - 1] + h[z + 1]) / 2;
      if (h[z] > m + 0.6) { var mv = (h[z] - m) * rate; h[z] -= mv; h[z - 1] += mv / 2; h[z + 1] += mv / 2; }
    }
  }
  function wipe(x, y) {
    var R = 42, all = ledges.concat([ground]);
    for (var i = 0; i < all.length; i++) {
      var L = all[i];
      if (Math.abs(y - L.top) > R + 14 + (L.ground ? 30 : 0) || x < L.l - R || x > L.r + R) continue;
      var h = L.pile.h, n = h.length;
      for (var c = 0; c < n; c++) {
        if (h[c] <= 0) continue;
        var px = L.l + c * COL + COL / 2, dx = px - x, dy = (L.top - h[c] / 2) - y, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < R) {
          if (h[c] > 0.6 && bursts.length < 70 && Math.random() < 0.16) {
            bursts.push({ x: px, y: L.top - h[c], vx: (dx / (dist + 1)) * 60 + (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 60, life: 1, r: 0.8 + Math.random() * 1.4 });
          }
          h[c] = Math.max(0, h[c] - (5 * (1 - dist / R) + 0.7));
        }
      }
    }
  }
  function onMove(e) {
    var t = e.touches && e.touches[0] ? e.touches[0] : e;
    mx = t.clientX; my = t.clientY; moved = true;
  }

  function drawPile(L) {
    var h = L.pile.h, n = h.length, any = false, i;
    for (i = 0; i < n; i++) if (h[i] > 0.2) { any = true; break; }
    if (!any) return;
    if (!L.ground && (L.top < -20 || L.top > H + 2)) return;
    settle(L);
    var pts = [], prev = 0, base = L.top + (L.ground ? 2 : 1);
    for (var c = 0; c < n; c++) {
      var v = (h[c] * 2 + (c > 0 ? h[c - 1] : 0) + (c < n - 1 ? h[c + 1] : 0)) / 4;
      pts.push(L.l + c * COL + COL / 2, L.top - v); prev = v;
    }
    cx.beginPath();
    cx.moveTo(L.l, base);
    cx.lineTo(L.l, L.top - (L.top - pts[1]) * 0.4);
    for (var q = 0; q < pts.length; q += 2) cx.lineTo(pts[q], pts[q + 1]);
    cx.lineTo(L.l + n * COL, L.top - prev * 0.4);
    cx.lineTo(L.l + n * COL, base);
    cx.closePath();
    var top = L.top - L.maxh, g = cx.createLinearGradient(0, top, 0, base);
    g.addColorStop(0, '#e9f2ff'); g.addColorStop(0.5, '#bcd7f7'); g.addColorStop(1, '#8fb9ee');
    cx.fillStyle = g; cx.fill();
    cx.beginPath();
    for (var q2 = 0; q2 < pts.length; q2 += 2) { if (q2) cx.lineTo(pts[q2], pts[q2 + 1]); else cx.moveTo(pts[q2], pts[q2 + 1]); }
    cx.lineWidth = 1.2; cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.stroke();
  }

  /* ---------- main loop ---------- */
  function frame(t) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);
    if (d.hidden) { last = t; return; }
    var dt = last ? Math.min((t - last) / 1000, 0.05) : 0.016; last = t;

    if (dt > 0.034) { slow++; good = 0; } else if (++good > 120) slow = Math.max(0, slow - 1);
    if (slow > 50) { slow = 0; scale *= 0.55; if (scale < 0.25) { halt(); return; } }

    if (t - lastScan > 450) { lastScan = t; scan(); } else refreshRects();
    var open = modalOpen(), n = count();
    while (flakes.length < n) flakes.push(newFlake(true));
    if (flakes.length > n) flakes.length = n;
    wind = Math.sin(t / 5200) * 9;

    if (moved) {
      moved = false;
      if (pmx > -900) {
        var ddx = mx - pmx, ddy = my - pmy, st = Math.min(8, Math.ceil(Math.sqrt(ddx * ddx + ddy * ddy) / 18));
        for (var s = 1; s <= st; s++) wipe(pmx + ddx * s / st, pmy + ddy * s / st);
      } else wipe(mx, my);
      pmx = mx; pmy = my;
    }

    cx.clearRect(0, 0, W, H);
    cx.shadowColor = 'rgba(40,90,170,.45)'; cx.shadowBlur = 4; cx.shadowOffsetY = -1;
    for (var i = 0; i < ledges.length; i++) drawPile(ledges[i]);
    drawPile(ground);
    cx.shadowBlur = 0; cx.shadowOffsetY = 0;

    var gh = ground.pile.h, byLayer = [[], [], []];
    for (var f = 0; f < flakes.length; f++) {
      var p = flakes[f], y0 = p.y;
      p.ph += p.sp * dt;
      p.y += p.vy * dt;
      p.x += (Math.sin(p.ph) * p.sw + wind * (0.4 + p.r / 4)) * dt;
      var landed = false;
      if (!open) {
        for (var k = 0; k < ledges.length; k++) {
          var L = ledges[k];
          if (L.top >= y0 - 1 && L.top <= p.y + 1 && p.x > L.l && p.x < L.r) {
            if (p.skip === L.el) continue;
            if (L.kids && Math.random() < 0.5) { p.skip = L.el; continue; }
            if (addSnow(L, p.x)) { landed = true; break; }
          }
        }
      }
      if (!landed && p.y >= H - 1) {                       /* nothing caught it: it lands on the ground */
        var gc = Math.floor(p.x / COL), gv = (gc >= 0 && gc < gh.length) ? gh[gc] : 0;
        if (p.y >= H - gv - 1) { if (p.x > 0 && p.x < W) addSnow(ground, p.x); landed = true; }
      }
      if (landed || p.y > H + 10 || p.x < -50 || p.x > W + 50) { flakes[f] = newFlake(true); continue; }
      byLayer[p.li].push(p);
    }
    for (var li = 0; li < 3; li++) {
      var arr = byLayer[li]; if (!arr.length) continue;
      cx.beginPath();
      for (var a = 0; a < arr.length; a++) { cx.moveTo(arr[a].x + arr[a].r + 0.9, arr[a].y); cx.arc(arr[a].x, arr[a].y, arr[a].r + 0.9, 0, 6.2832); }
      cx.fillStyle = 'rgba(255,255,255,0.55)'; cx.fill();                                   /* soft white rim: shows on dark/colored areas */
      cx.beginPath();
      for (var b = 0; b < arr.length; b++) { cx.moveTo(arr[b].x + arr[b].r, arr[b].y); cx.arc(arr[b].x, arr[b].y, arr[b].r, 0, 6.2832); }
      cx.fillStyle = 'rgba(86,140,226,' + LAYERS[li].a + ')'; cx.fill();                    /* blue core: shows on white */
    }

    for (var u = bursts.length - 1; u >= 0; u--) {
      var q2 = bursts[u];
      q2.life -= dt * 1.6; if (q2.life <= 0) { bursts.splice(u, 1); continue; }
      q2.vy += 220 * dt; q2.x += q2.vx * dt; q2.y += q2.vy * dt;
      cx.globalAlpha = q2.life; cx.fillStyle = '#fff';
      cx.beginPath(); cx.arc(q2.x, q2.y, q2.r, 0, 6.2832); cx.fill();
    }
    cx.globalAlpha = 1;
  }

  function halt() { running = false; cancelAnimationFrame(rafId); cv.style.display = 'none'; }
  function run() {
    if (running) return;
    if (!started) {
      started = true; size();
      d.body.appendChild(cv);
      w.addEventListener('resize', function () { size(); lastScan = 0; });
      w.addEventListener('mousemove', onMove, { passive: true });
      w.addEventListener('touchstart', function (e) { pmx = -999; onMove(e); }, { passive: true });
      w.addEventListener('touchmove', onMove, { passive: true });
      w.addEventListener('touchend', function () { pmx = -999; }, { passive: true });
      w.addEventListener('mouseleave', function () { pmx = -999; });
    }
    if (!flakes.length) for (var i = 0; i < Math.round(count() * 0.6); i++) flakes.push(newFlake(false));
    cv.style.display = 'block'; running = true; last = 0; rafId = requestAnimationFrame(frame);
  }
  function apply() {
    var on = want();
    if (on === running) return;
    enabled = on;
    if (!d.body) return;
    if (on) run(); else halt();
  }

  /* ---------- admin switch (read) ---------- */
  function load() {
    return fetch(DB + '/notes_bazar_cfg/snow.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : undefined; })
      .then(function (v) { if (v === undefined) return; adminState = (v === true || v === false) ? v : null; apply(); })
      .catch(function () { });
  }

  w.NBSnow = {
    seasonal: seasonal,
    state: function () { return adminState; },
    effective: function () { return adminState === null ? seasonal() : adminState === true; },
    refresh: load
  };

  function boot() {
    apply();                       /* start at once with the automatic setting ... */
    load();                        /* ... then follow the admin's switch */
    setInterval(load, 60000);
    d.addEventListener('visibilitychange', function () { if (!d.hidden) load(); });
  }
  if (d.body) boot(); else d.addEventListener('DOMContentLoaded', boot);
})();
