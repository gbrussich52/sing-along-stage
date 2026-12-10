// Claude (Opus 5.5), 2026-12-10: the sing-along melody. Turns a short note string into a soft music-box tune made with WebAudio (no audio files), so a child hears the tune, a grown-up can go hands-free, and the bouncing ball knows where each note falls. Exposed as window.Tune; works alone in any page.
(function () {
  'use strict';
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  // "C D E:2 G3 r:.5 C#5" -> [{ hz, beats }]. Octave defaults to 4, beats to 1, r is a rest.
  function parse(str) {
    return String(str || '').trim().split(/\s+/).filter(Boolean).map(tok => {
      const m = /^([A-Gr])([#b]?)(\d?)(?::(\d*\.?\d+))?$/.exec(tok);
      if (!m) throw new Error('bad note "' + tok + '"');
      const beats = m[4] ? +m[4] : 1;
      if (m[1] === 'r') return { hz: 0, beats };
      const midi = 12 * ((m[3] ? +m[3] : 4) + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
      return { hz: 440 * Math.pow(2, (midi - 69) / 12), beats };
    });
  }

  // Start times (seconds) of every note plus the total length, at a given tempo.
  function timing(notes, bpm) {
    const spb = 60 / (bpm || 100), starts = [];
    let t = 0;
    for (const n of notes) { starts.push(t); t += n.beats * spb; }
    return { starts, length: t };
  }

  // Plays notes from audio time `when` into every node in `dests`. Returns { start, length, starts, stop() }.
  function play(ctx, dests, notes, bpm, when, vol) {
    const tm = timing(notes, bpm), t0 = when === undefined ? ctx.currentTime + .03 : when;
    const bus = ctx.createGain(); bus.gain.value = vol === undefined ? .22 : vol;
    dests.forEach(d => bus.connect(d));
    const oscs = []; let stopped = false;
    notes.forEach((n, i) => {
      if (!n.hz) return;
      const s = t0 + tm.starts[i], len = Math.max(.12, n.beats * 60 / (bpm || 100)) * .95;
      [[n.hz, 'triangle', 1], [n.hz * 2, 'sine', .25]].forEach(([f, type, lvl]) => { // body plus a soft octave shimmer
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(.0001, s);
        g.gain.linearRampToValueAtTime(lvl, s + .012);
        g.gain.exponentialRampToValueAtTime(lvl * .35, s + Math.min(.25, len * .5));
        g.gain.exponentialRampToValueAtTime(.0001, s + len);
        o.connect(g); g.connect(bus); o.start(s); o.stop(s + len + .02); oscs.push(o);
      });
    });
    return {
      start: t0, length: tm.length, starts: tm.starts,
      // Fade the whole tune out over a few milliseconds, then stop every voice. A hard stop clicks in the speaker.
      stop() {
        if (stopped) return; stopped = true;
        const now = ctx.currentTime;
        try { bus.gain.cancelScheduledValues(now); bus.gain.setValueAtTime(bus.gain.value, now); bus.gain.linearRampToValueAtTime(0, now + .03); } catch (e) { /* context closed */ }
        oscs.forEach(o => { try { o.stop(now + .04); } catch (e) { /* already ended */ } });
      }
    };
  }

  const api = { parse, timing, play };
  if (typeof window !== 'undefined') window.Tune = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
