// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: Five Little Monkeys scene and lyrics (traditional rhyme, scene drawn from scratch) as a Sing-Along Stage song module: bouncing monkeys on a springy quilt bed, slow comic tumble onto pillows, Mama and the doctor owl, tucked-in floor beds, lamp dims at the end.
(function () {
  'use strict';
  let D, Sfx, W = 1920, H = 1080, TAU = Math.PI * 2, clamp, lerp, ease, seeded, rnd, g;

  /* ---------------- lyrics ---------------- */
  const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
  function verse(n) {
    const one = n === 1;
    return [
      { text: one ? '*One* little monkey jumping on the bed' : `*${NUM[n]}* little monkeys jumping on the bed`, cue: 'jump' },
      { text: one ? 'He fell off and bumped his head' : '*One* fell off and bumped his head', cue: 'fall' },
      { text: 'Mama called the doctor and the doctor said', cue: 'call' },
      { text: '*No more* monkeys jumping on the bed!', cue: 'nomore' }
    ];
  }
  const lines = [5, 4, 3, 2, 1].flatMap(verse).concat([
    { text: '*No* little monkeys jumping on the bed', cue: 'empty' },
    { text: 'They are all fast asleep instead', cue: 'asleep' }
  ]); // 22 lines; the engine adds the end card

  /* ---------------- scene data ---------------- */
  const BED = { L: 800, R: 1420, top: 600, bot: 692 };
  const SLOT_X = [1335, 1240, 1145, 1050, 955];   // monkey 0 sits nearest the pillows, so he falls first
  const BED_S = .8;
  const PILE = { x: 1485, y: 752 };
  const FLOOR_Y = 815, FLOOR_X = [640, 510, 380, 250, 120];
  const MAMA = { x: 1815, y: 800, s: 1.2 };
  const TABLE = { x: 1580, y: 650, w: 125 };
  const FALL_T = 1.9, WALK_T = 2.8;
  const RATE = [3.9, 4.6, 3.4, 5.0, 4.2], AMP = [130, 165, 105, 180, 145];
  const SK = { light: '#cf965d', mid: '#a8683a', line: '#5a3419', face: '#f1d3ab', hand: '#b97a45' };
  const SKM = { light: '#d9a870', mid: '#b87a46', line: '#5a3419', face: '#f6dcb8', hand: '#c68850' };
  const PJ = [
    { c: '#ee6a63', d: '#b84640', pat: 'stripe' }, { c: '#5aa6e8', d: '#3a78b8', pat: 'star' },
    { c: '#62c785', d: '#3f9460', pat: 'dot' }, { c: '#ffd04d', d: '#d19f1f', pat: 'moon' },
    { c: '#b58cea', d: '#8560bd', pat: 'check' }
  ];
  const DRESS = { c: '#6cc3a8', d: '#3f9a82', pat: 'none' };
  const PATCH = ['#f7c5cd', '#bfe2f6', '#ffe49c', '#cdeac4', '#e6cdf4', '#ffd6ae'];
  const FONT = '"Trebuchet MS", "Arial Rounded MT Bold", Arial, sans-serif';

  let monkeys = [], mama, owlS, bgc, fx = [], clouds;
  let time = 0, started = false, sleeping = false, endOn = false, endGlow = 0;
  let mamaP = 0, mamaT = 0, mamaPose = 'phone', bubP = 0, bubT = 0, bubKind = 'owl';
  let dim = 0, dimT = 0, dimWait = 0, bedWave = 0, lastBoing = -9, sparkWait = 0, wcloud = 0;

  function makeMonkey(k) {
    const m = { k, ph: k * 1.7, x: SLOT_X[k], rate: RATE[k], amp: AMP[k] };
    resetMonkey(m); return m;
  }
  function resetMonkey(m) {
    Object.assign(m, { mode: 'bed', t: 0, hurt: false, boost: 0, tuck: 0, phase: m.k * 1.3, dip: 0, lit: 1, pulse: 0,
      blink: 0, bt: -1, nb: rnd(1, 4), yawnAt: -1, yawnT: -1, sleepy: 0, zWait: rnd(.2, 1.2), landed: false });
  }
  function surf(x) { // mattress surface height: dips under every monkey that is landing
    let y = BED.top;
    for (const m of monkeys) y += m.dip * Math.exp(-Math.pow((x - m.x) / 105, 2));
    return y + bedWave * Math.sin(x * .02 - time * 8) * 5;
  }
  function stepBlink(o, dt) {
    if (o.bt < 0 && time > o.nb) { o.bt = 0; o.nb = time + rnd(2, 6); }
    if (o.bt >= 0) { o.bt += dt; o.blink = o.bt < .16 ? Math.sin(Math.PI * o.bt / .16) : 0; if (o.bt >= .16) { o.bt = -1; o.blink = 0; } }
  }

  /* ---------------- static room (painted once) ---------------- */
  function paintBg(c) {
    const keep = g; g = c;
    const wl = g.createLinearGradient(0, 0, 0, 720); wl.addColorStop(0, '#8ba2dc'); wl.addColorStop(1, '#b3c4ee');
    g.fillStyle = wl; g.fillRect(0, 0, W, 720);
    g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < W; x += 80) g.fillRect(x, 0, 38, 700);
    const r = seeded(9); g.fillStyle = 'rgba(255,255,255,.4)';
    for (let i = 0; i < 26; i++) D.star(g, 40 + r() * 1840, 40 + r() * 600, 6 + r() * 7, r() * 3, 5, .5);
    // floor, skirting, rug
    const fl = g.createLinearGradient(0, 715, 0, H); fl.addColorStop(0, '#c98f59'); fl.addColorStop(1, '#a56a3c');
    g.fillStyle = fl; g.fillRect(0, 715, W, H - 715);
    g.strokeStyle = 'rgba(90,50,20,.22)'; g.lineWidth = 3;
    for (const y of [758, 806, 862, 930, 1010]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = '#f4ead6'; g.fillRect(0, 696, W, 24); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, 716, W, 6);
    for (const [k, col] of [[1, '#f6e3c4'], [.92, '#e8777f'], [.84, '#fbeed6'], [.74, '#7cc3c8'], [.66, '#fbeed6']]) {
      g.beginPath(); g.ellipse(960, 822, 905 * k, 84 * k, 0, 0, TAU); g.fillStyle = col; g.fill();
    }
    // banana picture, shelf, toy box
    g.beginPath(); D.roundRect(g, 975, 205, 170, 200, 16); g.fillStyle = '#fff8e6'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#a56a3c'; g.stroke();
    g.beginPath(); g.moveTo(1012, 262); g.bezierCurveTo(1030, 380, 1110, 380, 1112, 280);
    g.lineWidth = 34; g.lineCap = 'round'; g.strokeStyle = '#e8b923'; g.stroke(); g.lineWidth = 22; g.strokeStyle = '#ffe066'; g.stroke();
    g.fillStyle = '#6b4a22'; g.beginPath(); g.arc(1013, 258, 8, 0, TAU); g.fill();
    g.beginPath(); D.roundRect(g, 560, 340, 215, 16, 6); g.fillStyle = '#a56a3c'; g.fill();
    [['#e86f5a', 60, 78], ['#4f9ee0', 38, 64], ['#f5c542', 46, 86], ['#6cc08a', 34, 58]].reduce((x, [col, w, h]) => {
      g.beginPath(); D.roundRect(g, x, 340 - h, w, h, 5); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.2)'; g.stroke(); return x + w + 4;
    }, 578);
    g.beginPath(); g.ellipse(742, 318, 14, 22, 0, 0, TAU); g.fillStyle = '#ff9db5'; g.fill();
    g.beginPath(); g.moveTo(52, 646); g.lineTo(240, 646); g.lineTo(224, 612); g.lineTo(70, 612); g.closePath(); g.fillStyle = '#c94d3d'; g.fill();
    g.beginPath(); g.arc(104, 626, 26, 0, TAU); g.fillStyle = '#ffd23f'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#c99a12'; g.stroke();
    g.save(); g.translate(176, 630); g.rotate(.3); g.fillStyle = '#58a9ee'; g.fillRect(-20, -20, 40, 40); g.strokeStyle = '#2e78bd'; g.strokeRect(-20, -20, 40, 40); g.restore();
    g.shadowColor = 'transparent';
    g.beginPath(); D.roundRect(g, 44, 646, 204, 146, 14); const tb = g.createLinearGradient(0, 646, 0, 792); tb.addColorStop(0, '#f0806a'); tb.addColorStop(1, '#d4553f');
    g.fillStyle = tb; g.fill(); g.lineWidth = 5; g.strokeStyle = '#9c3a2a'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(52, 690, 188, 14); g.fillRect(52, 738, 188, 14);
    // hallway door
    g.beginPath(); D.roundRect(g, 1712, 246, 196, 552, 10); const hl = g.createLinearGradient(0, 250, 0, 800); hl.addColorStop(0, '#ffe9ae'); hl.addColorStop(1, '#ffce75');
    g.fillStyle = hl; g.fill(); g.lineWidth = 16; g.strokeStyle = '#8a5a34'; g.stroke();
    g.beginPath(); g.moveTo(1860, 252); g.lineTo(1900, 270); g.lineTo(1900, 790); g.lineTo(1860, 796); g.closePath(); g.fillStyle = '#c58a52'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#8a5a34'; g.stroke();
    g.beginPath(); g.arc(1872, 540, 9, 0, TAU); g.fillStyle = '#ffd86a'; g.fill();
    // bed: shadow, frame, legs, headboard, pillows
    g.fillStyle = 'rgba(60,30,10,.25)'; g.beginPath(); g.ellipse(1110, 806, 390, 24, 0, 0, TAU); g.fill();
    g.fillStyle = '#8f5a2e'; g.fillRect(830, 700, 36, 102); g.fillRect(1354, 700, 36, 102);
    g.beginPath(); D.roundRect(g, 790, 668, 640, 82, 18); g.fillStyle = '#b87a44'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#7a4a24'; g.stroke();
    g.beginPath(); D.roundRect(g, 776, 430, 62, 360, 26); g.fillStyle = '#b87a44'; g.fill(); g.stroke();
    g.beginPath(); g.arc(807, 428, 20, 0, TAU); g.fillStyle = '#d99a58'; g.fill(); g.stroke();
    g.beginPath(); D.roundRect(g, 836, 556, 112, 56, 26); g.fillStyle = '#dbe9fb'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#9db4d8'; g.stroke();
    g.beginPath(); D.roundRect(g, 828, 566, 116, 52, 26); g.fillStyle = '#fffdf6'; g.fill(); g.strokeStyle = '#d3d9e8'; g.stroke();
    g.fillStyle = 'rgba(40,30,60,.28)'; g.beginPath(); g.ellipse(1485, 806, 150, 16, 0, 0, TAU); g.fill();
    g = keep;
  }

  /* ---------------- drawing helpers ---------------- */
  function limb(x0, y0, cx, cy, x1, y1, w, col, dark) {
    g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1);
    g.lineWidth = w + 7; g.strokeStyle = dark; g.stroke(); g.lineWidth = w; g.strokeStyle = col; g.stroke();
  }
  function pattern(p) {
    if (p.pat === 'stripe') { g.fillStyle = 'rgba(255,255,255,.55)'; for (let y = -160; y < -40; y += 20) g.fillRect(-60, y, 120, 9); }
    else if (p.pat === 'star') { g.fillStyle = '#fff2a8'; [[-26, -132], [20, -118], [-8, -92], [30, -76], [-30, -62], [4, -150]].forEach(([x, y], i) => D.star(g, x, y, 9, i, 5, .5)); }
    else if (p.pat === 'dot') { g.fillStyle = 'rgba(255,255,255,.7)'; [[-28, -136], [10, -142], [30, -112], [-10, -112], [-34, -88], [22, -84], [0, -62], [-22, -60]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6.5, 0, TAU); g.fill(); }); }
    else if (p.pat === 'moon') { [[-26, -130], [22, -112], [-8, -80], [26, -62]].forEach(([x, y]) => { g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.fillStyle = p.c; g.beginPath(); g.arc(x + 4, y - 2, 8, 0, TAU); g.fill(); }); }
    else if (p.pat === 'check') { g.fillStyle = 'rgba(255,255,255,.4)'; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) if ((a + b) % 2) g.fillRect(-60 + a * 24, -164 + b * 24, 24, 24); }
  }
  // body, local coordinates: feet on y=0, about 245 tall at scale 1
  function body(m, o) {
    const mm = o.mama, p = mm ? DRESS : PJ[m.k], sk = mm ? SKM : SK;
    g.lineJoin = g.lineCap = 'round';
    const sw = Math.sin(time * 2.4 + m.ph) * 14;
    g.beginPath(); g.moveTo(-34, -62); g.bezierCurveTo(-96, -50, -112, -118 + sw, -82, -146 + sw * .6); g.bezierCurveTo(-66, -160 + sw * .4, -52, -140, -68, -130);
    g.lineWidth = 20; g.strokeStyle = sk.line; g.stroke(); g.lineWidth = 12; g.strokeStyle = sk.mid; g.stroke();
    const fl = o.fl || [-28, 0], fr = o.fr || [28, 0];
    if (!mm) {
      for (const [f, d] of [[fl, -1], [fr, 1]]) {
        limb(d * 22, -56, (d * 22 + f[0]) / 2 + d * 6, (-56 + f[1]) / 2, f[0], f[1] - 4, 26, p.c, p.d);
        g.beginPath(); g.ellipse(f[0] + d * 5, f[1] - 4, 22, 11, d * .12, 0, TAU); g.fillStyle = sk.mid; g.fill(); g.lineWidth = 4; g.strokeStyle = sk.line; g.stroke();
      }
    } else {
      for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 30, -6, 20, 10, 0, 0, TAU); g.fillStyle = '#c4574a'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#8c3329'; g.stroke(); }
      g.beginPath(); g.moveTo(-44, -70); g.quadraticCurveTo(-76, -34, -74, -12); g.quadraticCurveTo(0, 2, 74, -12); g.quadraticCurveTo(76, -34, 44, -70); g.closePath();
      g.fillStyle = p.c; g.fill(); g.lineWidth = 4; g.strokeStyle = p.d; g.stroke();
    }
    const bg = g.createRadialGradient(-16, -130, 6, 0, -100, 66); bg.addColorStop(0, '#ffffff55'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    g.beginPath(); g.ellipse(0, -100, mm ? 54 : 49, mm ? 60 : 56, 0, 0, TAU); g.fillStyle = p.c; g.fill();
    g.save(); g.clip(); pattern(p); g.fillStyle = bg; g.fillRect(-70, -170, 140, 140); g.restore();
    g.lineWidth = 4; g.strokeStyle = p.d; g.stroke();
    if (!mm) {
      g.beginPath(); g.moveTo(-16, -152); g.lineTo(0, -128); g.lineTo(16, -152); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
      g.fillStyle = '#fff6dc'; for (const y of [-112, -90]) { g.beginPath(); g.arc(0, y, 4.5, 0, TAU); g.fill(); }
    } else {
      g.beginPath(); g.moveTo(-26, -146); g.lineTo(26, -146); g.lineTo(48, -26); g.quadraticCurveTo(0, -12, -48, -26); g.closePath();
      g.fillStyle = '#fff3d6'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#d9b98a'; g.stroke();
      g.beginPath(); D.roundRect(g, -19, -76, 38, 28, 9); g.fillStyle = '#ffe3ea'; g.fill(); g.strokeStyle = '#e8a9ba'; g.stroke();
      g.fillStyle = '#ff7aa0'; g.beginPath(); g.arc(0, -62, 6, 0, TAU); g.fill();
    }
    for (const d of [-1, 1]) {
      const h = (d < 0 ? o.armL : o.armR) || [d * 58, -76], sx = d * 40, sy = -130;
      limb(sx, sy, (sx + h[0]) / 2 + d * 14, (sy + h[1]) / 2 + 18, h[0], h[1], 22, p.c, p.d);
      if (o.thumb && d > 0) { g.beginPath(); g.ellipse(h[0], h[1] - 17, 7, 12, 0, 0, TAU); g.fillStyle = sk.hand; g.fill(); g.lineWidth = 3.5; g.strokeStyle = sk.line; g.stroke(); }
      g.beginPath(); g.arc(h[0], h[1], 13, 0, TAU); g.fillStyle = sk.hand; g.fill(); g.lineWidth = 3.5; g.strokeStyle = sk.line; g.stroke();
    }
  }
  // head, origin at the centre of the face (radius about 50)
  function head(m, o) {
    const mm = o.mama, sk = mm ? SKM : SK;
    g.lineJoin = g.lineCap = 'round';
    for (const d of [-1, 1]) {
      g.beginPath(); g.arc(d * 52, 4, 19, 0, TAU); g.fillStyle = sk.mid; g.fill(); g.lineWidth = 4; g.strokeStyle = sk.line; g.stroke();
      g.beginPath(); g.arc(d * 52, 4, 10, 0, TAU); g.fillStyle = sk.face; g.fill();
    }
    const gr = g.createRadialGradient(-14, -18, 6, 0, 0, 58); gr.addColorStop(0, sk.light); gr.addColorStop(1, sk.mid);
    g.beginPath(); g.arc(0, 0, 50, 0, TAU); g.fillStyle = gr; g.fill(); g.lineWidth = 4; g.strokeStyle = sk.line; g.stroke();
    g.fillStyle = sk.face; g.beginPath(); g.moveTo(-8, 6); g.arc(-18, 6, 26, 0, TAU); g.moveTo(44, 6); g.arc(18, 6, 26, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(0, 16, 34, 26, 0, 0, TAU); g.fill();
    g.fillStyle = mm ? 'rgba(255,110,140,.5)' : 'rgba(255,130,140,.38)';
    for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 33, 14, 9, 0, TAU); g.fill(); }
    const lk = o.look || [0, 0], brow = o.mouth === 'oh' || o.mouth === 'yawn' ? -5 : 0;
    g.strokeStyle = sk.line; g.lineWidth = 3.5;
    for (const d of [-1, 1]) {
      const ex = d * 18 + lk[0] * 2.5, ey = -2 + lk[1] * 2.5;
      if (o.sleep > .5) { g.beginPath(); g.arc(d * 18, -4, 8, .15 * Math.PI, .85 * Math.PI); g.lineWidth = 4; g.strokeStyle = '#2a1a10'; g.stroke(); }
      else { g.save(); g.translate(ex, ey); g.scale(1, Math.max(.1, 1 - .9 * (o.blink || 0)));
        g.beginPath(); g.arc(0, 0, 8.5, 0, TAU); g.fillStyle = '#2a1a10'; g.fill();
        g.beginPath(); g.arc(-2.6, -3, 3, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore(); }
      g.beginPath(); g.arc(d * 18, -16 + brow, 9, 1.15 * Math.PI, 1.85 * Math.PI); g.lineWidth = 3; g.strokeStyle = sk.line; g.stroke();
      if (mm) { g.beginPath(); g.moveTo(d * 25, -6); g.lineTo(d * 33, -11); g.lineWidth = 3; g.strokeStyle = '#2a1a10'; g.stroke(); }
    }
    g.fillStyle = '#5a3419'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 4, 10, 2.3, 0, TAU); g.fill(); }
    const mo = o.mouth || 'smile'; g.strokeStyle = '#5a2a1a'; g.lineWidth = 3.5;
    if (mo === 'smile') { g.beginPath(); g.arc(0, 14, 12, .15 * Math.PI, .85 * Math.PI); g.stroke(); }
    else if (mo === 'sleep') { g.beginPath(); g.arc(0, 18, 8, .15 * Math.PI, .85 * Math.PI); g.stroke(); }
    else if (mo === 'grin') { g.beginPath(); g.moveTo(-15, 19); g.quadraticCurveTo(0, 42, 15, 19); g.closePath(); g.fillStyle = '#7a2a2a'; g.fill(); g.stroke(); g.fillStyle = '#ff8fa3'; g.beginPath(); g.ellipse(0, 30, 6, 4, 0, 0, TAU); g.fill(); }
    else if (mo === 'oh') { g.beginPath(); g.ellipse(0, 27, 8, 10, 0, 0, TAU); g.fillStyle = '#7a2a2a'; g.fill(); g.stroke(); }
    else if (mo === 'yawn') { g.beginPath(); g.ellipse(0, 29, 13, 17, 0, 0, TAU); g.fillStyle = '#7a2a2a'; g.fill(); g.stroke(); g.fillStyle = '#ff8fa3'; g.beginPath(); g.ellipse(0, 37, 8, 5, 0, 0, TAU); g.fill(); }
    if (o.hurt) { // small plaster on the forehead
      g.save(); g.translate(16, -37); g.rotate(.45); g.beginPath(); D.roundRect(g, -17, -7, 34, 14, 4); g.fillStyle = '#f5d9aa'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = '#b88a55'; g.stroke(); g.fillStyle = '#e6b97e'; g.fillRect(-6, -7, 12, 14);
      g.fillStyle = 'rgba(160,100,50,.5)'; for (const x of [-12, 12]) { g.beginPath(); g.arc(x, 0, 1.6, 0, TAU); g.fill(); } g.restore();
    }
    if (mm) { // bow
      g.save(); g.translate(-24, -48); g.rotate(-.35); g.fillStyle = '#e65a7a';
      for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 14, 0, 14, 9, d * .3, 0, TAU); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#a93454'; g.stroke(); }
      g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fillStyle = '#ff8aa5'; g.fill(); g.restore();
    }
  }
  function monkey(m, o) {
    g.save(); g.translate(o.x, o.y);
    if (o.rot) { g.translate(0, -110 * o.s); g.rotate(o.rot); g.translate(0, 110 * o.s); }
    g.scale(o.s * (o.sx || 1), o.s * (o.sy || 1));
    body(m, o); g.save(); g.translate(0, -184); head(m, o); g.restore(); g.restore();
  }

  /* ---------------- poses ---------------- */
  function bedPose(m) {
    const s = Math.sin(m.phase), a = Math.abs(s), v = Math.cos(m.phase) * (s >= 0 ? 1 : -1);
    const contact = clamp(1 - a / .24, 0, 1), raise = clamp(.5 + .6 * v, 0, 1);
    const amp = m.amp * (1 + .5 * clamp(m.boost, 0, 1));
    const sy = 1 - .17 * contact + .07 * Math.abs(v) * (1 - contact);
    const sp = 26 + (1 - contact) * 3;
    return { x: m.x, y: surf(m.x) + 6 - a * amp, s: BED_S, sy, sx: 1 + (1 - sy) * .8, rot: Math.sin(m.phase * .5 + m.k) * .05,
      fl: [-sp, -a * 16], fr: [sp, -a * 16], armL: [-lerp(66, 74, raise), lerp(-92, -222, raise)], armR: [lerp(66, 74, raise), lerp(-92, -222, raise)],
      mouth: a > .2 ? 'grin' : 'smile', blink: m.blink };
  }
  function fallPose(m) {
    const u = clamp(m.t / FALL_T, 0, 1), p1 = clamp(u / .25, 0, 1), p2 = clamp((u - .25) / .75, 0, 1);
    const y0 = surf(1390) + 6, yp = PILE.y + 4, fl = Math.sin(time * 13) * 55;
    const x = p2 > 0 ? lerp(1390, PILE.x, ease(p2)) : lerp(m.x, 1390, ease(p1));
    const y = p2 > 0 ? lerp(y0, yp, D.easeIn(p2)) - Math.sin(Math.PI * p2) * 120 : y0;
    const rot = p2 > 0 ? .3 + ease(p2) * (TAU - .3) : Math.sin(p1 * Math.PI * 3) * .3 * p1;
    return { x, y, s: BED_S, rot, fl: [-30, -14], fr: [30, -14], armL: [-74, -150 + fl], armR: [74, -150 - fl], mouth: 'oh', look: [0, -.6], blink: 0 };
  }
  function sitPose(m) {
    const t = m.t, sq = Math.exp(-t * 5) * Math.cos(t * 16), th = ease(clamp((t - 1.4) / .5, 0, 1));
    return { x: PILE.x, y: PILE.y + 4, s: BED_S, sx: 1 + .22 * sq, sy: 1 - .26 * sq, fl: [-62, -4], fr: [62, -4], armL: [-54, -72],
      armR: [lerp(40, 76, th), lerp(-212, -150, th)], thumb: th > .5, mouth: th > .5 ? 'grin' : (t < .9 ? 'oh' : 'smile'),
      hurt: m.hurt && t > .4, blink: m.blink, look: [0, .3] };
  }
  function walkPose(m) {
    const u = clamp(m.t / WALK_T, 0, 1), wu = clamp(u / .8, 0, 1), e = ease(wu), w = Math.sin(m.t * 8);
    const bx = FLOOR_X[m.k];
    return { x: lerp(PILE.x, bx + 36, e), y: lerp(PILE.y + 4, FLOOR_Y + 30, e) - Math.abs(w) * 9, s: lerp(BED_S, .62, e), rot: w * .06,
      fl: [-26, -Math.max(0, w) * 14], fr: [26, -Math.max(0, -w) * 14], armL: [-56 + w * 8, -84], armR: [56 - w * 8, -84],
      mouth: 'smile', hurt: true, blink: m.blink, look: [-1, 0], alpha: 1 - clamp((u - .8) / .2, 0, 1) };
  }

  /* ---------------- scene pieces ---------------- */
  function drawWindow() {
    const x = 150, y = 140, w = 320, h = 290, sw = Math.sin(time * .9) * 5;
    g.save(); g.beginPath(); D.roundRect(g, x, y, w, h, 26); g.clip();
    D.sky(g, true);
    g.fillStyle = '#fffbe0'; [[200, 190, 0], [270, 170, 1], [420, 210, 2], [390, 340, 3], [230, 330, 4], [300, 395, 5]].forEach(([sx, sy, ph]) => D.twinkle(g, sx, sy, 7, time, ph * 1.9));
    D.moon(g, time, 345, 255, 50);
    if (endGlow > 0) { const gl = g.createRadialGradient(345, 255, 40, 345, 255, 230); gl.addColorStop(0, 'rgba(255,250,215,' + (.55 * endGlow) + ')'); gl.addColorStop(1, 'rgba(255,250,215,0)'); g.fillStyle = gl; g.fillRect(x, y, w, h); }
    D.cloud(g, { x: x - 100 + wcloud, y: 360, s: .32 }, true);
    g.fillStyle = '#1d2c63'; g.beginPath(); g.ellipse(310, 450, 260, 70, 0, 0, TAU); g.fill();
    g.fillStyle = '#26377a'; g.beginPath(); g.ellipse(190, 436, 150, 46, 0, 0, TAU); g.fill();
    g.restore();
    g.beginPath(); D.roundRect(g, x, y, w, h, 26); g.lineWidth = 14; g.strokeStyle = '#f8efdc'; g.stroke();
    g.lineWidth = 9; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    g.beginPath(); D.roundRect(g, x - 24, y + h - 4, w + 48, 22, 9); g.fillStyle = '#f8efdc'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#cdbf9f'; g.stroke();
    g.strokeStyle = '#8a5a34'; g.lineWidth = 8; g.beginPath(); g.moveTo(100, 118); g.lineTo(520, 118); g.stroke();
    g.fillStyle = '#d99a58'; for (const cx of [96, 524]) { g.beginPath(); g.arc(cx, 118, 11, 0, TAU); g.fill(); }
    for (const d of [-1, 1]) {
      const bx = d < 0 ? 150 : 470;
      g.beginPath(); g.moveTo(bx - d * 34, 122); g.lineTo(bx + d * 62, 122); g.bezierCurveTo(bx + d * 70 + sw, 250, bx + d * 44 - sw, 360, bx + d * 58 + sw, 452); g.lineTo(bx - d * 34, 452); g.closePath();
      g.fillStyle = '#f4a85e'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(160,80,30,.3)';
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(bx + d * (i * 24 - 10), 124); g.bezierCurveTo(bx + d * (i * 24 - 4) + sw, 250, bx + d * (i * 24 - 12) - sw, 360, bx + d * (i * 24 - 8) + sw, 450); g.stroke(); }
    }
  }
  function drawLamp() {
    const tx = TABLE.x, ty = TABLE.y, w = TABLE.w, glow = 1 - dim * .9;
    g.fillStyle = 'rgba(60,30,10,.22)'; g.beginPath(); g.ellipse(tx + w / 2, 796, 76, 12, 0, 0, TAU); g.fill();
    g.fillStyle = '#8f5a2e'; g.fillRect(tx + 8, ty + 14, 14, 134); g.fillRect(tx + w - 22, ty + 14, 14, 134);
    g.beginPath(); D.roundRect(g, tx, ty, w, 18, 7); g.fillStyle = '#b87a44'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#7a4a24'; g.stroke();
    g.beginPath(); D.roundRect(g, tx + 14, ty + 24, w - 28, 54, 8); g.fillStyle = '#a56a3c'; g.fill(); g.stroke();
    g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(tx + w / 2, ty + 51, 6, 0, TAU); g.fill();
    const lx = tx + 38;
    if (glow > .02) { const gl = g.createRadialGradient(lx, ty - 100, 10, lx, ty - 100, 300); gl.addColorStop(0, 'rgba(255,224,140,' + (.55 * glow) + ')'); gl.addColorStop(1, 'rgba(255,224,140,0)'); g.fillStyle = gl; g.fillRect(lx - 300, ty - 400, 600, 600); }
    g.beginPath(); g.ellipse(lx, ty, 22, 8, 0, 0, TAU); g.fillStyle = '#7ca6d8'; g.fill();
    g.fillStyle = '#7ca6d8'; g.fillRect(lx - 5, ty - 86, 10, 84);
    g.beginPath(); g.moveTo(lx - 24, ty - 74); g.lineTo(lx + 24, ty - 74); g.lineTo(lx + 38, ty - 132); g.lineTo(lx - 38, ty - 132); g.closePath();
    g.fillStyle = glow > .3 ? '#ffe9a8' : '#c9b98a'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#d4b45e'; g.stroke();
    g.strokeStyle = '#8a6a2a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(lx + 22, ty - 74); g.lineTo(lx + 26, ty - 40); g.stroke();
    g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(lx + 26, ty - 38, 4.5, 0, TAU); g.fill();
    const px = tx + w - 52; // toy telephone
    g.beginPath(); D.roundRect(g, px, ty - 26, 46, 26, 9); g.fillStyle = '#e65a5a'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#a63a3a'; g.stroke();
    g.fillStyle = '#fff5dc'; g.beginPath(); g.arc(px + 23, ty - 14, 7, 0, TAU); g.fill();
    if (!(mamaP > .5 && mamaPose === 'phone')) { g.beginPath(); D.roundRect(g, px - 2, ty - 40, 50, 13, 6); g.fillStyle = '#d94b4b'; g.fill(); g.stroke(); }
  }
  function drawMattress() {
    const L = BED.L, R = BED.R, B = BED.bot;
    const path = () => {
      g.beginPath(); g.moveTo(L, B - 14); g.quadraticCurveTo(L, B, L + 14, B); g.lineTo(R - 14, B); g.quadraticCurveTo(R, B, R, B - 14);
      g.lineTo(R, surf(R) + 18); g.quadraticCurveTo(R, surf(R), R - 18, surf(R));
      for (let x = R - 18; x >= L + 18; x -= 20) g.lineTo(x, surf(x));
      g.lineTo(L + 18, surf(L + 18)); g.quadraticCurveTo(L, surf(L), L, surf(L) + 18); g.closePath();
    };
    path(); g.fillStyle = '#fffaf0'; g.fill();
    g.save(); g.clip();
    for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) { g.fillStyle = PATCH[(r * 7 + c * 3 + ((c * r) % 2)) % PATCH.length]; g.fillRect(L + c * 63, 556 + r * 63, 64, 64); }
    g.strokeStyle = 'rgba(120,70,60,.28)'; g.lineWidth = 2.5; g.setLineDash([7, 6]);
    for (let c = 0; c <= 10; c++) { g.beginPath(); g.moveTo(L + c * 63, 556); g.lineTo(L + c * 63, B); g.stroke(); }
    for (let r = 0; r <= 4; r++) { g.beginPath(); g.moveTo(L, 556 + r * 63); g.lineTo(R, 556 + r * 63); g.stroke(); }
    g.setLineDash([]);
    g.fillStyle = '#fff3d8'; g.fillRect(L, B - 24, R - L, 24); g.fillStyle = '#ffe0b0';
    for (let x = L + 18; x < R; x += 36) { g.beginPath(); g.arc(x, B - 24, 9, 0, Math.PI); g.fill(); }
    g.beginPath(); g.moveTo(L, surf(L));
    for (let x = L; x <= R; x += 20) g.lineTo(x, surf(x));
    for (let x = R; x >= L; x -= 20) g.lineTo(x, surf(x) + 16);
    g.closePath(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill();
    g.restore();
    path(); g.lineWidth = 5; g.strokeStyle = '#a77a6a'; g.stroke();
  }
  function drawPile(front) {
    const pl = (x, y, w, h, rot, col, dark) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); D.roundRect(g, -w / 2, -h / 2, w, h, h * .42);
      g.fillStyle = col; g.fill(); g.lineWidth = 4; g.strokeStyle = dark; g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-w * .3, 0); g.quadraticCurveTo(0, h * .18, w * .3, 0); g.stroke();
      g.fillStyle = dark; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * (w / 2 - 6), 0, 5, 0, TAU); g.fill(); } g.restore();
    };
    if (!front) { pl(PILE.x - 4, PILE.y + 24, 190, 56, -.04, '#ffd1dc', '#d98aa3'); pl(PILE.x + 6, PILE.y + 2, 150, 48, .08, '#cfe8fb', '#7fa8d4'); }
    else pl(PILE.x + 14, PILE.y + 46, 200, 56, .03, '#fff0b8', '#d4b04a');
  }
  function drawFloorBed(m) {
    const bx = FLOOR_X[m.k], by = FLOOR_Y, lying = m.mode === 'tucked' || (m.mode === 'walk' && m.t / WALK_T > .8);
    const va = m.mode === 'tucked' ? 1 : clamp((m.t / WALK_T - .8) / .2, 0, 1);
    g.beginPath(); D.roundRect(g, bx - 62, by - 6, 124, 26, 10); g.fillStyle = '#b87a44'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#7a4a24'; g.stroke();
    g.beginPath(); D.roundRect(g, bx - 58, by - 26, 116, 26, 12); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#d9c7a0'; g.stroke();
    g.beginPath(); D.roundRect(g, bx - 58, by - 42, 48, 24, 12); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#d3d9e8'; g.stroke();
    if (lying) {
      g.save(); g.globalAlpha = va; g.translate(bx - 34, by - 48); g.rotate(-.1); g.scale(.55, .55);
      head(m, { mouth: m.sleepy > .5 ? 'sleep' : (m.yawnT >= 0 ? 'yawn' : 'smile'), sleep: m.sleepy, blink: m.blink, hurt: true, look: [0, .4] });
      g.restore();
    }
    const cover = lying ? ease(clamp(m.tuck, 0, 1)) * va : 0, edge = lerp(bx + 22, bx - 12, cover), br = m.sleepy > .5 ? Math.sin(time * 1.8 + m.k) * 2 : 0;
    const p = PJ[m.k];
    g.beginPath(); D.roundRect(g, edge, by - 38 + br, bx + 58 - edge, 40 - br, 14); g.fillStyle = p.c; g.fill(); g.lineWidth = 4; g.strokeStyle = p.d; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(edge + 22, by - 36 + br, 9, 34 - br); g.fillRect(edge + 46, by - 36 + br, 9, 34 - br);
    g.beginPath(); D.roundRect(g, edge, by - 38 + br, 14, 40 - br, 7); g.fillStyle = '#fff3d8'; g.fill(); g.lineWidth = 3; g.strokeStyle = p.d; g.stroke();
    if (cover > .3) { g.globalAlpha = va; g.fillStyle = SK.hand; for (const d of [0, 1]) { g.beginPath(); g.arc(edge + 8 + d * 11, by - 34 + br, 7, 0, TAU); g.fill(); g.lineWidth = 2.5; g.strokeStyle = SK.line; g.stroke(); } g.globalAlpha = 1; }
  }
  function owl(wag, nod) {
    g.save(); g.rotate(nod); g.lineJoin = g.lineCap = 'round';
    const bg = g.createLinearGradient(-70, -60, 70, 100); bg.addColorStop(0, '#c99a68'); bg.addColorStop(1, '#8e6338');
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 30, -88); g.lineTo(d * 62, -112); g.lineTo(d * 66, -66); g.closePath(); g.fillStyle = '#8e6338'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#5f3f20'; g.stroke(); }
    g.beginPath(); g.ellipse(0, 6, 78, 96, 0, 0, TAU); g.fillStyle = bg; g.fill(); g.lineWidth = 5; g.strokeStyle = '#5f3f20'; g.stroke();
    g.beginPath(); g.ellipse(0, 34, 48, 62, 0, 0, TAU); g.fillStyle = '#f6e2ba'; g.fill();
    g.strokeStyle = 'rgba(150,100,50,.4)'; g.lineWidth = 3; for (let r = 0; r < 3; r++) for (let c = -1; c <= 1; c++) { g.beginPath(); g.arc(c * 22, 26 + r * 22, 10, .1 * Math.PI, .9 * Math.PI); g.stroke(); }
    g.beginPath(); g.ellipse(-74, 22, 17, 46, .25, 0, TAU); g.fillStyle = '#9d6f43'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#5f3f20'; g.stroke();
    for (const d of [-1, 1]) {
      g.beginPath(); g.arc(d * 27, -48, 29, 0, TAU); g.fillStyle = '#fff8e8'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#5f3f20'; g.stroke();
      g.save(); g.translate(d * 27, -46); g.scale(1, Math.max(.1, 1 - .9 * owlS.blink)); g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.fillStyle = '#2a1a10'; g.fill();
      g.beginPath(); g.arc(-4, -4, 4.5, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore();
    }
    g.beginPath(); g.moveTo(-11, -34); g.lineTo(11, -34); g.lineTo(0, -12); g.closePath(); g.fillStyle = '#ffa730'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#c47410'; g.stroke();
    g.beginPath(); g.arc(0, -98, 13, 0, TAU); g.fillStyle = '#e6edf7'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#7d8aa3'; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-4, -102, 4, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-40, -6); g.quadraticCurveTo(-34, 82, 0, 82); g.quadraticCurveTo(34, 82, 40, -6); g.lineWidth = 7; g.strokeStyle = '#3d4a63'; g.stroke();
    g.beginPath(); g.arc(0, 98, 14, 0, TAU); g.fillStyle = '#d6dce8'; g.fill(); g.lineWidth = 4; g.stroke();
    g.beginPath(); g.moveTo(0, 82); g.lineTo(0, 86); g.stroke();
    g.save(); g.translate(64, 14); g.rotate(-.5); g.beginPath(); g.ellipse(0, -34, 19, 48, 0, 0, TAU); g.fillStyle = '#9d6f43'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#5f3f20'; g.stroke();
    g.translate(0, -78); g.rotate(wag); g.beginPath(); D.roundRect(g, -7, -42, 14, 50, 7); g.fillStyle = '#b8845a'; g.fill(); g.stroke(); g.restore();
    g.restore();
  }
  function drawBubble() {
    if (bubP < .01) return;
    const e = D.easeOutBack(clamp(bubP, 0, 1)), cx = 1490, cy = 245, nomore = bubKind === 'nomore';
    g.save(); g.translate(cx, cy); g.scale(e, e); g.globalAlpha = clamp(bubP * 2, 0, 1);
    g.beginPath(); D.roundRect(g, -200, -140, 400, 280, 90); g.moveTo(150, 120); g.lineTo(254, 262); g.lineTo(210, 100); g.closePath();
    g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#8aa0d8'; g.stroke();
    g.beginPath(); g.moveTo(152, 114); g.lineTo(208, 112); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
    g.save(); g.translate(-88, 30); g.scale(.78, .78); owl(nomore ? Math.sin(time * 9) * .45 : 0, Math.sin(time * 2.2) * .05); g.restore();
    if (nomore) {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.font = '900 84px ' + FONT; g.lineWidth = 9; g.strokeStyle = '#8c2430'; g.fillStyle = '#ee5a66';
      g.strokeText('No', 92, -56 + Math.sin(time * 9) * 3); g.fillText('No', 92, -56 + Math.sin(time * 9) * 3);
      g.font = '900 68px ' + FONT; g.strokeText('more!', 92, 26); g.fillText('more!', 92, 26);
    } else {
      g.fillStyle = '#b6c4ea'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(50 + i * 42, -10 - Math.max(0, Math.sin(time * 5 - i * .8)) * 14, 11, 0, TAU); g.fill(); }
    }
    g.restore();
  }
  function drawMama() {
    if (mamaP < .01) return;
    const p = ease(clamp(mamaP, 0, 1)), x = MAMA.x + (1 - p) * 300, y = MAMA.y, s = MAMA.s, hx = TABLE.x + TABLE.w - 29, hy = TABLE.y - 26;
    g.save(); g.globalAlpha = clamp(p * 1.6, 0, 1);
    const o = { x, y, s, mama: true, blink: mama.blink, mouth: 'smile', look: [-1, .2], armL: [-58, -76], armR: [58, -76], tilt: 0 };
    if (mamaPose === 'phone') {
      o.armL = [-70, -172];
      g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo((hx + x - 68 * s) / 2, y - 80 * s + 60, x - 68 * s, y - 124 * s);
      g.lineWidth = 6; g.setLineDash([3, 4]); g.strokeStyle = '#3b3b46'; g.stroke(); g.setLineDash([]);
    } else if (mamaPose === 'lamp') o.armL = [-136, -158];
    else o.armR = [78 + Math.sin(time * 6) * 10, -214];
    monkey(mama, o);
    if (mamaPose === 'phone') {
      g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); D.roundRect(g, -76, -216, 16, 84, 8); g.fillStyle = '#d94b4b'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#a63a3a'; g.stroke();
      for (const yy of [-212, -136]) { g.beginPath(); g.arc(-68, yy, 12, 0, TAU); g.fill(); g.stroke(); }
      g.beginPath(); g.arc(-70, -172, 11, 0, TAU); g.fillStyle = SKM.hand; g.fill(); g.strokeStyle = SKM.line; g.stroke(); g.restore();
    }
    g.restore();
  }
  function badge(m, cx, cy) {
    const hop = m.lit > .5 ? Math.abs(Math.sin(time * 3.4 + m.k)) * 5 * m.lit : 0, sc = 1 + .2 * Math.sin(Math.PI * clamp(m.pulse, 0, 1));
    g.save(); g.translate(cx, cy - hop); g.scale(sc, sc);
    g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.fillStyle = '#fff6df'; g.fill();
    g.save(); g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.clip(); g.globalAlpha = .35 + .65 * m.lit;
    g.fillStyle = PJ[m.k].c; g.beginPath(); g.ellipse(0, 42, 36, 24, 0, 0, TAU); g.fill();
    g.save(); g.translate(0, -2); g.scale(.46, .46); head(m, { mouth: m.lit > .5 ? 'grin' : 'smile', blink: m.blink, hurt: m.hurt }); g.restore();
    g.globalAlpha = 1; g.fillStyle = 'rgba(150,158,180,' + ((1 - m.lit) * .6) + ')'; g.fillRect(-40, -40, 80, 80); g.restore();
    g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.lineWidth = 5; g.strokeStyle = m.lit > .5 ? PJ[m.k].c : '#aab2c8'; g.stroke();
    g.restore();
  }
  function spawn(kind, x, y, extra) {
    fx.push(Object.assign({ kind, x, y, vx: 0, vy: -30, life: 2, max: 2, r: 8, ph: rnd(0, TAU) }, extra));
  }

  /* ---------------- state changes ---------------- */
  function want(j, nv, st) { return j < nv ? 'tucked' : j > nv ? 'bed' : ['bed', 'fall', 'sit', 'tucked'][st]; }
  function setMode(m, w, dir) {
    const cur = m.mode;
    if (cur === w) return;
    if (w === 'bed') { Object.assign(m, { mode: 'bed', hurt: false, tuck: 0, t: 0, sleepy: 0 }); return; }
    if (w === 'fall') { Object.assign(m, { mode: 'fall', t: 0, tuck: 0 }); return; }
    if (w === 'sit') { if (cur === 'fall') return; Object.assign(m, { mode: 'sit', t: 3.5, hurt: true, tuck: 0 }); return; }
    if (dir > 0 && (cur === 'sit' || cur === 'fall')) { Object.assign(m, { mode: 'walk', t: 0, hurt: true, tuck: 0 }); return; }
    if (cur === 'walk') return;
    Object.assign(m, { mode: 'tucked', hurt: true, tuck: 1, t: 0 });
  }
  function squash() { return monkeys.filter(m => m.mode === 'bed'); }

  /* ---------------- the song module ---------------- */
  SingAlong.register({
    id: 'monkeys',
    title: 'Five Little Monkeys',
    theme: { band: '#fff4e0', ink: '#3a2b4a', accent: '#e0623f' },
    bpm: 132,
    tunes: {
      jump: 'G G E G G E E D D C:2',
      fall: 'E E G G E D C:2',
      call: 'C C D D E E F F E D C:2',
      nomore: 'G:2 G E G G E D D C:2',
      empty: 'G G E G G E E D D C:2',
      asleep: 'G F E D C D E C:3'
    },
    actionLabel: 'Big bounce',
    lines,

    init(api) {
      D = api.Draw; Sfx = api.Sfx; W = api.W; H = api.H; TAU = D.TAU;
      clamp = D.clamp; lerp = D.lerp; ease = D.easeInOut; seeded = D.seeded; rnd = api.rand;
      bgc = D.cache(W, H, paintBg);
      clouds = null;
      monkeys = [0, 1, 2, 3, 4].map(makeMonkey);
      mama = { k: 0, ph: 2.2, blink: 0, bt: -1, nb: 2 }; owlS = { blink: 0, bt: -1, nb: 3 };
    },

    reset() {
      monkeys.forEach(resetMonkey); fx.length = 0;
      started = sleeping = endOn = false; endGlow = 0; mamaP = mamaT = bubP = bubT = dim = dimT = dimWait = bedWave = 0; mamaPose = 'phone'; bubKind = 'owl';
    },

    onLine(i, line, dir) {
      const fin = i >= 20, nv = fin ? 5 : (i / 4) | 0, st = fin ? 4 + (i - 20) : i % 4; // st 4 = empty bed, 5 = asleep, 6 = end card
      started = true;
      monkeys.forEach(m => setMode(m, want(m.k, nv, st), dir));
      monkeys.forEach(m => { m.yawnAt = -1; m.yawnT = -1; if (st === 4 && dir > 0) m.yawnAt = time + .3 + .45 * (4 - m.k); });
      if (st === 0) {
        monkeys.forEach(m => { if (m.mode === 'bed') { m.boost = .8; m.pulse = 1; } });
        if (dir > 0) { Sfx.boing(); lastBoing = time; }
      }
      if (st === 4 && dir > 0) bedWave = 1;
      sleeping = st >= 5; endOn = st >= 6;
      mamaT = (nv < 5 && (st === 2 || st === 3)) || st >= 5 ? 1 : 0;
      mamaPose = st < 5 ? 'phone' : st === 5 ? 'lamp' : 'wave';
      const kind = nv < 5 && st === 2 ? 'owl' : nv < 5 && st === 3 ? 'nomore' : '';
      if (kind) bubKind = kind; bubT = kind ? 1 : 0;
      dimT = st >= 5 ? 1 : 0; dimWait = st === 5 && dir > 0 ? 1.3 : 0; if (st < 5) dim = Math.min(dim, 1);
      if (st < 6) fx = fx.filter(f => f.kind !== 'spark');
      if (st === 6 && dir > 0) { Sfx.twinkle(); for (let k = 0; k < 26; k++) spawn('spark', rnd(120, 1800), rnd(120, 760), { vy: rnd(-26, -8), vx: rnd(-8, 8), life: rnd(2.5, 4.5), max: 4.5, r: rnd(6, 13) }); }
    },

    action() {
      const on = squash();
      on.forEach(m => { m.boost = 1; m.pulse = 1; });
      if (on.length) Sfx.boing();
      lastBoing = time; bedWave = Math.max(bedWave, .5);
    },

    update(dt, t) {
      time = t; wcloud = (wcloud + dt * 16) % 560;
      stepBlink(mama, dt); stepBlink(owlS, dt);
      let onBed = 0;
      for (const m of monkeys) {
        stepBlink(m, dt);
        m.boost = Math.max(0, m.boost - dt / 1.3); m.pulse = Math.max(0, m.pulse - dt * 1.6);
        m.lit += ((m.mode === 'bed' ? 1 : 0) - m.lit) * Math.min(1, dt * 6);
        m.sleepy += ((sleeping && m.mode === 'tucked' ? 1 : 0) - m.sleepy) * Math.min(1, dt * 2.5);
        if (m.mode === 'bed') {
          onBed++;
          const prev = Math.floor(m.phase / Math.PI); m.phase += dt * m.rate * (1 + .25 * clamp(m.boost, 0, 1));
          if (Math.floor(m.phase / Math.PI) !== prev && started && time - lastBoing > 2.4 && Math.random() < .5) { Sfx.boing(); lastBoing = time; }
          const a = Math.abs(Math.sin(m.phase)), c = clamp(1 - a / .24, 0, 1);
          m.dip += ((c * (12 + m.amp * .08)) - m.dip) * Math.min(1, dt * 22);
        } else m.dip *= Math.exp(-dt * 8);
        if (m.mode === 'fall') {
          m.t += dt;
          if (m.t >= FALL_T) { m.mode = 'sit'; m.t = 0; m.hurt = true; Sfx.pop(); for (let k = 0; k < 9; k++) spawn('puff', PILE.x + rnd(-70, 70), PILE.y + 10, { vx: rnd(-40, 40), vy: rnd(-90, -30), life: .9, max: .9, r: rnd(10, 20) }); }
        } else if (m.mode === 'sit') m.t += dt;
        else if (m.mode === 'walk') { m.t += dt; if (m.t >= WALK_T) { m.mode = 'tucked'; m.tuck = 0; } }
        else if (m.mode === 'tucked') {
          m.tuck = Math.min(1, m.tuck + dt / .9);
          if (m.yawnAt >= 0 && time >= m.yawnAt) { m.yawnAt = -1; m.yawnT = 0; }
          if (m.yawnT >= 0) { m.yawnT += dt; if (m.yawnT > 1.4) m.yawnT = -1; }
          if (m.sleepy > .6) { m.zWait -= dt; if (m.zWait <= 0) { m.zWait = rnd(1.0, 1.4); spawn('z', FLOOR_X[m.k] + 10, FLOOR_Y - 86, { vx: 14, vy: -42, life: 2.8, max: 2.8 }); } }
        }
      }
      bedWave = Math.max(0, bedWave - dt / 1.6);
      mamaP += clamp(mamaT - mamaP, -dt / .8, dt / .8); bubP += clamp(bubT - bubP, -dt / .45, dt / .45);
      if (dimWait > 0) dimWait -= dt; else dim += clamp(dimT - dim, -dt / 1.8, dt / 1.8);
      endGlow += clamp((endOn ? 1 : 0) - endGlow, -dt / 2, dt / 2);
      if (endOn) { sparkWait -= dt; if (sparkWait <= 0) { sparkWait = .16; spawn('spark', rnd(120, 1800), rnd(140, 780), { vy: rnd(-26, -8), vx: rnd(-8, 8), life: 3.4, max: 3.4, r: rnd(6, 13) }); } }
      for (const f of fx) { f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.kind === 'puff') f.vy += 80 * dt; }
      fx = fx.filter(f => f.life > 0);
    },

    draw(ctx, t) {
      g = ctx; time = t; g.save();
      g.drawImage(bgc, 0, 0);
      drawWindow(); drawLamp();
      for (let k = 4; k >= 0; k--) { const m = monkeys[k]; if (m.mode === 'bed') { const o = bedPose(m); o.hurt = false; monkey(m, o); } }
      drawMattress(); drawPile(0);
      monkeys.forEach(drawFloorBed);
      for (const m of monkeys) {
        if (m.mode === 'fall') monkey(m, fallPose(m));
        else if (m.mode === 'sit') {
          const o = sitPose(m); monkey(m, o);
          if (m.t < 3) for (let i = 0; i < 3; i++) { // little stars circling his head
            const a = time * 4 + i * TAU / 3, al = clamp((3 - m.t) / .4, 0, 1);
            g.save(); g.globalAlpha = al; g.fillStyle = '#ffd23f'; D.star(g, PILE.x + Math.cos(a) * 70, PILE.y - 150 + Math.sin(a) * 18, 15, a, 5, .5); g.restore();
          }
        } else if (m.mode === 'walk') { const o = walkPose(m); if (o.alpha > .02) { g.save(); g.globalAlpha = o.alpha; monkey(m, o); g.restore(); } }
      }
      drawPile(1);
      drawMama();
      if (dim > .01) { g.fillStyle = 'rgba(14,18,58,' + (.52 * dim) + ')'; g.fillRect(0, 0, W, H); drawWindow();
        g.save(); g.globalAlpha = .12 * dim; g.fillStyle = '#e6eeff'; g.beginPath(); g.moveTo(170, 430); g.lineTo(470, 430); g.lineTo(760, 830); g.lineTo(60, 830); g.closePath(); g.fill(); g.restore(); }
      for (const f of fx) {
        const k = clamp(f.life / f.max, 0, 1);
        if (f.kind === 'z') { const sz = 26 + (1 - k) * 22; g.save(); g.globalAlpha = Math.min(1, k * 2.5); g.font = '800 ' + sz + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 5; g.strokeStyle = '#3a4a8a'; g.fillStyle = '#f0f4ff'; const zx = f.x + Math.sin(time * 2 + f.ph) * 8; g.strokeText('z', zx, f.y); g.fillText('z', zx, f.y); g.restore(); }
        else if (f.kind === 'puff') { g.save(); g.globalAlpha = k * .8; g.fillStyle = '#fff'; g.beginPath(); g.arc(f.x, f.y, f.r * (1.4 - k * .4), 0, TAU); g.fill(); g.restore(); }
        else { g.save(); g.globalAlpha = Math.sin(Math.PI * k) * .9; g.fillStyle = '#fff4b8'; D.star(g, f.x, f.y, f.r, time * .5 + f.ph, 4, .35); g.restore(); }
      }
      drawBubble();
      g.beginPath(); D.roundRect(g, 716, 20, 488, 108, 54); g.fillStyle = 'rgba(255,247,225,.9)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#e7cf9c'; g.stroke();
      monkeys.forEach(m => badge(m, 960 + (2 - m.k) * 92, 74));
      g.restore();
    }
  });
})();
