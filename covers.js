/* Optional cover image for uploads (books, notes, PYQ). Stored as a small JPEG in the item itself (item.cover).
   With a cover the student card shows it on the left; without one the card looks exactly as before. */
(function () {
  'use strict';
  var C = window.NBCover = { up: null, ed: undefined };
  function $(i) { return document.getElementById(i); }
  function compress(file) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type)) return no(new Error('Please choose an image (JPG, PNG or WEBP).'));
      if (file.size > 12 * 1048576) return no(new Error('Image is too big (max 12 MB).'));
      var fr = new FileReader();
      fr.onerror = function () { no(new Error('Could not read the image.')); };
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () { no(new Error('This image cannot be opened.')); };
        im.onload = function () {
          var max = 480, k = Math.min(1, max / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
          var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h);
          var q = .82, out = cv.toDataURL('image/jpeg', q);
          while (out.length > 110000 && q > .4) { q -= .08; out = cv.toDataURL('image/jpeg', q); }
          if (out.length > 160000) return no(new Error('Image is still too large after shrinking. Try a simpler picture.'));
          ok(out);
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  var CSS = '.nbcov{display:flex;gap:14px;align-items:center}.nbcov .pv{flex:none;width:72px;height:96px;border-radius:12px;border:2px dashed #cbd5e1;background:#f1f5f9 center/cover no-repeat;display:grid;place-items:center;color:#94a3b8;font-size:11px;text-align:center;overflow:hidden}.nbcov .pv.has{border-style:solid;border-color:#c7d2fe}.nbcov .bt{display:flex;flex-direction:column;gap:6px;min-width:0}.nbcov .bt b{font-size:13px}.nbcov .bt span.h{font-size:11.5px;color:#64748b;line-height:1.4}.nbcov .bt .r{display:flex;gap:6px;flex-wrap:wrap}.nbcov .bt button,.nbcov .bt label{padding:7px 12px;border-radius:10px;font-weight:700;font-size:12px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;color:#334155}.nbcov .bt label.p{background:#4f46e5;color:#fff;border-color:#4f46e5}html.dark .nbcov .bt button{background:#1e293b;color:#e2e8f0;border-color:#334155}';
  function paint(k, url) {
    var pv = $('cov' + k + 'Pv'), rm = $('cov' + k + 'Rm'); if (!pv) return;
    pv.className = 'pv' + (url ? ' has' : ''); pv.style.backgroundImage = url ? 'url("' + url + '")' : ''; pv.textContent = url ? '' : 'No cover';
    rm.style.display = url ? '' : 'none';
  }
  function section(k, hostId) {
    var host = $(hostId); if (!host || $('cov' + k)) return;
    var sec = document.createElement('section'); sec.className = 'nbu-sec'; sec.id = 'cov' + k;
    sec.innerHTML = '<div class="nbcov"><div class="pv" id="cov' + k + 'Pv">No cover</div><div class="bt"><b>Cover image <span style="font-weight:500;color:#64748b">(optional)</span></b><span class="h">Shows a book cover on the card. Skip it and the card looks like before.</span><div class="r"><label class="p" for="cov' + k + 'In">Choose image</label><input id="cov' + k + 'In" type="file" accept="image/*" style="display:none"><button type="button" id="cov' + k + 'Rm" style="display:none">Remove</button></div><div class="r" style="margin-top:2px"><input id="cov' + k + 'Url" type="url" inputmode="url" placeholder="or paste image link (https://\u2026)" style="flex:1;min-width:150px;padding:7px 10px;border-radius:10px;border:1px solid #cbd5e1;font-size:12px;background:transparent;color:inherit"><button type="button" id="cov' + k + 'UrlBt">Use link</button></div><span class="h" id="cov' + k + 'Er" style="color:#dc2626"></span></div></div>';
    var parent = host.closest('section') || host; parent.parentNode.insertBefore(sec, parent.nextSibling);
    $('cov' + k + 'In').onchange = function (e) {
      var f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; $('cov' + k + 'Er').textContent = '';
      compress(f).then(function (u) { if (k === 'Up') C.up = u; else C.ed = u; paint(k, u); }, function (er) { $('cov' + k + 'Er').textContent = er.message; });
    };
    $('cov' + k + 'UrlBt').onclick = function () {
      var v = ($('cov' + k + 'Url').value || '').trim(), er = $('cov' + k + 'Er'); er.textContent = '';
      if (!/^https:\/\/[^\s"'<>]{4,1000}$/.test(v)) { er.textContent = 'Paste a full image link starting with https://'; return; }
      var im = new Image(); im.onload = function () { if (k === 'Up') C.up = v; else C.ed = v; paint(k, v); $('cov' + k + 'Url').value = ''; };
      im.onerror = function () { er.textContent = 'This link does not open as an image. Use a direct image link.'; }; im.src = v;
    };
    $('cov' + k + 'Rm').onclick = function () { if (k === 'Up') C.up = null; else C.ed = ''; paint(k, ''); };
  }
  function init() {
    if (!document.getElementById('nbCovCss')) { var st = document.createElement('style'); st.id = 'nbCovCss'; st.textContent = CSS; document.head.appendChild(st); }
    section('Up', 'upFolderHost'); section('Ed', 'edFolderHost');
    if (!$('covUp') || !window.openUploadModal || !window.openUploadModal.__nbu || !window.openEditItem) return false;
    var oU = window.openUploadModal; window.openUploadModal = function () { var r = oU.apply(this, arguments); C.up = null; paint('Up', ''); return r; }; window.openUploadModal.__nbu = true;
    var oE = window.openEditItem; window.openEditItem = function (id) {
      var r = oE.apply(this, arguments); C.ed = undefined;
      try { var it = (window.NBA.ctx().items || []).filter(function (x) { return x.id === id; })[0] || {}; paint('Ed', it.cover || ''); } catch (e) { paint('Ed', ''); }
      return r;
    };
    return true;
  }
  /* tap a cover on a student card -> big zoomable view */
  function lightbox(src) {
    var old = $('nbCovLb'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'nbCovLb';
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:rgba(2,6,23,.92);display:flex;align-items:center;justify-content:center;overflow:auto;-webkit-overflow-scrolling:touch;cursor:zoom-in;animation:nbcf .18s ease';
    var im = document.createElement('img'); im.src = src; im.alt = 'Cover'; im.draggable = false;
    var z = false; function fit() { im.style.cssText = 'max-width:94vw;max-height:88vh;width:auto;height:auto;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.6);transition:transform .2s;margin:auto'; im.style.transform = ''; d.style.cursor = 'zoom-in'; d.style.alignItems = 'center'; }
    fit();
    im.onclick = function (e) { e.stopPropagation(); z = !z; if (z) { im.style.maxWidth = 'none'; im.style.maxHeight = 'none'; im.style.width = Math.min(window.innerWidth * 2.4, 1400) + 'px'; d.style.cursor = 'zoom-out'; d.style.alignItems = 'flex-start'; } else { z = false; fit(); } };
    var x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.textContent = '\u2715';
    x.style.cssText = 'position:fixed;top:14px;right:14px;width:42px;height:42px;border-radius:50%;border:0;background:#fff;color:#0f172a;font-size:18px;font-weight:800;cursor:pointer;z-index:2';
    function close() { d.remove(); document.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape') close(); }
    x.onclick = close; d.onclick = function () { if (z) { z = false; fit(); } else close(); };
    document.addEventListener('keydown', key);
    var hint = document.createElement('div'); hint.textContent = 'Tap the picture to zoom \u00b7 tap outside to close';
    hint.style.cssText = 'position:fixed;left:0;right:0;bottom:14px;text-align:center;color:#cbd5e1;font-size:12px;pointer-events:none';
    d.appendChild(im); d.appendChild(x); d.appendChild(hint); document.body.appendChild(d);
  }
  document.addEventListener('click', function (e) { var w = e.target.closest && e.target.closest('.nb-cover'); if (!w) return; var im = w.querySelector('img'); if (im && im.src) { e.preventDefault(); e.stopPropagation(); lightbox(im.src); } }, true);
  var ks = document.createElement('style'); ks.textContent = '@keyframes nbcf{from{opacity:0}to{opacity:1}}.nb-cover{cursor:zoom-in}'; document.head.appendChild(ks);

  var n = 0, t = setInterval(function () { n++; var ok = false; try { ok = init(); } catch (e) {} if (ok || n > 80) clearInterval(t); }, 250);
})();
