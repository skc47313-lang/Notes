/* Notes Bazar - admin login protection (no Cloud Functions needed).
 *  1. Wrong-login limit: 3 wrong admin logins per device per day. Correct login = unlimited. Next day it resets.
 *  2. Login devices: every admin login is recorded (device, time, last seen). The admin can log any other device out
 *     and clear the history (page: Admin > Login Devices).
 *  3. Auto log-out: if the admin leaves the site (switches app, goes Back, closes the tab) and does not return
 *     within 1 minute, the admin is logged out on that device.
 *
 * HONEST LIMITS (also shown in the admin page):
 *  - Counters and device checks run in the browser. A person who clears site data resets the wrong-login counter on THEIR
 *    device; Firebase Authentication still applies its own server-side throttling to wrong passwords.
 *  - "Log out this device" signs the other browser out of the dashboard within ~15 seconds. Without Admin SDK / Cloud Functions
 *    the old Firebase token itself cannot be cancelled; it expires on its own (about 1 hour). Change the admin password
 *    if a device was stolen. */
(function (root) {
  'use strict';
  var MIN = 60000, DAY_KEY = 'nbag_fail', MAX_FAIL = 3, AWAY_MS = 60000, BEAT_MS = 15000, LIVE_MS = 75000;

  /* ---------- pure helpers (unit tested) ---------- */
  function dayKey(now) { var d = new Date(now); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function readFail(st, now) {
    var best = 0, today = dayKey(now);
    [st.get(DAY_KEY), st.getCookie && st.getCookie(DAY_KEY)].forEach(function (raw) {
      try { var v = typeof raw === 'string' ? JSON.parse(raw) : raw; if (v && v.d === today && v.n > best) best = v.n | 0; } catch (e) {}
    });
    return best;
  }
  function limitState(st, now) { var n = readFail(st, now); return { n: n, blocked: n >= MAX_FAIL, left: Math.max(0, MAX_FAIL - n) }; }
  function addFail(st, now) { var v = JSON.stringify({ d: dayKey(now), n: readFail(st, now) + 1 }); st.set(DAY_KEY, v); st.setCookie && st.setCookie(DAY_KEY, v, now); return limitState(st, now); }
  function clearFail(st) { st.remove(DAY_KEY); st.delCookie && st.delCookie(DAY_KEY); }
  function parseDevice(ua) {
    ua = String(ua || '');
    var os = /Windows/i.test(ua) ? 'Windows' : /Android/i.test(ua) ? 'Android' : /iPhone/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) ? 'iPad' : /Mac OS X|Macintosh/i.test(ua) ? 'Mac' : /CrOS/i.test(ua) ? 'Chromebook' : /Linux/i.test(ua) ? 'Linux' : 'Unknown device';
    var br = /Edg\//i.test(ua) ? 'Edge' : /OPR\/|Opera/i.test(ua) ? 'Opera' : /SamsungBrowser/i.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /CriOS|Chrome\//i.test(ua) ? 'Chrome' : /Safari\//i.test(ua) ? 'Safari' : 'Browser';
    return br + ' on ' + os;
  }
  function status(rec, now) {
    if (!rec) return 'gone';
    if (rec.state === 'revoked') return 'revoked';
    if (rec.state === 'timeout') return 'timeout';
    if (rec.state === 'out') return 'out';
    return now - (rec.seen || 0) <= LIVE_MS ? 'active' : 'idle';
  }
  var api = { dayKey: dayKey, limitState: limitState, addFail: addFail, clearFail: clearFail, parseDevice: parseDevice, status: status, MAX_FAIL: MAX_FAIL, AWAY_MS: AWAY_MS, LIVE_MS: LIVE_MS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  if (typeof document === 'undefined') return;

  /* ---------- browser part ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    remove: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    getCookie: function (k) { var m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)')); try { return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; } },
    setCookie: function (k, v, now) { var e = new Date(now); e.setHours(23, 59, 59, 999); document.cookie = k + '=' + encodeURIComponent(v) + ';expires=' + e.toUTCString() + ';path=/;SameSite=Lax'; },
    delCookie: function (k) { document.cookie = k + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;SameSite=Lax'; }
  };
  var rnd = function (n) { var s = ''; while (s.length < n) s += Math.random().toString(36).slice(2); return s.slice(0, n); };
  var dev = store.get('nbag_dev'); if (!dev || !/^[A-Za-z0-9_-]{6,40}$/.test(dev)) { dev = rnd(14); store.set('nbag_dev', dev); }
  var sid = store.get('nbag_sid') || '', started = false, ending = false, timers = {}, origLogout = null;
  var isOn = function () { return store.get('nbag_on') === '1'; };
  var BASE = 'notes_bazar_admin_sessions';

  function db(method, path, body, keep) {
    var A = window.NBA;
    if (!A || !A.token) return Promise.reject(new Error('no-admin'));
    return A.token().then(function (tok) {
      if (!tok) throw new Error('no-token');
      return fetch(A.dburl + '/' + path + '.json?auth=' + encodeURIComponent(tok), { method: method, body: body === undefined ? undefined : JSON.stringify(body), keepalive: !!keep });
    }).then(function (r) {
      if (r.status === 401 || r.status === 403) { var e = new Error('denied'); e.code = 'denied'; throw e; }
      if (!r.ok) throw new Error('db ' + r.status);
      return r.json().catch(function () { return null; });
    });
  }
  function adminTok() {
    /* true only when the CURRENT sign-in is an admin (not a student account) - so an auto log-out can never sign a student out */
    var A = window.NBA; if (!A || !A.token) return Promise.resolve(false);
    return A.token().then(function (t) {
      try { var p = JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return !!p.email && !/@users\.notesbazar\.app$/i.test(p.email); } catch (e) { return false; }
    }, function () { return false; });
  }
  function toast(m) { try { if (window.NB && NB.toast) return NB.toast(m, 6000); } catch (e) {} try { alert(m); } catch (e) {} }

  /* ---------- 1. wrong-login limit ---------- */
  var LIM_MSG = 'Too many wrong admin logins on this device today. Please try again tomorrow.';
  function paintLimit() {
    var st = limitState(store, Date.now()), btn = $('adminLoginBtn'), er = $('loginError');
    if (btn) btn.disabled = st.blocked;
    if (st.blocked && er) { er.textContent = LIM_MSG; er.classList.remove('hidden'); }
    return st;
  }
  function hookLogin() {
    if (typeof window.handleAdminLogin !== 'function' || window.handleAdminLogin.__g) return false;
    var orig = window.handleAdminLogin, busy = false;
    var wrapped = function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (busy) return Promise.resolve();
      if (paintLimit().blocked) return Promise.resolve();
      busy = true;
      return Promise.resolve(orig.call(this, e)).then(function () {
        var modal = $('adminLoginModal'), er = $('loginError'), open = modal && !modal.classList.contains('hidden');
        var txt = er && !er.classList.contains('hidden') ? er.textContent.trim() : '';
        if (!open) { clearFail(store); }
        else if (txt && !/network|internet|connect|offline|too many|try again later/i.test(txt)) {
          var st = addFail(store, Date.now());
          if (st.blocked) { er.textContent = LIM_MSG; } else if (st.left === 1) { er.textContent = txt + ' (1 attempt left today on this device.)'; }
          paintLimit();
        }
      }, function () {}).then(function () { busy = false; }, function () { busy = false; });
    };
    wrapped.__g = true; window.handleAdminLogin = wrapped;
    var op = window.openAdminLogin;
    if (typeof op === 'function' && !op.__g) { var w2 = function () { var r = op.apply(this, arguments); setTimeout(paintLimit, 30); return r; }; w2.__g = true; window.openAdminLogin = w2; }
    return true;
  }

  /* ---------- 2. device sessions ---------- */
  function newRec() { var ua = (navigator.userAgent || '').slice(0, 200), t = Date.now(); return { dev: dev, label: parseDevice(ua) + ' #' + dev.slice(0, 4).toUpperCase(), ua: ua, start: t, seen: t, state: 'active' }; }
  function begin() {
    if (!window.NBA || !window.NBA.token) return Promise.resolve();
    var go = sid ? db('GET', BASE + '/' + sid).catch(function () { return null; }) : Promise.resolve(null);
    return go.then(function (rec) {
      if (!rec || rec.state !== 'active' || rec.dev !== dev) { sid = 'S' + Date.now().toString(36) + rnd(6); store.set('nbag_sid', sid); return db('PUT', BASE + '/' + sid, newRec()); }
      return db('PATCH', BASE + '/' + sid, { seen: Date.now() });
    });
  }
  function start() {
    if (started || ending) return;
    started = true; store.set('nbag_on', '1'); store.set('nbag_last', String(Date.now()));
    begin().then(function () { timers.beat = setInterval(beat, BEAT_MS); timers.last = setInterval(function () { if (!document.hidden) store.set('nbag_last', String(Date.now())); }, 5000); }, function (e) {
      if (e && e.code === 'denied') { started = false; } /* rules not published yet: the page still works, only the list is empty */
      timers.last = setInterval(function () { if (!document.hidden) store.set('nbag_last', String(Date.now())); }, 5000);
    });
  }
  function beat() {
    if (document.hidden || !sid || ending) return;
    db('PATCH', BASE + '/' + sid, { seen: Date.now() }).then(function () { return db('GET', BASE + '/' + sid + '/state'); }).then(function (s) {
      if (s === 'revoked') forceLogout('revoked'); else if (s === null) { /* record removed by "Clear history" - recreate quietly */ sid = ''; begin().catch(function () {}); }
    }, function (e) { if (e && e.message === 'no-token') cleanup(); });
  }
  function cleanup() { clearInterval(timers.beat); clearInterval(timers.last); clearTimeout(timers.away); started = false; store.remove('nbag_on'); store.remove('nbag_last'); store.remove('nbag_away'); store.remove('nbag_sid'); sid = ''; }
  function forceLogout(why) {
    if (ending) return; ending = true;
    var s = sid, state = why === 'revoked' ? 'revoked' : why === 'timeout' ? 'timeout' : 'out';
    var p = s ? db('PATCH', BASE + '/' + s, { state: state, end: Date.now(), seen: Date.now(), why: why === 'timeout' ? 'away for 1 minute' : why === 'revoked' ? 'removed by admin' : 'logged out' }, true).catch(function () {}) : Promise.resolve();
    Promise.race([p, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () { return adminTok(); }).then(function (isAdm) {
      cleanup();
      if (!isAdm) { ending = false; return; }
      var f = origLogout || window.adminLogout;
      try { f && f(); } catch (e) {}
      if (why === 'revoked') toast('This device was logged out by the admin from another device.');
      else if (why === 'timeout') toast('Admin was logged out automatically (you were away for more than 1 minute).');
      ending = false;
    });
  }
  function hookLogout() {
    if (typeof window.adminLogout !== 'function' || window.adminLogout.__g) return false;
    origLogout = window.adminLogout;
    var w = function () { var self = this, args = arguments; if (ending) return; ending = true; var s = sid, p = s ? db('PATCH', BASE + '/' + s, { state: 'out', end: Date.now(), seen: Date.now() }, true).catch(function () {}) : Promise.resolve(); return Promise.race([p, new Promise(function (r) { setTimeout(r, 1200); })]).then(function () { cleanup(); ending = false; return origLogout.apply(self, args); }); };
    w.__g = true; window.adminLogout = w; return true;
  }
  function hookDashboard() {
    if (typeof window.openAdminDashboard !== 'function' || window.openAdminDashboard.__g) return false;
    var o = window.openAdminDashboard, w = function () { var r = o.apply(this, arguments); try { start(); } catch (e) {} return r; }; w.__g = true; window.openAdminDashboard = w; return true;
  }

  /* ---------- 3. auto log-out after 1 minute away ---------- */
  function awayCheck() {
    if (!isOn()) return false;
    var now = Date.now(), a = +store.get('nbag_away') || 0, l = +store.get('nbag_last') || 0;
    return (a && now - a >= AWAY_MS) || (!a && l && now - l >= AWAY_MS);
  }
  document.addEventListener('visibilitychange', function () {
    if (!isOn()) return;
    if (document.hidden) { store.set('nbag_away', String(Date.now())); clearTimeout(timers.away); timers.away = setTimeout(function () { if (document.hidden && isOn()) forceLogout('timeout'); }, AWAY_MS); }
    else { clearTimeout(timers.away); var bad = awayCheck(); store.remove('nbag_away'); if (bad) forceLogout('timeout'); else { store.set('nbag_last', String(Date.now())); beat(); } }
  });
  window.addEventListener('pagehide', function () { if (isOn()) store.set('nbag_away', String(Date.now())); });

  /* ---------- admin page: Login Devices ---------- */
  var host = null, poll = null;
  function when(t) { return t ? new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'; }
  function ago(t) { var s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; }
  var CHIP = { active: ['Active now', '#16a34a'], idle: ['Not active', '#d97706'], out: ['Logged out', '#64748b'], revoked: ['Removed by admin', '#dc2626'], timeout: ['Auto logged out (away 1 min)', '#64748b'] };
  function render(el) {
    if (el) host = el; el = host; if (!el) return;
    if (!el.__g) { el.__g = true; el.addEventListener('click', onClick); }
    db('GET', BASE).then(function (all) {
      var list = Object.keys(all || {}).map(function (k) { var r = all[k]; r.id = k; return r; }).sort(function (a, b) { return (b.seen || 0) - (a.seen || 0); });
      var now = Date.now(), live = list.filter(function (r) { return status(r, now) === 'active'; }), dead = list.filter(function (r) { return status(r, now) !== 'active'; });
      var lim = limitState(store, now);
      function row(r) {
        var st = status(r, now), c = CHIP[st] || CHIP.out, me = r.id === sid;
        return '<div class="a-row" style="align-items:center;gap:10px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:180px"><b>' + esc(r.label || 'Device') + (me ? ' <span style="font-size:11px;background:#e0e7ff;color:#3730a3;border-radius:999px;padding:2px 8px;margin-left:6px">This device</span>' : '') + '</b>' +
          '<span><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + c[1] + ';margin-right:6px"></span>' + c[0] + ' · logged in ' + esc(when(r.start)) + ' · last seen ' + esc(ago(r.seen || r.start)) + (r.end ? ' · ended ' + esc(when(r.end)) : '') + '</span></div>' +
          (st === 'active' && !me ? '<button class="a-btn" data-gout="' + esc(r.id) + '">Log out this device</button>' : '') + '</div>';
      }
      el.innerHTML = '<section class="a-card"><div class="a-ch"><h3><i class="fa-solid fa-laptop-code"></i> Devices logged in as admin</h3><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="a-btn" data-gall' + (live.filter(function (r) { return r.id !== sid; }).length ? '' : ' disabled') + '>Log out all other devices</button></div></div>' +
        (live.length ? live.map(row).join('') : '<div class="a-empty"><i class="fa-solid fa-laptop"></i>No active admin device found.</div>') + '</section>' +
        '<section class="a-card"><div class="a-ch"><h3><i class="fa-solid fa-clock-rotate-left"></i> Login history</h3><button class="a-btn" data-gclr' + (dead.length ? '' : ' disabled') + '>Clear history</button></div>' +
        (dead.length ? dead.slice(0, 100).map(row).join('') : '<div class="a-empty"><i class="fa-solid fa-clock-rotate-left"></i>No older logins.</div>') + '</section>' +
        '<section class="a-card"><div class="a-ch"><h3><i class="fa-solid fa-shield-halved"></i> Rules in force</h3></div><div style="padding:0 16px 14px;font-size:13px;line-height:1.6;color:var(--a-mute)">' +
        '• Wrong admin logins: ' + lim.n + ' of ' + MAX_FAIL + ' used on this device today. After 3 wrong tries this device must wait until tomorrow. A correct login never counts.<br>' +
        '• If you leave the site (switch app, press Back, close the tab) for more than 1 minute, admin is logged out on that device.<br>' +
        '• “Log out this device” signs the other browser out within about 15 seconds. The old Firebase token itself can not be cancelled without Cloud Functions; it expires on its own (about 1 hour). If a device is lost, also change the admin password.<br>' +
        '• Counters run in the browser; clearing site data resets the counter on that device, but Firebase Authentication still limits wrong passwords on its own server.</div></section>';
    }, function (e) {
      el.innerHTML = '<section class="a-card"><div class="a-empty"><i class="fa-solid fa-lock"></i>' + (e && e.code === 'denied' ? 'Not allowed. Publish the new Database Rules first, then log in as admin again.' : 'Could not load devices. Please log in again.') + '</div></section>';
    });
    clearInterval(poll); poll = setInterval(function () { if (host && host.isConnected && !host.classList.contains('hidden') && !document.hidden) render(host); else if (!host || !host.isConnected) clearInterval(poll); }, 15000);
  }
  function onClick(e) {
    var b = e.target.closest('[data-gout],[data-gall],[data-gclr]'); if (!b || b.disabled) return;
    var done = function () { render(host); }, fail = function () { toast('Could not complete. Check that the new Database Rules are published.'); };
    if (b.hasAttribute('data-gout')) { if (!confirm('Log out this device? It will be signed out of admin within about 15 seconds.')) return; db('PATCH', BASE + '/' + b.getAttribute('data-gout'), { state: 'revoked', end: Date.now(), why: 'removed by admin' }).then(done, fail); }
    else if (b.hasAttribute('data-gall')) {
      if (!confirm('Log out every other admin device?')) return;
      db('GET', BASE).then(function (all) { var now = Date.now(), upd = {}; Object.keys(all || {}).forEach(function (k) { if (k !== sid && status(all[k], now) === 'active') { upd[k + '/state'] = 'revoked'; upd[k + '/end'] = now; upd[k + '/why'] = 'removed by admin'; } }); return db('PATCH', BASE, upd); }).then(done, fail);
    } else {
      if (!confirm('Clear the login history? Devices that are active now stay in the list.')) return;
      db('GET', BASE).then(function (all) { var now = Date.now(), upd = {}; Object.keys(all || {}).forEach(function (k) { if (k !== sid && status(all[k], now) !== 'active') upd[k] = null; }); return Object.keys(upd).length ? db('PATCH', BASE, upd) : null; }).then(done, fail);
    }
  }
  root.NBGuard = { adminRender: render, limit: function () { return limitState(store, Date.now()); }, _forceLogout: forceLogout };

  /* ---------- boot ---------- */
  var tries = 0, iv = setInterval(function () {
    tries++;
    var a = hookLogin(), b = hookLogout(), c = hookDashboard();
    if ((a && b && c) || tries > 60) {
      clearInterval(iv);
      if (isOn()) { if (awayCheck()) { forceLogout('timeout'); } else { start(); } }
    }
  }, 250);
})(typeof window !== 'undefined' ? window : this);
