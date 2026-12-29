// The loading screen (docs/ui.md): a thin line of light fills along the bottom of the key art, and once the world is
// ready it parts round the words that start the walk. Under it: what of the place is being made, the per cent,
// and a small log of the actual work (shaders, models, workers, files). Everything that moves is a transform with a
// transition, so it keeps moving on the compositor while the main thread builds.
import { notes } from '../load/note.js';
import { T } from './i18n.js';

const KEY = 'alaas-load'; // render objects the last load built, by tier: what the shader count runs up to
const EXPECT = { high: 1100, medium: 1000, low: 700, mobile: 663, verylow: 663 };
const CREEP = 0.05; // how far ahead of the counted work the line may run

const $ = (s) => document.querySelector(s);

export class Loading {
  constructor(game, stream) {
    this.game = game; this.stream = stream;
    this.tier = game.engine.tier; this.gpu = game.engine.renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* storage blocked */ }
    this.seen = seen; this.expect = seen[this.tier] || EXPECT[this.tier] || 900;
    this.title = $('#title'); this.pct = $('#load-pct'); this.word = $('#load-word'); this.log = $('#load-log'); this.sum = $('#load-sum');
    this.world = 0; this.p = 0.04; this.drawn = 0; this.lines = []; this.t = performance.now(); this.painted = 0; this.counts = {};
    this.bytes = 0;
    try { this.net = new PerformanceObserver((l) => { for (const e of l.getEntries()) this.bytes += e.encodedBodySize || 0; }); this.net.observe({ type: 'resource', buffered: true }); } catch { /* no byte count */ }
    notes.on = (kind, name) => this.say(kind, name);
    if (notes.last) this.say(...notes.last);
  }

  // the part of the place being made (`T.load_*`), and how much of the world's own building is done (0–1)
  stage(key, f) { if (f !== undefined) this.world = Math.max(this.world, f); if (key && T['load_' + key]) this.key = key; this.paint(); }

  // a line of the log
  say(kind, name) {
    this.counts[kind] = (this.counts[kind] || 0) + 1;
    this.lines.push(name ? `${kind} · ${name}` : kind);
    if (this.lines.length > 3) this.lines.shift();
  }

  // called every loading frame
  paint(now = performance.now()) {
    if (this.over || broke) return;
    const dt = Math.min(1, (now - this.t) / 1000); this.t = now;
    const s = this.stream, shaders = Math.min(1, s.done / Math.max(this.expect, s.total * 0.75));
    const real = 0.06 + 0.54 * this.world + 0.38 * shaders;
    // it follows the counted work, and creeps on a little while a long piece of it runs
    this.p = Math.min(0.985, Math.max(this.p + (this.p < real ? (real - this.p) * Math.min(1, dt * 4) : this.p < real + CREEP ? 0.006 * dt : 0), this.p));
    if (now - this.painted < 90) return;
    this.painted = now;
    if (this.p - this.drawn > 0.004) { this.drawn = this.p; this.title.style.setProperty('--p', this.p.toFixed(4)); }
    const pct = Math.floor(this.p * 100) + '%'; if (this.pct.textContent !== pct) this.pct.textContent = pct;
    const word = this.game.tt(T['load_' + (this.world >= 1 ? 'light' : this.key || 'sky')]);
    if (this.word.textContent !== word) this.word.textContent = word;
    const L = this.lines, el = this.log.children;
    for (let i = 0; i < el.length; i++) { const v = L[L.length - 1 - i] || ''; if (el[i].textContent !== v) el[i].textContent = v; }
    const sum = `${this.gpu} · ${this.tier} · ${s.done}/${s.total} objects` + (this.bytes > 1e5 ? ` · ${(this.bytes / 1e6).toFixed(1)} MB` : '');
    if (this.sum.textContent !== sum) this.sum.textContent = sum;
  }

  // everything is built: the line is full, and parts round the way in
  done(label) {
    if (broke) return;
    this.over = true; notes.on = null; this.net?.disconnect();
    this.seen[this.tier] = this.stream.total;
    try { localStorage.setItem(KEY, JSON.stringify(this.seen)); } catch { /* storage blocked */ }
    this.title.style.setProperty('--p', 1);
    this.title.classList.add('ready');
    this.label(label);
  }
  label(text) { $('#startlbl').textContent = text; }
}

// the load broke (main.js): said on the screen in place of the log
let broke = false; // (what still finishes behind it no longer writes here)
export function loadFailed(message) {
  broke = true;
  $('#title').classList.remove('ready');
  notes.on = null;
  $('#title').classList.add('error');
  $('#load-word').textContent = message;
}
