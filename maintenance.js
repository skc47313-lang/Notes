/* Maintenance mode: the admin can switch the whole public site to an "under maintenance" page.
   State lives in notes_bazar_cfg/maintenance (public read, admin-only write via the Database Rules).
   Fails OPEN: if the state cannot be read, the site stays usable. */
(function () {
  'use strict';
  var DB = ((window.NB_SEC_CONFIG || {}).firebase || {}).databaseURL || 'https://notes-market-d309b-default-rtdb.firebaseio.com';
  var st = { on: false, msg: '', eta: '' }, isAdm = false, el = null, rib = null, pvx = null, pv = false;
  try { pv = sessionStorage.getItem('nbMaintPv') === '1'; } catch (e) {}
  function setPv(v) { pv = v; try { sessionStorage.setItem('nbMaintPv', v ? '1' : '0'); } catch (e) {} paint(); }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var css = document.createElement('style');
  css.textContent = '#nbMaint{position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;padding:24px;color:#fff;text-align:center;overflow:hidden;background:#070b18;animation:nbmIn .9s cubic-bezier(.2,.8,.2,1) both}@keyframes nbmIn{from{clip-path:circle(0% at 50% 46%)}to{clip-path:circle(150% at 50% 46%)}}#nbMaint .bl{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;will-change:transform}#nbMaint .b1{width:60vmax;height:60vmax;left:-20vmax;top:-22vmax;background:#4f46e5;animation:nbmF1 14s ease-in-out infinite alternate}#nbMaint .b2{width:52vmax;height:52vmax;right:-18vmax;bottom:-20vmax;background:#06b6d4;animation:nbmF2 17s ease-in-out infinite alternate}#nbMaint .b3{width:34vmax;height:34vmax;left:30%;top:50%;background:#a855f7;opacity:.35;animation:nbmF3 19s ease-in-out infinite alternate}@keyframes nbmF1{to{transform:translate(12vmax,10vmax) scale(1.15)}}@keyframes nbmF2{to{transform:translate(-10vmax,-8vmax) scale(1.2)}}@keyframes nbmF3{to{transform:translate(-14vmax,-10vmax) scale(.8)}}#nbMaint .gr{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse at center,#000 20%,transparent 72%);mask-image:radial-gradient(ellipse at center,#000 20%,transparent 72%)}#nbMaint .in{position:relative;display:flex;flex-direction:column;align-items:center;gap:30px}#nbMaint .orb{position:relative;width:92px;height:92px;opacity:0;animation:nbmUp .8s .5s cubic-bezier(.2,.8,.2,1) forwards}#nbMaint .orb i{position:absolute;inset:0;border-radius:50%;border:2px solid transparent}#nbMaint .orb .r1{border-top-color:#818cf8;border-right-color:#818cf8;animation:nbmSp 2.4s linear infinite}#nbMaint .orb .r2{inset:12px;border-bottom-color:#22d3ee;border-left-color:#22d3ee;animation:nbmSp 1.8s linear infinite reverse}#nbMaint .orb .r3{inset:26px;border:2px solid rgba(255,255,255,.18);animation:nbmPu 2.2s ease-in-out infinite}#nbMaint .orb b{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px;border-radius:50%;background:linear-gradient(135deg,#818cf8,#22d3ee);box-shadow:0 0 22px 4px rgba(129,140,248,.7);animation:nbmPu 2.2s ease-in-out infinite}@keyframes nbmSp{to{transform:rotate(360deg)}}@keyframes nbmPu{50%{transform:scale(.82);opacity:.7}}@keyframes nbmUp{from{opacity:0;transform:translateY(18px) scale(.9)}to{opacity:1;transform:none}}#nbMaint h1{margin:0;font-size:clamp(34px,9vw,68px);font-weight:800;line-height:1.1;letter-spacing:-.02em;display:flex;flex-wrap:wrap;justify-content:center;gap:0 .28em}#nbMaint h1 .w{display:inline-flex}#nbMaint h1 .c{display:inline-block;opacity:0;transform:translateY(.6em) rotateX(-70deg);filter:blur(10px);background:linear-gradient(100deg,#fff 30%,#a5b4fc 50%,#67e8f9 70%,#fff);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:nbmCh .7s cubic-bezier(.2,.8,.2,1) forwards,nbmSh 4.5s 2.6s linear infinite}@keyframes nbmCh{to{opacity:1;transform:none;filter:blur(0)}}@keyframes nbmSh{from{background-position:120% 0}to{background-position:-120% 0}}#nbMaint .ln{width:min(220px,50vw);height:3px;border-radius:9px;background:rgba(255,255,255,.12);overflow:hidden;opacity:0;animation:nbmUp .8s 2s forwards}#nbMaint .ln:after{content:\"\";display:block;width:40%;height:100%;border-radius:9px;background:linear-gradient(90deg,transparent,#818cf8,#22d3ee,transparent);animation:nbmLn 1.7s ease-in-out infinite}@keyframes nbmLn{from{transform:translateX(-110%)}to{transform:translateX(280%)}}@media(prefers-reduced-motion:reduce){#nbMaint,#nbMaint *{animation-duration:.01s!important;animation-iteration-count:1!important}}html.nb-maint-pre,html.nb-maint,html.nb-maint body{background:#070b18!important}html.nb-maint-pre body>*:not(#nbMaint):not(#adminLoginModal):not(#adminDashboardModal):not(#adminReplyModal):not(script):not(style),html.nb-maint body>*:not(#nbMaint):not(#adminLoginModal):not(#adminDashboardModal):not(#adminReplyModal):not(#nbMaintRib):not(#nbMaintPvX):not(script):not(style){display:none!important}html.nb-maint,html.nb-maint body{overflow:hidden}html.nb-maint #adminDashboardModal{z-index:2147483100!important}#nbMaintRib{position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:2147481000;background:#000;color:#fff;padding:7px 14px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap}#nbMaintRib button,#nbMaintPvX{margin-left:8px;border:0;border-radius:99px;padding:4px 10px;font:inherit;font-size:11px;font-weight:800;background:#fff;color:#000;cursor:pointer}#nbMaintPvX{position:fixed;right:14px;bottom:14px;z-index:2147483000;margin:0;padding:9px 14px;box-shadow:0 4px 14px rgba(0,0,0,.4)}';
  document.head.appendChild(css);

  function type(node, txt) {
    var k = 0; setTimeout(function step() { if (!node.isConnected) return; node.textContent = txt.slice(0, ++k); if (k < txt.length) setTimeout(step, 85); }, 1150);
  }
  function paint() {
    var show = st.on;   /* ON = shut down for EVERYONE (admin reaches the panel only via #admin) */
    document.documentElement.classList.toggle('nb-maint', show); document.documentElement.classList.remove('nb-maint-pre'); try { localStorage.setItem('nbMaintOn', st.on ? '1' : '0'); } catch (e) {}
    if (show) {
      if (!el) { el = document.createElement('div'); el.id = 'nbMaint'; document.body.appendChild(el); }
      if (!el.firstChild) { var T = 'We\u2019ll be back soon!', d = 900, h = ''; T.split(' ').forEach(function (w) { h += '<span class="w">'; w.split('').forEach(function (ch) { h += '<span class="c" style="animation-delay:' + d + 'ms,2600ms">' + ch + '</span>'; d += 55; }); h += '</span>'; d += 70; }); el.innerHTML = '<div class="bl b1"></div><div class="bl b2"></div><div class="bl b3"></div><div class="gr"></div><div class="in"><div class="orb"><i class="r1"></i><i class="r2"></i><i class="r3"></i><b></b></div><h1 aria-label="' + T + '">' + h + '</h1><div class="ln"></div></div>'; }
    } else if (el) { el.remove(); el = null; }
    var rb = false;
    if (rb && !rib) { rib = document.createElement('div'); rib.id = 'nbMaintRib'; rib.innerHTML = 'Maintenance mode is ON \u2013 visitors see the maintenance page <button type="button" id="nbMaintPv">See as visitor</button>'; document.body.appendChild(rib); rib.querySelector('button').onclick = function () { setPv(true); }; }
    else if (!rb && rib) { rib.remove(); rib = null; }
    var px = false;
    if (px && !pvx) { pvx = document.createElement('button'); pvx.id = 'nbMaintPvX'; pvx.type = 'button'; pvx.textContent = 'Exit visitor preview'; pvx.onclick = function () { setPv(false); }; document.body.appendChild(pvx); }
    else if (!px && pvx) { pvx.remove(); pvx = null; }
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
    Promise.all([load(), window.NBSnow && window.NBSnow.refresh ? window.NBSnow.refresh() : 0]).then(function () {
      var on = !!st.on;
      var sOn = !!(window.NBSnow && window.NBSnow.effective()), sAuto = !!(window.NBSnow && window.NBSnow.state() === null);
      var snowHtml = '<section class="a-card" style="margin-top:14px"><div class="a-row" style="align-items:center;gap:12px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:200px"><b>Winter snow: ' + (sOn ? '<span style="color:#059669">ON</span>' : '<span style="color:#64748b">OFF</span>') + '</b><span>' + (sOn ? 'Snow is falling for every visitor.' : 'No snow for anyone.') + (sAuto ? ' (Automatic: on from 20 Dec to 5 Jan. Press the switch to choose yourself.)' : '') + '</span></div>' +
        '<button type="button" id="nbsSnowSw" role="switch" aria-checked="' + sOn + '" style="width:58px;height:32px;border-radius:999px;border:0;cursor:pointer;position:relative;background:' + (sOn ? '#10b981' : '#cbd5e1') + ';flex:none"><span style="position:absolute;top:4px;left:' + (sOn ? '30px' : '4px') + ';width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"></span></button></div></section>';
      el2.innerHTML = '<div class="a-head"><h2>Maintenance Mode</h2><p>Turn this on and EVERYONE (visitors, students and you) sees only \u201cWe\u2019ll be back soon!\u201d. The website is fully shut down. To turn it OFF, open your site, add #admin at the end of the site address (example: .../Notes/#admin) and log in.</p></div>' +
        '<section class="a-card"><div class="a-row" style="align-items:center;gap:12px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:200px"><b>Site is: ' + (on ? '<span style="color:#dc2626">UNDER MAINTENANCE</span>' : '<span style="color:#059669">LIVE</span>') + '</b><span>' + (on ? 'The whole website is shut down for everyone right now.' : 'Everyone can use the site normally.') + '</span></div>' +
        '<button type="button" id="nbmSw" role="switch" aria-checked="' + on + '" style="width:58px;height:32px;border-radius:999px;border:0;cursor:pointer;position:relative;background:' + (on ? '#ef4444' : '#cbd5e1') + ';flex:none"><span style="position:absolute;top:4px;left:' + (on ? '30px' : '4px') + ';width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"></span></button></div></section>' + snowHtml;
      function save(next) {
        var A = window.NBA; if (!A || !A.sdk) return Promise.reject(new Error('no sdk'));
        return A.sdk().then ? A.sdk().then(go) : go(A.sdk());
        function go(s) { return s.set(s.ref(s.db, 'notes_bazar_cfg/maintenance'), { on: next, at: Date.now() }); }
      }
      $('nbsSnowSw').onclick = function () {
        var next = !sOn, A = window.NBA;
        if (!A || !A.sdk) { alert('Admin session not ready. Reopen the admin panel and try again.'); return; }
        Promise.resolve(A.sdk()).then(function (sd) { return sd.set(sd.ref(sd.db, 'notes_bazar_cfg/snow'), next); }).then(function () { return window.NBSnow && window.NBSnow.refresh(); }).then(function () { window.NBMaint.adminRender(el2); }, function () { alert('Could not save. Publish the new Database Rules first, then try again.'); });
      };
      $('nbmSw').onclick = function () {
        var next = !on; if (!confirm(next ? 'Shut down the whole website for EVERYONE (including you) now?' : 'Open the site for everyone again?')) return;
        Promise.resolve(save(next)).then(function () { window.NBMaint.adminRender(el2); }, function () { alert('Could not save. Publish the new Database Rules first, then try again.'); });
      };
    });
  } };

  setTimeout(function () { document.documentElement.classList.remove('nb-maint-pre'); }, 4000);
  function boot() { load(); chkAdmin(); setInterval(load, 30000); setInterval(chkAdmin, 3000); document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); }); }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
