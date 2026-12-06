/* Concept Visuals: topic -> short animated 2D/3D explainer with a friendly voice.
 * The AI only returns plain JSON data; every picture is drawn by THIS file from a fixed set of safe templates
 * (nothing the AI writes is ever run as HTML or script). Voice = the phone's own speech engine (no key, no cost). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var S = { scenes: [], i: 0, playing: false, mute: false, timer: 0, title: '', rate: 1 };
  var PAL = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#a855f7'];

  var css = document.createElement('style');
  css.textContent = '#nbCx{position:fixed;inset:0;z-index:99980;background:#0b1020;color:#e5e7eb;display:flex;flex-direction:column}#nbCx .cx-top{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #1e293b}#nbCx .cx-top b{flex:1;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#nbCx button{border:1px solid #334155;background:#111a31;color:#e5e7eb;border-radius:12px;padding:9px 13px;font-weight:700;font-size:13px}#nbCx button.p{background:#6366f1;border-color:#6366f1}#nbCx .cx-in{padding:16px;max-width:560px;margin:auto;width:100%}#nbCx input,#nbCx select{width:100%;padding:12px;border-radius:12px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:15px;margin-top:8px}#nbCx .cx-stage{flex:1;display:grid;place-items:center;overflow:hidden;padding:10px;perspective:900px}#nbCx .cx-cap{padding:12px 16px;text-align:center;font-size:16px;font-weight:700;min-height:64px}#nbCx .cx-bar{display:flex;gap:8px;justify-content:center;padding:10px 12px 16px;flex-wrap:wrap}#nbCx svg{max-width:min(100%,640px);max-height:100%}@keyframes cxPop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}@keyframes cxSpin{to{transform:rotate(360deg)}}@keyframes cxCube{from{transform:rotateX(-20deg) rotateY(0)}to{transform:rotateX(-20deg) rotateY(360deg)}}@keyframes cxGrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}.cx-pop{animation:cxPop .5s both}.cx-cube{width:150px;height:150px;position:relative;transform-style:preserve-3d;animation:cxCube 9s linear infinite}.cx-cube div{position:absolute;inset:0;display:grid;place-items:center;text-align:center;font-weight:800;font-size:13px;padding:8px;border:2px solid #fff3;color:#fff;backface-visibility:visible}';
  document.head.appendChild(css);

  function sys(topic, cls) {
    return 'You are Bazar AI, a warm, funny elder-brother style teacher for Indian school students' + (cls ? ' (' + cls + ')' : '') + '. Explain the topic "' + topic + '" as a short animated video script. Be scientifically/NCERT accurate. Reply with ONLY valid JSON (no markdown, no backticks) of this shape: ' +
      '{"title":"..","scenes":[{"say":"narration in friendly Hinglish, max 38 words, light humour, one relatable Indian example, kind and encouraging","caption":"max 10 words","visual":{...}}]}. Use 5 to 7 scenes: hook, idea, how it works, example, exam memory trick, cheerful goodbye. TONE: like a funny best friend - put a clean, school-friendly joke or witty one-liner (desi humour, cricket/chai/exam-stress/mobile-recharge style) in at least 3 scenes, make the first scene a playful hook, and end with a warm, emotional, confidence-boosting line ("tu kar lega" energy). Humour must never replace the correct science. ' +
      'The visual must be one of: {"kind":"flow","items":["A","B","C"]} (2-5 short steps shown with arrows); {"kind":"cycle","items":["A","B","C","D"]} (3-6 stages in a loop); {"kind":"orbit","center":"Sun","items":["Earth","Mars"]} (1-5 things moving around a centre, e.g. atom or solar system); {"kind":"compare","left":{"title":"..","points":["..",".."]},"right":{"title":"..","points":["..",".."]}}; {"kind":"bars","items":[{"label":"..","value":number}]} (2-6 bars); {"kind":"cube","faces":["..","..","..","..","..",".."]} (a rotating 3D block, 3-6 labels for parts/facts); {"kind":"formula","text":"short formula or key line"}. All text short. Use different visuals across scenes.';
  }
  function parse(raw) {
    var t = String(raw || '').replace(/```json|```/g, '').trim(), a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('bad');
    var j = JSON.parse(t.slice(a, b + 1)); if (!j || !Array.isArray(j.scenes) || !j.scenes.length) throw new Error('bad');
    var cl = function (s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').slice(0, n); };
    var list = function (x, n, m) { return (Array.isArray(x) ? x : []).slice(0, m || 6).map(function (v) { return cl(v, n); }).filter(Boolean); };
    return { title: cl(j.title, 80) || 'Concept', scenes: j.scenes.slice(0, 8).map(function (s) {
      var v = s && s.visual || {}, k = v.kind, o = { kind: 'formula', text: cl(s && s.caption, 80) };
      if (k === 'flow' || k === 'cycle') { var it = list(v.items, 22); if (it.length >= 2) o = { kind: k, items: it }; }
      else if (k === 'orbit') { var it2 = list(v.items, 18, 5); if (it2.length) o = { kind: 'orbit', center: cl(v.center, 18) || 'Core', items: it2 }; }
      else if (k === 'compare' && v.left && v.right) o = { kind: 'compare', left: { title: cl(v.left.title, 24), points: list(v.left.points, 40, 4) }, right: { title: cl(v.right.title, 24), points: list(v.right.points, 40, 4) } };
      else if (k === 'bars') { var bb = (Array.isArray(v.items) ? v.items : []).slice(0, 6).map(function (x) { return { label: cl(x && x.label, 16), value: Math.max(0, Math.min(1e6, Number(x && x.value) || 0)) }; }).filter(function (x) { return x.label; }); if (bb.length >= 2) o = { kind: 'bars', items: bb }; }
      else if (k === 'cube') { var f = list(v.faces, 24, 6); if (f.length >= 3) o = { kind: 'cube', faces: f }; }
      else if (k === 'formula') o = { kind: 'formula', text: cl(v.text, 90) || cl(s && s.caption, 80) };
      return { say: cl(s && s.say, 320), caption: cl(s && s.caption, 90), v: o };
    }) };
  }

  function draw(v) {
    var W = 600, H = 340, i, n, out = '';
    if (v.kind === 'flow') {
      n = v.items.length; var w = Math.min(150, (W - 40) / n - 24);
      out = v.items.map(function (t, k) { var x = 20 + k * (w + 44);
        return '<g class="cx-pop" style="animation-delay:' + k * 0.35 + 's"><rect x="' + x + '" y="130" rx="16" width="' + w + '" height="80" fill="' + PAL[k % 6] + '"/><text x="' + (x + w / 2) + '" y="176" text-anchor="middle" fill="#fff" font-size="15" font-weight="800">' + esc(t) + '</text></g>' + (k < n - 1 ? '<path class="cx-pop" style="animation-delay:' + (k * 0.35 + 0.2) + 's" d="M' + (x + w + 6) + ' 170 h26 m-8 -8 l8 8 l-8 8" stroke="#94a3b8" stroke-width="3" fill="none"/>' : ''); }).join('');
    } else if (v.kind === 'cycle') {
      n = v.items.length; out = '<circle cx="300" cy="170" r="105" fill="none" stroke="#334155" stroke-width="3" stroke-dasharray="6 8"/>';
      out += v.items.map(function (t, k) { var a = -Math.PI / 2 + k * 2 * Math.PI / n, x = 300 + 105 * Math.cos(a), y = 170 + 105 * Math.sin(a);
        return '<g class="cx-pop" style="animation-delay:' + k * 0.3 + 's"><circle cx="' + x + '" cy="' + y + '" r="34" fill="' + PAL[k % 6] + '"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">' + esc(t.slice(0, 12)) + '</text></g>'; }).join('');
      out += '<g style="transform-origin:300px 170px;animation:cxSpin 6s linear infinite"><circle cx="300" cy="65" r="7" fill="#fbbf24"/></g>';
    } else if (v.kind === 'orbit') {
      out = '<circle cx="300" cy="170" r="34" fill="#f59e0b"/><text x="300" y="175" text-anchor="middle" fill="#111" font-size="12" font-weight="800">' + esc(v.center) + '</text>';
      v.items.forEach(function (t, k) { var r = 70 + k * 30; out += '<circle cx="300" cy="170" r="' + r + '" fill="none" stroke="#334155" stroke-dasharray="4 6"/><g style="transform-origin:300px 170px;animation:cxSpin ' + (4 + k * 2.5) + 's linear infinite"><circle cx="' + (300 + r) + '" cy="170" r="12" fill="' + PAL[(k + 1) % 6] + '"/></g><text x="' + (300 + r + 16) + '" y="' + (174 - k * 0) + '" fill="#cbd5e1" font-size="11">' + esc(t) + '</text>'; });
    } else if (v.kind === 'compare') {
      [v.left, v.right].forEach(function (c, k) { var x = 20 + k * 290; out += '<g class="cx-pop" style="animation-delay:' + k * 0.4 + 's"><rect x="' + x + '" y="30" width="270" height="280" rx="18" fill="' + (k ? '#0e7490' : '#4338ca') + '"/><text x="' + (x + 135) + '" y="65" text-anchor="middle" fill="#fff" font-size="17" font-weight="800">' + esc(c.title) + '</text>' + c.points.map(function (p, j) { return '<text x="' + (x + 16) + '" y="' + (105 + j * 50) + '" fill="#e2e8f0" font-size="13">• ' + esc(p) + '</text>'; }).join('') + '</g>'; });
    } else if (v.kind === 'bars') {
      var mx = Math.max.apply(null, v.items.map(function (x) { return x.value; })) || 1; n = v.items.length; var bw = Math.min(70, (W - 60) / n - 14);
      out = v.items.map(function (b, k) { var h = Math.max(6, 230 * b.value / mx), x = 40 + k * (bw + 14);
        return '<g><rect x="' + x + '" y="' + (270 - h) + '" width="' + bw + '" height="' + h + '" rx="8" fill="' + PAL[k % 6] + '" style="transform-origin:' + (x + bw / 2) + 'px 270px;animation:cxGrow .8s ' + k * 0.15 + 's both"/><text x="' + (x + bw / 2) + '" y="292" text-anchor="middle" fill="#cbd5e1" font-size="11">' + esc(b.label) + '</text><text x="' + (x + bw / 2) + '" y="' + (262 - h) + '" text-anchor="middle" fill="#fff" font-size="12" font-weight="800">' + esc(b.value) + '</text></g>'; }).join('');
    } else if (v.kind === 'formula') {
      out = '<g class="cx-pop"><rect x="30" y="110" rx="22" width="540" height="120" fill="#1e1b4b" stroke="#6366f1" stroke-width="3"/><text x="300" y="180" text-anchor="middle" fill="#fff" font-size="' + (v.text.length > 40 ? 18 : 26) + '" font-weight="800">' + esc(v.text) + '</text></g>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Animated diagram">' + out + '</svg>';
  }
  function cube(v) {
    var d = 75, rot = ['rotateY(0deg)', 'rotateY(90deg)', 'rotateY(180deg)', 'rotateY(-90deg)', 'rotateX(90deg)', 'rotateX(-90deg)'];
    return '<div class="cx-cube">' + [0, 1, 2, 3, 4, 5].map(function (k) { return '<div style="background:' + PAL[k % 6] + 'cc;transform:' + rot[k] + ' translateZ(' + d + 'px)">' + esc(v.faces[k % v.faces.length]) + '</div>'; }).join('') + '</div>';
  }

  function voice() {
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    return vs.filter(function (x) { return /^hi/i.test(x.lang); })[0] || vs.filter(function (x) { return /en-IN/i.test(x.lang); })[0] || vs[0] || null;
  }
  function say(text, done) {
    if (S.mute || !window.speechSynthesis) { S.timer = setTimeout(done, Math.max(3200, text.length * 55) / S.rate); return; }
    try {
      speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text), v = voice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'hi-IN';
      u.rate = 0.95 * S.rate; u.pitch = 1.08; u.onend = function () { S.timer = setTimeout(done, 600); }; u.onerror = function () { S.timer = setTimeout(done, 1500); };
      speechSynthesis.speak(u);
    } catch (e) { S.timer = setTimeout(done, 3500); }
  }
  function stopAll() { clearTimeout(S.timer); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }

  function scene() {
    var s = S.scenes[S.i]; if (!s || !$('cxStage')) return;
    $('cxStage').innerHTML = s.v.kind === 'cube' ? cube(s.v) : draw(s.v);
    $('cxCap').textContent = s.caption || s.say.slice(0, 60);
    $('cxNo').textContent = (S.i + 1) + ' / ' + S.scenes.length;
    $('cxPlay').textContent = S.playing ? '❚❚ Pause' : '▶ Play';
    clearTimeout(S.timer);
    if (S.playing) say(s.say, function () { if (!S.playing) return; if (S.i < S.scenes.length - 1) { S.i++; scene(); } else { S.playing = false; scene(); } });
  }
  function player() {
    var m = $('nbCx'); m.innerHTML = '<div class="cx-top"><button id="cxClose" aria-label="Close">✕</button><b>' + esc(S.title) + '</b><span id="cxNo" style="font-size:12px;opacity:.7"></span></div><div class="cx-stage" id="cxStage"></div><div class="cx-cap" id="cxCap"></div><div class="cx-bar"><button id="cxPrev">⏮</button><button class="p" id="cxPlay"></button><button id="cxNext">⏭</button><button id="cxMute">' + (S.mute ? '🔇 Voice off' : '🔊 Voice on') + '</button><button id="cxSpd">' + S.rate + 'x</button></div>';
    $('cxClose').onclick = close;
    $('cxPrev').onclick = function () { S.i = Math.max(0, S.i - 1); scene(); };
    $('cxNext').onclick = function () { S.i = Math.min(S.scenes.length - 1, S.i + 1); scene(); };
    $('cxPlay').onclick = function () { S.playing = !S.playing; if (!S.playing) stopAll(); scene(); };
    $('cxMute').onclick = function () { S.mute = !S.mute; this.textContent = S.mute ? '🔇 Voice off' : '🔊 Voice on'; if (S.mute) stopAll(); if (S.playing) scene(); };
    $('cxSpd').onclick = function () { S.rate = S.rate === 1 ? 1.25 : S.rate === 1.25 ? 0.8 : 1; this.textContent = S.rate + 'x'; };
    S.i = 0; S.playing = true; scene();
  }
  function close() { stopAll(); S.playing = false; var m = $('nbCx'); if (m) m.remove(); }
  function ask() {
    var m = $('nbCx'); if (!m) { m = document.createElement('div'); m.id = 'nbCx'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); }
    var acc = window.NB && NB.profile && NB.profile(); var cls = acc && acc.cls || '';
    m.innerHTML = '<div class="cx-top"><button id="cxClose" aria-label="Close">✕</button><b>Concept Visuals</b></div><div class="cx-in"><h2 style="font-size:20px;font-weight:800;margin:6px 0">Kisi bhi topic ko dekh kar samjho 🎬</h2><p style="opacity:.75;font-size:13px;margin:0">Topic likho — Bazar AI chhoti si animation + awaaz me samjha dega (2D aur 3D).</p><input id="cxTopic" maxlength="80" placeholder="e.g. Photosynthesis, Ohm\'s law, Atom" autocomplete="off"><input id="cxCls" maxlength="30" placeholder="Class (optional)" value="' + esc(cls) + '"><div id="cxErr" style="color:#fca5a5;font-size:12px;min-height:18px;margin-top:8px"></div><button class="p" id="cxGo" style="width:100%;margin-top:8px">Banao ✨</button></div>';
    $('cxClose').onclick = close;
    $('cxGo').onclick = function () {
      var topic = $('cxTopic').value.trim(); if (topic.length < 2) { $('cxErr').textContent = 'Topic likho.'; return; }
      if (typeof window.nbCallAi !== 'function') { $('cxErr').textContent = 'AI abhi load ho raha hai, thodi der baad try karo.'; return; }
      $('cxGo').disabled = true; $('cxGo').textContent = 'Script ban rahi hai…'; $('cxErr').textContent = '';
      window.nbCallAi([{ role: 'system', content: sys(topic, $('cxCls').value.trim()) }, { role: 'user', content: 'Make the animated explainer for: ' + topic }], { timeout: 60000 }).then(function (r) {
        var p = parse(r); S.scenes = p.scenes; S.title = p.title; player();
      }).catch(function () { $('cxGo').disabled = false; $('cxGo').textContent = 'Banao ✨'; $('cxErr').textContent = 'AI abhi busy hai ya jawab sahi format me nahi aaya. Ek baar aur try karo.'; });
    };
    setTimeout(function () { var t = $('cxTopic'); t && t.focus(); }, 50);
  }
  window.nbConcept = { open: ask };

  function addCard() {
    var grid = document.querySelector('.qo-grid'); if (!grid || $('nbCxq')) return;
    var tpl = grid.querySelector('.qo-card'); if (!tpl) return;
    var c = document.createElement('div'); c.className = tpl.className; c.id = 'nbCxq'; c.innerHTML = tpl.innerHTML;
    var ic = c.querySelector('i'); if (ic) ic.className = 'fa-solid fa-clapperboard';
    var hs = c.querySelectorAll('h3,h4,p,span'); if (hs[0]) hs[0].textContent = 'Concept Visuals'; if (hs[1]) hs[1].textContent = '2D/3D animation + awaaz me samjho';
    c.onclick = ask; grid.appendChild(c);
  }
  addCard(); setInterval(addCard, 2500);
})();
