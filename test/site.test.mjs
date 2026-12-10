// Claude (Opus 5.5), 2026-12-10: the site as a whole. Every song is reachable, every link lands somewhere real, the
// pages load scripts in the order they need, and the README's promises (privacy, network) match what the code does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SONG_IDS, read, makePage, baseOf } from './harness.mjs';

const scripts = html => [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const appFiles = () => [...fs.readdirSync(ROOT).filter(f => /\.(html|css|js)$/.test(f)), ...SONG_IDS.map(s => 'songs/' + s + '.js')];

test('every song file is on the home page, and every home page script exists', () => {
  const list = scripts(read('index.html'));
  for (const id of SONG_IDS) assert.ok(list.includes('songs/' + id + '.js'), id + ' is missing from index.html');
  for (const src of list) assert.ok(fs.existsSync(path.join(ROOT, src)), src + ' does not exist');
  assert.ok(list.indexOf('engine.js') < list.findIndex(s => s.startsWith('songs/')), 'songs load before the engine');
});

test('each song registers under its own file name, with a title, lines and a picture', () => {
  for (const id of SONG_IDS) {
    const page = makePage({ pixels: false });
    page.run('draw.js'); page.run('engine.js');
    const base = baseOf(id);
    if (base) page.run('songs/' + base + '.js');
    page.run('songs/' + id + '.js');
    const all = page.ctx.SingAlong.list(), song = all.find(s => s.id === id);
    assert.equal(all.length, base ? 2 : 1, id + ' should register exactly one song');
    assert.equal(song.id, id, 'songs/' + id + '.js registers "' + song.id + '"');
    assert.ok(song.title && song.lines.length && typeof song.draw === 'function', id);
    assert.match(read('songs/' + id + '.js').slice(0, 300), /^\/\/ Claude|^\/\*|^\/\//, id + ' has no attribution comment at the top');
  }
});

test('the home page builds one working card per song', () => {
  const page = makePage();
  page.ctx.document.body.insertAdjacentHTML('beforeend', '<div id="grid"></div>');
  for (const src of scripts(read('index.html'))) page.run(src);
  page.run('index-inline', /<script>\n([\s\S]*?)<\/script>/.exec(read('index.html'))[1]);
  page.flushTimers();
  const cards = page.els.grid.children || [];
  assert.equal(cards.length, SONG_IDS.length);
  for (const a of cards) assert.match(a.href, /^play\.html\?song=[a-z0-9-]+$/);
  assert.deepEqual(page.errors, []);
});

test('old song pages redirect to a song that exists', () => {
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.html') && !['index.html', 'play.html'].includes(f))) {
    const m = /url=play\.html\?song=([a-z0-9-]+)"/.exec(read(f));
    assert.ok(m, f + ' is not a redirect');
    assert.ok(SONG_IDS.includes(m[1]), f + ' points to a song that does not exist: ' + m[1]);
    assert.ok(read(f).includes('<a href="play.html?song=' + m[1] + '"'), f + ' has no fallback link');
  }
});

test('play.html loads the helpers before the engine and nothing else', () => {
  assert.deepEqual(scripts(read('play.html')), ['draw.js', 'sfx.js', 'tune.js', 'engine.js']);
});

test('the privacy promises hold: no outside addresses in any app file, no camera', () => {
  for (const f of appFiles()) {
    const code = read(f).replace(/\/\/.*$|<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//gm, '');
    assert.doesNotMatch(code, /https?:\/\/|\/\/[a-z0-9.-]+\.[a-z]{2,}\//i, f + ' reaches outside the site');
    assert.doesNotMatch(code, /video\s*:\s*true|getDisplayMedia|XMLHttpRequest|sendBeacon|WebSocket|navigator\.geolocation/, f + ' uses something the README says it never does');
  }
});

test('the README tells the truth about network requests', () => {
  const readme = read('README.md'), usesFetch = appFiles().some(f => /\bfetch\(/.test(read(f)));
  if (usesFetch) assert.doesNotMatch(readme, /no network requests|no `fetch`/i, 'README says no network while the code fetches');
  for (const m of read('engine.js').matchAll(/fetch\(([^,)]+)/g)) assert.match(m[1], /^src$/, 'a new fetch appeared: check it and update the README');
});

test('both frog songs are here: the speckled one, and our own words and tune on the same pond', () => {
  const page = makePage({ pixels: false });
  for (const f of ['draw.js', 'engine.js', 'songs/frog-row.js', 'songs/frogs.js']) page.run(f); // variant first on purpose
  const by = Object.fromEntries(page.ctx.SingAlong.list().map(s => [s.id, s]));
  assert.match(by.frogs.title, /speckled/i);
  const row = by['frog-row'], words = row.lines.map(l => l.text).join(' ') + ' ' + row.title;
  assert.doesNotMatch(words, /speckled|delicious|bugs|log|pool|nice and cool|glub/i, 'the original version borrowed words from the old rhyme');
  assert.equal(row.draw, by.frogs.draw, 'the original version should reuse the pond scene, not a copy of it');
  assert.equal(row.lines.length, by.frogs.lines.length);
  row.lines.forEach((l, i) => assert.equal(l.cue, by.frogs.lines[i].cue, 'line ' + (i + 1) + ': cues must match the scene'));
  const tunes = d => d.lines.map(l => l.tune).join('|');
  assert.notEqual(tunes(row), tunes(by.frogs), 'the original version needs its own melody');
  assert.ok(row.lines.every(l => l.tune && !by.frogs.lines.some(o => o.tune === l.tune)), 'no line may reuse a speckled melody line');
  assert.deepEqual(page.errors, []);
});
