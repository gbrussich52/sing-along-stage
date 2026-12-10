// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: "Row, Row, Row Your Boat" scene for Sing-Along Stage: a scrolling river, a red boat with a bear cub and a bunny who really row, a friendly crocodile, a cuddly lion on a sandy shore, butterflies, a rainbow and a confetti ending.
(function () {
  'use strict';
  let D, Sfx, W = 1920, H = 1080, TAU = Math.PI * 2, clamp, lerp, ease, seeded, rnd, g;

  /* ---------------- lyrics ---------------- */
  const row = { text: '*Row*, *row*, *row* your *boat*', cue: 'row' };
  const lines = [
    row, { text: 'Gently down the *stream*', cue: 'gently' },
    { text: 'Merrily, merrily, merrily, merrily', cue: 'merrily' }, { text: 'Life is but a *dream*', cue: 'dream' },
    { text: 'Row, row, row your boat', cue: 'row' }, { text: 'Gently down the stream', cue: 'gently' },
    { text: 'If you see a *crocodile*', cue: 'croc' }, { text: "Don't forget to *scream*!", cue: 'scream' },
    { text: 'Row, row, row your boat', cue: 'row' }, { text: 'Gently to the *shore*', cue: 'shore' },
    { text: 'If you see a *lion*', cue: 'lion' }, { text: "Don't forget to *roar*!", cue: 'roar' },
    { text: '*Row*, *row*, *row* your *boat*', cue: 'row' }, { text: 'Gently down the *stream*', cue: 'gently' },
    { text: 'Merrily, merrily, merrily, merrily', cue: 'merrily' }, { text: 'Life is but a *dream*', cue: 'dream' }
  ];
  const N = lines.length;

  /* ---------------- constants and state ---------------- */
  const WT = 600, BY = 770, BX = 640;          // water top, boat waterline, boat center x
  const SEAT = [-80, 95];                       // bear (back), bunny (front)
  const COL = [
    { fur: '#a9703f', dark: '#69401f', light: '#cc9460', muzzle: '#f2d6a6', shirt: '#ffd34d', stripe: '#f0a42c' },
    { fur: '#fbf3e8', dark: '#b9a690', light: '#ffffff', muzzle: '#ffe0e8', shirt: '#ff8fb0', stripe: '#f0628f' }
  ];
  let bgc, farT, midT, bankT, nearT, waterT, clouds, fx, confetti;
  let time = 0, cur = -1, tIn = 0, scroll = 0, spd = 60;
  let ph = 0, boostLeft = 0, ampS = .55, rest = 0, sway = 0, sur = 0, wv = 0, gold = 0, bx = BX, boatShift = 0, rollKick = 0;
  let crocEm = 0, crocJ = .2, roarT = -1, roarV = 0, shoreX = W + 780;
  let rbA = 0, rbT = -1, merT = 0, spawnAcc = 0, celeb = 0, critWait = 5;
  let swirls = [], spray = [], flies = [], notes = [], sparks = [], critters = [], pend = [];

  const sm = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-k * dt));
  const blink = p => { const u = (time + p) % 4.6; return u < .16 ? Math.sin(Math.PI * u / .16) : 0; };
  function resetState() {
    cur = -1; tIn = 0; scroll = 0; spd = 60; ph = 0; boostLeft = 0; ampS = .55; rest = 0; sway = 0; sur = 0; wv = 0; gold = 0;
    bx = BX; boatShift = 0; rollKick = 0; crocEm = 0; crocJ = .2; roarT = -1; roarV = 0; shoreX = W + 780;
    // Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: rainbow alpha is now state that reset clears.
    rbA = 0; rbT = -1; merT = 0; spawnAcc = 0; celeb = 0; critWait = 5;
    swirls = []; spray = []; flies = []; notes = []; sparks = []; critters = []; pend = [];
    if (fx) fx.clear(); if (confetti) confetti.clear();
  }

  /* ---------------- cached static art ---------------- */
  // Hill ridge that repeats exactly every W pixels (integer wave counts) so the scroll never shows a seam.
  function ridge(c, col, base, amp, k1, k2, p, h) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= W; x += 12) c.lineTo(x, base + Math.sin(x / W * TAU * k1 + p) * amp + Math.sin(x / W * TAU * k2 + p * 2) * amp * .35);
    c.lineTo(W, h); c.closePath(); c.fill();
  }
  function ridgeY(x, base, amp, k1, k2, p) { return base + Math.sin(x / W * TAU * k1 + p) * amp + Math.sin(x / W * TAU * k2 + p * 2) * amp * .35; }
  function tree(c, x, y, s, c1, c2) {
    c.fillStyle = '#8a6a48'; c.beginPath(); D.roundRect(c, x - 6 * s, y - 40 * s, 12 * s, 48 * s, 5 * s); c.fill();
    c.fillStyle = c1; c.beginPath(); c.arc(x, y - 66 * s, 38 * s, 0, TAU); c.arc(x - 26 * s, y - 46 * s, 26 * s, 0, TAU); c.arc(x + 26 * s, y - 46 * s, 26 * s, 0, TAU); c.fill();
    c.fillStyle = c2; c.beginPath(); c.arc(x - 10 * s, y - 78 * s, 17 * s, 0, TAU); c.fill();
  }
  function paintFar(c) { // y0 = 300
    ridge(c, '#cfe8d8', 120, 40, 2, 5, 1, 280); ridge(c, '#b7dcb2', 172, 30, 3, 7, 2.3, 280);
    const r = seeded(11);
    for (let i = 0; i < 9; i++) { const x = 120 + i * 200 + r() * 60, y = ridgeY(x, 172, 30, 3, 7, 2.3); c.fillStyle = '#a3d29c'; c.beginPath(); c.arc(x, y - 18, 20 + r() * 10, 0, TAU); c.fill(); }
    const hx = 1180, hy = ridgeY(hx, 172, 30, 3, 7, 2.3) + 6; // little cottage
    c.fillStyle = '#fff3dc'; c.beginPath(); D.roundRect(c, hx - 34, hy - 40, 68, 44, 5); c.fill();
    c.fillStyle = '#e0604f'; c.beginPath(); c.moveTo(hx - 46, hy - 38); c.lineTo(hx, hy - 78); c.lineTo(hx + 46, hy - 38); c.closePath(); c.fill();
    c.fillStyle = '#9b6a44'; c.beginPath(); D.roundRect(c, hx - 8, hy - 26, 16, 30, 4); c.fill();
    c.fillStyle = '#e0604f'; c.fillRect(hx + 20, hy - 76, 10, 22);
  }
  function paintMid(c) { // y0 = 420
    ridge(c, '#92d282', 100, 28, 2, 5, 0, 230);
    const r = seeded(23);
    [220, 560, 880, 1260, 1590, 1800].forEach((x, i) => tree(c, x + r() * 40, ridgeY(x, 100, 28, 2, 5, 0) + 10, .85 + r() * .35, i % 2 ? '#74bf68' : '#80c874', '#9bd88c'));
    ridge(c, '#79bb6b', 160, 20, 4, 6, 1.6, 230);
    for (let i = 0; i < 12; i++) { const x = 90 + i * 150 + r() * 40, y = ridgeY(x, 160, 20, 4, 6, 1.6); c.fillStyle = '#6aad5e'; c.beginPath(); c.arc(x, y - 6, 20 + r() * 14, 0, TAU); c.fill(); }
  }
  function flower(c, x, y, s, col) {
    c.strokeStyle = '#3f8a45'; c.lineWidth = 3 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 24 * s); c.stroke();
    c.fillStyle = col; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; c.beginPath(); c.arc(x + Math.cos(a) * 6 * s, y - 24 * s + Math.sin(a) * 6 * s, 5 * s, 0, TAU); c.fill(); }
    c.fillStyle = '#ffe066'; c.beginPath(); c.arc(x, y - 24 * s, 4 * s, 0, TAU); c.fill();
  }
  function reed(c, x, y, h, cat) {
    c.lineCap = 'round';
    for (const d of [-1, 0, 1]) { c.strokeStyle = d ? '#5aa65a' : '#4a9150'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + d * 14, y - h * .55, x + d * 30, y - h * (d ? .8 : 1)); c.stroke(); }
    if (cat) { c.fillStyle = '#7a4a2a'; c.beginPath(); c.ellipse(x, y - h - 14, 8, 22, 0, 0, TAU); c.fill(); }
  }
  function paintBank(c) { // y0 = 490, land surface about y 556
    ridge(c, '#468f45', 70, 6, 7, 11, 0, 130); ridge(c, '#5fae55', 78, 5, 7, 11, 0, 130);
    const r = seeded(5), cols = ['#ff7aa8', '#fff6e0', '#ffd23f', '#c79bf2'];
    for (let i = 0; i < 14; i++) { const x = 60 + i * 135 + r() * 50; flower(c, x, 84, .9 + r() * .4, cols[i % 4]); }
    for (let i = 0; i < 8; i++) reed(c, 100 + i * 235 + r() * 60, 82, 34 + r() * 22, i % 3 === 0);
    for (let i = 0; i < 6; i++) { const x = 250 + i * 310 + r() * 60; c.fillStyle = '#4f9d4c'; c.beginPath(); c.arc(x, 66, 26, 0, TAU); c.arc(x + 24, 72, 20, 0, TAU); c.arc(x - 22, 72, 18, 0, TAU); c.fill(); }
  }
  function paintNear(c) { // y0 = 740, base at local y 140
    const r = seeded(9), cols = ['#ff7aa8', '#fff6e0', '#ffd23f'];
    for (let i = 0; i < 16; i++) reed(c, 70 + i * 114 + r() * 40, 150, 55 + r() * 55, i % 4 === 1);
    for (let i = 0; i < 8; i++) flower(c, 120 + i * 230 + r() * 50, 150, 1.5 + r() * .5, cols[i % 3]);
  }
  function paintWater(c) {
    const gr = c.createLinearGradient(0, 0, 0, H - WT + 20);
    gr.addColorStop(0, '#86d4ef'); gr.addColorStop(.33, '#4aa9df'); gr.addColorStop(1, '#2a79b9');
    c.fillStyle = gr; c.fillRect(0, 0, W, H - WT + 20);
  }
  function tile(img, y, f) { const o = (scroll * f) % W; g.drawImage(img, -o, y); g.drawImage(img, W - o, y); }

  /* ---------------- oars and rowers ---------------- */
  function oarPose(p, amp) {
    p = ((p % 1) + 1) % 1;
    let a, lift = 0;
    if (p < .5) a = lerp(.6, -.6, ease(p / .5));
    else { const u = (p - .5) / .5; a = lerp(-.6, .6, ease(u)); lift = Math.sin(Math.PI * u); }
    const k = Math.max(rest, sur);
    return { a: lerp(a * amp, .12, k), lift: lerp(lift, .55, k) };
  }
  function oarGeom(k) {
    const o = oarPose(ph + k * .07, ampS), px = SEAT[k] + 44, py = -56, L = 170, s = Math.sin(o.a), c = Math.cos(o.a), len = L * (1 - .75 * o.lift);
    return { px, py, a: o.a, lift: o.lift, len, tx: px + s * len, ty: py + c * len, hx: px - s * 58, hy: py - c * 58 };
  }
  function leanOf(k) { return Math.sin(time * 3.6 + k * 1.2) * .13 * sway - .08 * roarV - .06 * sur; }
  function hopOf(k) { return -Math.abs(Math.sin(time * 13 + k)) * 12 * sur - Math.abs(Math.sin(time * 3.6 + k * 1.2)) * 5 * sway; }

  function rower(k) {
    const c = COL[k], sx = SEAT[k], bear = k === 0, lean = leanOf(k), look = crocEm > .3 || shoreX < W - 400 ? 1 : 0;
    g.save(); g.translate(sx, -52 + hopOf(k)); g.rotate(lean); g.lineJoin = g.lineCap = 'round';
    if (!bear) { // tall floppy ears behind the head
      for (const d of [-1, 1]) {
        g.save(); g.translate(d * 22, -150); g.rotate(d * (.2 - sur * .2) + Math.sin(time * 2.1 + d) * .05 + lean * 2 * d * .3);
        g.beginPath(); g.ellipse(0, -44, 16, 50, 0, 0, TAU); g.fillStyle = c.fur; g.fill(); g.lineWidth = 4; g.strokeStyle = c.dark; g.stroke();
        g.beginPath(); g.ellipse(0, -42, 8, 36, 0, 0, TAU); g.fillStyle = '#ffb7c8'; g.fill(); g.restore();
      }
    } else {
      for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 40, -164, 19, 0, TAU); g.fillStyle = c.fur; g.fill(); g.lineWidth = 4; g.strokeStyle = c.dark; g.stroke(); g.beginPath(); g.arc(d * 40, -164, 10, 0, TAU); g.fillStyle = c.light; g.fill(); }
    }
    // shirt body with stripes
    const bg = g.createLinearGradient(-50, -80, 50, 10); bg.addColorStop(0, c.shirt); bg.addColorStop(1, c.stripe);
    g.beginPath(); g.ellipse(0, -34, 50, 56, 0, 0, TAU); g.fillStyle = bg; g.fill(); g.lineWidth = 4; g.strokeStyle = c.dark; g.stroke();
    g.save(); g.beginPath(); g.ellipse(0, -34, 48, 54, 0, 0, TAU); g.clip(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 9;
    for (const y of [-58, -34, -10]) { g.beginPath(); g.moveTo(-60, y); g.quadraticCurveTo(0, y + 12, 60, y); g.stroke(); } g.restore();
    // head
    const hg = g.createRadialGradient(-14, -140, 8, 0, -122, 56); hg.addColorStop(0, c.light); hg.addColorStop(1, c.fur);
    g.beginPath(); g.arc(0, -122, 50, 0, TAU); g.fillStyle = hg; g.fill(); g.lineWidth = 4; g.strokeStyle = c.dark; g.stroke();
    g.fillStyle = c.muzzle; g.beginPath(); g.ellipse(0, -106, bear ? 25 : 21, bear ? 19 : 15, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,120,150,.4)'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 35, -108, 9, 0, TAU); g.fill(); }
    const b = blink(k * 1.9), lx = look * 3.5;
    for (const d of [-1, 1]) {
      const ex = d * 19, ey = -128;
      if (sur > .3) { // wide surprised eyes
        g.beginPath(); g.arc(ex, ey, 6 + 7 * sur, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = c.dark; g.stroke();
        g.beginPath(); g.arc(ex + lx * .5, ey, 4.5, 0, TAU); g.fillStyle = '#2a1c14'; g.fill();
        g.beginPath(); g.arc(ex, ey - 17 * sur - 6, 11, 1.2 * Math.PI, 1.8 * Math.PI); g.lineWidth = 3.5; g.strokeStyle = c.dark; g.stroke();
      } else {
        g.save(); g.translate(ex + lx, ey); g.scale(1, Math.max(.1, 1 - .9 * b));
        g.beginPath(); g.ellipse(0, 0, 7, 8.5, 0, 0, TAU); g.fillStyle = '#2a1c14'; g.fill();
        g.beginPath(); g.arc(-2.5, -3, 2.6, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore();
      }
    }
    g.fillStyle = bear ? '#3b2416' : '#ff7fa0'; g.beginPath(); g.ellipse(0, -112, bear ? 9 : 6.5, bear ? 6 : 4.5, 0, 0, TAU); g.fill();
    if (sur > .3) { // open "oh no" mouth
      g.beginPath(); g.ellipse(0, -90, 10 + 3 * sur, 8 + 9 * sur, 0, 0, TAU); g.fillStyle = '#5a2430'; g.fill();
      g.beginPath(); g.ellipse(0, -84, 7, 4 + 3 * sur, 0, 0, Math.PI); g.fillStyle = '#ff8fa6'; g.fill();
    } else {
      g.strokeStyle = c.dark; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, -106); g.lineTo(0, -101); g.stroke();
      g.beginPath(); g.arc(-8, -101, 8, .1, Math.PI * .85); g.stroke(); g.beginPath(); g.arc(8, -101, 8, Math.PI * .15, Math.PI - .1); g.stroke();
      if (!bear) { g.fillStyle = '#fff'; g.lineWidth = 2; g.beginPath(); D.roundRect(g, -8, -95, 7, 10, 2); D.roundRect(g, 1, -95, 7, 10, 2); g.fill(); g.stroke(); }
    }
    if (!bear) { g.strokeStyle = 'rgba(120,100,90,.5)'; g.lineWidth = 2; for (const d of [-1, 1]) for (const y of [-106, -100]) { g.beginPath(); g.moveTo(d * 20, y); g.lineTo(d * 44, y + (y + 103) * .8 - 2); g.stroke(); } }
    g.restore();
  }
  function arm(k, side) {
    const c = COL[k], sx = SEAT[k], lean = leanOf(k), hop = hopOf(k), o = oarGeom(k);
    const dx = side * 28, dy = -70, sh = [sx + dx * Math.cos(lean) - dy * Math.sin(lean), -52 + hop + dx * Math.sin(lean) + dy * Math.cos(lean)];
    const grip = [o.hx + (side > 0 ? 9 : -5), o.hy + (side > 0 ? 2 : 6)];
    const up = side > 0 && wv > .01 && sur < .5
      ? [sx + 68 + Math.sin(time * 8 + k) * 22, -52 + hop - 190 + Math.sin(time * 16 + k) * 4]
      : [sx + side * 62 + Math.sin(time * 17 + k + side) * 6 * sur, -52 + hop - 205 + Math.cos(time * 15 + side) * 7 * sur];
    const u = side > 0 ? Math.max(sur, wv) : sur, u2 = ease(clamp(u, 0, 1));
    const hand = [lerp(grip[0], up[0], u2), lerp(grip[1], up[1], u2)];
    const ctrl = [(sh[0] + hand[0]) / 2 + side * 14, (sh[1] + hand[1]) / 2 + lerp(26, -4, u2)];
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(sh[0], sh[1]); g.quadraticCurveTo(ctrl[0], ctrl[1], hand[0], hand[1]); g.lineWidth = 26; g.strokeStyle = c.dark; g.stroke();
    g.lineWidth = 19; g.strokeStyle = c.fur; g.stroke();
    g.beginPath(); g.arc(hand[0], hand[1], 13, 0, TAU); g.fillStyle = c.fur; g.fill(); g.lineWidth = 3.5; g.strokeStyle = c.dark; g.stroke();
  }
  function oar(k) {
    const o = oarGeom(k);
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(o.hx, o.hy); g.lineTo(o.tx, o.ty); g.lineWidth = 15; g.strokeStyle = '#8a5a30'; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#e0aa6a'; g.stroke();
    g.save(); g.translate(o.tx, o.ty); g.rotate(-o.a); g.beginPath(); D.roundRect(g, -17, -58, 34, 76, 15);
    g.fillStyle = '#f2564a'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#8f2a24'; g.stroke();
    g.fillStyle = '#fff3d6'; g.beginPath(); D.roundRect(g, -17, -20, 34, 12, 4); g.fill(); g.restore();
    g.beginPath(); g.arc(o.px, o.py, 9, 0, TAU); g.fillStyle = '#4a3a30'; g.fill(); g.beginPath(); g.arc(o.px, o.py, 4, 0, TAU); g.fillStyle = '#d9d0c4'; g.fill();
  }
  function hull() {
    const p = () => { g.beginPath(); g.moveTo(-248, -54); g.bezierCurveTo(-240, 12, -170, 42, -90, 44); g.lineTo(110, 44); g.bezierCurveTo(200, 40, 255, -10, 278, -82); g.quadraticCurveTo(15, -36, -248, -54); g.closePath(); };
    const gr = g.createLinearGradient(0, -80, 0, 46); gr.addColorStop(0, '#f2604f'); gr.addColorStop(1, '#bf3631');
    p(); g.fillStyle = gr; g.fill(); g.lineWidth = 5; g.strokeStyle = '#7d2420'; g.stroke();
    g.save(); p(); g.clip(); g.strokeStyle = '#fff3d6'; g.lineWidth = 15; g.beginPath(); g.moveTo(-250, -24); g.quadraticCurveTo(15, 0, 282, -52); g.stroke();
    g.strokeStyle = 'rgba(110,30,25,.3)'; g.lineWidth = 3; for (const y of [10, 28]) { g.beginPath(); g.moveTo(-230, y - 4); g.quadraticCurveTo(10, y + 12, 250, y - 28); g.stroke(); }
    g.restore();
    g.strokeStyle = '#c98a52'; g.lineWidth = 11; g.beginPath(); g.moveTo(-248, -54); g.quadraticCurveTo(15, -36, 278, -82); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-200, -59); g.quadraticCurveTo(15, -42, 240, -82); g.stroke();
    g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(225, -26, 15, 0, TAU); g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#7d2420'; g.stroke(); // porthole
    g.beginPath(); g.arc(225, -26, 8, 0, TAU); g.fillStyle = '#ffeaa0'; g.fill();
  }
  function boat() {
    const bob = Math.sin(time * 1.7) * 5, roll = Math.sin(time * 1.25) * .018 + Math.sin(ph * TAU) * .012 * ampS + Math.sin(time * 9) * .04 * rollKick;
    g.save(); g.translate(bx, BY + bob); g.rotate(roll);
    // pennant on the bow
    const wave = Math.sin(time * 5) * 7;
    g.strokeStyle = '#8a6a48'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(262, -80); g.lineTo(268, -170); g.stroke();
    g.fillStyle = '#ffd34d'; g.beginPath(); g.moveTo(268, -168); g.quadraticCurveTo(300, -170 + wave, 330, -156 + wave * 1.4); g.quadraticCurveTo(300, -148 + wave, 268, -140); g.closePath(); g.fill();
    rower(0); rower(1);
    hull();
    oar(0); oar(1);
    for (const k of [0, 1]) { arm(k, -1); arm(k, 1); }
    g.restore();
  }

  /* ---------------- water, shore, characters ---------------- */
  function dashes(y0, y1, n, seed) {
    g.lineCap = 'round'; g.lineWidth = 4;
    for (let i = 0; i < n; i++) {
      const y = y0 + ((i * 53 + seed * 17) % (y1 - y0)), f = .7 + (y - WT) / 260, len = 80 + (i % 4) * 34;
      const x = (((i * 281 + seed * 90 - scroll * f) % (W + 300)) + W + 300) % (W + 300) - 150;
      g.strokeStyle = 'rgba(255,255,255,' + (.2 + .1 * Math.sin(time * 1.4 + i)) + ')';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y - 7 - Math.sin(time * 1.5 + i) * 4, x + len, y); g.stroke();
    }
  }
  function frontWater() {
    const top = BY + 18;
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, top + Math.sin((x + scroll * 1.1) * .012 + time * 1.6) * 5 + Math.sin((x + scroll) * .031 + time) * 2.5);
    g.lineTo(W, H); g.closePath();
    const gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, 'rgba(84,176,226,.93)'); gr.addColorStop(1, 'rgba(42,121,185,.97)');
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
    for (let x = 0; x <= W; x += 16) { const y = top + Math.sin((x + scroll * 1.1) * .012 + time * 1.6) * 5 + Math.sin((x + scroll) * .031 + time) * 2.5; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  function drawShore() {
    if (shoreX > W + 20) return;
    const x0 = shoreX;
    g.save(); g.translate(x0, 0);
    const sg = g.createLinearGradient(0, 660, 0, 790); sg.addColorStop(0, '#f8e5a8'); sg.addColorStop(1, '#e8c47a');
    g.beginPath(); g.moveTo(-30, 792); g.bezierCurveTo(10, 740, 70, 700, 190, 688); g.lineTo(1100, 688); g.lineTo(1100, 792); g.closePath();
    g.fillStyle = sg; g.fill(); g.lineWidth = 4; g.strokeStyle = '#c9a15a'; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 7; g.beginPath(); g.moveTo(-30, 792); g.bezierCurveTo(10, 740, 70, 700, 190, 688); g.stroke();
    g.fillStyle = 'rgba(190,150,80,.35)'; const r = seeded(31); for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(120 + r() * 960, 700 + r() * 80, 2 + r() * 3, 0, TAU); g.fill(); }
    // grass tufts, shells and a little palm
    for (const x of [230, 880, 1040]) { g.strokeStyle = '#5aa65a'; g.lineWidth = 6; g.lineCap = 'round'; for (const d of [-1, 0, 1]) { g.beginPath(); g.moveTo(x, 696); g.quadraticCurveTo(x + d * 10, 668, x + d * 22, 658 - (d ? 0 : 12)); g.stroke(); } }
    g.fillStyle = '#ffb3c6'; for (const [x, y] of [[420, 760], [760, 770], [330, 745]]) { g.beginPath(); g.ellipse(x, y, 14, 10, .3, 0, Math.PI); g.fill(); g.strokeStyle = '#e88aa3'; g.lineWidth = 2; g.stroke(); }
    const sw = Math.sin(time * 1.4) * 8;
    g.strokeStyle = '#9b6b3f'; g.lineWidth = 16; g.beginPath(); g.moveTo(960, 700); g.quadraticCurveTo(985 + sw * .4, 560, 975 + sw, 450); g.stroke();
    for (let i = 0; i < 5; i++) { const a = -2.5 + i * .62, ex = 975 + sw + Math.cos(a) * 120, ey = 450 + Math.sin(a) * 60 + 50; g.strokeStyle = '#4a9d4f'; g.lineWidth = 14; g.beginPath(); g.moveTo(975 + sw, 450); g.quadraticCurveTo((975 + sw + ex) / 2, 410 + Math.sin(a) * 30, ex, ey); g.stroke(); }
    g.restore();
    lion(x0 + 520, 748);
  }
  function lion(x, y) {
    const r = roarV, b = blink(2.3), tail = Math.sin(time * 2.2) * .25;
    g.save(); g.translate(x, y); g.scale(1.12, 1.12); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = 'rgba(120,80,30,.25)'; g.beginPath(); g.ellipse(0, 4, 120, 16, 0, 0, TAU); g.fill();
    g.save(); g.translate(100, -30); g.rotate(tail); // tail
    g.strokeStyle = '#d99d4d'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(50, -10, 62, -60); g.stroke();
    g.fillStyle = '#c96f1e'; g.beginPath(); g.ellipse(64, -70, 18, 26, .3, 0, TAU); g.fill(); g.restore();
    const bg = g.createRadialGradient(-20, -90, 10, 0, -70, 100); bg.addColorStop(0, '#fbd88f'); bg.addColorStop(1, '#e8b25a');
    g.beginPath(); g.ellipse(0, -68, 86, 74, 0, 0, TAU); g.fillStyle = bg; g.fill(); g.lineWidth = 4; g.strokeStyle = '#b57a30'; g.stroke();
    g.beginPath(); g.ellipse(0, -52, 44, 54, 0, 0, TAU); g.fillStyle = '#fff0cc'; g.fill();
    for (const d of [-1, 1]) { g.beginPath(); D.roundRect(g, d * 40 - 17, -62, 34, 60, 16); g.fillStyle = bg; g.fill(); g.stroke(); g.beginPath(); g.ellipse(d * 40, 0, 26, 12, 0, 0, TAU); g.fillStyle = '#f5cb78'; g.fill(); g.stroke(); }
    // head group: tilts back and swells when roaring
    g.save(); g.translate(0, -150); g.rotate(-.15 * r + Math.sin(time * 1.3) * .02); g.scale(1 + .08 * r, 1 + .08 * r);
    const mc = ['#e48a2a', '#cf7420'], br = 1 + Math.sin(time * 2) * .02;
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 14; i++) {
      const a = i * TAU / 14 + ring * .22 + (r ? Math.sin(time * 30 + i) * .03 * r : 0), rr = (ring ? 84 : 100) * br + r * 8;
      g.beginPath(); g.arc(Math.cos(a) * rr * .96, Math.sin(a) * rr * .92, ring ? 30 : 33, 0, TAU); g.fillStyle = mc[ring]; g.fill();
    }
    g.beginPath(); g.arc(0, 0, 86, 0, TAU); g.fillStyle = '#e48a2a'; g.fill();
    for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 60, -62, 22, 0, TAU); g.fillStyle = '#f2c168'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#b57a30'; g.stroke(); g.beginPath(); g.arc(d * 60, -62, 11, 0, TAU); g.fillStyle = '#ffb3c0'; g.fill(); }
    const hg = g.createRadialGradient(-18, -22, 6, 0, 0, 74); hg.addColorStop(0, '#fde2a0'); hg.addColorStop(1, '#f0bd65');
    g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fillStyle = hg; g.fill(); g.lineWidth = 4; g.strokeStyle = '#b57a30'; g.stroke();
    g.fillStyle = '#fff3d4'; g.beginPath(); g.ellipse(0, 22, 40, 30, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,120,150,.4)'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 46, 14, 10, 0, TAU); g.fill(); }
    for (const d of [-1, 1]) {
      if (r > .3) { g.strokeStyle = '#5a3516'; g.lineWidth = 5; g.beginPath(); g.arc(d * 26, -12, 10, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); }
      else { g.save(); g.translate(d * 26 - 3, -10); g.scale(1, Math.max(.1, 1 - .9 * b)); g.beginPath(); g.ellipse(0, 0, 7, 9, 0, 0, TAU); g.fillStyle = '#2a1c14'; g.fill(); g.beginPath(); g.arc(-2.5, -3, 2.6, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore(); }
    }
    g.fillStyle = '#ff8fa6'; g.beginPath(); g.moveTo(-10, 8); g.quadraticCurveTo(0, 2, 10, 8); g.quadraticCurveTo(6, 20, 0, 20); g.quadraticCurveTo(-6, 20, -10, 8); g.fill();
    if (r > .05) { // big cartoon roar
      g.beginPath(); g.ellipse(0, 40, 26 * r + 6, 34 * r + 4, 0, 0, TAU); g.fillStyle = '#5a2430'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#b57a30'; g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-14 * r, 24); g.lineTo(-8 * r, 40 * r + 22); g.lineTo(-3 * r, 24); g.moveTo(14 * r, 24); g.lineTo(8 * r, 40 * r + 22); g.lineTo(3 * r, 24); g.fill();
      g.fillStyle = '#ff8fa6'; g.beginPath(); g.ellipse(0, 40 + 28 * r, 18 * r, 10 * r, 0, 0, TAU); g.fill();
    } else {
      g.strokeStyle = '#7a4a1e'; g.lineWidth = 4; g.beginPath(); g.arc(-10, 20, 10, .1, Math.PI * .8); g.stroke(); g.beginPath(); g.arc(10, 20, 10, Math.PI * .2, Math.PI - .1); g.stroke();
    }
    g.fillStyle = 'rgba(120,70,30,.45)'; for (const d of [-1, 1]) for (const [px, py] of [[16, 18], [24, 24], [14, 28]]) { g.beginPath(); g.arc(d * px, py + 4, 2, 0, TAU); g.fill(); }
    g.restore();
    if (r > .05) { // motion lines pointing toward the boat
      g.save(); g.translate(-30, -110); g.strokeStyle = 'rgba(255,255,255,' + (.85 * r) + ')'; g.lineWidth = 10;
      for (let k = 0; k < 3; k++) { const R = 70 + k * 46 + Math.sin(time * 22 + k) * 6 * r; g.beginPath(); g.arc(0, 0, R, Math.PI - .5, Math.PI + .5); g.stroke(); }
      g.lineWidth = 7; for (const a of [-.9, -.55, .55, .9]) { g.beginPath(); g.moveTo(-Math.cos(a) * 190, Math.sin(a) * 190); g.lineTo(-Math.cos(a) * 240, Math.sin(a) * 240); g.stroke(); }
      g.restore();
    }
    g.restore();
  }
  function croc() {
    if (crocEm < .01) return;
    const e = ease(crocEm), cx = BX + 430, shake = crocJ > .6 ? Math.sin(time * 18) * 3 : 0, y = BY + 16 + (1 - e) * 120 + Math.sin(time * 2.2) * 3;
    g.save(); g.beginPath(); g.rect(cx - 360, 380, 760, BY + 22 - 380); g.clip(); g.translate(cx + shake, y); g.lineJoin = g.lineCap = 'round';
    const gr = g.createLinearGradient(0, -110, 0, 0); gr.addColorStop(0, '#8fd065'); gr.addColorStop(1, '#5aa83f');
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(120 + i * 70, -6 - i * 2, 44, 28 + (2 - i) * 4, 0, Math.PI, TAU); g.fillStyle = '#4f9d3a'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#2f6e28'; g.stroke(); }
    g.beginPath(); D.roundRect(g, -190, -78, 330, 82, 40); g.fillStyle = gr; g.fill(); g.lineWidth = 5; g.strokeStyle = '#2f6e28'; g.stroke();
    const jaw = crocJ * 20; // lower jaw drops when laughing
    g.beginPath(); D.roundRect(g, -188, -26 + jaw * .5, 260, 34 + jaw, 17); g.fillStyle = '#b9e58f'; g.fill(); g.stroke();
    if (crocJ > .45) { g.beginPath(); g.ellipse(-60, -22 + jaw * .3, 100, 4 + jaw * .55, 0, 0, TAU); g.fillStyle = '#7a2a35'; g.fill(); g.beginPath(); g.ellipse(-60, -14 + jaw * .5, 50, 5, 0, Math.PI, TAU); g.fillStyle = '#ff8fa6'; g.fill(); }
    g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-170 + i * 46, -26); g.lineTo(-160 + i * 46, -12 - crocJ * 3); g.lineTo(-150 + i * 46, -26); g.fill(); }
    g.strokeStyle = '#2f6e28'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(-60, -22); g.quadraticCurveTo(-4, -18 + crocJ * 10, 28, -44); g.stroke(); // grin curls up
    g.fillStyle = '#3f8a30'; for (const d of [-1, 1]) { g.beginPath(); g.arc(-160 + d * 3, -52, 6, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,120,150,.45)'; g.beginPath(); g.arc(20, -34, 14, 0, TAU); g.fill();
    for (const ex of [-4, 62]) { // eye bumps
      g.beginPath(); g.arc(ex, -84, 25, 0, TAU); g.fillStyle = '#7fc455'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#2f6e28'; g.stroke();
      g.beginPath(); g.arc(ex, -86, 15, 0, TAU); g.fillStyle = '#fff'; g.fill();
      g.save(); g.translate(ex - 4, -86); g.scale(1, Math.max(.1, 1 - .9 * blink(ex))); g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fillStyle = '#1f2a1c'; g.fill(); g.beginPath(); g.arc(-2.5, -3, 2.6, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore();
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 4; g.beginPath(); g.ellipse(cx, BY + 18, 300 * e, 22, 0, 0, TAU); g.stroke();
  }

  /* ---------------- critters, butterflies, notes, sparkles ---------------- */
  function drawDuck(c) {
    g.save(); g.translate(c.x, c.y + Math.sin(time * 2.5 + c.ph) * 2.5); g.scale(c.s, c.s);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.beginPath(); g.ellipse(6, 16, 56, 9, 0, 0, TAU); g.stroke();
    g.beginPath(); g.ellipse(0, 0, 36, 23, 0, 0, TAU); g.fillStyle = '#ffd84a'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#d99a1c'; g.stroke();
    g.beginPath(); g.ellipse(6, -2, 18, 11, .2, 0, TAU); g.fillStyle = '#f2bc2e'; g.fill();
    g.beginPath(); g.arc(-26, -24, 16, 0, TAU); g.fillStyle = '#ffd84a'; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(-43, -20, 11, 6, 0, 0, TAU); g.fillStyle = '#ff9a3c'; g.fill();
    g.beginPath(); g.arc(-29, -27, 3.4, 0, TAU); g.fillStyle = '#2a1c14'; g.fill(); g.restore();
  }
  function drawFish(c) {
    const u = c.u, dyd = -4 * c.h * (1 - 2 * u), ang = Math.atan2(-dyd, 90);
    g.save(); g.translate(c.x, c.y); g.rotate(ang); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(34, 0); g.lineTo(58, -18 + Math.sin(time * 30) * 4); g.lineTo(58, 18 + Math.sin(time * 30) * 4); g.closePath(); g.fillStyle = '#f08a2c'; g.fill();
    g.beginPath(); g.ellipse(0, 0, 40, 22, 0, 0, TAU); g.fillStyle = '#ff9f3f'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#c4601a'; g.stroke();
    g.beginPath(); g.ellipse(-2, 9, 28, 9, 0, 0, Math.PI); g.fillStyle = '#ffe3b8'; g.fill();
    g.beginPath(); g.arc(-22, -5, 6, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(-23, -5, 3, 0, TAU); g.fillStyle = '#1f2a1c'; g.fill();
    g.strokeStyle = '#c4601a'; g.lineWidth = 3; g.beginPath(); g.arc(-34, 4, 6, .2, 1.4); g.stroke(); g.restore();
  }
  function drawFly(f) {
    const flap = .3 + .7 * Math.abs(Math.sin(time * 14 + f.ph)), a = clamp(Math.min(f.age / .4, (f.life - f.age) / .6), 0, 1);
    g.save(); g.globalAlpha = a; g.translate(f.x, f.y); g.rotate(Math.sin(time * 3 + f.ph) * .3);
    for (const d of [-1, 1]) {
      g.save(); g.scale(d * flap, 1);
      g.beginPath(); g.ellipse(14, -8, 17, 13, .5, 0, TAU); g.fillStyle = f.c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(80,40,80,.55)'; g.stroke();
      g.beginPath(); g.ellipse(10, 8, 11, 9, -.3, 0, TAU); g.fillStyle = f.c2; g.fill(); g.stroke();
      g.beginPath(); g.arc(16, -9, 4.5, 0, TAU); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); g.restore();
    }
    g.beginPath(); g.ellipse(0, 0, 3.6, 13, 0, 0, TAU); g.fillStyle = '#3b2a3f'; g.fill();
    g.strokeStyle = '#3b2a3f'; g.lineWidth = 2; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(d * 4, -22, d * 9, -24); g.stroke(); }
    g.restore();
  }
  function drawNote(n) {
    const a = clamp(Math.min(n.age / .3, (n.life - n.age) / .8), 0, 1);
    g.save(); g.globalAlpha = a; g.translate(n.x, n.y); g.rotate(Math.sin(time * 3 + n.ph) * .25); g.scale(n.s, n.s);
    g.fillStyle = g.strokeStyle = n.c; g.lineCap = 'round';
    g.beginPath(); g.ellipse(0, 0, 11, 8, -.45, 0, TAU); g.fill();
    g.lineWidth = 4; g.beginPath(); g.moveTo(9, -3); g.lineTo(9, -36); g.stroke();
    g.beginPath(); g.moveTo(9, -36); g.quadraticCurveTo(14, -22, 27, -22); g.quadraticCurveTo(22, -30, 22, -30); g.lineWidth = 5; g.stroke();
    g.restore();
  }
  function spawnFly() {
    const pal = [['#ff8fb8', '#ffd0e0'], ['#ffd34d', '#fff0a8'], ['#b58cf2', '#e0ccff'], ['#6ecbf5', '#c8ecfb']][(Math.random() * 4) | 0];
    flies.push({ x: rnd(150, 1500), y: rnd(560, 680), vx: rnd(-20, 50), vy: -rnd(40, 80), c: pal[0], c2: pal[1], ph: rnd(0, 6), age: 0, life: rnd(4, 5.5) });
  }
  function spawnNote() {
    const cs = ['#ff7aa8', '#ffa94d', '#7a6cf0', '#3fb27f'];
    notes.push({ x: bx + rnd(-200, 300), y: BY - 190 + rnd(-30, 20), vx: rnd(-10, 40), vy: -rnd(55, 95), c: cs[(Math.random() * 4) | 0], s: rnd(.8, 1.3), ph: rnd(0, 6), age: 0, life: rnd(3, 4) });
  }
  function spawnSpark() { sparks.push({ x: rnd(260, 1660), y: rnd(120, 560), r: rnd(12, 26), age: 0, life: rnd(1.6, 2.6), rot: rnd(0, 3) }); }
  function spawnCritter() {
    if (critters.length > 2) return;
    if (Math.random() < .5) {
      const y = 636 + rnd(0, 26);
      [[0, 0, .85], [100, 12, .55], [180, 8, .5]].forEach(([dx, dy, s], i) => critters.push({ k: 'duck', x: W + 90 + dx, y: y + dy, s, ph: i * 1.7 }));
    } else {
      const x = rnd(1000, 1400), y = rnd(715, 765); critters.push({ k: 'fish', x, y0: y, y, u: 0, h: rnd(120, 190), x0: x, dur: 1.1 });
      fx.ring(x, y, 0, .5);
    }
  }

  /* ---------------- the song module ---------------- */
  SingAlong.register({
    id: 'row',
    title: 'Row, Row, Row Your Boat',
    theme: { band: '#eaf6ff', ink: '#1f3550', accent: '#e8503f' },
    bpm: 168,
    tunes: {
      row: 'C:3 C:3 C:2 D E:3',
      gently: 'E:2 D E:2 F G:6',
      merrily: 'C5 C5 C5 G G G E E E C C C',
      dream: 'G:2 F E:2 D C:6',
      croc: 'C5:2 C5 G:2 G E:2 E C:3',
      scream: 'G:2 F E:2 D C:6',
      shore: 'E:2 D E:2 F G:6',
      lion: 'C5:2 C5 G:2 G E:3 C:3',
      roar: 'G:2 F E:2 D C:6'
    },
    actionLabel: 'Big splash',
    lines,

    init(api) {
      D = api.Draw; Sfx = api.Sfx; W = api.W; H = api.H; TAU = D.TAU;
      clamp = D.clamp; lerp = D.lerp; ease = D.easeInOut; seeded = D.seeded; rnd = api.rand;
      bgc = D.cache(W, H, c => D.sky(c, false));
      farT = D.cache(W, 280, paintFar); midT = D.cache(W, 230, paintMid); bankT = D.cache(W, 130, paintBank);
      nearT = D.cache(W, 160, paintNear); waterT = D.cache(W, H - WT + 20, paintWater);
      fx = D.makeSplashes(); confetti = D.makeConfetti(); clouds = D.makeClouds();
      resetState();
    },

    reset() { resetState(); },

    onLine(i, line, dir) {
      cur = i; tIn = 0; const c = line.cue;
      if (c === 'end') {
        celeb = 6; for (let k = 0; k < 6; k++) { spawnNote(); spawnFly(); }
      } else { celeb = 0; confetti.clear(); }
      if (c !== 'roar') roarT = -1;
      if (c === 'row') { boostLeft = 3; if (dir > 0) Sfx.splash(); }
      if (c === 'merrily') merT = 3.2;
      if (c === 'dream') { rbT = 0; for (let k = 0; k < 10; k++) spawnSpark(); }
      if (c === 'croc' && dir > 0) { Sfx.pop(); fx.splash(BX + 430, BY + 20); }
      if (c === 'roar') {
        roarT = 0;
        if (dir > 0) [[0, 250], [.13, 220], [.26, 190], [.4, 165]].forEach(([t, f]) => pend.push({ t, f }));
      }
    },

    action() {
      Sfx.splash(); boostLeft = Math.max(boostLeft, 1); rollKick = 1;
      for (const k of [0, 1]) { const o = oarGeom(k); fx.splash(bx + o.px + 30 - k * 10, BY + 62); }
      for (let n = 0; n < 12; n++) spray.push({ x: bx + rnd(-100, 200), y: BY + 50, vx: rnd(-140, 140), vy: -rnd(300, 560), life: rnd(.7, 1.1) });
    },

    update(dt, t) {
      time = t; tIn += dt;
      D.updateClouds(clouds, dt);
      const end = cur >= N, boost = boostLeft > 0, near = cur >= 8 && cur <= 11;
      // travel speed, stroke rhythm and the pose targets that follow the current line
      spd = sm(spd, end ? 0 : boost ? 120 : near ? 36 : cur < 0 ? 50 : 66, dt, 1.5);
      scroll += spd * dt;
      ampS = sm(ampS, boost ? 1 : .55, dt, 3); rest = sm(rest, end ? 1 : 0, dt, 3);
      const prev = Math.floor(ph); ph += (end ? 0 : boost ? 1.05 : .5) * dt;
      if (Math.floor(ph) !== prev && !end) { // a stroke begins: swirls and spray at the blades
        const strong = boost; if (boost) boostLeft--;
        for (const k of [0, 1]) {
          const o = oarGeom(k), x = bx + o.tx - 14, y = Math.max(BY + 50, BY + o.ty);
          swirls.push({ x, y, age: 0, life: strong ? 1.4 : .9, sc: strong ? 1.2 : .6 });
          if (strong) for (let n = 0; n < 6; n++) spray.push({ x, y, vx: rnd(-120, 60), vy: -rnd(200, 380), life: rnd(.5, .8) });
        }
      }
      sway = sm(sway, cur === 2 || cur === 14 ? 1 : 0, dt, 3);
      sur = sm(sur, cur === 7 && tIn < 2.6 ? 1 : 0, dt, 7);
      wv = sm(wv, end ? 1 : 0, dt, 4);
      gold = sm(gold, cur >= 12 ? 1 : 0, dt, .8);
      boatShift = sm(boatShift, cur >= 9 && cur <= 11 ? 70 : 0, dt, 1.2); bx = BX + boatShift;
      rollKick = Math.max(0, rollKick - dt * 1.3);
      crocEm = clamp(crocEm + ((cur === 6 || (cur === 7 && tIn < 2.8)) ? dt / .55 : -dt / .5), 0, 1);
      crocJ = sm(crocJ, cur === 7 ? 1 : .2, dt, 6);
            // Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: shore parked 100px further left so the whole lion (tail right edge ~+204px, roar lines left) stays inside the frame with >60px margin and clear of the boat.
      const sT = cur < 8 ? W + 780 : cur === 8 ? W - 330 : cur <= 11 ? W - 880 : -1300;
      shoreX = sm(shoreX, sT, dt, cur >= 12 ? .7 : 1);
      if (roarT >= 0) { roarT += dt; const u = roarT / 2; roarV = u > 1 ? 0 : Math.min(1, roarT / .18) * (u > .8 ? (1 - u) / .2 : 1); } else roarV = sm(roarV, 0, dt, 8);
      // delayed sound steps (the low roar glide)
      for (const p of pend) p.t -= dt;
      for (let i = pend.length - 1; i >= 0; i--) if (pend[i].t <= 0) { Sfx.tone(pend[i].f, .22, 'sine'); pend.splice(i, 1); }
      // swirls, spray, drifting water rings
      for (const s of swirls) { s.age += dt; s.x -= spd * .9 * dt; } swirls = swirls.filter(s => s.age < s.life);
      for (const s of spray) { s.vy += 1300 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; } spray = spray.filter(s => s.life > 0 && s.y < BY + 90);
      for (const r of fx.rings) r.x -= spd * .9 * dt;
      // merrily: butterflies and notes
      if (merT > 0) { merT -= dt; spawnAcc += dt; if (spawnAcc > .2) { spawnAcc = 0; Math.random() < .5 ? spawnFly() : spawnNote(); } }
      for (const f of flies) { f.age += dt; f.x += (f.vx + Math.sin(time * 2 + f.ph) * 40) * dt - spd * .3 * dt; f.y += (f.vy + Math.sin(time * 5 + f.ph) * 20) * dt; }
      for (const n of notes) { n.age += dt; n.x += (n.vx + Math.sin(time * 2 + n.ph) * 25) * dt; n.y += n.vy * dt; }
      flies = flies.filter(f => f.age < f.life); notes = notes.filter(n => n.age < n.life);
      // rainbow and sparkles
      // Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: cause of stuck rainbow: it ran on a 6s timer and never looked at the current line (so it also outlived stepping). Alpha now follows whether the current line is a dream line: fade in ~1s, out over 1.5s.
      const onDream = cur >= 0 && cur < N && lines[cur].cue === 'dream';
      rbA = onDream ? Math.min(1, rbA + dt / 1) : Math.max(0, rbA - dt / 1.5);
      if (rbT >= 0) { rbT += dt; if (rbT < 4) { spawnAcc += dt; if (spawnAcc > .09) { spawnAcc = 0; spawnSpark(); } } if (rbT > 6 || !onDream) rbT = -1; }
      for (const s of sparks) s.age += dt; sparks = sparks.filter(s => s.age < s.life);
      // fish and ducks now and then
      critWait -= dt; if (critWait <= 0) { critWait = rnd(6, 11); spawnCritter(); }
      for (const c of critters) {
        if (c.k === 'duck') c.x -= (spd * .8 + 55) * dt;
        else { c.u += dt / c.dur; c.x = c.x0 - 90 * c.u; c.y = c.y0 - 4 * c.h * c.u * (1 - c.u); if (c.u >= 1) { fx.ring(c.x, c.y0, 0, .5); c.dead = true; } }
      }
      critters = critters.filter(c => !c.dead && c.x > -200);
      fx.update(dt);
      if (celeb > 0) { celeb -= dt; confetti.spawn(Math.ceil(dt * 70)); if (Math.random() < dt * 3) spawnFly(); }
      confetti.update(dt, time);
    },

    draw(ctx, t) {
      g = ctx; time = t;
      g.drawImage(bgc, 0, 0);
      D.sun(g, time); D.drawClouds(g, clouds, false);
      tile(farT, 300, .06);
      if (rbA > .001) { // rainbow fades in and out
        const a = rbA * rbA * (3 - 2 * rbA) * .8;
        g.save(); g.globalAlpha = a; g.lineWidth = 27; g.lineCap = 'butt';
        ['#ff6b6b', '#ffa94d', '#ffe066', '#8fe388', '#6ecbf5', '#c79bf2'].forEach((col, i) => { g.strokeStyle = col; g.beginPath(); g.arc(960, 720, 560 - i * 26, Math.PI, TAU); g.stroke(); });
        D.cloud(g, { x: 390, y: 640, s: .9 }, false); D.cloud(g, { x: 1530, y: 640, s: .9 }, false); g.restore();
      }
      tile(midT, 420, .16); tile(bankT, 490, .45);
      g.drawImage(waterT, 0, WT - 20);
      dashes(WT + 20, BY - 40, 14, 1);
      drawShore();
      for (const c of critters) c.k === 'duck' ? drawDuck(c) : drawFish(c);
      croc();
      boat();
      frontWater();
      dashes(BY + 40, 850, 12, 4);
      for (const s of swirls) {
        const k = s.age / s.life, r = (16 + s.age * 70 * s.sc);
        g.strokeStyle = 'rgba(255,255,255,' + (.8 * (1 - k)) + ')'; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.ellipse(s.x, s.y, r, r * .3, 0, s.age * 4, s.age * 4 + Math.PI * 1.5); g.stroke();
        g.beginPath(); g.ellipse(s.x, s.y, r * .55, r * .17, 0, -s.age * 5, -s.age * 5 + Math.PI * 1.3); g.stroke();
      }
      fx.drawRings(g);
      g.fillStyle = '#fff'; g.strokeStyle = '#8ccbee'; g.lineWidth = 2;
      for (const s of spray) { g.globalAlpha = clamp(s.life * 2, 0, 1); g.beginPath(); g.arc(s.x, s.y, 5.5, 0, TAU); g.fill(); g.stroke(); } g.globalAlpha = 1;
      fx.drawDrops(g);
      tile(nearT, 740, 1.5);
      for (const f of flies) drawFly(f);
      for (const n of notes) drawNote(n);
      g.fillStyle = '#fff7c4';
      for (const s of sparks) { g.globalAlpha = Math.sin(Math.PI * s.age / s.life); D.star(g, s.x, s.y, s.r * (.7 + .3 * Math.sin(time * 8 + s.rot)), s.rot + time * .6, 4, .28); } g.globalAlpha = 1;
      if (gold > .01) { // open river in golden light
        const gl = g.createLinearGradient(0, 0, 0, 760); gl.addColorStop(0, 'rgba(255,205,120,.22)'); gl.addColorStop(1, 'rgba(255,160,80,.14)');
        g.globalAlpha = gold; g.fillStyle = gl; g.fillRect(0, 0, W, 860);
        const sg = g.createRadialGradient(1560, 170, 20, 1560, 170, 420); sg.addColorStop(0, 'rgba(255,214,120,.55)'); sg.addColorStop(1, 'rgba(255,214,120,0)');
        g.fillStyle = sg; g.fillRect(1100, 0, 820, 600); g.globalAlpha = 1;
      }
      confetti.draw(g);
      g.globalAlpha = 1;
    }
  });
})();
