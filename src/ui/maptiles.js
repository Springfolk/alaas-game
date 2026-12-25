// The journal map up close (docs/ui.md): where the baked picture (0.4 m a pixel) would be stretched, squares of
// 256 px drawn for the part in view at 0.2, 0.1 or 0.05 m a pixel, over it. Drawn on demand in a worker
// (src/ui/mapworker.js, from the terrain's own functions), the middle of the view first, also while the map moves; the
// latest are kept, the rest dropped. Where the worker cannot draw at all, the baked picture alone.
const TILE = 256;
const LEVELS = 3; // 16, 32, 64 squares a side

export class MapTiles {
  // `drawn()`: a square has come
  constructor(M, drawn) {
    this.M = M; this.drawn = drawn;
    this.got = new Map(); // key → its picture (ImageBitmap), oldest first
    this.need = new Set(); this.queue = []; this.busy = new Set(); this.failed = new Set();
    this.spare = matchMedia('(pointer: coarse)').matches ? 16 : 64; // kept beyond those in view
    this.ws = [];
    this.off = typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined';
  }
  // `pads`: the terrain's flattened places (src/world/terrain.js), for the worker's copy of it
  init(pads) { this.pads = pads.map(({ x, z, r, soft, h }) => ({ x, z, r, soft, h })); }
  // `mpp`: metres a device pixel shows now; `rect`: the world in view, metres from the map's north-west corner
  update(mpp, rect) {
    if (this.off) return;
    let L = -1;
    for (let l = 0; l < LEVELS; l++) if (mpp < 0.24 / 2 ** l) L = l;
    this.need.clear(); this.queue = [];
    if (L < 0) return;
    const n = 16 << L, tm = 2 * this.M.half / n, c = (a) => Math.min(n - 1, Math.max(0, Math.floor(a / tm)));
    const mx = (rect.x0 + rect.x1) / 2, mz = (rect.z0 + rect.z1) / 2, list = [];
    for (let j = c(rect.z0); j <= c(rect.z1); j++) for (let i = c(rect.x0); i <= c(rect.x1); i++) list.push([Math.hypot((i + 0.5) * tm - mx, (j + 0.5) * tm - mz), `${L}:${i}:${j}`]);
    for (const [, k] of list.sort((a, b) => a[0] - b[0])) {
      this.need.add(k);
      const b = this.got.get(k);
      if (b) { this.got.delete(k); this.got.set(k, b); } // (in use: among the latest)
      else if (!this.busy.has(k) && !this.failed.has(k)) this.queue.push(k);
    }
    this.next();
  }
  // every square there is within `rect`, the coarse ones first: f(picture, x, z, side), metres from the map's corner
  each(rect, f) {
    for (let l = 0; l < LEVELS; l++) {
      const tm = 2 * this.M.half / (16 << l);
      for (const b of this.got.values()) {
        const [L, i, j] = b.at;
        if (L === l && i * tm < rect.x1 && (i + 1) * tm > rect.x0 && j * tm < rect.z1 && (j + 1) * tm > rect.z0) f(b.pic, i * tm, j * tm, tm);
      }
    }
  }
  next() {
    if (!this.ws.length) for (let k = 0; k < 2; k++) {
      const w = new Worker(new URL('./mapworker.js', import.meta.url), { type: 'module' });
      w.postMessage({ pads: this.pads || [] });
      w.onmessage = ({ data }) => { w.key = null; this.take(data); };
      w.onerror = () => { this.off = true; this.queue = []; }; // (no worker here: the baked picture alone)
      this.ws.push(w);
    }
    for (const w of this.ws) {
      if (w.key || !this.queue.length) continue;
      const key = w.key = this.queue.shift(), [L, i, j] = key.split(':').map(Number), M = this.M, tm = 2 * M.half / (16 << L);
      this.busy.add(key);
      w.postMessage({ key, x0: M.cx - M.half + i * tm, z0: M.cz - M.half + j * tm, span: tm, size: TILE, M: { cx: M.cx, cz: M.cz, half: M.half } });
    }
  }
  take({ key, pic }) {
    this.busy.delete(key);
    if (this.shut) { pic?.close(); return; }
    if (pic) this.got.set(key, { pic, at: key.split(':').map(Number) }); else this.failed.add(key);
    for (const [k, b] of this.got) { // the oldest go, but not one in view
      if (this.got.size <= this.need.size + this.spare) break;
      if (!this.need.has(k)) { b.pic.close(); this.got.delete(k); }
    }
    if (pic) this.drawn();
    this.next();
  }
  open() { this.shut = false; }
  clear() { this.shut = true; this.need.clear(); this.queue = []; for (const b of this.got.values()) b.pic.close(); this.got.clear(); }
}
