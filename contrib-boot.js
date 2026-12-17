/* Loads the upload tools ONLY for an account that the admin has authorized. Everyone else downloads nothing more.
 * The authorization lives in the database (notes_bazar_contrib/<uid>/on); the Database Rules enforce it on every write. */
(function () {
  'use strict';
  var done = false, busy = false;
  var DB = ((window.NB_SEC_CONFIG || {}).firebase || {}).databaseURL || '';
  function claims(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return {}; } }
  function check() {
    if (done || busy || !DB || !window.NB || !NB.loggedIn || !NB.loggedIn() || !NB.authInfo) return;
    busy = true;
    NB.authInfo().then(function (a) {
      if (done || !a || !a.token) return;
      var c = claims(a.token), uid = a.uid || c.user_id || c.sub;
      if (!uid || c.admin === true) return;
      var q1 = fetch(DB + '/notes_bazar_contrib/' + encodeURIComponent(uid) + '/on.json?auth=' + encodeURIComponent(a.token)).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      var q2 = fetch(DB + '/notes_bazar_cfg/openUpload.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      return Promise.all([q1, q2]).then(function (v) {
        var on = (v[0] === true || v[1] === true) ? true : null;
        if (on === true && !done) {
          done = true;
          var s = document.createElement('script'); s.src = 'contrib-user.js?v=20261217c'; s.defer = true; document.head.appendChild(s);
        }
      });
    }).catch(function () {}).then(function () { busy = false; });
  }
  setInterval(function () { if (!document.hidden) check(); }, 8000);
  window.addEventListener('load', function () { setTimeout(check, 1500); });
})();
