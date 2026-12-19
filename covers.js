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
    sec.innerHTML = '<div class="nbcov"><div class="pv" id="cov' + k + 'Pv">No cover</div><div class="bt"><b>Cover image <span style="font-weight:500;color:#64748b">(optional)</span></b><span class="h">Shows a book cover on the card. Skip it and the card looks like before.</span><div class="r"><label class="p" for="cov' + k + 'In">Choose image</label><input id="cov' + k + 'In" type="file" accept="image/*" style="display:none"><button type="button" id="cov' + k + 'Rm" style="display:none">Remove</button></div><span class="h" id="cov' + k + 'Er" style="color:#dc2626"></span></div></div>';
    var parent = host.closest('section') || host; parent.parentNode.insertBefore(sec, parent.nextSibling);
    $('cov' + k + 'In').onchange = function (e) {
      var f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; $('cov' + k + 'Er').textContent = '';
      compress(f).then(function (u) { if (k === 'Up') C.up = u; else C.ed = u; paint(k, u); }, function (er) { $('cov' + k + 'Er').textContent = er.message; });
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
  var n = 0, t = setInterval(function () { n++; var ok = false; try { ok = init(); } catch (e) {} if (ok || n > 80) clearInterval(t); }, 250);
})();
