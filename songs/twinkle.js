// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: Twinkle, Twinkle, Little Star scene and lyrics as a Sing-Along Stage song module (night picture-book scene with a teddy bear, a smiling star, a diamond flash, fireflies, an owl and a shooting-star action).
(function () {
  'use strict';
  const W = 1920, H = 1080, TAU = Math.PI * 2;
  let D, Sfx, g, clamp, lerp, seeded, rnd;

  /* ---------------- lyrics ---------------- */
  // Words in *asterisks* are the learning words. Cues drive the scene in onLine.
  const lines = [
    { text: '*Twinkle*, *twinkle*, little *star*', cue: 'twinkle' },
    { text: 'How I wonder what you are', cue: 'wonder' },
    { text: '*Up* above the world so *high*', cue: 'up' },
    { text: 'Like a *diamond* in the *sky*', cue: 'diamond' },
    { text: 'Twinkle, twinkle, little star', cue: 'twinkle' },
    { text: 'How I wonder what you are', cue: 'wonder' },
    { text: 'When the blazing *sun* is gone', cue: 'sunset' },
    { text: 'When he nothing shines upon', cue: 'dusk' },
    { text: 'Then you show your little *light*', cue: 'beam' },
    { text: 'Twinkle, twinkle, all the *night*', cue: 'night' },
    { text: 'Twinkle, twinkle, little star', cue: 'twinkle' },
    { text: 'How I wonder what you are', cue: 'wonder' }
  ];
  // How many small stars are in the sky once line i is current. The sky fills up over the song.
  const STAR_COUNT = [10, 10, 10, 10, 22, 22, 22, 22, 26, 40, 54, 54];
  const POOL = 60;

  /* ---------------- palette and geometry ---------------- */
  const FUR = '#c58a55', FUR_D = '#9c6a3f', FUR_L = '#efd0a2', PJ = '#7a9be0', PJ_D = '#5675c4', CREAM = '#fff0b8';
  const MOON = { x: 1560, y: 185, r: 82 };
  const BEAR = { x: 430, y: 0, s: 1.1 };
  const STAR_X = 960, STAR_Y = 300;
  // Hill tops. Each layer is a function of x so the village, the bear and the tree can sit exactly on them.
  const farY = x => 650 + 38 * Math.sin(x / 280 + 2) + 22 * Math.sin(x / 120);
  const midY = x => 745 + 22 * Math.sin(x / 240 + .5) + 12 * Math.sin(x / 90);
  const nearY = x => 820 - 120 * Math.exp(-Math.pow((x - 430) / 300, 2)) + 18 * Math.sin(x / 190 + 1);
  BEAR.y = nearY(BEAR.x) + 10;

  const HOUSES = [[800, 84, 66, '#39467a', 1], [930, 96, 74, '#43407a', 2], [1060, 80, 60, '#34507a', 1], [1190, 100, 76, '#44457c', 2], [1325, 86, 64, '#3a4a80', 1], [1450, 78, 58, '#3f4579', 1]];
  const WIN_ORDER = [3, 0, 6, 2, 7, 4, 1, 5]; // which window goes dark when, so it is not left to right
  const wins = [];  // {x, y} in scene coordinates, filled while painting the land
  const CLOUDS_SRC = [[300, 170, 1, 10], [900, 110, .8, 8], [1380, 320, .9, 12]];

  /* ---------------- state ---------------- */
  let bgc = null, land = null, clouds = [], pool = [], flies = [], windows = [], sparks = [], shoots = [];
  let S = null;
  const bearBlink = { bt: -1, next: 2, bq: 0 }, owlBlink = { bt: -1, next: 3, bq: 0 }, starBlink = { bt: -1, next: 4, bq: 0 };
  let sx = STAR_X, sy = STAR_Y; // current big star center on screen (set in draw)

  function freshState() {
    return {
      count: 0, rise: 0, riseTarget: 0, burstT: -1, gemT: -1, gemAmt: 0, wonderT: -1, tilt: 0, sunT: -1,
      fireA: 0, fireTarget: 0, beamA: 0, beamTarget: 0, owlA: 0, owlTarget: 0, endT: -1, waveA: 0, sleepy: 0, sparkWait: 0, thinkSeen: 0
    };
  }

  /* ---------------- static painting (cached once) ---------------- */
  function paintSky(c) {
    const s = c.createLinearGradient(0, 0, 0, 760);
    s.addColorStop(0, '#0a1240'); s.addColorStop(.55, '#222f7c'); s.addColorStop(1, '#4d5aa8');
    c.fillStyle = s; c.fillRect(0, 0, W, H);
  }
  function layer(c, fn, c0, c1, rim) {
    const gr = c.createLinearGradient(0, 560, 0, H + 60); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    c.beginPath(); c.moveTo(0, H + 60);
    for (let x = 0; x <= W; x += 20) c.lineTo(x, fn(x));
    c.lineTo(W, H + 60); c.closePath(); c.fillStyle = gr; c.fill();
    c.beginPath(); for (let x = 0; x <= W; x += 20) c[x ? 'lineTo' : 'moveTo'](x, fn(x));
    c.lineWidth = 3; c.strokeStyle = rim; c.stroke();
  }
  function pine(c, x, y, s) {
    c.fillStyle = '#121a47';
    c.beginPath(); c.moveTo(x, y - 110 * s); c.lineTo(x + 30 * s, y - 40 * s); c.lineTo(x - 30 * s, y - 40 * s); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x, y - 80 * s); c.lineTo(x + 40 * s, y - 8 * s); c.lineTo(x - 40 * s, y - 8 * s); c.closePath(); c.fill();
    c.fillRect(x - 5 * s, y - 10 * s, 10 * s, 16 * s);
  }
  function house(c, h) {
    const [cx, w, ht, col, nWin] = h, gy = midY(cx) + 8;
    c.lineJoin = 'round';
    c.fillStyle = '#2a2a63'; c.fillRect(cx + w * .2, gy - ht - 36, 14, 40); // chimney
    c.fillStyle = col; c.beginPath(); D.roundRect(c, cx - w / 2, gy - ht, w, ht, 6); c.fill();
    c.fillStyle = '#5a3a6e'; c.strokeStyle = '#5a3a6e'; c.lineWidth = 10;
    c.beginPath(); c.moveTo(cx - w / 2 - 6, gy - ht + 2); c.lineTo(cx, gy - ht - ht * .62); c.lineTo(cx + w / 2 + 6, gy - ht + 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#1d1840'; c.beginPath(); D.roundRect(c, cx - 9, gy - 32, 18, 32, 8); c.fill(); // door
    if (nWin === 2) { wins.push({ x: cx - w * .28, y: gy - ht * .78 }); wins.push({ x: cx + w * .28, y: gy - ht * .78 }); }
    else wins.push({ x: cx - w * .26, y: gy - ht * .75 });
  }
  function paintLand(c) {
    wins.length = 0;
    layer(c, farY, '#2d3b78', '#1c2658', 'rgba(170,185,255,.22)');
    layer(c, midY, '#212f66', '#161f4c', 'rgba(170,185,255,.2)');
    [[150, 3], [215, 2], [640, 2], [700, 1.5], [1560, 2], [1640, 2.4], [1770, 1.7], [1860, 2.2]].forEach(([x, s]) => pine(c, x, midY(x) + 10, s));
    HOUSES.forEach(h => house(c, h));
    layer(c, nearY, '#16204a', '#0c1230', 'rgba(170,185,255,.25)');
    // a little grass and flowers on the bear's hill
    const r = seeded(9);
    for (let i = 0; i < 26; i++) {
      const x = 260 + r() * 340, y = nearY(x) + 14 + r() * 40;
      c.fillStyle = i % 3 ? '#2b4a6a' : '#e9a0c5'; c.beginPath(); c.arc(x, y, i % 3 ? 5 : 4, 0, TAU); c.fill();
    }
  }

  /* ---------------- small drawing helpers ---------------- */
  function starPath(c, x, y, R, rot, inner) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? R * inner : R, a = rot - Math.PI / 2 + i * TAU / 10;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
  }
  function blinkStep(o, dt, lo, hi) {
    if (o.bt >= 0) { o.bt += dt; if (o.bt > .2) { o.bt = -1; if (o.bq > 0) { o.bq--; o.bt = 0; } } }
    else { o.next -= dt; if (o.next <= 0) { o.bt = 0; o.next = rnd(lo, hi); } }
  }
  const blinkAmt = o => o.bt >= 0 ? Math.sin(Math.PI * o.bt / .2) : 0;
  function ell(x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fill(); }
  function spark(x, y, n, spread, cols) {
    cols = cols || ['#fff6c8', '#ffe28a', '#cfe4ff', '#ffd6f0'];
    for (let i = 0; i < n && sparks.length < 220; i++) {
      const a = rnd(TAU), v = rnd(20, spread || 90);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0, max: rnd(.9, 1.7), r: rnd(6, 13), rot: rnd(TAU), col: cols[(Math.random() * cols.length) | 0] });
    }
  }

  /* ---------------- scene pieces ---------------- */
  function drawMoon(t) {
    const { x, y, r } = MOON;
    const gl = g.createRadialGradient(x, y, r * .4, x, y, r * 3.2);
    gl.addColorStop(0, 'rgba(220,228,255,.45)'); gl.addColorStop(1, 'rgba(220,228,255,0)');
    g.fillStyle = gl; g.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    const b = g.createRadialGradient(x - r * .5, y - r * .3, r * .1, x, y, r); b.addColorStop(0, '#fffbe0'); b.addColorStop(1, '#f2e6a8');
    g.fillStyle = b; g.beginPath(); g.rect(x - r, y - r, r * 2, r * 2);
    g.moveTo(x + r * 1.32, y - r * .06); g.arc(x + r * .46, y - r * .06, r * .86, 0, TAU); g.fill('evenodd'); // crescent: the big disc minus an offset disc
    g.restore();
    // sleepy face on the thick edge
    g.strokeStyle = '#8a7a50'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - r * .86, y - r * .12); g.quadraticCurveTo(x - r * .74, y - r * .02, x - r * .6, y - r * .12); g.stroke();
    g.beginPath(); g.moveTo(x - r * .76, y + r * .28); g.quadraticCurveTo(x - r * .68, y + r * .36, x - r * .6, y + r * .27); g.stroke();
    g.fillStyle = 'rgba(240,150,150,.45)'; ell(x - r * .88, y + r * .14, 9, 6);
    // little floating z
    const k = (t * .35) % 1;
    g.save(); g.globalAlpha = Math.sin(k * Math.PI) * .8; g.fillStyle = '#e4eaff'; g.font = '800 ' + Math.round(26 + 12 * k) + 'px ui-rounded,system-ui,sans-serif';
    g.fillText('z', x + r * .95 + 14 * k, y - r * .6 - 70 * k); g.restore();
  }
  function drawFaintStars(t) {
    const r = seeded(31); g.fillStyle = '#fffbe0';
    for (let i = 0; i < 34; i++) {
      const x = r() * W, y = r() * 520, s = 1.5 + r() * 2, ph = r() * TAU;
      g.globalAlpha = .35 + .5 * (.5 + .5 * Math.sin(t * 1.4 + ph));
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawSunset() {
    const t = S.sunT; if (t < 0) return;
    const a = D.easeOut(clamp(t / .7, 0, 1)) * (1 - D.easeInOut(clamp((t - 1.3) / 3.2, 0, 1)));
    if (a <= .005) return;
    const gr = g.createLinearGradient(0, 380, 0, 800);
    gr.addColorStop(0, 'rgba(255,120,90,0)'); gr.addColorStop(.55, 'rgba(255,150,90,.75)'); gr.addColorStop(1, 'rgba(255,215,120,.95)');
    g.save(); g.globalAlpha = a * .8; g.fillStyle = gr; g.fillRect(0, 380, W, 420);
    const sun = g.createRadialGradient(1200, 740, 10, 1200, 740, 330);
    sun.addColorStop(0, 'rgba(255,230,150,.9)'); sun.addColorStop(1, 'rgba(255,200,110,0)');
    g.globalAlpha = a; g.fillStyle = sun; g.fillRect(800, 400, 800, 400);
    g.restore();
  }
  function drawSmallStars(t) {
    const syncK = S.endT >= 0 && S.endT < 4 ? .3 * (.5 + .5 * Math.sin(S.endT * 6)) : 0;
    for (const st of pool) {
      if (st.p <= .01) continue;
      const tw = .85 + .15 * Math.sin(t * 2 + st.ph);
      const sc = D.easeOutBack(clamp(st.p, 0, 1)) * (tw + syncK);
      g.save(); g.translate(st.x, st.y);
      g.globalAlpha = .18 * Math.min(1, st.p) * (st.p < .6 ? 2 : 1); g.fillStyle = st.col;
      g.beginPath(); g.arc(0, 0, st.r * 2.2 * sc, 0, TAU); g.fill();
      g.globalAlpha = Math.min(1, st.p * 1.4); g.fillStyle = st.col;
      if (st.kind) { starPath(g, 0, 0, st.r * 1.1 * sc, t * .15 + st.ph, .5); g.fill(); }
      else D.star(g, 0, 0, st.r * 1.5 * sc, t * .2 + st.ph, 4, .28);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  function drawGem(a, t) {
    // faceted diamond, about 170 wide, centered on (0,0)
    const P = { tl: [-46, -52], tr: [46, -52], ll: [-92, -12], rr: [92, -12], b: [0, 92], c: [0, -12], ml: [-34, -12], mr: [34, -12] };
    const poly = (pts, col) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = col; g.fill(); };
    g.save(); g.globalAlpha = a; g.lineJoin = 'round';
    poly([P.tl, P.tr, P.rr, P.b, P.ll], '#a9dcff');
    poly([P.tl, P.tr, P.mr, P.ml], '#f1fbff');
    poly([P.tl, P.ml, P.ll], '#cbb8ff');
    poly([P.tr, P.rr, P.mr], '#ffc9e6');
    poly([P.ll, P.ml, P.b], '#7fc3f5');
    poly([P.ml, P.mr, P.b], '#d8f1ff');
    poly([P.mr, P.rr, P.b], '#9fd0ff');
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5;
    g.beginPath(); [P.tl, P.tr, P.rr, P.b, P.ll].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(P.ll[0], P.ll[1]); g.lineTo(P.rr[0], P.rr[1]); g.moveTo(P.ml[0], P.ml[1]); g.lineTo(P.b[0], P.b[1]); g.moveTo(P.mr[0], P.mr[1]); g.lineTo(P.b[0], P.b[1]); g.stroke();
    // rainbow glints
    for (let i = 0; i < 7; i++) {
      const ang = i * TAU / 7 + t * .8, d = 112 + 12 * Math.sin(t * 4 + i), k = .5 + .5 * Math.sin(t * 6 + i * 1.7);
      g.fillStyle = 'hsl(' + ((t * 160 + i * 52) % 360) + ',95%,72%)'; g.globalAlpha = a * (.4 + .6 * k);
      D.star(g, Math.cos(ang) * d, Math.sin(ang) * d * .9, 11 + 9 * k, ang, 4, .25);
    }
    g.restore();
  }
  function drawBigStar(t) {
    const rise = D.easeInOut(S.rise);
    sx = STAR_X; sy = STAR_Y - 90 * rise + 7 * Math.sin(t * 1.1);
    let pop = 1; if (S.burstT >= 0 && S.burstT < .5) pop = 1 + .24 * Math.sin(S.burstT / .5 * Math.PI);
    const sync = S.endT >= 0 && S.endT < 4 ? .1 * (.5 + .5 * Math.sin(S.endT * 6)) : 0;
    const sc = (1 + .04 * Math.sin(t * 2.2)) * pop + sync, gem = D.easeInOut(S.gemAmt);
    // glow
    const gl = g.createRadialGradient(sx, sy, 20, sx, sy, 300);
    gl.addColorStop(0, 'rgba(255,236,150,.55)'); gl.addColorStop(1, 'rgba(255,236,150,0)');
    g.globalAlpha = 1 - gem * .6; g.fillStyle = gl; g.fillRect(sx - 300, sy - 300, 600, 600);
    if (gem > .01) {
      const gb = g.createRadialGradient(sx, sy, 20, sx, sy, 300); gb.addColorStop(0, 'rgba(200,230,255,.6)'); gb.addColorStop(1, 'rgba(200,230,255,0)');
      g.globalAlpha = gem; g.fillStyle = gb; g.fillRect(sx - 300, sy - 300, 600, 600);
    }
    g.globalAlpha = 1;
    // star body with a soft rounded edge and a happy face
    if (gem < .99) {
      g.save(); g.translate(sx, sy); g.rotate(.05 * Math.sin(t * .9)); g.scale(sc, sc); g.globalAlpha = 1 - gem; g.lineJoin = 'round';
      const body = g.createRadialGradient(-20, -30, 10, 0, 0, 130); body.addColorStop(0, '#fff7b0'); body.addColorStop(1, '#ffc93c');
      g.fillStyle = body; g.strokeStyle = '#ffd75a'; g.lineWidth = 22;
      starPath(g, 0, 0, 104, 0, .52); g.stroke(); g.fill();
      const open = 1 - blinkAmt(starBlink);
      g.fillStyle = '#4a3320'; ell(-24, -6, 9, 12 * open + 1); ell(24, -6, 9, 12 * open + 1);
      g.fillStyle = '#fff'; if (open > .4) { ell(-21, -11, 3.4, 3.4); ell(27, -11, 3.4, 3.4); }
      g.fillStyle = 'rgba(255,130,130,.5)'; ell(-44, 14, 12, 8); ell(44, 14, 12, 8);
      g.strokeStyle = '#4a3320'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(0, 8, 20, .25, Math.PI - .25); g.stroke();
      g.restore();
    }
    if (gem > .01) { g.save(); g.translate(sx, sy); const k = .75 + .35 * D.easeOutBack(clamp(gem, 0, 1)); g.scale(k, k); drawGem(gem, t); g.restore(); }
    g.globalAlpha = 1;
    // happy sparkle burst
    if (S.burstT >= 0 && S.burstT < 1.1) {
      const k = S.burstT / 1.1;
      g.save(); g.globalAlpha = (1 - k) * .6; g.strokeStyle = '#fff0a8'; g.lineWidth = 8; g.beginPath(); g.arc(sx, sy, 110 + 230 * D.easeOut(k), 0, TAU); g.stroke(); g.restore();
      for (let i = 0; i < 10; i++) {
        const a = i * TAU / 10 + .3, d = 140 + D.easeOut(k) * 190;
        g.globalAlpha = 1 - k; g.fillStyle = i % 2 ? '#fff6c0' : '#ffd45a';
        D.star(g, sx + Math.cos(a) * d, sy + Math.sin(a) * d, 26 * (1 - k) + 5, a + k * 3, 4, .3);
      }
      g.globalAlpha = 1;
    }
  }
  function drawWindows() {
    for (let i = 0; i < wins.length; i++) {
      const w = wins[i], l = windows[i].lit;
      if (l > .02) {
        const gl = g.createRadialGradient(w.x, w.y, 4, w.x, w.y, 48); gl.addColorStop(0, 'rgba(255,200,100,.55)'); gl.addColorStop(1, 'rgba(255,200,100,0)');
        g.globalAlpha = l; g.fillStyle = gl; g.fillRect(w.x - 48, w.y - 48, 96, 96);
      }
      g.globalAlpha = 1; g.fillStyle = '#1b1f4f'; g.beginPath(); D.roundRect(g, w.x - 11, w.y - 12, 22, 24, 5); g.fill();
      if (l > .02) { g.globalAlpha = l; g.fillStyle = '#ffd477'; g.beginPath(); D.roundRect(g, w.x - 11, w.y - 12, 22, 24, 5); g.fill(); g.fillStyle = '#fff2c0'; g.fillRect(w.x - 9, w.y - 10, 18, 5); }
    }
    g.globalAlpha = 1;
  }
  function drawTreeAndOwl(t) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = '#1f3f55'; [[1700, 400, 104], [1620, 450, 70], [1792, 452, 76], [1700, 320, 84], [1760, 360, 60]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); });
    g.fillStyle = '#26506a'; [[1680, 380, 70], [1730, 330, 56], [1790, 440, 44]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); });
    g.fillStyle = '#2c2147'; g.beginPath(); g.moveTo(1668, 850); g.bezierCurveTo(1676, 740, 1666, 600, 1678, 460); g.lineTo(1724, 460); g.bezierCurveTo(1730, 600, 1730, 740, 1744, 850); g.closePath(); g.fill();
    g.strokeStyle = '#2c2147'; g.lineWidth = 22; g.beginPath(); g.moveTo(1712, 612); g.quadraticCurveTo(1620, 588, 1480, 574); g.stroke();
    g.fillStyle = '#1f3f55'; [[1490, 566, 26], [1520, 552, 20]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); });
    g.fillStyle = '#16204a'; ell(1706, 846, 90, 26); // bush hides the trunk base
    if (S.owlA < .02) return;
    const a = D.easeOut(S.owlA), bob = Math.sin(t * 1.3) * 2, look = Math.sin(t * .6) * 3;
    g.save(); g.globalAlpha = a; g.translate(1566, 522 + bob + (1 - a) * 18); g.scale(1.3, 1.3);
    g.fillStyle = '#8a6a4e'; ell(0, 0, 38, 48);
    g.beginPath(); g.moveTo(-30, -36); g.lineTo(-38, -62); g.lineTo(-12, -46); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(30, -36); g.lineTo(38, -62); g.lineTo(12, -46); g.closePath(); g.fill();
    g.fillStyle = '#e0cba6'; ell(0, 14, 24, 30);
    g.strokeStyle = '#b89c74'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-10 + i * 10, 12 + (i % 2) * 8, 6, .2, Math.PI - .2); g.stroke(); }
    g.fillStyle = '#6e5238'; ell(-33, 6, 11, 30, .2); ell(33, 6, 11, 30, -.2);
    const bl = blinkAmt(owlBlink);
    for (const d of [-1, 1]) {
      g.fillStyle = '#fff0cc'; ell(d * 17, -20, 17, 17);
      g.strokeStyle = '#b89c74'; g.lineWidth = 3; g.beginPath(); g.arc(d * 17, -20, 17, 0, TAU); g.stroke();
      g.fillStyle = '#e8a53a'; ell(d * 17 + look, -20, 9, 9 * (1 - bl) + .5);
      g.fillStyle = '#2a1d30'; ell(d * 17 + look, -20, 4.5, 4.5 * (1 - bl) + .5);
      if (bl > .05) { g.fillStyle = '#8a6a4e'; ell(d * 17, -20 - 17 * (1 - bl), 18, 17 * bl + .5); }
    }
    g.fillStyle = '#f0a040'; g.beginPath(); g.moveTo(-6, -8); g.lineTo(6, -8); g.lineTo(0, 4); g.closePath(); g.fill();
    g.fillStyle = '#f0a040'; ell(-12, 50, 9, 5); ell(12, 50, 9, 5);
    g.restore();
  }
  function limb(sx_, sy_, ang, len) {
    const ex = sx_ + Math.sin(ang) * len, ey = sy_ + Math.cos(ang) * len, mx = lerp(sx_, ex, .7), my = lerp(sy_, ey, .7);
    g.lineCap = 'round';
    g.strokeStyle = FUR; g.lineWidth = 34; g.beginPath(); g.moveTo(mx, my); g.lineTo(ex, ey); g.stroke();
    g.fillStyle = FUR_L; g.beginPath(); g.arc(ex, ey, 11, 0, TAU); g.fill();
    g.strokeStyle = PJ; g.lineWidth = 42; g.beginPath(); g.moveTo(sx_, sy_); g.lineTo(mx, my); g.stroke();
    g.strokeStyle = CREAM; g.lineWidth = 6; g.beginPath(); g.arc(mx, my, 20, 0, TAU); g.stroke();
  }
  function drawBear(t) {
    const yawn = S.endT >= 4.2 && S.endT < 7 ? Math.sin((S.endT - 4.2) / 2.8 * Math.PI) : 0;
    const closed = Math.max(blinkAmt(bearBlink), yawn > .3 ? 1 : 0, S.sleepy * .75);
    const wave = S.waveA, headAng = -.1 + S.tilt + .06 * Math.sin(t * .9) + S.sleepy * .05;
    g.save(); g.translate(BEAR.x, BEAR.y); g.scale(BEAR.s, BEAR.s * (1 + .012 * Math.sin(t * 1.7))); g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(5,8,25,.4)'; ell(0, 4, 118, 16);
    for (const d of [-1, 1]) { g.fillStyle = FUR; ell(d * 48, -20, 40, 26, d * .25); g.fillStyle = FUR_L; ell(d * 52, -18, 20, 14, d * .25); }
    g.fillStyle = PJ; g.strokeStyle = PJ_D; g.lineWidth = 5; ell(0, -95, 72, 88); g.beginPath(); g.ellipse(0, -95, 72, 88, 0, 0, TAU); g.stroke();
    g.fillStyle = CREAM; [[-34, -92, 10], [28, -126, 9], [34, -62, 10], [-26, -44, 8]].forEach(([x, y, r], i) => D.star(g, x, y, r, i, 5, .5));
    g.fillStyle = CREAM; [-140, -108, -76].forEach(y => { g.beginPath(); g.arc(0, y + 8, 5, 0, TAU); g.fill(); });
    limb(-60, -140, -.45, 70);
    limb(60, -140, lerp(.45, 2.5, D.easeInOut(wave)) + .35 * wave * Math.sin(t * 7), 70);
    // head, tilted about the neck
    g.save(); g.translate(0, -170); g.rotate(headAng);
    for (const d of [-1, 1]) { g.fillStyle = FUR; ell(d * 54, -112, 26, 26); g.fillStyle = '#e8a9a0'; ell(d * 54, -110, 14, 14); }
    const hg = g.createRadialGradient(-20, -90, 8, 0, -66, 76); hg.addColorStop(0, '#d9a06a'); hg.addColorStop(1, FUR);
    g.fillStyle = hg; ell(0, -66, 72, 68);
    g.fillStyle = FUR_L; ell(0, -44, 34, 26);
    g.fillStyle = 'rgba(240,120,130,.42)'; ell(-46, -52, 12, 9); ell(46, -52, 12, 9);
    g.fillStyle = '#3a2433'; ell(0, -57, 11, 8);
    g.strokeStyle = '#3a2433'; g.lineWidth = 3.5;
    if (yawn > .02) { g.fillStyle = '#6e2030'; ell(0, -33, 11 + 8 * yawn, 4 + 20 * yawn); g.fillStyle = '#e8788a'; ell(0, -26 + 6 * (1 - yawn), 7 + 5 * yawn, 4 + 5 * yawn); }
    else { g.beginPath(); g.moveTo(0, -50); g.lineTo(0, -45); g.moveTo(-14, -41); g.quadraticCurveTo(0, -30, 14, -41); g.stroke(); }
    for (const d of [-1, 1]) {
      const ex = d * 26, ey = -80;
      if (closed > .6) { g.beginPath(); g.moveTo(ex - 10, ey + 1); g.quadraticCurveTo(ex, ey + 9, ex + 10, ey + 1); g.stroke(); }
      else {
        g.fillStyle = '#2a1c26'; ell(ex, ey - 1, 10, 13 * (1 - closed) + 1);
        g.fillStyle = '#fff'; ell(ex + 3, ey - 6, 3.6, 3.6);
      }
      g.strokeStyle = '#7a4e2c'; g.lineWidth = 3.5; g.beginPath(); g.arc(ex, ey - 24 - S.tilt * 10 * d * -1, 11, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    }
    // nightcap
    g.fillStyle = PJ; g.strokeStyle = PJ_D; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-66, -104); g.bezierCurveTo(-64, -168, -20, -190, 30, -172); g.quadraticCurveTo(78, -160, 90, -118); g.quadraticCurveTo(76, -150, 66, -104); g.quadraticCurveTo(0, -124, -66, -104); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = CREAM; g.lineWidth = 14; g.beginPath(); g.moveTo(-68, -104); g.quadraticCurveTo(0, -126, 68, -104); g.stroke();
    g.fillStyle = CREAM; g.beginPath(); g.arc(90, -114, 14, 0, TAU); g.fill();
    g.restore();
    g.restore();
  }
  function headPos() { return { x: BEAR.x, y: BEAR.y - 255 * BEAR.s }; }
  function drawBeam(t) {
    if (S.beamA < .01) return;
    const h = headPos(), dyG = D.easeInOut(S.rise) * 55, ax = sx, ay = sy - dyG; // star position in the sliding land's coordinates
    const dx = h.x - ax, dy = h.y - ay, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
    const gr = g.createLinearGradient(ax, ay, h.x, h.y); gr.addColorStop(0, 'rgba(255,244,190,.55)'); gr.addColorStop(1, 'rgba(255,244,190,.16)');
    g.save(); g.globalAlpha = D.easeOut(S.beamA); g.fillStyle = gr;
    g.beginPath(); g.moveTo(ax + nx * 16, ay + ny * 16); g.lineTo(ax - nx * 16, ay - ny * 16); g.lineTo(h.x - nx * 120, h.y - ny * 120 + 40); g.lineTo(h.x + nx * 120, h.y + ny * 120 + 40); g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) { // dust of light drifting down the beam
      const k = (t * .18 + i / 6) % 1; g.globalAlpha = Math.sin(k * Math.PI) * .8 * S.beamA; g.fillStyle = '#fff8d0';
      D.star(g, lerp(ax, h.x, k) + Math.sin(i * 3 + t) * 30, lerp(ay, h.y, k) + 10, 8, t + i, 4, .3);
    }
    g.restore();
  }
  function drawBubble() {
    const t = S.wonderT; if (t < 0 || t > 3.7) return;
    const h = headPos(), sc = D.easeOutBack(clamp(t / .5, 0, 1)) * (t > 3.2 ? 1 - (t - 3.2) / .5 : 1), rise = D.easeOut(clamp(t / 1.2, 0, 1)) * 36 + t * 5;
    const bx = h.x + 215, by = h.y - 145 - rise;
    g.save(); g.fillStyle = '#fffdf2'; g.strokeStyle = 'rgba(160,175,235,.9)'; g.lineWidth = 5;
    [[h.x + 96, h.y - 100, 8, .15], [h.x + 130, h.y - 128, 13, .3], [h.x + 168, h.y - 154, 19, .45]].forEach(([x, y, r, d]) => {
      const k = D.easeOutBack(clamp((t - d) / .3, 0, 1)) * (t > 3.2 ? sc : 1); g.beginPath(); g.arc(x, y - rise * .5, r * k, 0, TAU); g.fill(); g.stroke();
    });
    g.translate(bx, by); g.scale(sc, sc);
    g.beginPath(); [[-50, 10, 46], [0, -16, 56], [52, 8, 46], [0, 22, 48]].forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }); g.fill();
    g.stroke(); g.beginPath(); [[-50, 10, 46], [0, -16, 56], [52, 8, 46], [0, 22, 48]].forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }); g.fill();
    g.fillStyle = '#3d4c9c'; g.font = '800 84px ui-rounded,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 6);
    g.restore();
  }
  function drawFireflies(t) {
    if (S.fireA < .02) return;
    for (const f of flies) {
      const x = f.hx + 60 * Math.sin(t * .4 * f.sp + f.ph), y = f.hy + 34 * Math.sin(t * .55 * f.sp + f.ph * 1.3);
      const a = S.fireA * (.35 + .65 * (.5 + .5 * Math.sin(t * 1.8 + f.ph * 2)));
      const gl = g.createRadialGradient(x, y, 1, x, y, 26); gl.addColorStop(0, 'rgba(230,255,140,.95)'); gl.addColorStop(1, 'rgba(230,255,140,0)');
      g.globalAlpha = a; g.fillStyle = gl; g.fillRect(x - 26, y - 26, 52, 52);
      g.fillStyle = '#f6ffc0'; g.beginPath(); g.arc(x, y, 3.4, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawShoots(t) {
    for (const s of shoots) {
      const k = s.t / s.dur, e = D.easeInOut(k), x = lerp(s.x0, s.x1, e), y = lerp(s.y0, s.y1, e), a = Math.min(1, k * 8, (1 - k) * 5);
      const ang = Math.atan2(s.y1 - s.y0, s.x1 - s.x0), tx = x - Math.cos(ang) * 300, ty = y - Math.sin(ang) * 300;
      const gr = g.createLinearGradient(x, y, tx, ty); gr.addColorStop(0, 'rgba(255,246,190,.95)'); gr.addColorStop(1, 'rgba(255,246,190,0)');
      g.save(); g.globalAlpha = a; g.strokeStyle = gr; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke();
      g.fillStyle = '#fff3a8'; g.lineJoin = 'round'; g.strokeStyle = '#ffe070'; g.lineWidth = 8; starPath(g, x, y, 28, t * 4, .5); g.stroke(); g.fill();
      g.restore();
    }
  }
  function drawSparks() {
    for (const p of sparks) {
      const k = p.life / p.max; g.globalAlpha = Math.sin(Math.PI * k) * .95; g.fillStyle = p.col;
      D.star(g, p.x, p.y, p.r * (1 - .3 * k), p.rot + p.life * 2, 4, .28);
    }
    g.globalAlpha = 1;
  }

  /* ---------------- song module ---------------- */
  SingAlong.register({
    id: 'twinkle',
    title: 'Twinkle, Twinkle, Little Star',
    // Dark navy band, cream ink, golden accent: the cream on navy contrast is above 12 to 1, the gold above 9 to 1.
    theme: { band: '#10194a', ink: '#fff3d6', accent: '#ffcf4a' },
    bpm: 100,
    tunes: {
      twinkle: 'C C G G A A G:2',
      wonder: 'F F E E D D C:2',
      up: 'G G F F E E D:2',
      diamond: 'G G F F E E D:2',
      sunset: 'C C G G A A G:2',
      dusk: 'F F E E D D C:2',
      beam: 'G G F F E E D:2',
      night: 'G G F F E E D:2'
    },
    lines,
    actionLabel: 'Shooting star',

    init(api) {
      D = api.Draw; Sfx = api.Sfx; clamp = D.clamp; lerp = D.lerp; seeded = D.seeded; rnd = api.rand;
      bgc = D.cache(W, H, paintSky);
      land = D.cache(W, H + 60, paintLand);
      clouds = D.makeClouds(CLOUDS_SRC);
      // small star pool: scattered over the sky, away from the big star and the moon
      const r = seeded(5); pool = [];
      const cols = ['#fff6c8', '#ffe28a', '#cfe4ff', '#ffd6f0'];
      while (pool.length < POOL) {
        const x = 60 + r() * 1800, y = 50 + r() * 480;
        if (Math.hypot(x - STAR_X, y - 240) < 200 || Math.hypot(x - MOON.x, y - MOON.y) < 150) continue;
        if (pool.some(p => Math.hypot(p.x - x, p.y - y) < 70)) continue;
        pool.push({ x, y, r: 7 + r() * 8, ph: r() * TAU, kind: r() > .5 ? 1 : 0, col: cols[(r() * 4) | 0], p: 0, on: false, delay: 0 });
      }
      const f = seeded(21); flies = [];
      for (let i = 0; i < 16; i++) flies.push({ hx: 80 + f() * 1760, hy: 560 + f() * 230, ph: f() * TAU, sp: .7 + f() * .6 });
      windows = wins.map(() => ({ lit: 1, off: false, delay: 0 }));
      S = freshState();
    },

    reset() {
      S = freshState(); sparks = []; shoots = [];
      pool.forEach(p => { p.p = 0; p.on = false; p.delay = 0; });
      windows.forEach(w => { w.lit = 1; w.off = false; w.delay = 0; });
    },

    onLine(i, line, dir) {
      if (!S) return;
      const cue = line.cue, end = cue === 'end', n = lines.length;
      // persistent state, computed from the line number so going back lands in the right scene
      const want = end ? POOL : STAR_COUNT[i];
      if (want > S.count) for (let k = S.count; k < want; k++) { pool[k].delay = (k - S.count) * .07; pool[k].on = false; }
      S.count = want;
      S.riseTarget = i >= 2 ? 1 : 0;
      S.fireTarget = i >= 6 ? 1 : 0;
      S.beamTarget = i === 8 ? 1 : 0;
      S.owlTarget = i >= 9 ? 1 : 0;
      const dark = i >= 9;
      windows.forEach((w, k) => {
        if (dark && !w.off) { w.off = true; w.delay = (i === 9 && dir > 0) ? .6 + WIN_ORDER.indexOf(k) * .7 : 0; }
        else if (!dark) { w.off = false; w.delay = 0; }
      });
      if (i === 9 && dir > 0) { owlBlink.bq = 2; owlBlink.bt = -1; owlBlink.next = 1.1; }
      // moments that happen once on the tap
      S.wonderT = cue === 'wonder' ? 0 : -1;
      S.gemT = cue === 'diamond' ? 0 : -1; if (cue !== 'diamond') S.gemAmt = 0;
      S.sunT = cue === 'sunset' ? 0 : -1;
      if (end) { S.endT = 0; S.waveA = 0; Sfx.twinkle(); S.burstT = 0; spark(sx, sy, 24, 220); }
      else { S.endT = -1; S.sleepy = 0; }
      if (dir > 0 && (cue === 'twinkle' || cue === 'night')) { S.burstT = 0; Sfx.twinkle(); spark(sx, sy, 12, 200); }
      if (cue === 'up' && dir > 0) spark(sx, sy + 40, 8, 120);
    },

    action() {
      const fromRight = Math.random() > .4, y0 = rnd(70, 230);
      shoots.push(fromRight ? { x0: 1960, y0, x1: 260 + rnd(300), y1: y0 + rnd(260, 380), t: 0, dur: 1.5 }
        : { x0: -40, y0, x1: 1500 + rnd(300), y1: y0 + rnd(260, 380), t: 0, dur: 1.5 });
      Sfx.twinkle();
    },

    update(dt, t) {
      if (!S) return;
      D.updateClouds(clouds, dt);
      // small stars pop in (delayed, then easeOutBack in draw) and pop out when you go back
      pool.forEach((p, k) => {
        const should = k < S.count;
        if (should && !p.on) { p.delay -= dt; if (p.delay <= 0) p.on = true; }
        if (!should) p.on = false;
        p.p = clamp(p.p + (p.on ? dt / .55 : -dt / .25), 0, 1);
      });
      S.rise = clamp(S.rise + Math.sign(S.riseTarget - S.rise) * Math.min(Math.abs(S.riseTarget - S.rise), dt / 1.8), 0, 1);
      S.fireA = clamp(S.fireA + Math.sign(S.fireTarget - S.fireA) * Math.min(Math.abs(S.fireTarget - S.fireA), dt / 1.5), 0, 1);
      S.beamA = clamp(S.beamA + Math.sign(S.beamTarget - S.beamA) * Math.min(Math.abs(S.beamTarget - S.beamA), dt / .8), 0, 1);
      S.owlA = clamp(S.owlA + Math.sign(S.owlTarget - S.owlA) * Math.min(Math.abs(S.owlTarget - S.owlA), dt / .9), 0, 1);
      if (S.burstT >= 0) { S.burstT += dt; if (S.burstT > 1.1) S.burstT = -1; }
      if (S.sunT >= 0) { S.sunT += dt; if (S.sunT > 5) S.sunT = -1; }
      if (S.gemT >= 0) {
        S.gemT += dt; const k = S.gemT;
        S.gemAmt = clamp(Math.min(k / .35, (2.6 - k) / .45), 0, 1);
        if (k > 2.6) { S.gemT = -1; S.gemAmt = 0; }
      }
      if (S.wonderT >= 0) { S.wonderT += dt; if (S.wonderT > 3.8) S.wonderT = -1; }
      const tiltTo = S.wonderT >= 0 && S.wonderT < 3.2 ? .3 : 0;
      S.tilt += (tiltTo - S.tilt) * Math.min(1, dt * 6);
      windows.forEach(w => {
        if (w.off) { if (w.delay > 0) w.delay -= dt; else w.lit = Math.max(0, w.lit - dt * 2.5); }
        else w.lit = Math.min(1, w.lit + dt * 2);
      });
      if (S.endT >= 0) {
        S.endT += dt;
        S.waveA += ((S.endT > .3 && S.endT < 4 ? 1 : 0) - S.waveA) * Math.min(1, dt * 5);
        S.sleepy += ((S.endT > 7.2 ? 1 : 0) - S.sleepy) * Math.min(1, dt * 1.5);
        S.sparkWait -= dt;
        if (S.sparkWait <= 0) { S.sparkWait = .22; if (Math.random() > .5) spark(rnd(300, 1700), rnd(80, 520), 1, 30); else spark(sx + rnd(-150, 150), sy + rnd(-150, 150), 1, 30); }
      } else S.waveA += (0 - S.waveA) * Math.min(1, dt * 5);
      blinkStep(bearBlink, dt, 2.5, 5); blinkStep(owlBlink, dt, 2.5, 5.5); blinkStep(starBlink, dt, 3, 6);
      for (const f of shoots) { f.t += dt; if (Math.random() < .6) spark(lerp(f.x0, f.x1, D.easeInOut(f.t / f.dur)), lerp(f.y0, f.y1, D.easeInOut(f.t / f.dur)), 1, 50); }
      shoots = shoots.filter(f => f.t < f.dur);
      for (const p of sparks) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .98; p.vy *= .98; }
      sparks = sparks.filter(p => p.life < p.max);
    },

    draw(ctx, t) {
      g = ctx;
      if (!S) return;
      g.drawImage(bgc, 0, 0);
      drawFaintStars(t);
      drawSunset();
      D.drawClouds(g, clouds, true);
      drawMoon(t);
      drawSmallStars(t);
      drawBigStar(t);
      // the land slides down a little when the view rises
      g.save(); g.translate(0, D.easeInOut(S.rise) * 55);
      g.drawImage(land, 0, 0);
      drawWindows();
      drawFireflies(t);
      drawTreeAndOwl(t);
      drawBeam(t);
      drawBear(t);
      drawBubble();
      g.restore();
      drawSparks();
      drawShoots(t);
      g.globalAlpha = 1;
    }
  });
})();
