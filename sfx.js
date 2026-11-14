// Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: short synthesized sound effects (WebAudio only, no audio files, no music) so scenes can splash, ribbit, moo and more. Exposed as window.Sfx; the engine wires it to the speakers and to the recording.
(function () {
  'use strict';
  let ctx = null, master = null, noiseBuf = null, on = true;
  const live = () => !!(ctx && master && on);

  // Engine only. c = AudioContext, dests = nodes that should receive the effects
  // (the speakers AND the recording mix). Master gain stays low and gentle.
  function init(c, dests) {
    ctx = c; master = c.createGain(); master.gain.value = .35;
    (dests && dests.length ? dests : [c.destination]).forEach(d => master.connect(d));
    const len = c.sampleRate; noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  // Engine only: the "Sounds" checkbox. When off, every effect is a silent no-op.
  function setEnabled(v) { on = !!v; }

  // Filters in series -> soft envelope -> optional tremolo -> master.
  function chain(src, o, t0, dur) {
    let node = src;
    (o.filters || []).forEach(f => {
      const bq = ctx.createBiquadFilter(); bq.type = f.type; bq.Q.value = f.q || 1;
      bq.frequency.setValueAtTime(f.f, t0);
      if (f.f1) bq.frequency.exponentialRampToValueAtTime(f.f1, t0 + dur);
      node.connect(bq); node = bq;
    });
    const g = ctx.createGain();
    const vol = o.vol === undefined ? .7 : o.vol, att = Math.min(o.att || .02, dur * .4);
    const hold = Math.max(att + .001, dur * .55);
    g.gain.setValueAtTime(.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + att);
    g.gain.setValueAtTime(vol, t0 + hold);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    node.connect(g); node = g;
    if (o.trem) { // fast wobble of loudness
      const tr = ctx.createGain(); tr.gain.value = 1 - o.trem.depth / 2;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = o.trem.rate; lg.gain.value = o.trem.depth / 2;
      lfo.connect(lg); lg.connect(tr.gain); lfo.start(t0); lfo.stop(t0 + dur + .05);
      node.connect(tr); node = tr;
    }
    node.connect(master);
  }
  // One oscillator voice. pts = [[seconds, Hz], ...] pitch path; or f0/f1.
  function voice(o) {
    if (!live()) return;
    const t0 = ctx.currentTime + (o.t || 0) + .005, dur = Math.min(o.dur || .3, .95);
    const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
    const pts = o.pts || [[0, o.f0], [dur, o.f1 || o.f0]];
    osc.frequency.setValueAtTime(pts[0][1], t0);
    for (let i = 1; i < pts.length; i++) osc.frequency.exponentialRampToValueAtTime(pts[i][1], t0 + Math.min(pts[i][0], dur));
    if (o.vib) { // pitch wobble
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib.rate; lg.gain.value = o.vib.depth;
      l.connect(lg); lg.connect(osc.frequency); l.start(t0); l.stop(t0 + dur + .05);
    }
    chain(osc, o, t0, dur);
    osc.start(t0); osc.stop(t0 + dur + .05);
  }
  function noise(o) {
    if (!live()) return;
    const t0 = ctx.currentTime + (o.t || 0) + .005, dur = Math.min(o.dur || .3, .95);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    chain(src, o, t0, dur);
    src.start(t0, Math.random() * .5); src.stop(t0 + dur + .05);
  }

  /* ---------- effects (each under one second) ---------- */
  const tone = (freq, dur, type) => voice({ type: type || 'sine', f0: freq || 440, dur: dur || .3, vol: .6, att: .01 });
  function splash() {
    noise({ dur: .6, vol: .9, att: .01, filters: [{ type: 'bandpass', f: 2200, f1: 500, q: .8 }] });
    voice({ pts: [[0, 900], [.12, 380]], dur: .15, vol: .35, t: .03 });
    voice({ pts: [[0, 1200], [.1, 500]], dur: .12, vol: .2, t: .22 });
  }
  function pop() {
    voice({ pts: [[0, 560], [.1, 140]], dur: .12, vol: .8, att: .003 });
    noise({ dur: .04, vol: .2, att: .002, filters: [{ type: 'highpass', f: 3000 }] });
  }
  function boing() {
    voice({ pts: [[0, 200], [.08, 620], [.5, 160]], dur: .55, vol: .75, att: .01, vib: { rate: 14, depth: 40 } });
  }
  function twinkle() {
    [1318, 1760, 2349].forEach((f, i) => voice({ f0: f, dur: .25, vol: .3, att: .01, t: i * .09 }));
  }
  function drip() {
    voice({ pts: [[0, 1400], [.09, 500]], dur: .18, vol: .7, att: .004 });
    voice({ pts: [[0, 1100], [.09, 420]], dur: .16, vol: .22, att: .004, t: .17 });
  }
  function ribbit() {
    const lp = { type: 'lowpass', f: 700, q: 1 }, bp = { type: 'bandpass', f: 400, q: 1.2 };
    voice({ type: 'sawtooth', pts: [[0, 110], [.07, 165], [.13, 100]], dur: .14, vol: .85, att: .015, filters: [lp, bp], trem: { rate: 45, depth: .6 } });
    voice({ type: 'sawtooth', pts: [[0, 130], [.07, 190], [.13, 115]], dur: .14, vol: .85, att: .015, filters: [lp, bp], trem: { rate: 45, depth: .6 }, t: .17 });
  }
  function quack() {
    voice({ type: 'square', pts: [[0, 520], [.05, 640], [.2, 330]], dur: .22, vol: .55, att: .012, filters: [{ type: 'bandpass', f: 1100, q: 3.5 }] });
  }
  function moo() {
    voice({ type: 'sawtooth', pts: [[0, 140], [.25, 178], [.9, 92]], dur: .9, vol: .85, att: .08, vib: { rate: 5, depth: 3 }, filters: [{ type: 'lowpass', f: 1400, q: .7 }, { type: 'bandpass', f: 600, q: 1.2 }] });
  }
  function oink() {
    const f = [{ type: 'lowpass', f: 900, q: 1 }];
    voice({ type: 'sawtooth', pts: [[0, 160], [.06, 235], [.14, 130]], dur: .15, vol: .8, att: .01, filters: f, trem: { rate: 60, depth: .7 } });
    noise({ dur: .14, vol: .22, att: .01, filters: [{ type: 'bandpass', f: 450, q: 1.5 }] });
    voice({ type: 'sawtooth', pts: [[0, 140], [.06, 205], [.14, 115]], dur: .15, vol: .75, att: .01, filters: f, trem: { rate: 60, depth: .7 }, t: .19 });
    noise({ dur: .14, vol: .2, att: .01, filters: [{ type: 'bandpass', f: 400, q: 1.5 }], t: .19 });
  }
  function baa() {
    voice({ type: 'sawtooth', pts: [[0, 340], [.5, 305], [.75, 255]], dur: .75, vol: .75, att: .06, trem: { rate: 8, depth: .55 }, filters: [{ type: 'lowpass', f: 2500, q: .7 }, { type: 'bandpass', f: 1000, q: 1.5 }] });
  }
  function neigh() {
    voice({ type: 'sawtooth', pts: [[0, 600], [.12, 1100], [.3, 900], [.8, 480]], dur: .85, vol: .7, att: .04, vib: { rate: 9, depth: 25 }, filters: [{ type: 'bandpass', f: 1400, q: 1.5 }] });
  }
  function cluck() {
    [0, .14, .28].forEach((t, i) => voice({ type: 'square', pts: [[0, 500], [.04, 900], [.09, 450]], dur: .1, vol: .5 - i * .1, att: .006, filters: [{ type: 'bandpass', f: 1200, q: 3 }], t }));
  }
  function woof() {
    [0, .26].forEach((t, i) => {
      voice({ type: 'sawtooth', pts: [[0, 260], [.04, 300], [.17, 150]], dur: .2, vol: .8 - i * .15, att: .008, filters: [{ type: 'lowpass', f: 1200, q: 1 }, { type: 'bandpass', f: 700, q: 1 }], t });
      noise({ dur: .12, vol: .15, att: .005, filters: [{ type: 'bandpass', f: 900, q: 1 }], t });
    });
  }
  function meow() {
    voice({ type: 'sawtooth', pts: [[0, 500], [.14, 900], [.4, 720], [.65, 450]], dur: .65, vol: .7, att: .08, vib: { rate: 6, depth: 8 }, filters: [{ type: 'bandpass', f: 1800, f1: 900, q: 2 }] });
  }

  window.Sfx = { init, setEnabled, isOn: () => on, tone, splash, pop, boing, twinkle, drip, ribbit, quack, moo, oink, baa, neigh, cluck, woof, meow };
})();
