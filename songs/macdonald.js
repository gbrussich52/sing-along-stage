// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: Old MacDonald Had a Farm song module (farmyard scene, five animals that trot out of the barn and sound off in speech bubbles) so kids can sing along with a bouncy animal-sound song.
(function () {
  'use strict';
  let D, Sfx, W = 1920, H = 1080, TAU = Math.PI * 2, clamp, lerp, ease, seeded, rnd, g;

  /* ---------------- animals and lyrics ---------------- */
  const ANIMALS = [
    { k: 'cow', name: 'cow', s: 'moo', word: 'MOO!', col: '#c8433a', spot: { x: 690, y: 815, s: 1 }, dir: 1, head: [105, -165] },
    { k: 'pig', name: 'pig', s: 'oink', word: 'OINK!', col: '#d9578a', spot: { x: 930, y: 840, s: .95 }, dir: -1, head: [90, -102] },
    { k: 'duck', name: 'duck', s: 'quack', word: 'QUACK!', col: '#e08a1e', spot: { x: 240, y: 782, s: .95 }, dir: 1, head: [52, -112] },
    { k: 'sheep', name: 'sheep', s: 'baa', word: 'BAA!', col: '#7a5aa8', spot: { x: 1170, y: 818, s: .95 }, dir: -1, head: [92, -100] },
    { k: 'horse', name: 'horse', s: 'neigh', word: 'NEIGH!', col: '#9a5b2c', spot: { x: 1440, y: 825, s: .92 }, dir: -1, head: [150, -290] }
  ];
  const lines = [];
  ANIMALS.forEach((an, a) => {
    const s = an.s;
    [['Old MacDonald had a *farm*', 'farm'], ['E-I-E-I-O', 'eieio'], [`And on that farm he had a *${an.name}*`, 'animal'], ['E-I-E-I-O', 'eieio'],
      [`With a *${s} ${s}* here`, 'here'], [`And a *${s} ${s}* there`, 'there'], [`Here a *${s}*, there a *${s}*`, 'herethere'],
      [`Everywhere a *${s} ${s}*`, 'everywhere'], ['Old MacDonald had a farm', 'farm'], ['E-I-E-I-O', 'eieio']
    ].forEach(([text, cue]) => lines.push({ text, cue, a }));
  });
  const DOOR = { x: 960, y: 704 }, WALK = 1.7, FARMER = { x: 1745, y: 826, s: 1.1 }, POND = { x: 240, y: 782 };

  /* ---------------- state ---------------- */
  let an = [], bgc, clouds, fx, confetti, time = 0;
  let bubbles = [], events = [], notes = [], chickens = [], flowers = [];
  let doorO = 0, hat = 0, bounce = 0, vane = 0, vaneSpin = 0, celeb = 0, fBlink = 0, fbt = -1, fnb = 2, hostWave = 0;

  function sched(d, fn) { if (d <= 0) fn(); else events.push({ t: d, fn }); }
  function mkAnimal(i) {
    return { i, k: ANIMALS[i].k, def: ANIMALS[i], vis: 0, wt: 0, popped: true, x: 0, y: 0, s: 1, dir: ANIMALS[i].dir, talk: 0, sq: 9, hop: 0, blink: 0, bt: -1, nb: rnd(1, 4),
      tail: 0, flick: 0, nextFlick: rnd(2, 6), inPond: false, wool: null };
  }
  function place(a) { const sp = a.def.spot; a.x = sp.x; a.y = sp.y; a.s = sp.s; a.inPond = a.k === 'duck'; }
  function speak(i, side, delay, snd) {
    sched(delay || 0, () => {
      const a = an[i]; if (!a || a.vis < 1) return;
      a.talk = .55; a.sq = 0;
      if (bubbles.length > 12) bubbles.shift();
      bubbles.push({ i, side, t: 0 });
      if (snd !== false) Sfx[a.def.s]();
    });
  }
  function headPos(a) { return [a.x + a.dir * a.def.head[0] * a.s, a.y + a.def.head[1] * a.s]; }

  // Put every animal in the right place for line i. Only a forward tap on the "animal" line walks one out of the barn.
  function setScene(i, dir) {
    const v = i >= lines.length ? 5 : Math.floor(i / 10), r = i < 0 ? -1 : i % 10;
    an.forEach((a, j) => {
      const want = (j < v || (j === v && r >= 2)) ? 2 : 0;
      if (want === 0) { a.vis = 0; a.inPond = false; return; }
      if (a.vis === 0 && dir > 0 && j === v && r === 2) {
        a.vis = 1; a.wt = -.4; a.popped = false; a.inPond = false; const sp = a.def.spot; a.x = DOOR.x; a.y = DOOR.y; a.s = .4 * sp.s; doorO = Math.max(doorO, .01);
      } else if (a.vis === 0 || (a.vis === 1 && dir < 0)) { a.vis = 2; place(a); }
    });
  }

  /* ---------------- little helpers ---------------- */
  function eye(x, y, r, b) {
    g.save(); g.translate(x, y); g.scale(1, Math.max(.1, 1 - .9 * b));
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = '#fffdf6'; g.fill();
    g.beginPath(); g.arc(r * .18, r * .1, r * .62, 0, TAU); g.fillStyle = '#2a1d1a'; g.fill();
    g.beginPath(); g.arc(r * .38, -r * .25, r * .22, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function leg(x, top, w, sw, col, hoof) {
    g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, top); g.lineTo(x + sw, -14); g.stroke();
    g.beginPath(); g.ellipse(x + sw, -7, w * .56, 8, 0, 0, TAU); g.fillStyle = hoof; g.fill();
  }
  function mouth(x, y, w, m) {
    g.beginPath(); g.ellipse(x, y + m * w * .2, w * .5, 2.5 + m * w * .34, 0, 0, TAU); g.fillStyle = '#8a2d3b'; g.fill();
    if (m > .25) { g.beginPath(); g.ellipse(x, y + m * w * .34, w * .3, m * w * .14, 0, 0, TAU); g.fillStyle = '#f27d93'; g.fill(); }
  }
  function blush(x, y, r) { g.fillStyle = 'rgba(255,120,140,.38)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function outline(col, w) { g.lineWidth = w || 4; g.strokeStyle = col; g.lineJoin = 'round'; }

  /* ---------------- animals (drawn facing right, feet at 0,0) ---------------- */
  function drawCow(a, m, ph, b) {
    const sw = Math.sin(ph) * 13;
    leg(-78, -82, 26, sw, '#d9d0c4', '#4a3a3a'); leg(58, -82, 26, -sw, '#d9d0c4', '#4a3a3a');
    g.save(); g.translate(-112, -165); g.rotate(.55 + a.tail); g.strokeStyle = '#4a3a3a'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-18, 40, -6, 84); g.stroke();
    g.beginPath(); g.ellipse(-6, 90, 13, 20, .1, 0, TAU); g.fillStyle = '#2f2424'; g.fill(); g.restore();
    g.beginPath(); g.ellipse(-22, -68, 25, 16, 0, 0, TAU); g.fillStyle = '#f6a6ae'; g.fill(); outline('#a9636d', 3); g.stroke();
    const bg = g.createRadialGradient(-20, -170, 10, 0, -128, 130); bg.addColorStop(0, '#fffefb'); bg.addColorStop(1, '#ece4d8');
    g.beginPath(); g.ellipse(0, -128, 118, 70, 0, 0, TAU); g.fillStyle = bg; g.fill();
    g.save(); g.clip(); g.fillStyle = '#4a3a3a';
    for (const [x, y, rx, ry, r] of [[-58, -158, 40, 30, .3], [28, -92, 34, 24, -.2], [74, -168, 26, 20, .5], [-96, -104, 24, 30, 0]]) { g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, TAU); g.fill(); }
    g.restore(); g.beginPath(); g.ellipse(0, -128, 118, 70, 0, 0, TAU); outline('#4a3a3a', 4); g.stroke();
    leg(-48, -82, 28, -sw, '#fbf6ee', '#4a3a3a'); leg(86, -82, 28, sw, '#fbf6ee', '#4a3a3a');
    g.save(); g.translate(104, -170 + Math.sin(time * 2 + a.i) * 2); g.rotate(m * .1);
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(-6 + d * 22, -46, 7, 22, d * .3, 0, TAU); g.fillStyle = '#f5e7b8'; g.fill(); outline('#a98f4e', 3); g.stroke(); }
    g.beginPath(); g.ellipse(-44, -24, 30, 14, -.55, 0, TAU); g.fillStyle = '#4a3a3a'; g.fill();
    g.beginPath(); g.ellipse(0, 0, 58, 52, 0, 0, TAU); g.fillStyle = '#fffdf8'; g.fill(); outline('#4a3a3a', 4); g.stroke();
    g.beginPath(); g.ellipse(-20, -22, 22, 20, .4, 0, TAU); g.fillStyle = '#4a3a3a'; g.fill();
    g.beginPath(); g.ellipse(34, 16, 36, 28, 0, 0, TAU); g.fillStyle = '#f9b6bd'; g.fill(); outline('#b36c78', 3); g.stroke();
    g.fillStyle = '#b36c78'; for (const x of [24, 46]) { g.beginPath(); g.ellipse(x, 6, 4, 6, 0, 0, TAU); g.fill(); }
    mouth(36, 32, 30, m); eye(14, -14, 9, b); blush(0, 14, 9); g.restore();
  }
  function drawPig(a, m, ph, b) {
    const sw = Math.sin(ph) * 10, P = '#ffb3c6', Pd = '#e8839f';
    leg(-52, -58, 26, sw, Pd, '#7a4a4a'); leg(36, -58, 26, -sw, Pd, '#7a4a4a');
    g.save(); g.translate(-96, -108); g.rotate(a.tail * 1.5); g.strokeStyle = Pd; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath();
    for (let k = 0; k <= 30; k++) { const t = k / 30, an2 = t * TAU * 2.1, r = 16 * (1 - t * .55); const x = -10 - r + Math.cos(an2) * r, y = -4 + Math.sin(an2) * r; k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.restore();
    const bg = g.createRadialGradient(-20, -140, 10, 0, -96, 110); bg.addColorStop(0, '#ffd0dc'); bg.addColorStop(1, P);
    g.beginPath(); g.ellipse(0, -96, 104, 68, 0, 0, TAU); g.fillStyle = bg; g.fill(); outline(Pd, 4); g.stroke();
    leg(-22, -58, 28, -sw, P, '#7a4a4a'); leg(68, -58, 28, sw, P, '#7a4a4a');
    g.save(); g.translate(88, -104 + Math.sin(time * 2.2 + a.i) * 2); g.rotate(m * .08);
    g.beginPath(); g.moveTo(-24, -34); g.quadraticCurveTo(-36, -92, -62, -50 + a.flick * 6); g.quadraticCurveTo(-48, -26, -24, -22); g.fillStyle = Pd; g.fill(); outline('#c76585', 3); g.stroke();
    g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fillStyle = bg; g.fill(); outline(Pd, 4); g.stroke();
    mouth(40, 33, 30, m);
    g.beginPath(); g.ellipse(46, 6, 28, 22, 0, 0, TAU); g.fillStyle = '#ff97b4'; g.fill(); outline('#d96a8e', 3); g.stroke();
    g.fillStyle = '#b8456c'; for (const y of [-1, 13]) { g.beginPath(); g.ellipse(52, y, 4.5, 6, 0, 0, TAU); g.fill(); }
    eye(12, -18, 9, b); blush(-6, 18, 11); g.restore();
  }
  function drawDuck(a, m, ph, b) {
    const wob = Math.sin(ph) * .05; g.rotate(wob);
    if (!a.inPond) { g.fillStyle = '#ff9a2e'; for (const [x, s2] of [[-14, 1], [20, -1]]) { g.save(); g.translate(x + Math.sin(ph) * 5 * s2, -4); g.beginPath(); g.moveTo(-6, -22); g.lineTo(-4, -2); g.lineTo(-24, 0); g.quadraticCurveTo(-2, -12, 24, 0); g.lineTo(6, -2); g.lineTo(6, -22); g.fill(); g.restore(); } }
    g.beginPath(); g.moveTo(-60, -80); g.quadraticCurveTo(-96, -92, -88, -112); g.quadraticCurveTo(-70, -92, -50, -88); g.fillStyle = '#f4efe6'; g.fill(); outline('#cfc6b6', 3); g.stroke();
    const bg = g.createRadialGradient(-10, -90, 6, 0, -64, 80); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#efe8da');
    g.beginPath(); g.ellipse(0, -60, 72, 50, 0, 0, TAU); g.fillStyle = bg; g.fill(); outline('#cfc6b6', 4); g.stroke();
    g.save(); g.translate(-8, -58 + Math.sin(time * 6 + a.i) * (m > 0 ? 3 : 0)); g.rotate(-.1 - a.flick * .2);
    g.beginPath(); g.ellipse(0, 0, 40, 24, .15, 0, TAU); g.fillStyle = '#e3dccb'; g.fill(); outline('#bdb29c', 3); g.stroke(); g.restore();
    g.save(); g.translate(46, -108); g.rotate(m * .05);
    g.beginPath(); g.moveTo(-34, 42); g.quadraticCurveTo(-30, 0, -28, -8); g.lineTo(26, 6); g.quadraticCurveTo(24, 36, 22, 46); g.fillStyle = '#fbf8f0'; g.fill();
    g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.fillStyle = bg; g.fill(); outline('#cfc6b6', 4); g.stroke();
    g.fillStyle = '#ffa230'; outline('#c76f10', 3);
    g.beginPath(); g.ellipse(36, 6 - m * 3, 28, 11, -.04, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(32, 18 + m * 16, 24, 9, .05, 0, TAU); g.fill(); g.stroke();
    if (m > .2) { g.beginPath(); g.ellipse(32, 14 + m * 8, 17, m * 7, 0, 0, TAU); g.fillStyle = '#8a2d3b'; g.fill(); }
    eye(8, -12, 8, b); blush(-8, 6, 8); g.restore();
  }
  function drawSheep(a, m, ph, b) {
    const sw = Math.sin(ph) * 10, wd = '#4a3a3e';
    leg(-50, -62, 17, sw, wd, '#2c2224'); leg(40, -62, 17, -sw, wd, '#2c2224');
    if (!a.wool) { const r = seeded(40 + a.i), w = []; for (let k = 0; k < 26; k++) { const t = k / 26 * TAU, rr = k < 14 ? 1 : r() * .6; w.push([Math.cos(t) * 74 * rr, -100 + Math.sin(t) * 46 * rr, 26 + r() * 9]); } a.wool = w; }
    g.fillStyle = '#fffdf8'; outline('#d8cfc3', 3);
    for (const [x, y, r] of a.wool) { g.beginPath(); g.arc(x, y + Math.sin(time * 1.5 + x) * 1.5, r, 0, TAU); g.fill(); g.stroke(); }
    for (const [x, y, r] of a.wool) { g.beginPath(); g.arc(x, y, r - 2, 0, TAU); g.fill(); }
    leg(-24, -62, 18, -sw, wd, '#2c2224'); leg(66, -62, 18, sw, wd, '#2c2224');
    g.save(); g.translate(92, -104 + Math.sin(time * 2 + a.i) * 2); g.rotate(m * .08);
    for (const d of [-1, 1]) { g.save(); g.translate(-26, -18 + d * 4); g.rotate(d * .6 - .4 + a.flick * .1); g.beginPath(); g.ellipse(-12, 0, 24, 11, 0, 0, TAU); g.fillStyle = '#5b4a4e'; g.fill(); g.restore(); }
    for (const [x, y, r] of [[-12, -46, 18], [10, -50, 17], [-30, -38, 14], [30, -42, 14]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#fffdf8'; g.fill(); outline('#d8cfc3', 3); g.stroke(); g.beginPath(); g.arc(x, y, r - 2, 0, TAU); g.fill(); }
    g.beginPath(); g.ellipse(6, 4, 38, 42, 0, 0, TAU); g.fillStyle = '#5b4a4e'; g.fill(); outline('#3b2e32', 4); g.stroke();
    g.beginPath(); g.ellipse(22, 22, 20, 15, 0, 0, TAU); g.fillStyle = '#7b6469'; g.fill();
    g.fillStyle = '#2c2224'; g.beginPath(); g.ellipse(26, 14, 5, 3.5, 0, 0, TAU); g.fill();
    mouth(22, 30, 22, m); eye(10, -8, 10, b); blush(-10, 18, 9); g.restore();
  }
  function drawHorse(a, m, ph, b) {
    const sw = Math.sin(ph) * 15, B = '#a9693a', Bd = '#7d4a26', M = '#3f2415';
    leg(-92, -150, 22, sw, '#8e5730', '#2c1a0e'); leg(70, -150, 22, -sw, '#8e5730', '#2c1a0e');
    g.save(); g.translate(-126, -206); g.rotate(.5 + a.tail * 1.4); g.fillStyle = M; g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(-52, 20, -30, 110); g.quadraticCurveTo(-8, 70, 12, 14); g.fill(); g.restore();
    g.strokeStyle = Bd; g.lineWidth = 78; g.lineCap = 'round'; g.beginPath(); g.moveTo(88, -214); g.lineTo(128, -296); g.stroke();
    g.strokeStyle = B; g.lineWidth = 70; g.beginPath(); g.moveTo(88, -214); g.lineTo(128, -296); g.stroke();
    const bg = g.createRadialGradient(-20, -240, 10, 0, -190, 140); bg.addColorStop(0, '#c78650'); bg.addColorStop(1, B);
    g.beginPath(); g.ellipse(0, -190, 132, 64, 0, 0, TAU); g.fillStyle = bg; g.fill(); outline(Bd, 4); g.stroke();
    leg(-62, -150, 24, -sw, B, '#2c1a0e'); leg(100, -150, 24, sw, B, '#2c1a0e');
    g.fillStyle = M; for (let k = 0; k < 6; k++) { const t = k / 5; g.beginPath(); g.ellipse(lerp(66, 108, t) - 22, lerp(-228, -312, t) - 6, 20, 15, .5, 0, TAU); g.fill(); }
    g.save(); g.translate(138, -300 + Math.sin(time * 2 + a.i) * 2); g.rotate(.5 + m * .04);
    g.beginPath(); g.moveTo(-14, -20); g.lineTo(-6, -58 + a.flick * 6); g.lineTo(12, -22); g.fillStyle = B; g.fill(); outline(Bd, 3); g.stroke();
    g.beginPath(); g.ellipse(32, 0, 60, 33, 0, 0, TAU); g.fillStyle = B; g.fill(); outline(Bd, 4); g.stroke();
    g.beginPath(); g.ellipse(34, -10, 38, 7, 0, 0, TAU); g.fillStyle = '#fffaf0'; g.fill();
    g.beginPath(); g.ellipse(84, 6, 26, 24, 0, 0, TAU); g.fillStyle = '#c98c5a'; g.fill(); outline(Bd, 3); g.stroke();
    g.fillStyle = '#4a2a18'; g.beginPath(); g.ellipse(94, -2, 4, 6, 0, 0, TAU); g.fill();
    g.save(); g.translate(66, 22); g.rotate(m * .42); g.beginPath(); g.ellipse(18, 6, 32, 11, 0, 0, TAU); g.fillStyle = '#b97c4c'; g.fill(); outline(Bd, 3); g.stroke(); g.restore();
    if (m > .2) { g.beginPath(); g.ellipse(86, 22 + m * 8, 18, m * 9, .3, 0, TAU); g.fillStyle = '#8a2d3b'; g.fill(); }
    eye(16, -12, 9, b); blush(14, 16, 9); g.restore();
  }
  const DRAWERS = { cow: drawCow, pig: drawPig, duck: drawDuck, sheep: drawSheep, horse: drawHorse };

  function drawAnimal(a) {
    if (a.vis === 0 || (a.vis === 1 && a.wt < 0)) return;
    const m = a.talk > 0 ? clamp(a.talk * 5, 0, 1) * (.55 + .45 * Math.sin(time * 32)) : 0;
    const u = a.sq, k = u < 1 ? Math.exp(-5 * u) * Math.sin(u * 22) * .17 : 0;
    const walking = a.vis === 1;
    let lift = 0;
    if (a.hop > 0) lift += Math.sin(Math.PI * (1 - a.hop / .5)) * 38;
    if (celeb > 0) lift += Math.abs(Math.sin(time * 7 + a.i * .8)) * 36;
    if (walking) lift += Math.abs(Math.sin(a.wt * 11)) * 22 * Math.sin(Math.PI * clamp(a.wt / WALK, 0, 1));
    const breathe = Math.sin(time * 2.2 + a.i) * .012;
    const sp = clamp(1 - lift / 120, .5, 1);
    g.fillStyle = 'rgba(40,70,30,.2)'; g.beginPath(); g.ellipse(a.x, a.y + 4, 98 * a.s * sp * (a.k === 'duck' ? .7 : 1), 16 * a.s * sp, 0, 0, TAU); g.fill();
    g.save(); g.translate(a.x, a.y - lift); g.scale(a.dir * a.s * (1 + k + breathe), a.s * (1 - k - breathe)); g.lineJoin = g.lineCap = 'round';
    if (a.inPond) { g.beginPath(); g.rect(-200, -400, 400, 400 - 16); g.clip(); }
    DRAWERS[a.k](a, m, walking ? time * 14 + a.i : 0, a.blink);
    g.restore();
    if (a.inPond) {
      g.fillStyle = 'rgba(88,172,226,.55)'; g.beginPath(); g.ellipse(a.x, a.y - lift * .4 - 6, 86 * a.s, 15 * a.s, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.beginPath(); g.ellipse(a.x, a.y - lift * .4 - 6, 86 * a.s, 15 * a.s, 0, 0, TAU); g.stroke();
    }
  }

  /* ---------------- speech bubbles and notes ---------------- */
  function drawBubble(b) {
    const a = an[b.i], t = b.t; if (!a || t < 0) return;
    const life = 1.9, sc = t < .5 ? D.easeOutElastic(clamp(t / .5, 0, 1)) : 1, al = clamp((life - t) / .35, 0, 1);
    if (al <= 0) return;
    const [hx, hy] = headPos(a), word = a.def.word, w = 90 + word.length * 40, h = 138;
    const bx = clamp(hx + b.side * 250, 200, 1720), by = clamp(hy - 150 - (b.side === 0 ? 80 : 0), 160, 640);
    const rise = Math.min(t, 1) * -14;
    g.save(); g.globalAlpha = al; g.translate(bx, by + rise); g.scale(sc, sc);
    const dx = hx - bx, dy = hy - (by + rise), d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    g.fillStyle = '#fff'; outline(a.def.col, 7);
    g.beginPath(); g.moveTo(nx * 30, ny * 30); g.lineTo(dx * .62 / sc, dy * .62 / sc); g.lineTo(-nx * 30, -ny * 30); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); D.roundRect(g, -w / 2, -h / 2, w, h, 62); g.fill(); g.stroke();
    g.beginPath(); D.roundRect(g, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 58); g.fill();
    g.font = 'bold 76px "Trebuchet MS","Comic Sans MS",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.12)'; g.strokeText(word, 0, 6); g.fillStyle = a.def.col; g.fillText(word, 0, 4);
    g.restore();
  }
  function drawNote(n) {
    g.save(); g.translate(n.x, n.y); g.rotate(n.r); g.globalAlpha = clamp(n.life * 1.6, 0, 1); g.fillStyle = g.strokeStyle = n.col; g.scale(n.sc, n.sc);
    g.beginPath(); g.ellipse(0, 0, 15, 11, -.4, 0, TAU); g.fill();
    g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(12, -3); g.lineTo(12, -50); g.quadraticCurveTo(26, -42, 28, -26); g.stroke(); g.restore();
  }
  function spawnNotes(n) {
    const cols = ['#e8478a', '#3b8fe0', '#f2a516', '#38b36a', '#8a5ad8'];
    for (let k = 0; k < n; k++) notes.push({ x: FARMER.x - 30 + rnd(-50, 60), y: FARMER.y - 340 * FARMER.s * .9, vx: rnd(-90, 90), vy: rnd(-230, -150), life: 1.6, r: rnd(-.4, .4), sc: rnd(.9, 1.3), col: cols[k % 5] });
  }

  /* ---------------- scene art ---------------- */
  function paintBg(c) {
    D.sky(c, false); D.hills(c, false);
    // rolling fields: lighter and darker bands on the far hills
    for (const [y, col, h] of [[480, '#a9d896', 22], [500, '#b9e3a4', 16], [545, '#8cc97a', 26], [572, '#a6d994', 18]]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, y + 40);
      for (let x = 0; x <= W; x += 40) c.lineTo(x, y + Math.sin(x * .006 + y) * h * .5 + 20);
      c.lineTo(W, y + 40 + h); for (let x = W; x >= 0; x -= 40) c.lineTo(x, y + h + Math.sin(x * .006 + y) * h * .5 + 30); c.closePath(); c.fill();
    }
    const gr = c.createLinearGradient(0, 640, 0, 1080); gr.addColorStop(0, '#86cf72'); gr.addColorStop(1, '#5eb057');
    c.fillStyle = gr; c.beginPath(); c.moveTo(0, 650); for (let x = 0; x <= W; x += 40) c.lineTo(x, 650 + Math.sin(x * .004) * 10); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
    c.fillStyle = '#ecd6a2'; c.beginPath(); c.ellipse(960, 790, 760, 82, 0, 0, TAU); c.fill();
    c.fillStyle = '#e0c68c'; c.beginPath(); c.ellipse(960, 800, 660, 56, 0, 0, TAU); c.fill();
    const r = seeded(9); c.fillStyle = 'rgba(120,170,80,.35)';
    for (let k = 0; k < 90; k++) { const x = r() * W, y = 700 + r() * 150; c.beginPath(); c.ellipse(x, y, 6, 3, 0, 0, TAU); c.fill(); }
    // white fence
    for (const [x0, x1] of [[520, 740], [1290, 1720]]) {
      c.fillStyle = '#fff'; c.strokeStyle = '#cfd6dc'; c.lineWidth = 3;
      for (let y of [716, 748]) { c.beginPath(); D.roundRect(c, x0, y, x1 - x0, 11, 5); c.fill(); c.stroke(); }
      for (let x = x0; x <= x1; x += 54) { c.beginPath(); D.roundRect(c, x, 690, 20, 90, 8); c.fill(); c.stroke(); }
    }
    // haystack
    const hs = c.createRadialGradient(480, 650, 10, 480, 700, 120); hs.addColorStop(0, '#f6d870'); hs.addColorStop(1, '#d9a93c');
    c.fillStyle = hs; c.beginPath(); c.moveTo(380, 748); c.quadraticCurveTo(384, 620, 480, 612); c.quadraticCurveTo(576, 620, 580, 748); c.closePath(); c.fill(); c.strokeStyle = '#b98a28'; c.lineWidth = 4; c.stroke();
    c.strokeStyle = 'rgba(160,110,20,.5)'; c.lineWidth = 3; c.lineCap = 'round';
    for (let k = 0; k < 14; k++) { const x = 400 + k * 13, y = 660 + (k % 4) * 22; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 24 - (k % 3) * 8, y + 16); c.stroke(); }
    // silo
    const sg = c.createLinearGradient(1170, 0, 1290, 0); sg.addColorStop(0, '#dfe5ea'); sg.addColorStop(.5, '#f6f8fa'); sg.addColorStop(1, '#b9c3cc');
    c.fillStyle = sg; c.beginPath(); D.roundRect(c, 1170, 380, 120, 330, 10); c.fill(); c.strokeStyle = '#98a4ae'; c.lineWidth = 4; c.stroke();
    for (const y of [450, 520, 590, 650]) { c.beginPath(); c.moveTo(1172, y); c.lineTo(1288, y); c.stroke(); }
    c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(1160, 392); c.quadraticCurveTo(1230, 290, 1300, 392); c.closePath(); c.fill(); c.strokeStyle = '#8e2a20'; c.stroke();
    // barn
    c.fillStyle = '#b3302a'; c.beginPath(); c.moveTo(700, 420); c.lineTo(790, 300); c.lineTo(960, 252); c.lineTo(1130, 300); c.lineTo(1220, 420); c.closePath(); c.fill(); c.strokeStyle = '#7e1f1b'; c.lineWidth = 5; c.stroke();
    const bgr = c.createLinearGradient(0, 400, 0, 710); bgr.addColorStop(0, '#e2564a'); bgr.addColorStop(1, '#c63d33');
    c.fillStyle = bgr; c.fillRect(740, 400, 440, 310); c.strokeStyle = '#8e2a20'; c.strokeRect(740, 400, 440, 310);
    c.strokeStyle = 'rgba(120,30,25,.28)'; c.lineWidth = 3; for (let x = 770; x < 1180; x += 30) { c.beginPath(); c.moveTo(x, 402); c.lineTo(x, 708); c.stroke(); }
    c.fillStyle = '#fff'; c.fillRect(740, 400, 440, 14); c.fillRect(740, 696, 440, 14); c.fillRect(740, 400, 14, 310); c.fillRect(1166, 400, 14, 310);
    c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(700, 420); c.lineTo(790, 300); c.lineTo(960, 252); c.lineTo(1130, 300); c.lineTo(1220, 420); c.stroke();
    c.fillStyle = '#4a2a22'; c.beginPath(); D.roundRect(c, 920, 330, 80, 78, 12); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 8; c.stroke();
    c.beginPath(); c.moveTo(960, 332); c.lineTo(960, 406); c.moveTo(922, 369); c.lineTo(998, 369); c.stroke();
    const dg = c.createLinearGradient(0, 520, 0, 700); dg.addColorStop(0, '#2c1612'); dg.addColorStop(1, '#6b4326');
    c.fillStyle = dg; c.fillRect(876, 520, 168, 180);
    c.fillStyle = '#e8c15a'; c.beginPath(); c.ellipse(960, 700, 70, 18, 0, Math.PI, TAU); c.fill();
  }
  function drawDoors() {
    const o = ease(clamp(doorO, 0, 1)), pw = 84 * (1 - o * .88);
    for (const d of [-1, 1]) {
      const hx = 960 + d * 84, x = d < 0 ? hx : hx - pw;
      g.fillStyle = '#d9483b'; g.fillRect(x, 520, pw, 180); g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(x + 3, 523, pw - 6, 174);
      if (pw > 24) { g.beginPath(); g.moveTo(x + 4, 524); g.lineTo(x + pw - 4, 696); g.moveTo(x + pw - 4, 524); g.lineTo(x + 4, 696); g.stroke(); }
    }
  }
  function drawVane() {
    g.save(); g.translate(960, 252); g.strokeStyle = '#3f3f48'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -60); g.stroke();
    g.translate(0, -58); g.fillStyle = '#e2564a'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill();
    g.scale(Math.cos(vane), 1); g.fillStyle = '#3f3f48';
    g.beginPath(); g.moveTo(-54, 0); g.lineTo(-30, -14); g.lineTo(-30, 14); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(54, 0); g.lineTo(24, -18); g.lineTo(24, 18); g.closePath(); g.fill();
    g.fillRect(-30, -3, 54, 6); g.restore();
  }
  function drawPond() {
    const x = POND.x, y = POND.y;
    g.fillStyle = '#7fc46c'; g.beginPath(); g.ellipse(x, y + 4, 222, 80, 0, 0, TAU); g.fill();
    g.fillStyle = '#c9b48a'; g.beginPath(); g.ellipse(x, y + 4, 206, 70, 0, 0, TAU); g.fill();
    const wg = g.createLinearGradient(0, y - 62, 0, y + 70); wg.addColorStop(0, '#8fd4ee'); wg.addColorStop(1, '#4fa6d6');
    g.fillStyle = wg; g.beginPath(); g.ellipse(x, y, 196, 62, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const q = (time * .35 + k / 3) % 1; g.globalAlpha = (1 - q) * .8; g.beginPath(); g.ellipse(x - 60 + k * 70, y + 10 - k * 8, 30 + q * 40, 7 + q * 9, 0, 0, TAU); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#55b45e'; g.beginPath(); g.ellipse(x + 120, y + 18, 28, 10, 0, 0, TAU); g.fill();
    g.fillStyle = '#ff9fc4'; g.beginPath(); g.arc(x + 126, y + 12, 7, 0, TAU); g.fill();
    for (const [rx, s] of [[x - 214, 1], [x - 186, .8], [x + 208, .9]]) {
      const sway = Math.sin(time * 1.3 + rx) * 6; g.strokeStyle = '#4a9150'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(rx, y + 30); g.quadraticCurveTo(rx + sway * .4, y - 30 * s, rx + sway, y - 80 * s); g.stroke();
      g.fillStyle = '#7a4a2a'; g.beginPath(); g.ellipse(rx + sway, y - 98 * s, 8, 20, sway * .02, 0, TAU); g.fill();
    }
  }
  function drawFlower(f) {
    const sway = Math.sin(time * 1.4 + f.ph) * 8, hx = f.x + sway, hy = f.y - f.h;
    g.strokeStyle = '#4a9150'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.x, f.y); g.quadraticCurveTo(f.x + sway * .3, f.y - f.h * .5, hx, hy); g.stroke();
    g.fillStyle = '#5ab062'; g.beginPath(); g.ellipse(f.x + 20, f.y - f.h * .35, 26, 10, -.5, 0, TAU); g.fill();
    g.save(); g.translate(hx, hy); g.rotate(time * .1 + f.ph);
    for (let k = 0; k < 12; k++) { g.rotate(TAU / 12); g.beginPath(); g.ellipse(0, -34, 11, 22, 0, 0, TAU); g.fillStyle = k % 2 ? '#ffd23c' : '#ffc21e'; g.fill(); }
    g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fillStyle = '#7a4a24'; g.fill(); g.fillStyle = '#5a3418'; g.beginPath(); g.arc(-6, -5, 6, 0, TAU); g.arc(8, 6, 5, 0, TAU); g.fill(); g.restore();
  }
  function drawChicken(c) {
    const u = (time * .8 + c.ph) % 1, peck = u < .3 ? Math.sin(Math.PI * u / .3) : 0, dn = peck * 18;
    g.save(); g.translate(c.x, c.y); g.scale(c.d, 1); g.lineCap = 'round';
    g.strokeStyle = '#f2a516'; g.lineWidth = 4; for (const x of [-6, 8]) { g.beginPath(); g.moveTo(x, -14); g.lineTo(x, 0); g.stroke(); }
    g.beginPath(); g.ellipse(0, -30, 26, 20, 0, 0, TAU); g.fillStyle = c.col; g.fill(); outline('rgba(0,0,0,.18)', 2); g.stroke();
    g.beginPath(); g.moveTo(-20, -36); g.quadraticCurveTo(-42, -52, -34, -24); g.fillStyle = c.col; g.fill();
    g.beginPath(); g.ellipse(-2, -30, 14, 9, -.2, 0, TAU); g.fillStyle = 'rgba(0,0,0,.08)'; g.fill();
    g.translate(20, -42 + dn * .5); g.rotate(peck * .5);
    g.beginPath(); g.arc(0, -8, 11, 0, TAU); g.fillStyle = c.col; g.fill();
    g.fillStyle = '#e8453c'; g.beginPath(); g.arc(-3, -20, 5, 0, TAU); g.arc(3, -20, 5, 0, TAU); g.fill();
    g.fillStyle = '#ffa230'; g.beginPath(); g.moveTo(10, -10); g.lineTo(22, -6); g.lineTo(10, -4); g.fill();
    g.fillStyle = '#2a1d1a'; g.beginPath(); g.arc(4, -11, 2.2, 0, TAU); g.fill(); g.restore();
  }
  function drawFarmer() {
    const F = FARMER, bob = bounce > 0 ? Math.abs(Math.sin(time * 8)) : 0, lift = bob * 34 + (celeb > 0 ? 0 : 0);
    const br = Math.sin(time * 2) * .01, sq = bounce > 0 ? 1 - bob * .06 : 1 + br;
    g.fillStyle = 'rgba(40,70,30,.2)'; g.beginPath(); g.ellipse(F.x, F.y + 4, 80 * F.s * (1 - bob * .2), 14 * F.s, 0, 0, TAU); g.fill();
    g.save(); g.translate(F.x, F.y - lift); g.scale(F.s, F.s * sq); g.lineCap = g.lineJoin = 'round';
    for (const d of [-1, 1]) { g.fillStyle = '#3a6fc4'; g.beginPath(); D.roundRect(g, d * 24 - 20, -80, 40, 74, 18); g.fill(); g.beginPath(); g.ellipse(d * 26 + d * 4, -8, 32, 14, 0, 0, TAU); g.fillStyle = '#6a4222'; g.fill(); }
    const arm = (d, hx, hy) => {
      g.strokeStyle = '#d9503f'; g.lineWidth = 30; g.beginPath(); g.moveTo(d * 64, -178); g.lineTo(hx, hy); g.stroke();
      g.beginPath(); g.arc(hx, hy, 17, 0, TAU); g.fillStyle = '#ffd2b0'; g.fill();
    };
    const wave = Math.sin(time * 3) * 8 + (bounce > 0 ? Math.sin(time * 9) * 20 : 0);
    arm(-1, -104 - wave * .5, -128 + wave);
    const hl = ease(clamp(hat, 0, 1) < .5 ? hat * 2 : 2 - hat * 2); // 0 to 1 to 0 over the tip
    arm(1, lerp(104, 58, hl), lerp(-128, -286, hl));
    const bg = g.createLinearGradient(-70, 0, 70, 0); bg.addColorStop(0, '#4a7fd6'); bg.addColorStop(1, '#2f5fb0');
    g.beginPath(); g.ellipse(0, -128, 76, 86, 0, 0, TAU); g.fillStyle = bg; g.fill(); outline('#274f95', 4); g.stroke();
    g.fillStyle = '#d9503f'; g.beginPath(); g.ellipse(0, -204, 46, 16, 0, 0, TAU); g.fill();
    g.fillStyle = '#3a6fc4'; g.beginPath(); D.roundRect(g, -34, -190, 68, 64, 12); g.fill(); outline('#274f95', 3); g.stroke();
    g.fillStyle = '#ffd23c'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 26, -186, 7, 0, TAU); g.fill(); }
    g.fillStyle = '#2f5fb0'; g.beginPath(); D.roundRect(g, -20, -164, 40, 30, 8); g.fill();
    g.beginPath(); g.arc(0, -246, 54, 0, TAU); g.fillStyle = '#ffd7b8'; g.fill(); outline('#e0a47e', 4); g.stroke();
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 54, -244, 12, 18, 0, 0, TAU); g.fillStyle = '#ffd7b8'; g.fill(); g.fillStyle = '#e6e9ee'; g.beginPath(); g.ellipse(d * 48, -262, 12, 16, d * .4, 0, TAU); g.fill(); }
    blush(-30, -234, 13); blush(30, -234, 13);
    g.beginPath(); g.ellipse(0, -240, 11, 9, 0, 0, TAU); g.fillStyle = '#f4a98d'; g.fill();
    g.beginPath(); g.arc(0, -232, 24, .2, Math.PI - .2); g.lineWidth = 5; g.strokeStyle = '#a8433a'; g.stroke();
    for (const d of [-1, 1]) { g.save(); g.translate(d * 20, -262); g.scale(1, Math.max(.1, 1 - .9 * fBlink)); g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fillStyle = '#2a1d1a'; g.fill(); g.restore(); }
    g.save(); g.translate(0, -288 - hl * 30); g.rotate(-hl * .32);
    g.fillStyle = '#e8c35c'; g.beginPath(); g.ellipse(0, 0, 104, 22, 0, 0, TAU); g.fill(); outline('#b8902c', 4); g.stroke();
    g.beginPath(); g.moveTo(-54, -2); g.quadraticCurveTo(-52, -62, 0, -64); g.quadraticCurveTo(52, -62, 54, -2); g.closePath(); g.fillStyle = '#f2d276'; g.fill(); g.stroke();
    g.fillStyle = '#d9503f'; g.fillRect(-54, -16, 108, 12);
    g.strokeStyle = 'rgba(184,144,44,.6)'; g.lineWidth = 3; for (let x = -80; x <= 80; x += 20) { g.beginPath(); g.moveTo(x, -2); g.lineTo(x * 1.05, 10); g.stroke(); }
    g.restore(); g.restore();
  }

  /* ---------------- the song module ---------------- */
  SingAlong.register({
    id: 'macdonald',
    title: 'Old MacDonald Had a Farm',
    theme: { band: '#fff6dc', ink: '#3a2a1c', accent: '#d9483b' },
    bpm: 126,
    tunes: {
      farm: 'G G G D E E D:2',
      eieio: 'B B A A G:3 r',
      animal: 'D G G G D E E D:2',
      here: 'D:.5 D:.5 G G G:2',
      there: 'D:.5 D:.5 G G G:2',
      herethere: 'G:.5 G:.5 G G:.5 G:.5 G',
      everywhere: 'G:.5 G:.5 G:.5 G:.5 G G'
    },
    actionLabel: 'Animal sound',
    lines,

    init(api) {
      D = api.Draw; Sfx = api.Sfx; W = api.W; H = api.H; TAU = D.TAU;
      clamp = D.clamp; lerp = D.lerp; ease = D.easeInOut; seeded = D.seeded; rnd = api.rand;
      bgc = D.cache(W, H, paintBg);
      fx = D.makeSplashes(); confetti = D.makeConfetti(); clouds = D.makeClouds();
      an = ANIMALS.map((_, i) => mkAnimal(i));
      flowers = [[1812, 760, 250], [1858, 770, 205], [1902, 756, 270], [1770, 766, 170]].map(([x, y, h], i) => ({ x, y, h, ph: i * 1.9 }));
      chickens = [{ x: 560, y: 840, ph: 0, d: 1, col: '#fffaf0' }, { x: 618, y: 850, ph: .5, d: -1, col: '#f0b36a' }, { x: 1590, y: 846, ph: .3, d: 1, col: '#fff3e0' }];
    },

    reset() {
      an.forEach((a, i) => Object.assign(a, mkAnimal(i)));
      bubbles = []; events = []; notes = []; doorO = hat = bounce = celeb = 0; vaneSpin = 0;
      confetti.clear(); fx.clear();
    },

    onLine(i, line, dir) {
      if (dir < 0) { events = []; bubbles = []; celeb = 0; bounce = 0; hat = 0; confetti.clear(); }
      setScene(i, dir);
      if (dir < 0) return;
      if (i >= lines.length) { // the end: everyone bounces and sounds off in turn
        celeb = 7; bounce = 7; confetti.spawn(50);
        an.forEach((a, j) => speak(j, 0, .3 + j * .4));
        return;
      }
      const ai = Math.min(Math.floor(i / 10), 4);
      switch (line.cue) {
        case 'farm': hat = .001; break;
        case 'eieio': bounce = 1.3; vaneSpin = 9; spawnNotes(7); an.forEach(a => { if (a.vis === 2 && a.sq > 1) a.sq = .5; }); break;
        case 'here': speak(ai, -1); break;
        case 'there': speak(ai, 1); break;
        case 'herethere': speak(ai, -1); speak(ai, 1, .55); break;
        case 'everywhere':
          speak(ai, 0); speak(ai, -1, .14, false); speak(ai, 1, .3);
          an.forEach((a, j) => { if (j < ai && a.vis === 2) sched(.12 + j * .1, () => { a.hop = .5; }); });
          break;
      }
    },

    action() {
      let n = -1; an.forEach((a, j) => { if (a.vis >= 1) n = j; });
      if (n < 0) { hat = .001; return; }
      speak(n, (Math.random() < .5) ? -1 : 1);
    },

    update(dt, t) {
      time = t; D.updateClouds(clouds, dt);
      let opening = false;
      for (const a of an) {
        if (a.vis === 0) continue;
        a.talk = Math.max(0, a.talk - dt); a.sq += dt; a.hop = Math.max(0, a.hop - dt);
        if (a.bt < 0 && time > a.nb) { a.bt = 0; a.nb = time + rnd(2, 6); }
        if (a.bt >= 0) { a.bt += dt; a.blink = a.bt < .16 ? Math.sin(Math.PI * a.bt / .16) : 0; if (a.bt >= .16) { a.bt = -1; a.blink = 0; } }
        a.nextFlick -= dt; if (a.nextFlick < 0) { a.flick = 1; a.nextFlick = rnd(2.5, 7); }
        a.flick = Math.max(0, a.flick - dt * 2.2); a.tail = Math.sin(time * 2.4 + a.i) * .08 + Math.sin(a.flick * Math.PI * 3) * a.flick * .5;
        if (a.vis === 1) {
          a.wt += dt;
          if (a.wt < WALK * .55) opening = true;
          if (a.wt >= 0 && !a.popped) { a.popped = true; Sfx.pop(); }
          if (a.wt >= 0) {
            const u = ease(clamp(a.wt / WALK, 0, 1)), sp = a.def.spot;
            a.x = lerp(DOOR.x, sp.x, u); a.y = lerp(DOOR.y, sp.y, u); a.s = lerp(.4, 1, ease(Math.min(1, u * 1.6))) * sp.s;
            a.dir = sp.x > a.x + 4 ? 1 : sp.x < a.x - 4 ? -1 : a.dir;
            if (a.k === 'duck' && u > .9) a.inPond = true;
          }
          if (a.wt >= WALK) {
            a.vis = 2; a.dir = a.def.dir; place(a); a.sq = 0; a.hop = .5;
            if (a.k === 'duck') { fx.splash(POND.x, POND.y); }
          }
        }
      }
      doorO = clamp(doorO + (opening ? 1 : -1) * dt * 3.2, 0, 1);
      vaneSpin = Math.max(0, vaneSpin - dt * 3); vane += (.6 + vaneSpin) * dt * 3;
      if (hat > 0) { hat += dt / 1.2; if (hat >= 1) hat = 0; }
      if (bounce > 0) bounce -= dt;
      if (fbt < 0 && time > fnb) { fbt = 0; fnb = time + rnd(2, 5); }
      if (fbt >= 0) { fbt += dt; fBlink = fbt < .16 ? Math.sin(Math.PI * fbt / .16) : 0; if (fbt >= .16) { fbt = -1; fBlink = 0; } }
      for (const e of events) e.t -= dt;
      const due = events.filter(e => e.t <= 0); events = events.filter(e => e.t > 0); due.forEach(e => e.fn());
      for (const b of bubbles) b.t += dt; bubbles = bubbles.filter(b => b.t < 1.9);
      for (const n of notes) { n.life -= dt; n.x += n.vx * dt; n.y += n.vy * dt; n.vy += 160 * dt; n.r += dt * .8; }
      notes = notes.filter(n => n.life > 0);
      fx.update(dt);
      if (celeb > 0) { celeb -= dt; confetti.spawn(Math.ceil(dt * 70)); }
      confetti.update(dt, time);
    },

    draw(ctx, t) {
      g = ctx; time = t;
      g.drawImage(bgc, 0, 0);
      D.sun(g, time); D.drawClouds(g, clouds, false);
      drawPond(); fx.drawRings(g);
      flowers.forEach(drawFlower);
      drawVane(); drawDoors();
      chickens.forEach(drawChicken);
      // draw animals and the farmer back to front
      const items = an.filter(a => a.vis > 0).map(a => ({ y: a.y, f: () => drawAnimal(a) }));
      items.push({ y: FARMER.y, f: drawFarmer });
      items.sort((p, q) => p.y - q.y).forEach(o => o.f());
      fx.drawDrops(g);
      notes.forEach(drawNote);
      bubbles.forEach(drawBubble);
      confetti.draw(g);
      g.globalAlpha = 1;
    }
  });
})();
