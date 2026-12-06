/* Student side of folders: shows ONLY published folders that contain items; nothing appears if there are none. Read-only. */
(function () {
  'use strict';
  var DB = 'https://notes-market-d309b-default-rtdb.firebaseio.com';
  var TY = { note: 'notes', book: 'books', pyq: 'pyq' }, LBL = { note: 'Notes', book: 'Books', pyq: 'PYQ' };
  var pub = {}, open = {}, ready = false;
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  window.nbFolderFilter = function (it, type, q) {
    var o = open[type];
    if (o) return pub[o] ? it.folderId === o : true;
    if (q) return true; // searching always looks everywhere
    return !(it.folderId && pub[it.folderId]);
  };

  function strip(type) {
    var grid = document.getElementById(TY[type] + 'Grid'); if (!grid || !grid.parentNode) return;
    var id = 'nbFol-' + type, box = document.getElementById(id);
    var list = Object.keys(pub).map(function (k) { var f = pub[k]; f.id = k; return f; }).filter(function (f) { return f.type === type; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    if (open[type] && !pub[open[type]]) open[type] = null;
    if (!list.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.id = id; box.style.cssText = 'margin:0 0 16px'; grid.parentNode.insertBefore(box, grid); box.addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; open[type] = b.dataset.f || null; strip(type); if (window.filterItems) window.filterItems(type); }); }
    var o = open[type] && pub[open[type]];
    var sig = (o ? o.id : '') + '|' + list.map(function (f) { return f.id + f.count + f.name + (f.thumb ? f.thumb.length : 0); }).join(',');
    if (box.__sig === sig) return; box.__sig = sig;
    if (o) { box.innerHTML = '<button type="button" data-f="" class="nbfs-back" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:12px;border:1px solid rgba(100,116,139,.35);background:transparent;color:inherit;font-weight:700;font-size:13px"><i class="fa-solid fa-arrow-left"></i> All ' + LBL[type] + '</button> <b style="margin-left:8px">' + esc(o.name) + '</b>'; return; }
    box.innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px">' + list.map(function (f) {
      return '<button type="button" data-f="' + esc(f.id) + '" style="text-align:left;border-radius:16px;overflow:hidden;border:1px solid rgba(100,116,139,.3);background:rgba(148,163,184,.08);color:inherit;padding:0"><div style="height:84px;background:rgba(99,102,241,.12);display:grid;place-items:center">' + (f.thumb ? '<img alt="" loading="lazy" src="' + esc(f.thumb) + '" style="width:100%;height:100%;object-fit:cover">' : '<i class="fa-solid fa-folder" style="font-size:30px;color:#6366f1"></i>') + '</div><div style="padding:8px 10px"><b style="display:block;font-size:13px;line-height:1.25">' + esc(f.name) + '</b><span style="font-size:11px;opacity:.7">' + (f.count || 0) + ' item' + (f.count === 1 ? '' : 's') + '</span></div></button>';
    }).join('') + '</div>';
  }
  function all() { ['note', 'book', 'pyq'].forEach(strip); }

  function hook() {
    if (!window.filterItems) return setTimeout(hook, 400);
    var orig = window.filterItems;
    window.filterItems = function (t) { var r = orig.apply(this, arguments); try { strip(TY[t] ? t : ({ notes: 'note', books: 'book' })[t] || t); } catch (e) {} return r; };
    fetch(DB + '/notes_bazar_folderpub.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      pub = v && typeof v === 'object' ? v : {}; ready = true; all(); ['note', 'book', 'pyq'].forEach(function (t) { orig(t); });
    }).catch(function () {});
  }
  hook();
})();
