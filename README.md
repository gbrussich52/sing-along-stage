<!-- Claude (Sonnet subagent, directed by Fable 5.2), 2026-11-14: project README and the song module guide for Sing-Along Stage contributors. Updated by Claude (Opus 5.5), 2026-12-10: the tune, hands-free mode, the one player page, tests, a corrected network line, and songs that borrow a scene. -->
# Sing-Along Stage

Kids' sing-along pages. A child sings a nursery rhyme into the computer microphone while a cartoon scene plays. The page records the scene and the voice into one video file.

- Static files only. No build step and no dependencies. The only request the page makes is to its own folder, to see if a song has an optional backing track (`audio/<song>.mp3`). Nothing goes to any other site.
- No camera. The child is never on video.
- Everything stays on your computer. Nothing is uploaded.
- Best for ages 2 to 5, with a grown-up at the keyboard.

## How to use

1. Open `index.html` in Chrome (double-click it, or use the GitHub Pages address). Pick a song.
2. Press **Turn on microphone** and allow it. Ask your child to say hello and watch the green level bar move.
3. Press **Record**. Tap the cartoon (or press Space) to show the next line while your child sings. Each line plays its tune with a bouncing ball over the words, so your child hears how it goes.
   Or tick **Hands-free** before you press Record: the song starts by itself a moment after recording begins, and each line moves on when its tune ends. Your hands stay free to clap along.
4. After the last line the page says "The end. Great singing!" Press **Stop**.
5. The video saves to your Downloads folder as `<song>-YYYYMMDD-HHMMSS.mp4` (or `.webm`). Use **Save again** for another copy. You can record as many takes as you like.

Keep the tab in front while recording. Chrome slows down hidden tabs.

Tip: the cartoon has short sound effects (splashes, animal sounds) and they are recorded into the video. If your speakers are loud, the microphone can also pick them up a second time. Turn the speaker volume down, use headphones, or untick **Sounds**.

## Keys

| Key | What it does |
|---|---|
| Space or Right arrow | Next line (also click or tap the cartoon) |
| Left arrow | Back one line |
| J | The song's special move (for the frogs: the next frog jumps) |
| R | Start the song over (also the **Start over** button). A recording in progress keeps going. |
| T | Tune on or off (the melody under each line) |
| A | Hands-free on or off |
| M | Backing track on or off, when the song has one |
| L | Show or hide the lyrics in the video |
| F | Full screen |

The control bar also has a **Home** link, Back, Next line, Action and Start over buttons, and **Lyrics in video**, **Sounds**, **Tune** and **Hands-free** checkboxes. The checkboxes are remembered.

Lyrics are drawn into the picture, so they appear in the saved video and a child can read along. With **Lyrics in video** off, the current and next line show in a strip under the picture instead.

## Privacy

All of it runs in your browser. The microphone is used for the level meter and the recording. There is no camera code, no upload, no analytics, and no outside fonts or images. Settings (chosen microphone, the checkboxes) are stored in your browser only.

## Files

| File | Job |
|---|---|
| `index.html` | Song picker home page. The cards are live still frames painted by each song's own scene. |
| `play.html` | The one player page: `play.html?song=frogs` loads `songs/frogs.js` and starts it |
| `<song>.html` | One-line redirects to `play.html?song=<song>`, so old links and bookmarks still work |
| `tune.js` | The melody player (`window.Tune`): note strings in, a soft music-box tune out, plus note timing for the bouncing ball |
| `engine.js`, `engine.css` | Canvas loop, lyric band, microphone, recording, controls |
| `draw.js` | Shared drawing helpers (`window.Draw`) so every song has the same picture-book look |
| `sfx.js` | Short synthesized sound effects (`window.Sfx`) |
| `songs/<song>.js` | One song module each |

Scripts are plain `<script>` tags (no modules), so everything works from `file://` and from GitHub Pages. The one `fetch` is the backing track check above; from `file://` it quietly finds nothing.

## Add a song

1. Write `songs/<id>.js` (see below). Start the file with an attribution comment.
2. Add one line to `index.html`: `<script src="songs/<id>.js"></script>` next to the others. The card draws itself from your scene.
3. Run `npm test`. The tests play your song straight through, mash every button 600 times, check every tune and check every frame.

Open it at `play.html?song=<id>`.

### The song module

```js
SingAlong.register({
  id: 'frogs',                    // lowercase letters, numbers, dashes. Used for filenames.
  title: 'Five Little Speckled Frogs',
  theme: { band: '#fff8e7', ink: '#2b3a2e', accent: '#2e9e4f' }, // lyric band colors
  bpm: 126,                       // tune speed, beats per minute
  tunes: { verse: 'G3 C C C D E:2' }, // melody per cue (or put tune: '...' on a line)
  lines: [ { text: 'Five little *speckled* frogs', cue: 'verse' }, /* ... */ ],
      // text: words wrapped in *asterisks* are "learning words" drawn in the accent color
      // cue: optional free string the scene reacts to in onLine
  init(api) {},                   // once; api = { W:1920, H:1080, SAFE_H:850, Draw, rand, Sfx }
  reset() {},                     // back to the start state
  onLine(i, line, dir) {},        // line i became current; dir = +1 forward, -1 back (undo scene state when going back)
  action() {},                    // J key / Action button: the song's manual special move
  update(dt, t) {},               // seconds
  draw(ctx, t) {}                 // paint the full 1920x1080 scene every frame
});
```

`play.html` starts the song for you, so a song file does not call `SingAlong.start`.

Required: `id`, `title`, `lines` and `draw`. Everything else is optional.

**Tunes.** A tune is a string of notes: `C D E:2 G3 r:.5 C#5`. A letter A to G, then an optional `#` or `b`, then an optional octave (default 4, so `C` is middle C), then an optional `:beats` (default 1). `r` is a rest. A line uses `line.tune` if it has one, otherwise `tunes[line.cue]`. A line with no tune is simply silent, and hands-free gives it a reading pace instead. A bad note shows in the console with its line number, and that line stays silent. Optional extra: `actionLabel: 'Jump a frog'` sets the text of the Action button (the button is hidden when there is no `action`).

Rules of the road:

- **Canvas.** Paint the whole 1920 by 1080 canvas every frame. Keep important action above `api.SAFE_H` (850). The lyric band covers roughly y 860 to 1050.
- **Lyrics.** The engine draws them. Do not draw lyrics in your scene.
- **Order of events.** Before the first tap the band shows the title and "Tap to start" and your scene sits in its start state. Tap number one calls `onLine(0, ...)`. After the last line one more tap shows "The end. Great singing!" and calls `onLine(lines.length, { text: 'The end. Great singing!', cue: 'end' }, +1)`. Run your celebration on `cue === 'end'`.
- **Going back.** `onLine(i, line, -1, left)` means you stepped back, and `left` is the line you just left (`null` when you left the end card). Undo anything that line started. Going forward, `left` is the line before, or `null` from the title card.
- **Borrow a scene.** A new version of a song can reuse another song's whole scene: `SingAlong.register({ id: 'frog-row', base: 'frogs', title: '...', lines: [...] })`. It gets everything from the base and replaces only what it names. Keep the same cues on the same lines so the scene's moves still line up. The player loads the base file by itself. See `songs/frog-row.js`.
- **Reset.** `reset()` runs after `init`, when the R key is pressed, and when the child steps back to the title card.
- **Time.** `t` is seconds since the page started and never resets. `dt` is capped at 0.05 seconds.
- **Errors.** Every call into your module is wrapped. If it throws, the control bar shows a plain message and recording continues. Fix the error, do not rely on this.
- **Cache static art.** Paint backgrounds once with `Draw.cache(w, h, fn)` and draw the result with `drawImage`.
- **Shape of a song.** See `songs/frogs.js` for a full example.

Minimal example:

```js
SingAlong.register({
  id: 'twinkle',
  title: 'Twinkle, Twinkle, Little Star',
  theme: { band: '#f3f0ff', ink: '#25295c', accent: '#d9822b' },
  lines: [{ text: 'Twinkle, twinkle, little *star*' }, { text: 'How I wonder what you *are*' }],
  init(api) { this.D = api.Draw; this.Sfx = api.Sfx; },
  reset() { this.pulse = 0; },
  onLine(i, line, dir) { if (dir > 0) { this.pulse = 1; this.Sfx.twinkle(); } },
  update(dt, t) { this.pulse = Math.max(0, this.pulse - dt); },
  draw(ctx, t) {
    const D = this.D;
    D.sky(ctx, true); D.stars(ctx, t); D.moon(ctx, t);
    ctx.fillStyle = '#ffd95a'; D.star(ctx, 960, 400, 120 + 40 * this.pulse, t * .3, 5, .45);
  }
});
```

### `Draw` helpers (`window.Draw`, also `api.Draw`)

| Group | Functions |
|---|---|
| Math | `clamp(v,a,b)`, `lerp(a,b,t)`, `TAU` |
| Easing (t from 0 to 1) | `easeInOut`, `easeIn`, `easeOut`, `easeOutCubic`, `easeInOutCubic`, `easeOutBack`, `easeInBack`, `easeOutElastic`, `easeOutBounce` |
| Random | `seeded(seed)` returns a function giving 0 to 1, same every run. `rand()`, `rand(b)`, `rand(a,b)` (also `api.rand`). |
| Shapes | `roundRect(ctx,x,y,w,h,r)` (adds to the current path, no `beginPath`), `star(ctx,x,y,r,rot,points=4,inner=.35)` (fills, set `fillStyle` first), `twinkle(ctx,x,y,r,t,phase)` |
| Caching | `cache(w,h,fn)` returns an offscreen canvas painted once by `fn(ctx)` |
| Sky | `sky(ctx,night)` fills the canvas. `stars(ctx,t,n)`, `sun(ctx,t,x,y)`, `moon(ctx,t,x,y,r)` |
| Clouds | `makeClouds(list?)`, `updateClouds(list,dt)`, `drawClouds(ctx,list,night)`, `cloud(ctx,c,night)` |
| Land and water | `hills(ctx,night)` (three layers and trees), `hill(...)`, `water(ctx,t,{top:640,night})` |
| Splashes | `fx = makeSplashes()` then `fx.splash(x,y)`, `fx.ring(x,y,delay,scale)`, `fx.update(dt)`, `fx.drawRings(ctx)` (under characters), `fx.drawDrops(ctx)` (over characters), `fx.clear()` |
| Confetti | `c = makeConfetti()` then `c.spawn(n)`, `c.update(dt,t)`, `c.draw(ctx)`, `c.clear()` |

### Sound effects (`window.Sfx`, also `api.Sfx`)

All effects are made with WebAudio, with no audio files. Each lasts under one second and plays softly (master gain 0.35). The melody comes from `tune.js`, and an optional backing track from `audio/<song>.mp3` (when it plays, the synth tune stays quiet).

`Sfx.splash()`, `Sfx.pop()`, `Sfx.boing()`, `Sfx.twinkle()`, `Sfx.drip()`, `Sfx.ribbit()`, `Sfx.quack()`, `Sfx.moo()`, `Sfx.oink()`, `Sfx.baa()`, `Sfx.neigh()`, `Sfx.cluck()`, `Sfx.woof()`, `Sfx.meow()`, and the generic `Sfx.tone(freq, dur, type)` (`type` is a WebAudio oscillator type, default `'sine'`).

- Safe to call at any time. Before the first click or key press there is no audio context yet, and the calls do nothing. They also do nothing when the **Sounds** box is off.
- Effects go to the speakers and into the recording. The microphone goes only into the recording, never to the speakers.
- `Sfx.init` and `Sfx.setEnabled` belong to the engine. Do not call them.

## Tests

`npm install` once, then `npm test`. Node 22 or newer. The tests run the real app files in a fake browser:

- Every song is sung straight through and all the way back, line by line.
- Every song gets 600 random button presses, key presses and switch flips, then a minute alone. A strict canvas fails the run on any NaN, Infinity or call a browser would refuse, because a browser just skips those and a character silently vanishes.
- Every song is drawn with real pixels and fails on a blank, see-through or frozen frame.
- Hands-free is timed against the tune, also on a slow tablet. Stopping a tune must fade it, not click.
- Bad song ids in the address bar, junk in saved settings, a triple click on Record.
- A song that borrows a scene loads its base, and a bad base (a path, a loop, junk) never loads a file outside `songs/`.
- The site itself: every song is on the home page, every link goes somewhere real, and this README tells the truth about network use.

## License

MIT. See `LICENSE`.
