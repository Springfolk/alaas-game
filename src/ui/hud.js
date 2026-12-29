// The play view's quiet furniture (docs/ui.md): along the foot the keys and what they do, each lit while it is held, at
// the top left the journal itself, shut and small, with a count of what was found since it was last open; at the right a round
// map of the land close by, north up, with the hour under it (a phone: top left; a tap on it opens the journal's map). The map is
// one small canvas, larger than its window: it slides by transform and is drawn again only every ~25 m.
import { icon } from './icons.js';
import { MAP } from './journal.js';
import { markPic, mapmark } from './mapmarks.js';
import { BY_ID } from './ui.js';
import { TIMES, clockText } from '../world/daytime.js';
import { versioned } from '../load/assetv.js';
import { T, control } from './i18n.js';
import { news } from './news.js';

const TEX = 1400; // px the whole map is kept at (0.6 m a pixel, 8 MB)
// the keys shown: a row of CONTROLS (i18n.js) and the codes that light each of its keys
const KEYS = [['walk', ['KeyW', 'ArrowUp'], ['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyD', 'ArrowRight']], ['run', ['ShiftLeft', 'ShiftRight']], ['jump', ['Space']], ['crouch', ['KeyC', 'ControlLeft']], ['journal', ['KeyJ', 'Tab']], ['hide', ['KeyH']], ['pause', ['KeyP']]];
const MARGIN = 34; // px of drawn map outside the window

// the jobs told in pictures (src/interact/hints.js `steps`; pictures: tools/make-pics.mjs; `|`: or, instead of the step before it)
const STEPS = { bark: ['sheet', 'fire', 'vessel'], wood: ['branch', 'fire', '|pile'], pail: ['empty', 'lake', 'home'], trap: ['set', 'wait', 'lift'], hay: ['swath', 'heap', 'stack'] };

export class Hud {
  constructor(game) {
    this.game = game; this.touch = !!game.touch;
    const el = this.el = document.createElement('div');
    el.id = 'hud';
    const row = (id) => `<div class="h-k k-${id}"><span>${control(id).keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span><em></em>${id === 'journal' ? '<b></b>' : ''}</div>`, ids = KEYS.map(([id]) => id), at = ids.indexOf('journal');
    el.innerHTML = `<div class="h-book kb">${row('journal')}</div><div class="h-keys kb"><div class="h-g">${ids.slice(0, at).map(row).join('')}</div><div class="h-g">${ids.slice(at + 1).map(row).join('')}</div></div>
      <div class="h-map"><div class="h-disc"><canvas></canvas><i class="h-route"></i><i class="h-me"></i></div><i class="h-dest"></i><i class="h-fire">${mapmark('flame')}</i><b class="h-n"></b><span class="h-time"><i></i><span></span></span><kbd class="h-m kb">M</kbd></div>
      <div class="h-make sys">${Object.entries(STEPS).map(([id, ks]) => `<div data-make="${id}">${ks.map((k, i) => `${k[0] === '|' ? '<u></u>' : i ? '<i></i>' : ''}<span><img src="${versioned(`${import.meta.env.BASE_URL}assets/ui/make/${id}-${k.replace('|', '')}.webp`)}" alt=""></span>`).join('')}</div>`).join('')}</div>`;
    document.body.append(el);
    const $ = (s) => el.querySelector(s);
    this.news = $('.k-journal b'); this.jk = $('.k-journal'); this.route = $('.h-route');
    this.says = ids.map((id) => $(`.k-${id} em`)); this.lights = [];
    KEYS.forEach(([, ...codes], i) => { const ks = $('.k-' + KEYS[i][0]).querySelectorAll('kbd'); codes.forEach((c, k) => this.lights.push({ el: ks[k], codes: c, crouch: c[0] === 'KeyC', on: false })); }); this.map = $('.h-map'); this.cv = $('canvas'); this.me = $('.h-me'); this.dest = $('.h-dest'); this.fire = $('.h-fire'); this.make = $('.h-make'); this.north = $('.h-n'); this.timeIc = $('.h-time i'); this.timeTx = $('.h-time span');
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
    // the journal's own markers (its `collect`), the more important first, none over another: hitching posts, jobs,
    // houses found, what still waits ("?"), the other finds
    const marks = (g.ui.j.places ? g.ui.j.collect() : []).filter((m) => { const a = X(m.p.x), b = Z(m.p.z); return a > -9 && b > -9 && a < w + 9 && b < w + 9; });
    const rank = (m) => (m.kind === 'found' && m.rank > 2 ? 6 : m.rank), R = this.touch ? 6.5 : 8.5, put = [], again = () => { this.at = null; };
    q.imageSmoothingQuality = 'high'; q.textAlign = 'center'; q.textBaseline = 'middle';
    for (const m of marks.sort((a, b) => rank(a) - rank(b))) {
      const a = X(m.p.x), b = Z(m.p.z), way = m.kind === 'way', r = way ? R + 1.5 : R;
      if (put.some((o) => Math.hypot(o[0] - a, o[1] - b) < (o[2] + r) * 0.86)) continue;
      put.push([a, b, r]);
      if (m.kind === 'q') {
        q.font = `italic 700 ${R * 2.1}px Georgia, serif`; q.lineWidth = 3; q.strokeStyle = '#f6e4bd'; q.fillStyle = '#7d4a20'; q.strokeText('?', a, b); q.fillText('?', a, b);
        continue;
      }
      const ink = way ? (m.known ? '#fff8e6' : '#7d4a20') : m.kind === 'job' ? '#3f6416' : '#4a2a10', bg = way && m.known ? '#2b78ab' : '#f8ecd0';
      q.beginPath(); q.arc(a, b, r, 0, 7); q.fillStyle = bg; q.fill(); q.lineWidth = way ? 1.8 : 1; q.strokeStyle = way ? (m.known ? '#fff6e0' : '#a4451c') : 'rgba(90,50,20,.55)'; q.stroke();
      const im = markPic(way ? (m.known ? 'horse' : 'post') : m.kind === 'job' ? m.icon : m.id === 'serge' ? 'post' : BY_ID[m.id].category, ink, bg, again), k2 = r * 1.6;
      if (im.complete && im.naturalWidth) q.drawImage(im, a - k2 / 2, b - k2 / 2, k2, k2);
    }
    this.at = [x, z]; this.marks = this.known();
  }
  known() { const g = this.game; return `${g.state.found.size}|${g.interact?.ways?.found.size || 0}`; } // (more is known: drawn again)

  // after the load-time paint (src/ui/prewarm.js): nothing shown, the bark job's pictures included, until play asks for it
  clear() { this.show = this.on = false; this.mk = ''; this.el.classList.remove('on'); this.make.classList.remove('on'); document.documentElement.classList.remove('making'); }

  update(dt) {
    const g = this.game, on = this.show || (g.ready && !g.title && !g.paused && !g.ui.open && !g.aloft && !g.framed?.on);
    if (on !== this.on) { this.on = on; this.el.classList.toggle('on', !!on); }
    if (!on) { this.fireT = 0; return; }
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
    if (!this.at || Math.max(Math.abs(p.x - this.at[0]), Math.abs(p.z - this.at[1])) * s > MARGIN * 0.9 || this.known() !== this.marks) this.draw(p.x, p.z);
    const tx = `translate(${((this.at[0] - p.x) * s).toFixed(1)}px,${((this.at[1] - p.z) * s).toFixed(1)}px)`; if (tx !== this.tx) { this.tx = tx; this.cv.style.transform = tx; }
    const yaw = `rotate(${(-g.player.yaw).toFixed(2)}rad)`; if (yaw !== this.yaw) { this.yaw = yaw; this.me.style.transform = yaw; }
    // the bark sheet in the hands: the hearth for it on the map or at its rim
    if ((this.fireT = (this.fireT || 0) - dt) <= 0) { this.fireT = 0.3; this.hearth = g.hints?.barkFire() || null; }
    const f0 = this.show ? null : this.hearth; let fx = '';
    if (f0) { const a = (f0.x - p.x) * s, b = (f0.z - p.z) * s, r = Math.hypot(a, b), R = this.D / 2 - 2, f = r > R ? R / r : 1; fx = `translate(${(a * f).toFixed(1)}px,${(b * f).toFixed(1)}px)`; }
    if (fx !== this.fx) { this.fx = fx; this.fire.classList.toggle('on', !!fx); if (fx) this.fire.style.transform = fx; }
    const st = this.show ? { id: 'bark', step: 1 } : g.hints?.strip, mk = st ? st.id + st.step : '';
    if (mk !== this.mk) { // (going, it keeps its pictures while it fades)
      this.mk = mk; this.make.classList.toggle('on', !!mk); document.documentElement.classList.toggle('making', !!mk);
      if (mk) for (const d of this.make.children) { d.classList.toggle('on', d.dataset.make === st.id); d.querySelectorAll('span').forEach((e, i) => { const or = STEPS[st.id][i][0] === '|' ? 1 : 0; e.classList.toggle('now', i - or === st.step); e.classList.toggle('then', i - or > st.step); }); }
    }
    // the place being led to: on the map, or at its rim that way
    const d = g.guide?.target; let dx = '', way = '';
    if (d) { const a = (d.x - p.x) * s, b = (d.z - p.z) * s, r = Math.hypot(a, b), R = this.D / 2 - 1, f = r > R ? R / r : 1; way = `${Math.round(r * f)}|${Math.atan2(b, a).toFixed(3)}`; dx = `translate(${(a * f).toFixed(1)}px,${(b * f).toFixed(1)}px) rotate(45deg)`; }
    if (dx !== this.dx) { this.dx = dx; this.dest.classList.toggle('on', !!d); if (d) this.dest.style.transform = dx; }
    if (way !== this.way) { this.way = way; const [len, ang] = way.split('|'); this.route.style.width = `${len || 0}px`; if (way) this.route.style.transform = `rotate(${ang}rad)`; } // the dashes from the player to it
  }
}
