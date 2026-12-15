/* Notes Bazar - admin pages: Folder Management + Contributor Management.
 * Every change is checked by the Database Rules, which allow only the admin account;
 * this file runs the admin actions in the browser. It uses the existing admin look (a-card, a-btn ...). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var TN = { note: 'Notes', book: 'Books', pyq: 'PYQ' };

  /* ---- No Cloud Functions needed: every action below runs in the admin's browser and the Database Rules
   * decide whether it is allowed (only the admin account may write these paths). ---- */
  var TYPES = ['note', 'book', 'pyq'];
  function E(code, m) { var e = new Error(m || code); e.code = code; return e; }
  function needId(v) { if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(v || ''))) throw E('bad-input', 'Invalid id.'); return String(v); }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function str(v, max, min) { return typeof v === 'string' && v.length <= max && v.length >= (min || 0); }
  function clean(v, max) { return String(v == null ? '' : v).trim().slice(0, max); }
  function dbReq(method, path, body) {
    return window.NBA.token().then(function (tok) {
      if (!tok) throw E('auth', 'Please log in again.');
      var qi = path.indexOf('?'), base = qi < 0 ? path : path.slice(0, qi), extra = qi < 0 ? '' : '&' + path.slice(qi + 1);
      return fetch(window.NBA.dburl + '/' + base + '.json?auth=' + encodeURIComponent(tok) + extra, { method: method, body: body === undefined ? undefined : JSON.stringify(body) });
    }).then(function (r) {
      if (r.status === 401 || r.status === 403) throw E('denied', 'Not allowed. Publish the new Database Rules first, and log in as admin.');
      if (!r.ok) throw E('db', 'Database error (' + r.status + ').');
      return r.json().catch(function () { return null; });
    });
  }
  function dbUpdate(map) { return dbReq('PATCH', '', map); }          /* multi-path update (null deletes) */
  function dbSet(path, v) { return dbReq('PUT', path, v); }
  function auditEntry(upd, action, target, extra) {
    upd['notes_bazar_audit/' + newId()] = Object.assign({ t: Date.now(), by: 'admin', action: action, target: target || '' }, extra || {});
  }
  function cleanItem(sub, asType) {
    /* type 'other' = contributor typed a custom type; the admin chooses which page (Notes/Books/PYQ) it lives on */
    if (sub && sub.type === 'other') { sub = Object.assign({}, sub, { type: TYPES.indexOf(asType) >= 0 ? asType : 'note' }); }
    if (!sub || TYPES.indexOf(sub.type) < 0 || !str(sub.title, 120, 1)) throw E('bad-input', 'This upload is not valid.');
    var item = { type: sub.type, title: sub.title, className: str(sub.className, 60) ? sub.className : '', subject: str(sub.subject, 80) ? sub.subject : 'General', description: str(sub.description, 1000) ? sub.description : '', createdAt: sub.createdAt || Date.now() };
    if (str(sub.chapter, 120, 1)) item.chapter = sub.chapter;
    if (str(sub.customType, 40, 1)) item.customType = sub.customType;
    if (sub.fileLink) {
      if (!/^https:\/\/[^ ]{4,500}$/.test(sub.fileLink)) throw E('bad-input', 'Invalid link.');
      item.fileLink = sub.fileLink; item.fileName = str(sub.fileName, 160) ? sub.fileName : 'Drive Folder / PDF';
    } else { item.hasFile = true; item.fileName = str(sub.fileName, 160, 1) ? sub.fileName : 'document.pdf'; }
    if (sub.uname) item.by = String(sub.uname).slice(0, 40);
    return item;
  }
  function rebuildPublic() {
    return Promise.all([dbReq('GET', 'notes_bazar_folders'), dbReq('GET', 'notes_bazar_data?orderBy=%22folderId%22&startAt=%22%22')]).then(function (v) {
      var folders = v[0] || {}, items = v[1] || {}, own = {}, pub = {}, memo = {};
      Object.keys(items).forEach(function (k) { var f = items[k] && items[k].folderId; if (f) own[f] = (own[f] || 0) + 1; });
      function total(id, seen) {
        if (memo[id] != null) return memo[id];
        if (seen[id]) return 0; seen[id] = 1;
        var n = own[id] || 0;
        Object.keys(folders).forEach(function (k) { if (folders[k] && folders[k].parentId === id) n += total(k, seen); });
        return (memo[id] = n);
      }
      function visible(id, d) {
        var f = folders[id]; if (!f || f.published !== true || d > 8 || !total(id, {})) return false;
        return !f.parentId || visible(f.parentId, d + 1);
      }
      Object.keys(folders).forEach(function (id) {
        var f = folders[id];
        if (visible(id, 0)) pub[id] = { name: f.name, type: f.type, cls: f.cls || '', subject: f.subject || '', parentId: f.parentId || '', order: f.createdAt || 0, thumb: f.thumb || '', count: total(id, {}), files: own[id] || 0 };
      });
      return dbSet('notes_bazar_folderpub', Object.keys(pub).length ? pub : null);
    });
  }
  var OPS = {
    nbStudentList: function (d) {
      var q = String((d && d.q) || '').trim().toLowerCase().slice(0, 60), norm = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }, nq = norm(q);
      return Promise.all([dbReq('GET', 'notes_bazar_directory?orderBy=%22%24key%22&limitToFirst=3000'), dbReq('GET', 'notes_bazar_contrib'), dbReq('GET', 'notes_bazar_users?shallow=true'), dbReq('GET', 'notes_bazar_deleted?shallow=true').catch(function () { return null; })]).then(function (v) {
        var dir = v[0] || {}, con = v[1] || {}, live = v[2] || {}, gone = v[3] || {}, out = [];
        Object.keys(dir).forEach(function (uid) {
          var e = dir[uid]; if (!e || !e.userId) return;
          if (!live[uid] || gone[uid]) return; /* removed accounts never show here */
          var userId = String(e.userId), name = e.name || userId;
          if (q && !(userId.indexOf(q) >= 0 || name.toLowerCase().indexOf(q) >= 0 || uid.toLowerCase() === q || (nq && (norm(userId).indexOf(nq) >= 0 || norm(name).indexOf(nq) >= 0)))) return;
          out.push({ uid: uid, userId: userId, name: name, contributor: !!(con[uid] && con[uid].on === true), created: e.ts || 0 });
        });
        out.sort(function (a, b) { return (b.contributor - a.contributor) || (b.created - a.created); });
        return { users: out.slice(0, 100), next: null };
      });
    },
    nbStudentStats: function (d) {
      var uid = needId(d && d.uid);
      return dbReq('GET', 'notes_bazar_submissions?orderBy=%22uid%22&equalTo=' + encodeURIComponent(JSON.stringify(uid))).then(function (all) {
        var s = { total: 0, pending: 0, approved: 0, rejected: 0 }; all = all || {};
        Object.keys(all).forEach(function (k) { s.total++; if (s[all[k].status] !== undefined) s[all[k].status]++; });
        return s;
      });
    },
    nbSetContributor: function (d) {
      var uid = needId(d && d.uid), on = d && d.on === true;
      return dbReq('GET', 'notes_bazar_directory/' + uid).then(function (e) {
        if (!e || !e.userId) throw E('bad-input', 'This student has not logged in since the update, so they are not in the list yet.');
        var upd = {}; upd['notes_bazar_contrib/' + uid] = on ? { on: true, userId: String(e.userId).slice(0, 40), since: Date.now() } : null;
        auditEntry(upd, on ? 'contributor.authorize' : 'contributor.deauthorize', uid, { userId: e.userId });
        return dbUpdate(upd).then(function () { return { ok: true, contributor: on }; });
      });
    },
    nbSubApprove: function (d) {
      var sid = needId(d && d.sid);
      return dbReq('GET', 'notes_bazar_submissions/' + sid).then(function (sub) {
        if (!sub || sub.status === 'approved') throw E('bad-input', 'This upload is already approved or missing.');
        var item = cleanItem(sub, d.asType);
        var dupP = sub.hash ? dbReq('GET', 'notes_bazar_hashidx/' + sub.hash) : Promise.resolve(null);
        return dupP.then(function (dup) {
          if (dup && dup !== sid) throw E('exists', 'This file was already uploaded (duplicate).');
          if (d.folderId) item.folderId = needId(d.folderId);
          return item.hasFile ? dbReq('GET', 'notes_bazar_subfiles/' + sid) : null;
        }).then(function (f) {
          var upd = {};
          if (item.hasFile) { if (typeof f !== 'string' || !f) throw E('bad-input', 'The uploaded file is missing.'); upd['notes_bazar_files/' + sid] = f; }
          upd['notes_bazar_data/' + sid] = item;
          upd['notes_bazar_submissions/' + sid + '/status'] = 'approved';
          upd['notes_bazar_submissions/' + sid + '/itemId'] = sid;
          upd['notes_bazar_submissions/' + sid + '/updatedAt'] = Date.now();
          upd['notes_bazar_submissions/' + sid + '/reason'] = null;
          if (sub.hash) upd['notes_bazar_hashidx/' + sub.hash] = sid;
          upd['notes_bazar_subfiles/' + sid] = null;
          auditEntry(upd, 'submission.approve', sid, { title: item.title });
          return dbUpdate(upd);
        });
      }).then(function () { return { ok: true }; });
    },
    nbSubReject: function (d) {
      var sid = needId(d && d.sid), reason = clean(d && d.reason, 300);
      if (!reason) throw E('bad-input', 'Please write a reason.');
      return dbReq('GET', 'notes_bazar_submissions/' + sid).then(function (sub) {
        if (!sub || sub.status === 'approved') throw E('bad-input', 'Cannot reject this upload.');
        var upd = {}; upd['notes_bazar_submissions/' + sid + '/status'] = 'rejected'; upd['notes_bazar_submissions/' + sid + '/reason'] = reason; upd['notes_bazar_submissions/' + sid + '/updatedAt'] = Date.now();
        auditEntry(upd, 'submission.reject', sid, { reason: reason });
        return dbUpdate(upd);
      }).then(function () { return { ok: true }; });
    },
    nbSubDelete: function (d) {
      var sid = needId(d && d.sid);
      return dbReq('GET', 'notes_bazar_submissions/' + sid).then(function (sub) {
        if (!sub) return { ok: true };
        var upd = {}; upd['notes_bazar_submissions/' + sid] = null; upd['notes_bazar_subfiles/' + sid] = null; upd['notes_bazar_revisions/' + sid] = null;
        if (sub.status === 'approved') { upd['notes_bazar_data/' + sid] = null; upd['notes_bazar_files/' + sid] = null; }
        if (sub.hash) upd['notes_bazar_hashidx/' + sub.hash] = null;
        auditEntry(upd, 'submission.delete', sid, { was: sub.status });
        return dbUpdate(upd).then(function () { return { ok: true }; });
      });
    },
    nbRevApprove: function (d) {
      var sid = needId(d && d.sid);
      return Promise.all([dbReq('GET', 'notes_bazar_revisions/' + sid), dbReq('GET', 'notes_bazar_submissions/' + sid), dbReq('GET', 'notes_bazar_data/' + sid)]).then(function (v) {
        var rev = v[0], sub = v[1], cur = v[2];
        if (!rev || !sub || sub.status !== 'approved') throw E('bad-input', 'Nothing to approve.');
        var item = cleanItem(Object.assign({}, sub, rev), cur && cur.type);
        if (cur && cur.folderId) item.folderId = cur.folderId;
        if (cur && cur.createdAt) item.createdAt = cur.createdAt;
        var upd = {}; upd['notes_bazar_data/' + sid] = item; upd['notes_bazar_revisions/' + sid] = null;
        if (item.fileLink) upd['notes_bazar_files/' + sid] = null;
        return (item.hasFile ? dbReq('GET', 'notes_bazar_subfiles/' + sid) : Promise.resolve(null)).then(function (f) {
          if (typeof f === 'string' && f) { upd['notes_bazar_files/' + sid] = f; upd['notes_bazar_subfiles/' + sid] = null; }
          auditEntry(upd, 'revision.approve', sid, { title: item.title });
          return dbUpdate(upd);
        });
      }).then(function () { return { ok: true }; });
    },
    nbRevReject: function (d) {
      var sid = needId(d && d.sid), reason = clean(d && d.reason, 300);
      if (!reason) throw E('bad-input', 'Please write a reason.');
      return dbReq('GET', 'notes_bazar_revisions/' + sid).then(function (rev) {
        if (!rev) throw E('bad-input', 'Nothing to reject.');
        var upd = {}; upd['notes_bazar_revisions/' + sid + '/status'] = 'rejected'; upd['notes_bazar_revisions/' + sid + '/reason'] = reason;
        auditEntry(upd, 'revision.reject', sid, { reason: reason });
        return dbUpdate(upd);
      }).then(function () { return { ok: true }; });
    },
    nbFolderSave: function (d) {
      var name = clean(d && d.name, 80);
      if (!name || TYPES.indexOf(d.type) < 0) throw E('bad-input', 'Enter a folder name.');
      var thumb = clean(d.thumb, 40000);
      if (thumb && !/^(https:\/\/[^ ]{4,400}|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+)$/.test(thumb)) throw E('bad-input', 'Thumbnail is not valid.');
      var cls = clean(d.cls, 20), subject = clean(d.subject, 40), id = d.id ? needId(d.id) : newId(), parent = d.parentId ? needId(d.parentId) : '';
      if (parent === id) throw E('bad-input', 'A folder cannot be inside itself.');
      return Promise.all([dbReq('GET', 'notes_bazar_folders/' + id), dbReq('GET', 'notes_bazar_folders')]).then(function (v) {
        var old = v[0] || {}, all = v[1] || {};
        if (parent) {
          var p = all[parent]; if (!p || p.type !== d.type) throw E('bad-input', 'Parent folder not found.');
          for (var c = p, n = 0; c && n < 12; n++, c = c.parentId && all[c.parentId]) if (c.parentId === id) throw E('bad-input', 'A folder cannot be moved inside its own sub-folder.');
        }
        var rec = { name: name, type: d.type, cls: cls, subject: subject, parentId: parent, thumb: thumb, order: old.order || old.createdAt || Date.now(), published: d.published === true, createdAt: old.createdAt || Date.now(), updatedAt: Date.now() };
        var upd = {}; upd['notes_bazar_folders/' + id] = rec; auditEntry(upd, old.createdAt ? 'folder.edit' : 'folder.create', id, { name: name });
        return dbUpdate(upd);
      }).then(rebuildPublic).then(function () { return { ok: true, id: id }; });
    },
    nbFolderDelete: function (d) {
      /* Deletes ONLY the folder. Files and sub-folders move up one level (to the parent folder, or the main list). */
      var id = needId(d && d.id), to = d.mode === 'move' ? needId(d.toFolder) : null;
      if (to === id) throw E('bad-input', 'Pick a different folder.');
      return Promise.all([dbReq('GET', 'notes_bazar_folders'), dbReq('GET', 'notes_bazar_data?orderBy=%22folderId%22&startAt=%22%22')]).then(function (v) {
        var all = v[0] || {}, items = v[1] || {}, me = all[id] || {};
        if (to && !all[to]) throw E('bad-input', 'Target folder not found.');
        var up = to || (me.parentId && all[me.parentId] ? me.parentId : null), upd = {}; upd['notes_bazar_folders/' + id] = null;
        Object.keys(items).forEach(function (k) { if (items[k] && items[k].folderId === id) upd['notes_bazar_data/' + k + '/folderId'] = up; });
        Object.keys(all).forEach(function (k) { if (all[k] && all[k].parentId === id) upd['notes_bazar_folders/' + k + '/parentId'] = up || ''; });
        auditEntry(upd, 'folder.delete', id, { mode: d.mode === 'move' ? 'move' : 'up', to: up || '' });
        return dbUpdate(upd);
      }).then(rebuildPublic).then(function () { return { ok: true }; });
    },
    nbItemsMove: function (d) {
      var ids = Array.isArray(d && d.ids) ? d.ids.slice(0, 200).map(needId) : [];
      if (!ids.length) throw E('bad-input', 'Select items first.');
      var to = d.folderId ? needId(d.folderId) : null;
      return (to ? dbReq('GET', 'notes_bazar_folders/' + to) : Promise.resolve(null)).then(function (fo) {
        if (to && !fo) throw E('bad-input', 'Target folder not found.');
        return Promise.all(ids.map(function (id) { return dbReq('GET', 'notes_bazar_data/' + id).then(function (it) { return [id, it]; }); })).then(function (rows) {
          var upd = {}, n = 0;
          rows.forEach(function (r) { var it = r[1]; if (!it) return; if (fo && it.type !== fo.type) return; upd['notes_bazar_data/' + r[0] + '/folderId'] = to; n++; });
          if (!n) return { ok: true, moved: 0 };
          auditEntry(upd, 'items.move', to || 'root', { n: n });
          return dbUpdate(upd).then(rebuildPublic).then(function () { return { ok: true, moved: n }; });
        });
      });
    }
  };
  function call(name, data) {
    try { if (!OPS[name]) return Promise.reject(E('nofn', 'Unknown action.')); return Promise.resolve(OPS[name](data || {})); }
    catch (e) { return Promise.reject(e); }
  }
  function msg(t) { try { if (window.showToast) return window.showToast(t); } catch (e) {} alert(t); }
  function fail(e) { msg((e && e.message) || 'Something went wrong.'); }
  function get(path, q) {
    return window.NBA.token().then(function (tok) {
      if (!tok) throw new Error('Please log in again.');
      return fetch(window.NBA.dburl + '/' + path + '.json?auth=' + encodeURIComponent(tok) + (q || '')).then(function (r) {
        if (!r.ok) throw new Error('Could not read ' + path + ' (rules not updated yet?).');
        return r.json();
      });
    });
  }
  function when(t) { try { return new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }

  /* =========================================================== FOLDER MANAGEMENT */
  var F = { type: 'note', folders: null, sel: {}, cur: '', busy: false };
  var PAL = [['#ede9fe', '#6d4ff0'], ['#dbeafe', '#2b7de9'], ['#ffedd5', '#e8902a'], ['#dcfce7', '#17a34a'], ['#fce7f3', '#d6409f'], ['#fef9c3', '#ca9a04'], ['#cffafe', '#0e9bb5'], ['#fee2e2', '#e0483f'], ['#e0e7ff', '#4f5bd5'], ['#ecfccb', '#65a30d']];
  var KNOWN = { math: 0, maths: 0, mathematics: 0, science: 3, sst: 2, 'social science': 2, english: 1, hindi: 4, physics: 6, chemistry: 7, biology: 9, sanskrit: 5, computer: 8, 'general knowledge': 5, gk: 5 };
  function palFor(sub) {
    var k = String(sub || '').toLowerCase().trim(); if (!k) return PAL[8];
    if (KNOWN[k] != null) return PAL[KNOWN[k]];
    var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return PAL[h % PAL.length];
  }
  var FOLDER_SVG = function (c) { return '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'; };
  var css = document.createElement('style');
  css.textContent = '.nbf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px;padding:6px 14px 16px}' +
    '.nbf-t{position:relative;text-align:left;border:0;border-radius:22px;padding:16px 16px 14px;min-height:132px;display:flex;flex-direction:column;gap:6px;cursor:pointer;color:#111827;font:inherit;min-width:0}' +
    '.nbf-t .ic{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.nbf-t .ic img{width:44px;height:44px;border-radius:12px;object-fit:cover}' +
    '.nbf-t b{font-size:18px;line-height:1.2;font-weight:800;word-break:break-word}.nbf-t small{font-size:13px;color:#6b7280;line-height:1.35}' +
    '.nbf-t .nbf-dots{border:0;background:transparent;font-size:20px;line-height:1;padding:4px 8px;cursor:pointer;color:#374151;border-radius:10px}' +
    '.nbf-menu{position:absolute;right:10px;top:44px;z-index:5;background:#fff;color:#111827;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.2);padding:6px;min-width:150px;display:none}.nbf-menu.on{display:block}' +
    '.nbf-menu button{display:block;width:100%;text-align:left;border:0;background:transparent;padding:9px 12px;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;color:inherit}.nbf-menu button:hover{background:#f3f4f6}.nbf-menu .red{color:#dc2626}' +
    '.nbf-add{background:#f3e8ff;color:#6b21a8}.nbf-new{font-size:11px;font-weight:800;background:#e9d5ff;color:#6b21a8;border-radius:999px;padding:4px 10px}' +
    '.nbf-crumb{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:4px 14px 8px;font-size:13px}.nbf-crumb button{border:0;background:transparent;color:var(--a-text);font-weight:700;cursor:pointer;padding:4px 6px;border-radius:8px}.nbf-crumb button:hover{background:var(--a-hover)}' +
    '@media(max-width:520px){.nbf-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:6px 10px 14px}.nbf-t{padding:14px 12px;min-height:120px;border-radius:18px}.nbf-t b{font-size:16px}}';
  try { (document.head || document.documentElement).appendChild(css); } catch (e) {}

  function items() { var c = window.NBA.ctx(); return (c && c.items) || []; }
  function ofType() { var o = F.folders || {}; return Object.keys(o).map(function (id) { var f = o[id]; f.id = id; return f; }).filter(function (f) { return f && f.type === F.type; }).sort(function (a, b) { return (a.order || a.createdAt || 0) - (b.order || b.createdAt || 0); }); }
  function kids(pid) { return ofType().filter(function (f) { return (f.parentId || '') === (pid || ''); }); }
  function countIn(id) { return items().filter(function (i) { return i.folderId === id; }).length; }
  function pathOf(id) { var p = [], c = F.folders && F.folders[id], n = 0; while (c && n++ < 12) { p.unshift(c.name); c = c.parentId && F.folders[c.parentId]; } return p; }
  function descendants(id) { var out = {}, st = [id]; while (st.length) { var x = st.pop(); ofType().forEach(function (f) { if (f.parentId === x && !out[f.id]) { out[f.id] = 1; st.push(f.id); } }); } return out; }
  function subjectList() {
    var o = [], sel = $('notesSubjectFilter');
    if (sel) [].forEach.call(sel.options, function (op) { if (op.value) o.push(op.value); });
    if (!o.length) o = ['Math', 'Science', 'SST', 'English', 'Hindi', 'Physics', 'Chemistry', 'Biology'];
    return o;
  }
  function classList() { var a = []; for (var i = 1; i <= 12; i++) a.push('Class ' + i); return a; }

  function folderRender(el) {
    el = el || $('adminPanel-folders'); if (!el) return;
    if (F.folders === null) {
      el.innerHTML = '<div class="a-empty"><i class="fa-solid fa-spinner fa-spin"></i>Loading folders…</div>';
      get('notes_bazar_folders').then(function (v) { F.folders = v || {}; folderRender(el); }, function (e) { F.folders = {}; fail(e); folderRender(el); });
      return;
    }
    if (F.cur && !F.folders[F.cur]) F.cur = '';
    var tabs = ['note', 'book', 'pyq'].map(function (t) { return '<button type="button" class="a-btn' + (t === F.type ? ' pri' : '') + '" data-ft="' + t + '">' + TN[t] + '</button>'; }).join(' ');
    var crumb = '<div class="nbf-crumb"><button data-go="">All ' + TN[F.type] + ' folders</button>';
    if (F.cur) { var ids = [], c = F.folders[F.cur], n = 0; while (c && n++ < 12) { ids.unshift(c.id || ''); c = c.parentId && F.folders[c.parentId]; } var cc = F.folders[F.cur]; crumb = '<div class="nbf-crumb"><button data-go="">All ' + TN[F.type] + ' folders</button>'; var chain = [], cur = F.cur; n = 0; while (cur && F.folders[cur] && n++ < 12) { chain.unshift(cur); cur = F.folders[cur].parentId; } chain.forEach(function (id) { crumb += ' › <button data-go="' + esc(id) + '">' + esc(F.folders[id].name) + '</button>'; }); }
    crumb += '</div>';
    var tiles = kids(F.cur).map(function (f) {
      var pl = palFor(f.subject), nf = countIn(f.id), ns = kids(f.id).length;
      var meta = nf + ' file' + (nf === 1 ? '' : 's') + (ns ? ' · ' + ns + ' folder' + (ns === 1 ? '' : 's') : '');
      var tag = [f.cls, f.subject].filter(Boolean).join(' · ');
      return '<div class="nbf-t nbf-drop" data-open="' + esc(f.id) + '" data-fid="' + esc(f.id) + '" style="background:' + pl[0] + '" role="button" tabindex="0">' +
        '<div class="ic">' + (f.thumb ? '<img alt="" src="' + esc(f.thumb) + '">' : FOLDER_SVG(pl[1])) + '<button type="button" class="nbf-dots" data-menu="' + esc(f.id) + '" aria-label="Folder options">⋮</button></div>' +
        '<b>' + esc(f.name) + '</b><small>' + meta + (tag ? '<br>' + esc(tag) : '') + '<br>' + (f.published ? (nf || ns ? 'Published' : 'Published · empty (hidden)') : 'Draft · hidden') + '</small>' +
        '<div class="nbf-menu" data-mfor="' + esc(f.id) + '"><button data-act="open" data-id="' + esc(f.id) + '">Open</button><button data-act="edit" data-id="' + esc(f.id) + '">Edit</button><button data-act="pub" data-id="' + esc(f.id) + '">' + (f.published ? 'Unpublish' : 'Publish') + '</button><button class="red" data-act="del" data-id="' + esc(f.id) + '">Delete folder</button></div></div>';
    }).join('') + '<button type="button" class="nbf-t nbf-add" data-act="new"><div class="ic"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#9333ea" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10v5M9.5 12.5h5"/></svg><span class="nbf-new">New</span></div><b>' + (F.cur ? 'Add sub-folder' : 'Add Folder') + '</b><small>Create your folder</small></button>';
    var all = ofType(), opts = '<option value="">Move to…</option><option value="__root">Main list (no folder)</option>' + all.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(pathOf(f.id).join(' / ')) + '</option>'; }).join('');
    var its = items().filter(function (i) { return i.type === F.type && !i.private && (F.cur ? i.folderId === F.cur : !i.folderId); });
    var nsel = Object.keys(F.sel).length, parentId = F.cur && F.folders[F.cur] && F.folders[F.cur].parentId;
    var ih = its.length ? its.slice(0, 400).map(function (i) {
      return '<div class="a-row nbf-item" draggable="true" data-iid="' + esc(i.id) + '" style="align-items:center;gap:10px;flex-wrap:wrap">' +
        '<input type="checkbox" data-sel="' + esc(i.id) + '"' + (F.sel[i.id] ? ' checked' : '') + ' aria-label="Select">' +
        '<div class="tx" style="flex:1;min-width:140px"><b>' + esc(i.title) + '</b><span>' + esc(i.className || '') + (i.subject ? ' · ' + esc(i.subject) : '') + '</span></div>' +
        (F.cur ? '<button class="a-btn" data-out="' + esc(i.id) + '" title="Remove from this folder"><i class="fa-solid fa-arrow-up-from-bracket"></i> Move out</button>' : '') +
        '<select class="a-btn" data-mv="' + esc(i.id) + '" aria-label="Move to folder" style="max-width:170px">' + opts.replace('>Move to…', '>Move to folder') + '</select></div>';
    }).join('') : '<div class="a-empty"><i class="fa-solid fa-file-lines"></i>' + (F.cur ? 'This folder has no files yet. Open the Main list and move files here.' : 'All ' + TN[F.type] + ' files are already inside folders.') + '</div>';
    el.innerHTML = '<section class="a-card"><div class="a-ch"><h3><i class="fa-solid fa-folder-tree"></i> Folders</h3><div style="display:flex;gap:6px;flex-wrap:wrap">' + tabs + '</div></div>' + crumb + '<div class="nbf-grid">' + tiles + '</div></section>' +
      '<section class="a-card"><div class="a-ch"><h3><i class="fa-solid fa-file-lines"></i> ' + (F.cur ? esc(F.folders[F.cur].name) + ' – files' : TN[F.type] + ' in main list') + '</h3>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span style="font-size:12px;color:var(--a-mute)">' + nsel + ' selected</span><select class="a-btn" id="nbfBulk">' + opts + '</select><button class="a-btn" data-act="bulk"' + (nsel ? '' : ' disabled') + '>Move</button></div></div>' +
      '<p style="padding:0 14px;font-size:12px;color:var(--a-mute);margin:0 0 6px">Click a folder to open it. Drag a file onto a folder, use “Move to folder”, or tick several and press Move. Deleting a folder never deletes files.</p>' + ih + '</section>';
    wireFolders(el);
  }

  function reloadFolders(el) { F.folders = null; F.sel = {}; folderRender(el); }
  function doMove(ids, to, el) {
    if (!ids.length) return;
    call('nbItemsMove', { ids: ids, folderId: to === '__root' ? null : to }).then(function (r) {
      msg(r.moved + ' file(s) moved.'); (window.NBA.refresh() || Promise.resolve()).then(function () { reloadFolders(el); }, function () { reloadFolders(el); });
    }, fail);
  }
  function readFile(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () { var c = document.createElement('canvas'), s = Math.min(1, 240 / Math.max(im.width, im.height)); c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.7)); };
        im.onerror = function () { rej(new Error('Image not readable')); }; im.src = fr.result;
      };
      fr.onerror = function () { rej(new Error('Image not readable')); }; fr.readAsDataURL(file);
    });
  }
  function folderForm(f, el) {
    var old = $('nbfForm'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'nbfForm';
    w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.55);display:grid;place-items:center;padding:16px';
    var inp = 'width:100%;margin:4px 0 10px;padding:9px;border-radius:10px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-text);box-sizing:border-box';
    var subs = subjectList(), curSub = f ? f.subject || '' : '', isOther = !!curSub && subs.indexOf(curSub) < 0;
    var banned = f ? descendants(f.id) : {}, parentOpts = '<option value="">Main level (no parent)</option>' + ofType().filter(function (x) { return !f || (x.id !== f.id && !banned[x.id]); }).map(function (x) { var sel = (f ? f.parentId : F.cur) === x.id ? ' selected' : ''; return '<option value="' + esc(x.id) + '"' + sel + '>' + esc(pathOf(x.id).join(' / ')) + '</option>'; }).join('');
    w.innerHTML = '<div class="a-card" style="width:min(460px,100%);max-height:92vh;overflow:auto;padding:16px;box-sizing:border-box">' +
      '<h3 style="margin:0 0 12px">' + (f ? 'Edit folder' : 'New ' + TN[F.type] + ' folder') + '</h3>' +
      '<label style="font-size:12px">Folder name</label><input id="nbfName" maxlength="80" style="' + inp + '" value="' + esc(f ? f.name : '') + '">' +
      '<label style="font-size:12px">Class</label><select id="nbfCls" style="' + inp + '"><option value="">All classes</option>' + classList().map(function (c) { return '<option' + (f && f.cls === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
      '<label style="font-size:12px">Subject</label><select id="nbfSub" style="' + inp + '"><option value="">No subject</option>' + subs.map(function (c) { return '<option' + (curSub === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '<option value="__other"' + (isOther ? ' selected' : '') + '>Other…</option></select>' +
      '<input id="nbfSubOther" maxlength="40" placeholder="Type the subject name" style="' + inp + (isOther ? '' : ';display:none') + '" value="' + (isOther ? esc(curSub) : '') + '">' +
      '<label style="font-size:12px">Inside folder</label><select id="nbfParent" style="' + inp + '">' + parentOpts + '</select>' +
      '<label style="font-size:12px">Thumbnail (optional – a colour icon per subject is used if you skip it)</label>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0 12px"><div id="nbfThumbPrev" style="width:54px;height:54px;border-radius:14px;overflow:hidden;display:grid;place-items:center;flex:none"></div><input id="nbfThumb" type="file" accept="image/*" style="flex:1;min-width:0;max-width:100%"><button type="button" class="a-btn" id="nbfThumbClr">Remove</button></div>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-bottom:14px"><input type="checkbox" id="nbfPub"' + (f && f.published ? ' checked' : '') + '> Publish (students see it once it has at least one file)</label>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="a-btn" id="nbfCancel">Cancel</button><button class="a-btn pri" id="nbfSave">Save</button></div></div>';
    ($('adminDashboardModal') || document.body).appendChild(w);
    var thumb = f ? f.thumb || '' : '';
    function subVal() { var v = $('nbfSub').value; return v === '__other' ? $('nbfSubOther').value.trim() : v; }
    function prev() { var p = $('nbfThumbPrev'), pl = palFor(subVal()); p.style.background = pl[0]; p.innerHTML = thumb ? '<img alt="" src="' + esc(thumb) + '" style="width:100%;height:100%;object-fit:cover">' : FOLDER_SVG(pl[1]); }
    prev();
    $('nbfSub').onchange = function () { $('nbfSubOther').style.display = this.value === '__other' ? '' : 'none'; prev(); };
    $('nbfSubOther').oninput = prev;
    $('nbfCancel').onclick = function () { w.remove(); };
    $('nbfThumbClr').onclick = function () { thumb = ''; prev(); };
    $('nbfThumb').onchange = function (e) { var fl = e.target.files && e.target.files[0]; if (!fl) return; readFile(fl).then(function (d) { thumb = d; prev(); }, fail); };
    $('nbfSave').onclick = function () {
      var name = $('nbfName').value.trim(); if (!name) { msg('Enter a folder name.'); return; }
      if ($('nbfSub').value === '__other' && !subVal()) { msg('Type the subject name.'); return; }
      $('nbfSave').disabled = true;
      call('nbFolderSave', { id: f ? f.id : undefined, name: name, type: F.type, cls: $('nbfCls').value, subject: subVal(), parentId: $('nbfParent').value, thumb: thumb, published: $('nbfPub').checked }).then(function () { w.remove(); window.NBA.refresh && window.NBA.refresh(); reloadFolders(el); }, function (e) { $('nbfSave').disabled = false; fail(e); });
    };
  }
  function delFlow(f, el) {
    var n = countIn(f.id), k = kids(f.id).length, up = f.parentId && F.folders[f.parentId] ? '"' + F.folders[f.parentId].name + '"' : 'the main list';
    var m = 'Delete the folder "' + f.name + '"?\n\nOnly the folder is deleted. ' + (n ? n + ' file(s) ' : '') + (n && k ? 'and ' : '') + (k ? k + ' sub-folder(s) ' : '') + (n || k ? 'will move to ' + up + '.' : 'It is empty.') + '\nNo file is deleted.';
    if (!confirm(m)) return;
    call('nbFolderDelete', { id: f.id, mode: 'up' }).then(function () { if (F.cur === f.id) F.cur = f.parentId || ''; window.NBA.refresh && window.NBA.refresh(); reloadFolders(el); }, fail);
  }
  function closeMenus(el) { [].forEach.call(el.querySelectorAll('.nbf-menu.on'), function (m) { m.classList.remove('on'); }); }
  function wireFolders(el) {
    if (el.__nbfWired) return; el.__nbfWired = true;
    el.addEventListener('click', function (e) {
      var d = e.target.closest('[data-menu]');
      if (d) { e.stopPropagation(); var m = el.querySelector('[data-mfor="' + d.dataset.menu + '"]'), was = m && m.classList.contains('on'); closeMenus(el); if (m && !was) m.classList.add('on'); return; }
      var t = e.target.closest('[data-ft],[data-act],[data-go],[data-out],[data-open]'); closeMenus(el); if (!t) return;
      if (t.dataset.ft) { F.type = t.dataset.ft; F.sel = {}; F.cur = ''; folderRender(el); return; }
      if (t.dataset.go != null && t.hasAttribute('data-go')) { F.cur = t.dataset.go; F.sel = {}; folderRender(el); return; }
      if (t.dataset.out) { var fo = F.folders[F.cur], to = fo && fo.parentId ? fo.parentId : '__root'; doMove([t.dataset.out], to, el); return; }
      var a = t.dataset.act, id = t.dataset.id || (a ? '' : t.dataset.open), f = id && F.folders[id]; if (f) f.id = id;
      if (!a && t.dataset.open) { F.cur = t.dataset.open; F.sel = {}; folderRender(el); return; }
      if (a === 'open' && f) { F.cur = id; F.sel = {}; folderRender(el); }
      else if (a === 'new') folderForm(null, el);
      else if (a === 'edit' && f) folderForm(f, el);
      else if (a === 'del' && f) delFlow(f, el);
      else if (a === 'pub' && f) call('nbFolderSave', { id: id, name: f.name, type: f.type, cls: f.cls || '', subject: f.subject || '', parentId: f.parentId || '', thumb: f.thumb || '', published: !f.published }).then(function () { reloadFolders(el); }, fail);
      else if (a === 'bulk') { var to2 = $('nbfBulk').value; if (!to2) { msg('Choose where to move.'); return; } doMove(Object.keys(F.sel), to2, el); }
    });
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.sel) { if (t.checked) F.sel[t.dataset.sel] = 1; else delete F.sel[t.dataset.sel]; folderRender(el); return; }
      if (t.dataset && t.dataset.mv && t.value) doMove([t.dataset.mv], t.value, el);
    });
    var drag = null;
    el.addEventListener('dragstart', function (e) { var r = e.target.closest && e.target.closest('.nbf-item'); if (r) { drag = r.dataset.iid; try { e.dataTransfer.setData('text/plain', drag); } catch (x) {} } });
    el.addEventListener('dragover', function (e) { if (drag && e.target.closest('.nbf-drop')) e.preventDefault(); });
    el.addEventListener('drop', function (e) { var d = e.target.closest('.nbf-drop'); if (!drag || !d) return; e.preventDefault(); var ids = F.sel[drag] ? Object.keys(F.sel) : [drag]; drag = null; doMove(ids, d.dataset.fid, el); });
  }

  /* ===== Settings page: "Account zaroori" switch (strict mode) ===== */
  function strictCard() {
    var host = $('adminPanel-settings'); if (!host || $('nbStrictCard') || !window.NBA || !window.NBA.token) return;
    var c = document.createElement('section'); c.id = 'nbStrictCard'; c.className = 'a-card';
    c.innerHTML = '<div class="a-ch"><h3><i class="fa-solid fa-user-lock"></i> Account required</h3></div><div class="a-row" style="align-items:center;gap:12px"><div class="tx" style="flex:1"><b>Bina login/create account kuch kaam na kare</b><span id="nbStrictTxt">Loading…</span></div><label style="display:inline-flex;align-items:center;gap:8px;font-weight:700"><input type="checkbox" id="nbStrictSw" disabled> <span id="nbStrictLbl">…</span></label></div>';
    host.insertBefore(c, host.firstChild);
    var sw = $('nbStrictSw');
    var show = function (on) { sw.checked = on; sw.disabled = false; $('nbStrictLbl').textContent = on ? 'ON' : 'OFF'; $('nbStrictTxt').textContent = on ? 'ON: kisi bhi cheez par click karte hi Create Account / Login khulega.' : 'OFF: bina account ke bhi site use ho sakti hai (login menu har baar site kholne par phir bhi aayega).'; };
    fetch(window.NBA.dburl + '/notes_bazar_cfg/strict.json').then(function (r) { return r.json(); }).then(function (v) { show(v !== false); }, function () { show(true); });
    sw.onchange = function () {
      var on = sw.checked; sw.disabled = true;
      window.NBA.token().then(function (t) { return fetch(window.NBA.dburl + '/notes_bazar_cfg/strict.json?auth=' + encodeURIComponent(t), { method: 'PUT', body: JSON.stringify(on) }); })
        .then(function (r) { if (!r.ok) throw new Error('Not saved (rules not updated yet?)'); show(on); msg(on ? 'Account zaroori: ON' : 'Account zaroori: OFF (guests allowed)'); }, function (e) { show(!on); fail(e); })
        .catch(function (e) { show(!on); fail(e); });
    };
  }
  setInterval(function () { if (!document.hidden) strictCard(); }, 2000);

  window.NBFolders = { adminRender: folderRender, reset: function () { F.folders = null; } };

  /* ======================================================= CONTRIBUTOR MANAGEMENT */
  var C = { tab: 'auth', q: '', users: [], next: null, loaded: false, loading: false, stats: {}, filter: 'pending', subs: null, revs: null, audit: null, open: {} };

  function contribRender(el) {
    el = el || $('adminPanel-contrib'); if (!el) return;
    var tabs = '<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap"><button class="a-btn' + (C.tab === 'auth' ? ' pri' : '') + '" data-ct="auth"><i class="fa-solid fa-user-check"></i> Authorize Students</button><button class="a-btn' + (C.tab === 'appr' ? ' pri' : '') + '" data-ct="appr"><i class="fa-solid fa-clipboard-check"></i> Notes Approval</button></div>';
    el.innerHTML = tabs + '<div id="nbcBody"></div>';
    wireContrib(el);
    if (C.tab === 'auth') authBody(); else apprBody();
  }

  function loadUsers(reset) {
    if (C.loading) return; C.loading = true; C.err = '';
    if (reset) { C.users = []; C.next = null; }
    call('nbStudentList', { q: C.q, pageToken: C.next || undefined }).then(function (r) {
      C.loading = false; C.loaded = true; C.users = C.users.concat(r.users || []); C.next = r.next || null; authBody();
    }, function (e) { C.loading = false; C.loaded = true; C.err = (e && e.message) || 'Could not load students.'; authBody(); });
  }
  function authBody() {
    var b = $('nbcBody'); if (!b) return;
    if (!C.loaded) { b.innerHTML = '<div class="a-empty"><i class="fa-solid fa-spinner fa-spin"></i>Loading students…</div>'; loadUsers(true); return; }
    var rows = C.users.length ? C.users.map(function (u) {
      var s = C.stats[u.uid];
      return '<div class="a-row" style="align-items:center;gap:10px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:160px"><b>' + esc(u.name) + '</b><span>@' + esc(u.userId) + ' · ' + esc(u.uid.slice(0, 8)) + '…' + (u.contributor ? ' · <b style="color:#059669">Contributor</b>' : '') + '</span>' +
        (s ? '<span>Uploads: ' + s.total + ' · pending ' + s.pending + ' · approved ' + s.approved + ' · rejected ' + s.rejected + '</span>' : '') + '</div>' +
        '<button class="a-btn" data-st="' + esc(u.uid) + '">Stats</button>' +
        '<button class="a-btn' + (u.contributor ? '' : ' pri') + '" data-set="' + esc(u.uid) + '" data-on="' + (u.contributor ? '0' : '1') + '">' + (u.contributor ? 'Deauthorize' : 'Authorize') + '</button></div>';
    }).join('') : (C.err ? '<div class="a-empty" style="color:#b45309"><i class="fa-solid fa-triangle-exclamation"></i>' + esc(C.err) + '<br><small>Make sure the new Database Rules are published, then reload this page.</small></div>' : '<div class="a-empty"><i class="fa-solid fa-user-slash"></i>No students found.</div>');
    b.innerHTML = '<section class="a-card"><div class="a-ch"><h3><i class="fa-solid fa-user-check"></i> Authorize Students</h3></div>' +
      '<form id="nbcSearch" style="display:flex;gap:8px;padding:8px 14px"><input id="nbcQ" placeholder="Search User ID, name or UID" value="' + esc(C.q) + '" style="flex:1;padding:9px;border-radius:10px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-text)"><button class="a-btn pri" type="submit">Search</button></form>' +
      '<p style="padding:0 14px;font-size:12px;color:var(--a-mute);margin:0 0 6px">Only authorized students see “Upload Notes”. A student gets the new access within a few seconds of opening the site. Students appear here after they have logged in once. Search by User ID or name.</p>' + rows +
      (C.next ? '<div style="padding:10px 14px"><button class="a-btn" id="nbcMore">Load more</button></div>' : '') + '</section>';
  }

  function loadSubs() {
    return Promise.all([get('notes_bazar_submissions'), get('notes_bazar_revisions'), get('notes_bazar_audit', '&orderBy=%22%24key%22&limitToLast=400')]).then(function (v) { C.subs = v[0] || {}; C.revs = v[1] || {}; C.audit = v[2] || {}; });
  }
  function apprBody() {
    var b = $('nbcBody'); if (!b) return;
    if (C.subs === null) { b.innerHTML = '<div class="a-empty"><i class="fa-solid fa-spinner fa-spin"></i>Loading uploads…</div>'; loadSubs().then(apprBody, function (e) { C.subs = {}; C.revs = {}; C.audit = {}; fail(e); apprBody(); }); return; }
    var all = Object.keys(C.subs).map(function (k) { var s = C.subs[k]; s.id = k; return s; }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    var cnt = { pending: 0, approved: 0, rejected: 0 }; all.forEach(function (s) { if (cnt[s.status] !== undefined) cnt[s.status]++; });
    var revIds = Object.keys(C.revs).filter(function (k) { return C.revs[k] && C.revs[k].status === 'pending' && C.subs[k]; });
    var seg = ['pending', 'approved', 'rejected'].map(function (s) { return '<button class="a-btn' + (C.filter === s ? ' pri' : '') + '" data-cf="' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + ' (' + cnt[s] + ')</button>'; }).join(' ') + ' <button class="a-btn' + (C.filter === 'edits' ? ' pri' : '') + '" data-cf="edits">Edit requests (' + revIds.length + ')</button>';
    var list = '';
    if (C.filter === 'edits') {
      list = revIds.length ? revIds.map(function (k) { return card(Object.assign({ id: k }, C.revs[k], { uname: C.subs[k].uname, _rev: true }), C.subs[k]); }).join('') : '<div class="a-empty"><i class="fa-solid fa-pen"></i>No edit requests.</div>';
    } else {
      var f = all.filter(function (s) { return s.status === C.filter; });
      list = f.length ? f.map(function (s) { return card(s); }).join('') : '<div class="a-empty"><i class="fa-solid fa-inbox"></i>Nothing here.</div>';
    }
    b.innerHTML = '<section class="a-card"><div class="a-ch"><h3><i class="fa-solid fa-clipboard-check"></i> Notes Approval</h3><button class="a-btn" id="nbcReload"><i class="fa-solid fa-rotate"></i></button></div><div style="padding:8px 14px;display:flex;gap:6px;flex-wrap:wrap">' + seg + '</div>' + list + '</section>';
  }
  function card(s, orig) {
    var hist = Object.keys(C.audit || {}).map(function (k) { return C.audit[k]; }).filter(function (a) { return a && a.target === s.id; }).sort(function (a, b) { return a.t - b.t; });
    var open = C.open[s.id];
    var link = s.fileLink ? '<a href="' + esc(s.fileLink) + '" target="_blank" rel="noopener noreferrer">Open link</a>' : '<button class="a-btn" data-view="' + esc(s.id) + '">View file</button>';
    var acts = '';
    if (s._rev) acts = '<button class="a-btn pri" data-ra="' + esc(s.id) + '">Approve edit</button><button class="a-btn" data-rr="' + esc(s.id) + '">Reject edit</button>';
    else if (s.status === 'pending') acts = '<button class="a-btn pri" data-ap="' + esc(s.id) + '">Approve</button><button class="a-btn" data-rj="' + esc(s.id) + '">Reject</button>';
    else if (s.status === 'rejected') acts = '<button class="a-btn pri" data-ap="' + esc(s.id) + '">Approve anyway</button>';
    acts += '<button class="a-btn" data-dl="' + esc(s.id) + '"><i class="fa-solid fa-trash-can"></i></button>';
    return '<div class="a-row" style="flex-direction:column;align-items:stretch;gap:6px"><div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:180px"><b>' + esc(s.title) + (s._rev ? ' <small>(edit)</small>' : '') + '</b><span>' + (s.type === 'other' ? 'Other: ' + esc(s.customType || '') : (TN[s.type] || '')) + ' · ' + esc(s.className || '') + ' · ' + esc(s.subject || '') + ' · by @' + esc(s.uname || '?') + ' · ' + when(s.createdAt) + '</span>' +
      (s.description ? '<span>' + esc(s.description) + '</span>' : '') + (s.status === 'rejected' && s.reason ? '<span style="color:#dc2626">Reason: ' + esc(s.reason) + '</span>' : '') + '</div>' + '<div style="display:flex;gap:6px;flex-wrap:wrap">' + link + acts + '</div></div>' +
      '<button class="a-btn" style="align-self:flex-start;font-size:11px" data-hist="' + esc(s.id) + '">History (' + hist.length + ')</button>' +
      (open ? '<div style="font-size:12px;color:var(--a-mute)">' + (hist.length ? hist.map(function (h) { return '<div>' + when(h.t) + ' – ' + esc(h.action) + (h.reason ? ': ' + esc(h.reason) : '') + '</div>'; }).join('') : 'No history yet.') + '</div>' : '') + '</div>';
  }
  function after(p) { p.then(function () { C.subs = null; contribRender(); window.NBA.refresh && window.NBA.refresh(); }, fail); }
  function viewFile(id) {
    get('notes_bazar_subfiles/' + id).then(function (d) {
      if (!d) { msg('No file stored.'); return; }
      var raw = String(d), mime = /^data:/.test(raw) ? raw.slice(5, raw.indexOf(';')) : 'application/pdf', b64 = raw.replace(/^data:[^,]*,/, '');
      var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([u8], { type: mime }));
      window.nbCenterView ? window.nbCenterView(url, 'Submitted file', /^image\//.test(mime) ? 'img' : 'pdf') : window.open(url, '_blank');
    }, fail);
  }
  function wireContrib(el) {
    if (el.__nbcWired) return; el.__nbcWired = true;
    el.addEventListener('submit', function (e) { if (e.target.id === 'nbcSearch') { e.preventDefault(); C.q = $('nbcQ').value.trim(); C.loaded = false; authBody(); } });
    el.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return; var d = t.dataset;
      if (d.ct) { C.tab = d.ct; contribRender(); return; }
      if (t.id === 'nbcMore') { loadUsers(false); return; }
      if (t.id === 'nbcReload') { C.subs = null; apprBody(); return; }
      if (d.cf) { C.filter = d.cf; apprBody(); return; }
      if (d.hist) { C.open[d.hist] = !C.open[d.hist]; apprBody(); return; }
      if (d.st) { call('nbStudentStats', { uid: d.st }).then(function (r) { C.stats[d.st] = r; authBody(); }, fail); return; }
      if (d.set) {
        var u = C.users.filter(function (x) { return x.uid === d.set; })[0], on = d.on === '1';
        if (!confirm((on ? 'Give' : 'Remove') + ' upload access ' + (on ? 'to ' : 'from ') + (u ? u.name + ' (@' + u.userId + ')' : 'this student') + '?')) return;
        call('nbSetContributor', { uid: d.set, on: on }).then(function () { if (u) u.contributor = on; authBody(); msg(on ? 'Authorized.' : 'Access removed.'); }, fail); return;
      }
      if (d.view) { viewFile(d.view); return; }
      if (d.ap) {
        var sb = (C.subs && C.subs[d.ap]) || {}, asType;
        if (sb.type === 'other') { var pk = prompt('Custom type: "' + (sb.customType || 'Other') + '"\nShow it on which page?\n1 = Notes\n2 = Books\n3 = PYQ', '1'); asType = { '1': 'note', '2': 'book', '3': 'pyq' }[String(pk || '').trim()]; if (!asType) return; }
        else if (!confirm('Approve and publish this upload on the site?')) return;
        after(call('nbSubApprove', { sid: d.ap, asType: asType })); return;
      }
      if (d.rj) { var r = prompt('Reason for rejection (the student will see this):'); if (r && r.trim()) after(call('nbSubReject', { sid: d.rj, reason: r.trim() })); return; }
      if (d.ra) { if (confirm('Apply this edit to the live note?')) after(call('nbRevApprove', { sid: d.ra })); return; }
      if (d.rr) { var r2 = prompt('Reason for rejecting the edit:'); if (r2 && r2.trim()) after(call('nbRevReject', { sid: d.rr, reason: r2.trim() })); return; }
      if (d.dl) { if (confirm('Delete this upload permanently? If it is published, it is removed from the site too.')) after(call('nbSubDelete', { sid: d.dl })); }
    });
  }
  window.NBContrib = { adminRender: contribRender, _call: call };
})();
