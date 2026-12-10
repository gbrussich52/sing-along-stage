// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: Five Little Ducks song module (meadow pond, hill path, mother duck with a blue bonnet, five fluffy ducklings, day-to-evening light) so the stage has a counting-back song that matches the frog scene's picture-book look.
(function () {
  'use strict';
  let D, Sfx, W = 1920, H = 1080, TAU = Math.PI * 2, clamp, lerp, ease, easeBack, seeded, rnd, g;

  /* ---------------- lyrics ---------------- */
  const NUM = ['Five', 'Four', 'Three', 'Two', 'One'];
  const LEFT = ['four', 'three', 'two', 'one', 'none'];
  function verse(n) {
    const first = n === 1 ? '*One* little duck went out one day' : `*${NUM[5 - n]}* little ducks went out one day`;
    const last = n === 1 ? 'But *none* of the little ducks came back'
      : n === 2 ? 'But only *one* little duck came back'
      : `But only *${LEFT[5 - n]}* little ducks came back`;
    return [
      { text: first, cue: 'out' },
      { text: 'Over the *hill* and far away', cue: 'hill' },
      { text: 'Mother duck said, *Quack, quack, quack, quack*', cue: 'quack' },
      { text: last, cue: 'back' }
    ];
  }
  const finalVerse = [
    { text: 'Sad mother duck went out one day', cue: 'out' },
    { text: 'Over the hill and far away', cue: 'hill' },
    { text: 'Mother duck said, *Quack, quack, quack, quack*', cue: 'quack' },
    { text: 'And all of the *five* little ducks came back!', cue: 'back' }
  ];
  const lines = [5, 4, 3, 2, 1].flatMap(verse).concat(finalVerse); // 24 lines; the engine adds the end card
  const NL = lines.length;

  /* ---------------- light through the day ---------------- */
  // Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: final verse (and end party) now sits at .45 = soft golden afternoon, not dusk (.92); the happy ending should be bright.
  const TOD = [0, .2, .4, .6, .8, .45]; // one value per verse, then the final verse
  const SKY = [[0, [120, 198, 241, 200, 236, 251, 255, 241, 210]], [.4, [104, 186, 240, 208, 236, 250, 255, 240, 200]], [.6, [122, 160, 226, 250, 208, 152, 255, 228, 160]], [.8, [98, 102, 192, 240, 152, 132, 255, 202, 132]], [1, [54, 58, 132, 150, 100, 162, 250, 170, 122]]];
  const TINT = [[0, [255, 255, 255]], [.4, [255, 247, 228]], [.6, [255, 224, 176]], [.8, [250, 196, 170]], [1, [206, 176, 220]]];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  function keyAt(keys, t) {
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
    return keys[keys.length - 1][1];
  }

  /* ---------------- the winding path (Catmull-Rom through control points) ---------------- */
  const CP = [[740, 815], [880, 835], [1000, 790], [1045, 715], [995, 655], [1130, 610], [1260, 545], [1370, 445], [1470, 358], [1550, 332], [1625, 345], [1700, 430], [1760, 560], [1805, 700], [1830, 780]];
  const SEG = 24, PATH = []; let PLEN = 0;
  (function build() {
    const P = [CP[0]].concat(CP, [CP[CP.length - 1]]); let prev = null;
    const cr = (a, b, c, d, t) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    for (let i = 1; i < P.length - 2; i++) for (let s = 0; s < SEG; s++) {
      const t = s / SEG, x = cr(P[i - 1][0], P[i][0], P[i + 1][0], P[i + 2][0], t), y = cr(P[i - 1][1], P[i][1], P[i + 1][1], P[i + 2][1], t);
      if (prev) PLEN += Math.hypot(x - prev[0], y - prev[1]);
      PATH.push([x, y, PLEN]); prev = [x, y];
    }
    const L = CP[CP.length - 1]; PLEN += Math.hypot(L[0] - prev[0], L[1] - prev[1]); PATH.push([L[0], L[1], PLEN]);
  })();
  const pAtIdx = i => PATH[i * SEG][2] / PLEN;
  function pathAt(p) {
    const L = clamp(p, 0, 1) * PLEN; let lo = 0, hi = PATH.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (PATH[mid][2] <= L) lo = mid; else hi = mid; }
    const a = PATH[lo], b = PATH[hi], u = b[2] > a[2] ? (L - a[2]) / (b[2] - a[2]) : 0;
    return { x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u) };
  }
  function tanX(p) { const a = pathAt(p - .004), b = pathAt(p + .004); return (b.x - a.x) / (Math.hypot(b.x - a.x, b.y - a.y) || 1); }
  const P_FOOT = pAtIdx(3), P_CROWN = pAtIdx(9), P_BEHIND = pAtIdx(10), P_HOME = .01, P_HOME2 = .07;
  const depth = y => lerp(.5, 1, clamp((y - 320) / 500, 0, 1)); // farther up the hill = smaller

  /* ---------------- scene data ---------------- */
  const PC = { x: 400, y: 735 }, PRX = 390, PRY = 115, POND_C = { x: 400, y: 742 };
  const SLOTS = [[260, 735], [360, 790], [470, 725], [560, 795], [640, 735]];
  const SIZES = [1.2, 1.32, 1.1, 1.26, 1.16], MOM_S = 2;
  const pads = [{ x: 140, y: 790, r: 62, f: 1 }, { x: 430, y: 842, r: 70, f: 0 }, { x: 690, y: 690, r: 50, f: 0 }, { x: 300, y: 690, r: 46, f: 1 }];
  const reeds = [[60, 690, 1], [110, 672, 1.2], [165, 664, .85], [665, 668, .9], [720, 684, 1.15], [765, 702, .95]].map(([x, y, s], i) => ({ x, y, s, ph: i * 1.7 }));
  const SPEED = .2, MSPEED = .18;
  let ducks = [], mom, clouds, bgFar, bgHill, bgPond, fx, confetti, bubbles = [], flies = [];
  let bgBuf, bgCtx;
  let time = 0, tod = 0, todT = 0, celeb = 0;
  const dfly = { x: 700, y: 540, a: 0 };

  const ducklingStyle = i => {
    const h = 46 + ((i * 7) % 9) - 4;
    return { mom: false, body: `hsl(${h},100%,64%)`, light: `hsl(${h},100%,82%)`, dark: `hsl(${h - 4},72%,45%)`, wing: `hsl(${h - 3},95%,56%)`, belly: `hsl(${h + 2},100%,90%)`, bill: '#ff9f2f', bill2: '#e8801a', feet: '#ff9a2e' };
  };
  const GRAY = { mom: false, body: '#cfd3d8', light: '#e8ebee', dark: '#8d949b', wing: '#b9bec4', belly: '#eef0f2', bill: '#aab0b6', bill2: '#979da3', feet: '#aab0b6' };
  const MOM = { mom: true, body: '#f7faff', light: '#ffffff', dark: '#a3b3c8', wing: '#dbe6f3', belly: '#ffffff', bill: '#ffa53a', bill2: '#ec8a1e', feet: '#ff9a2e' };

  /* ---------------- static art, painted once ---------------- */
  function paintFar(c) {
    D.hills(c, false);
    const r = seeded(21), cols = ['#ffffff', '#ffd1e3', '#ffe27a', '#d9c6ff'];
    for (let i = 0; i < 60; i++) { // meadow flowers
      const x = r() * W, y = 640 + r() * 220; c.fillStyle = cols[i % 4];
      for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.256) * 6, y + Math.sin(k * 1.256) * 4, 3.4, 0, TAU); c.fill(); }
      c.fillStyle = '#ffb703'; c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill();
    }
  }
  function paintHill(c) {
    const cx = 1480, cy = 800, rx = 440, ry = 470;
    c.save(); c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    const gr = c.createRadialGradient(cx - 140, cy - 300, 40, cx, cy - 100, 560);
    gr.addColorStop(0, '#a8e08a'); gr.addColorStop(.55, '#7ccb6a'); gr.addColorStop(1, '#58ae56');
    c.fillStyle = gr; c.fill(); c.lineWidth = 6; c.strokeStyle = 'rgba(58,128,70,.55)'; c.stroke(); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 26;
    for (let k = 1; k < 6; k++) { c.beginPath(); c.ellipse(cx, cy, rx - k * 70, ry - k * 80, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); }
    const r = seeded(11), fc = ['#ffffff', '#ffd1e3', '#ffe27a'];
    for (let i = 0; i < 90; i++) {
      const x = cx - rx + r() * 2 * rx, y = 350 + r() * 500;
      if (Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2) > .88) continue;
      if (i % 3) { c.strokeStyle = 'rgba(50,120,60,.45)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x - 3, y - 11); c.moveTo(x, y); c.lineTo(x, y - 14); c.moveTo(x + 7, y); c.lineTo(x + 3, y - 11); c.stroke(); }
      else { c.fillStyle = fc[i % 3]; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.fillStyle = '#ffb703'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
    }
    c.restore();
    // the path, widest at the pond and narrow near the crown
    const upto = P_CROWN;
    for (const [add, col] of [[5, '#cdb67c'], [0, '#f0dda6']]) {
      c.fillStyle = col;
      for (let p = 0; p <= upto; p += .003) { const q = pathAt(p), w = lerp(8, 34, clamp((q.y - 330) / 500, 0, 1)) + add; c.beginPath(); c.arc(q.x, q.y, w, 0, TAU); c.fill(); }
    }
    const rp = seeded(7); c.fillStyle = 'rgba(160,130,80,.35)';
    for (let i = 0; i < 40; i++) { const q = pathAt(rp() * upto); c.beginPath(); c.ellipse(q.x + (rp() - .5) * 30, q.y + (rp() - .5) * 10, 4, 2.5, 0, 0, TAU); c.fill(); }
  }
  function paintPond(c) {
    c.fillStyle = '#8fcf7a'; c.beginPath(); c.ellipse(PC.x, PC.y, PRX + 30, PRY + 24, 0, 0, TAU); c.fill();
    c.fillStyle = '#e3d198'; c.beginPath(); c.ellipse(PC.x, PC.y, PRX + 14, PRY + 11, 0, 0, TAU); c.fill();
    const gr = c.createLinearGradient(0, PC.y - PRY, 0, PC.y + PRY); gr.addColorStop(0, '#9fe0f2'); gr.addColorStop(.5, '#58b4e6'); gr.addColorStop(1, '#3b8fcf');
    c.fillStyle = gr; c.beginPath(); c.ellipse(PC.x, PC.y, PRX, PRY, 0, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.ellipse(PC.x, PC.y, PRX, PRY, 0, 0, TAU); c.clip();
    c.fillStyle = 'rgba(30,90,110,.2)'; c.beginPath(); c.ellipse(PC.x, PC.y - PRY * .95, PRX * 1.02, PRY * .55, 0, 0, TAU); c.fill(); c.restore();
    const r = seeded(3);
    for (let i = 0; i < 26; i++) { const a = r() * TAU, k = 1.06 + r() * .08; c.fillStyle = i % 2 ? '#b9b2a3' : '#a29b8c'; c.beginPath(); c.ellipse(PC.x + Math.cos(a) * PRX * k, PC.y + Math.sin(a) * PRY * k, 8 + r() * 8, 5 + r() * 4, 0, 0, TAU); c.fill(); }
  }

  /* ---------------- scene parts drawn every frame ---------------- */
  function drawSky() {
    const k = keyAt(SKY, tod), s = g.createLinearGradient(0, 0, 0, 640);
    s.addColorStop(0, rgb(k.slice(0, 3))); s.addColorStop(.65, rgb(k.slice(3, 6))); s.addColorStop(1, rgb(k.slice(6, 9)));
    g.fillStyle = s; g.fillRect(0, 0, W, H);
    const sa = clamp((tod - .78) * 5, 0, 1);
    if (sa > 0) { const r = seeded(31); g.fillStyle = '#fffbe0'; for (let i = 0; i < 34; i++) { const x = r() * W, y = 150 + r() * 260, a = sa * (.4 + .6 * (.5 + .5 * Math.sin(time * 1.7 + i))); g.globalAlpha = a; g.beginPath(); g.arc(x, y, 1.6 + r() * 2, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    const e = ease(clamp(tod, 0, 1)); D.sun(g, time, lerp(380, 720, e), lerp(180, 470, e));
  }
  function drawPad(p) {
    g.save(); g.translate(p.x, p.y + Math.sin(time * 1.1 + p.x) * 3); g.scale(1, .36);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, p.r, .28, TAU - .28); g.closePath();
    g.fillStyle = '#55b45e'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#2f7f3f'; g.stroke();
    g.beginPath(); g.arc(-p.r * .15, -p.r * .12, p.r * .55, 3.4, 5.2); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.stroke(); g.restore();
    if (p.f) {
      g.save(); g.translate(p.x + 8, p.y - 14 + Math.sin(time * 1.1 + p.x) * 3);
      for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.ellipse(0, -15, 8, 16, 0, 0, TAU); g.fillStyle = i % 2 ? '#ffb3cf' : '#ff95bd'; g.fill(); }
      g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fillStyle = '#ffe066'; g.fill(); g.restore();
    }
  }
  function drawReed(r) {
    const sway = Math.sin(time * 1.2 + r.ph) * 12 * r.s, h = 250 * r.s;
    g.lineCap = 'round'; g.strokeStyle = '#5aa65a'; g.lineWidth = 8 * r.s;
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(r.x, r.y); g.quadraticCurveTo(r.x + d * 28 * r.s, r.y - h * .5, r.x + d * 52 * r.s + sway, r.y - h * .7); g.stroke(); }
    g.strokeStyle = '#4a9150'; g.lineWidth = 9 * r.s; g.beginPath(); g.moveTo(r.x, r.y); g.quadraticCurveTo(r.x + sway * .3, r.y - h * .5, r.x + sway, r.y - h); g.stroke();
    g.save(); g.translate(r.x + sway, r.y - h); g.rotate(sway * .01);
    g.fillStyle = '#7a4a2a'; g.beginPath(); g.ellipse(0, -24 * r.s, 12 * r.s, 30 * r.s, 0, 0, TAU); g.fill();
    g.strokeStyle = '#c9a76b'; g.lineWidth = 4 * r.s; g.beginPath(); g.moveTo(0, -52 * r.s); g.lineTo(0, -70 * r.s); g.stroke(); g.restore();
  }
  function drawPondWater() {
    g.save(); g.beginPath(); g.ellipse(PC.x, PC.y, PRX - 4, PRY - 3, 0, 0, TAU); g.clip();
    g.lineCap = 'round'; g.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const x0 = ((i * 137 + time * (12 + (i % 4) * 5)) % (PRX * 2 + 200)) + PC.x - PRX - 100, y = PC.y - PRY + 18 + (i * 41) % (PRY * 2 - 30), len = 70 + (i % 3) * 30;
      g.strokeStyle = `rgba(255,255,255,${.2 + .12 * Math.sin(time * 1.4 + i)})`; g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo(x0 + len / 2, y - 6 - Math.sin(time * 1.5 + i) * 3, x0 + len, y); g.stroke();
    }
    g.restore();
  }
  function drawTree() {
    const bx = 1415, by = 340, sw = Math.sin(time * .9) * .012;
    g.fillStyle = '#8a5a34'; g.beginPath(); D.roundRect(g, bx - 16, by - 110, 32, 124, 12); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 4; g.beginPath(); g.moveTo(bx - 6, by - 100); g.lineTo(bx - 6, by - 10); g.stroke();
    g.save(); g.translate(bx, by - 100); g.rotate(sw);
    for (const [x, y, r, c] of [[-62, -18, 50, '#4e9a4c'], [62, -20, 52, '#4e9a4c'], [0, -50, 70, '#5cae56'], [-26, -92, 46, '#6cc063'], [40, -88, 42, '#6cc063']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(-20, -100, 26, 0, TAU); g.fill();
    g.fillStyle = '#ff6b6b'; for (const [x, y] of [[-40, -40], [30, -60], [58, -14], [-8, -14]]) { g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); }
    g.restore();
  }
  function drawDragonfly() {
    const x = 640 + 560 * Math.sin(time * .33), y = 520 + 60 * Math.sin(time * .7) + 24 * Math.sin(time * 1.9), a = Math.cos(time * .33) * .35;
    dfly.x = x; dfly.y = y;
    g.save(); g.translate(x, y); g.rotate(a * .4); if (Math.cos(time * .33) < 0) g.scale(-1, 1);
    const fl = .3 + .7 * Math.abs(Math.sin(time * 38));
    g.fillStyle = 'rgba(235,248,255,.6)'; g.strokeStyle = 'rgba(120,170,200,.6)'; g.lineWidth = 1.5;
    for (const [wx, wy] of [[4, -1], [-6, -1]]) for (const d of [-1, 1]) { g.beginPath(); g.ellipse(wx, wy + d * 9 * fl, 17, 5.5 * fl + 1, d * -.25, 0, TAU); g.fill(); g.stroke(); }
    g.fillStyle = '#2fbf9f'; g.beginPath(); g.ellipse(-4, 0, 24, 3.2, 0, 0, TAU); g.fill();
    g.fillStyle = '#1e8f9c'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-10 - i * 7, 0, 2.2, 0, TAU); g.fill(); }
    g.fillStyle = '#3a8fe0'; g.beginPath(); g.arc(21, 0, 5, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(23, -1.5, 1.6, 0, TAU); g.fill();
    g.restore();
  }
  function drawFireflies() {
    const a = clamp((tod - .72) * 4, 0, 1); if (a <= 0) return;
    const r = seeded(55);
    for (let i = 0; i < 12; i++) {
      const x = 80 + r() * 1760 + Math.sin(time * .5 + i) * 40, y = 480 + r() * 330 + Math.cos(time * .6 + i * 2) * 26, k = a * (.5 + .5 * Math.sin(time * 2.2 + i * 1.7));
      g.fillStyle = `rgba(255,240,140,${.16 * k})`; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,244,160,${.55 * k})`; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,255,230,${k})`; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
    }
  }

  /* ---------------- ducks (one drawing routine for ducklings and mother) ---------------- */
  function headPose(st, o) {
    const mom = st.mom, sx = o.stretch || 0, sd = o.sad || 0;
    return { r: mom ? 22 : 25, hx: (mom ? 22 : 24) + (mom ? 10 : 5) * sx + 4 * sd, hy: (mom ? -82 : -68) - (mom ? 32 : 12) * sx + 24 * sd, tilt: -.3 * sx + .35 * sd };
  }
  // o: x, y (feet), s, face (-1 to 1), walk 0..1, ph, swim 0..1, blink, stretch, open, sad, happy, flap, idle, rot
  function drawBird(st, o) {
    const mom = st.mom, h = headPose(st, o), sw = o.swim || 0, wk = o.walk || 0, ph = o.ph || 0, r = h.r, op = o.open || 0, sd = o.sad || 0;
    g.save(); g.translate(o.x, o.y);
    if (sw < .5) { g.fillStyle = 'rgba(40,90,40,.22)'; g.beginPath(); g.ellipse(0, 3, 46 * o.s, 9 * o.s, 0, 0, TAU); g.fill(); }
    g.scale((o.face === undefined ? 1 : o.face) * o.s, o.s * (1 + .018 * (o.idle || 0)));
    if (o.rot) { g.translate(0, -38); g.rotate(o.rot); g.translate(0, 38); }
    g.rotate(Math.sin(ph) * .15 * wk); g.translate(0, -Math.abs(Math.sin(ph)) * 7 * wk);
    g.lineJoin = g.lineCap = 'round';
    g.save();
    if (sw > 0) { g.beginPath(); g.rect(-160, -420, 320, 420 - 14 * sw); g.clip(); }
    if (sw < .6) for (const d of [0, 1]) { // feet
      const lift = wk * Math.max(0, Math.sin(ph + d * Math.PI)) * 10, fx0 = d ? 14 : -8;
      g.strokeStyle = st.feet; g.lineWidth = 6; g.beginPath(); g.moveTo(fx0, -16); g.lineTo(fx0, -4 - lift); g.stroke();
      g.fillStyle = st.feet; g.beginPath(); g.ellipse(fx0 + 5, -3 - lift, 14, 5, 0, 0, TAU); g.fill();
    }
    const wag = (sw > .4 || o.happy) ? Math.sin(time * 9) * 4 : 0; // tail
    g.fillStyle = st.body; g.strokeStyle = st.dark; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-32, -34); g.quadraticCurveTo(-58, -50 + wag, -62, -70 + wag); g.quadraticCurveTo(-44, -60, -26, -52); g.closePath(); g.fill(); g.stroke();
    const nk = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(10, -46); g.quadraticCurveTo(h.hx - 14, (h.hy - 46) / 2 - 6, h.hx - 2, h.hy + 8); g.stroke(); };
    nk((mom ? 32 : 28) + 5, st.dark); nk(mom ? 32 : 28, st.body);
    g.fillStyle = st.body; g.strokeStyle = st.dark; g.lineWidth = 3; // fluffy rim, then body
    for (let a = -.15 * Math.PI; a < 1.4 * Math.PI; a += .15 * Math.PI) { g.beginPath(); g.arc(Math.cos(a) * 41, -34 + Math.sin(a) * 29, mom ? 5 : 8, 0, TAU); g.fill(); g.stroke(); }
    const bg = g.createRadialGradient(-10, -52, 4, 0, -34, 54); bg.addColorStop(0, st.light); bg.addColorStop(1, st.body);
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, -34, 42, 30, 0, 0, TAU); g.fill();
    g.fillStyle = st.belly; g.globalAlpha = .7; g.beginPath(); g.ellipse(10, -24, 24, 15, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.save(); g.translate(-6, -36); g.rotate(-.18 + sd * .5 + (o.flap || 0) * .55); // wing
    g.fillStyle = st.wing; g.strokeStyle = st.dark; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 0, 25, 14, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-12, 2); g.quadraticCurveTo(0, 8, 12, 2); g.stroke(); g.restore();
    g.save(); g.translate(h.hx, h.hy); g.rotate(h.tilt); // head
    g.save(); g.translate(r * .8, r * .5 + op * 9); g.rotate(op * .3); g.fillStyle = st.bill2; g.beginPath(); g.ellipse(0, 0, 12, 5.5, 0, 0, TAU); g.fill(); g.restore();
    if (op > .08) { g.fillStyle = '#8c3a3a'; g.beginPath(); g.ellipse(r * .9, r * .42 + op * 3, 11, 1 + op * 6.5, 0, 0, TAU); g.fill(); }
    const hg = g.createRadialGradient(-7, -8, 3, 0, 0, r + 4); hg.addColorStop(0, st.light); hg.addColorStop(1, st.body);
    g.fillStyle = hg; g.strokeStyle = st.dark; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke();
    if (!mom) { g.fillStyle = st.body; g.lineWidth = 2; for (const k of [-1, 0, 1]) { g.beginPath(); g.ellipse(k * 5 - 3, -r - 1 + Math.abs(k) * 2, 3.2, 7, k * .5, 0, TAU); g.fill(); g.stroke(); } }
    g.fillStyle = st.bill; g.strokeStyle = st.bill2; g.lineWidth = 2; g.beginPath(); g.ellipse(r * .92, r * .12, 15, 7.5, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = st.bill2; g.beginPath(); g.arc(r * 1.05, r * .04, 1.6, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,120,130,.35)'; g.beginPath(); g.ellipse(r * .25, r * .5, 6, 4, 0, 0, TAU); g.fill();
    const ex = r * .4, ey = mom ? r * .1 : -r * .1;
    if ((o.happy || 0) > .5) { g.strokeStyle = '#3a2a22'; g.lineWidth = 3; g.beginPath(); g.arc(ex, ey + 3, 5, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
    else {
      g.save(); g.translate(ex + sd * 1.5, ey + sd * 1.5); g.scale(1, Math.max(.1, 1 - .9 * (o.blink || 0)));
      g.fillStyle = '#2b2220'; g.beginPath(); g.arc(0, 0, mom ? 4.6 : 5.4, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-1.6, -1.8, 1.7, 0, TAU); g.fill(); g.restore();
    }
    if (sd > .3) { g.strokeStyle = '#6b4a1c'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(ex - 7, ey - 6); g.lineTo(ex + 5, ey - 12 * sd - 1); g.stroke(); }
    if (mom) { // little blue bonnet with a ruffle, flower and bow
      const bgr = g.createLinearGradient(0, -r - 6, 0, -8); bgr.addColorStop(0, '#8fc3f5'); bgr.addColorStop(1, '#4f8fd8');
      g.fillStyle = bgr; g.strokeStyle = '#3b74b8'; g.lineWidth = 2.5; g.beginPath(); g.arc(-4, -8, r + 4, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e6f1ff'; g.strokeStyle = '#8bb6e8'; g.lineWidth = 2;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-r - 1 + i * (r * .5), -8, 4.6, 0, TAU); g.fill(); g.stroke(); }
      g.fillStyle = '#ff9bc0'; g.beginPath(); g.arc(-6, -r - 2, 5.5, 0, TAU); g.fill(); g.fillStyle = '#ffe066'; g.beginPath(); g.arc(-6, -r - 2, 2.2, 0, TAU); g.fill();
      g.strokeStyle = '#4f8fd8'; g.lineWidth = 3; g.beginPath(); g.moveTo(-r * .7, -3); g.quadraticCurveTo(-r * .6, r * .5, -4, r * .95); g.stroke();
      g.fillStyle = '#4f8fd8'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(-4 + d * 6, r * .95 + 2, 6.5, 3.4, d * .5, 0, TAU); g.fill(); }
      g.beginPath(); g.arc(-4, r * .95, 3, 0, TAU); g.fill();
    }
    g.restore(); // head
    g.restore(); // swim clip
    if (sw > 0) { g.globalAlpha = sw; g.fillStyle = 'rgba(90,175,228,.5)'; g.beginPath(); g.ellipse(0, -12, 58, 12, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3.5; g.stroke(); g.globalAlpha = 1; }
    g.restore();
  }

  /* ---------------- state per line ---------------- */
  function stateAfter(i) {
    const S = { p: [1, 1, 1, 1, 1], mp: P_HOME, quack: false, sad: 0, swim: 0, circ: 0, happy: 0, tod: TOD[0], tumble: false };
    if (i < 0) { S.p = [0, 0, 0, 0, 0]; return S; }
    if (i >= NL) { S.p = [0, 0, 0, 0, 0]; S.mp = P_HOME2; S.swim = 1; S.circ = 1; S.happy = 1; S.tod = TOD[5]; return S; }
    const v = Math.floor(i / 4), k = i % 4; S.tod = TOD[v];
    if (v < 5) {
      const n = 5 - v;
      for (let r = 0; r < 5; r++) S.p[r] = k === 0 ? (r < n ? P_FOOT - r * .04 : 1) : k < 3 ? 1 : (r < n - 1 ? 0 : 1);
      if (k === 2) { S.mp = P_FOOT; S.quack = true; }
      else if (k === 3) { if (n === 1) { S.mp = P_FOOT; S.sad = 1; } else S.mp = P_HOME2; }
    } else {
      if (k === 0) { S.mp = lerp(P_FOOT, P_CROWN, .55); S.sad = 1; }
      else if (k === 1) { S.mp = 1; S.sad = 1; }
      else if (k === 2) { S.mp = P_CROWN; S.quack = true; }
      else { S.p = [0, 0, 0, 0, 0]; S.mp = P_HOME2; S.happy = 0; S.tumble = true; }
    }
    return S;
  }
  function snap(S) {
    ducks.forEach((d, r) => { d.p = d.tp = S.p[r]; d.wait = 0; d.circ = d.circT = S.circ; d.tumble = S.tumble; d.home = d.p < .02; d.moving = false; d.walkA = 0; });
    Object.assign(mom, { mp: S.mp, tmp: S.mp, sad: S.sad, sadT: S.sad, swim: S.swim, swimT: S.swim, happy: S.happy, happyT: S.happy, stretch: 0, stretchT: 0, open: 0, qt: 9, walking: false, walkA: 0 });
    mom.q.pending = 0; tod = todT = S.tod; celeb = 0; bubbles.length = 0; confetti.clear(); fx.clear();
  }
  function animate(S, i) {
    const k = i % 4;
    ducks.forEach((d, r) => {
      d.tp = S.p[r]; d.circT = S.circ; d.tumble = S.tumble;
      d.wait = d.tp !== d.p ? r * (k === 3 || i >= NL ? .6 : .42) : 0; // one by one, the first duck leads
    });
    mom.tmp = S.mp; mom.sadT = S.sad; mom.swimT = S.swim; mom.happyT = S.happy; todT = S.tod;
    mom.q.pending = S.quack ? 4 : 0; mom.q.timer = .45;
  }
  function doQuack() {
    mom.qt = 0; Sfx.quack();
    const m = momMouth(); bubbles.push({ x: clamp(m.x + m.f * 70, 120, 1800), y: Math.max(150, m.y - 90), f: m.f, t: 0 });
  }
  function momPos() {
    const pp = pathAt(mom.mp), e = ease(clamp(mom.swim, 0, 1));
    return { x: lerp(pp.x, POND_C.x, e), y: lerp(pp.y, POND_C.y, e) - Math.sin(Math.PI * clamp(mom.swim, 0, 1)) * 60 - mom.happy * Math.abs(Math.sin(time * 5)) * 8 };
  }
  function momMouth() {
    const pp = momPos(), s = MOM_S * depth(pp.y), h = headPose(MOM, { stretch: mom.stretch, sad: mom.sad });
    return { x: pp.x + mom.fs * (h.hx + h.r + 10) * s, y: pp.y + (h.hy + 4) * s, f: mom.fs >= 0 ? 1 : -1 };
  }
  function pondPos(d) {
    const sx = d.slot[0] + Math.sin(time * .6 + d.r * 1.3) * 9, sy = d.slot[1] + Math.sin(time * .8 + d.r * 2.1) * 4;
    if (d.circ <= .001) return { x: sx, y: sy };
    const a = time * .95 + d.r * TAU / 5, e = ease(clamp(d.circ, 0, 1));
    d.orbF = -Math.sin(a) >= 0 ? 1 : -1;
    return { x: lerp(sx, PC.x + Math.cos(a) * 205, e), y: lerp(sy, PC.y + 14 + Math.sin(a) * 68, e) };
  }
  function duckGeom(d) {
    const pond = pondPos(d), u = clamp(d.p / .1, 0, 1), pp = pathAt(d.p), e = ease(u);
    return { x: lerp(pond.x, pp.x, e), y: lerp(pond.y, pp.y, e) - Math.sin(Math.PI * u) * (d.moving ? 55 : 0), swim: clamp(1 - u * 2.2, 0, 1) };
  }
  function drawDuck(d) {
    const q = duckGeom(d), sw = q.swim, bob = sw > 0 ? Math.sin(time * 2 + d.r) * 3 * sw : 0, hp = mom.happy > .5 && d.p < .02 ? 1 : 0;
    let rot = 0;
    if (d.tumble && d.p < P_CROWN) rot = clamp((P_CROWN - d.p) / (P_CROWN - P_FOOT), 0, 1) * TAU * 3;
    drawBird(d.pal, { x: q.x, y: q.y + bob, s: d.s * depth(q.y), face: d.fs, walk: rot ? 0 : d.walkA, ph: d.ph, swim: sw, blink: d.blink, rot, idle: Math.sin(time * 2.4 + d.r), happy: hp, flap: Math.sin(time * 12 + d.r) * hp });
  }
  function drawMom() {
    const pp = momPos(), m = mom;
    drawBird(MOM, { x: pp.x, y: pp.y, s: MOM_S * depth(pp.y), face: m.fs, walk: m.walkA, ph: m.ph, swim: clamp((m.swim - .35) / .4, 0, 1), blink: m.blink, stretch: m.stretch, open: m.open, sad: m.sad, happy: m.happy > .5 ? 1 : 0, flap: Math.sin(time * 13) * m.happy, idle: Math.sin(time * 2) });
  }
  function drawBubble(b) {
    const k = easeBack(clamp(b.t / .22, 0, 1)), a = clamp((1 - b.t) / .3, 0, 1);
    g.save(); g.globalAlpha = a; g.translate(b.x, b.y - b.t * 24); g.scale(k, k);
    g.fillStyle = '#fff'; g.strokeStyle = '#f0a030'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-b.f * 34, 24); g.lineTo(-b.f * 62, 62); g.lineTo(-b.f * 6, 26); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); D.roundRect(g, -82, -34, 164, 64, 30); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-b.f * 34 + 1, 25); g.lineTo(-b.f * 8 - 1, 25); g.lineTo(-b.f * 8 - 1, 31); g.lineTo(-b.f * 34 + 1, 31); g.closePath(); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = '#d9731a'; g.font = 'bold 36px "Trebuchet MS","Arial Rounded MT Bold",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Quack!', 0, -2);
    g.restore();
  }
  // Five badges at the top: colour when the duckling is home in the pond, grey while away.
  function drawBadges() {
    let n = 0;
    ducks.forEach((d, r) => {
      const home = d.p < .02; if (home) n++;
      const st = home ? d.pal : GRAY, k = 1 + .35 * Math.sin(Math.PI * clamp(1 - d.pop, 0, 1)) * (d.pop > 0 ? 1 : 0);
      g.save(); g.translate(960 + (r - 2) * 104, 68); g.scale(k, k);
      g.fillStyle = 'rgba(40,60,90,.18)'; g.beginPath(); g.arc(2, 6, 41, 0, TAU); g.fill();
      g.fillStyle = home ? '#fffaf0' : '#eef0f2'; g.strokeStyle = home ? '#ffb703' : '#c3c8cd'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = st.body; g.strokeStyle = st.dark; g.lineWidth = 2.5; g.beginPath(); g.arc(-2, 3, 21, 0, TAU); g.fill(); g.stroke();
      for (const t of [-1, 0, 1]) { g.beginPath(); g.ellipse(t * 5 - 4, -19 + Math.abs(t) * 2, 3, 6.5, t * .5, 0, TAU); g.fill(); g.stroke(); }
      g.fillStyle = st.bill; g.beginPath(); g.ellipse(20, 8, 10, 6, 0, 0, TAU); g.fill();
      g.fillStyle = home ? '#2b2220' : '#6b7077'; g.beginPath(); g.arc(7, -1, 3.6, 0, TAU); g.fill();
      g.restore();
    });
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#ffb703'; g.lineWidth = 5; g.beginPath(); D.roundRect(g, 1252, 38, 76, 60, 28); g.fill(); g.stroke();
    g.fillStyle = '#c4620f'; g.font = 'bold 44px "Trebuchet MS","Arial Rounded MT Bold",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 1290, 70);
  }

  /* ---------------- the song module ---------------- */
  SingAlong.register({
    id: 'ducks',
    title: 'Five Little Ducks',
    theme: { band: '#fff8e1', ink: '#3a3320', accent: '#e8851a' },
    bpm: 108,
    tunes: {
      out: 'G E E E F E D D:2',
      hill: 'D D E F E D C C:2',
      quack: 'G E E E F E D D:2',
      back: 'D D E F E D D C C:2'
    },
    actionLabel: 'Quack',
    lines,

    init(api) {
      D = api.Draw; Sfx = api.Sfx; W = api.W; H = api.H; TAU = D.TAU;
      clamp = D.clamp; lerp = D.lerp; ease = D.easeInOut; easeBack = D.easeOutBack; seeded = D.seeded; rnd = api.rand;
      // Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: scratch buffer so only the background gets the light tint
      bgBuf = D.cache(W, H, () => {}); bgCtx = bgBuf.getContext('2d');
      bgFar = D.cache(W, H, paintFar); bgHill = D.cache(W, H, paintHill); bgPond = D.cache(W, H, paintPond);
      fx = D.makeSplashes(); confetti = D.makeConfetti(); clouds = D.makeClouds();
      ducks = [0, 1, 2, 3, 4].map(r => ({ r, s: SIZES[r], pal: ducklingStyle(r), slot: SLOTS[r], p: 0, tp: 0, wait: 0, ph: r * 1.7, face: r % 2 ? -1 : 1, fs: r % 2 ? -1 : 1, orbF: 1, blink: 0, bt: -1, nb: rnd(1, 4), walkA: 0, home: true, pop: 0, circ: 0, circT: 0, tumble: false, moving: false, nextRing: rnd(1, 3) }));
      mom = { mp: P_HOME, tmp: P_HOME, swim: 0, swimT: 0, sad: 0, sadT: 0, happy: 0, happyT: 0, stretch: 0, stretchT: 0, open: 0, qt: 9, q: { pending: 0, timer: 0 }, face: -1, fs: -1, ph: 0, walkA: 0, walking: false, blink: 0, bt: -1, nb: rnd(2, 5) };
    },

    reset() { snap(stateAfter(-1)); },

    onLine(i, line, dir) {
      if (dir < 0) snap(stateAfter(i - 1)); // rewind to the end of the earlier line, then play this line again
      animate(stateAfter(i), i);
      if (i >= NL) celeb = 6;
    },

    action() { doQuack(); },

    update(dt, t) {
      time = t; D.updateClouds(clouds, dt);
      tod += (todT - tod) * Math.min(1, dt * .7);
      for (const d of ducks) {
        if (d.bt < 0 && time > d.nb) { d.bt = 0; d.nb = time + rnd(2, 6); }
        if (d.bt >= 0) { d.bt += dt; d.blink = d.bt < .16 ? Math.sin(Math.PI * d.bt / .16) : 0; if (d.bt >= .16) { d.bt = -1; d.blink = 0; } }
        d.pop = Math.max(0, d.pop - dt * 1.6);
        let mv = false;
        if (d.wait > 0) d.wait -= dt;
        else if (d.p !== d.tp) {
          const dr = Math.sign(d.tp - d.p), step = SPEED * dt, was = d.p;
          d.p = Math.abs(d.tp - d.p) <= step ? d.tp : d.p + dr * step; mv = true;
          const tx = tanX(d.p) * dr; if (d.p > .04 && Math.abs(tx) > .2) d.face = tx > 0 ? 1 : -1;
          if (d.p === 0 && was > 0) { const pp = pondPos(d); fx.splash(pp.x, pp.y); Sfx.splash(); }
        }
        d.moving = mv; if (mv) d.ph += dt * 10;
        d.walkA += ((mv && d.p > .06 ? 1 : 0) - d.walkA) * Math.min(1, dt * 10);
        d.circ += (d.circT - d.circ) * Math.min(1, dt * 1.5);
        if (d.circ > .5 && d.p < .02) d.face = d.orbF;
        d.fs += (d.face - d.fs) * Math.min(1, dt * 9);
        const home = d.p < .02; if (home !== d.home) { d.home = home; d.pop = 1; }
        d.nextRing -= dt; if (d.nextRing < 0) { d.nextRing = rnd(2, 4); if (home) { const pp = pondPos(d); fx.ring(pp.x, pp.y + 4, 0, .5); } }
      }
      const m = mom; m.walking = false;
      if (m.bt < 0 && time > m.nb) { m.bt = 0; m.nb = time + rnd(2, 6); }
      if (m.bt >= 0) { m.bt += dt; m.blink = m.bt < .16 ? Math.sin(Math.PI * m.bt / .16) : 0; if (m.bt >= .16) { m.bt = -1; m.blink = 0; } }
      if (m.swimT === 0 && m.swim === 0 && m.mp !== m.tmp) {
        const dr = Math.sign(m.tmp - m.mp), step = MSPEED * dt;
        m.mp = Math.abs(m.tmp - m.mp) <= step ? m.tmp : m.mp + dr * step; m.walking = true; m.ph += dt * 8.5;
        const tx = tanX(m.mp) * dr; if (Math.abs(tx) > .2) m.face = tx > 0 ? 1 : -1;
      }
      m.walkA += ((m.walking ? 1 : 0) - m.walkA) * Math.min(1, dt * 10);
      if (!m.walking) { if (m.q.pending > 0 || m.qt < .6 || m.sadT > .5) m.face = 1; else if (m.mp < .2) m.face = -1; }
      m.fs += (m.face - m.fs) * Math.min(1, dt * 9);
      const sw0 = m.swim; m.swim += clamp(m.swimT - m.swim, -1.2 * dt, 1.2 * dt);
      if (sw0 < .5 && m.swim >= .5) { fx.splash(POND_C.x, POND_C.y); Sfx.splash(); }
      m.sad += (m.sadT - m.sad) * Math.min(1, dt * 3); m.happy += (m.happyT - m.happy) * Math.min(1, dt * 3);
      m.qt += dt;
      if (m.q.pending > 0 && !m.walking && m.mp === m.tmp) { m.q.timer -= dt; if (m.q.timer <= 0) { doQuack(); m.q.pending--; m.q.timer = .65; } }
      m.open = m.qt < .42 ? Math.sin(Math.PI * m.qt / .42) : 0;
      m.stretchT = (m.q.pending > 0 || m.qt < .55) ? 1 - m.sad * .7 : 0;
      m.stretch += (m.stretchT - m.stretch) * Math.min(1, dt * 10);
      for (const b of bubbles) b.t += dt;
      while (bubbles.length && bubbles[0].t > 1) bubbles.shift();
      fx.update(dt);
      if (celeb > 0) { celeb -= dt; confetti.spawn(Math.ceil(dt * 70)); if (rnd() < dt * 1.4) { const d = ducks[(rnd() * 5) | 0], pp = pondPos(d); fx.splash(pp.x, pp.y); Sfx.splash(); } }
      confetti.update(dt, time);
    },

    draw(ctx, t) {
      // Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: background (sky to lily pads) is drawn into an offscreen buffer and tinted there, so the ducks keep their true colours (white mother duck no longer turns pink).
      const out = ctx; g = bgCtx; time = t;
      drawSky(); D.drawClouds(g, clouds, false);
      g.drawImage(bgFar, 0, 0);
      // ducks that are over the hill are drawn first so the hill hides them
      for (const d of ducks) if (d.p >= P_BEHIND && d.p < .985) drawDuck(d);
      if (mom.swim === 0 && mom.mp >= P_BEHIND && mom.mp < .985) drawMom();
      g.drawImage(bgHill, 0, 0); drawTree();
      g.drawImage(bgPond, 0, 0); drawPondWater();
      reeds.forEach(drawReed); pads.forEach(drawPad);
      fx.drawRings(g);
      // light of the day: warm, then golden, then evening (background only)
      g.globalCompositeOperation = 'multiply'; g.fillStyle = rgb(keyAt(TINT, tod)); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
      out.drawImage(bgBuf, 0, 0); g = out;
      const front = ducks.filter(d => d.p < P_BEHIND).map(d => ({ y: duckGeom(d).y, f: () => drawDuck(d) }));
      if (!(mom.swim === 0 && mom.mp >= P_BEHIND)) front.push({ y: momPos().y, f: drawMom });
      front.sort((a, b) => a.y - b.y).forEach(o => o.f());
      drawDragonfly();
      fx.drawDrops(g);
      drawFireflies();
      if (mom.happy > .5 && mom.swim > .9) { g.fillStyle = '#fff6a8'; for (let i = 0; i < 6; i++) D.twinkle(g, POND_C.x + Math.cos(i * 1.05 + time * .4) * 300, POND_C.y - 150 + Math.sin(i * 2.1) * 60, 18, time, i); }
      bubbles.forEach(drawBubble);
      drawBadges();
      confetti.draw(g);
      g.globalAlpha = 1;
    }
  });
})();
