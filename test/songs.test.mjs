// Claude (Opus 5.5), 2026-12-10: tries to break every song scene the way a toddler and a tired parent would:
// straight through, all the way back, random mashing of next, back, action and restart, and very long idle stretches.
// The logic runs use a strict canvas at 30 frames a second that throws on any NaN, Infinity or call a browser would
// refuse. The picture run uses real pixels at a lower frame rate and fails on a blank, broken or see-through frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bootSong, pixelStats, seededRandom, SONG_IDS } from './harness.mjs';

const click = (page, id) => page.els[id].fire('click');
const lineNo = page => page.els.vs.textContent;
const clean = (page, id) => {
  assert.deepEqual(page.errors, [], id + ': console errors');
  assert.doesNotMatch(page.msg(), /problem/i, id + ': error message on screen');
};

for (const id of SONG_IDS) {
  test(id + ': an expert sings it straight through and all the way back', () => {
    const page = bootSong(id, { pixels: false, storage: { 'sas-tune': '0' } });
    const n = page.ctx.SingAlong.list()[0].lines.length;
    assert.match(page.els.cur.textContent, /\w/, 'title card shows the title');
    for (let i = 1; i <= n; i++) {
      page.tap(); page.tick(1.5);
      assert.equal(lineNo(page), 'Line ' + i + ' of ' + n, id + ': tap ' + i + ' lands on the right line');
      assert.ok(page.els.cur.textContent.length > 0, id + ': line ' + i + ' shows words');
    }
    page.tap(); page.tick(2);
    assert.match(page.els.cur.textContent, /Great singing/, id + ': end card');
    page.tap(); page.tap(); page.tick(1); // tapping past the end must not crash or wrap
    for (let i = n; i >= 1; i--) { click(page, 'backBtn'); page.tick(.3); assert.equal(lineNo(page), 'Line ' + i + ' of ' + n, id + ': back to line ' + i); }
    click(page, 'backBtn'); page.tick(.3);
    click(page, 'backBtn'); click(page, 'backBtn'); page.tick(3); // backing past the start
    assert.equal(page.els.vs.textContent, '', id + ': back at the title card');
    page.tap(); page.tick(1);
    assert.equal(lineNo(page), 'Line 1 of ' + n, id + ': and it starts again');
    clean(page, id);
  });

  test(id + ': every frame is a real picture (real pixels)', () => {
    const page = bootSong(id, { storage: { 'sas-tune': '0' } });
    const n = page.ctx.SingAlong.list()[0].lines.length;
    const looks = [pixelStats(page.els.cv)];
    for (let i = 0; i <= n; i++) { page.tap(); page.tick(1.2, 5); looks.push(pixelStats(page.els.cv)); }
    looks.forEach((s, i) => {
      assert.ok(s.colors > 25, id + ': frame ' + i + ' looks blank (' + s.colors + ' colors)');
      assert.equal(s.transparent, 0, id + ': frame ' + i + ' has holes in it');
    });
    const sums = new Set(looks.map(s => s.sum));
    assert.ok(sums.size > n / 2, id + ': the picture barely changes from line to line (' + sums.size + ' distinct of ' + looks.length + ')');
    clean(page, id);
  });

  test(id + ': a toddler mashes 600 random buttons, then walks away for a minute', () => {
    const page = bootSong(id, { pixels: false, seed: 7 });
    const r = seededRandom(id.length * 9973 + 1);
    const keys = ['r', 'R', 'l', 't', 'a', 'A', 'j', 'm', 'f', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', 'Escape', 'x', '1'];
    for (let k = 0; k < 600; k++) {
      const x = r();
      if (x < .40) page.tap(); else if (x < .60) click(page, 'backBtn'); else if (x < .72) click(page, 'actBtn');
      else if (x < .82) click(page, 'nextBtn'); else if (x < .86) click(page, 'restartBtn');
      else if (x < .9) { const c = page.els[['tuneChk', 'autoChk', 'lyricsChk', 'soundsChk', 'musicChk'][(r() * 5) | 0]]; c.checked = !c.checked; c.fire('change'); }
      else if (x < .92) click(page, ['prompter', 'micBtn', 'rec'][(r() * 3) | 0]);
      else page.key(keys[(r() * keys.length) | 0]);
      page.tick(r() < .2 ? 0 : r() * .6); // sometimes several presses inside one frame
    }
    page.tick(60); // a long idle stretch at the end, with hands-free maybe on
    clean(page, id);
  });
}
