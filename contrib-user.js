/* Upload Notes + My Uploads for authorized contributors. The Database Rules enforce everything on the server. */
(function () {
  'use strict';
  if (window.__nbCU) return; window.__nbCU = 1;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var DB = 'https://notes-market-d309b-default-rtdb.firebaseio.com';
  var TN = { note: 'Notes', book: 'Books', pyq: 'PYQ', other: 'Other' };
  var S = { view: 'upload', subs: null, revs: null, edit: null, file: null, busy: false };

  function auth() { return NB.authInfo(); }
  function rest(method, path, body) {
    return auth().then(function (a) {
      if (!a) throw new Error('Please log in again.');
      return fetch(DB + '/' + path + '.json?auth=' + encodeURIComponent(a.token), { method: method, body: body === undefined ? undefined : JSON.stringify(body) });
    }).then(function (r) { if (!r.ok) throw new Error('Not allowed or not available right now (' + r.status + ').'); return r.json(); });
  }
  function sha(str) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
  function toast(t) { try { if (window.showToast) return window.showToast(t); } catch (e) {} alert(t); }
  function fileToB64(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = function () { rej(new Error('File not readable')); }; r.readAsDataURL(f); }); }

  var css = document.createElement('style');
  css.textContent = '#nbCU{position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,.6);display:grid;place-items:center;padding:12px}#nbCU .cu-box{width:min(560px,100%);max-height:94vh;overflow:auto;background:#fff;color:#0f172a;border-radius:20px;padding:16px;box-shadow:0 30px 60px -20px rgba(0,0,0,.5)}html.dark #nbCU .cu-box{background:#0f172a;color:#e2e8f0}#nbCU h3{margin:0 0 4px;font-weight:800;font-size:18px}#nbCU label{display:block;font-size:12px;font-weight:700;margin:10px 0 4px}#nbCU input,#nbCU select,#nbCU textarea{width:100%;padding:10px;border-radius:12px;border:1px solid #cbd5e1;background:transparent;color:inherit;font-size:14px}#nbCU .cu-b{padding:10px 14px;border-radius:12px;border:1px solid #cbd5e1;font-weight:700;font-size:13px;background:transparent;color:inherit}#nbCU .cu-b.p{background:#4f46e5;color:#fff;border-color:#4f46e5}#nbCU .cu-tabs{display:flex;gap:6px;margin:10px 0}#nbCU .cu-it{border:1px solid #e2e8f0;border-radius:14px;padding:10px;margin-top:8px;font-size:13px}#nbCU .cu-st{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:800}#nbCU .st-pending{background:#fef3c7;color:#92400e}#nbCU .st-approved{background:#d1fae5;color:#065f46}#nbCU .st-rejected{background:#fee2e2;color:#991b1b}';
  document.head.appendChild(css);

  function open(view) { S.view = view; S.edit = view === 'upload' ? S.edit : null; S.file = null; paint(); }
  function close() { var m = $('nbCU'); if (m) m.remove(); }
  window.nbCUOpen = open;

  function paint() {
    var m = $('nbCU'); if (!m) { m = document.createElement('div'); m.id = 'nbCU'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); m.addEventListener('click', function (e) { if (e.target === m) close(); }); }
    var tabs = '<div class="cu-tabs"><button class="cu-b' + (S.view === 'upload' ? ' p' : '') + '" data-v="upload">Upload Notes</button><button class="cu-b' + (S.view === 'mine' ? ' p' : '') + '" data-v="mine">My Uploads</button><span style="flex:1"></span><button class="cu-b" data-x="1" aria-label="Close">✕</button></div>';
    m.innerHTML = '<div class="cu-box">' + tabs + '<div id="cuBody"></div></div>';
    m.querySelector('.cu-box').addEventListener('click', onClick);
    if (S.view === 'upload') form(); else mine();
  }
  function form() {
    var e = S.edit || {}, b = $('cuBody');
    b.innerHTML = '<h3>' + (S.edit ? 'Edit upload' : 'Upload Notes') + '</h3><p style="font-size:12px;opacity:.7;margin:0">Your upload is checked by the admin before it appears on the site.' + (S.edit && S.edit._approved ? ' This note is live: your changes will go live only after the admin approves them.' : '') + '</p>' +
      '<form id="cuForm"><label>Type</label><select id="cuType"><option value="note"' + (e.type === 'note' ? ' selected' : '') + '>Class Notes</option><option value="book"' + (e.type === 'book' ? ' selected' : '') + '>Reference Book</option><option value="pyq"' + (e.type === 'pyq' ? ' selected' : '') + '>Previous Year Question</option><option value="other"' + (e.type === 'other' ? ' selected' : '') + '>Other…</option></select>' +
      '<input id="cuCustom" maxlength="40" placeholder="Type name, e.g. Worksheet, Sample Paper" value="' + esc(e.customType) + '" style="margin-top:6px;' + (e.type === 'other' ? '' : 'display:none') + '">' +
      '<label>Title</label><input id="cuTitle" maxlength="120" required value="' + esc(e.title) + '">' +
      '<label>Class</label><input id="cuClass" maxlength="60" required placeholder="e.g. Class 10" value="' + esc(e.className) + '">' +
      '<label>Subject</label><input id="cuSubj" maxlength="80" required value="' + esc(e.subject) + '">' +
      '<label>Chapter (optional)</label><input id="cuChap" maxlength="120" value="' + esc(e.chapter) + '">' +
      '<label>Description (optional)</label><textarea id="cuDesc" maxlength="1000" rows="3">' + esc(e.description) + '</textarea>' +
      '<label>File (PDF or image, up to 7 MB)</label><input id="cuFile" type="file" accept="application/pdf,image/*">' +
      '<label>…or any link (Google Drive, YouTube, website – https)</label><input id="cuLink" type="url" placeholder="https://…" value="' + esc(e.fileLink) + '">' +
      '<div id="cuErr" style="color:#dc2626;font-size:12px;min-height:16px;margin-top:8px"></div><button class="cu-b p" id="cuGo" type="submit" style="width:100%">' + (S.edit ? 'Save changes' : 'Submit for approval') + '</button></form>';
    $('cuType').onchange = function () { $('cuCustom').style.display = this.value === 'other' ? '' : 'none'; };
    $('cuFile').onchange = function (ev) { S.file = ev.target.files && ev.target.files[0] || null; };
    $('cuForm').onsubmit = submit;
  }
  function submit(ev) {
    ev.preventDefault(); if (S.busy) return;
    var err = function (t) { $('cuErr').textContent = t; };
    var acc = NB.account && NB.account(); var link = $('cuLink').value.trim();
    var e = S.edit || null, hasNew = !!S.file;
    if (link && !/^https:\/\/[^ ]{4,500}$/.test(link)) return err('The link must start with https://');
    if (!e && !hasNew && !link) return err('Choose a file or paste a link.');
    if (hasNew && S.file.size > 7 * 1024 * 1024) return err('File is too large (max 7 MB). Use a Drive link instead.');
    if (hasNew && !/^(application\/pdf|image\/)/.test(S.file.type)) return err('Only PDF or image files.');
    var rec = { uid: null, uname: acc && acc.userId ? String(acc.userId).slice(0, 40) : '', type: $('cuType').value, title: $('cuTitle').value.trim(), className: $('cuClass').value.trim(), subject: $('cuSubj').value.trim(), description: $('cuDesc').value.trim(), createdAt: e && e.createdAt ? e.createdAt : Date.now(), updatedAt: Date.now(), status: 'pending' };
    var ch = $('cuChap').value.trim(); if (ch) rec.chapter = ch;
    if (rec.type === 'other') { rec.customType = $('cuCustom').value.trim(); if (!rec.customType) return err('Type the name of your type (e.g. Worksheet).'); }
    if (!rec.title || !rec.className || !rec.subject) return err('Fill title, class and subject.');
    S.busy = true; $('cuGo').disabled = true; err('');
    var sid = e ? e.id : null, b64 = null;
    auth().then(function (a) {
      rec.uid = a.uid; if (!sid) sid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      return hasNew ? fileToB64(S.file) : null;
    }).then(function (d) {
      b64 = d;
      if (link && !hasNew) { rec.fileLink = link; rec.fileName = 'Link'; } else if (hasNew) { rec.hasFile = true; rec.fileName = S.file.name.slice(0, 160); } else if (e) { if (e.fileLink) { rec.fileLink = e.fileLink; rec.fileName = e.fileName || 'Link'; } else { rec.hasFile = true; rec.fileName = e.fileName || 'file'; } }
      return sha(b64 || rec.fileLink || (sid + rec.title));
    }).then(function (h) {
      rec.hash = h;
      var path = e && e._approved ? 'notes_bazar_revisions/' + sid : 'notes_bazar_submissions/' + sid;
      // 1) the record (rules check owner, status and every field), 2) the staged file
      var p = rest('PUT', path, rec);
      return p.then(function () { return b64 ? rest('PUT', 'notes_bazar_subfiles/' + sid, b64) : null; });
    }).then(function () { S.busy = false; S.edit = null; S.subs = null; S.revs = null; toast(e ? 'Saved. Waiting for admin approval.' : 'Submitted! The admin will review it.'); open('mine'); },
      function (x) { S.busy = false; var g = $('cuGo'); if (g) g.disabled = false; err(x.message || 'Could not submit.'); });
  }
  function mine() {
    var b = $('cuBody');
    if (S.subs === null) {
      b.innerHTML = '<p>Loading…</p>';
      auth().then(function (a) {
        return fetch(DB + '/notes_bazar_submissions.json?auth=' + encodeURIComponent(a.token) + '&orderBy=%22uid%22&equalTo=' + encodeURIComponent(JSON.stringify(a.uid))).then(function (r) { if (!r.ok) throw new Error('Could not load your uploads.'); return r.json(); });
      }).then(function (v) { S.subs = v || {}; return Promise.all(Object.keys(S.subs).filter(function (k) { return S.subs[k].status === 'approved'; }).map(function (k) { return rest('GET', 'notes_bazar_revisions/' + k).then(function (r) { if (r) (S.revs = S.revs || {})[k] = r; }, function () {}); })); }).then(function () { S.revs = S.revs || {}; mine(); }, function (x) { S.subs = {}; S.revs = {}; $('cuBody') && ($('cuBody').innerHTML = '<p style="color:#dc2626">' + esc(x.message) + '</p>'); });
      return;
    }
    var ids = Object.keys(S.subs).sort(function (a, c) { return (S.subs[c].createdAt || 0) - (S.subs[a].createdAt || 0); });
    b.innerHTML = '<h3>My Uploads</h3>' + (ids.length ? ids.map(function (k) {
      var s = S.subs[k], rv = S.revs[k];
      return '<div class="cu-it"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><b>' + esc(s.title) + '</b><span class="cu-st st-' + esc(s.status) + '">' + esc(s.status) + '</span></div><div style="opacity:.7">' + (TN[s.type] || '') + ' · ' + esc(s.className) + ' · ' + esc(s.subject) + '</div>' +
        (s.status === 'rejected' && s.reason ? '<div style="color:#dc2626;margin-top:4px">Admin said: ' + esc(s.reason) + '</div>' : '') +
        (rv ? '<div style="margin-top:4px;opacity:.8">Edit ' + (rv.status === 'rejected' ? 'rejected: ' + esc(rv.reason || '') : 'waiting for approval') + '</div>' : '') +
        '<div style="display:flex;gap:6px;margin-top:8px"><button class="cu-b" data-ed="' + esc(k) + '">Edit</button>' + (s.status !== 'approved' ? '<button class="cu-b" data-del="' + esc(k) + '">Delete</button>' : '') + '</div></div>';
    }).join('') : '<p style="opacity:.7">You have not uploaded anything yet.</p>');
  }
  function onClick(e) {
    var t = e.target.closest('button'); if (!t) return; var d = t.dataset;
    if (d.x) return close();
    if (d.v) { if (d.v === 'upload') S.edit = null; return open(d.v); }
    if (d.ed) { var s = S.subs[d.ed]; if (!s) return; var base = (S.revs && S.revs[d.ed] && s.status === 'approved') ? Object.assign({}, s, S.revs[d.ed]) : s; S.edit = Object.assign({}, base, { id: d.ed, _approved: s.status === 'approved' }); S.view = 'upload'; S.file = null; return paint(); }
    if (d.del) { if (!confirm('Delete this upload?')) return; var id = d.del; rest('DELETE', 'notes_bazar_subfiles/' + id).catch(function () {}).then(function () { return rest('DELETE', 'notes_bazar_submissions/' + id); }).then(function () { S.subs = null; mine(); }, function (x) { toast(x.message); }); }
  }

  /* -------- entry points: Quick Options card, mobile menu, profile menu -------- */
  function addEntries() {
    var grid = document.querySelector('.qo-grid');
    if (grid && !$('nbCUq')) {
      var tpl = grid.querySelector('.qo-card'); var c = document.createElement('div');
      if (tpl) { c.className = tpl.className; c.id = 'nbCUq'; c.innerHTML = tpl.innerHTML; var ic = c.querySelector('i'); if (ic) ic.className = 'fa-solid fa-cloud-arrow-up'; var h = c.querySelector('h3,h4,b,span'); var hs = c.querySelectorAll('h3,h4,p,span'); if (hs[0]) hs[0].textContent = 'Upload Notes'; if (hs[1]) hs[1].textContent = 'Share your notes with everyone'; c.onclick = function () { open('upload'); }; var mk = grid.querySelector('.qo-wide'); if (mk) { mk.classList.remove('qo-wide'); mk.parentNode.insertBefore(c, mk.nextSibling); } else grid.appendChild(c); }
    }
    var sub = document.querySelector('#mobileMenuModal .nbm-sub');
    if (sub && !$('nbCUm')) {
      var w = document.createElement('div'); w.id = 'nbCUm';
      w.innerHTML = '<button type="button" class="nbm-i" data-cu="upload"><i class="fa-solid fa-cloud-arrow-up"></i><span>Upload Notes</span></button><button type="button" class="nbm-i" data-cu="mine"><i class="fa-solid fa-folder-open"></i><span>My Uploads</span></button>';
      w.addEventListener('click', function (e) { var b = e.target.closest('[data-cu]'); if (b) { try { closeModal('mobileMenuModal'); } catch (x) {} open(b.dataset.cu); } });
      sub.appendChild(w);
    }
    var pm = $('nbhProfileMenu');
    if (pm && !$('nbCUp')) {
      var q = document.createElement('div'); q.id = 'nbCUp';
      q.innerHTML = '<button type="button" class="nbh-mi" data-cu="upload"><i class="fa-solid fa-cloud-arrow-up"></i><span>Upload Notes</span></button><button type="button" class="nbh-mi" data-cu="mine"><i class="fa-solid fa-folder-open"></i><span>My Uploads</span></button>';
      q.addEventListener('click', function (e) { var b = e.target.closest('[data-cu]'); if (b) open(b.dataset.cu); });
      pm.insertBefore(q, pm.firstChild);
    }
  }
  addEntries(); setInterval(function () { if (!document.hidden) addEntries(); }, 4000);
  /* when the account logs out the next page load simply does not load this file */
})();
