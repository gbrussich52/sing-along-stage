// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: Five Little Speckled Frogs scene and lyrics, ported from the single-file prototype into a Sing-Along Stage song module with the same look and behavior (plus frog sound effects).
(function () {
  'use strict';
  let D, Sfx, W = 1920, H = 1080, TAU = Math.PI * 2, clamp, lerp, ease, seeded, rnd, g;

  /* ---------------- lyrics ---------------- */
  const NW = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
  function verse(n) {
    const rest = n - 1;
    const last = rest === 0 ? 'Now there are no green *speckled* frogs. Glub! Glub!'
      : rest === 1 ? 'Now there is one green *speckled* frog. Glub! Glub!'
      : `Now there are ${NW[rest].toLowerCase()} green *speckled* frogs. Glub! Glub!`;
    // Tune by ear (no note-by-note source found); bpm below.
    return [
      { text: n === 1 ? 'One little *speckled* frog' : `${NW[n]} little *speckled* frogs`, tune: 'G3 C C C D E:2' },
      { text: 'Sat on a *speckled* log', tune: 'G3 D D D E F:2' },
      { text: 'Eating some most *delicious* bugs. Yum! Yum!', cue: 'yum', tune: 'F F E E D D C C:2 G G:2' },
      { text: 'One jumped into the *pool*', cue: 'jump', tune: 'G3 C C C D E:2' },
      { text: 'Where it was nice and *cool*', tune: 'G3 D D D E F:2' },
      { text: last, tune: 'F F E E D D C C:2 G3 C:2' }
    ];
  }
  const lines = [5, 4, 3, 2, 1].flatMap(verse); // 30 lines; the engine adds the end card

  /* ---------------- scene data ---------------- */
  const palette = [[108, 50], [120, 47], [100, 53], [126, 49], [114, 52]];
  const sizes = [1, 1.12, .95, 1.1, 1.03];
  const slots = [{ x: 1400, y: 770, s: .95 }, { x: 1560, y: 850, s: 1 }, { x: 1730, y: 765, s: .92 }, { x: 1300, y: 905, s: 1.05 }, { x: 1640, y: 965, s: 1.08 }];
  const pads = [{ x: 480, y: 860, r: 78, f: 0 }, { x: 900, y: 955, r: 92, f: 0 }, { x: 1130, y: 835, r: 64, f: 0 }, { x: 240, y: 960, r: 84, f: 1 }, { x: 1760, y: 905, r: 60, f: 0 }];
  const reeds = [[40, .9], [95, 1.15], [150, .8], [1700, .75], [1790, 1], [1850, 1.2], [1895, .85]].map(([x, s], i) => ({ x, s, ph: i * 1.7 }));
  let frogs = [], clouds, bgc, fx, confetti;
  const jumped = [];
  let time = 0, celeb = 0, tongue = null, nextTongue = 3, ribbitWait = 14;
  const fly = { on: false, t: 0, dur: 5, wait: 6, x: 0, y: 0, a: 1 };
  function startFly(d) { fly.on = true; fly.t = 0; fly.dur = d; fly.wait = rnd(12, 22); }

  function makeFrog(i) {
    const [h, l] = palette[i], r = seeded(77 + i * 31), dots = [];
    for (let k = 0; k < 11; k++) { const a = r() * TAU, d = Math.sqrt(r()); dots.push([Math.cos(a) * d * 42, -44 + Math.sin(a) * d * 32, 3 + r() * 3.5]); }
    const f = { i, s: sizes[i], dots, ph: i * 1.3, col: { body: `hsl(${h},52%,${l}%)`, light: `hsl(${h},58%,${l + 15}%)`, dark: `hsl(${h},48%,${l - 25}%)`, belly: `hsl(${h - 14},75%,84%)` } };
    initFrog(f); return f;
  }
  function initFrog(f) {
    f.x = 310 + f.i * 170; f.y = 553; f.state = 'log'; f.t = 0; f.em = 0; f.blink = 0; f.bt = -1; f.nb = rnd(1, 5); f.hopOn = false; f.hopT = 0; f.nextRing = rnd(1, 3);
  }
  function paintBg(c) {
    D.sky(c, false); D.hills(c, false);
    c.fillStyle = '#5fa656'; c.fillRect(0, 612, W, 30);
  }

  /* ---------------- scene drawing ---------------- */
  function drawPad(p) {
    g.save(); g.translate(p.x, p.y + Math.sin(time * 1.1 + p.x) * 3); g.scale(1, .36);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, p.r, .28, TAU - .28); g.closePath();
    g.fillStyle = '#55b45e'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#2f7f3f'; g.stroke();
    g.beginPath(); g.arc(-p.r * .15, -p.r * .12, p.r * .55, 3.4, 5.2); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.stroke();
    g.restore();
    if (p.f) {
      g.save(); g.translate(p.x + 8, p.y - 14 + Math.sin(time * 1.1 + p.x) * 3);
      for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.ellipse(0, -16, 9, 17, 0, 0, TAU); g.fillStyle = i % 2 ? '#ffb3cf' : '#ff95bd'; g.fill(); }
      g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fillStyle = '#ffe066'; g.fill(); g.restore();
    }
  }
  function drawReed(r) {
    const sway = Math.sin(time * 1.2 + r.ph) * 14 * r.s, h = 330 * r.s, bx = r.x, by = 690;
    g.lineCap = 'round'; g.strokeStyle = '#5aa65a'; g.lineWidth = 9 * r.s;
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + d * 34 * r.s, by - h * .5, bx + d * 62 * r.s + sway, by - h * .72); g.stroke(); }
    g.strokeStyle = '#4a9150'; g.lineWidth = 10 * r.s; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + sway * .3, by - h * .5, bx + sway, by - h); g.stroke();
    g.save(); g.translate(bx + sway, by - h); g.rotate(sway * .01);
    g.fillStyle = '#7a4a2a'; g.beginPath(); g.ellipse(0, -28 * r.s, 13 * r.s, 34 * r.s, 0, 0, TAU); g.fill();
    g.strokeStyle = '#c9a76b'; g.lineWidth = 5 * r.s; g.beginPath(); g.moveTo(0, -62 * r.s); g.lineTo(0, -84 * r.s); g.stroke(); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.beginPath(); g.ellipse(bx, by + 4, 26 * r.s, 6, 0, 0, TAU); g.stroke();
  }
  function drawLog() {
    g.fillStyle = 'rgba(20,70,110,.28)'; g.beginPath(); g.ellipse(700, 705, 560, 26, 0, 0, TAU); g.fill();
    const gr = g.createLinearGradient(0, 545, 0, 695); gr.addColorStop(0, '#b88556'); gr.addColorStop(.55, '#93602f'); gr.addColorStop(1, '#6a4224');
    g.beginPath(); D.roundRect(g, 170, 545, 1040, 150, 72); g.fillStyle = gr; g.fill(); g.lineWidth = 5; g.strokeStyle = '#58361c'; g.stroke();
    g.strokeStyle = 'rgba(60,32,14,.32)'; g.lineWidth = 4; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const y = 575 + i * 20; g.beginPath(); g.moveTo(240 + i * 17, y); g.bezierCurveTo(450, y - 9, 640, y + 10, 860 + i * 40, y - 3); g.stroke(); }
    const r = seeded(5);
    for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(240 + r() * 930, 560 + r() * 118, 3 + r() * 5.5, 0, TAU); g.fillStyle = i % 3 ? 'rgba(70,40,18,.5)' : 'rgba(255,225,170,.5)'; g.fill(); }
    g.beginPath(); g.ellipse(196, 620, 40, 74, 0, 0, TAU); g.fillStyle = '#e0b982'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#58361c'; g.stroke();
    g.strokeStyle = 'rgba(120,75,35,.55)'; g.lineWidth = 3;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(196, 620, 40 - k * 10, 74 - k * 18, 0, 0, TAU); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 4;
    for (const [x, w] of [[250, 200], [560, 260], [900, 230], [1130, 120]]) { g.beginPath(); g.ellipse(x + w / 2, 696 + Math.sin(time * 2 + x) * 2, w / 2, 9, 0, 0, Math.PI); g.stroke(); }
  }

  /* ---------------- frogs ---------------- */
  function eye(x, y, r, b, look) {
    g.save(); g.translate(x, y); g.scale(1, Math.max(.08, 1 - .92 * b));
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = '#fffdf4'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#2f4a2a'; g.stroke();
    const lx = (look ? look[0] : 0) * r * .38, ly = (look ? look[1] : .15) * r * .38;
    g.beginPath(); g.arc(lx, ly, r * .56, 0, TAU); g.fillStyle = '#1f2a1c'; g.fill();
    g.beginPath(); g.arc(lx - r * .18, ly - r * .2, r * .17, 0, TAU); g.fillStyle = '#fff'; g.fill();
    g.restore();
  }
  function limb(c, p, w) {
    g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    g.lineWidth = w + 7; g.strokeStyle = c.dark; g.stroke(); g.lineWidth = w; g.strokeStyle = c.body; g.stroke();
  }
  function drawFrog(f, o) {
    const c = f.col, st = o.st || 0;
    g.save(); g.translate(o.x, o.y); if (o.rot) g.rotate(o.rot); g.scale(o.s * (o.sx || 1), o.s * (o.sy || 1));
    g.lineCap = g.lineJoin = 'round';
    for (const d of [-1, 1]) { // back legs and feet
      const fx0 = d * lerp(54, 90, st), fy = lerp(-4, 34, st);
      limb(c, [d * 34, -30, d * lerp(78, 84, st), lerp(-34, -8, st), fx0, fy], 24);
      g.beginPath(); g.ellipse(fx0, fy + 2, 21, 9, d * .2, 0, TAU); g.fillStyle = c.body; g.fill(); g.lineWidth = 4; g.strokeStyle = c.dark; g.stroke();
    }
    const bg = g.createRadialGradient(-12, -70, 6, 0, -44, 62); bg.addColorStop(0, c.light); bg.addColorStop(1, c.body);
    g.lineWidth = 4; g.strokeStyle = c.dark;
    g.beginPath(); g.ellipse(0, -44, 56, 46, 0, 0, TAU); g.fillStyle = bg; g.fill(); g.stroke();
    for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 27, -84, 21, 0, TAU); g.fillStyle = c.body; g.fill(); g.stroke(); }
    g.beginPath(); g.ellipse(0, -52, 48, 34, 0, 0, TAU); g.fillStyle = bg; g.fill();
    g.fillStyle = c.dark; g.globalAlpha = .5;
    for (const [x, y, r] of f.dots) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    g.globalAlpha = .9; g.fillStyle = c.belly; g.beginPath(); g.ellipse(0, -24, 31, 21, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    for (const d of [-1, 1]) { // front legs and hands
      const hx = d * lerp(32, 66, st), hy = lerp(-2, -58, st);
      limb(c, [d * 24, -34, d * lerp(34, 60, st), lerp(-14, -44, st), hx, hy], 13);
      g.beginPath(); g.ellipse(hx, hy + 1, 12, 7, 0, 0, TAU); g.fillStyle = c.body; g.fill(); g.lineWidth = 3; g.strokeStyle = c.dark; g.stroke();
    }
    g.fillStyle = 'rgba(255,130,150,.4)';
    for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 38, -56, 8, 0, TAU); g.fill(); }
    g.fillStyle = c.dark; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 7, -66, 2, 0, TAU); g.fill(); }
    g.beginPath(); g.arc(0, -72, 26, .25, Math.PI - .25); g.lineWidth = 3.5; g.strokeStyle = c.dark; g.stroke();
    if (o.tongue) {
      const tg = o.tongue, ex = Math.cos(tg.a) * tg.len, ey = -50 + Math.sin(tg.a) * tg.len;
      g.beginPath(); g.moveTo(0, -50); g.lineTo(ex, ey); g.lineWidth = 9; g.strokeStyle = '#f26b8a'; g.stroke();
      g.beginPath(); g.arc(ex, ey, 8, 0, TAU); g.fillStyle = '#f58aa2'; g.fill();
    }
    eye(-27, -86, 15, o.blink, o.look); eye(27, -86, 15, o.blink, o.look);
    g.restore();
  }
  function lookAt(wx, wy) {
    if (!fly.on) return null;
    const dx = fly.x - wx, dy = fly.y - wy, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d];
  }
  function logPose(f) {
    const br = Math.sin(time * 2 + f.ph);
    let y = f.y;
    if (f.hopOn && f.hopT > 0 && f.hopT < .8) y -= Math.abs(Math.sin(Math.PI * f.hopT / .4)) * 26;
    const o = { x: f.x, y, s: f.s, sx: 1 - .012 * br, sy: 1 + .025 * br, blink: f.blink, look: lookAt(f.x, y - 90 * f.s) };
    if (tongue && tongue.f === f) {
      const mx = f.x, my = y - 50 * f.s, dx = fly.x - mx, dy = fly.y - my, k = Math.sin(Math.PI * tongue.t / .5);
      o.tongue = { a: Math.atan2(dy, dx), len: Math.min(Math.hypot(dx, dy) * .9, 260) * k / f.s };
    }
    return o;
  }
  function jumpPose(f) {
    const t = f.t;
    if (t < .3) { const u = ease(t / .3); return { x: f.x, y: f.y, s: f.s, sx: lerp(1, 1.12, u), sy: lerp(1, .76, u), blink: 0 }; }
    const u = clamp((t - .3) / 1, 0, 1), sv = clamp(Math.sin(Math.PI * u) * 1.35, 0, 1);
    const dir = f.tx > f.x ? 1 : -1;
    return { x: lerp(f.x, f.tx, u), y: lerp(f.y, f.ty, u) - 4 * 270 * u * (1 - u), s: lerp(f.s, f.ps, u), sx: 1 - .1 * sv, sy: 1 + .14 * sv,
      rot: dir * (-.4 + .8 * u), st: sv, blink: 0, look: [dir, .2] };
  }
  function drawPondHead(f) {
    const e = ease(f.em), big = celeb > 0 ? 2.2 : 1;
    const bob = Math.sin(time * 2.3 + f.ph) * 4 * big - (celeb > 0 ? Math.abs(Math.sin(time * 5 + f.ph)) * 12 : 0);
    const x = f.tx, y = f.ty + bob * .6;
    for (let k = 0; k < 2; k++) {
      const q = ((time * .5 + f.ph * .3 + k * .5) % 1);
      g.strokeStyle = `rgba(255,255,255,${.5 * (1 - q)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, (60 + q * 50) * f.ps, (14 + q * 12) * f.ps, 0, 0, TAU); g.stroke();
    }
    g.save(); g.translate(x, y); g.scale(f.ps, f.ps);
    g.beginPath(); g.rect(-110, -140, 220, 140); g.clip();
    g.translate(0, (1 - e) * 80); g.lineWidth = 4; g.strokeStyle = f.col.dark;
    const c = f.col, gr = g.createRadialGradient(-12, -26, 6, 0, -8, 62); gr.addColorStop(0, c.light); gr.addColorStop(1, c.body);
    for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 28, -36, 21, 0, TAU); g.fillStyle = c.body; g.fill(); g.stroke(); }
    g.beginPath(); g.ellipse(0, -6, 54, 36, 0, 0, TAU); g.fillStyle = gr; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, -20, 46, 26, 0, 0, TAU); g.fillStyle = gr; g.fill();
    g.fillStyle = c.dark; g.globalAlpha = .5;
    for (let i = 0; i < 5; i++) { const [px, py, pr] = f.dots[i]; g.beginPath(); g.arc(px * 1.1, -14 + (py + 44) * .5, pr * .9, 0, TAU); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(255,130,150,.4)';
    for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 38, -12, 8, 0, TAU); g.fill(); }
    g.beginPath(); g.arc(0, -24, 26, .25, Math.PI - .25); g.lineWidth = 3.5; g.strokeStyle = c.dark; g.stroke();
    eye(-28, -38, 15, f.blink, [0, -.1]); eye(28, -38, 15, f.blink, [0, -.1]);
    g.restore();
    g.fillStyle = 'rgba(80,170,225,.5)'; g.beginPath(); g.ellipse(x, y + 2, 62 * f.ps, 12 * f.ps, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 2, 62 * f.ps, 12 * f.ps, 0, 0, TAU); g.stroke();
  }

  /* ---------------- jump + recall ---------------- */
  function jumpNext() {
    const f = frogs.slice().reverse().find(x => x.state === 'log'); if (!f) return;
    const sl = slots[jumped.length]; jumped.push(f);
    Object.assign(f, { state: 'jump', t: 0, tx: sl.x, ty: sl.y, ps: sl.s, hopOn: false });
  }
  function recall() {
    const f = jumped.pop(); if (!f) return;
    initFrog(f); f.hopOn = true; f.hopT = 0; celeb = 0;
  }

  /* ---------------- the song module ---------------- */
  SingAlong.register({
    id: 'frogs',
    title: 'Five Little Speckled Frogs',
    theme: { band: '#fff8e7', ink: '#2b3a2e', accent: '#2e9e4f' },
    bpm: 126,
    actionLabel: 'Jump a frog',
    lines,

    init(api) {
      D = api.Draw; Sfx = api.Sfx; W = api.W; H = api.H; TAU = D.TAU;
      clamp = D.clamp; lerp = D.lerp; ease = D.easeInOut; seeded = D.seeded; rnd = api.rand;
      bgc = D.cache(W, H, paintBg);
      fx = D.makeSplashes(); confetti = D.makeConfetti(); clouds = D.makeClouds();
      frogs = [0, 1, 2, 3, 4].map(makeFrog);
    },

    reset() {
      frogs.forEach(initFrog); jumped.length = 0; confetti.clear(); fx.drops.length = 0; celeb = 0; tongue = null;
    },

    onLine(i, line, dir) {
      if (dir > 0) {
        if (line.cue === 'yum') {
          frogs.forEach((f, j) => { if (f.state === 'log') { f.hopOn = true; f.hopT = -j * .09; } });
          startFly(5.5); Sfx.ribbit();
        }
        if (line.cue === 'jump' && jumped.length <= ((i / 6) | 0)) jumpNext();
      } else {
        // Going back: the line we just left is lines[i + 1]. If it made a frog jump, bring that frog back.
        const old = lines[i + 1];
        if (old && old.cue === 'jump' && jumped.length > (((i + 1) / 6) | 0)) recall();
      }
    },

    action() { jumpNext(); },

    update(dt, t) {
      time = t;
      D.updateClouds(clouds, dt);
      for (const f of frogs) {
        if (f.bt < 0 && time > f.nb) { f.bt = 0; f.nb = time + rnd(2, 6.5); }
        if (f.bt >= 0) { f.bt += dt; f.blink = f.bt < .16 ? Math.sin(Math.PI * f.bt / .16) : 0; if (f.bt >= .16) { f.bt = -1; f.blink = 0; } }
        if (f.hopOn) { f.hopT += dt; if (f.hopT > .8) f.hopOn = false; }
        if (f.state === 'jump') {
          f.t += dt;
          if (f.t >= 1.3) {
            f.state = 'pond'; f.em = 0; fx.splash(f.tx, f.ty); Sfx.splash();
            if (jumped.length === 5 && frogs.every(x => x.state === 'pond')) celeb = 4.2;
          }
        } else if (f.state === 'pond') {
          f.em = Math.min(1, f.em + dt / .3);
          f.nextRing -= dt; if (f.nextRing < 0) { f.nextRing = rnd(2, 4); fx.ring(f.tx, f.ty, 0, .5); }
        }
      }
      // an occasional happy ribbit while frogs are still on the log
      ribbitWait -= dt;
      if (ribbitWait <= 0) { ribbitWait = rnd(16, 30); if (frogs.some(f => f.state === 'log')) Sfx.ribbit(); }
      if (fly.on) { fly.t += dt; if (fly.t > fly.dur) fly.on = false; }
      else { fly.wait -= dt; if (fly.wait <= 0 && frogs.some(f => f.state === 'log')) startFly(5); }
      if (fly.on) {
        const ft = fly.t, a = Math.min(1, ft / .5, (fly.dur - ft) / .5);
        fly.x = 640 + 430 * Math.sin(ft * 1.3) + 55 * Math.sin(ft * 5.3); fly.y = 360 + 80 * Math.sin(ft * 1.9) + 28 * Math.sin(ft * 7.1); fly.a = Math.max(0, a);
        if (!tongue && time > nextTongue) {
          const c = frogs.filter(f => f.state === 'log').sort((p, q) => Math.abs(p.x - fly.x) - Math.abs(q.x - fly.x))[0];
          if (c) tongue = { f: c, t: 0 }; nextTongue = time + rnd(1.6, 3.6);
        }
      }
      if (tongue) { tongue.t += dt; if (tongue.t > .5 || tongue.f.state !== 'log' || !fly.on) tongue = null; }
      fx.update(dt);
      if (celeb > 0) { celeb -= dt; confetti.spawn(Math.ceil(dt * 70)); }
      confetti.update(dt, time);
    },

    draw(ctx, t) {
      g = ctx; time = t;
      g.drawImage(bgc, 0, 0);
      D.sun(g, time); D.drawClouds(g, clouds, false);
      D.water(g, time);
      pads.forEach(drawPad);
      reeds.forEach(drawReed);
      drawLog();
      fx.drawRings(g);
      for (const f of frogs) if (f.state === 'log') drawFrog(f, logPose(f));
      if (fly.on && fly.a > 0) {
        g.save(); g.globalAlpha = fly.a; g.translate(fly.x, fly.y);
        const fl = .55 + .45 * Math.sin(time * 70);
        g.fillStyle = 'rgba(235,245,255,.75)';
        for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 7, -6, 9, 5 * fl, d * .5, 0, TAU); g.fill(); }
        g.fillStyle = '#2b2b33'; g.beginPath(); g.ellipse(0, 0, 7, 5, 0, 0, TAU); g.fill();
        g.beginPath(); g.arc(-6, -1, 3.4, 0, TAU); g.fill();
        g.restore();
      }
      frogs.filter(f => f.state === 'pond').sort((a, b) => a.ty - b.ty).forEach(drawPondHead);
      for (const f of frogs) if (f.state === 'jump') drawFrog(f, jumpPose(f));
      fx.drawDrops(g);
      confetti.draw(g);
      g.globalAlpha = 1;
    }
  });
})();
