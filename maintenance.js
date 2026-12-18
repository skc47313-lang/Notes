/* Maintenance mode: the admin can switch the whole public site to an "under maintenance" page.
   State lives in notes_bazar_cfg/maintenance (public read, admin-only write via the Database Rules).
   Fails OPEN: if the state cannot be read, the site stays usable. */
(function () {
  'use strict';
  var DB = ((window.NB_SEC_CONFIG || {}).firebase || {}).databaseURL || 'https://notes-market-d309b-default-rtdb.firebaseio.com';
  var st = { on: false, msg: '', eta: '' }, isAdm = false, el = null, rib = null;
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var css = document.createElement('style');
  css.textContent = '#nbMaint{position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;padding:24px;background:#fff;color:#000;text-align:center;overflow:auto}#nbMaint h1{margin:0;font-size:30px;font-weight:800;line-height:1.25;letter-spacing:-.01em}html.nb-maint,html.nb-maint body{overflow:hidden}html.nb-maint #adminDashboardModal{z-index:2147483100!important}#nbMaintRib{position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:2147481000;background:#000;color:#fff;padding:7px 14px;border-radius:99px;font-size:12px;font-weight:700}';
  document.head.appendChild(css);

  function paint() {
    var show = st.on && !isAdm;
    document.documentElement.classList.toggle('nb-maint', show);
    if (show) {
      if (!el) { el = document.createElement('div'); el.id = 'nbMaint'; document.body.appendChild(el); }
      if (!el.firstChild) el.innerHTML = '<h1>Site is under maintenance</h1>';
    } else if (el) { el.remove(); el = null; }
    var rb = st.on && isAdm;
    if (rb && !rib) { rib = document.createElement('div'); rib.id = 'nbMaintRib'; rib.textContent = 'Maintenance mode is ON \u2013 visitors see the maintenance page'; document.body.appendChild(rib); }
    else if (!rb && rib) { rib.remove(); rib = null; }
  }
  function load() {
    return fetch(DB + '/notes_bazar_cfg/maintenance.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : undefined; }).then(function (v) {
      if (v === undefined) return;                 /* could not read: keep the site open */
      st = v && v.on === true ? { on: true, msg: String(v.msg || ''), eta: String(v.eta || '') } : { on: false, msg: '', eta: '' };
      window.NB_MAINT = st; paint();
    }).catch(function () {});
  }
  function payload(t) { try { return JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return null; } }
  function chkAdmin() {
    var A = window.NBA, mine = ''; try { mine = localStorage.getItem('nbag_adm_uid') || ''; } catch (e) {}
    if (!mine || !A || !A.token) { if (isAdm) { isAdm = false; paint(); } return; }
    A.token().then(function (t) { var p = payload(t), ok = !!p && !!p.email && !/@users\.notesbazar\.app$/i.test(p.email) && (p.user_id || p.sub) === mine; if (ok !== isAdm) { isAdm = ok; paint(); } }, function () { if (isAdm) { isAdm = false; paint(); } });
  }

  /* ---------- admin panel (tab "Maintenance Mode") ---------- */
  window.NBMaint = { adminRender: function (el2) {
    el2 = el2 || $('adminPanel-maint'); if (!el2) return;
    el2.innerHTML = '<div class="a-empty"><i class="fa-solid fa-spinner fa-spin"></i>Loading\u2026</div>';
    load().then(function () {
      var on = !!st.on;
      el2.innerHTML = '<div class="a-head"><h2>Maintenance Mode</h2><p>Turn this on and every visitor sees only \u201cSite is under maintenance\u201d. You (logged in as admin) can still use everything. To log in while it is ON, open your site address followed by #admin.</p></div>' +
        '<section class="a-card"><div class="a-row" style="align-items:center;gap:12px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:200px"><b>Site is: ' + (on ? '<span style="color:#dc2626">UNDER MAINTENANCE</span>' : '<span style="color:#059669">LIVE</span>') + '</b><span>' + (on ? 'Visitors cannot use the site right now.' : 'Everyone can use the site normally.') + '</span></div>' +
        '<button type="button" id="nbmSw" role="switch" aria-checked="' + on + '" style="width:58px;height:32px;border-radius:999px;border:0;cursor:pointer;position:relative;background:' + (on ? '#ef4444' : '#cbd5e1') + ';flex:none"><span style="position:absolute;top:4px;left:' + (on ? '30px' : '4px') + ';width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"></span></button></div></section>' ;
      function save(next) {
        var A = window.NBA; if (!A || !A.sdk) return Promise.reject(new Error('no sdk'));
        return A.sdk().then ? A.sdk().then(go) : go(A.sdk());
        function go(s) { return s.set(s.ref(s.db, 'notes_bazar_cfg/maintenance'), { on: next, at: Date.now() }); }
      }
      $('nbmSw').onclick = function () {
        var next = !on; if (!confirm(next ? 'Show the maintenance page to ALL visitors now?' : 'Open the site for everyone again?')) return;
        Promise.resolve(save(next)).then(function () { window.NBMaint.adminRender(el2); }, function () { alert('Could not save. Publish the new Database Rules first, then try again.'); });
      };
    });
  } };

  function boot() { load(); chkAdmin(); setInterval(load, 60000); setInterval(chkAdmin, 3000); document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); }); }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
