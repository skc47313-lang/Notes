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
  css.textContent = '#nbMaint{position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;padding:24px;background:linear-gradient(135deg,#0f172a,#312e81 60%,#4f46e5);color:#fff;text-align:center;overflow:auto}#nbMaint .m{max-width:440px}#nbMaint .ic{width:84px;height:84px;margin:0 auto 18px;border-radius:26px;background:rgba(255,255,255,.14);display:grid;place-items:center;font-size:40px}#nbMaint h1{margin:0 0 10px;font-size:28px;font-weight:800;line-height:1.2}#nbMaint p{margin:0 0 12px;font-size:15px;line-height:1.55;opacity:.9;white-space:pre-line}#nbMaint .eta{display:inline-block;background:rgba(255,255,255,.16);padding:7px 14px;border-radius:99px;font-weight:700;font-size:13px;margin-bottom:18px}#nbMaint button{background:#fff;color:#4338ca;border:0;border-radius:14px;padding:12px 22px;font-weight:800;font-size:14px;cursor:pointer}#nbMaint a{display:block;margin-top:26px;font-size:12px;color:#fff;opacity:.45;cursor:pointer;text-decoration:underline}html.nb-maint,html.nb-maint body{overflow:hidden}html.nb-maint #adminDashboardModal{z-index:2147483100!important}#nbMaintRib{position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:2147481000;background:#b45309;color:#fff;padding:7px 14px;border-radius:99px;font-size:12px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.3)}';
  document.head.appendChild(css);

  function paint() {
    var show = st.on && !isAdm;
    document.documentElement.classList.toggle('nb-maint', show);
    if (show) {
      if (!el) { el = document.createElement('div'); el.id = 'nbMaint'; document.body.appendChild(el); }
      var sig = st.msg + '|' + st.eta;
      if (el.dataset.sig !== sig) {
        el.dataset.sig = sig;
        el.innerHTML = '<div class="m"><div class="ic">🛠️</div><h1>We\u2019ll be back soon</h1><p>' + esc(st.msg || 'Notes Bazar is under maintenance. We are making the site better for you.') + '</p>' + (st.eta ? '<div class="eta">Back by: ' + esc(st.eta) + '</div><br>' : '') + '<button type="button" id="nbMaintRe">Check again</button><a id="nbMaintAdm">Admin login</a></div>';
        $('nbMaintRe').onclick = function () { load(); };
        $('nbMaintAdm').onclick = function () { try { window.openAdminLogin && window.openAdminLogin(); } catch (e) {} };
      }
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
      el2.innerHTML = '<div class="a-head"><h2>Maintenance Mode</h2><p>Turn this on and every visitor sees an \u201cunder maintenance\u201d page instead of the site. You (logged in as admin) can still use everything.</p></div>' +
        '<section class="a-card"><div class="a-row" style="align-items:center;gap:12px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:200px"><b>Site is: ' + (on ? '<span style="color:#dc2626">UNDER MAINTENANCE</span>' : '<span style="color:#059669">LIVE</span>') + '</b><span>' + (on ? 'Visitors cannot use the site right now.' : 'Everyone can use the site normally.') + '</span></div>' +
        '<button type="button" id="nbmSw" role="switch" aria-checked="' + on + '" style="width:58px;height:32px;border-radius:999px;border:0;cursor:pointer;position:relative;background:' + (on ? '#ef4444' : '#cbd5e1') + ';flex:none"><span style="position:absolute;top:4px;left:' + (on ? '30px' : '4px') + ';width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"></span></button></div></section>' +
        '<section class="a-card" style="margin-top:12px"><label class="a-lbl">Message for visitors (optional)</label><textarea id="nbmMsg" class="a-in" rows="3" maxlength="300" placeholder="We are updating notes. Please visit again soon.">' + esc(st.msg) + '</textarea>' +
        '<label class="a-lbl" style="margin-top:10px">Back by (optional)</label><input id="nbmEta" class="a-in" maxlength="60" placeholder="e.g. 6 PM today" value="' + esc(st.eta) + '">' +
        '<div style="margin-top:12px"><button type="button" class="a-btn" id="nbmSave">Save message</button> <button type="button" class="a-btn" id="nbmPrev">Preview page</button></div><p style="font-size:12px;opacity:.7;margin-top:8px">Needs the latest Database Rules to be published. If the site cannot read this setting, it simply stays open.</p></section>';
      function save(next) {
        var A = window.NBA; if (!A || !A.sdk) return Promise.reject(new Error('no sdk'));
        return A.sdk().then ? A.sdk().then(go) : go(A.sdk());
        function go(s) { return s.set(s.ref(s.db, 'notes_bazar_cfg/maintenance'), { on: next, msg: ($('nbmMsg').value || '').trim().slice(0, 300), eta: ($('nbmEta').value || '').trim().slice(0, 60), at: Date.now() }); }
      }
      $('nbmSw').onclick = function () {
        var next = !on; if (!confirm(next ? 'Show the maintenance page to ALL visitors now?' : 'Open the site for everyone again?')) return;
        Promise.resolve(save(next)).then(function () { window.NBMaint.adminRender(el2); }, function () { alert('Could not save. Publish the new Database Rules first, then try again.'); });
      };
      $('nbmSave').onclick = function () { Promise.resolve(save(on)).then(function () { window.NBMaint.adminRender(el2); }, function () { alert('Could not save. Publish the new Database Rules first.'); }); };
      $('nbmPrev').onclick = function () { var w = window.open('', '_blank'); if (!w) return; w.document.write('<body style="margin:0;font-family:system-ui;background:#312e81;color:#fff;display:grid;place-items:center;height:100vh;text-align:center"><div><div style="font-size:60px">🛠️</div><h1>We\u2019ll be back soon</h1><p>' + esc($('nbmMsg').value || 'Notes Bazar is under maintenance. We are making the site better for you.') + '</p>' + ($('nbmEta').value ? '<p><b>Back by: ' + esc($('nbmEta').value) + '</b></p>' : '') + '</div></body>'); };
    });
  } };

  function boot() { load(); chkAdmin(); setInterval(load, 60000); setInterval(chkAdmin, 3000); document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); }); }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
