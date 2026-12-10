// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: the generic Sing-Along Stage engine (canvas loop, in-video lyric band, mic + sound effects mix, MediaRecorder, controls) split out of the frog prototype so any song module can plug in. Exposes window.SingAlong.
(function () {
  'use strict';
  const W = 1920, H = 1080, SAFE_H = 850;
  const FONT = "ui-rounded,'SF Pro Rounded','Arial Rounded MT Bold','Nunito',system-ui,sans-serif";
  const END_TEXT = 'The end. *Great singing!*';
  const THEME0 = { band: '#fff8e7', ink: '#2b3a2e', accent: '#2e9e4f' };
  const SFX_NAMES = ['tone', 'splash', 'pop', 'boing', 'twinkle', 'drip', 'ribbit', 'quack', 'moo', 'oink', 'baa', 'neigh', 'cluck', 'woof', 'meow'];
  const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad2 = n => String(n).padStart(2, '0');
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage can be blocked; the page still works */ } }
  };

  const songs = Object.create(null), problems = []; // no prototype, so ?song=constructor finds nothing
  let song = null, theme = THEME0, lines = [];
  let idx = -1;          // -1 = title card, 0..n-1 = lyric lines, n = end card
  let popT = 0, t = 0;   // seconds since the band text changed; seconds since start
  let showLyrics = true, soundsOn = true, musicOn = true, tuneOn = true, autoOn = false;
  let tunes = [], cur = null, nextAt = 0, startAt = 0; // parsed tune per line, the tune now playing, hands-free clock (wall seconds)
  // Hands-free runs on the wall clock, not the frame clock: a slow tablet drops frames, and the frame clock then falls
  // behind the tune (at 10 frames a second it ran a third slow), so the words drifted away from the music.
  const wall = () => performance.now() / 1000;
  const GAP = .45; // breath between lines in hands-free mode
  let cv, g, D, SFX;
  let bgmEl = null, bgmSrc = null, bgmGain = null, bgmReady = false;

  /* ---------------- song registry ---------------- */
  const ID = /^[a-z0-9-]{1,40}$/;
  function check(d) {
    if (!d || typeof d !== 'object') return 'a song must be an object';
    if (typeof d.id !== 'string' || !ID.test(d.id)) return 'a song needs an id with lowercase letters, numbers and dashes only';
    if (d.base === d.id) return 'song "' + d.id + '" cannot be its own base';
    if (typeof d.title !== 'string' || !d.title) return 'song "' + d.id + '" needs a title';
    if (!Array.isArray(d.lines) || !d.lines.length || d.lines.some(l => !l || typeof l.text !== 'string')) return 'song "' + d.id + '" needs a lines list, and every line needs text';
    if (typeof d.draw !== 'function') return 'song "' + d.id + '" needs a draw(ctx, t) function';
    return '';
  }
  // A song can borrow another song's scene with base: 'frogs' and bring its own words and tune. If the base is not
  // here yet, it waits for it, so the order of script tags does not matter.
  const waiting = Object.create(null);
  function register(def) {
    if (def && def.base !== undefined) {
      if (typeof def.base !== 'string' || !ID.test(def.base)) { problems.push('song "' + String(def.id).slice(0, 40) + '" has a bad base'); return; }
      if (!songs[def.base]) { (waiting[def.base] ||= []).push(def); return; }
      def = Object.assign({}, songs[def.base], def);
    }
    const why = check(def);
    if (why) { problems.push(why); console.error('SingAlong.register: ' + why); return; }
    songs[def.id] = def;
    (waiting[def.id] || []).splice(0).forEach(register);
  }

  /* ---------------- messages + error guard ---------------- */
  function say(m, bad) { const e = $('msg'); if (!e) return; e.textContent = m; e.className = bad ? 'bad' : ''; }
  let lastErr = '';
  function sceneError(where, e) {
    console.error(e);
    const m = (e && e.message) || String(e), key = where + m;
    if (key === lastErr) return;
    lastErr = key;
    say('The cartoon had a problem (' + where + ': ' + m + '). Recording still works.', true);
  }
  // Call an optional song method; one bad song must never kill the recorder.
  function call(name, ...args) {
    if (!song || typeof song[name] !== 'function') return undefined;
    try { return song[name](...args); } catch (e) { sceneError(name, e); return undefined; }
  }

  /* ---------------- lyric position ---------------- */
  function go(d) {
    if (!song) return;
    const n = lines.length, to = idx + d;
    if (to < -1 || to > n || to === idx) return;
    const prev = idx, left = prev >= 0 && prev < n ? lines[prev] : null;
    idx = to; popT = 0; startAt = 0; refreshStrip(); playLine();
    if (idx === -1) { stopMusic(true); call('reset'); return; }
    if (prev === -1 && idx >= 0) syncMusic(true);
    if (idx >= n) stopMusic(false);
    const line = idx < n ? lines[idx] : { text: END_TEXT.replace(/\*/g, ''), cue: 'end' };
    call('onLine', idx, line, d, left);
  }
  function restart() { if (!song) return; idx = -1; popT = 0; startAt = 0; playLine(); stopMusic(true); refreshStrip(); call('reset'); }

  /* ---------------- the tune: one melody per line, plus the hands-free clock ---------------- */
  function tuneFor(l) { return l.tune || (song.tunes && l.cue && song.tunes[l.cue]) || ''; }
  function playLine() {
    if (cur) { cur.stop(); cur = null; }
    nextAt = 0;
    if (idx < 0 || idx >= lines.length) return;
    const notes = tunes[idx], useSynth = tuneOn && notes && notes.length && window.Tune && !(bgmReady && musicOn);
    if (useSynth) { wakeAudio(); if (audioCtx) cur = window.Tune.play(audioCtx, [audioCtx.destination, recDest], notes, song.bpm); }
    // Hands-free: the next line comes when this line's tune ends, or after a reading pace when there is no tune.
    const words = lines[idx].text.split(/\s+/).length;
    nextAt = wall() + (cur ? cur.start - audioCtx.currentTime + cur.length : 1 + words * .5) + GAP;
  }
  function setTune(on) {
    tuneOn = !!on; store.set('sas-tune', on ? '1' : '0'); $('tuneChk').checked = tuneOn;
    if (!tuneOn && cur) { cur.stop(); cur = null; }
  }
  function setAuto(on) {
    autoOn = !!on; store.set('sas-auto', on ? '1' : '0'); $('autoChk').checked = autoOn;
    if (autoOn && idx >= 0 && idx < lines.length && !nextAt) playLine();
  }
  function handsFree() {
    if (!autoOn) return;
    const now = wall();
    if (idx === -1 && startAt && now >= startAt) go(1);
    else if (idx >= 0 && idx < lines.length && nextAt && now >= nextAt) go(1);
  }

  /* ---------------- lyrics: DOM strip ---------------- */
  function setRich(el, text) {
    el.textContent = '';
    text.split('*').forEach((p, i) => {
      if (!p) return;
      const s = document.createElement('span'); s.textContent = p;
      if (i % 2) s.className = 'learn';
      el.appendChild(s);
    });
  }
  function refreshStrip() {
    if (!song || !$('cur')) return;
    const n = lines.length;
    let a, b = '', v = '';
    if (idx < 0) { a = song.title; b = 'Tap to start'; }
    else if (idx >= n) a = END_TEXT;
    else { a = lines[idx].text; b = lines[idx + 1] ? lines[idx + 1].text.replace(/\*/g, '') : ''; v = 'Line ' + (idx + 1) + ' of ' + n; }
    setRich($('cur'), a); $('nxt').textContent = b; $('vs').textContent = v;
  }

  /* ---------------- lyrics: band drawn inside the canvas (so it is in the video) ---------------- */
  // Draws text with *learning words* in the accent color, shrunk to fit maxW.
  function rich(c, text, cx, cy, size, maxW, ink, accent, weight) {
    const parts = text.split('*');
    const measure = s => { c.font = weight + ' ' + s + 'px ' + FONT; let w = 0; for (const p of parts) w += c.measureText(p).width; return w; };
    let w = measure(size);
    for (let k = 0; k < 2 && w > maxW; k++) { size = Math.floor(size * maxW / w); w = measure(size); }
    c.font = weight + ' ' + size + 'px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'middle';
    let x = cx - w / 2;
    const x0 = x;
    parts.forEach((p, i) => {
      if (!p) return;
      c.fillStyle = i % 2 ? accent : ink; c.fillText(p, x, cy); x += c.measureText(p).width;
    });
    return { x0, w };
  }
  // The bouncing ball (Fleischer, 1924): it lands on each note of the line as the tune plays.
  function drawBall(c, span, y) {
    if (!cur || !audioCtx || popT < .05) return;
    const n = cur.starts.length, el = audioCtx.currentTime - cur.start;
    if (!n || el < -0.05 || el > cur.length + .6) return;
    let k = 0; while (k < n - 1 && el >= cur.starts[k + 1]) k++;
    const end = k < n - 1 ? cur.starts[k + 1] : cur.length, u = clamp((el - cur.starts[k]) / Math.max(.05, end - cur.starts[k]), 0, 1);
    const xs = j => span.x0 + span.w * (j + .5) / n, last = k === n - 1;
    const x = last ? xs(k) : D.lerp(xs(k), xs(k + 1), u), hop = last ? 0 : Math.sin(Math.PI * u) * 46;
    c.save(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(40,50,40,.18)'; c.beginPath(); c.ellipse(x, y + 18, 16 - hop * .12, 5, 0, 0, D.TAU); c.fill();
    c.fillStyle = theme.accent; c.strokeStyle = '#fff'; c.lineWidth = 5;
    c.beginPath(); c.arc(x, y - hop, 15, 0, D.TAU); c.fill(); c.stroke();
    c.restore();
  }
  function drawBand() {
    if (!showLyrics) return;
    const c = g, bx = 60, by = 860, bw = W - 120, bh = 190, maxW = bw - 100, mid = by + bh / 2;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.lineJoin = 'round';
    c.shadowColor = 'rgba(40,50,40,.28)'; c.shadowBlur = 26; c.shadowOffsetY = 8;
    c.globalAlpha = .94; c.fillStyle = theme.band; c.beginPath(); D.roundRect(c, bx, by, bw, bh, 48); c.fill();
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.globalAlpha = .4; c.lineWidth = 6; c.strokeStyle = theme.accent; c.stroke();
    // gentle pop-in whenever the text changes
    const al = clamp(popT / .2, 0, 1), sc = .88 + .12 * D.easeOutBack(clamp(popT / .4, 0, 1));
    c.translate(W / 2, mid); c.scale(sc, sc); c.translate(-W / 2, -mid);
    const n = lines.length;
    c.globalAlpha = al;
    if (idx < 0) {
      rich(c, song.title, W / 2, by + 68, 76, maxW, theme.ink, theme.accent, 800);
      c.globalAlpha = al * (.65 + .35 * Math.sin(t * 3));
      rich(c, 'Tap to start', W / 2, by + 146, 40, maxW, theme.accent, theme.accent, 800);
    } else if (idx >= n) {
      rich(c, END_TEXT, W / 2, mid, 82, maxW, theme.ink, theme.accent, 800);
    } else {
      const span = rich(c, lines[idx].text, W / 2, by + 78, 76, maxW, theme.ink, theme.accent, 800);
      drawBall(c, span, by + 12);
      if (lines[idx + 1]) {
        c.globalAlpha = al * .42;
        rich(c, lines[idx + 1].text.replace(/\*/g, ''), W / 2, by + 150, 36, maxW, theme.ink, theme.ink, 700);
      }
    }
    c.restore();
  }
  function setLyrics(on) {
    showLyrics = !!on; store.set('sas-lyrics', on ? '1' : '0');
    $('lyricsChk').checked = showLyrics; $('prompter').hidden = showLyrics; fit();
  }
  function setSounds(on) {
    soundsOn = !!on; store.set('sas-sounds', on ? '1' : '0');
    $('soundsChk').checked = soundsOn; SFX.setEnabled(soundsOn);
  }
  function setMusic(on) {
    musicOn = !!on; store.set('sas-music', on ? '1' : '0');
    const el = $('musicChk'); if (el) el.checked = musicOn;
    if (!musicOn) stopMusic(false);
    else if (idx >= 0 && idx < lines.length) syncMusic(false);
  }
  function wireBgmNode() {
    if (!audioCtx || !bgmEl || bgmSrc) return;
    bgmSrc = audioCtx.createMediaElementSource(bgmEl);
    bgmGain = audioCtx.createGain();
    bgmGain.gain.value = 0.34;
    bgmSrc.connect(bgmGain);
    bgmGain.connect(audioCtx.destination);
    bgmGain.connect(recDest);
  }
  function syncMusic(fromStart) {
    if (!bgmReady || !bgmEl || !musicOn) return;
    wakeAudio();
    wireBgmNode();
    if (fromStart) { try { bgmEl.currentTime = 0; } catch (e) { /* ignore seek before metadata */ } }
    if (bgmGain && audioCtx) {
      bgmGain.gain.cancelScheduledValues(audioCtx.currentTime);
      bgmGain.gain.setValueAtTime(0.34, audioCtx.currentTime);
    }
    bgmEl.play().catch(() => { /* autoplay guard; next tap retries */ });
  }
  function stopMusic(rewind) {
    if (!bgmEl) return;
    bgmEl.pause();
    if (rewind) { try { bgmEl.currentTime = 0; } catch (e) { /* ignore */ } }
  }
  function probeBackingTrack(id) {
    const src = 'audio/' + id + '.mp3';
    if (typeof fetch !== 'function') return;
    fetch(src, { method: 'HEAD' }).then(res => {
      if (!res.ok) return;
      bgmEl = new Audio(src);
      bgmEl.loop = true;
      bgmEl.preload = 'auto';
      bgmEl.crossOrigin = 'anonymous';
      bgmReady = true;
      const wrap = $('musicWrap'); if (wrap) wrap.hidden = false;
      const chk = $('musicChk'); if (chk) chk.checked = musicOn;
    }).catch(() => { /* optional backing track absent; SFX-only mode stays active */ });
  }

  /* ---------------- audio: one context, mic meter + effects + recording mix ---------------- */
  // Routing: effects -> speakers AND recDest. Mic -> analyser AND recDest. Mic never reaches the speakers.
  let audioCtx = null, recDest = null, micSrc = null, mic = null, analyser = null, tbuf = null, disp = 0, hot = 0, rec = null;
  function ensureAudio() {
    if (audioCtx) return audioCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
    recDest = audioCtx.createMediaStreamDestination();
    if (typeof SFX.init === 'function') SFX.init(audioCtx, [audioCtx.destination, recDest]);
    SFX.setEnabled(soundsOn);
    wireBgmNode();
    return audioCtx;
  }
  function wakeAudio() { const c = ensureAudio(); if (c && c.state === 'suspended') c.resume(); }

  function micError(e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'The microphone is blocked. Click the lock icon in the address bar, allow the microphone, then press the button again.';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No microphone found. Plug one in and try again.';
    if (n === 'NotReadableError') return 'Another app is using the microphone. Close it and try again.';
    return 'Microphone problem: ' + ((e && e.message) || n || 'unknown error');
  }
  function stopMic() {
    if (micSrc) { try { micSrc.disconnect(); } catch (e) { /* already disconnected */ } micSrc = null; }
    if (mic) mic.getTracks().forEach(tr => tr.stop());
    mic = null; analyser = null;
  }
  async function openMic(id) {
    stopMic();
    const base = { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 };
    const ask = a => navigator.mediaDevices.getUserMedia({ audio: a });
    try { mic = await ask(id ? Object.assign({ deviceId: { exact: id } }, base) : base); }
    catch (e) { if (id && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) mic = await ask(base); else throw e; }
    const c = ensureAudio();
    if (!c) throw new Error('this browser cannot process audio');
    if (c.state === 'suspended') c.resume();
    analyser = c.createAnalyser(); analyser.fftSize = 1024; tbuf = new Float32Array(analyser.fftSize);
    micSrc = c.createMediaStreamSource(mic);
    micSrc.connect(analyser);
    micSrc.connect(recDest); // voice goes into the recording mix only, never to the speakers
    mic.getAudioTracks()[0].addEventListener('ended', () => { if (mic) say('The microphone was disconnected.', true); });
  }
  async function micOn() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('This browser cannot use a microphone. Please open the page in Chrome.', true); return false; }
    try {
      await openMic(store.get('sas-mic'));
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
      const sel = $('micSel'); sel.textContent = '';
      devs.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || ('Microphone ' + (i + 1)); sel.appendChild(o); });
      let want = store.get('sas-mic');
      if (!want || !devs.some(d => d.deviceId === want)) { const mb = devs.find(d => /macbook/i.test(d.label)); want = mb ? mb.deviceId : null; }
      let now = mic.getAudioTracks()[0].getSettings().deviceId;
      if (want && want !== now) { await openMic(want); now = mic.getAudioTracks()[0].getSettings().deviceId; }
      if (devs.some(d => d.deviceId === now)) sel.value = now;
      sel.disabled = false;
      say('Microphone is on. Ask your child to say hello and watch the green bar.');
      return true;
    } catch (e) { say(micError(e), true); return false; }
  }
  function meter(dt) {
    let lvl = 0, peak = 0;
    if (analyser) {
      analyser.getFloatTimeDomainData(tbuf); let s = 0;
      for (const v of tbuf) { s += v * v; const a = Math.abs(v); if (a > peak) peak = a; }
      lvl = clamp((20 * Math.log10(Math.sqrt(s / tbuf.length) + 1e-6) + 60) / 60, 0, 1);
    }
    disp = Math.max(lvl, disp - dt * 1.5);
    if (peak > .9) hot = .6; else hot = Math.max(0, hot - dt);
    $('lvl').style.width = (disp * 100).toFixed(0) + '%';
    $('lvl').classList.toggle('hot', hot > 0 || disp > .9);
  }

  /* ---------------- recording ---------------- */
  let takeUrl = null, tTimer = 0, starting = false;
  function stamp() { const d = new Date(); return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds()); }
  async function startRec() {
    if (typeof MediaRecorder === 'undefined' || !cv.captureStream) { say('This browser cannot record video. Please use Chrome.', true); return; }
    if (starting) return; // a double click must never make two recorders
    starting = true; $('rec').disabled = true;
    try { if (!mic || !mic.active) { if (!await micOn()) return; } }
    finally { starting = false; $('rec').disabled = false; }
    wakeAudio();
    const type = TYPES.find(x => MediaRecorder.isTypeSupported(x)) || '';
    const vs = cv.captureStream(30);
    const stream = new MediaStream([...vs.getVideoTracks(), ...recDest.stream.getAudioTracks()]);
    let r;
    try { r = new MediaRecorder(stream, Object.assign({ videoBitsPerSecond: 8000000, audioBitsPerSecond: 192000 }, type ? { mimeType: type } : {})); }
    catch (e) { say('Could not start recording: ' + e.message, true); return; }
    if (takeUrl) { URL.revokeObjectURL(takeUrl); takeUrl = null; }
    const pv = $('prev'); pv.pause(); pv.hidden = true; pv.removeAttribute('src'); $('again').hidden = true;
    const chunks = [];
    r.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    r.onerror = e => say('Recording error: ' + ((e.error && e.error.message) || 'unknown'), true);
    r.onstop = () => { vs.getTracks().forEach(x => x.stop()); finish(r, chunks, type); }; // stop the video track only, never the mic
    rec = r; r.start(1000);
    const t0 = performance.now();
    $('timer').hidden = false; $('tm').textContent = '00:00';
    tTimer = setInterval(() => { const s = ((performance.now() - t0) / 1000) | 0; $('tm').textContent = pad2((s / 60) | 0) + ':' + pad2(s % 60); }, 250);
    $('rec').textContent = 'Stop'; $('rec').classList.add('on'); $('micSel').disabled = true; $('micBtn').disabled = true;
    if (autoOn && idx === -1) startAt = wall() + 1.2;
    say(autoOn ? 'Recording. The song starts by itself.' : 'Recording. Keep this tab in front.');
  }
  function stopRec() { if (rec && rec.state !== 'inactive') rec.stop(); }
  function finish(r, chunks, type) {
    clearInterval(tTimer); $('timer').hidden = true;
    $('rec').textContent = 'Record'; $('rec').classList.remove('on'); $('micSel').disabled = false; $('micBtn').disabled = false;
    rec = null;
    const mt = (r.mimeType || type || 'video/webm').split(';')[0];
    const blob = new Blob(chunks, { type: mt });
    if (!blob.size) { say('The recording came out empty. Please try again.', true); return; }
    const name = song.id + '-' + stamp() + '.' + (/mp4/.test(mt) ? 'mp4' : 'webm');
    takeUrl = URL.createObjectURL(blob);
    const a = $('again'); a.href = takeUrl; a.download = name; a.hidden = false;
    const v = $('prev'); v.muted = true; v.src = takeUrl; v.hidden = false; // muted so the preview cannot echo into the next take
    a.click(); // auto-download
    say('Saved to Downloads (' + name + '). The preview is muted.');
  }

  /* ---------------- layout, fullscreen, cursor ---------------- */
  function fit() {
    const st = $('stage'), w = st.clientWidth - 24, h = st.clientHeight - 16, s = Math.max(0, Math.min(w, h * 16 / 9));
    cv.style.width = s + 'px'; cv.style.height = (s * 9 / 16) + 'px';
  }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(e => say('Fullscreen was blocked: ' + e.message, true));
  }
  let idleT = 0;
  function wake() { $('stage').classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => $('stage').classList.add('idle'), 2000); }

  /* ---------------- main loop ---------------- */
  let last = 0;
  function frame(ts) {
    const dt = clamp((ts - last) / 1000, 0, .05); last = ts;
    t += dt; popT += dt;
    handsFree();
    call('update', dt, t);
    try { g.save(); song.draw(g, t); g.restore(); }
    catch (e) { sceneError('draw', e); cv.width = W; g.fillStyle = '#fff5dc'; g.fillRect(0, 0, W, H); } // resizing the canvas resets any half-finished drawing state
    drawBand();
    meter(dt);
    requestAnimationFrame(frame);
  }

  /* ---------------- page + controls ---------------- */
  const HTML = `
<div id="stage"><canvas id="cv" width="1920" height="1080" aria-label="Cartoon scene"></canvas></div>
<div id="prompter" hidden><div id="vs"></div><div id="cur"></div><div id="nxt"></div></div>
<div id="bar">
  <a id="home" href="index.html">Home</a>
  <button id="micBtn">Turn on microphone</button>
  <select id="micSel" disabled aria-label="Microphone"><option>No microphone yet</option></select>
  <div id="meter" title="Mic level"><i id="lvl"></i></div>
  <button id="rec">Record</button>
  <span id="timer" hidden><i></i><span id="tm">00:00</span></span>
  <span id="msg">Step 1: turn on the microphone. Step 2: press Record.</span>
  <a id="again" hidden>Save again</a>
  <video id="prev" controls playsinline muted hidden></video>
  <span class="grp">
    <button id="backBtn" class="ghost">Back</button>
    <button id="nextBtn" class="ghost">Next line</button>
    <button id="actBtn" class="ghost">Action</button>
    <button id="restartBtn" class="ghost">Start over</button>
  </span>
  <label class="chk"><input type="checkbox" id="lyricsChk"> Lyrics in video</label>
  <label class="chk"><input type="checkbox" id="soundsChk"> Sounds</label>
  <label class="chk" id="musicWrap" hidden><input type="checkbox" id="musicChk"> Music</label>
  <label class="chk"><input type="checkbox" id="tuneChk"> Tune</label>
  <label class="chk"><input type="checkbox" id="autoChk"> Hands-free</label>
</div>
<div id="hint">Keep this tab in front while recording. Space or Right arrow: next line. Left arrow: back. J: action. R: start over. L: lyrics in video. M: music. T: tune. A: hands-free (the lines move by themselves). F: full screen.</div>`;

  function wire() {
    const btn = (id, fn) => { $(id).addEventListener('click', e => { wakeAudio(); fn(e); e.currentTarget.blur(); }); };
    btn('micBtn', () => micOn());
    btn('rec', () => { if (rec) stopRec(); else startRec(); });
    btn('backBtn', () => go(-1));
    btn('nextBtn', () => go(1));
    btn('actBtn', () => call('action'));
    btn('restartBtn', () => restart());
    $('micSel').addEventListener('change', async e => {
      store.set('sas-mic', e.target.value);
      try { await openMic(e.target.value); say('Microphone changed.'); } catch (err) { say(micError(err), true); }
      e.target.blur();
    });
    $('lyricsChk').addEventListener('change', e => { setLyrics(e.target.checked); e.target.blur(); });
    $('soundsChk').addEventListener('change', e => { setSounds(e.target.checked); wakeAudio(); e.target.blur(); });
    $('musicChk').addEventListener('change', e => { setMusic(e.target.checked); wakeAudio(); e.target.blur(); });
    $('tuneChk').addEventListener('change', e => { wakeAudio(); setTune(e.target.checked); e.target.blur(); });
    $('autoChk').addEventListener('change', e => { wakeAudio(); setAuto(e.target.checked); e.target.blur(); });
    $('stage').addEventListener('click', () => { wakeAudio(); go(1); });
    $('prompter').addEventListener('click', () => { wakeAudio(); go(1); });
    $('stage').addEventListener('mousemove', wake); wake();
    addEventListener('resize', fit); document.addEventListener('fullscreenchange', fit);
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT'))) return;
      wakeAudio();
      const k = e.key;
      if (k === ' ' || k === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (k === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (k === 'j' || k === 'J') call('action');
      else if (k === 'r' || k === 'R') restart();
      else if (k === 'f' || k === 'F') fullscreen();
      else if (k === 'l' || k === 'L') setLyrics(!showLyrics);
      else if (k === 'm' || k === 'M') { if (bgmReady) setMusic(!musicOn); }
      else if (k === 't' || k === 'T') setTune(!tuneOn);
      else if (k === 'a' || k === 'A') setAuto(!autoOn);
    });
    addEventListener('keyup', e => { if (e.key === ' ' && e.target && e.target.tagName !== 'SELECT' && e.target.tagName !== 'INPUT') e.preventDefault(); });
    addEventListener('beforeunload', e => { if (rec) { e.preventDefault(); e.returnValue = ''; } });
  }

  function boot(id) {
    document.body.insertAdjacentHTML('afterbegin', HTML);
    cv = $('cv'); g = cv.getContext('2d'); D = window.Draw;
    // Effects are optional: without sfx.js every call is a silent no-op.
    SFX = window.Sfx;
    if (!SFX) { SFX = { init() {}, setEnabled() {}, isOn: () => false }; SFX_NAMES.forEach(n => { SFX[n] = () => {}; }); }
    wire();
    fit();
    const def = songs[id];
    if (!D) { say('Sing-Along Stage is missing draw.js. Check the script tags on this page.', true); return; }
    if (!def) { say(problems.length ? 'This song is not set up correctly: ' + problems[0] + '.' : 'The song "' + String(id).slice(0, 40) + '" was not found. Check the script tags on this page.', true); return; }
    song = def; lines = def.lines;
    tunes = lines.map((l, i) => { try { return window.Tune ? window.Tune.parse(tuneFor(l)) : []; } catch (e) { console.error('line ' + (i + 1) + ': ' + e.message); return []; } });
    theme = Object.assign({}, THEME0, def.theme || {});
    const rs = document.documentElement.style;
    rs.setProperty('--band', theme.band); rs.setProperty('--song-ink', theme.ink); rs.setProperty('--accent', theme.accent);
    document.title = def.title + ' | Sing-Along Stage';
    if (typeof def.action !== 'function') $('actBtn').hidden = true;
    else if (def.actionLabel) $('actBtn').textContent = def.actionLabel;
    soundsOn = store.get('sas-sounds') !== '0'; $('soundsChk').checked = soundsOn;
    musicOn = store.get('sas-music') !== '0'; $('musicChk').checked = musicOn;
    setLyrics(store.get('sas-lyrics') !== '0');
    setTune(store.get('sas-tune') !== '0'); setAuto(store.get('sas-auto') === '1');
    probeBackingTrack(def.id);
    call('init', { W, H, SAFE_H, Draw: D, rand: D.rand, Sfx: SFX });
    call('reset');
    refreshStrip();
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function start(id) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot(id));
    else boot(id);
  }

  // play.html?song=frogs: load that one song file, then start it. Works from file:// too.
  function load() {
    const id = new URLSearchParams(location.search).get('song') || '';
    if (!ID.test(id)) { location.replace('index.html'); return; }
    inject(id, () => need(id, () => start(id)));
  }
  // A song that borrows a scene waits for its base: load the base file (and its base, a few steps at most), then go on.
  function need(id, done, hops = 0) {
    const v = Object.values(waiting).flat().find(d => d.id === id);
    if (!v || songs[id] || hops > 3) return done();
    inject(v.base, () => need(v.base, () => done(), hops + 1));
  }
  function inject(id, done) {
    const s = document.createElement('script');
    s.src = 'songs/' + id + '.js';
    s.onload = s.onerror = done;
    document.head.appendChild(s);
  }

  // Paints one still frame of a song's scene into any canvas (the home page cards). Silent, no engine needed.
  function preview(id, canvas) {
    const def = songs[id], Dr = window.Draw;
    if (!def || !Dr) return false;
    const big = document.createElement('canvas'); big.width = W; big.height = H;
    const quiet = { init() {}, setEnabled() {}, isOn: () => false };
    SFX_NAMES.forEach(n => { quiet[n] = () => {}; });
    try {
      if (def.init) def.init({ W, H, SAFE_H, Draw: Dr, rand: Dr.rand, Sfx: quiet });
      if (def.reset) def.reset();
      for (let k = 0; k < 45; k++) if (def.update) def.update(1 / 30, 1 + k / 30);
      const c = big.getContext('2d'); c.save(); def.draw(c, 2.5); c.restore();
    } catch (e) { console.error(e); return false; }
    canvas.getContext('2d').drawImage(big, 0, 0, canvas.width, canvas.height);
    return true;
  }

  window.SingAlong = { register, start, load, preview, list: () => Object.values(songs) };
})();
