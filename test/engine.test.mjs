// Claude (Opus 5.5), 2026-12-10: the engine, attacked from both sides. The expert: hands-free sings the whole song
// in step with the tune, record plus hands-free starts by itself, the home cards paint. The vandal: bad song ids in
// the address bar, junk in saved settings, taps and toggles in the middle of a note, a slow tablet dropping frames.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bootSong, makePage, pixelStats, SONG_IDS, read } from './harness.mjs';

const lineNo = page => page.els.vs.textContent;
const atLine = page => { const m = /Line (\d+) of/.exec(lineNo(page)); return m ? +m[1] : (/Great singing/.test(page.els.cur.textContent) ? Infinity : 0); };
const click = (page, id) => page.els[id].fire('click');
// Spy on every tune the engine starts, so a test can tell the melody apart from the sound effects.
function spyTunes(page) {
  const T = page.ctx.Tune, real = T.play, plays = [];
  T.play = (...a) => { const h = real(...a); plays.push(h); return h; };
  return plays;
}
// Tune voices still making sound at audio time t (an oscillator counts until its stop time, plus a fade on its bus).
function tuneSounding(page, plays, t) {
  return page.audio.sources.filter(s => s.kind === 'osc' && s.isTune && s.started <= t && (s.stopped === null || s.stopped > t)).length;
}
function markTuneOscs(page) {
  const a = page.audio, orig = a.createOscillator.bind(a);
  let inTune = false; const T = page.ctx.Tune, real = T.play;
  T.play = (...args) => { inTune = true; try { return real(...args); } finally { inTune = false; } };
  a.createOscillator = () => { const o = orig(); o.isTune = inTune; return o; };
}

for (const id of SONG_IDS) {
  test(id + ': hands-free sings the whole song by itself, each line moving on when its tune ends', () => {
    const page = bootSong(id, { pixels: false, storage: { 'sas-auto': '1' } });
    page.tap(); // the first tap starts the song and the audio
    const plays = spyTunes(page);
    const n = page.ctx.SingAlong.list()[0].lines.length;
    // Re-start line 1 under the spy so every line is measured the same way.
    click(page, 'backBtn'); page.tap();
    let seen = 1, guard = 0;
    while (atLine(page) !== Infinity && guard++ < 6000) {
      const before = atLine(page), h = plays[plays.length - 1];
      page.tick(1 / 30);
      if (atLine(page) !== before) {
        const due = h.start + h.length + .45;
        assert.ok(Math.abs(page.audio.currentTime - due) < .1, id + ': line ' + before + ' moved on at ' + page.audio.currentTime.toFixed(2) + ', tune ended plus gap at ' + due.toFixed(2));
        assert.equal(atLine(page), before === n ? Infinity : before + 1, id + ': skipped a line');
        seen++;
      }
    }
    assert.equal(seen, n + 1, id + ': reached the end card through every line');
    assert.equal(plays.length, n, id + ': one tune per line');
    page.tick(5);
    assert.ok(/Great singing/.test(page.els.cur.textContent), id + ': stays on the end card');
    assert.deepEqual(page.errors, []);
  });
}

test('a slow tablet (10 frames a second) still keeps hands-free in step with the tune', () => {
  const page = bootSong('twinkle', { pixels: false, storage: { 'sas-auto': '1' } });
  page.tap(); const plays = spyTunes(page); click(page, 'backBtn'); page.tap();
  const h = plays[0], due = h.start + h.length + .45;
  while (atLine(page) === 1 && page.audio.currentTime < due + 5) page.tick(.1, 10);
  assert.equal(atLine(page), 2);
  assert.ok(page.audio.currentTime - due < .15, 'line 2 came ' + (page.audio.currentTime - due).toFixed(2) + ' s late; the voice and the words drift apart');
});

test('hands-free without the tune moves at a reading pace and still finishes', () => {
  const page = bootSong('frogs', { pixels: false, storage: { 'sas-auto': '1', 'sas-tune': '0' } });
  page.tap();
  const n = page.ctx.SingAlong.list()[0].lines.length;
  page.tick(.5); assert.equal(atLine(page), 1, 'not rushed');
  page.tick(n * 8);
  assert.ok(/Great singing/.test(page.els.cur.textContent));
  assert.equal(page.audio.sources.filter(s => s.isTune).length, 0);
});

test('a tap, Back, Start over or Tune off in the middle of a note silences the old tune within a blink, with no click', () => {
  for (const action of ['tap', 'back', 'restart', 'tuneOff', 'keyR']) {
    const page = bootSong('row', { pixels: false });
    page.tap(); markTuneOscs(page); click(page, 'backBtn'); page.tap();
    page.tick(.6); // mid-line, notes sounding
    const tA = page.audio.currentTime;
    assert.ok(tuneSounding(page, null, tA) > 0, 'the tune is playing before the ' + action);
    const old = page.audio.sources.filter(s => s.isTune);
    if (action === 'tap') page.tap(); else if (action === 'back') click(page, 'backBtn');
    else if (action === 'restart') click(page, 'restartBtn'); else if (action === 'keyR') page.key('r');
    else { page.els.tuneChk.checked = false; page.els.tuneChk.fire('change'); }
    const still = old.filter(s => s.stopped === null || s.stopped > tA + .1);
    assert.equal(still.length, 0, action + ': ' + still.length + ' old notes keep sounding');
    // A hard cut makes a click in the speaker. The tune must fade out, not just stop.
    const fades = old.map(o => [...o.outs][0]).filter(Boolean);
    const busFaded = page.audio.sources.length && fades.some(g => [...g.outs].some(b => b.gain && b.gain.events.some(e => (e[0] === 'lin' || e[0] === 'target') && e[1] === 0 && e[2] >= tA)));
    assert.ok(busFaded, action + ': the tune is cut off hard instead of faded (audible click)');
  }
});

test('with a backing track and Music on, the synth tune stays quiet and nothing doubles up', async () => {
  const page = bootSong('twinkle', { pixels: false, backingTrack: true });
  await page.settle(); page.tick(.1);
  assert.equal(page.els.musicWrap.hidden, false, 'Music switch shown');
  const plays = spyTunes(page); page.tap(); page.tick(1);
  assert.equal(plays.length, 0, 'synth tune played over the backing track');
  page.els.musicChk.checked = false; page.els.musicChk.fire('change'); page.tap(); page.tick(.2);
  assert.equal(plays.length, 1, 'with Music off, the tune comes back');
});

test('Record with hands-free on: the song starts by itself after a short count-in', async () => {
  const page = bootSong('spider', { pixels: false, devices: true, storage: { 'sas-auto': '1' } });
  click(page, 'rec'); await page.settle();
  assert.ok(page.recorder && page.recorder.state === 'recording', 'recording started');
  assert.match(page.msg(), /starts by itself/i);
  page.tick(1); assert.equal(atLine(page), 0, 'waits for the count-in');
  page.tick(.4); assert.equal(atLine(page), 1, 'then line 1 starts by itself');
  click(page, 'rec'); await page.settle();
  assert.equal(page.recorder.state, 'inactive');
  assert.deepEqual(page.errors, []);
});

test('double-clicking Record does not start two recordings', async () => {
  const page = bootSong('spider', { pixels: false, devices: true });
  let made = 0; const R = page.ctx.MediaRecorder; page.ctx.MediaRecorder = class extends R { constructor(...a) { super(...a); made++; } };
  click(page, 'rec'); click(page, 'rec'); click(page, 'rec'); await page.settle();
  assert.ok(made <= 1, made + ' recorders were made from a triple click');
});

test('the address bar cannot load anything but a song file', () => {
  const bad = ['', '../x', '..%2Fx', '<script>', 'FROGS', 'frogs.js', 'a/b', 'frogs?x', 'javascript:alert(1)', ' frogs', 'frogs ', 'http://evil.example/x', '\u0000', 'ｆrogs'];
  for (const b of bad) {
    const page = makePage({ pixels: false, search: '?song=' + encodeURIComponent(b) });
    for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
    page.ctx.SingAlong.load();
    assert.equal(page.redirect, 'index.html', JSON.stringify(b) + ' was not sent home');
    assert.equal(page.injected, undefined, JSON.stringify(b) + ' injected a script');
  }
  const page = makePage({ pixels: false, search: '?song=frogs&song=../evil' });
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
  page.ctx.SingAlong.load();
  assert.equal(page.injected.src, 'songs/frogs.js');
});

test('an id that looks fine but has no song file shows a plain message, and a giant id is sent home', () => {
  const page = makePage({ pixels: false, search: '?song=no-such-song' });
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
  page.ctx.SingAlong.load();
  assert.equal(page.injected.src, 'songs/no-such-song.js');
  page.injected.onerror(); page.tick(.2);
  assert.match(page.msg(), /not found/i);
  assert.deepEqual(page.errors, []);
  const big = makePage({ pixels: false, search: '?song=' + 'x'.repeat(5000) });
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) big.run(f);
  big.ctx.SingAlong.load();
  assert.equal(big.redirect, 'index.html');
});

test('junk in saved settings is ignored safely', () => {
  const junk = { 'sas-tune': 'banana', 'sas-auto': '{"x":1}', 'sas-lyrics': '', 'sas-sounds': 'NaN', 'sas-music': '<b>', 'sas-mic': 'x'.repeat(10000) };
  const page = bootSong('ducks', { pixels: false, storage: junk });
  page.tap(); page.tick(3);
  assert.equal(page.els.tuneChk.checked, true); assert.equal(page.els.autoChk.checked, false);
  assert.deepEqual(page.errors, []);
});

test('home cards: every song paints a real still picture, and a missing song is refused', () => {
  const page = makePage();
  for (const f of ['draw.js', 'engine.js', ...SONG_IDS.map(s => 'songs/' + s + '.js')]) page.run(f);
  for (const id of SONG_IDS) {
    const card = page.ctx.document.createElement('canvas'); card.width = 480; card.height = 270;
    assert.equal(page.ctx.SingAlong.preview(id, card), true, id);
    const s = pixelStats(card);
    assert.ok(s.colors > 40 && s.transparent === 0, id + ': card looks blank or broken');
  }
  assert.equal(page.ctx.SingAlong.preview('nope', page.ctx.document.createElement('canvas')), false);
  assert.deepEqual(page.errors, []);
});

test('the test rig itself: a scene that draws with NaN is caught, so passing runs mean something', () => {
  const page = makePage({ pixels: false });
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
  page.run('songs/twinkle.js', read('songs/twinkle.js').replace(/draw\(ctx, t\) \{|draw\(g0, t\) \{|draw\(c, t\) \{/, m => m + ' ctx && ctx.arc && ctx.arc(NaN, 1, 1, 0, 1);'));
  page.ctx.SingAlong.start('twinkle'); page.tick(.2);
  assert.ok(page.errors.some(e => /NaN/.test(e)), 'a NaN in a scene went unnoticed');
  assert.ok(page.els.cv.ops > 50, 'the strict canvas saw almost no drawing, so the runs are not really drawing');
});

// Claude (Opus 5.5), 2026-12-10: songs that borrow another song's scene (base: 'frogs').
test('play.html?song=frog-row loads its own file, then the pond it borrows, then plays', () => {
  const page = makePage({ pixels: false, search: '?song=frog-row' });
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
  page.ctx.SingAlong.load();
  assert.equal(page.injected.src, 'songs/frog-row.js');
  page.run('songs/frog-row.js'); page.injected.onload();
  assert.equal(page.injected.src, 'songs/frogs.js', 'the base scene was not loaded');
  page.run('songs/frogs.js'); page.injected.onload();
  assert.equal(page.injectedAll.length, 2, 'loaded more files than needed');
  page.tick(.5); page.tap(); page.tick(.5);
  assert.match(page.els.cur.textContent, /Five little frogs sat in a row/);
  assert.deepEqual(page.errors, []);
});

test('vandal ids and bases: built-in names, loops and junk never crash or hang', () => {
  // ?song=constructor used to find Object's own constructor and crash the page.
  for (const id of ['constructor', 'tostring', 'hasownproperty']) {
    const page = makePage({ pixels: false, search: '?song=' + id });
    for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
    page.ctx.SingAlong.load(); page.injected.onerror(); page.tick(.5);
    assert.match(page.els.msg.textContent, /not found/, id);
    assert.deepEqual(page.errors, [], id);
  }
  const page = makePage({ pixels: false, search: '?song=loop-a' });
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
  const S = page.ctx.SingAlong, draw = () => {};
  for (const base of ['../x', 'FROGS', {}, 7, '', 'a'.repeat(41)]) S.register({ id: 'bad-base', base, title: 'x', lines: [{ text: 'x' }], draw });
  S.register({ id: 'self', base: 'self', title: 'x', lines: [{ text: 'x' }], draw });
  S.register({ id: 'loop-a', base: 'loop-b' }); S.register({ id: 'loop-b', base: 'loop-a' });
  assert.equal(S.list().length, 0, 'a song with a bad or missing base slipped in');
  S.load();
  for (let k = 0; k < 20 && page.injected.onload; k++) { const s = page.injected; s.onload = null; s.onerror(); }
  assert.ok(page.injectedAll.length <= 5, 'a base loop kept loading files: ' + page.injectedAll.length);
  page.tick(.5);
  assert.match(page.els.msg.textContent, /not set up correctly|not found/);
  assert.deepEqual(page.errors, []);
});

test('going back tells the scene which line it left, so a jump can be undone', () => {
  const page = makePage({ pixels: false, search: '' });
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
  const calls = [];
  page.ctx.SingAlong.register({ id: 'probe', title: 'Probe', lines: [{ text: 'a' }, { text: 'b', cue: 'jump' }, { text: 'c' }], draw() {}, onLine: (i, l, d, left) => calls.push([i, d, left && left.text]) });
  page.ctx.SingAlong.start('probe'); page.tick(.1);
  page.tap(); page.tap(); page.tap(); click(page, 'backBtn'); click(page, 'backBtn');
  assert.deepEqual(calls, [[0, 1, null], [1, 1, 'a'], [2, 1, 'b'], [1, -1, 'c'], [0, -1, 'b']]);
});

test('a song file cannot use base to make the player load a file outside songs/', () => {
  for (const base of ['../evil', '//evil.example/x', 'x.js?', 'A']) {
    const page = makePage({ pixels: false, search: '?song=sneaky' });
    for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
    page.ctx.SingAlong.load();
    page.ctx.SingAlong.register({ id: 'sneaky', base, title: 'x', lines: [{ text: 'x' }], draw() {} });
    page.injected.onload(); page.tick(.5);
    assert.deepEqual(page.injectedAll.map(s => s.src), ['songs/sneaky.js'], JSON.stringify(base));
    assert.match(page.els.msg.textContent, /not set up correctly/);
    assert.deepEqual(page.errors, []);
  }
});
