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
  css.textContent = '#nbCU{position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,.6);display:grid;place-items:center;padding:12px;backdrop-filter:blur(3px)}#nbCU *{box-sizing:border-box}#nbCU .cu-box{width:min(580px,100%);max-height:94vh;overflow:auto;background:#f8fafc;color:#0f172a;border-radius:24px;box-shadow:0 30px 70px -20px rgba(0,0,0,.55);padding:0}html.dark #nbCU .cu-box{background:#0b1220;color:#e2e8f0}#nbCU .cu-hd{background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;padding:16px 18px 14px;position:sticky;top:0;z-index:2}#nbCU .cu-tabs{display:flex;gap:6px;align-items:center}#nbCU .cu-tabs .cu-b{background:rgba(255,255,255,.16);border:0;color:#fff;padding:8px 14px}#nbCU .cu-tabs .cu-b.p{background:#fff;color:#4338ca}#nbCU .cu-body{padding:14px 16px 16px}#nbCU h3{margin:0 0 2px;font-weight:800;font-size:19px}#nbCU .cu-sub{font-size:12px;opacity:.75;margin:0 0 4px}#nbCU .cu-card{background:#fff;border:1px solid #e2e8f0;border-radius:18px;padding:12px 14px;margin-top:12px}html.dark #nbCU .cu-card{background:#111a2e;border-color:#1e293b}#nbCU label{display:block;font-size:12px;font-weight:700;margin:10px 0 5px;color:#475569}html.dark #nbCU label{color:#94a3b8}#nbCU label:first-child{margin-top:0}#nbCU input,#nbCU select,#nbCU textarea{width:100%;padding:11px 12px;border-radius:12px;border:1px solid #cbd5e1;background:#f8fafc;color:inherit;font:inherit;font-size:14px}html.dark #nbCU input,html.dark #nbCU select,html.dark #nbCU textarea{background:#0b1220;border-color:#334155}#nbCU input:focus,#nbCU select:focus,#nbCU textarea:focus{outline:2px solid #6366f1;outline-offset:0;border-color:#6366f1}#nbCU .cu-g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:430px){#nbCU .cu-g2{grid-template-columns:1fr}}#nbCU .cu-b{padding:10px 14px;border-radius:12px;border:1px solid #cbd5e1;font-weight:700;font-size:13px;background:transparent;color:inherit;cursor:pointer}#nbCU .cu-b.p{background:#4f46e5;color:#fff;border-color:#4f46e5}#nbCU .cu-seg{display:flex;gap:4px;background:#eef2f7;padding:4px;border-radius:14px}html.dark #nbCU .cu-seg{background:#0b1220}#nbCU .cu-seg button{flex:1;border:0;background:transparent;color:inherit;padding:10px 4px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer}#nbCU .cu-seg button.on{background:#4f46e5;color:#fff;box-shadow:0 4px 10px -4px rgba(79,70,229,.6)}#nbCU .cu-drop{display:block;border:2px dashed #c7d2fe;background:#eef2ff;border-radius:16px;padding:18px 12px;text-align:center;cursor:pointer;font-size:13px;font-weight:600;color:#4338ca}html.dark #nbCU .cu-drop{background:#1e1b4b;border-color:#4338ca;color:#c7d2fe}#nbCU .cu-drop.has{border-style:solid;background:#ecfdf5;border-color:#6ee7b7;color:#065f46}#nbCU .cu-drop small{display:block;font-weight:500;opacity:.8;margin-top:3px}#nbCU .cu-foot{position:sticky;bottom:0;background:linear-gradient(to top,#f8fafc 70%,transparent);padding:12px 0 2px;margin-top:10px}html.dark #nbCU .cu-foot{background:linear-gradient(to top,#0b1220 70%,transparent)}#nbCU .cu-go{width:100%;padding:14px;font-size:15px;border-radius:14px;background:linear-gradient(135deg,#6366f1,#7c3aed);color:#fff;border:0;font-weight:800;cursor:pointer}#nbCU .cu-go:disabled{opacity:.6}#nbCU .cu-it{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:12px;margin-top:10px;font-size:13px}html.dark #nbCU .cu-it{background:#111a2e;border-color:#1e293b}#nbCU .cu-st{display:inline-block;padding:2px 9px;border-radius:99px;font-size:11px;font-weight:800;text-transform:capitalize}#nbCU .st-pending{background:#fef3c7;color:#92400e}#nbCU .st-approved{background:#d1fae5;color:#065f46}#nbCU .st-rejected{background:#fee2e2;color:#991b1b}#nbCU *{animation:none!important}';
  document.head.appendChild(css);

  function open(view) { S.view = view; S.edit = view === 'upload' ? S.edit : null; S.file = null; paint(); }
  function close() { var m = $('nbCU'); if (m) m.remove(); }
  window.nbCUOpen = open;

  function paint() {
    var m = $('nbCU'); if (!m) { m = document.createElement('div'); m.id = 'nbCU'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); m.addEventListener('click', function (e) { if (e.target === m) close(); }); }
    var tabs = '<div class="cu-hd"><div class="cu-tabs"><button class="cu-b' + (S.view === 'upload' ? ' p' : '') + '" data-v="upload">Upload</button><button class="cu-b' + (S.view === 'mine' ? ' p' : '') + '" data-v="mine">My Uploads</button><span style="flex:1"></span><button class="cu-b" data-x="1" aria-label="Close">✕</button></div></div>';
    m.innerHTML = '<div class="cu-box">' + tabs + '<div class="cu-body" id="cuBody"></div></div>';
    m.querySelector('.cu-box').addEventListener('click', onClick);
    if (S.view === 'upload') form(); else mine();
  }
  function form() {
    var e = S.edit || {}, b = $('cuBody'), ty = e.type || 'note';
    var seg = [['note', 'Notes'], ['book', 'Books'], ['pyq', 'PYQ'], ['other', 'Other']].map(function (x) { return '<button type="button" data-ty="' + x[0] + '"' + (x[0] === ty ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('');
    b.innerHTML = '<h3>' + (S.edit ? 'Edit upload' : 'Upload study material') + '</h3><p class="cu-sub">The admin checks your upload first. After approval it appears on the site.' + (S.edit && S.edit._approved ? ' This one is live: your changes go live only after the admin approves them.' : '') + '</p>' +
      '<form id="cuForm"><div class="cu-card"><label>What are you uploading?</label><div class="cu-seg" id="cuSeg">' + seg + '</div>' +
      '<select id="cuType" style="display:none"><option value="note">Class Notes</option><option value="book">Reference Book</option><option value="pyq">Previous Year Question</option><option value="other">Other</option></select>' +
      '<input id="cuCustom" maxlength="40" placeholder="Type name, e.g. Worksheet, Sample Paper" value="' + esc(e.customType) + '" style="margin-top:8px;' + (ty === 'other' ? '' : 'display:none') + '"></div>' +
      '<div class="cu-card"><label>Title</label><input id="cuTitle" maxlength="120" required placeholder="e.g. Light – Reflection and Refraction" value="' + esc(e.title) + '">' +
      '<div class="cu-g2"><div><label>Class</label><input id="cuClass" maxlength="60" required placeholder="e.g. Class 10" value="' + esc(e.className) + '"></div><div><label>Subject</label><input id="cuSubj" maxlength="80" required placeholder="e.g. Science" value="' + esc(e.subject) + '"></div></div>' +
      '<label>Chapter (optional)</label><input id="cuChap" maxlength="120" value="' + esc(e.chapter) + '">' +
      '<label>Description (optional)</label><textarea id="cuDesc" maxlength="1000" rows="3" placeholder="What is inside this file?">' + esc(e.description) + '</textarea></div>' +
      '<div class="cu-card"><label>File or link</label><label class="cu-drop" id="cuDrop" for="cuFile"><span id="cuDropT">Tap to choose a PDF or image</span><small>Max 7 MB</small></label><input id="cuFile" type="file" accept="application/pdf,image/*" style="display:none">' +
      '<label>…or paste a link (Google Drive, YouTube, website – https)</label><input id="cuLink" type="url" placeholder="https://…" value="' + esc(e.fileLink) + '"></div>' +
      '<div class="cu-foot"><div id="cuErr" style="color:#dc2626;font-size:12px;min-height:16px;margin-bottom:6px"></div><button class="cu-go" id="cuGo" type="submit">' + (S.edit ? 'Save changes' : 'Submit for approval') + '</button></div></form>';
    $('cuType').value = ty;
    function setType(v) { $('cuType').value = v; $('cuCustom').style.display = v === 'other' ? '' : 'none'; document.querySelectorAll('#cuSeg button').forEach(function (x) { x.classList.toggle('on', x.dataset.ty === v); }); }
    $('cuSeg').onclick = function (ev) { var t = ev.target.closest('button'); if (t) setType(t.dataset.ty); };
    $('cuFile').onchange = function (ev) { S.file = ev.target.files && ev.target.files[0] || null; $('cuDropT').textContent = S.file ? S.file.name + ' (' + Math.max(1, Math.round(S.file.size / 1024)) + ' KB)' : 'Tap to choose a PDF or image'; $('cuDrop').classList.toggle('has', !!S.file); };
    $('cuForm').onsubmit = submit;
  }
  function submit(ev) {
    ev.preventDefault(); if (S.busy) return;
    var err = function (t) { $('cuErr').textContent = t; };
    var acc = NB.account && NB.account(); var link = $('cuLink').value.trim();
    var e = S.edit || null, hasNew = !!S.file;
    if (link && !/^https:\/\/[^ ]{4,500}$/.test(link)) return err('The link must start with https://');
    if (!e && !hasNew && !link) return err('Choose a file or paste a link.');
    if (e && e.status === 'rejected' && !hasNew && !link && !e.fileLink) return err('Rejected files are deleted from the server. Please attach the file again.');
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
