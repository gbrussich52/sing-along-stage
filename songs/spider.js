// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: The Itsy Bitsy Spider scene and lyrics (cottage drainpipe, friendly purple spider, rain, gush, sun, rainbow; verse two is faster with a tiny rain hat) as a Sing-Along Stage song module.
(function () {
  'use strict';
  let D, Sfx, W = 1920, H = 1080, TAU = Math.PI * 2, clamp, lerp, seeded, rnd, g;

  /* ---------------- lyrics ---------------- */
  const verse = [
    { text: 'The itsy bitsy *spider*', cue: 'intro' },
    { text: 'Climbed *up* the water spout', cue: 'climb' },
    { text: '*Down* came the *rain*', cue: 'rain' },
    { text: 'And washed the spider *out*', cue: 'wash' },
    { text: 'Out came the *sun*', cue: 'sun' },
    { text: 'And dried up all the rain', cue: 'dry' },
    { text: 'And the itsy bitsy spider', cue: 'shake' },
    { text: 'Climbed *up* the spout again', cue: 'top' }
  ];
  const lines = verse.concat(verse.map(l => Object.assign({}, l))); // 16 lines; the engine adds the end card
  const END = 16;

  /* ---------------- layout ---------------- */
  const G = 770, SPX = 1180, POPX = 1310, TOP1 = 440, TOP2 = 374, ROOF = 262, S = 1.2, PUD_Y = 818;
  const RAINB = ['#ff6b6b', '#ffa94d', '#ffe066', '#8fe388', '#6ecbf5', '#b79af2'];
  const GT = [[100, 40], [130, 62], [138, 66], [116, 56]];   // leg tips standing (x, y)
  const CT = [[26, -118], [66, -86], [88, -24], [72, 48]];   // leg tips climbing
  const AT = [[32, -24], [40, -6], [40, 12], [34, 28]];      // where legs join the body

  /* ---------------- tweened scene variables ---------------- */
  const INIT = { sx: -170, sy: G, climb: 0, wave: 0, wave1: 0, rain: 0, sun: 0, bow: 0, puddle: .7, steam: 0, perk: 1, gush: 0, gushA: 0, arc: 0, lookUp: 0, hat: 0 };
  let EASE;
  const V = {};
  function tw(name, to, dur, delay, ease) {
    const o = V[name];
    o.to = to; o.dur = dur || 0; o.delay = delay || 0; o.ease = EASE[ease] || EASE.inOut; o.el = 0; o.first = true; o.on = true;
    if (o.dur <= 0 && o.delay <= 0) { o.v = to; o.on = false; }
  }
  function stepTweens(dt) {
    for (const k in V) {
      const o = V[k]; if (!o.on) continue;
      o.el += dt; if (o.el < o.delay) continue;
      if (o.first) { o.from = o.v; o.first = false; } // start value is read when the delay ends, so queued moves chain smoothly
      const u = o.dur > 0 ? clamp((o.el - o.delay) / o.dur, 0, 1) : 1;
      o.v = lerp(o.from, o.to, o.ease(u));
      if (u >= 1) { o.v = o.to; o.on = false; }
    }
  }
  const val = n => V[n].v;

  /* ---------------- the story: one stage per lyric line ---------------- */
  // Each entry: [changes, events, moods]. A change is a plain value (instant) or [value, seconds, delay, ease].
  // Events and moods are [seconds, name]. Values carry forward, so every stage is a full, absolute state.
  const SEQ = [
    [{ sx: [860, 2.4, 0, 'outCubic'], sy: G, climb: 0, wave: 0, wave1: [1, .4, 2.3], rain: 0, sun: 0, bow: 0, puddle: .7, steam: 0, perk: 1, gush: 0, gushA: 0, arc: 0, lookUp: 0 }, [], [[0, 'happy']]],
    [{ wave1: [0, .3], sx: [SPX, .8, 0, 'inOut'], climb: [1, .4, .5], sy: [TOP1, 3, .7, 'inOut'] }, [], [[0, 'happy']]],
    [{ rain: [1, 2, 0], perk: [.45, 2.2, .4], puddle: [1, 2.5, .5] }, [[.5, 'drip'], [1, 'drip'], [1.5, 'drip'], [2.05, 'drip']], [[0, 'oh']]],
    [{ gush: [1, 1, .15, 'in'], gushA: [0, .6, 2.6], sy: [G, 1, .4, 'in'], climb: [0, .5, 1.5], sx: [POPX, .55, 1.55, 'out'], arc: [1, .55, 1.55, 'inOut'], puddle: [1.3, .5, 2.1] },
      [[.1, 'gushOn'], [2.1, 'landing']], [[0, 'surprised'], [2.15, 'giggle']]],
    [{ rain: [0, 1.6, 0], sun: [1, 2.4, .1, 'outCubic'], bow: [1, 2.2, .8, 'inOut'], perk: [.7, 2.5, 1] }, [], [[0, 'giggle'], [1.6, 'happy']]],
    [{ puddle: [.08, 3.2, 0], steam: [1, .8, .2], perk: [1, 1.4, .9, 'back'] }, [], [[0, 'happy']]],
    [{ steam: [0, 2.4, .6], lookUp: [1, .6, .1] }, [[.15, 'shake']], [[0, 'determined']]],
    [{ sx: [SPX, .9, 0, 'inOut'], climb: [1, .4, .8], sy: [TOP2, 3, .9, 'inOut'], lookUp: [0, .5, 2.6], wave: [1, .5, 4.05] }, [[4, 'pop']], [[0, 'determined'], [4, 'cheer']]]
  ];
  // Second verse, first line: the spider hurries down, the sun and rainbow fade, the hat pops on.
  const V2_FIRST = [{ sy: [G, 1, 0, 'inOut'], climb: [0, .4, .8], wave: [0, .3, 0], sx: [860, 1.2, 1, 'inOut'], sun: [0, 2, 0], bow: [0, 2, 0], rain: 0, gush: 0, gushA: 0, arc: 0, steam: 0, perk: 1,
    puddle: [.7, 2, 0], lookUp: 0, hat: [1, .6, 2.1, 'back'], wave1: [1, .4, 2.6] }, [], [[0, 'happy']]];
  const SEQ_END = [{ sx: [SPX, .2], sy: [ROOF, 1.3, 0, 'inOut'], climb: [0, .4, 1.1], wave: [1, .4, 1.3], wave1: 0 }, [[1.3, 'end'], [1.55, 'twinkle']], [[0, 'cheer']]];
  let stages = [];
  function buildStages() {
    const out = []; let cur = Object.assign({ mood: 'happy' }, INIT);
    const all = SEQ.concat([V2_FIRST], SEQ.slice(1), [SEQ_END]);
    for (const [ch, ev, moods] of all) {
      const next = Object.assign({}, cur), opts = {};
      for (const k in ch) { const c = ch[k]; if (Array.isArray(c)) { next[k] = c[0]; opts[k] = c.slice(1); } else { next[k] = c; opts[k] = [0, 0]; } }
      next.mood = moods[moods.length - 1][1]; cur = next;
      out.push({ vals: next, opts, ev, moods });
    }
    return out;
  }

  /* ---------------- state ---------------- */
  let T = 0, mood = 'happy', spd = 1, pend = [], celeb = 0, shakeT = 0, actT = 0, spark = 0, phase = 0, mv = 0, lastX = -170, lastY = G;
  let blinkT = -1, nextBlink = 2, lookX = 0;
  let fx, confetti, clouds, bgSky, bgHill, bgCot;
  let drops = [], ripples = [], steamP = [], smoke = [], smokeT = 0, flowers = [];
  const RC = [{ tx: 760, y: 70, s: 1.5, side: -1 }, { tx: 1180, y: 40, s: 1.75, side: 0 }, { tx: 1600, y: 80, s: 1.45, side: 1 }];
  const ACT = {
    drip() { Sfx.drip(); },
    gushOn() { V.gushA.v = 1; },
    landing() { Sfx.splash(); fx.splash(POPX, PUD_Y + 8); },
    shake() { shakeT = 1.3; },
    pop() { Sfx.pop(); spark = 1; },
    end() { Sfx.pop(); spark = 1; celeb = 7; },
    twinkle() { Sfx.twinkle(); }
  };
  function apply(idx, fwd) {
    const st = stages[idx];
    pend.length = 0;
    spd = idx >= 8 && idx < END ? 1.45 : 1;
    for (const k in st.vals) {
      if (k === 'mood') continue;
      const o = st.opts[k] || [.6, 0, 'inOut'];
      if (fwd) tw(k, st.vals[k], (o[0] || 0) / spd, (o[1] || 0) / spd, o[2]);
      else tw(k, st.vals[k], (k === 'arc' || k === 'gush' || k === 'gushA' || k === 'hat') ? 0 : .5, 0, 'inOut'); // going back: glide quickly to the earlier picture
    }
    if (fwd) {
      for (const [t, m] of st.moods) { if (t === 0) mood = m; else pend.push({ t: t / spd, fn: () => { mood = m; } }); }
      for (const [t, name] of st.ev) pend.push({ t: t / spd, fn: ACT[name] });
    } else mood = st.vals.mood;
    if (idx !== END) celeb = 0;
  }

  /* ---------------- static art ---------------- */
  function paintHills(c) {
    D.hills(c, false);
    const lg = c.createLinearGradient(0, 720, 0, 1000); lg.addColorStop(0, '#8fd479'); lg.addColorStop(1, '#5fa955');
    c.fillStyle = lg; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 24) c.lineTo(x, 745 + Math.sin(x * .008 + 1) * 9);
    c.lineTo(W, H); c.fill();
    // apple tree on the left, picket fences, bushes
    c.fillStyle = '#8a5a35'; c.beginPath(); D.roundRect(c, 236, 540, 32, 190, 12); c.fill();
    const r = seeded(9);
    for (const [x, y, rr, col] of [[252, 500, 90, '#5fb35a'], [190, 540, 62, '#6cc062'], [320, 548, 66, '#6cc062'], [250, 440, 58, '#78cc6c']]) { c.fillStyle = col; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); }
    c.fillStyle = '#e8453c'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(190 + r() * 130, 450 + r() * 130, 8, 0, TAU); c.fill(); }
    for (const [x0, x1] of [[20, 205], [330, 470], [1620, 1900]]) {
      c.fillStyle = '#fffdf5'; c.strokeStyle = '#d6cdb3'; c.lineWidth = 3;
      for (let x = x0; x < x1; x += 40) { c.beginPath(); D.roundRect(c, x, 684, 24, 92, 10); c.fill(); c.stroke(); }
      c.fillStyle = '#f2ead2'; c.fillRect(x0, 708, x1 - x0, 12); c.fillRect(x0, 744, x1 - x0, 12);
    }
    for (const [x, y, s] of [[520, 758, 1], [1545, 758, 1.1], [1760, 770, .9]]) {
      for (const [dx, dy, rr, col] of [[0, 0, 44, '#4c9a4a'], [-38, 12, 34, '#5cac58'], [40, 14, 36, '#5cac58'], [8, -22, 30, '#6cc062']]) { c.fillStyle = col; c.beginPath(); c.arc(x + dx * s, y + dy * s, rr * s, 0, TAU); c.fill(); }
      c.fillStyle = '#ff8fb3'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + (r() - .5) * 90 * s, y + (r() - .6) * 60 * s, 6, 0, TAU); c.fill(); }
    }
  }
  function paintCottage(c) {
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = 'rgba(40,70,40,.22)'; c.beginPath(); c.ellipse(1030, 770, 600, 34, 0, 0, TAU); c.fill();
    // chimney (behind the roof)
    c.fillStyle = '#b5523b'; c.beginPath(); D.roundRect(c, 1360, 70, 70, 140, 6); c.fill();
    c.strokeStyle = 'rgba(80,25,15,.35)'; c.lineWidth = 3;
    for (let y = 100; y < 210; y += 22) { c.beginPath(); c.moveTo(1360, y); c.lineTo(1430, y); c.stroke(); }
    c.fillStyle = '#8f3a2a'; c.beginPath(); D.roundRect(c, 1350, 60, 90, 20, 7); c.fill();
    // walls
    const wg = c.createLinearGradient(0, 330, 0, 765); wg.addColorStop(0, '#fff3dc'); wg.addColorStop(1, '#f5d9b0');
    c.fillStyle = wg; c.beginPath(); D.roundRect(c, 560, 330, 940, 435, 10); c.fill(); c.lineWidth = 5; c.strokeStyle = '#d9b98a'; c.stroke();
    c.fillStyle = '#d2bda0'; c.fillRect(562, 722, 936, 42);
    c.strokeStyle = 'rgba(120,90,60,.35)'; c.lineWidth = 3;
    for (let x = 570; x < 1500; x += 62) { c.beginPath(); c.moveTo(x, 722); c.lineTo(x, 764); c.stroke(); }
    c.beginPath(); c.moveTo(562, 743); c.lineTo(1498, 743); c.stroke();
    // roof
    c.beginPath(); c.moveTo(490, 346); c.lineTo(668, 168); c.lineTo(1392, 168); c.lineTo(1590, 346); c.closePath();
    const rg = c.createLinearGradient(0, 168, 0, 346); rg.addColorStop(0, '#e7826a'); rg.addColorStop(1, '#b9503a');
    c.fillStyle = rg; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(100,30,20,.3)'; c.lineWidth = 3;
    for (let r = 0; r < 8; r++) { const y = 190 + r * 24; for (let x = 470 + (r % 2) * 20; x < 1620; x += 40) { c.beginPath(); c.arc(x, y, 20, 0, Math.PI); c.stroke(); } }
    c.restore(); c.lineWidth = 8; c.strokeStyle = '#8f3a2a'; c.beginPath(); c.moveTo(490, 346); c.lineTo(668, 168); c.lineTo(1392, 168); c.lineTo(1590, 346); c.closePath(); c.stroke();
    // gutter
    const gg = c.createLinearGradient(0, 344, 0, 364); gg.addColorStop(0, '#c4cdd3'); gg.addColorStop(1, '#8c98a1');
    c.fillStyle = gg; c.beginPath(); D.roundRect(c, 500, 344, 1080, 20, 10); c.fill(); c.lineWidth = 3; c.strokeStyle = '#6d7a85'; c.stroke();
    // windows with shutters and flower boxes
    for (const wx of [890, 1340]) {
      c.fillStyle = '#3a9d9a'; for (const sx of [wx - 44, wx + 130]) { c.beginPath(); D.roundRect(c, sx, 452, 40, 140, 10); c.fill(); }
      c.fillStyle = '#fffaf0'; c.beginPath(); D.roundRect(c, wx - 6, 446, 142, 152, 16); c.fill(); c.lineWidth = 4; c.strokeStyle = '#d9b98a'; c.stroke();
      const gl = c.createLinearGradient(0, 458, 0, 586); gl.addColorStop(0, '#bfe6fa'); gl.addColorStop(1, '#8fcdee');
      c.fillStyle = gl; c.beginPath(); D.roundRect(c, wx + 6, 458, 118, 128, 10); c.fill();
      c.strokeStyle = '#fffaf0'; c.lineWidth = 6; c.beginPath(); c.moveTo(wx + 65, 458); c.lineTo(wx + 65, 586); c.moveTo(wx + 6, 522); c.lineTo(wx + 124, 522); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 5; c.beginPath(); c.moveTo(wx + 18, 540); c.lineTo(wx + 34, 470); c.stroke();
      c.fillStyle = '#8a5a35'; c.beginPath(); D.roundRect(c, wx - 14, 592, 158, 30, 8); c.fill();
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ff8fb3' : '#ffd23f'; c.beginPath(); c.arc(wx + 2 + i * 27, 590, 11, 0, TAU); c.fill(); c.fillStyle = '#4c9a4a'; c.beginPath(); c.arc(wx + 2 + i * 27, 598, 7, 0, TAU); c.fill(); }
    }
    // door
    c.beginPath(); c.moveTo(640, 764); c.lineTo(640, 640); c.arc(700, 640, 60, Math.PI, 0); c.lineTo(760, 764); c.closePath();
    const dg = c.createLinearGradient(640, 0, 760, 0); dg.addColorStop(0, '#2f8f8d'); dg.addColorStop(1, '#3fa9a5'); c.fillStyle = dg; c.fill(); c.lineWidth = 5; c.strokeStyle = '#1f6664'; c.stroke();
    c.fillStyle = '#bfe6fa'; c.beginPath(); c.arc(700, 636, 26, 0, TAU); c.fill(); c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.stroke();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(738, 704, 8, 0, TAU); c.fill();
    c.fillStyle = '#b08850'; c.beginPath(); D.roundRect(c, 650, 766, 100, 12, 6); c.fill();
    // downspout: from the gutter, down the wall, bending out at the bottom
    const pipe = () => { c.beginPath(); c.moveTo(SPX, 352); c.lineTo(SPX, 724); c.quadraticCurveTo(SPX, 772, SPX + 50, 772); c.lineTo(SPX + 72, 772); };
    c.lineCap = 'butt'; c.lineJoin = 'round';
    pipe(); c.lineWidth = 36; c.strokeStyle = '#6d7a85'; c.stroke();
    pipe(); c.lineWidth = 30; c.strokeStyle = '#a9b5bd'; c.stroke();
    c.save(); c.translate(-6, 0); pipe(); c.lineWidth = 8; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke(); c.restore();
    c.fillStyle = '#7d8a94'; for (const by of [430, 560, 680]) { c.beginPath(); D.roundRect(c, SPX - 24, by, 48, 12, 5); c.fill(); }
    c.fillStyle = '#4a555d'; c.beginPath(); c.ellipse(SPX + 72, 772, 7, 17, 0, 0, TAU); c.fill();
    // flower bed
    const bg = c.createLinearGradient(0, 748, 0, 800); bg.addColorStop(0, '#8a5a35'); bg.addColorStop(1, '#6b4426');
    c.fillStyle = bg; c.beginPath(); D.roundRect(c, 540, 748, 980, 50, 22); c.fill();
    const r = seeded(21); c.fillStyle = 'rgba(255,230,190,.5)';
    for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(560 + r() * 940, 758 + r() * 32, 2 + r() * 3, 0, TAU); c.fill(); }
  }
  function makeFlowers() {
    const r = seeded(33), cols = ['#ff7aa8', '#ffd23f', '#ff9a4d', '#c79bf2', '#ffffff', '#6ecbf5'];
    flowers = [];
    for (let i = 0; i < 15; i++) flowers.push({ x: 585 + i * 63 + (r() - .5) * 18, h: 62 + r() * 52, c: cols[i % 6], s: 17 + r() * 7, ph: r() * TAU, dir: r() < .5 ? -1 : 1, hx: 0, hy: 0 });
  }

  /* ---------------- scene pieces ---------------- */
  function drawRainbow() {
    const b = clamp(val('bow'), 0, 1); if (b < .01) return;
    g.lineCap = 'round'; g.lineWidth = 26;
    for (let i = 0; i < 6; i++) { g.strokeStyle = RAINB[i]; g.globalAlpha = .88; g.beginPath(); g.arc(960, 760, 748 - i * 24, Math.PI, Math.PI + Math.PI * b); g.stroke(); }
    g.globalAlpha = 1;
  }
  function greyCloud(c, rain) {
    const e = rain; if (e < .01) return;
    const x = c.tx + c.side * (1 - e) * 1250, y = c.y - (c.side === 0 ? (1 - e) * 180 : 0) + Math.sin(T * .9 + c.tx) * 5;
    c.cx = x; c.cy = y;
    g.save(); g.globalAlpha = clamp(e * 4, 0, 1); g.translate(x, y); g.scale(c.s, c.s);
    const parts = [[0, 0, 58], [-62, 16, 42], [62, 18, 46], [-110, 32, 28], [112, 34, 30], [0, 26, 50]];
    for (const [col, dy] of [['#6f7c92', 9], ['#9ba8bb', 0]]) { g.fillStyle = col; g.beginPath(); parts.forEach(([px, py, r]) => { g.moveTo(px + r, py + dy); g.arc(px, py + dy, r, 0, TAU); }); g.fill(); }
    g.restore();
  }
  function drawGush() {
    const a = val('gushA'); if (a < .02) return;
    const gu = clamp(val('gush'), 0, 1), head = lerp(352, 790, gu);
    g.save(); g.globalAlpha = clamp(a, 0, 1); g.beginPath(); g.rect(SPX - 60, 340, 220, (gu >= .999 ? 900 : head) - 340); g.clip();
    g.lineCap = 'butt'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); g.moveTo(SPX, 352); g.lineTo(SPX, 724); g.quadraticCurveTo(SPX, 772, SPX + 50, 772); g.lineTo(SPX + 72, 772); };
    path(); g.lineWidth = 26; g.strokeStyle = '#7cc6ee'; g.stroke();
    path(); g.lineWidth = 12; g.strokeStyle = '#dff4ff'; g.setLineDash([26, 40]); g.lineDashOffset = -T * 520; g.stroke(); g.setLineDash([]);
    g.restore(); g.save(); g.globalAlpha = clamp(a, 0, 1);
    if (gu < .999) { g.fillStyle = '#eaf8ff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(SPX + Math.sin(T * 30 + i * 2) * 20, head - i * 6, 11 - i, 0, TAU); g.fill(); } }
    g.fillStyle = '#cfeeff'; g.beginPath(); g.ellipse(SPX, 352, 34, 12, 0, 0, TAU); g.fill();
    if (gu > .8) { // the stream arcs out of the bottom into the puddle
      g.strokeStyle = '#8fd0f0'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(SPX + 76, 772); g.quadraticCurveTo(SPX + 150, 776, POPX - 40, PUD_Y - 4); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(SPX + 80, 770); g.quadraticCurveTo(SPX + 150, 774, POPX - 44, PUD_Y - 8); g.stroke();
    }
    g.restore();
  }
  function drawPuddle() {
    const p = val('puddle'); if (p < .03) return;
    const rx = 150 * p, ry = 22 * p + 2, gr = g.createLinearGradient(0, PUD_Y - ry, 0, PUD_Y + ry); gr.addColorStop(0, '#a6dcf5'); gr.addColorStop(1, '#5fb2e3');
    g.fillStyle = gr; g.beginPath(); g.ellipse(POPX, PUD_Y, rx, ry, 0, 0, TAU); g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(70,140,200,.6)'; g.stroke();
    for (let i = 0; i < 2; i++) { const q = (T * .5 + i * .5) % 1; g.strokeStyle = 'rgba(255,255,255,' + (.55 * (1 - q)) + ')'; g.beginPath(); g.ellipse(POPX - 20 + i * 40, PUD_Y, rx * (.25 + .5 * q), ry * (.25 + .5 * q), 0, 0, TAU); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; g.beginPath(); g.ellipse(POPX, PUD_Y, rx * .7, ry * .6, 0, 3.6, 5.2); g.stroke();
  }
  function drawFlower(f) {
    const perk = Math.min(val('perk'), 1.08), dr = clamp(1 - perk, 0, 1), base = 786;
    const hgt = f.h * (.55 + .45 * perk), hx = f.x + Math.sin(T * 1.4 + f.ph) * 5 + f.dir * dr * 38, hy = base - hgt + dr * 22;
    f.hx = hx; f.hy = hy;
    g.lineCap = 'round'; g.strokeStyle = '#3f9a4a'; g.lineWidth = 6; g.beginPath(); g.moveTo(f.x, base); g.quadraticCurveTo(f.x, base - hgt * .6, hx, hy); g.stroke();
    g.fillStyle = '#4fae56'; g.beginPath(); g.ellipse(f.x + f.dir * 12, base - hgt * .35, 14, 6, f.dir * -.6 + dr * f.dir * .6, 0, TAU); g.fill();
    g.save(); g.translate(hx, hy); g.rotate(f.dir * dr * .9);
    g.fillStyle = f.c; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.ellipse(0, -f.s * .8, f.s * .5, f.s * .8, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#ffb92e'; g.beginPath(); g.arc(0, 0, f.s * .5, 0, TAU); g.fill(); g.restore();
  }
  function drawSnail() {
    const x = 690 + 95 * Math.sin(T * .09), dir = Math.cos(T * .09) >= 0 ? 1 : -1, y = 786;
    g.save(); g.translate(x, y); g.scale(dir, 1); g.lineCap = 'round';
    g.fillStyle = '#e9c98f'; g.beginPath(); g.ellipse(0, 0, 30, 9, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(26, -6, 11, 11, 0, 0, TAU); g.fill();
    g.strokeStyle = '#d6b377'; g.lineWidth = 3;
    for (const o of [0, 1]) { const w = Math.sin(T * 2 + o * 1.5) * 3; g.beginPath(); g.moveTo(28 + o * 6, -14); g.lineTo(30 + o * 8 + w, -30); g.stroke(); g.fillStyle = '#3b2a1a'; g.beginPath(); g.arc(30 + o * 8 + w, -31, 3, 0, TAU); g.fill(); }
    g.fillStyle = '#c97a3d'; g.beginPath(); g.arc(-4, -14, 20, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#8f4f22'; g.stroke();
    g.beginPath(); g.arc(-4, -14, 12, .5, TAU * .85); g.arc(-4, -14, 5, 3.6, TAU * 1.1); g.stroke();
    g.restore();
    const f = flowers[8], k = T * .8; // a ladybird strolls round one flower
    g.save(); g.translate(f.hx + Math.cos(k) * f.s * .8, f.hy + Math.sin(k) * f.s * .8); g.rotate(k + Math.PI / 2);
    g.fillStyle = '#e8453c'; g.beginPath(); g.ellipse(0, 0, 6, 8, 0, 0, TAU); g.fill(); g.fillStyle = '#2b2233'; g.beginPath(); g.arc(0, -8, 3.4, 0, TAU); g.fill();
    for (const [dx, dy] of [[-2.5, -2], [2.5, 2], [-2, 3.5]]) { g.beginPath(); g.arc(dx, dy, 1.4, 0, TAU); g.fill(); }
    g.restore();
  }

  /* ---------------- the spider ---------------- */
  function drawSpider() {
    const sx = val('sx'); if (sx < -130) return;
    const arcOff = Math.sin(Math.PI * clamp(val('arc'), 0, 1)) * 120, climb = clamp(val('climb'), 0, 1);
    const wv = Math.max(clamp(val('wave'), 0, 1), clamp(actT * 2, 0, 1)), w1 = clamp(val('wave1'), 0, 1), amp = .3 + .7 * mv;
    const gig = mood === 'giggle', bob = Math.sin(T * 2.4) * 2.5 - (gig ? Math.abs(Math.sin(T * 14)) * 9 : 0);
    const rot = Math.sin(phase) * .05 * climb * mv + Math.sin(T * 40) * .2 * clamp(shakeT, 0, 1) + (gig ? Math.sin(T * 14) * .05 : 0);
    const look = [lookX * .8 + Math.sin(T * .7) * .3, -clamp(val('lookUp'), 0, 1) * .9];
    const blink = blinkT >= 0 ? Math.sin(Math.PI * clamp(blinkT / .16, 0, 1)) : 0;
    g.save(); g.translate(sx, val('sy') - arcOff + bob); g.rotate(rot); g.scale(S, S); g.lineCap = g.lineJoin = 'round';
    const legs = [];
    for (const d of [-1, 1]) for (let k = 0; k < 4; k++) {
      const cyc = Math.sin(phase + k * 1.9 + (d > 0 ? 0 : Math.PI)), gAmt = (1 - climb) * amp;
      let tx = d * lerp(GT[k][0], CT[k][0], climb) + d * 10 * cyc * gAmt, ty = lerp(GT[k][1], CT[k][1], climb) - 18 * Math.max(0, cyc) * gAmt + 22 * cyc * climb * amp;
      tx = lerp(tx, d * (120 + k * 30), wv); ty = lerp(ty, -150 + k * 38 + 40 * Math.sin(T * 10 + k * .9 + (d > 0 ? 0 : 1.7)), wv);
      if (d > 0 && k === 0) { tx = lerp(tx, 150, w1); ty = lerp(ty, -135 + 44 * Math.sin(T * 9), w1); }
      const ax = d * AT[k][0], ay = AT[k][1];
      legs.push([ax, ay, (ax + tx) / 2 + d * 38, (ay + ty) / 2 - 50, tx, ty]);
    }
    for (const [col, w] of [['#4b2a8a', 17], ['#8a55d8', 11]]) {
      g.strokeStyle = col; g.lineWidth = w;
      for (const l of legs) { g.beginPath(); g.moveTo(l[0], l[1]); g.quadraticCurveTo(l[2], l[3], l[4], l[5]); g.stroke(); }
    }
    for (const l of legs) { g.fillStyle = '#7a45c9'; g.beginPath(); g.arc(l[4], l[5], 8.5, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#4b2a8a'; g.stroke(); }
    // body
    const bg = g.createRadialGradient(-18, -26, 6, 0, 0, 74); bg.addColorStop(0, '#cdaaf8'); bg.addColorStop(.55, '#9a63e0'); bg.addColorStop(1, '#6d3bb8');
    g.beginPath(); g.ellipse(0, 0, 58, 54, 0, 0, TAU); g.fillStyle = bg; g.fill(); g.lineWidth = 5; g.strokeStyle = '#4b2a8a'; g.stroke();
    g.fillStyle = 'rgba(75,42,138,.3)'; for (const [x, y, r] of [[-30, -34, 9], [30, -36, 7], [-44, 4, 6], [46, 8, 8]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(0, 36, 30, 13, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,130,170,.5)'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 40, 16, 9, 0, TAU); g.fill(); }
    // eyes
    for (const d of [-1, 1]) {
      const ex = d * 22, ey = -6;
      if (gig) { g.beginPath(); g.arc(ex, ey + 6, 13, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = 5; g.strokeStyle = '#2c1a4d'; g.stroke(); continue; }
      const big = mood === 'surprised' ? 1.2 : 1;
      g.save(); g.translate(ex, ey); g.scale(1, Math.max(.08, 1 - blink * .92));
      g.beginPath(); g.ellipse(0, 0, 18 * big, 21 * big, 0, 0, TAU); g.fillStyle = '#fffdf7'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#3b2a5a'; g.stroke();
      const px = look[0] * 5 * big, py = look[1] * 6 * big;
      g.beginPath(); g.arc(px, py, mood === 'surprised' ? 8 : 11, 0, TAU); g.fillStyle = '#2a1a45'; g.fill();
      g.beginPath(); g.arc(px - 4, py - 4, 3.6, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore();
    }
    g.strokeStyle = '#4b2a8a'; g.lineWidth = 5;
    for (const d of [-1, 1]) {
      g.beginPath();
      if (mood === 'determined') { g.moveTo(d * 40, -38); g.lineTo(d * 8, -26); }
      else if (mood === 'oh') { g.moveTo(d * 38, -30); g.lineTo(d * 10, -42); }
      else if (mood === 'surprised') { g.moveTo(d * 38, -40); g.quadraticCurveTo(d * 22, -54, d * 6, -42); }
      else continue;
      g.stroke();
    }
    // mouth
    g.strokeStyle = '#3b1f66'; g.fillStyle = '#3b1f66'; g.lineWidth = 4.5;
    if (gig || mood === 'cheer') {
      g.beginPath(); g.arc(0, 18, 22, 0, Math.PI); g.closePath(); g.fill();
      g.save(); g.clip(); g.fillStyle = '#ff7f9f'; g.beginPath(); g.ellipse(0, 40, 13, 9, 0, 0, TAU); g.fill(); g.restore();
    } else if (mood === 'oh') { g.beginPath(); g.ellipse(0, 28, 6, 8, 0, 0, TAU); g.fill(); }
    else if (mood === 'surprised') { g.beginPath(); g.ellipse(0, 30, 10, 13, 0, 0, TAU); g.fill(); }
    else if (mood === 'determined') { g.beginPath(); g.moveTo(-14, 25); g.quadraticCurveTo(0, 33, 14, 25); g.stroke(); }
    else { g.beginPath(); g.arc(0, 14, 19, .25, Math.PI - .25); g.stroke(); }
    // tiny yellow rain hat for the second verse
    const h = clamp(val('hat'), 0, 1.15);
    if (h > .02) {
      g.save(); g.translate(0, -50); g.rotate(-.08); g.scale(h, h);
      g.beginPath(); g.ellipse(0, 4, 62, 13, 0, 0, TAU); g.fillStyle = '#ffd23f'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#c98f12'; g.stroke();
      const hg = g.createLinearGradient(-30, -36, 30, 4); hg.addColorStop(0, '#ffe680'); hg.addColorStop(1, '#ffc928');
      g.beginPath(); g.ellipse(0, 2, 38, 36, 0, Math.PI, TAU); g.closePath(); g.fillStyle = hg; g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, -2, 37, 8, 0, 0, Math.PI); g.lineWidth = 6; g.strokeStyle = '#ff8a3d'; g.stroke();
      g.fillStyle = '#ff8a3d'; g.beginPath(); g.arc(0, -35, 4.5, 0, TAU); g.fill(); g.restore();
    }
    g.restore();
  }

  /* ---------------- the song module ---------------- */
  SingAlong.register({
    id: 'spider',
    title: 'The Itsy Bitsy Spider',
    theme: { band: '#f4eeff', ink: '#2c2250', accent: '#8a3fd0' },
    bpm: 176,
    tunes: {
      intro: 'G3 C:2 C C:2 D E:3 E:2',
      climb: 'E:2 D C:2 D E:3 C:3',
      rain: 'E:3 E:2 F G:6',
      wash: 'G:2 F E:2 F G:3 E:3',
      sun: 'C:3 C:2 D E:6',
      dry: 'E:2 D C:2 D E:3 C:3',
      shake: 'G3 G3 C:2 C C:2 D E:3 E:2',
      top: 'E:2 D C:2 D E:3 C:3'
    },
    actionLabel: 'Spider wave',
    lines,

    init(api) {
      D = api.Draw; Sfx = api.Sfx; W = api.W; H = api.H; TAU = D.TAU; clamp = D.clamp; lerp = D.lerp; seeded = D.seeded; rnd = api.rand;
      EASE = { inOut: D.easeInOut, in: D.easeIn, out: D.easeOut, outCubic: D.easeOutCubic, back: D.easeOutBack, linear: t => t };
      for (const k in INIT) V[k] = { v: INIT[k], from: 0, to: 0, el: 0, dur: 0, delay: 0, ease: EASE.inOut, first: false, on: false };
      stages = buildStages();
      bgSky = D.cache(W, H, c => D.sky(c, false)); bgHill = D.cache(W, H, paintHills); bgCot = D.cache(W, H, paintCottage);
      fx = D.makeSplashes(); confetti = D.makeConfetti(); clouds = D.makeClouds([[200, 120, 1.1, 14], [700, 230, .8, 9], [1050, 90, 1.2, 11], [1500, 260, .8, 16], [1780, 140, .7, 8]]);
      makeFlowers();
    },

    reset() {
      for (const k in INIT) { const o = V[k]; o.v = INIT[k]; o.on = false; }
      mood = 'happy'; spd = 1; pend.length = 0; celeb = 0; shakeT = 0; actT = 0; spark = 0; phase = 0; mv = 0; lastX = INIT.sx; lastY = G;
      drops.length = 0; ripples.length = 0; steamP.length = 0; smoke.length = 0; smokeT = 0;
      confetti.clear(); fx.clear();
    },

    onLine(i, line, dir) {
      apply(i >= lines.length ? END : i, dir > 0);
    },

    action() { actT = 1.8; },

    update(dt, t) {
      T = t; stepTweens(dt);
      for (let i = pend.length - 1; i >= 0; i--) { const e = pend[i]; e.t -= dt; if (e.t <= 0) { pend.splice(i, 1); e.fn(); } }
      D.updateClouds(clouds, dt);
      // spider motion drives the leg cycle and where the eyes look
      const x = val('sx'), y = val('sy'), dist = Math.hypot(x - lastX, y - lastY);
      if (dt > 0) { mv += (clamp(dist / dt / 160, 0, 1) - mv) * Math.min(1, dt * 10); lookX += (clamp((x - lastX) / dt / 120, -1, 1) - lookX) * Math.min(1, dt * 6); }
      phase += dist * .06 * (spd > 1 ? 1.2 : 1) + dt * (1.2 + .8 * (spd - 1));
      lastX = x; lastY = y;
      if (blinkT < 0 && T > nextBlink) { blinkT = 0; nextBlink = T + rnd(2, 5.5); }
      if (blinkT >= 0) { blinkT += dt; if (blinkT >= .16) blinkT = -1; }
      if (shakeT > 0) {
        shakeT -= dt;
        for (let k = 0; k < 2; k++) fx.drops.push({ x: x + rnd(-110, 110), y: y + rnd(-70, 60), vx: rnd(-280, 280), vy: rnd(-340, -80), life: rnd(.4, .8) });
      }
      actT = Math.max(0, actT - dt); spark = Math.max(0, spark - dt);
      // rain
      const rain = clamp(val('rain'), 0, 1);
      if (rain > .05) for (let n = Math.round(rain * 90 * dt + Math.random()); n > 0 && drops.length < 280; n--) {
        const c = RC[(Math.random() * 3) | 0]; if (c.cx === undefined) continue;
        drops.push({ x: c.cx + rnd(-150, 150) * c.s / 1.5, y: c.cy + 60 * c.s, vy: rnd(950, 1250), gy: rnd(775, 850) });
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; d.y += d.vy * dt; d.x -= 70 * dt;
        if (d.y >= d.gy) { if (Math.random() < .3) ripples.push({ x: d.x, y: d.gy, life: .4 }); drops.splice(i, 1); }
      }
      for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].life -= dt; if (ripples[i].life <= 0) ripples.splice(i, 1); }
      // steam wisps and chimney smoke
      const st = clamp(val('steam'), 0, 1);
      if (st > .05) for (let n = Math.round(st * 18 * dt + Math.random() * .8); n > 0; n--) {
        const roof = Math.random() < .3;
        steamP.push({ x: roof ? rnd(700, 1400) : rnd(1150, 1470), y: roof ? rnd(250, 340) : rnd(790, 830), vy: -rnd(35, 65), ph: rnd(0, TAU), life: 0, max: rnd(2, 3) });
      }
      for (let i = steamP.length - 1; i >= 0; i--) { const p = steamP[i]; p.y += p.vy * dt; p.life += dt; if (p.life > p.max) steamP.splice(i, 1); }
      smokeT -= dt; if (smokeT <= 0) { smokeT = .7; smoke.push({ x: 1395 + rnd(-6, 6), y: 62, vx: rnd(10, 22), vy: -rnd(26, 40), r: 12, life: 0 }); }
      for (let i = smoke.length - 1; i >= 0; i--) { const p = smoke[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.r += 8 * dt; p.life += dt; if (p.life > 4) smoke.splice(i, 1); }
      fx.update(dt);
      if (celeb > 0) { celeb -= dt; confetti.spawn(Math.ceil(dt * 70)); }
      confetti.update(dt, T);
    },

    draw(ctx, t) {
      g = ctx; T = t;
      g.drawImage(bgSky, 0, 0);
      const sun = clamp(val('sun'), 0, 1);
      if (sun > .01) { g.save(); g.globalAlpha = clamp(sun * 2, 0, 1); D.sun(g, T, 1700, lerp(570, 170, sun)); g.restore(); }
      drawRainbow();
      const rain = clamp(val('rain'), 0, 1);
      g.save(); g.globalAlpha = 1 - clamp(rain * 1.3, 0, 1); D.drawClouds(g, clouds, false); g.restore();
      g.drawImage(bgHill, 0, 0); g.drawImage(bgCot, 0, 0);
      for (const p of smoke) { g.fillStyle = 'rgba(245,245,250,' + (.5 * (1 - p.life / 4)) + ')'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
      drawGush(); drawPuddle(); fx.drawRings(g);
      flowers.forEach(drawFlower); drawSnail();
      if (rain > .01) { g.fillStyle = 'rgba(72,88,120,' + (.3 * rain) + ')'; g.fillRect(0, 0, W, H); }
      for (const c of RC) greyCloud(c, rain);
      g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(120,180,235,.85)';
      g.beginPath(); for (const d of drops) { g.moveTo(d.x, d.y); g.lineTo(d.x + 3, d.y - 30); } g.stroke();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.7)';
      for (const r of ripples) { const q = 1 - r.life / .4; g.globalAlpha = 1 - q; g.beginPath(); g.ellipse(r.x, r.y, 4 + q * 16, 1.5 + q * 5, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1;
      for (const p of steamP) { const a = Math.sin(Math.PI * p.life / p.max) * .5; g.fillStyle = 'rgba(255,255,255,' + a + ')'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(p.x + Math.sin(p.life * 3 + p.ph + k) * 12, p.y - k * 14, 10 + k * 3 + p.life * 4, 0, TAU); g.fill(); } }
      drawSpider();
      if (Math.abs(val('sx') - POPX) < 130 && val('puddle') > .25) { // water laps over the spider's feet
        const p = val('puddle'); g.fillStyle = 'rgba(110,190,240,.55)'; g.beginPath(); g.ellipse(POPX, PUD_Y + 6, 140 * p, 13 * p + 2, 0, 0, TAU); g.fill();
      }
      if (spark > 0) { // little gold sparkles when the spider cheers
        const q = 1 - spark; g.fillStyle = '#ffd23f';
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .3; D.star(g, val('sx') + Math.cos(a) * (90 + q * 120), val('sy') - 40 + Math.sin(a) * (90 + q * 120), 16 * spark + 4, T * 2 + i); }
      }
      fx.drawDrops(g); confetti.draw(g); g.globalAlpha = 1;
    }
  });
})();
