/* Student side of folders: shows ONLY published folders that contain files; nothing appears if there are none. Read-only.
   Folders can be nested (parentId) and carry a class + subject, so they follow the Class / Subject filters of each page. */
(function () {
  'use strict';
  var DB = 'https://notes-market-d309b-default-rtdb.firebaseio.com';
  var TY = { note: 'notes', book: 'books', pyq: 'pyq' }, LBL = { note: 'Notes', book: 'Books', pyq: 'PYQ' };
  var pub = {}, open = {};
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PAL = [['#ede9fe', '#6d4ff0'], ['#dbeafe', '#2b7de9'], ['#ffedd5', '#e8902a'], ['#dcfce7', '#17a34a'], ['#fce7f3', '#d6409f'], ['#fef9c3', '#ca9a04'], ['#cffafe', '#0e9bb5'], ['#fee2e2', '#e0483f'], ['#e0e7ff', '#4f5bd5'], ['#ecfccb', '#65a30d']];
  var KNOWN = { math: 0, maths: 0, mathematics: 0, science: 3, sst: 2, 'social science': 2, english: 1, hindi: 4, physics: 6, chemistry: 7, biology: 9, sanskrit: 5, computer: 8, 'general knowledge': 5, gk: 5 };
  function palFor(sub) {
    var k = String(sub || '').toLowerCase().trim(); if (!k) return PAL[8];
    if (KNOWN[k] != null) return PAL[KNOWN[k]];
    var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return PAL[h % PAL.length];
  }
  function fgOf(hex) {
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, sa = 0, d = mx - mn;
    if (d) { sa = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return 'hsl(' + Math.round(h) + ',' + Math.round(Math.min(70, Math.max(25, sa * 100))) + '%,38%)';
  }
  function palOf(f) { return /^#[0-9a-f]{6}$/i.test(f.color || '') ? [f.color, fgOf(f.color)] : palFor(f.subject); }
  function svg(c) { return '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'; }

  var st = document.createElement('style');
  st.textContent = '.nbfs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}' +
    '.nbfs-t{text-align:left;border:0;border-radius:22px;padding:16px 16px 14px;min-height:124px;display:flex;flex-direction:column;gap:6px;cursor:pointer;color:#111827;font:inherit;min-width:0;transition:transform .15s}.nbfs-t:active{transform:scale(.98)}' +
    '.nbfs-t .ic{margin-bottom:10px;display:flex;align-items:center;min-height:44px}.nbfs-t .ic img{width:44px;height:44px;border-radius:12px;object-fit:cover;display:block}' +
    '.nbfs-t b{font-size:18px;line-height:1.2;font-weight:800;word-break:break-word;display:block}.nbfs-t small{font-size:13px;color:#6b7280;line-height:1.35;display:block}' +
    '.nbfs-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 12px}.nbfs-bar button{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:12px;border:1px solid rgba(100,116,139,.35);background:transparent;color:inherit;font-weight:700;font-size:13px;cursor:pointer}' +
    '@media(max-width:639px){.nbfs-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.nbfs-t{padding:14px 12px;min-height:116px;border-radius:18px}.nbfs-t b{font-size:16px}}';
  document.head.appendChild(st);

  function val(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
  function norm(s) { var m = String(s || '').match(/\d+/); return m ? m[0] : String(s || '').toLowerCase().trim(); }

  window.nbFolderFilter = function (it, type, q) {
    var o = open[type];
    if (o) return pub[o] ? it.folderId === o : true;
    if (q) return true; // searching always looks everywhere
    return !(it.folderId && pub[it.folderId]);
  };

  function list(type, pid) {
    var cls = val(TY[type] + 'ClassFilter'), sub = val(TY[type] + 'SubjectFilter');
    return Object.keys(pub).map(function (k) { var f = pub[k]; f.id = k; return f; }).filter(function (f) {
      if (f.type !== type || (f.parentId || '') !== (pid || '')) return false;
      if (cls && f.cls && norm(f.cls) !== norm(cls)) return false;
      if (sub && f.subject && f.subject.toLowerCase() !== sub.toLowerCase()) return false;
      return true;
    }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function tile(f) {
    var pl = palOf(f), sf = Object.keys(pub).filter(function (k) { return pub[k].parentId === f.id; }).length, n = f.files != null ? f.files : f.count || 0;
    var meta = (f.count || 0) + ' file' + (f.count === 1 ? '' : 's') + (sf ? ' · ' + sf + ' folder' + (sf === 1 ? '' : 's') : '');
    var tag = [f.cls, f.subject].filter(Boolean).join(' · ');
    return '<button type="button" class="nbfs-t" data-f="' + esc(f.id) + '" style="background:' + pl[0] + '"><span class="ic">' + (f.thumb ? '<img alt="" loading="lazy" src="' + esc(f.thumb) + '">' : svg(pl[1])) + '</span><b>' + esc(f.name) + '</b><small>' + meta + (tag ? '<br>' + esc(tag) : '') + '</small></button>';
  }

  /* everything is inside folders: do not also say "Nothing found yet" under the folder tiles */
  function hideEmpty(grid, on) {
    var c = grid.firstElementChild; if (!c || grid.children.length !== 1) return;
    if (on && c.querySelector('h3') && !c.querySelector('button,a,img')) { c.style.display = 'none'; c.setAttribute('data-nbfe', '1'); }
    else if (!on && c.getAttribute('data-nbfe')) { c.style.display = ''; c.removeAttribute('data-nbfe'); }
  }
  /* used by the automatic class filter: is there any published folder of this type for this class? */
  window.nbFolderHas = function (type, cls) { var d = norm(cls); return Object.keys(pub).some(function (k) { var f = pub[k]; return f.type === type && f.cls && norm(f.cls) === d; }); };
  window.nbFolderN = function () { return Object.keys(pub).length; };
  function strip(type) {
    var grid = document.getElementById(TY[type] + 'Grid'); if (!grid || !grid.parentNode) return;
    var id = 'nbFol-' + type, box = document.getElementById(id);
    if (open[type] && !pub[open[type]]) open[type] = null;
    var o = open[type] && pub[open[type]], q = val(TY[type] + 'SearchInput');
    var tiles = q ? [] : list(type, o ? o.id : '');
    if (!tiles.length && !o) { if (box) box.remove(); hideEmpty(grid, false); return; }
    if (!box) {
      box = document.createElement('div'); box.id = id; box.style.cssText = 'margin:18px 0 18px;padding:0 2px'; grid.parentNode.insertBefore(box, grid);
      box.addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; open[type] = b.dataset.f || null; strip(type); if (window.filterItems) window.filterItems(type); });
    }
    var sig = (o ? o.id : '') + '|' + val(TY[type] + 'ClassFilter') + '|' + val(TY[type] + 'SubjectFilter') + '|' + !!q + '|' + tiles.map(function (f) { return f.id + f.count + f.name + (f.color || '') + (f.thumb ? f.thumb.length : 0); }).join(',');
    if (box.__sig === sig) return; box.__sig = sig;
    var bar = '';
    if (o) bar = '<div class="nbfs-bar"><button type="button" data-f="' + esc(o.parentId || '') + '"><i class="fa-solid fa-arrow-left"></i> ' + (o.parentId && pub[o.parentId] ? esc(pub[o.parentId].name) : 'All ' + LBL[type]) + '</button><b>' + esc(o.name) + '</b></div>';
    hideEmpty(grid, tiles.length > 0);
    box.innerHTML = bar + (tiles.length ? '<div class="nbfs-grid">' + tiles.map(tile).join('') + '</div>' : '');
  }
  /* page title number = every file in the folders shown (all levels) + loose files; inside a folder = that folder's files */
  window.nbFolderCount = function (type, loose, searching) {
    if (searching || !Object.keys(pub).length) return null;
    var o = open[type] && pub[open[type]], n;
    if (o) n = +o.count || 0; else n = list(type, '').reduce(function (s, f) { return s + (+f.count || 0); }, loose);
    return String(n) + (!o && window.hasMore ? '+' : '');
  };
  function all() { ['note', 'book', 'pyq'].forEach(strip); }

  function hook() {
    if (!window.filterItems) return setTimeout(hook, 400);
    var orig = window.filterItems;
    window.filterItems = function (t) { var r = orig.apply(this, arguments); try { strip(TY[t] ? t : ({ notes: 'note', books: 'book' })[t] || t); } catch (e) {} return r; };
    ['change', 'input'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (e.target && /(Class|Subject)Filter$|SearchInput$/.test(e.target.id || '')) setTimeout(all, 30); }, true); });
    fetch(DB + '/notes_bazar_folderpub.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      pub = v && typeof v === 'object' ? v : {}; all(); ['note', 'book', 'pyq'].forEach(function (t) { orig(t); }); try { window.NB.classes.apply(false); } catch (e) {}
    }).catch(function () {});
  }
  hook();
})();
