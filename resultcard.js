/* Test result card: draws a designed 1080x1500 PNG on a canvas (no libraries, no network) and downloads it. */
(function () {
  'use strict';
  var F = 'Inter,"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif';
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fit(c, text, max, size, weight) { var s = size; do { c.font = weight + ' ' + s + 'px ' + F; s -= 2; } while (c.measureText(text).width > max && s > 18); return text; }
  function grade(p) { return p >= 90 ? ['A+', '#10b981', 'Outstanding!'] : p >= 80 ? ['A', '#22c55e', 'Excellent work!'] : p >= 65 ? ['B', '#6366f1', 'Very good!'] : p >= 50 ? ['C', '#f59e0b', 'Good effort. Keep practising!'] : p >= 33 ? ['D', '#f97316', 'You passed. Aim higher next time!'] : ['E', '#ef4444', 'Do not give up. Review and try again!']; }
  function draw(d, logo) {
    var W = 1080, H = 1500, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d'), g;
    g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#eef2ff'); g.addColorStop(1, '#fdf2f8'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(99,102,241,.08)'; for (var i = 0; i < 14; i++) for (var j = 0; j < 20; j++) { c.beginPath(); c.arc(40 + i * 74, 40 + j * 74, 3, 0, 7); c.fill(); }
    /* card */
    c.save(); c.shadowColor = 'rgba(79,70,229,.25)'; c.shadowBlur = 50; c.shadowOffsetY = 20; c.fillStyle = '#fff'; rr(c, 60, 60, W - 120, H - 120, 56); c.fill(); c.restore();
    c.save(); rr(c, 60, 60, W - 120, H - 120, 56); c.clip();
    /* header */
    g = c.createLinearGradient(60, 60, W - 60, 420); g.addColorStop(0, '#4f46e5'); g.addColorStop(.55, '#7c3aed'); g.addColorStop(1, '#db2777'); c.fillStyle = g; c.fillRect(60, 60, W - 120, 360);
    c.fillStyle = 'rgba(255,255,255,.10)'; c.beginPath(); c.arc(W - 120, 90, 190, 0, 7); c.fill(); c.beginPath(); c.arc(150, 400, 120, 0, 7); c.fill();
    if (logo) { c.save(); rr(c, 120, 112, 92, 92, 24); c.clip(); c.drawImage(logo, 120, 112, 92, 92); c.restore(); }
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.font = '800 44px ' + F; c.fillText('Notes Bazar', 232, 150); c.font = '600 26px ' + F; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText('Student Study Hub', 232, 190);
    c.font = '800 66px ' + F; c.fillStyle = '#fff'; c.fillText('Test Result', 120, 300);
    c.font = '600 28px ' + F; c.fillStyle = 'rgba(255,255,255,.88)'; c.fillText(fit(c, d.mode + '  •  Class ' + d.cls + '  •  ' + d.subject, 840, 28, 600), 120, 350);
    /* student */
    c.fillStyle = '#64748b'; c.font = '700 24px ' + F; c.fillText('STUDENT', 120, 500);
    c.fillStyle = '#0f172a'; fit(c, d.name, 840, 54, 800); c.fillText(d.name, 120, 560);
    c.fillStyle = '#64748b'; c.font = '600 26px ' + F; c.fillText(d.date, 120, 604);
    /* ring */
    var cx = 330, cy = 850, R = 175, p = Math.max(0, Math.min(100, d.pct)), gr = grade(p);
    c.lineWidth = 36; c.lineCap = 'round'; c.strokeStyle = '#e2e8f0'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    if (p > 0) { g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R); g.addColorStop(0, '#6366f1'); g.addColorStop(1, '#ec4899'); c.strokeStyle = g; c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p / 100); c.stroke(); }
    c.textAlign = 'center'; c.fillStyle = '#0f172a'; c.font = '800 96px ' + F; c.fillText(p + '%', cx, cy + 20); c.fillStyle = '#64748b'; c.font = '700 26px ' + F; c.fillText('YOUR SCORE', cx, cy + 68);
    /* grade + marks */
    c.fillStyle = gr[1]; rr(c, 620, 700, 300, 150, 32); c.fill(); c.fillStyle = '#fff'; c.font = '800 88px ' + F; c.fillText(gr[0], 770, 800); c.font = '700 24px ' + F; c.fillText('GRADE', 770, 836);
    c.fillStyle = '#f1f5f9'; rr(c, 620, 880, 300, 120, 28); c.fill(); c.fillStyle = '#0f172a'; c.font = '800 54px ' + F; c.fillText(d.score + ' / ' + d.total, 770, 940); c.fillStyle = '#64748b'; c.font = '700 22px ' + F; c.fillText('MARKS OBTAINED', 770, 978);
    c.textAlign = 'left';
    /* stat tiles */
    var tiles = [['Correct', d.score, '#10b981', '#ecfdf5'], ['Wrong', d.wrong, '#ef4444', '#fef2f2'], ['Skipped', d.skipped, '#f59e0b', '#fffbeb'], ['Time', d.time, '#6366f1', '#eef2ff']], tw = 195, gap = 20;
    tiles.forEach(function (t, k) { var x = 120 + k * (tw + gap); c.fillStyle = t[3]; rr(c, x, 1070, tw, 150, 28); c.fill(); c.fillStyle = t[2]; c.textAlign = 'center'; c.font = '800 52px ' + F; c.fillText(String(t[1]), x + tw / 2, 1144); c.fillStyle = '#475569'; c.font = '700 23px ' + F; c.fillText(t[0], x + tw / 2, 1190); });
    c.textAlign = 'left';
    /* split bar */
    var bx = 120, bw = 840, tot = Math.max(1, d.total), parts = [[d.score, '#10b981'], [d.wrong, '#ef4444'], [d.skipped, '#cbd5e1']], x0 = bx; c.fillStyle = '#e2e8f0'; rr(c, bx, 1260, bw, 26, 13); c.fill();
    c.save(); rr(c, bx, 1260, bw, 26, 13); c.clip(); parts.forEach(function (q) { var w = bw * q[0] / tot; c.fillStyle = q[1]; c.fillRect(x0, 1260, w, 26); x0 += w; }); c.restore();
    /* verdict */
    c.fillStyle = d.pass ? '#dcfce7' : '#fee2e2'; rr(c, 120, 1325, 250, 64, 32); c.fill(); c.fillStyle = d.pass ? '#15803d' : '#b91c1c'; c.font = '800 30px ' + F; c.textAlign = 'center'; c.fillText(d.pass ? 'PASSED' : 'KEEP GOING', 245, 1368); c.textAlign = 'left';
    c.fillStyle = '#334155'; c.font = '700 30px ' + F; c.fillText(fit(c, gr[2], 560, 30, 700), 400, 1368);
    /* footer */
    c.fillStyle = '#94a3b8'; c.font = '600 22px ' + F; c.textAlign = 'center'; c.fillText('Generated by Notes Bazar  •  Keep learning, keep growing', W / 2, 1418); c.textAlign = 'left';
    c.restore();
    return cv;
  }
  window.nbResultCard = function (d) {
    var done = function (logo) {
      try {
        var cv = draw(d, logo);
        cv.toBlob(function (b) { if (!b) return; var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'notes-bazar-result.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }, 'image/png');
      } catch (e) { console.warn('result card failed', e); }
    };
    var im = new Image(); im.onload = function () { done(im); }; im.onerror = function () { done(null); }; im.src = 'logo-512.png';
  };
  window.nbResultCardDraw = draw;
})();
