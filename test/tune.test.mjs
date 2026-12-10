// Claude (Opus 5.5), 2026-12-10: tries to break tune.js: bad notes must be refused loudly, pitches must be exact,
// and every tune in every song must be singable by a small child.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { makePage, SONG_IDS } from './harness.mjs';

const Tune = createRequire(import.meta.url)('../tune.js');

test('pitches are exact', () => {
  const [a4, c4, cs5, bb3] = Tune.parse('A4 C C#5 Bb3');
  assert.equal(a4.hz, 440);
  assert.ok(Math.abs(c4.hz - 261.6256) < 1e-3, 'C defaults to octave 4');
  assert.ok(Math.abs(cs5.hz - 554.3653) < 1e-3);
  assert.ok(Math.abs(bb3.hz - 233.0819) < 1e-3);
});

test('beats and rests', () => {
  const n = Tune.parse('C:2 r:.5 D:1.5 E');
  assert.deepEqual(n.map(x => x.beats), [2, .5, 1.5, 1]);
  assert.equal(n[1].hz, 0);
  const tm = Tune.timing(n, 120);
  assert.deepEqual(tm.starts, [0, 1, 1.25, 2]);
  assert.equal(tm.length, 2.5);
});

test('garbage is refused, never silently played', () => {
  for (const bad of ['H4', 'C:', 'C::2', 'c4', 'C4:-1', 'C44', 'Cx', 'C:2a', 'R', '4C', 'C,D']) {
    assert.throws(() => Tune.parse(bad), /bad note/, bad);
  }
  assert.deepEqual(Tune.parse(''), []);
  assert.deepEqual(Tune.parse('   '), []);
  assert.deepEqual(Tune.parse(undefined), []);
});

test('play schedules every note inside the line and stops cleanly', () => {
  const page = makePage(); page.run('tune.js');
  const A = new page.ctx.AudioContext(); A.currentTime = 5;
  const notes = Tune.parse('C D r E:2'), out = A.createGain();
  const p = page.ctx.Tune.play(A, [A.destination, out], notes, 60);
  assert.equal(p.length, 5);
  assert.ok(p.start >= 5 && p.start < 5.1);
  const oscs = A.sources.filter(s => s.kind === 'osc');
  assert.equal(oscs.length, 6, 'three sounding notes, two voices each, the rest makes no sound');
  for (const o of oscs) assert.ok(o.started >= p.start && o.started < p.start + p.length, 'note starts inside the line');
  for (const o of oscs) assert.ok(o.stopped <= p.start + p.length + .05, 'note ends inside the line');
  p.stop(); p.stop(); // stopping twice must be harmless
});

// Load every song with a stub register so we can read its data.
function songDefs() {
  const page = makePage(), defs = {};
  page.ctx.SingAlong = { register: d => { defs[d.id] = d; }, start() {} };
  for (const id of SONG_IDS) page.run('songs/' + id + '.js');
  return defs;
}

test('every line of every song has a tune a small child can sing', () => {
  const defs = songDefs();
  assert.deepEqual(Object.keys(defs).sort(), SONG_IDS);
  for (const [id, d] of Object.entries(defs)) {
    assert.ok(d.bpm >= 60 && d.bpm <= 200, id + ' tempo ' + d.bpm);
    if (d.tunes) for (const cue of Object.keys(d.tunes)) assert.ok(d.lines.some(l => l.cue === cue), id + ': tune "' + cue + '" is used by no line');
    d.lines.forEach((l, i) => {
      const src = l.tune || (d.tunes && d.tunes[l.cue]);
      assert.ok(src, `${id} line ${i + 1} "${l.text}" has no tune`);
      const notes = Tune.parse(src), sung = notes.filter(n => n.hz);
      assert.ok(sung.length >= 3, `${id} line ${i + 1} has only ${sung.length} notes`);
      for (const n of sung) assert.ok(n.hz >= 190 && n.hz <= 600, `${id} line ${i + 1}: ${n.hz.toFixed(0)} Hz is outside a child's range (about G3 to D5)`);
      const secs = Tune.timing(notes, d.bpm).length;
      assert.ok(secs >= 1 && secs <= 6, `${id} line ${i + 1} lasts ${secs.toFixed(2)} s`);
      // Notes should roughly match the syllables, so the bouncing ball lands near each word.
      const words = l.text.replace(/\*/g, '').split(/\s+/).length;
      assert.ok(sung.length >= words - 1, `${id} line ${i + 1}: ${sung.length} notes for ${words} words`);
    });
  }
});
