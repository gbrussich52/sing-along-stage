// Claude (Opus 5.5), 2026-12-10: a fake browser for the tests. Real canvas pixels (node-canvas), a fake but strict
// WebAudio graph with a clock the test moves by hand, a fake DOM just big enough for engine.js, and a seeded Math.random.
// Each call to makePage() is a fresh, isolated page, so one test can never leak state into another.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
// Real canvas pixels come from node-canvas (Cairo). An earlier version used @napi-rs/canvas, but its drawImage(canvas)
// leaked a full bitmap per call and its drawCanvas recorder grew without limit, which killed the suite at about 12 GB.
import canvasPkg from 'canvas';
const { createCanvas } = canvasPkg;

// A strict stand-in for a 2D canvas, for the long fuzz runs where real pixels would take hours. It paints nothing but
// it checks every call the way a careful browser engineer would. A browser silently skips a drawing call that gets
// NaN or Infinity, so a scene with a NaN would show a character that just vanishes. Here that throws instead, and so
// do the calls a real browser throws on (negative arc radius, a color stop outside 0 to 1, a zero-size image).
const CTX_METHODS = ['beginPath', 'closePath', 'fill', 'stroke', 'clip', 'save', 'restore', 'moveTo', 'lineTo', 'arc', 'arcTo',
  'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'translate', 'rotate', 'scale', 'setTransform', 'transform',
  'resetTransform', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'setLineDash', 'drawImage', 'putImageData'];
const NUM_PROPS = ['lineWidth', 'globalAlpha', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'miterLimit', 'lineDashOffset'];
const COLOR_PROPS = ['fillStyle', 'strokeStyle', 'shadowColor'];
function bad(what) { const e = new Error('canvas: ' + what); e.name = 'StrictCanvasError'; throw e; }
function checkNums(name, args) {
  args.forEach((a, i) => { if (typeof a === 'number' && !Number.isFinite(a)) bad(name + ' argument ' + i + ' is ' + a); });
}
function checkColor(prop, v) {
  if (typeof v === 'string' && /NaN|undefined|Infinity|null/.test(v)) bad(prop + ' = "' + v + '"');
  if (v === undefined || v === null || (typeof v === 'number')) bad(prop + ' = ' + v);
}
function gradient(name, args) {
  checkNums(name, args);
  if (name === 'createRadialGradient' && (args[2] < 0 || args[5] < 0)) bad(name + ' with a negative radius');
  return { addColorStop(o, col) { if (!(o >= 0 && o <= 1)) bad('addColorStop offset ' + o); checkColor('color stop', col); } };
}
export function strictCanvas(w, h) {
  const cv = { width: w, height: h, ops: 0, strict: true };
  const state = { font: '10px sans-serif' };
  const ctx = { canvas: cv };
  for (const m of CTX_METHODS) ctx[m] = (...args) => {
    cv.ops++;
    if (m === 'drawImage') {
      const src = args[0];
      if (!src || !(src.width > 0 && src.height > 0)) bad('drawImage from an empty or missing source');
      checkNums(m, args.slice(1));
      return;
    }
    if (m === 'setLineDash') { if (!Array.isArray(args[0])) bad('setLineDash needs an array'); checkNums(m, args[0]); return; }
    if (m === 'fillText' || m === 'strokeText') { if (typeof args[0] !== 'string' && typeof args[0] !== 'number') bad(m + ' text is ' + args[0]); if (/undefined|NaN/.test(String(args[0]))) bad(m + ' draws "' + args[0] + '"'); checkNums(m, args.slice(1)); return; }
    checkNums(m, args);
    if (m === 'arc' && args[2] < 0) bad('arc with negative radius ' + args[2]);
    if (m === 'ellipse' && (args[2] < 0 || args[3] < 0)) bad('ellipse with negative radius');
    if (m === 'arcTo' && args[4] < 0) bad('arcTo with negative radius');
  };
  ctx.createLinearGradient = (...a) => gradient('createLinearGradient', a);
  ctx.createRadialGradient = (...a) => gradient('createRadialGradient', a);
  ctx.createPattern = src => { if (!src || !(src.width > 0)) bad('createPattern from an empty source'); return {}; };
  ctx.measureText = t => ({ width: String(t).length * (parseFloat((/(\d+(?:\.\d+)?)px/.exec(state.font) || [, 10])[1]) * .55) });
  ctx.getImageData = (x, y, ww, hh) => { checkNums('getImageData', [x, y, ww, hh]); return { width: ww, height: hh, data: new Uint8ClampedArray(Math.max(0, ww * hh * 4)) }; };
  for (const p of NUM_PROPS) Object.defineProperty(ctx, p, { get: () => state[p] ?? 0, set: v => { if (typeof v !== 'number' || !Number.isFinite(v)) bad(p + ' = ' + v); state[p] = v; } });
  for (const p of COLOR_PROPS) Object.defineProperty(ctx, p, { get: () => state[p] ?? '#000', set: v => { checkColor(p, v); state[p] = v; } });
  Object.defineProperty(ctx, 'font', { get: () => state.font, set: v => { if (/undefined|NaN/.test(v)) bad('font = ' + v); state.font = v; } });
  for (const p of ['lineCap', 'lineJoin', 'textAlign', 'textBaseline', 'globalCompositeOperation', 'imageSmoothingEnabled', 'filter', 'direction', 'letterSpacing'])
    Object.defineProperty(ctx, p, { get: () => state[p], set: v => { if (v === undefined) bad(p + ' = undefined'); state[p] = v; } });
  cv.getContext = () => ctx;
  cv.captureStream = () => ({ getTracks: () => [] });
  return cv;
}

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SONG_IDS = fs.readdirSync(path.join(ROOT, 'songs')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
export const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// A WebAudio stand-in that records what was scheduled and refuses nonsense (bad times, NaN frequencies, double stops).
class Param {
  constructor(v) { this.value = v; this.events = []; }
  check(v, t) { if (!Number.isFinite(v) || !Number.isFinite(t) || t < 0) throw new Error('bad automation ' + v + ' at ' + t); }
  setValueAtTime(v, t) { this.check(v, t); this.events.push(['set', v, t]); }
  linearRampToValueAtTime(v, t) { this.check(v, t); this.events.push(['lin', v, t]); }
  exponentialRampToValueAtTime(v, t) { this.check(v, t); if (v <= 0) throw new Error('exponential ramp to ' + v); this.events.push(['exp', v, t]); }
  setTargetAtTime(v, t, k) { this.check(v, t); if (!(k > 0)) throw new Error('setTargetAtTime time constant ' + k); this.events.push(['target', v, t, k]); }
  cancelScheduledValues(t) { this.check(0, t ?? 0); this.events = this.events.filter(e => e[2] < (t ?? 0)); }
}
class Node {
  constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; this.outs = new Set(); }
  connect(d) { if (!d) throw new Error('connect to nothing'); this.outs.add(d); return d; }
  disconnect() { this.outs.clear(); }
}
export class FakeAudio {
  constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 48000; this.destination = new Node(this, 'speakers'); this.sources = []; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  createGain() { const n = new Node(this, 'gain'); n.gain = new Param(1); return n; }
  createBiquadFilter() { const n = new Node(this, 'filter'); n.frequency = new Param(350); n.Q = new Param(1); return n; }
  createAnalyser() { const n = new Node(this, 'analyser'); n.fftSize = 2048; n.getFloatTimeDomainData = a => a.fill(0); return n; }
  createMediaStreamDestination() { const n = new Node(this, 'record'); n.stream = { getAudioTracks: () => [] }; return n; }
  createMediaStreamSource() { return new Node(this, 'mic'); }
  createMediaElementSource() { return new Node(this, 'element'); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  createBufferSource() { const n = this._src('buffer'); n.buffer = null; return n; }
  createOscillator() { const n = this._src('osc'); n.frequency = new Param(440); n.type = 'sine'; return n; }
  _src(kind) {
    const n = new Node(this, kind), ctx = this; n.started = null; n.stopped = null;
    n.start = t => { if (n.started !== null) throw new Error('start called twice'); n.started = t ?? ctx.currentTime; };
    n.stop = t => { if (n.started === null) throw new Error('stop before start'); if (n.stopCalls > 1) throw new Error('InvalidStateError: stopped twice'); n.stopCalls = (n.stopCalls || 0) + 1; n.stopped = t ?? ctx.currentTime; };
    this.sources.push(n); return n;
  }
  // Every oscillator still sounding at time t (started, not yet stopped).
  soundingAt(t) { return this.sources.filter(s => s.kind === 'osc' && s.started <= t && (s.stopped === null || s.stopped > t)); }
}

function makeElement(id, page) {
  const el = {
    id, style: { setProperty() {} }, hidden: false, checked: false, disabled: false, value: '', textContent: '', className: '', tagName: 'DIV',
    clientWidth: 1280, clientHeight: 760, handlers: {},
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    addEventListener(type, fn) { (el.handlers[type] ||= []).push(fn); },
    appendChild(c) { (el.children ||= []).push(c); if (c && typeof c.textContent === 'string') el.textContent += c.textContent; return c; }, append() {}, removeAttribute() {}, setAttribute() {}, pause() {}, blur() {}, click() { page.downloads.push(el.download); },
    fire(type, extra = {}) { (el.handlers[type] || []).forEach(fn => fn(Object.assign({ currentTarget: el, target: el, preventDefault() {} }, extra))); }
  };
  return el;
}

export function makePage({ seed = 1, search = '', storage = {}, backingTrack = false, pixels = true, devices = false } = {}) {
  const els = {}, rafs = [], timers = [], page = { downloads: [], errors: [], redirect: null, audio: null, winHandlers: {} };
  const canvases = [];
  const doc = {
    readyState: 'complete', title: '', documentElement: { style: { setProperty() {} }, requestFullscreen: () => Promise.resolve() },
    body: { insertAdjacentHTML(_, html) { for (const m of html.matchAll(/id="([^"]+)"/g)) if (!els[m[1]]) els[m[1]] = m[1] === 'cv' ? canvasEl(1920, 1080, m[1]) : makeElement(m[1], page); } },
    head: { appendChild(s) { page.injected = s; (page.injectedAll ||= []).push(s); } },
    getElementById: id => els[id] || null,
    createElement(tag) { if (tag === 'canvas') return canvasEl(300, 150); const e = makeElement(null, page); e.tagName = tag.toUpperCase(); return e; },
    addEventListener() {}
  };
  function canvasEl(w, h, id) {
    // The real canvas object, with just enough element parts added, so drawImage accepts it like a browser would.
    const c = pixels ? createCanvas(w, h) : strictCanvas(w, h), el = makeElement(id, page);
    for (const k of ['id', 'style', 'hidden', 'classList', 'handlers', 'addEventListener', 'fire', 'clientWidth', 'clientHeight', 'setAttribute', 'removeAttribute']) c[k] = el[k];
    c.tagName = 'CANVAS'; c.raw = c; if (devices) c.captureStream = () => ({ getVideoTracks: () => [], getTracks: () => [] });
    canvases.push(c); return c;
  }
  const rnd = seededRandom(seed);
  const store = Object.assign({}, storage);
  const ctx = {
    console: { log() {}, warn() {}, error: (...a) => page.errors.push(a.map(String).join(' ')) },
    document: doc, navigator: { mediaDevices: undefined },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    location: { search, replace: u => { page.redirect = u; } },
    URLSearchParams, performance: { now: () => page.now },
    requestAnimationFrame: fn => rafs.push(fn),
    setTimeout: (fn, ms) => timers.push(fn), clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    addEventListener: (type, fn) => (page.winHandlers[type] ||= []).push(fn),
    AudioContext: function () { page.audio = new FakeAudio(); return page.audio; },
    fetch: () => Promise.resolve({ ok: backingTrack }),
    Audio: function (src) { this.src = src; this.play = () => Promise.resolve(); this.pause = () => {}; this.currentTime = 0; },
    Math: Object.create(Math, { random: { value: rnd } }),
    Float32Array, Promise, Error, JSON, Object, Array, String, Number, Symbol, Map, Set, Date, isFinite, parseInt, parseFloat
  };
  if (devices) {
    // A working microphone and recorder, for the record tests.
    const track = { stop() { track.stopped = true; }, getSettings: () => ({ deviceId: 'mic1' }), addEventListener() {} };
    ctx.navigator.mediaDevices = {
      getUserMedia: async () => ({ active: true, getAudioTracks: () => [track], getTracks: () => [track] }),
      enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'mic1', label: 'Built-in' }]
    };
    ctx.MediaRecorder = class { constructor(stream, opts) { this.opts = opts; page.recorder = this; this.state = 'inactive'; }
      static isTypeSupported(t) { return /webm/.test(t); }
      start() { this.state = 'recording'; } stop() { this.state = 'inactive'; this.onstop && this.onstop(); } };
    ctx.MediaStream = class { constructor(tracks) { this.tracks = tracks; } };
    ctx.Blob = class { constructor(parts, o) { this.size = parts.length; this.type = o && o.type; } };
    ctx.URL = { createObjectURL: () => 'blob:take', revokeObjectURL() {} };
    for (const c of canvases) c.captureStream = () => ({ getVideoTracks: () => [], getTracks: () => [] });
    page.captureFix = true;
  }
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  page.now = 0; page.ctx = ctx; page.els = els; page.store = store; page.canvases = canvases;
  page.run = (file, code = read(file)) => vm.runInContext(code, ctx, { filename: file });
  // Advance the page: frames at 30 fps, the audio clock in step.
  page.tick = (seconds, fps = 30) => {
    for (let k = 0; k < Math.round(seconds * fps); k++) {
      page.now += 1000 / fps; if (page.audio) page.audio.currentTime += 1 / fps;
      const fns = rafs.splice(0); fns.forEach(fn => fn(page.now));
    }
  };
  page.flushTimers = () => timers.splice(0).forEach(fn => fn());
  page.settle = async () => { for (let i = 0; i < 20; i++) await null; };
  page.tap = () => els.stage.fire('click');
  page.key = k => (page.winHandlers.keydown || []).forEach(fn => fn({ key: k, target: { tagName: 'BODY' }, preventDefault() {} }));
  page.msg = () => (els.msg ? els.msg.textContent : '');
  return page;
}

// Load the real app scripts in the same order play.html does, then start a song.
// A song that borrows a scene names it as base: 'x'. Returns that id, or ''.
export const baseOf = id => (/\bbase:\s*'([a-z0-9-]+)'/.exec(read('songs/' + id + '.js')) || [])[1] || '';

export function bootSong(id, opts = {}) {
  const page = makePage(opts);
  for (const f of ['draw.js', 'sfx.js', 'tune.js', 'engine.js']) page.run(f);
  page.run('songs/' + id + '.js');
  if (baseOf(id)) page.run('songs/' + baseOf(id) + '.js');
  page.ctx.SingAlong.start(id);
  page.tick(0.1);
  return page;
}

// Pixel facts about a canvas: how many distinct colors, and a coarse fingerprint.
export function pixelStats(canvasLike) {
  const c = canvasLike.raw || canvasLike, g = c.getContext('2d'), { data } = g.getImageData(0, 0, c.width, c.height);
  const colors = new Set(); let sum = 0, nan = 0;
  for (let i = 0; i < data.length; i += 4 * 97) { colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]); sum += data[i] + data[i + 1] + data[i + 2]; if (data[i + 3] === 0) nan++; }
  return { colors: colors.size, sum, transparent: nan };
}
