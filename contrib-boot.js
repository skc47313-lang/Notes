/* Loads the upload tools ONLY for an account that the admin has authorized. Everyone else downloads nothing more. */
(function () {
  'use strict';
  var done = false;
  function claims(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return {}; } }
  function check() {
    if (done || !window.NB || !NB.loggedIn || !NB.loggedIn() || !NB.authInfo) return;
    NB.authInfo().then(function (a) {
      if (done || !a || !a.token) return;
      var c = claims(a.token);
      if (c.contributor === true && c.admin !== true) {
        done = true;
        var s = document.createElement('script'); s.src = 'contrib-user.js?v=20261206a'; s.defer = true; document.head.appendChild(s);
      }
    }).catch(function () {});
  }
  setInterval(function () { if (!document.hidden) check(); }, 5000);
  window.addEventListener('load', function () { setTimeout(check, 1500); });
})();
