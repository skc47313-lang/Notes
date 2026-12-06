/* Notes Bazar - secure sign-in helper. Talks to the Cloud Functions (server-side login limits) and
 * optionally attaches a Firebase App Check token. No password is ever stored by this file. */
(function () {
  'use strict';
  var C = window.NB_SEC_CONFIG || {};
  var DOM = '@users.notesbazar.app';
  var K = 'https://www.gstatic.com/firebasejs/10.8.0/';
  var acPromise = null;

  function getDev() { try { return localStorage.getItem('nb_dev') || ''; } catch (e) { return ''; } }
  function setDev(v) { try { if (v) localStorage.setItem('nb_dev', v); } catch (e) {} }

  function appCheck() {
    if (!C.appCheckSiteKey) return Promise.resolve(null);
    if (!acPromise) {
      acPromise = Promise.all([import(K + 'firebase-app.js'), import(K + 'firebase-app-check.js')]).then(function (m) {
        var app = m[0].getApps().filter(function (a) { return a.name === 'nbsec'; })[0] || m[0].initializeApp(C.firebase, 'nbsec');
        var ac = m[1].initializeAppCheck(app, { provider: new m[1].ReCaptchaV3Provider(C.appCheckSiteKey), isTokenAutoRefreshEnabled: true });
        return { ac: ac, mod: m[1] };
      }).catch(function () { return null; });
    }
    return acPromise;
  }
  function acToken() {
    return appCheck().then(function (x) { return x ? x.mod.getToken(x.ac, false).then(function (t) { return t.token; }) : ''; }).catch(function () { return ''; });
  }

  function mkErr(code, msg, extra) {
    var e = new Error(msg || code); e.code = code; if (msg) e.nbMessage = msg;
    if (extra) for (var k in extra) e[k] = extra[k];
    return e;
  }
  function wait(sec) {
    var m = Math.max(1, Math.ceil((+sec || 900) / 60));
    return 'Too many attempts. Please try again in about ' + m + ' minute' + (m > 1 ? 's' : '') + '.';
  }

  function call(name, data) {
    return acToken().then(function (tok) {
      var h = { 'Content-Type': 'application/json' };
      if (tok) h['X-Firebase-AppCheck'] = tok;
      return fetch(C.functionsBase + '/' + name, { method: 'POST', headers: h, body: JSON.stringify({ data: data }), credentials: 'omit' });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j && j.result) return j.result;
        var st = (j && j.error && j.error.status) || '';
        var det = (j && j.error && j.error.details) || {};
        if (st === 'UNAUTHENTICATED') throw mkErr('auth/invalid-credential');
        if (st === 'RESOURCE_EXHAUSTED') throw mkErr('auth/too-many-requests', wait(det.retryAfterSec));
        if (st === 'ALREADY_EXISTS') throw mkErr('auth/email-already-in-use');
        if (st === 'INVALID_ARGUMENT') throw mkErr('nb/bad-input', det.field === 'password' ? 'Password must be 8+ characters with letters and numbers.' : det.field === 'userId' ? 'That User ID is not allowed.' : 'Please check the details and try again.');
        if (st === 'FAILED_PRECONDITION' || st === 'PERMISSION_DENIED') throw mkErr('nb/denied', 'This action is not allowed right now.');
        throw mkErr('nb/unavailable', 'Server is busy. Please try again in a moment.', { unreachable: true });
      });
    }, function () {
      throw mkErr('auth/network-request-failed', null, { unreachable: true });
    });
  }

  /** signed-in call (admin screens): sends the Firebase ID token so the server can check the admin claim */
  function authCall(name, data) {
    var tp = window.NBA && NBA.token ? NBA.token() : Promise.resolve('');
    return Promise.all([tp, acToken()]).then(function (v) {
      if (!v[0]) throw mkErr('auth/requires-recent-login', 'Please log in again.');
      var h = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + v[0] };
      if (v[1]) h['X-Firebase-AppCheck'] = v[1];
      return fetch(C.functionsBase + '/' + name, { method: 'POST', headers: h, body: JSON.stringify({ data: data || {} }), credentials: 'omit' });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j && j.result) return j.result;
        var st = (j && j.error && j.error.status) || '';
        if (st === 'PERMISSION_DENIED') throw mkErr('nb/denied', 'Not allowed.');
        if (st === 'ALREADY_EXISTS') throw mkErr('nb/exists', 'This file was already uploaded (duplicate).');
        if (st === 'INVALID_ARGUMENT') throw mkErr('nb/bad-input', 'Please check the details and try again.');
        throw mkErr('nb/unavailable', 'Server is busy or not deployed yet. Try again later.');
      });
    }, function (e) {
      if (e && e.code) throw e;
      throw mkErr('auth/network-request-failed', 'Cannot reach the server functions. Check your internet, or deploy the Cloud Functions first.');
    });
  }

  var NBSEC = {
    cfg: C,
    call: call,
    authCall: authCall,
    active: function () { return !!C.enabled; },
    appCheckToken: acToken,
    init: function () { return appCheck(); },

    /* t = {auth, au} from extras.js G() */
    login: function (t, userId, password) {
      var legacy = function () { return t.au.signInWithEmailAndPassword(t.auth, userId + DOM, password); };
      if (!C.enabled) return legacy();
      return call('nbLogin', { userId: userId, password: password, device: getDev() }).then(function (r) {
        setDev(r.device);
        return t.au.signInWithCustomToken(t.auth, r.token);
      }, function (e) { if (e && e.unreachable && C.allowDirectFallback) return legacy(); throw e; });
    },
    signup: function (t, f) {
      var legacy = function () { return t.au.createUserWithEmailAndPassword(t.auth, f.userId + DOM, f.password); };
      if (!C.enabled) return legacy();
      return call('nbSignup', { userId: f.userId, password: f.password, name: f.name, cls: f.cls, consent: f.consent === true, ageOk: f.ageOk === true }).then(function (r) {
        setDev(r.device);
        return t.au.signInWithCustomToken(t.auth, r.token);
      }, function (e) { if (e && e.unreachable && C.allowDirectFallback) return legacy(); throw e; });
    },
    adminLogin: function (t, email, password) {
      var legacy = function () { return t.au.signInWithEmailAndPassword(t.auth, email, password); };
      if (!C.enabled) return legacy();
      return call('nbLogin', { userId: email, password: password, admin: true }).then(function (r) {
        return t.au.signInWithCustomToken(t.auth, r.token);
      }, function (e) { if (e && e.unreachable && C.allowDirectFallback) return legacy(); throw e; });
    },
    adminReset: function (email) { return call('nbAdminReset', { email: email }); },
    safeUnlock: function (pin) { return call('nbSafeUnlock', { pin: pin }); }
  };
  window.NBSEC = NBSEC;
  NBSEC.sync = function () { setTimeout(function () { sync(); }, 0); };

  /* login / sign-up button stays disabled until the required boxes are ticked */
  function sync() {
    var go = document.getElementById('nbaGo'), terms = document.getElementById('nbaTerms'), age = document.getElementById('nbaAge'), box = document.getElementById('nbAuth');
    if (!go || !terms || !box) return;
    var signup = !!box.querySelector('.nba-tabs [data-m="signup"][aria-selected="true"]');
    go.disabled = !(terms.checked && (!signup || (age && age.checked)));
  }
  document.addEventListener('change', function (e) { if (e.target && (e.target.id === 'nbaTerms' || e.target.id === 'nbaAge')) sync(); });
  document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('.nba-tabs')) setTimeout(sync, 0); });
  document.addEventListener('DOMContentLoaded', function () { sync(); setTimeout(function () { if (C.appCheckSiteKey) appCheck(); }, 2500); });
  window.addEventListener('nb-auth-open', sync);
})();
