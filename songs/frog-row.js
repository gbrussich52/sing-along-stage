// Claude (Opus 5.5), 2026-12-10: Five Little Frogs in a Row. Original words and an original tune, written for
// Sing-Along Stage, so this version is ours to share anywhere. It borrows the frog pond scene from songs/frogs.js
// (base: 'frogs') and brings only its own lyrics and melody: the same counting-down frog game, none of the old text.
(function () {
  'use strict';
  const NW = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
  // Six lines a verse, like the speckled version, so the scene's cues line up: 'yum' is line 3, 'jump' is line 4.
  function verse(n) {
    const rest = n - 1;
    const last = rest === 0
      ? { text: 'Now all the frogs are in the *pond*. Splish! Splash!', tune: 'C C E G G A G E:2 D C:2' }
      : { text: `${NW[rest]} little ${rest === 1 ? 'frog is' : 'frogs are'} left to *sing*. Ribbit! Ribbit!`, tune: 'C:.5 C:.5 E G G A G E:2 D:.5 D:.5 G3:.5 C:1.5' };
    return [
      { text: n === 1 ? 'One little frog sat all *alone*' : `${NW[n]} little frogs sat in a *row*`, tune: 'C E E G E:2 D E C:2' },
      { text: 'Watching the water *flow*', tune: 'D D F A G E:3' },
      { text: 'Zip went a tongue and they caught a *fly*. Yum! Yum!', cue: 'yum', tune: 'G:.5 G:.5 A G:.5 F:.5 E D:.5 E:.5 C:2 G3 G3:2' },
      { text: 'One took a great big *hop*', cue: 'jump', tune: 'E E D C D G:2' },
      { text: 'Into the pond, ker-*plop*!', tune: 'A A G E D C:2' },
      last
    ];
  }
  SingAlong.register({
    id: 'frog-row',
    base: 'frogs',
    title: 'Five Little Frogs in a Row',
    bpm: 120,
    lines: [5, 4, 3, 2, 1].flatMap(verse)
  });
})();
