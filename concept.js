/* Concept Visuals: topic -> short animated 2D/3D explainer with a friendly voice.
 * The AI only returns plain JSON data; every picture is drawn by THIS file from a fixed set of safe templates
 * (nothing the AI writes is ever run as HTML or script). Voice = the phone's own speech engine (no key, no cost). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var S = { scenes: [], i: 0, playing: false, mute: false, timer: 0, title: '', rate: 1, tok: 0 };
  var PAL = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#a855f7'];

  var css = document.createElement('style');
  css.textContent = '#nbCx{position:fixed;inset:0;z-index:99980;background:#0b1020;color:#e5e7eb;display:flex;flex-direction:column}#nbCx .cx-top{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #1e293b}#nbCx .cx-top b{flex:1;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#nbCx button{border:1px solid #334155;background:#111a31;color:#e5e7eb;border-radius:12px;padding:9px 13px;font-weight:700;font-size:13px}#nbCx button.p{background:#6366f1;border-color:#6366f1}#nbCx .cx-in{padding:16px;max-width:560px;margin:auto;width:100%}#nbCx input,#nbCx select{width:100%;padding:12px;border-radius:12px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:15px;margin-top:8px}#nbCx .cx-stage{flex:1;display:grid;place-items:center;overflow:hidden;padding:10px;perspective:900px}#nbCx .cx-cap{padding:12px 16px;text-align:center;font-size:16px;font-weight:700;min-height:64px}#nbCx .cx-bar{display:flex;gap:8px;justify-content:center;padding:10px 12px 16px;flex-wrap:wrap}#nbCx svg{max-width:min(100%,640px);max-height:100%}#nbCx .cx-prog{height:4px;background:#1e293b}#nbCx .cx-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#6366f1,#ec4899);transition:width .4s}#nbCx .cx-em{position:absolute;top:8px;right:14px;font-size:40px;animation:cxBob 2.2s ease-in-out infinite}#nbCx .cx-stage{position:relative}#nbCx .cx-joke{margin:0 16px 4px;padding:10px 14px;border-radius:16px;background:#1e1b4b;border:1px solid #4338ca;font-size:14px;font-weight:700;text-align:center;color:#fde68a}@keyframes cxBob{50%{transform:translateY(-8px) rotate(6deg)}}@keyframes cxPop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}@keyframes cxSpin{to{transform:rotate(360deg)}}@keyframes cxCube{from{transform:rotateX(-20deg) rotateY(0)}to{transform:rotateX(-20deg) rotateY(360deg)}}@keyframes cxGrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}.cx-pop{animation:cxPop .5s both}.cx-cube{width:150px;height:150px;position:relative;transform-style:preserve-3d;animation:cxCube 9s linear infinite}.cx-cube div{position:absolute;inset:0;display:grid;place-items:center;text-align:center;font-weight:800;font-size:13px;padding:8px;border:2px solid #fff3;color:#fff;backface-visibility:hidden}';
  document.head.appendChild(css);

  function sys(topic, cls, short) {
    return 'You are Bazar AI, a warm, funny big-brother style teacher for Indian school students' + (cls ? ' (' + cls + ')' : '') + '. Explain "' + topic + '" as a short animated video script in friendly HINGLISH, the way Indian students talk: Hindi sentences with common English science words kept in English. Write "say" and "joke" in Devanagari script for Hindi words but keep technical words in English letters (example: "चलो आज photosynthesis समझते हैं, plants का खाना बनाने का तरीका!"). Also give "sayr" and "jr" which are the same narration and joke written fully in Roman letters (Hinglish, example: "Chalo aaj photosynthesis samajhte hain"). Keep caption and all visual text in simple Roman letters (English or Hinglish). Be scientifically accurate and NCERT-correct. Reply with ONLY compact valid JSON, no markdown, no backticks, no comments: ' +
      '{"title":"..","scenes":[{"say":"narration, ' + (short ? 'max 26' : 'max 34') + ' words, simple words","sayr":"same in Roman letters","joke":"one clean school-friendly joke or witty line, max 16 words (or empty)","jr":"same joke in Roman letters","caption":"max 8 words","emoji":"one emoji","visual":{...}}]}. Use ' + (short ? '4 to 5' : '5 to 6') + ' scenes in this order: playful hook, the core idea, how it works, a real-life example, a memory trick for exams, a warm encouraging goodbye. ' +
      'TONE: a funny best friend. Put a joke in at least 3 scenes (cricket, chai, exam stress, mobile recharge, canteen style). The final scene must be emotional and confidence-boosting ("you have got this"). Humour never replaces correct science. ' +
      'Visual must be one of: {"kind":"flow","items":["A","B","C"]} (2-5 short steps); {"kind":"cycle","items":["A","B","C","D"]} (3-6 stages in a loop); {"kind":"orbit","center":"Sun","items":["Earth","Mars"]} (1-4 things around a centre); {"kind":"compare","left":{"title":"..","points":["..",".."]},"right":{"title":"..","points":["..",".."]}}; {"kind":"bars","items":[{"label":"..","value":1}]} (2-6 bars); {"kind":"cube","faces":["..","..","..","..","..",".."]} (rotating 3D block with 3-6 short labels); {"kind":"formula","text":"short formula or key line"}. All visual text must be very short. Use different visuals in different scenes.';
  }
  /* pull every complete {...} scene out of a possibly truncated reply */
  function salvage(t) {
    var i = t.indexOf('"scenes"'); if (i < 0) return null; i = t.indexOf('[', i); if (i < 0) return null;
    var out = [], depth = 0, str = false, esc2 = false, start = -1, c;
    for (var k = i + 1; k < t.length; k++) {
      c = t[k];
      if (str) { if (esc2) esc2 = false; else if (c === '\\') esc2 = true; else if (c === '"') str = false; continue; }
      if (c === '"') { str = true; continue; }
      if (c === '{') { if (depth === 0) start = k; depth++; }
      else if (c === '}') { depth--; if (depth === 0 && start >= 0) { try { out.push(JSON.parse(t.slice(start, k + 1))); } catch (e) {} start = -1; } }
      else if (c === ']' && depth === 0) break;
    }
    var tm = /"title"\s*:\s*"([^"]{1,80})"/.exec(t);
    return out.length ? { title: tm ? tm[1] : '', scenes: out } : null;
  }
  function parse(raw) {
    var t = String(raw || '').replace(/```json|```/gi, '').replace(/[“”]/g, '"').trim(), a = t.indexOf('{'), b = t.lastIndexOf('}'), j = null;
    if (a < 0) throw new Error('bad');
    try { j = JSON.parse(t.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1')); } catch (e) { j = null; }
    if (!j || !Array.isArray(j.scenes) || !j.scenes.length) j = salvage(t);
    if (!j || !Array.isArray(j.scenes) || j.scenes.length < 2) throw new Error('bad');
    var cl = function (s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); };
    var list = function (x, n, m) { return (Array.isArray(x) ? x : []).slice(0, m || 6).map(function (v) { return cl(v, n); }).filter(Boolean); };
    var sc = j.scenes.slice(0, 8).map(function (s) {
      var v = s && s.visual || {}, k = v.kind, o = { kind: 'formula', text: cl(s && s.caption, 80) || cl(s && s.say, 70) };
      if (k === 'flow' || k === 'cycle') { var it = list(v.items, 22, k === 'flow' ? 5 : 6); if (it.length >= 2) o = { kind: k, items: it }; }
      else if (k === 'orbit') { var it2 = list(v.items, 18, 4); if (it2.length) o = { kind: 'orbit', center: cl(v.center, 12) || 'Core', items: it2 }; }
      else if (k === 'compare' && v.left && v.right) o = { kind: 'compare', left: { title: cl(v.left.title, 22), points: list(v.left.points, 34, 4) }, right: { title: cl(v.right.title, 22), points: list(v.right.points, 34, 4) } };
      else if (k === 'bars') { var bb = (Array.isArray(v.items) ? v.items : []).slice(0, 6).map(function (x) { return { label: cl(x && x.label, 14), value: Math.max(0, Math.min(1e6, Number(x && x.value) || 0)) }; }).filter(function (x) { return x.label; }); if (bb.length >= 2) o = { kind: 'bars', items: bb }; }
      else if (k === 'cube') { var f = list(v.faces, 22, 6); if (f.length >= 3) o = { kind: 'cube', faces: f }; }
      else if (k === 'formula') o = { kind: 'formula', text: cl(v.text, 90) || cl(s && s.caption, 80) };
      var em = cl(s && s.emoji, 8); if (!/[^\x00-\x7f]/.test(em)) em = '';
      return { say: cl(s && s.say, 400), sayr: cl(s && s.sayr, 400), joke: cl(s && s.joke, 200), jr: cl(s && s.jr, 200), caption: cl(s && s.caption, 80), emoji: em, v: o };
    }).filter(function (s) { return s.say; });
    if (sc.length < 2) throw new Error('bad');
    return { title: cl(j.title, 70) || 'Concept', scenes: sc };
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
      v.items.forEach(function (t, k) { var r = 70 + k * 30; out += '<circle cx="300" cy="170" r="' + r + '" fill="none" stroke="#334155" stroke-dasharray="4 6"/><g style="transform-origin:300px 170px;animation:cxSpin ' + (4 + k * 2.5) + 's linear infinite"><circle cx="' + (300 + r) + '" cy="170" r="12" fill="' + PAL[(k + 1) % 6] + '"/></g><circle cx="26" cy="' + (30 + k * 24) + '" r="7" fill="' + PAL[(k + 1) % 6] + '"/><text x="40" y="' + (34 + k * 24) + '" fill="#cbd5e1" font-size="13" font-weight="700">' + esc(t) + '</text>'; });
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

  var VOICES = [], VI = 0;
  function loadVoices() {
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    var en = vs.filter(function (x) { return /^en/i.test(x.lang); }), hi = vs.filter(function (x) { return /^hi/i.test(x.lang); });
    var score = function (x) { var n = x.name || '', sc = 0; if (/^hi/i.test(x.lang)) sc += 6; if (/en[-_]IN/i.test(x.lang)) sc += 6; else if (/en[-_]GB/i.test(x.lang)) sc += 3; else if (/en[-_]US/i.test(x.lang)) sc += 2; if (/google|natural|neural|online|premium|enhanced/i.test(n)) sc += 5; if (/female|zira|aria|jenny|heera|neerja|samantha|sonia|libby/i.test(n)) sc += 2; if (x.localService === false) sc += 1; return sc; };
    var byS = function (a, b) { return score(b) - score(a); }; VOICES = hi.sort(byS).slice(0, 4).concat(en.sort(byS).slice(0, 6));
  }
  try { if (window.speechSynthesis) { loadVoices(); speechSynthesis.addEventListener ? speechSynthesis.addEventListener('voiceschanged', loadVoices) : (speechSynthesis.onvoiceschanged = loadVoices); } } catch (e) {}
  function voice() { if (!VOICES.length) loadVoices(); return VOICES[VI % (VOICES.length || 1)] || null; }
  /* split into short chunks: phone speech engines cut off long utterances */
  function chunks(text) { var parts = String(text).match(/[^.!?।]+[.!?।]*/g) || [text], out = [], cur = ''; parts.forEach(function (p) { p = p.trim(); if (!p) return; if ((cur + ' ' + p).length > 110 && cur) { out.push(cur); cur = p; } else cur = (cur ? cur + ' ' : '') + p; }); if (cur) out.push(cur); return out; }
  function speakText(s) { var v = voice(), hi = v && /^hi/i.test(v.lang); return hi ? s.say + (s.joke ? ' ' + s.joke : '') : (s.sayr || s.say) + ((s.jr || s.joke) ? ' ' + (s.jr || s.joke) : ''); }
  function say(text, done) {
    if (S.mute || !window.speechSynthesis) { S.timer = setTimeout(done, Math.max(3500, text.length * 62) / S.rate); return; }
    var list = chunks(text), idx = 0, tok = ++S.tok, finished = false;
    function fin(ms) { if (finished || tok !== S.tok) return; finished = true; S.timer = setTimeout(done, ms); }
    function next() {
      if (tok !== S.tok) return; if (idx >= list.length) return fin(700);
      var u = new SpeechSynthesisUtterance(list[idx++]), v = voice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'hi-IN';
      u.rate = 0.92 * S.rate; u.pitch = 1; u.volume = 1; u.onend = next; u.onerror = function () { if (tok === S.tok) fin(1200); };
      try { speechSynthesis.speak(u); } catch (e) { fin(3000); }
    }
    try { speechSynthesis.cancel(); } catch (e) {}
    setTimeout(next, 80);
    S.timer = setTimeout(function () { fin(0); }, 70000);
  }
  function stopAll() { S.tok++; clearTimeout(S.timer); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }

  function scene() {
    var s = S.scenes[S.i]; if (!s || !$('cxStage')) return;
    $('cxStage').innerHTML = (s.emoji ? '<div class="cx-em" aria-hidden="true">' + esc(s.emoji) + '</div>' : '') + (s.v.kind === 'cube' ? cube(s.v) : draw(s.v));
    $('cxCap').textContent = s.caption || s.say.slice(0, 60);
    $('cxJoke').textContent = s.joke ? '😄 ' + s.joke : ''; $('cxJoke').style.display = s.joke ? '' : 'none';
    $('cxNo').textContent = (S.i + 1) + ' / ' + S.scenes.length;
    $('cxFill').style.width = ((S.i + 1) / S.scenes.length * 100) + '%';
    $('cxPlay').textContent = S.playing ? '❚❚ Pause' : '▶ Play';
    clearTimeout(S.timer);
    if (S.playing) say(speakText(s), function () { if (!S.playing) return; if (S.i < S.scenes.length - 1) { S.i++; scene(); } else { S.playing = false; scene(); } });
  }
  function player() {
    var m = $('nbCx'); m.innerHTML = '<div class="cx-top"><button id="cxClose" aria-label="Close">✕</button><b>' + esc(S.title) + '</b><span id="cxNo" style="font-size:12px;opacity:.7"></span></div><div class="cx-prog"><i id="cxFill"></i></div><div class="cx-stage" id="cxStage"></div><div class="cx-cap" id="cxCap"></div><div class="cx-joke" id="cxJoke"></div><div class="cx-bar"><button id="cxPrev" aria-label="Previous">⏮</button><button class="p" id="cxPlay"></button><button id="cxNext" aria-label="Next">⏭</button><button id="cxMute">' + (S.mute ? '🔇 Voice off' : '🔊 Voice on') + '</button><button id="cxVoice">🎙 Voice</button><button id="cxSpd">' + S.rate + 'x</button></div>';
    $('cxClose').onclick = close;
    $('cxPrev').onclick = function () { S.i = Math.max(0, S.i - 1); scene(); };
    $('cxNext').onclick = function () { S.i = Math.min(S.scenes.length - 1, S.i + 1); scene(); };
    $('cxPlay').onclick = function () { S.playing = !S.playing; if (!S.playing) stopAll(); scene(); };
    $('cxMute').onclick = function () { S.mute = !S.mute; this.textContent = S.mute ? '🔇 Voice off' : '🔊 Voice on'; if (S.mute) stopAll(); if (S.playing) scene(); };
    $('cxVoice').onclick = function () { if (!VOICES.length) loadVoices(); if (!VOICES.length) { this.textContent = 'No voice'; return; } VI = (VI + 1) % VOICES.length; this.textContent = '🎙 ' + (VOICES[VI].name || 'Voice').replace(/^(Microsoft|Google)\s*/i, '').slice(0, 14); if (S.playing) scene(); };
    $('cxSpd').onclick = function () { S.rate = S.rate === 1 ? 1.25 : S.rate === 1.25 ? 0.8 : 1; this.textContent = S.rate + 'x'; };
    S.i = 0; S.playing = true; scene();
  }
  function close() { stopAll(); S.playing = false; var m = $('nbCx'); if (m) m.remove(); }
  function generate(topic, cls, attempt) {
    return window.nbCallAi([{ role: 'system', content: sys(topic, cls, attempt > 0) }, { role: 'user', content: 'Make the animated explainer for: ' + topic }], { timeout: 45000, temperature: 0.6 }).then(function (r) { return parse(r); }).catch(function (e) { if (attempt < 2) return generate(topic, cls, attempt + 1); throw e; });
  }
  function ask() {
    var m = $('nbCx'); if (!m) { m = document.createElement('div'); m.id = 'nbCx'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); }
    var acc = window.NB && NB.profile && NB.profile(); var cls = acc && acc.cls || '';
    m.innerHTML = '<div class="cx-top"><button id="cxClose" aria-label="Close">✕</button><b>Concept Visuals</b></div><div class="cx-in"><h2 style="font-size:21px;font-weight:800;margin:6px 0">See any topic come alive 🎬</h2><p style="opacity:.75;font-size:13px;margin:0">Type a topic. Bazar AI makes a short animated lesson (2D and 3D) in Hinglish with a friendly voice and a few jokes.</p><input id="cxTopic" maxlength="80" placeholder="e.g. Photosynthesis, Ohm\'s law, Atom" autocomplete="off"><input id="cxCls" maxlength="30" placeholder="Class (optional)" value="' + esc(cls) + '"><div id="cxErr" style="color:#fca5a5;font-size:12px;min-height:18px;margin-top:8px"></div><button class="p" id="cxGo" style="width:100%;margin-top:8px">Create ✨</button></div>';
    $('cxClose').onclick = close;
    $('cxTopic').onkeydown = function (e) { if (e.key === 'Enter') $('cxGo').click(); };
    $('cxGo').onclick = function () {
      var topic = $('cxTopic').value.trim(); if (topic.length < 2) { $('cxErr').textContent = 'Please type a topic.'; return; }
      if (typeof window.nbCallAi !== 'function') { $('cxErr').textContent = 'AI is still loading. Please try again in a moment.'; return; }
      $('cxGo').disabled = true; $('cxGo').textContent = 'Writing the script…'; $('cxErr').textContent = '';
      try { if (window.speechSynthesis) { var w = new SpeechSynthesisUtterance(' '); w.volume = 0; speechSynthesis.speak(w); } } catch (e) {}
      generate(topic, $('cxCls').value.trim(), 0).then(function (p) { S.scenes = p.scenes; S.title = p.title; player(); }).catch(function () { $('cxGo').disabled = false; $('cxGo').textContent = 'Create ✨'; $('cxErr').textContent = 'The AI is busy right now. Please tap Create again in a few seconds.'; });
    };
    setTimeout(function () { var t = $('cxTopic'); t && t.focus(); }, 50);
  }
  window.nbConcept = { open: ask };

  function addCard() {
    if ($('nbCxq')) return;
    var grp = null; [].forEach.call(document.querySelectorAll('#mobileMenuModal .nbm-grp'), function (g) { var sm = g.querySelector('summary'); if (sm && /quick tools/i.test(sm.textContent)) grp = g; });
    var sub = grp && grp.querySelector('.nbm-sub'); if (!sub) return;
    var c = document.createElement('button'); c.type = 'button'; c.id = 'nbCxq'; c.className = 'nbm-i';
    c.innerHTML = '<i class="fa-solid fa-clapperboard"></i><span>Concept Visuals</span>';
    c.onclick = function () { try { closeModal('mobileMenuModal'); } catch (e) {} ask(); };
    sub.insertBefore(c, sub.firstChild);
  }
  addCard(); setInterval(function () { if (!document.hidden) addCard(); }, 4000);
})();
