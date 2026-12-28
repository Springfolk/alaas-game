// The play view's quiet furniture (docs/ui.md): along the foot the keys and what they do, each lit while it is held, at
// the top left the journal itself, shut and small, with a count of what was found since it was last open; at the right a round
// map of the land close by, north up, with the hour under it (a phone: top left; a tap on it opens the journal's map). The map is
// one small canvas, larger than its window: it slides by transform and is drawn again only every ~25 m.
import { icon } from './icons.js';
import { MAP } from './journal.js';
import { WAYS } from '../world/ways.js';
import { TIMES, clockText } from '../world/daytime.js';
import { versioned } from '../load/assetv.js';
import { T, control } from './i18n.js';
import { news } from './news.js';

const TEX = 1400; // px the whole map is kept at (0.6 m a pixel, 8 MB)
// the keys shown: a row of CONTROLS (i18n.js) and the codes that light each of its keys
const KEYS = [['walk', ['KeyW', 'ArrowUp'], ['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyD', 'ArrowRight']], ['run', ['ShiftLeft', 'ShiftRight']], ['jump', ['Space']], ['crouch', ['KeyC', 'ControlLeft']], ['journal', ['KeyJ', 'Tab']], ['hide', ['KeyH']], ['pause', ['KeyP']]];
const MARGIN = 34; // px of drawn map outside the window

export class Hud {
  constructor(game) {
    this.game = game; this.touch = !!game.touch;
    const el = this.el = document.createElement('div');
    el.id = 'hud';
    const row = (id) => `<div class="h-k k-${id}"><span>${control(id).keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span><em></em>${id === 'journal' ? '<b></b>' : ''}</div>`, ids = KEYS.map(([id]) => id), at = ids.indexOf('journal');
    el.innerHTML = `<div class="h-book kb">${row('journal')}</div><div class="h-keys kb"><div class="h-g">${ids.slice(0, at).map(row).join('')}</div><div class="h-g">${ids.slice(at + 1).map(row).join('')}</div></div>
      <div class="h-map"><div class="h-disc"><canvas></canvas><i class="h-route"></i><i class="h-me"></i></div><i class="h-dest"></i><b class="h-n"></b><span class="h-time"><i></i><span></span></span><kbd class="h-m kb">M</kbd></div>`;
    document.body.append(el);
    const $ = (s) => el.querySelector(s);
    this.news = $('.k-journal b'); this.jk = $('.k-journal'); this.route = $('.h-route');
    this.says = ids.map((id) => $(`.k-${id} em`)); this.lights = [];
    KEYS.forEach(([, ...codes], i) => { const ks = $('.k-' + KEYS[i][0]).querySelectorAll('kbd'); codes.forEach((c, k) => this.lights.push({ el: ks[k], codes: c, crouch: c[0] === 'KeyC', on: false })); }); this.map = $('.h-map'); this.cv = $('canvas'); this.me = $('.h-me'); this.dest = $('.h-dest'); this.north = $('.h-n'); this.timeIc = $('.h-time i'); this.timeTx = $('.h-time span');
    this.map.addEventListener('click', () => { if (this.on) { game.ui.showJournal('map', true); game.teach.note('journal'); } });
    addEventListener('resize', () => { this.D = 0; });
    this.at = null;
    fetch(versioned(import.meta.env.BASE_URL + 'assets/ui/journal/map.webp')).then((r) => r.blob())
      .then((b) => createImageBitmap(b, { resizeWidth: TEX, resizeHeight: TEX, resizeQuality: 'medium' })).then((b) => { this.pic = b; this.at = null; }).catch(() => {});
  }
  // H: the whole interface away, the land alone; how to have it back is said for a moment
  hide(on) {
    this.away = on;
    document.documentElement.classList.toggle('bare', on);
    this.game.ui.murmur(on ? T.showUi : null, 2600);
  }

  // the map round (x, z), drawn at `s` px a metre
  draw(x, z) {
    const g = this.game, w = this.D + 2 * MARGIN, k = this.k, c = this.cv, s = this.s;
    if (c.width !== Math.round(w * k)) { c.width = c.height = Math.round(w * k); c.style.width = c.style.height = w + 'px'; c.style.left = c.style.top = -MARGIN + 'px'; this.cx = c.getContext('2d'); }
    const q = this.cx, X = (wx) => (wx - x) * s + w / 2, Z = (wz) => (wz - z) * s + w / 2;
    q.setTransform(k, 0, 0, k, 0, 0);
    q.fillStyle = '#a98a5c'; q.fillRect(0, 0, w, w);
    if (this.pic) q.drawImage(this.pic, X(MAP.cx - MAP.half), Z(MAP.cz - MAP.half), 2 * MAP.half * s, 2 * MAP.half * s);
    q.strokeStyle = 'rgba(134,84,38,.6)'; q.lineJoin = q.lineCap = 'round';
    for (const o of g.ui.j.paths || []) { q.lineWidth = Math.max(1.3, o.w * s); q.beginPath(); o.pts.forEach(([a, b], i) => (i ? q.lineTo(X(a), Z(b)) : q.moveTo(X(a), Z(b)))); q.stroke(); }
    q.strokeStyle = '#3e2410'; q.lineWidth = 1.2;
    for (const o of g.ui.j.shapes || []) {
      const x0 = X(o.x0), z0 = Z(o.z0), a = (o.x1 - o.x0) * s, b = (o.z1 - o.z0) * s;
      if (x0 > w || z0 > w || x0 + a < 0 || z0 + b < 0) continue;
      q.beginPath();
      if (o.kind === 'round') q.arc(x0 + a / 2, z0 + b / 2, Math.max(2, Math.min(a, b) / 2), 0, 7); else q.rect(x0, z0, a, b);
      if (o.kind === 'pen') { q.setLineDash([3, 2]); q.stroke(); q.setLineDash([]); } else { q.fillStyle = o.kind === 'tree' ? '#587030' : '#fbf0d8'; q.fill(); q.stroke(); }
    }
    const have = g.interact?.ways?.found;
    for (const v of WAYS) {
      const a = X(v.x), b = Z(v.z);
      if (a < -9 || b < -9 || a > w + 9 || b > w + 9) continue;
      const on = have?.has(v.id);
      q.beginPath(); q.arc(a, b, 5.6, 0, 7); q.fillStyle = on ? '#2b78ab' : '#fff3cf'; q.fill(); q.strokeStyle = on ? '#fff6e0' : '#a4451c'; q.lineWidth = 2.2; q.stroke();
      q.beginPath(); q.arc(a, b, 1.7, 0, 7); q.fillStyle = q.strokeStyle; q.fill(); // (its post seen from above)
    }
    this.at = [x, z]; this.ways = have?.size || 0;
  }

  update(dt) {
    const g = this.game, on = this.show || (g.ready && !g.title && !g.paused && !g.ui.open && !g.aloft && !g.framed?.on);
    if (on !== this.on) { this.on = on; this.el.classList.toggle('on', !!on); }
    if (!on) return;
    const p = g.player.pos;
    if (!this.touch) {
      for (const L of this.lights) { const lit = !!this.show || L.codes.some((c) => g.input.down(c)) || (L.crouch && g.player.crouch); if (lit !== L.on) { L.on = lit; L.el.classList.toggle('lit', lit); } }
      if (g.state.lang !== this.lang) { this.lang = g.state.lang; KEYS.forEach(([id], i) => { this.says[i].textContent = g.tt(control(id).label).split(' / ')[0]; }); }
    }
    const w = this.show ? { finds: 0, work: 0, riddles: 0 } : news(g), n = w.finds + w.work + w.riddles; if (n !== this.n) { this.n = n; this.news.textContent = n ? '+' + n : ''; this.jk.classList.toggle('new', n > 0); document.querySelector('.tc-top [data-b=journal]')?.classList.toggle('new', n > 0); }
    const h = clockText(g.clock.h); if (h !== this.h) { this.h = h; this.timeTx.textContent = h; }
    const ic = TIMES[g.clock.part].icon; if (ic !== this.ic) { this.ic = ic; this.timeIc.innerHTML = icon(ic); }
    const N = g.tt(T.north); if (N !== this.N) { this.N = N; this.north.textContent = N; }
    if (!this.D) { this.D = this.map.clientWidth; this.s = this.D / (this.touch ? 105 : 130); this.k = Math.min(this.touch ? 2.5 : 2, devicePixelRatio || 1) * (g.ui.scale || 1); this.at = null; }
    const s = this.s;
    if (!this.at || Math.max(Math.abs(p.x - this.at[0]), Math.abs(p.z - this.at[1])) * s > MARGIN * 0.9 || (g.interact?.ways?.found.size || 0) !== this.ways) this.draw(p.x, p.z);
    const tx = `translate(${((this.at[0] - p.x) * s).toFixed(1)}px,${((this.at[1] - p.z) * s).toFixed(1)}px)`; if (tx !== this.tx) { this.tx = tx; this.cv.style.transform = tx; }
    const yaw = `rotate(${(-g.player.yaw).toFixed(2)}rad)`; if (yaw !== this.yaw) { this.yaw = yaw; this.me.style.transform = yaw; }
    // the place being led to: on the map, or at its rim that way
    const d = g.guide?.target; let dx = '', way = '';
    if (d) { const a = (d.x - p.x) * s, b = (d.z - p.z) * s, r = Math.hypot(a, b), R = this.D / 2 - 1, f = r > R ? R / r : 1; way = `${Math.round(r * f)}|${Math.atan2(b, a).toFixed(3)}`; dx = `translate(${(a * f).toFixed(1)}px,${(b * f).toFixed(1)}px) rotate(45deg)`; }
    if (dx !== this.dx) { this.dx = dx; this.dest.classList.toggle('on', !!d); if (d) this.dest.style.transform = dx; }
    if (way !== this.way) { this.way = way; const [len, ang] = way.split('|'); this.route.style.width = `${len || 0}px`; if (way) this.route.style.transform = `rotate(${ang}rad)`; } // the dashes from the player to it
  }
}
