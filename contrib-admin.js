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
        if (visible(id, 0)) pub[id] = { name: f.name, type: f.type, cls: f.cls || '', subject: f.subject || '', parentId: f.parentId || '', order: f.createdAt || 0, thumb: f.thumb || '', color: f.color || '', count: total(id, {}), files: own[id] || 0 };
      });
      var put = function (o) { return dbSet('notes_bazar_folderpub', Object.keys(o).length ? o : null); };
      return put(pub).catch(function (e) { /* old rules without the colour field: retry without it */
        if (!e || e.code !== 'denied') throw e;
        Object.keys(pub).forEach(function (k) { delete pub[k].color; }); return put(pub);
      });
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
      var ov = (d && d.edit) || null, priv = !!(ov && ov.visibility === 'private');
      return dbReq('GET', 'notes_bazar_submissions/' + sid).then(function (sub) {
        if (!sub || sub.status === 'approved') throw E('bad-input', 'This upload is already approved or missing.');
        if (ov) {
          sub = Object.assign({}, sub);
          ['title', 'className', 'subject', 'description'].forEach(function (k) { if (typeof ov[k] === 'string') sub[k] = ov[k].trim(); });
          if (typeof ov.chapter === 'string') { if (ov.chapter.trim()) sub.chapter = ov.chapter.trim(); else delete sub.chapter; }
          if (TYPES.indexOf(ov.type) >= 0) { sub.type = ov.type; delete sub.customType; }
        }
        var item = cleanItem(sub, d.asType);
        var dupP = sub.hash ? dbReq('GET', 'notes_bazar_hashidx/' + sub.hash) : Promise.resolve(null);
        return dupP.then(function (dup) {
          if (dup && dup !== sid) throw E('exists', 'This file was already uploaded (duplicate).');
          if (d.folderId && !priv) item.folderId = needId(d.folderId);
          return item.hasFile ? dbReq('GET', 'notes_bazar_subfiles/' + sid) : null;
        }).then(function (f) {
          var upd = {};
          if (item.hasFile) { if (typeof f !== 'string' || !f) throw E('bad-input', 'The uploaded file is missing.'); upd[(priv ? 'notes_bazar_private/files/' : 'notes_bazar_files/') + sid] = f; }
          upd[(priv ? 'notes_bazar_private/items/' : 'notes_bazar_data/') + sid] = item;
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
        upd['notes_bazar_subfiles/' + sid] = null; /* free the cloud storage: a rejected file is deleted, the student keeps the record + reason */
        auditEntry(upd, 'submission.reject', sid, { reason: reason, fileDeleted: !!sub.hasFile });
        return dbUpdate(upd);
      }).then(function () { return { ok: true }; });
    },
    nbSubDelete: function (d) {
      var sid = needId(d && d.sid);
      return dbReq('GET', 'notes_bazar_submissions/' + sid).then(function (sub) {
        if (!sub) return { ok: true };
        var upd = {}; upd['notes_bazar_submissions/' + sid] = null; upd['notes_bazar_subfiles/' + sid] = null; upd['notes_bazar_revisions/' + sid] = null;
        if (sub.status === 'approved') { upd['notes_bazar_data/' + sid] = null; upd['notes_bazar_files/' + sid] = null; upd['notes_bazar_private/items/' + sid] = null; upd['notes_bazar_private/files/' + sid] = null; }
        if (sub.hash) upd['notes_bazar_hashidx/' + sub.hash] = null;
        auditEntry(upd, 'submission.delete', sid, { was: sub.status });
        return dbUpdate(upd).then(function () { return { ok: true }; });
      });
    },
    nbRevApprove: function (d) {
      var sid = needId(d && d.sid);
      return Promise.all([dbReq('GET', 'notes_bazar_revisions/' + sid), dbReq('GET', 'notes_bazar_submissions/' + sid), dbReq('GET', 'notes_bazar_data/' + sid), dbReq('GET', 'notes_bazar_private/items/' + sid)]).then(function (v) {
        var rev = v[0], sub = v[1], cur = v[2], pcur = !cur && v[3], PI = pcur ? 'notes_bazar_private/items/' : 'notes_bazar_data/', PF = pcur ? 'notes_bazar_private/files/' : 'notes_bazar_files/'; if (pcur) cur = pcur;
        if (!rev || !sub || sub.status !== 'approved') throw E('bad-input', 'Nothing to approve.');
        var item = cleanItem(Object.assign({}, sub, rev), cur && cur.type);
        if (cur && cur.folderId) item.folderId = cur.folderId;
        if (cur && cur.createdAt) item.createdAt = cur.createdAt;
        var upd = {}; upd[PI + sid] = item; upd['notes_bazar_revisions/' + sid] = null;
        if (item.fileLink) upd[PF + sid] = null;
        return (item.hasFile ? dbReq('GET', 'notes_bazar_subfiles/' + sid) : Promise.resolve(null)).then(function (f) {
          if (typeof f === 'string' && f) { upd[PF + sid] = f; upd['notes_bazar_subfiles/' + sid] = null; }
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
        var upd = {}; upd['notes_bazar_revisions/' + sid + '/status'] = 'rejected'; upd['notes_bazar_revisions/' + sid + '/reason'] = reason; upd['notes_bazar_subfiles/' + sid] = null;
        auditEntry(upd, 'revision.reject', sid, { reason: reason });
        return dbUpdate(upd);
      }).then(function () { return { ok: true }; });
    },
    nbFolderSave: function (d) {
      var name = clean(d && d.name, 80);
      if (!name || TYPES.indexOf(d.type) < 0) throw E('bad-input', 'Enter a folder name.');
      var thumb = clean(d.thumb, 40000);
      if (thumb && !/^(https:\/\/[^ ]{4,400}|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+)$/.test(thumb)) throw E('bad-input', 'Thumbnail is not valid.');
      var cls = clean(d.cls, 20), subject = clean(d.subject, 40), color = d.color === undefined ? undefined : (/^#[0-9a-fA-F]{6}$/.test(String(d.color)) ? String(d.color).toLowerCase() : ''), id = d.id ? needId(d.id) : newId(), parent = d.parentId ? needId(d.parentId) : '';
      if (parent === id) throw E('bad-input', 'A folder cannot be inside itself.');
      return Promise.all([dbReq('GET', 'notes_bazar_folders/' + id), dbReq('GET', 'notes_bazar_folders')]).then(function (v) {
        var old = v[0] || {}, all = v[1] || {};
        if (parent) {
          var p = all[parent]; if (!p || p.type !== d.type) throw E('bad-input', 'Parent folder not found.');
          for (var c = p, n = 0; c && n < 12; n++, c = c.parentId && all[c.parentId]) if (c.parentId === id) throw E('bad-input', 'A folder cannot be moved inside its own sub-folder.');
        }
        var rec = { name: name, type: d.type, cls: cls, subject: subject, parentId: parent, thumb: thumb, order: old.order || old.createdAt || Date.now(), published: d.published === true, createdAt: old.createdAt || Date.now(), updatedAt: Date.now() };
        rec.color = color === undefined ? (old.color || '') : color;
        var upd = {}; upd['notes_bazar_folders/' + id] = rec; auditEntry(upd, old.createdAt ? 'folder.edit' : 'folder.create', id, { name: name });
        return dbUpdate(upd).catch(function (e) {
          if (!e || e.code !== 'denied' || !rec.color) throw e;
          delete rec.color; return dbUpdate(upd);
        });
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
      var ids = Array.isArray(d && d.ids) ? d.ids.slice(0, 400).map(needId) : [];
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
  /* in-page confirm box (the browser's own confirm() can be blocked and then nothing happens) */
  function ask(text, okLabel, danger) {
    return new Promise(function (res) {
      var old = document.getElementById('nbAsk'); if (old) old.remove();
      var w = document.createElement('div'); w.id = 'nbAsk';
      w.innerHTML = '<div class="nbask-b" role="dialog" aria-modal="true"><div class="nbask-t"></div><div class="nbask-r"><button type="button" class="nbask-c">Cancel</button><button type="button" class="nbask-o' + (danger ? ' d' : '') + '"></button></div></div>';
      w.querySelector('.nbask-t').textContent = text; w.querySelector('.nbask-o').textContent = okLabel || 'OK';
      function done(v) { document.removeEventListener('keydown', key, true); w.remove(); res(v); }
      function key(e) { if (e.key === 'Escape') { e.stopPropagation(); done(false); } }
      w.querySelector('.nbask-c').onclick = function () { done(false); }; w.querySelector('.nbask-o').onclick = function () { done(true); };
      w.addEventListener('click', function (e) { if (e.target === w) done(false); });
      document.addEventListener('keydown', key, true); document.body.appendChild(w); w.querySelector('.nbask-o').focus();
    });
  }
  window.nbAsk = ask;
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
  var F = { type: 'note', folders: null, sel: {}, cur: '', busy: false, q: '', last: '', fc: '', fs: '' };
  var PAL = [['#ede9fe', '#6d4ff0'], ['#dbeafe', '#2b7de9'], ['#ffedd5', '#e8902a'], ['#dcfce7', '#17a34a'], ['#fce7f3', '#d6409f'], ['#fef9c3', '#ca9a04'], ['#cffafe', '#0e9bb5'], ['#fee2e2', '#e0483f'], ['#e0e7ff', '#4f5bd5'], ['#ecfccb', '#65a30d']];
  /* 18 light, flat colours the admin can pick for a folder (no gradients) */
  var COLORS = ['#fee2e2', '#ffd9cc', '#ffedd5', '#fde7b0', '#fef9c3', '#ecfccb', '#d4f5dd', '#ccfbf1', '#cffafe', '#d6ecff', '#dbeafe', '#e0e7ff', '#ede9fe', '#f3e8ff', '#fce7f3', '#fbd5e5', '#e5e7eb', '#f1e7da'];
  function fgOf(hex) {
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, sa = 0, d = mx - mn;
    if (d) { sa = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return 'hsl(' + Math.round(h) + ',' + Math.round(Math.min(70, Math.max(25, sa * 100))) + '%,38%)';
  }
  function folderPal(f) { return f && /^#[0-9a-f]{6}$/i.test(f.color || '') ? [f.color, fgOf(f.color)] : palFor(f && f.subject); }
  /* default colour for a new folder: the colour used by the fewest existing folders (so two folders rarely look the same) */
  function autoColor(all, name) {
    var use = {}; COLORS.forEach(function (c) { use[c] = 0; });
    Object.keys(all || {}).forEach(function (k) { var f = all[k]; if (!f) return; var c = folderPal(f)[0]; if (use[c] != null) use[c]++; });
    var h = 0; String(name || '').split('').forEach(function (ch) { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
    var best = null, bi = 0; for (var i = 0; i < COLORS.length; i++) { var c = COLORS[(i + h) % COLORS.length]; if (best === null || use[c] < use[best]) best = c; }
    return best;
  }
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
    '.nbf-flt{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:0 14px 8px}.nbf-flt select{min-height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-text)}' +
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

  function fmatch(f) { return (!F.q || String(f.name || '').toLowerCase().indexOf(F.q) >= 0) && (!F.fc || f.cls === F.fc) && (!F.fs || f.subject === F.fs); }
  function fltRow() {
    var subs = {}; subjectList().forEach(function (s) { subs[s] = 1; });
    ofType().forEach(function (f) { if (f.subject) subs[f.subject] = 1; });
    items().forEach(function (i) { if (i.type === F.type && i.subject) subs[i.subject] = 1; });
    var sh = Object.keys(subs).sort().map(function (s) { return '<option value="' + esc(s) + '"' + (F.fs === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
    var ch = classList().map(function (c) { return '<option value="' + c + '"' + (F.fc === c ? ' selected' : '') + '>' + c + '</option>'; }).join('');
    return '<div class="nbf-flt"><select id="nbfFC" aria-label="Filter by class"><option value="">All classes</option>' + ch + '</select><select id="nbfFS" aria-label="Filter by subject"><option value="">All subjects</option>' + sh + '</select>' + (F.fc || F.fs || F.q ? '<button type="button" class="a-btn" data-act="fclear">Clear filters</button>' : '') + '</div>';
  }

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
    crumb += '</div>' + fltRow();
    var tiles = kids(F.cur).filter(fmatch).map(function (f) {
      var pl = folderPal(f), nf = countIn(f.id), ns = kids(f.id).length;
      var meta = nf + ' file' + (nf === 1 ? '' : 's') + (ns ? ' · ' + ns + ' folder' + (ns === 1 ? '' : 's') : '');
      var tag = [f.cls, f.subject].filter(Boolean).join(' · ');
      return '<div class="nbf-t nbf-drop" data-open="' + esc(f.id) + '" data-fid="' + esc(f.id) + '" style="background:' + pl[0] + '" role="button" tabindex="0">' +
        '<div class="ic">' + (f.thumb ? '<img alt="" src="' + esc(f.thumb) + '">' : FOLDER_SVG(pl[1])) + '<button type="button" class="nbf-dots" data-menu="' + esc(f.id) + '" aria-label="Folder options">⋮</button></div>' +
        '<b>' + esc(f.name) + '</b><small>' + meta + (tag ? '<br>' + esc(tag) : '') + '<br>' + (f.published ? (nf || ns ? 'Published' : 'Published · empty (hidden)') : 'Draft · hidden') + '</small>' +
        '<div class="nbf-menu" data-mfor="' + esc(f.id) + '"><button data-act="open" data-id="' + esc(f.id) + '">Open</button><button data-act="edit" data-id="' + esc(f.id) + '">Edit</button><button data-act="pub" data-id="' + esc(f.id) + '">' + (f.published ? 'Unpublish' : 'Publish') + '</button><button class="red" data-act="del" data-id="' + esc(f.id) + '">Delete folder</button></div></div>';
    }).join('') + '<button type="button" class="nbf-t nbf-add" data-act="new"><div class="ic"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#9333ea" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10v5M9.5 12.5h5"/></svg><span class="nbf-new">New</span></div><b>' + (F.cur ? 'Add sub-folder' : 'Add Folder') + '</b><small>Create your folder</small></button>';
    var all = ofType(), opts = '<option value="">Move to…</option><option value="__root">Main list (no folder)</option>' + all.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(pathOf(f.id).join(' / ')) + '</option>'; }).join('');
    var its = items().filter(function (i) { return i.type === F.type && !i.private && (F.cur ? i.folderId === F.cur : !i.folderId) && (!F.q || (i.title + ' ' + (i.chapter || '') + ' ' + (i.subject || '') + ' ' + (i.className || '')).toLowerCase().indexOf(F.q) >= 0) && (!F.fc || i.className === F.fc) && (!F.fs || i.subject === F.fs); });
    F.vis = its.slice(0, 400).map(function (i) { return i.id; });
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
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><input id="nbfQ" type="search" placeholder="Search folders and files…" value="' + esc(F.q) + '" style="min-height:36px;padding:0 10px;border-radius:10px;border:1px solid var(--a-line);background:var(--a-card);color:var(--a-text);width:150px"><button class="a-btn" data-act="selall"' + (its.length ? '' : ' disabled') + '>Select all (' + Math.min(its.length, 400) + ')</button><button class="a-btn" data-act="selnone"' + (nsel ? '' : ' disabled') + '>Clear</button><span style="font-size:12px;color:var(--a-mute)">' + nsel + ' selected</span><select class="a-btn" id="nbfBulk">' + opts + '</select><button class="a-btn" data-act="bulk"' + (nsel ? '' : ' disabled') + '>Move</button></div></div>' +
      '<p style="padding:0 14px;font-size:12px;color:var(--a-mute);margin:0 0 6px">Click a folder to open it. Use “Select all” (or tick one, then Shift+tick another to select a range), choose the folder and press Move. You can also drag a file onto a folder. Deleting a folder never deletes files.</p>' + ih + '</section>';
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
      '<label style="font-size:12px">Folder colour</label><div id="nbfCols" style="display:flex;gap:7px;flex-wrap:wrap;margin:6px 0 12px"></div>' +
      '<label style="font-size:12px">Thumbnail (optional – the folder colour icon is used if you skip it)</label>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0 12px"><div id="nbfThumbPrev" style="width:54px;height:54px;border-radius:14px;overflow:hidden;display:grid;place-items:center;flex:none"></div><input id="nbfThumb" type="file" accept="image/*" style="flex:1;min-width:0;max-width:100%"><button type="button" class="a-btn" id="nbfThumbClr">Remove</button></div>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-bottom:14px"><input type="checkbox" id="nbfPub"' + (f && f.published ? ' checked' : '') + '> Publish (students see it once it has at least one file)</label>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="a-btn" id="nbfCancel">Cancel</button><button class="a-btn pri" id="nbfSave">Save</button></div></div>';
    ($('adminDashboardModal') || document.body).appendChild(w);
    var thumb = f ? f.thumb || '' : '', col = f && /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : '';
    function paintCols() {
      $('nbfCols').innerHTML = '<button type="button" data-c="" title="Automatic (a colour not used by other folders)" style="height:30px;padding:0 10px;border-radius:999px;border:2px solid ' + (col === '' ? '#111827' : 'var(--a-line)') + ';background:var(--a-card);color:var(--a-text);font-size:12px;font-weight:700;cursor:pointer">Auto</button>' +
        COLORS.map(function (c) { return '<button type="button" data-c="' + c + '" aria-label="Colour ' + c + '" style="width:30px;height:30px;border-radius:50%;border:' + (col === c ? '3px solid #111827' : '1px solid rgba(0,0,0,.15)') + ';background:' + c + ';cursor:pointer;padding:0"></button>'; }).join('');
    }
    paintCols();
    $('nbfCols').onclick = function (e) { var b = e.target.closest('[data-c]'); if (!b) return; col = b.getAttribute('data-c'); paintCols(); prev(); };
    function subVal() { var v = $('nbfSub').value; return v === '__other' ? $('nbfSubOther').value.trim() : v; }
    function prev() { var p = $('nbfThumbPrev'), pl = col ? [col, fgOf(col)] : (f ? folderPal(f) : palFor(subVal())); p.style.background = pl[0]; p.innerHTML = thumb ? '<img alt="" src="' + esc(thumb) + '" style="width:100%;height:100%;object-fit:cover">' : FOLDER_SVG(pl[1]); }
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
      call('nbFolderSave', { id: f ? f.id : undefined, name: name, type: F.type, cls: $('nbfCls').value, subject: subVal(), parentId: $('nbfParent').value, thumb: thumb, color: col || (f ? (f.color || '') : autoColor(F.folders, name)), published: $('nbfPub').checked }).then(function () { w.remove(); window.NBA.refresh && window.NBA.refresh(); reloadFolders(el); }, function (e) { $('nbfSave').disabled = false; fail(e); });
    };
  }
  function delFlow(f, el) {
    var n = countIn(f.id), k = kids(f.id).length, up = f.parentId && F.folders[f.parentId] ? '"' + F.folders[f.parentId].name + '"' : 'the main list';
    var m = 'Delete the folder "' + f.name + '"?\n\nOnly the folder is deleted. ' + (n ? n + ' file(s) ' : '') + (n && k ? 'and ' : '') + (k ? k + ' sub-folder(s) ' : '') + (n || k ? 'will move to ' + up + '.' : 'It is empty.') + '\nNo file is deleted.';
    ask(m, 'Delete folder', true).then(function (yes) {
      if (!yes) return;
      call('nbFolderDelete', { id: f.id, mode: 'up' }).then(function () { if (F.cur === f.id) F.cur = f.parentId || ''; window.NBA.refresh && window.NBA.refresh(); reloadFolders(el); msg('Folder deleted.'); }, fail);
    });
  }
  function closeMenus(el) { [].forEach.call(el.querySelectorAll('.nbf-menu.on'), function (m) { m.classList.remove('on'); }); }
  function wireFolders(el) {
    if (el.__nbfWired) return; el.__nbfWired = true;
    el.addEventListener('click', function (e) {
      var d = e.target.closest('[data-menu]');
      if (d) { e.stopPropagation(); var m = el.querySelector('[data-mfor="' + d.dataset.menu + '"]'), was = m && m.classList.contains('on'); closeMenus(el); if (m && !was) m.classList.add('on'); return; }
      var t = e.target.closest('[data-ft],[data-act],[data-go],[data-out],[data-open]'); closeMenus(el); if (!t) return;
      if (t.dataset.ft) { F.type = t.dataset.ft; F.sel = {}; F.q = ''; F.cur = ''; folderRender(el); return; }
      if (t.dataset.go != null && t.hasAttribute('data-go')) { F.cur = t.dataset.go; F.sel = {}; folderRender(el); return; }
      if (t.dataset.out) { var fo = F.folders[F.cur], to = fo && fo.parentId ? fo.parentId : '__root'; doMove([t.dataset.out], to, el); return; }
      var a = t.dataset.act, id = t.dataset.id || (a ? '' : t.dataset.open), f = id && F.folders[id]; if (f) f.id = id;
      if (!a && t.dataset.open) { F.cur = t.dataset.open; F.sel = {}; folderRender(el); return; }
      if (a === 'open' && f) { F.cur = id; F.sel = {}; folderRender(el); }
      else if (a === 'new') folderForm(null, el);
      else if (a === 'edit' && f) folderForm(f, el);
      else if (a === 'del' && f) delFlow(f, el);
      else if (a === 'pub' && f) call('nbFolderSave', { id: id, name: f.name, type: f.type, cls: f.cls || '', subject: f.subject || '', parentId: f.parentId || '', thumb: f.thumb || '', color: f.color || '', published: !f.published }).then(function () { reloadFolders(el); }, fail);
      else if (a === 'selall') { (F.vis || []).forEach(function (id) { F.sel[id] = 1; }); folderRender(el); }
      else if (a === 'selnone') { F.sel = {}; folderRender(el); }
      else if (a === 'fclear') { F.fc = ''; F.fs = ''; F.q = ''; F.sel = {}; folderRender(el); }
      else if (a === 'bulk') { var to2 = $('nbfBulk').value; if (!to2) { msg('Choose where to move.'); return; } doMove(Object.keys(F.sel), to2, el); }
    });
    el.addEventListener('mousedown', function (e) { F.shift = !!e.shiftKey; }, true);
    el.addEventListener('input', function (e) {
      if (e.target.id !== 'nbfQ') return; F.q = e.target.value.trim().toLowerCase(); var pos = e.target.selectionStart; folderRender(el);
      var q = $('nbfQ'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (x) {} }
    });
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'nbfFC' || t.id === 'nbfFS') { if (t.id === 'nbfFC') F.fc = t.value; else F.fs = t.value; F.sel = {}; folderRender(el); return; }
      if (t.dataset && t.dataset.sel) {
        var id0 = t.dataset.sel, on = t.checked, v = F.vis || [];
        if (F.shift && F.last && v.indexOf(F.last) >= 0 && v.indexOf(id0) >= 0) { var a1 = v.indexOf(F.last), b1 = v.indexOf(id0); v.slice(Math.min(a1, b1), Math.max(a1, b1) + 1).forEach(function (x) { if (on) F.sel[x] = 1; else delete F.sel[x]; }); }
        else if (on) F.sel[id0] = 1; else delete F.sel[id0];
        F.last = id0; folderRender(el); return;
      }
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

  window.NBFolders = {
    adminRender: folderRender, reset: function () { F.folders = null; },
    /* used by the Upload / Edit pages */
    COLORS: COLORS, fgOf: fgOf,
    list: function (type) { return get('notes_bazar_folders').then(function (v) { v = v || {}; return Object.keys(v).map(function (id) { var f = v[id]; f.id = id; return f; }).filter(function (f) { return f && (!type || f.type === type); }); }); },
    path: function (list, id) { var by = {}; list.forEach(function (f) { by[f.id] = f; }); var p = [], c = by[id], n = 0; while (c && n++ < 12) { p.unshift(c.name); c = c.parentId && by[c.parentId]; } return p.join(' / '); },
    create: function (d) { return get('notes_bazar_folders').then(function (all) { all = all || {}; return call('nbFolderSave', Object.assign({ published: true, parentId: '' }, d, { color: d.color || autoColor(all, d.name) })); }); },
    rebuild: function () { return rebuildPublic(); },
    move: function (ids, folderId) { return call('nbItemsMove', { ids: ids, folderId: folderId || null }); }
  };

  /* ======================================================= CONTRIBUTOR MANAGEMENT */
  var C = { tab: 'auth', q: '', users: [], next: null, loaded: false, loading: false, stats: {}, filter: 'pending', subs: null, revs: null, audit: null, open: {} };

  function contribRender(el) {
    el = el || $('adminPanel-contrib'); if (!el) return;
    var tabs = '<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap"><button class="a-btn' + (C.tab === 'auth' ? ' pri' : '') + '" data-ct="auth"><i class="fa-solid fa-user-check"></i> Authorize Students</button><button class="a-btn' + (C.tab === 'appr' ? ' pri' : '') + '" data-ct="appr"><i class="fa-solid fa-clipboard-check"></i> Notes Approval</button></div>';
    el.innerHTML = '<div id="nbcOpenSw"></div>' + tabs + '<div id="nbcBody"></div>';
    openSwitch();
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
    var seg = ['pending', 'approved', 'rejected'].map(function (s) { return '<button class="a-btn' + (C.filter === s ? ' pri' : '') + '" data-cf="' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + ' (' + cnt[s] + ')</button>'; }).join(' ') + ' <button class="a-btn' + (C.filter === 'edits' ? ' pri' : '') + '" data-cf="edits">Edit requests (' + revIds.length + ')</button>' + (C.filter === 'rejected' && cnt.rejected ? ' <button class="a-btn" id="nbcClrRej" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Delete all rejected</button>' : '');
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
    else if (s.status === 'pending') acts = '<button class="a-btn pri" data-rv="' + esc(s.id) + '"><i class="fa-solid fa-pen-to-square"></i> Review &amp; approve</button><button class="a-btn" data-ap="' + esc(s.id) + '">Quick approve</button><button class="a-btn" data-rj="' + esc(s.id) + '">Reject</button>';
    else if (s.status === 'rejected') acts = s.fileLink ? '<button class="a-btn pri" data-rv="' + esc(s.id) + '">Review &amp; approve</button>' : '<span style="font-size:11px;color:var(--a-mute)">File deleted from storage. Student must upload again.</span>';
    acts += '<button class="a-btn" data-dl="' + esc(s.id) + '"><i class="fa-solid fa-trash-can"></i></button>';
    return '<div class="a-row" style="flex-direction:column;align-items:stretch;gap:6px"><div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:180px"><b>' + esc(s.title) + (s._rev ? ' <small>(edit)</small>' : '') + '</b><span>' + (s.type === 'other' ? 'Other: ' + esc(s.customType || '') : (TN[s.type] || '')) + ' · ' + esc(s.className || '') + ' · ' + esc(s.subject || '') + ' · by @' + esc(s.uname || '?') + ' · ' + when(s.createdAt) + '</span>' +
      (s.description ? '<span>' + esc(s.description) + '</span>' : '') + (s.status === 'rejected' && s.reason ? '<span style="color:#dc2626">Reason: ' + esc(s.reason) + '</span>' : '') + '</div>' + '<div style="display:flex;gap:6px;flex-wrap:wrap">' + link + acts + '</div></div>' +
      '<button class="a-btn" style="align-self:flex-start;font-size:11px" data-hist="' + esc(s.id) + '">History (' + hist.length + ')</button>' +
      (open ? '<div style="font-size:12px;color:var(--a-mute)">' + (hist.length ? hist.map(function (h) { return '<div>' + when(h.t) + ' – ' + esc(h.action) + (h.reason ? ': ' + esc(h.reason) : '') + '</div>'; }).join('') : 'No history yet.') + '</div>' : '') + '</div>';
  }
  function after(p) { p.then(function () { return window.NBFolders && window.NBFolders.rebuild ? window.NBFolders.rebuild().catch(function () {}) : null; }).then(function () { C.subs = null; contribRender(); window.NBA.refresh && window.NBA.refresh(); }, fail); }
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
      if (t.id === 'nbcClrRej') {
        var rej = Object.keys(C.subs || {}).filter(function (k) { return C.subs[k].status === 'rejected'; });
        if (!rej.length) { msg('No rejected uploads.'); return; }
        ask('Delete all ' + rej.length + ' rejected uploads permanently?', 'Delete all', true).then(function (y) { if (y) after(rej.reduce(function (p, k) { return p.then(function () { return call('nbSubDelete', { sid: k }); }); }, Promise.resolve())); }); return;
      }
      if (d.hist) { C.open[d.hist] = !C.open[d.hist]; apprBody(); return; }
      if (d.st) { call('nbStudentStats', { uid: d.st }).then(function (r) { C.stats[d.st] = r; authBody(); }, fail); return; }
      if (d.set) {
        var u = C.users.filter(function (x) { return x.uid === d.set; })[0], on = d.on === '1';
        ask((on ? 'Give' : 'Remove') + ' upload access ' + (on ? 'to ' : 'from ') + (u ? u.name + ' (@' + u.userId + ')' : 'this student') + '?', on ? 'Give access' : 'Remove access', !on).then(function (y) { if (y) call('nbSetContributor', { uid: d.set, on: on }).then(function () { if (u) u.contributor = on; authBody(); msg(on ? 'Authorized.' : 'Access removed.'); }, fail); }); return;
      }
      if (d.view) { viewFile(d.view); return; }
      if (d.rv) { reviewModal(d.rv); return; }
      if (d.ap) {
        var sb = (C.subs && C.subs[d.ap]) || {}, asType;
        if (sb.type === 'other') { var pk = prompt('Custom type: "' + (sb.customType || 'Other') + '"\nShow it on which page?\n1 = Notes\n2 = Books\n3 = PYQ', '1'); asType = { '1': 'note', '2': 'book', '3': 'pyq' }[String(pk || '').trim()]; if (!asType) return; }
        else { ask('Approve and publish this upload on the site?', 'Approve').then(function (y) { if (y) after(call('nbSubApprove', { sid: d.ap, asType: undefined })); }); return; }
        after(call('nbSubApprove', { sid: d.ap, asType: asType })); return;
      }
      if (d.rj) { var r = prompt('Reason for rejection (the student will see this):'); if (r && r.trim()) after(call('nbSubReject', { sid: d.rj, reason: r.trim() })); return; }
      if (d.ra) { ask('Apply this edit to the live note?', 'Apply').then(function (y) { if (y) after(call('nbRevApprove', { sid: d.ra })); }); return; }
      if (d.rr) { var r2 = prompt('Reason for rejecting the edit:'); if (r2 && r2.trim()) after(call('nbRevReject', { sid: d.rr, reason: r2.trim() })); return; }
      if (d.dl) { ask('Delete this upload permanently? If it is published, it is removed from the site too.', 'Delete', true).then(function (y) { if (y) after(call('nbSubDelete', { sid: d.dl })); }); }
    });
  }

  /* ---------- review & edit before approving ---------- */
  var RV_CSS = '#nbRv{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.55);display:grid;place-items:center;padding:12px}#nbRv .b{width:min(560px,100%);max-height:94vh;overflow:auto;background:var(--a-card,#fff);color:var(--a-text,#0f172a);border-radius:20px;padding:18px;box-shadow:0 30px 60px -20px rgba(0,0,0,.5)}#nbRv h3{margin:0 0 2px;font-size:18px;font-weight:800}#nbRv p.s{margin:0 0 12px;font-size:12px;color:var(--a-mute,#64748b)}#nbRv label{display:block;font-size:12px;font-weight:700;margin:12px 0 5px}#nbRv input,#nbRv select,#nbRv textarea{width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--a-line,#e2e8f0);background:var(--a-bg,#f8fafc);color:inherit;font:inherit;font-size:14px;box-sizing:border-box}#nbRv .seg{display:flex;gap:4px;background:var(--a-bg,#f1f5f9);padding:4px;border-radius:12px}#nbRv .seg button{flex:1;border:0;border-radius:9px;padding:9px 6px;font-weight:700;font-size:13px;background:transparent;color:inherit;cursor:pointer}#nbRv .seg button.on{background:#4f46e5;color:#fff}#nbRv .g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#nbRv .ft{display:flex;gap:8px;margin-top:16px;justify-content:flex-end;flex-wrap:wrap}#nbRv .by{font-size:12px;background:var(--a-bg,#f1f5f9);border-radius:10px;padding:8px 10px;margin-bottom:4px}';
  function reviewModal(sid) {
    var s = C.subs && C.subs[sid]; if (!s) return;
    if (!$('nbRvCss')) { var st = document.createElement('style'); st.id = 'nbRvCss'; st.textContent = RV_CSS; document.head.appendChild(st); }
    var old = $('nbRv'); if (old) old.remove();
    var type = s.type === 'other' ? 'note' : s.type, vis = 'public';
    var m = document.createElement('div'); m.id = 'nbRv';
    var seg = function (id, arr, cur) { return '<div class="seg" id="' + id + '">' + arr.map(function (x) { return '<button type="button" data-v="' + x[0] + '"' + (x[0] === cur ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>'; };
    m.innerHTML = '<div class="b" role="dialog" aria-modal="true"><h3>Review &amp; approve</h3><p class="s">Change anything you want. Nothing is visible to students until you press Approve.</p>' +
      '<div class="by">Uploaded by <b>@' + esc(s.uname || 'student') + '</b>' + (s.type === 'other' ? ' · custom type “' + esc(s.customType || '') + '”' : '') + (s.fileLink ? ' · link' : ' · file ' + esc(s.fileName || '')) + '</div>' +
      '<label>Page</label>' + seg('rvType', [['note', 'Notes'], ['book', 'Books'], ['pyq', 'PYQ']], type) +
      '<label>Title</label><input id="rvTitle" maxlength="120" value="' + esc(s.title) + '">' +
      '<div class="g2"><div><label>Class</label><input id="rvClass" maxlength="60" value="' + esc(s.className) + '"></div><div><label>Subject</label><input id="rvSubj" maxlength="80" value="' + esc(s.subject) + '"></div></div>' +
      '<label>Chapter (optional)</label><input id="rvChap" maxlength="120" value="' + esc(s.chapter) + '">' +
      '<label>Description (optional)</label><textarea id="rvDesc" rows="3" maxlength="1000">' + esc(s.description) + '</textarea>' +
      '<label>Folder (optional)</label><select id="rvFolder"><option value="">No folder</option></select>' +
      '<label>Visibility</label>' + seg('rvVis', [['public', 'Public – students see it'], ['private', 'Private – only me']], vis) +
      '<div class="ft"><button type="button" class="a-btn" id="rvCancel">Cancel</button><button type="button" class="a-btn" id="rvFile">View file</button><button type="button" class="a-btn pri" id="rvGo">Approve &amp; publish</button></div></div>';
    document.body.appendChild(m);
    var state = { type: type, vis: vis };
    function loadFolders() {
      var sel = $('rvFolder'); if (!sel) return;
      if (!window.NBFolders || !NBFolders.list) return;
      NBFolders.list(state.type).then(function (list) {
        var cur = sel.value;
        sel.innerHTML = '<option value="">No folder</option>' + list.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(NBFolders.path(list, f.id) || f.name) + (f.cls ? ' · ' + esc(f.cls) : '') + '</option>'; }).join('');
        if (cur) sel.value = cur;
      }, function () {});
    }
    function syncVis() { var sel = $('rvFolder'); sel.disabled = state.vis === 'private'; if (sel.disabled) sel.value = ''; }
    loadFolders();
    m.addEventListener('click', function (e) {
      if (e.target === m) { m.remove(); return; }
      var t = e.target.closest('button'); if (!t) return;
      if (t.id === 'rvCancel') { m.remove(); return; }
      if (t.id === 'rvFile') { if (s.fileLink) window.open(s.fileLink, '_blank', 'noopener'); else viewFile(sid); return; }
      var sg = t.closest('.seg');
      if (sg) { sg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); if (sg.id === 'rvType') { state.type = t.dataset.v; $('rvFolder').value = ''; loadFolders(); } else { state.vis = t.dataset.v; syncVis(); } return; }
      if (t.id === 'rvGo') {
        var title = $('rvTitle').value.trim(), cls = $('rvClass').value.trim(), subj = $('rvSubj').value.trim();
        if (!title || !cls || !subj) { msg('Title, class and subject are needed.'); return; }
        t.disabled = true;
        var edit = { type: state.type, title: title, className: cls, subject: subj, chapter: $('rvChap').value, description: $('rvDesc').value, visibility: state.vis };
        var folderId = state.vis === 'public' ? $('rvFolder').value : '';
        m.remove();
        after(call('nbSubApprove', { sid: sid, asType: state.type, edit: edit, folderId: folderId || undefined }));
      }
    });
  }

  /* ---------- everyone-can-upload switch ---------- */
  function openSwitch() {
    var box = $('nbcOpenSw'); if (!box) return;
    function paintSw(on) {
      box.innerHTML = '<section class="a-card" style="margin-bottom:12px"><div class="a-row" style="align-items:center;gap:12px;flex-wrap:wrap"><div class="tx" style="flex:1;min-width:200px"><b><i class="fa-solid fa-cloud-arrow-up"></i> Student uploads: ' + (on ? '<span style="color:#059669">Everyone</span>' : '<span style="color:#b45309">Only authorized students</span>') + '</b><span>' + (on ? 'Every logged-in student can send notes. Nothing goes live until you approve it.' : 'Only the students you authorize below can send notes.') + '</span></div>' +
        '<button type="button" id="nbcSw" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" style="width:58px;height:32px;border-radius:999px;border:0;cursor:pointer;position:relative;background:' + (on ? '#10b981' : '#cbd5e1') + ';flex:none"><span style="position:absolute;top:4px;left:' + (on ? '30px' : '4px') + ';width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"></span></button></div></section>';
      $('nbcSw').onclick = function () {
        var next = !on;
        ask(next ? 'Let EVERY logged-in student upload notes? You still approve each one.' : 'Only authorized students will be able to upload from now on. Continue?', 'Continue').then(function (y) { if (y) dbReq('PUT', 'notes_bazar_cfg/openUpload', next).then(function () { C.openUp = next; paintSw(next); msg(next ? 'Everyone can upload now.' : 'Only authorized students can upload.'); }, function () { msg('Could not change it. Publish the new Database Rules first.'); }); });
      };
    }
    if (typeof C.openUp === 'boolean') { paintSw(C.openUp); return; }
    box.innerHTML = '';
    fetch(((window.NB_SEC_CONFIG || {}).firebase || {}).databaseURL + '/notes_bazar_cfg/openUpload.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (v) { C.openUp = v === true; paintSw(C.openUp); });
  }

  window.NBContrib = { adminRender: contribRender, _call: call };
})();

/* ===== Upload + Edit pages: folder pick / create, many files at once, modern look ===== */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var MAX = 7 * 1024 * 1024, PREF = 'nbu_pref';
  var U = { files: [], busy: false, titleTouched: false };
  var FOL = { up: [], ed: [] };
  function msg(t) { try { if (window.showToast) return window.showToast(t); } catch (e) {} alert(t); }
  function getPref() { try { return JSON.parse(localStorage.getItem(PREF) || '{}') || {}; } catch (e) { return {}; } }
  function setPref(o) { try { localStorage.setItem(PREF, JSON.stringify(o)); } catch (e) {} }
  function isPrivate(p) { var b = $('vis-' + p + '-private'); return !!b && /bg-amber-500/.test(b.className); }
  function nice(name) { return String(name || '').replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); }
  function natural(a, b) { return a.f.name.localeCompare(b.f.name, undefined, { numeric: true, sensitivity: 'base' }); }
  function norm(t) { return String(t || '').toLowerCase().replace(/\.(pdf|docx?|pptx?)$/, '').replace(/[^a-z0-9\u0900-\u097f]+/g, ''); }
  function hashFile(f) {
    try { return f.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(function (d) { return Array.prototype.map.call(new Uint8Array(d).slice(0, 16), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join(''); }).catch(function () { return ''; }); } catch (e) { return Promise.resolve(''); }
  }
  /* is this file / title already on the site (or twice in the list)? returns a short reason or '' */
  function dupOf(x, idx, type) {
    var nt = norm(x.title), its = window.NBA && window.NBA.ctx ? ((window.NBA.ctx() || {}).items || []) : [];
    for (var k = 0; k < its.length; k++) {
      var it = its[k]; if (!it || it.type !== type) continue;
      if (x.fh && it.fh && it.fh === x.fh) return 'Same file is already on the site: \u201c' + it.title + '\u201d';
      if (x.f && it.fileName && it.fileName === x.f.name) return 'Same file name is already on the site: \u201c' + it.title + '\u201d';
      if (nt && norm(it.title) === nt) return 'Same title is already on the site';
      if (x.link && it.fileLink && it.fileLink === x.link) return 'Same link is already on the site: \u201c' + it.title + '\u201d';
    }
    for (var j = 0; j < idx; j++) { var o = U.files[j]; if (o && ((x.fh && o.fh === x.fh) || (nt && norm(o.title) === nt))) return 'Repeated in this list'; }
    return '';
  }
  function size(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }

  /* segmented Page picker, synced with the hidden <select> */
  function seg(segId, selId, onChange) {
    var box = $(segId), sel = $(selId); if (!box || !sel) return;
    function paint() { [].forEach.call(box.children, function (b) { b.classList.toggle('on', b.getAttribute('data-v') === sel.value); }); }
    box.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; sel.value = b.getAttribute('data-v'); paint(); if (onChange) onChange(); });
    sel.addEventListener('change', paint); box.__paint = paint; paint();
  }

  /* folder chooser (shared by Upload and Edit) */
  function folderHtml(p) {
    return '<label class="nbu-lbl" for="' + p + 'Folder"><i class="fa-solid fa-folder"></i> Folder <small>(optional)</small></label>' +
      '<select id="' + p + 'Folder" class="nbu-in"></select>' +
      '<div id="' + p + 'FolNew" class="nbu-new hidden"><input id="' + p + 'FolName" class="nbu-in" maxlength="80" placeholder="New folder name, e.g. Real Numbers">' +
      '<div class="nbu-lbl" style="margin-top:10px">Folder colour</div><div id="' + p + 'FolCols" class="nbu-cols"></div>' +
      '<div class="nbu-row"><button type="button" class="nbu-b2" data-fc="' + p + '">Cancel</button><button type="button" class="nbu-b1" data-fk="' + p + '">Create folder</button></div></div>' +
      '<p id="' + p + 'FolHint" class="nbu-hint"></p>';
  }
  function curType(p) { return $(p === 'up' ? 'uploadCategoryType' : 'editType').value; }
  function loadFolders(p, want) {
    var sel = $(p + 'Folder'); if (!sel) return Promise.resolve();
    sel.disabled = true; sel.innerHTML = '<option value="">Loading folders…</option>';
    return window.NBFolders.list(curType(p)).then(function (list) {
      FOL[p] = list.sort(function (a, b) { return (a.order || a.createdAt || 0) - (b.order || b.createdAt || 0); });
      var h = '<option value="">No folder (main list)</option>' + FOL[p].map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(window.NBFolders.path(FOL[p], f.id)) + (f.published ? '' : ' (draft)') + '</option>'; }).join('') + '<option value="__new">+ Create new folder…</option>';
      sel.innerHTML = h; sel.disabled = false; sel.value = want && FOL[p].some(function (f) { return f.id === want; }) ? want : '';
      lockFolder(p);
    }, function () { sel.innerHTML = '<option value="">Folders could not be loaded</option>'; sel.disabled = true; $(p + 'FolHint').textContent = 'Log in as admin again, and check that the Database Rules are published.'; });
  }
  function lockFolder(p) {
    var sel = $(p + 'Folder'), priv = isPrivate(p === 'up' ? 'upload' : 'edit'), h = $(p + 'FolHint'); if (!sel || sel.options.length < 2) return;
    sel.disabled = priv; if (priv) { sel.value = ''; $(p + 'FolNew').classList.add('hidden'); }
    h.textContent = priv ? 'Private files stay out of folders (only you can see them).' : 'Students see the folder once it is published and has at least one file.';
  }
  function colsHtml(p, cur) {
    var C = window.NBFolders.COLORS;
    return '<button type="button" data-c="" class="nbu-auto' + (cur === '' ? ' on' : '') + '" title="Automatic: a colour other folders do not use">Auto</button>' + C.map(function (c) { return '<button type="button" data-c="' + c + '" aria-label="Colour ' + c + '" class="nbu-sw' + (cur === c ? ' on' : '') + '" style="background:' + c + '"></button>'; }).join('');
  }
  var newCol = { up: '', ed: '' };
  function wireFolder(p) {
    var host = $(p + 'FolderHost'); if (!host || host.__w) return; host.__w = true; host.innerHTML = folderHtml(p);
    $(p + 'FolCols').innerHTML = colsHtml(p, ''); 
    $(p + 'Folder').addEventListener('change', function () { var n = this.value === '__new'; $(p + 'FolNew').classList.toggle('hidden', !n); if (n) { $(p + 'FolName').focus(); } });
    $(p + 'FolCols').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; newCol[p] = b.getAttribute('data-c'); $(p + 'FolCols').innerHTML = colsHtml(p, newCol[p]); });
    host.addEventListener('click', function (e) {
      if (e.target.closest('[data-fc]')) { $(p + 'Folder').value = ''; $(p + 'FolNew').classList.add('hidden'); return; }
      var k = e.target.closest('[data-fk]'); if (!k) return;
      var name = $(p + 'FolName').value.trim(); if (!name) { msg('Type the folder name.'); return; }
      var cls = p === 'up' ? ($('uploadClass').value === 'Other' ? $('uploadCustomClass').value.trim() : $('uploadClass').value) : $('editClass').value;
      var sub = p === 'up' ? ($('uploadSubject').value === 'Other' ? $('uploadCustomSubject').value.trim() : $('uploadSubject').value) : $('editSubject').value;
      k.disabled = true; k.textContent = 'Creating…';
      window.NBFolders.create({ name: name, type: curType(p), cls: cls, subject: sub, color: newCol[p], published: true }).then(function (r) {
        $(p + 'FolName').value = ''; newCol[p] = ''; $(p + 'FolCols').innerHTML = colsHtml(p, ''); $(p + 'FolNew').classList.add('hidden');
        if (window.NBFolders.reset) window.NBFolders.reset();
        return loadFolders(p, r && r.id).then(function () { msg('Folder “' + name + '” created.'); });
      }, function (er) { msg((er && er.message) || 'Could not create the folder.'); }).then(function () { k.disabled = false; k.textContent = 'Create folder'; });
    });
  }

  /* many files */
  function renderList() {
    var box = $('upList'); if (!box) return;
    var n = U.files.length, link = !$('linkUploadSection').classList.contains('hidden'), ty = $('uploadCategoryType') ? $('uploadCategoryType').value : '';
    U.files.forEach(function (x, i) { x.dup = dupOf(x, i, ty); });
    var nd = U.files.filter(function (x) { return x.dup; }).length;
    box.innerHTML = U.files.map(function (x, i) {
      return '<div class="nbu-file"><i class="fa-solid fa-file-pdf"></i>' + (n > 1 ? '<input class="nbu-in nbu-ft" data-i="' + i + '" maxlength="120" value="' + esc(x.title) + '" aria-label="Title">' : '<span class="nbu-fn">' + esc(x.f.name) + '</span>') + '<small>' + size(x.f.size) + '</small>' + (x.dup ? '<em class="nbu-dup" title="' + esc(x.dup) + '"><i class="fa-solid fa-triangle-exclamation"></i> Already uploaded</em>' : '') + '<button type="button" data-rm="' + i + '" aria-label="Remove" title="Remove"><i class="fa-solid fa-xmark"></i></button></div>';
    }).join('') + (nd ? '<label class="nbu-dupbox"><input type="checkbox" id="upDupOk"' + (U.dupOk ? ' checked' : '') + '> <span><b>' + nd + ' of ' + n + ' look like duplicates</b> and will be skipped. Tick to upload them anyway.</span></label>' + U.files.filter(function (x) { return x.dup; }).slice(0, 6).map(function (x) { return '<div class="nbu-hint nbu-dupwhy">' + esc(x.title) + ' \u2013 ' + esc(x.dup) + '</div>'; }).join('') : '') + (n > 1 ? '<div class="nbu-hint">' + n + ' files: each one becomes its own item. Edit the titles above if needed (chapter 1 shows first).</div>' : '');
    var multi = n > 1;
    $('upChapWrap').classList.toggle('hidden', multi);
    $('uploadTitle').parentNode.classList.toggle('hidden', multi && !link);
    $('uploadTitle').required = !multi;
    if (n === 1 && !U.titleTouched && !$('uploadTitle').value.trim()) $('uploadTitle').value = nice(U.files[0].f.name);
    var sb = $('upSubmit'); if (sb && !U.busy) sb.querySelector('span').textContent = multi ? 'Publish ' + n + ' files' : 'Publish material';
  }
  function pick(list) {
    var bad = [];
    [].forEach.call(list || [], function (f) {
      if (!/\.(pdf|docx?|pptx?)$/i.test(f.name)) return;
      if (f.size > MAX) { bad.push(f.name); return; }
      if (U.files.some(function (x) { return x.f.name === f.name && x.f.size === f.size; })) return;
      var o = { f: f, title: nice(f.name), fh: undefined }; U.files.push(o);
      hashFile(f).then(function (h) { o.fh = h || ''; renderList(); });
    });
    U.files.sort(natural); if (bad.length) alert('These files are larger than 7MB (Firebase limit). Use the Google Drive link option for them:\n\n' + bad.join('\n'));
    renderList();
  }
  function readB64(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(new Error('Could not read ' + f.name)); }; r.readAsDataURL(f); }); }

  function submit(e) {
    e.preventDefault(); if (U.busy) return;
    var link = !$('linkUploadSection').classList.contains('hidden'), priv = isPrivate('upload');
    var cls = $('uploadClass').value === 'Other' ? $('uploadCustomClass').value.trim() : $('uploadClass').value;
    var sub = $('uploadSubject').value === 'Other' ? $('uploadCustomSubject').value.trim() : $('uploadSubject').value;
    var type = $('uploadCategoryType').value, desc = $('uploadDesc').value, chap = ($('uploadChapter').value || '').trim();
    var fsel = $('upFolder'), folder = !priv && fsel && !fsel.disabled && fsel.value && fsel.value !== '__new' ? fsel.value : '';
    if (fsel && fsel.value === '__new' && !priv) { msg('Create the new folder first (press “Create folder”), or choose “No folder”.'); return; }
    if (!link && U.files.some(function (x) { return x.fh === undefined; })) { Promise.all(U.files.map(function (x) { return x.fh === undefined ? hashFile(x.f).then(function (h) { x.fh = h || ''; }) : 0; })).then(function () { renderList(); submit({ preventDefault: function () {} }); }); return; }
    var jobs, skipped = [];
    if (link) {
      var lk = $('uploadLink').value.trim(); if (!/^https:\/\/[^ ]{4,500}$/.test(lk)) { alert('Paste a valid https:// Google Drive link.'); return; }
      jobs = [{ title: $('uploadTitle').value.trim(), link: lk }];
    } else {
      if (!U.files.length) { alert('Please choose at least one file.'); return; }
      jobs = U.files.map(function (x) { return { x: x, f: x.f, title: (U.files.length > 1 ? x.title : $('uploadTitle').value).trim() || nice(x.f.name) }; });
    }
    if (!jobs[0].title) { alert('Enter a title.'); return; }
    var tl = { note: 'Notes', book: 'Books', pyq: 'PYQ' }[type] || type, fnm = folder && fsel.selectedIndex >= 0 ? fsel.options[fsel.selectedIndex].text : 'No folder';
    if (!confirm('Please confirm before publishing ' + jobs.length + ' file' + (jobs.length === 1 ? '' : 's') + ':\n\nPage: ' + tl + '\nClass: ' + cls + '\nSubject: ' + sub + '\nFolder: ' + fnm + '\nVisible to: ' + (priv ? 'Only me (private)' : 'Everyone (public)'))) return;
    jobs.forEach(function (j) { var dx = j.x ? j.x : { title: j.title, link: j.link, f: null }; j.dup = dupOf(dx, j.x ? U.files.indexOf(j.x) : 0, type); });
    if (!U.dupOk) { skipped = jobs.filter(function (j) { return j.dup; }); jobs = jobs.filter(function (j) { return !j.dup; }); }
    if (!jobs.length) { msg(skipped.length === 1 ? 'Not uploaded: ' + skipped[0].dup + '. Tick \u201cupload anyway\u201d to add it again.' : 'All ' + skipped.length + ' files look like duplicates, so nothing was uploaded. Tick \u201cupload anyway\u201d to add them again.'); renderList(); return; }
    var d = priv ? 'notes_bazar_private/items' : 'notes_bazar_data', fp = priv ? 'notes_bazar_private/files' : 'notes_bazar_files';
    var failedJ = [], btn = $('upSubmit'), lab = btn.querySelector('span'), prog = $('upProg'), bar = prog.firstElementChild, done = [], failed = [], base = Date.now();
    U.busy = true; btn.disabled = true; prog.classList.remove('hidden'); bar.style.width = '4%';
    window.NBA.sdk().then(function (S) {
      if (!S.auth.currentUser) throw new Error('Admin session expired. Log in again, then upload.');
      var chain = Promise.resolve();
      jobs.forEach(function (j, i) {
        chain = chain.then(function () {
          lab.textContent = 'Uploading ' + (i + 1) + ' of ' + jobs.length + '…'; bar.style.width = Math.max(4, Math.round(i / jobs.length * 100)) + '%';
          var item = { type: type, title: j.title, className: cls, subject: sub, description: desc, createdAt: base + (jobs.length - i) };
          if (j.x && j.x.fh) item.fh = j.x.fh;
          if (chap && jobs.length === 1) item.chapter = chap;
          if (folder) item.folderId = folder;
          if (window.NBCover && window.NBCover.up) item.cover = window.NBCover.up;
          var key = S.push(S.ref(S.db, d)), put = function () { return S.set(key, item).catch(function (er) { if (!item.chapter) throw er; var c = item.chapter; delete item.chapter; item.description = 'Chapter: ' + c + ' • ' + (item.description || ''); return S.set(key, item); }); };
          if (j.link) { item.fileLink = j.link; item.fileName = 'Drive Folder / PDF'; return put().then(function () { done.push(j.title); }, function (er) { failed.push(j.title + ' – ' + (er && (er.code || er.message))); failedJ.push(j); }); }
          return readB64(j.f).then(function (b64) {
            if (b64.length > 98e5) throw new Error('too large for Firebase (use the Drive link)');
            item.hasFile = true; item.fileName = j.f.name;
            return S.set(S.ref(S.db, fp + '/' + key.key), b64).then(put).then(function () { done.push(j.f.name); });
          }).catch(function (er) {
            failed.push(j.title + ' – ' + (er && (er.code || er.message))); failedJ.push(j);
            try { S.remove(S.ref(S.db, fp + '/' + key.key)); } catch (x) {}
          });
        });
      });
      return chain;
    }).then(function () {
      bar.style.width = '100%';
      var after = folder && done.length && window.NBFolders ? window.NBFolders.rebuild().catch(function () {}) : Promise.resolve();
      return after.then(function () { return window.NBA.refresh(); });
    }).then(function () {
      if ($('upRemember').checked) setPref({ type: type, cls: $('uploadClass').value, sub: $('uploadSubject').value, folder: folder, stay: $('upStay').checked, rem: true }); else setPref({ rem: false });
      var where = folder ? ' in the folder “' + (window.NBFolders.path(FOL.up, folder) || 'folder') + '”' : '';
      if (failed.length) alert((done.length ? done.length + ' published' + where + '.\n\n' : '') + 'These could not be uploaded:\n\n' + failed.join('\n') + '\n\n(If it says permission denied, the Database Rules are not published or the admin session ended.) The failed files stay in the list so you can try again.');
      else msg((priv ? 'Saved as private: ' : 'Published: ') + done.length + ' file' + (done.length === 1 ? '' : 's') + where + '.');
      U.files = U.files.filter(function (x) { return failedJ.some(function (j) { return j.x === x; }) || skipped.some(function (j) { return j.x === x; }); });
      if (skipped.length && !failed.length) msg('Skipped ' + skipped.length + ' duplicate' + (skipped.length === 1 ? '' : 's') + ' (they stay in the list).');
      if (!failed.length && !skipped.length) { U.files = []; $('uploadForm').reset(); U.titleTouched = false; resetUi(true); if (!$('upStay').checked) window.closeUploadModal(); }
      renderList();
    }).catch(function (er) { alert('Failed to publish.\n' + ((er && (er.code || er.message)) || er)); })
      .then(function () { U.busy = false; btn.disabled = false; lab.textContent = 'Publish material'; prog.classList.add('hidden'); bar.style.width = '0'; renderList(); });
  }

  function resetUi(keep) {
    var p = getPref();
    if (keep && p.rem === true) {
      if (p.type) $('uploadCategoryType').value = p.type;
      if (p.cls) $('uploadClass').value = p.cls; if (p.sub) $('uploadSubject').value = p.sub;
      $('upStay').checked = !!p.stay;
    }
    $('upRemember').checked = p.rem === true;
    try { window.handleClassChange(); window.handleSubjectChange(); } catch (e) {}
    if ($('upTypeSeg').__paint) $('upTypeSeg').__paint();
    window.switchUploadType && window.switchUploadType('file'); syncTabs();
    loadFolders('up', keep && p.rem === true ? p.folder : '');
  }
  function syncTabs() { var f = !$('fileUploadSection').classList.contains('hidden'); $('tabFileBtn').classList.toggle('on', f); $('tabLinkBtn').classList.toggle('on', !f); $('upTitleSec').firstElementChild.classList.remove('hidden'); $('uploadTitle').required = f ? U.files.length <= 1 : true; renderList(); }

  function init() {
    if (!$('uploadModal') || !$('editItemModal') || !window.NBFolders || !window.NBA || typeof window.openUploadModal !== 'function' || typeof window.openEditItem !== 'function' || window.openUploadModal.__nbu) return false;
    wireFolder('up'); wireFolder('ed');
    seg('upTypeSeg', 'uploadCategoryType', function () { loadFolders('up', ''); });
    seg('edTypeSeg', 'editType', function () { loadFolders('ed', ''); });
    var fi = $('uploadFile'); fi.addEventListener('change', function () { pick(fi.files); fi.value = ''; });
    fi.setAttribute('accept', '.pdf,.doc,.docx,.ppt,.pptx');
    var dzb = $('upDrop'); if (dzb && !$('upDirBtn')) {
      var db = document.createElement('button'); db.type = 'button'; db.id = 'upDirBtn'; db.className = 'nbu-dirbtn'; db.innerHTML = '<i class="fa-solid fa-folder-open"></i> Choose a whole folder from your computer';
      var di = document.createElement('input'); di.type = 'file'; di.id = 'upDirIn'; di.className = 'hidden'; di.multiple = true; di.setAttribute('webkitdirectory', ''); di.setAttribute('directory', '');
      dzb.parentNode.insertBefore(db, dzb.nextSibling); dzb.parentNode.insertBefore(di, db.nextSibling);
      db.onclick = function () { di.click(); }; di.addEventListener('change', function () { pick(di.files); di.value = ''; });
    }
    var dz = $('upDrop');
    ['dragenter', 'dragover'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('over'); }); });
    dz.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) pick(e.dataTransfer.files); });
    $('upList').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (!b) return; U.files.splice(+b.getAttribute('data-rm'), 1); renderList(); });
    $('upList').addEventListener('change', function (e) { if (e.target && e.target.id === 'upDupOk') { U.dupOk = e.target.checked; } });
    if ($('upTypeSeg')) $('upTypeSeg').addEventListener('click', function () { setTimeout(renderList, 0); });
    $('upList').addEventListener('input', function (e) { var t = e.target.closest('[data-i]'); if (t) U.files[+t.getAttribute('data-i')].title = t.value; });
    $('uploadTitle').addEventListener('input', function () { U.titleTouched = true; });
    ['tabFileBtn', 'tabLinkBtn'].forEach(function (id) { $(id).addEventListener('click', function () { setTimeout(syncTabs, 0); }); });
    ['upload', 'edit'].forEach(function (v) { [$('vis-' + v + '-public'), $('vis-' + v + '-private')].forEach(function (b) { b.addEventListener('click', function () { setTimeout(function () { lockFolder(v === 'upload' ? 'up' : 'ed'); }, 0); }); }); });
    var oOpen = window.openUploadModal; window.openUploadModal = function () { var r = oOpen.apply(this, arguments); U.files = []; U.titleTouched = false; try { $('uploadForm').reset(); } catch (e) {} resetUi(true); setTimeout(function () { lockFolder('up'); }, 0); return r; };
    window.openUploadModal.__nbu = true;
    var oEdit = window.openEditItem; window.openEditItem = function (id) {
      var r = oEdit.apply(this, arguments);
      try { var it = (window.NBA.ctx().items || []).filter(function (x) { return x.id === id; })[0] || {}; if ($('edTypeSeg').__paint) $('edTypeSeg').__paint(); $('edFolderHost').scrollTop = 0; loadFolders('ed', it.folderId || '').then(function () { lockFolder('ed'); }); } catch (e) {}
      return r;
    };
    $('upSubmit').closest('form').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'url') e.preventDefault(); });
    window.NBUp = { submit: submit, pick: pick };
    return true;
  }
  var n = 0, iv = setInterval(function () { if (init() || ++n > 80) clearInterval(iv); }, 250);
  window.NBUp = window.NBUp || { submit: function (e) { e.preventDefault(); alert('Please reload the page once (Ctrl+Shift+R), then try again.'); } };
})();

/* v114: separate "Bulk Upload" entry (opens the upload box in many-files mode and the file chooser) */
(function () {
  function sheetH(bulk) {
    var h = document.querySelector('#uploadModal .nbu-ht'); if (!h) return;
    h.querySelector('h3').textContent = bulk ? 'Bulk upload' : 'Upload study material';
    h.querySelector('p').textContent = bulk ? 'Choose many files at once. Each file becomes its own item with the same page, class, subject and folder.' : 'One file, or a whole book chapter by chapter';
  }
  window.openBulkUpload = function () {
    if (typeof window.openUploadModal !== 'function') return;
    window.openUploadModal(); sheetH(true);
    setTimeout(function () { try { window.switchUploadType && window.switchUploadType('file'); var f = document.getElementById('uploadFile'); f && f.click(); } catch (e) {} }, 250);
  };
  function watch() { var m = document.getElementById('uploadModal'); if (!m) return setTimeout(watch, 500); new MutationObserver(function () { if (m.classList.contains('hidden')) sheetH(false); }).observe(m, { attributes: true, attributeFilter: ['class'] }); }
  watch();
})();
