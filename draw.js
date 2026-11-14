// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: shared picture-book drawing helpers (sky, sun, moon, clouds, hills, water, splashes, confetti, easing) lifted from the frog prototype so every song has the same look. Exposed as window.Draw.
(function () {
  'use strict';
  const W = 1920, H = 1080, TAU = Math.PI * 2;

  /* ---------- math, easing, random ---------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // All easing functions take t from 0 to 1 and return roughly 0 to 1.
  const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const easeIn = t => t * t;
  const easeOut = t => 1 - (1 - t) * (1 - t);
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const easeInBack = t => { const c1 = 1.70158, c3 = c1 + 1; return c3 * t * t * t - c1 * t * t; };
  const easeOutElastic = t => (t === 0 || t === 1) ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1;
  const easeOutBounce = t => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375;
    return n * (t -= 2.625 / d) * t + .984375;
  };
  // Seeded random: same seed, same numbers every time. Returns a function giving 0 to 1.
  function seeded(s) {
    s = (Math.floor(Math.abs(s)) % 2147483647) || 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  // Plain random: rand() is 0 to 1, rand(b) is 0 to b, rand(a, b) is a to b.
  function rand(a, b) {
    if (a === undefined) return Math.random();
    if (b === undefined) { b = a; a = 0; }
    return a + Math.random() * (b - a);
  }

  /* ---------- small helpers ---------- */
  // Adds a rounded rectangle to the current path. Does NOT call beginPath, so you control fill and stroke.
  function roundRect(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (c.roundRect) { c.roundRect(x, y, w, h, r); return; }
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  // Paint something once into an offscreen canvas and reuse it every frame: cache(w, h, ctx => {...}).
  function cache(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), c);
    return c;
  }
  // Soft star or sparkle. points=4 is the sparkle used by the confetti.
  function star(g, x, y, r, rot, points, inner) {
    points = points || 4; inner = inner === undefined ? .35 : inner;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 ? r * inner : r, a = i * TAU / (points * 2);
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath(); g.fill(); g.restore();
  }
  // A sparkle that pulses with time. Set fillStyle first.
  function twinkle(g, x, y, r, t, ph) {
    const k = .5 + .5 * Math.sin(t * 3 + (ph || 0));
    g.save(); g.globalAlpha = .35 + .65 * k;
    star(g, x, y, r * (.6 + .4 * k), t * .4 + (ph || 0));
    g.restore();
  }

  /* ---------- sky, sun, moon, stars ---------- */
  // Fills the whole canvas with the sky gradient. night=true gives the evening version.
  function sky(g, night) {
    const s = g.createLinearGradient(0, 0, 0, 640);
    if (night) { s.addColorStop(0, '#101a4a'); s.addColorStop(.65, '#2a3a85'); s.addColorStop(1, '#5b63ad'); }
    else { s.addColorStop(0, '#78c6f1'); s.addColorStop(.65, '#c8ecfb'); s.addColorStop(1, '#fff1d2'); }
    g.fillStyle = s; g.fillRect(0, 0, W, H);
  }
  function stars(g, t, n) {
    n = n || 70;
    const r = seeded(31);
    g.fillStyle = '#fffbe0';
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * 520, s = 1.5 + r() * 2.5, ph = r() * TAU;
      g.globalAlpha = .45 + .55 * (.5 + .5 * Math.sin(t * 1.6 + ph));
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  function sun(g, t, x, y) {
    x = x === undefined ? 1560 : x; y = y === undefined ? 170 : y;
    const gl = g.createRadialGradient(x, y, 20, x, y, 260);
    gl.addColorStop(0, 'rgba(255,240,170,.9)'); gl.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = gl; g.fillRect(x - 260, y - 260, 520, 520);
    g.save(); g.translate(x, y); g.rotate(t * .05); g.fillStyle = 'rgba(255,236,150,.4)';
    for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(78, -16); g.lineTo(205, 0); g.lineTo(78, 16); g.fill(); }
    g.restore();
    const b = g.createRadialGradient(x - 18, y - 18, 8, x, y, 72); b.addColorStop(0, '#fff6bd'); b.addColorStop(1, '#ffcf45');
    g.fillStyle = b; g.beginPath(); g.arc(x, y, 70, 0, TAU); g.fill();
  }
  function moon(g, t, x, y, r) {
    x = x === undefined ? 1560 : x; y = y === undefined ? 190 : y; r = r || 74;
    const pulse = .85 + .15 * Math.sin(t * .8);
    const gl = g.createRadialGradient(x, y, r * .4, x, y, r * 3.4);
    gl.addColorStop(0, 'rgba(220,228,255,' + (.55 * pulse).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(220,228,255,0)');
    g.fillStyle = gl; g.fillRect(x - r * 3.4, y - r * 3.4, r * 6.8, r * 6.8);
    const b = g.createRadialGradient(x - r * .25, y - r * .25, r * .1, x, y, r);
    b.addColorStop(0, '#fffef2'); b.addColorStop(1, '#f1e9b8');
    g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(205,196,150,.45)';
    for (const [dx, dy, rr] of [[-.3, -.1, .2], [.25, .2, .26], [0, -.45, .12], [-.1, .5, .1]]) {
      g.beginPath(); g.arc(x + dx * r, y + dy * r, rr * r, 0, TAU); g.fill();
    }
  }

  /* ---------- clouds ---------- */
  // Cloud list: each cloud is {x, y, s (scale), v (drift speed in px per second)}.
  function makeClouds(list) {
    return (list || [[200, 130, 1.1, 14], [620, 250, .8, 9], [1050, 110, 1.3, 11], [1450, 300, .9, 16], [1780, 150, .7, 8]])
      .map(([x, y, s, v]) => ({ x, y, s, v }));
  }
  function updateClouds(list, dt) {
    for (const c of list) { c.x += c.v * dt; if (c.x > W + 260) c.x = -280; }
  }
  function cloud(g, c, night) {
    g.save(); g.translate(c.x, c.y); g.scale(c.s, c.s);
    const parts = [[0, 0, 58], [-62, 16, 42], [62, 18, 46], [-110, 32, 28], [112, 34, 30], [0, 26, 50]];
    const cols = night ? [['rgba(90,100,160,.7)', 7], ['rgba(170,180,225,.8)', 0]] : [['rgba(196,226,243,.9)', 7], ['rgba(255,255,255,.96)', 0]];
    for (const [col, dy] of cols) {
      g.fillStyle = col; g.beginPath();
      parts.forEach(([x, y, r]) => { g.moveTo(x + r, y + dy); g.arc(x, y + dy, r, 0, TAU); });
      g.fill();
    }
    g.restore();
  }
  function drawClouds(g, list, night) { for (const c of list) cloud(g, c, night); }

  /* ---------- rolling hills with trees ---------- */
  function hill(c, col, y, amp, f, ph) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph * 2) * amp * .35);
    c.lineTo(W, H); c.fill();
  }
  // Three layers of hills with three round trees. Paint it once into a cache, not every frame.
  function hills(c, night) {
    const col = night ? ['#3f6d6b', '#335f5e', '#2a504f'] : ['#bfe3ae', '#98cf86', '#79bb6b'];
    const trunk = night ? '#4a3b3b' : '#8a6a48', leaf1 = night ? '#2f5f57' : '#7cc06e', leaf2 = night ? '#3a6f64' : '#8fd07e';
    hill(c, col[0], 450, 55, .004, 1);
    [[330, 455], [1180, 440], [1500, 470]].forEach(([x, y]) => {
      c.fillStyle = trunk; c.fillRect(x - 5, y - 30, 10, 40);
      c.fillStyle = leaf1; c.beginPath(); c.arc(x, y - 52, 34, 0, TAU); c.fill();
      c.fillStyle = leaf2; c.beginPath(); c.arc(x - 9, y - 60, 16, 0, TAU); c.fill();
    });
    hill(c, col[1], 530, 42, .006, 2.3);
    hill(c, col[2], 600, 28, .009, 4);
  }

  /* ---------- water ---------- */
  // Water from y=top (default 640) to the bottom, with drifting ripple dashes. opts: {top, night}.
  function water(g, t, o) {
    o = o || {};
    const top = o.top === undefined ? 640 : o.top, night = !!o.night;
    const gr = g.createLinearGradient(0, top - 20, 0, H);
    if (night) { gr.addColorStop(0, '#2a4a8c'); gr.addColorStop(.5, '#1c3472'); gr.addColorStop(1, '#122358'); }
    else { gr.addColorStop(0, '#86d4ef'); gr.addColorStop(.5, '#49a8de'); gr.addColorStop(1, '#2a79b9'); }
    g.fillStyle = gr; g.fillRect(0, top, W, H - top);
    g.lineCap = 'round'; g.lineWidth = 4;
    const rgb = night ? '190,210,255' : '255,255,255';
    for (let i = 0; i < 24; i++) {
      const y = top + 20 + (i * 43) % 400, len = 80 + (i % 4) * 32, x0 = ((i * 281 + t * (10 + (i % 5) * 4)) % (W + 300)) - 150;
      g.strokeStyle = 'rgba(' + rgb + ',' + (.18 + .1 * Math.sin(t * 1.4 + i)) + ')';
      g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo(x0 + len / 2, y - 7 - Math.sin(t * 1.5 + i) * 4, x0 + len, y); g.stroke();
    }
  }

  /* ---------- splashes: ripple rings + water drops ---------- */
  // fx.splash(x, y) = big splash; fx.ring(x, y, delay, scale) = one ripple.
  // Call fx.update(dt) every frame. Draw rings under your characters, drops over them.
  function makeSplashes() {
    const rings = [], drops = [];
    const fx = {
      rings, drops,
      ring(x, y, delay, sc) { rings.push({ x, y, r: 8, v: 130 * sc, life: 1.7, delay: delay || 0 }); },
      splash(x, y) {
        for (let i = 0; i < 22; i++) {
          const a = -Math.PI * rand(.12, .88), v = rand(260, 560);
          drops.push({ x: x + rand(-20, 20), y, vx: Math.cos(a) * v * .6, vy: Math.sin(a) * v, life: rand(.6, 1) });
        }
        fx.ring(x, y, 0, 1); fx.ring(x, y, .15, 1.2); fx.ring(x, y, .3, 1.4);
      },
      update(dt) {
        for (const r of rings) { if (r.delay > 0) { r.delay -= dt; continue; } r.r += r.v * dt; r.life -= dt; }
        for (let i = rings.length - 1; i >= 0; i--) if (rings[i].life <= 0) rings.splice(i, 1);
        for (const d of drops) { d.vy += 1300 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }
        for (let i = drops.length - 1; i >= 0; i--) if (drops[i].life <= 0) drops.splice(i, 1);
      },
      drawRings(g) {
        for (const r of rings) {
          if (r.delay > 0) continue;
          g.strokeStyle = 'rgba(255,255,255,' + (clamp(r.life / 1.7, 0, 1) * .75) + ')'; g.lineWidth = 4;
          g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * .26, 0, 0, TAU); g.stroke();
        }
      },
      drawDrops(g) {
        for (const d of drops) {
          g.globalAlpha = clamp(d.life * 1.6, 0, 1); g.fillStyle = '#fff'; g.strokeStyle = '#8ccbee'; g.lineWidth = 2;
          g.beginPath(); g.arc(d.x, d.y, 6, 0, TAU); g.fill(); g.stroke();
        }
        g.globalAlpha = 1;
      },
      clear() { rings.length = 0; drops.length = 0; }
    };
    return fx;
  }

  /* ---------- confetti ---------- */
  const CONF = ['#ff7aa8', '#ffd23f', '#6ecbf5', '#8fe388', '#ffa94d', '#c79bf2'];
  // confetti.spawn(n) adds n pieces; call update(dt, t) and draw(g) every frame.
  function makeConfetti() {
    const bits = [];
    return {
      bits,
      spawn(n) {
        for (let i = 0; i < (n === undefined ? 1 : n); i++) {
          bits.push({ x: rand(100, W - 100), y: -20, vx: rand(-40, 40), vy: rand(140, 300), rot: rand(0, TAU), vr: rand(-5, 5), c: CONF[(Math.random() * 6) | 0], star: Math.random() < .3, life: 8 });
        }
      },
      update(dt, t) {
        for (const b of bits) { b.x += b.vx * dt + Math.sin(t * 2 + b.rot) * 20 * dt; b.y += b.vy * dt; b.rot += b.vr * dt; b.life -= dt; }
        for (let i = bits.length - 1; i >= 0; i--) if (bits[i].y > H + 30 || bits[i].life <= 0) bits.splice(i, 1);
      },
      draw(g) {
        for (const b of bits) {
          g.fillStyle = b.c; g.globalAlpha = clamp(b.life, 0, 1);
          if (b.star) star(g, b.x, b.y, 13, b.rot);
          else { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.beginPath(); roundRect(g, -8, -5, 16, 10, 3); g.fill(); g.restore(); }
        }
        g.globalAlpha = 1;
      },
      clear() { bits.length = 0; }
    };
  }

  window.Draw = {
    W, H, TAU, clamp, lerp,
    easeInOut, easeIn, easeOut, easeOutCubic, easeInOutCubic, easeOutBack, easeInBack, easeOutElastic, easeOutBounce,
    seeded, rand, roundRect, cache, star, twinkle,
    sky, stars, sun, moon,
    makeClouds, updateClouds, cloud, drawClouds,
    hill, hills, water, makeSplashes, makeConfetti
  };
})();
