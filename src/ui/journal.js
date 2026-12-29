// The journal (docs/ui.md): a book of birch bark open on one of four leaves, turned by its leather tabs. The map: the alaas drawn from above (baked by
// tools/bake-map.mjs), dragged and zoomed (finger, pinch, wheel, the drawn cursor), with the buildings, the player's
// place and facing, a small drawing by kind where a found thing is, a "?" where one waits, a green one at each place of
// a job, the names of the found houses and places; choosing a marker shows what it is, with a button to look at it
// closer (found) and one to be led there (the finder, src/ui/guide.js: dashes run there from the player), or at a found
// hitching post one to ride there; a tap on the bare map puts the gold pin there. Finds: the entries as pictures, by kind. Work: each job as a picture with what the hands have made. DOM only; built once, filled when shown.
import ENTRIES from '../data/entries.json';
import JOURNAL from '../data/journal.json';
import { versioned } from '../load/assetv.js';
import { WORKS, reached } from '../interact/work/list.js';
import { VIEWS } from './stage.js';
import { icon, MOUSE } from './icons.js';
import { mapmark } from './mapmarks.js';
import { nameHTML, sakha } from './names.js';
import { T, control } from './i18n.js';
import { news, read, unread } from './news.js';
import { MapTiles } from './maptiles.js';
import RIDDLES from '../data/riddles.json';
import { WAYS } from '../world/ways.js';
import { turnLeaf, flat } from './leaf.js';
import { keep, foot } from './keepsake.js';

const BY_ID = Object.fromEntries(ENTRIES.map((e) => [e.id, e]));
export const MAP = JOURNAL.map;
const M = MAP; // { size, cx, cz, half }: the world square the picture covers
const warming = () => document.documentElement.classList.contains('prewarm'); // (src/ui/prewarm.js turns every leaf: nothing is read by that)
const WIDE = 460; // m across: what the map opens at, the player in its middle
const U = 1000; // the map layer's own size, px
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
const src = (s) => versioned(import.meta.env.BASE_URL + s);
const pic = (name) => esc(src(`assets/ui/journal/${name}.webp`));
// the drawn things' ink: fill, line, its width and dashes in px of the page
const INK = {
  path: [null, 'rgba(134,84,38,.55)', 2.4], house: ['#fbf0d8', '#3e2410', 2], pen: [null, '#3e2410', 1.6, [5, 4]],
  dot: ['#3e2410'], tree: ['rgba(88,112,48,.75)', '#3e2410', 1.4],
};
const TABS = [
  ['map', 'map', { sah: 'Хаарта', en: 'Map', ru: 'Карта' }],
  ['finds', 'book', { sah: 'Булумньу', en: 'Finds', ru: 'Находки' }],
  ['work', 'hand', { sah: 'Үлэ', en: 'Work', ru: 'Работа' }],
  ['riddles', 'riddle', { sah: 'Таабырын', en: 'Riddles', ru: 'Загадки' }],
];
const JOB_PICS = { split: 'work-split', hay: 'work-hay', tuos: 'work-tuos', gather: 'work-gather' }; // a job's own picture; the others show their entry's
// open shelters drawn round the thing they cover: half width and depth along it, m
const SHEDS = { blacksmith: [1.8, 1.9], saddle: [1.05, 1.15] };
// how a placed model is drawn on the map (its footprint from its bounds)
const SHAPES = { urasa: 'round', balagan: 'box', ampaar: 'box', kuruo: 'pen', sele: 'pen', hayfield: 'pen', serge: 'post', 'sacred-birch': 'tree', 'ribbon-larch': 'tree' };

export const toMap = (x, z) => [(x - (M.cx - M.half)) / (2 * M.half), (z - (M.cz - M.half)) / (2 * M.half)];

export class Journal {
  constructor(ui, cats, title) {
    this.ui = ui; this.cats = cats; this.title = title;
    this.el = ui.journal;
    this.tab = 'map';
    this.view = null; // { sc, tx, ty }: the map layer's scale and shift
    this.sel = null;  // the chosen marker
    this.pins = [];
    this.el.innerHTML = `<div class="jw book win">
      <div class="win-head"><span class="orb"></span><h2></h2><div class="j-count"><div class="bar"><i></i></div><span></span></div><span class="j-lang"></span></div>
      <button class="win-close" data-act="close"></button>
      <nav class="j-tabs">${TABS.map(([id, ic]) => `<button data-tab="${id}">${icon(ic)}<b></b><span></span></button>`).join('')}</nav>
      <div class="j-body">
        <div class="j-leaf j-map" data-leaf="map" data-map>
          <canvas></canvas><div class="j-pins"></div>
          <div class="j-ctl"><button data-zoom="1">${icon('plus')}</button><button data-zoom="-1">${icon('minus')}</button><button data-zoom="0">${icon('me')}</button></div>
          <div class="j-sel pane"></div>
        </div>
        <div class="j-leaf j-list client" data-leaf="finds"></div>
        <div class="j-leaf j-list client work" data-leaf="work"></div>
        <div class="j-leaf j-list client riddles" data-leaf="riddles"></div>
      </div>
    </div><div class="j-foot kb"></div>`; // (the strip of keys, as in play: src/ui/hud.js)
    const $ = (s) => this.el.querySelector(s);
    this.map = $('.j-map'); this.cv = $('.j-map canvas'); this.pinBox = $('.j-pins'); this.selBox = $('.j-sel');
    this.land = new Image(); this.land.src = src('assets/ui/journal/map.webp'); // the baked picture
    this.land.decode().then(() => this.redraw(), () => {});
    this.shapesUp = []; // what is drawn over it: { k (`INK`), p (Path2D, in the layer's px) }
    this.tiles = new MapTiles(M, () => this.redraw()); // close up: drawn squares over it
    this.wire();
  }
  t(o) { return this.ui.t(o); }

  // Once the world stands: where everything is. `game.guide` gives the entries' places.
  init(game) {
    this.game = game;
    this.tiles.init(game.world.terrain.pads);
    const its = game.world.interactables;
    this.places = {};
    for (const e of ENTRIES) { const p = game.guide.places(e.id)[0]; if (p) this.places[e.id] = p; }
    this.named = new Set(['alaas', ...game.world.placed.map((p) => p.model)]);
    this.jobAt = {}; // a job's places: each one standing apart from the others (the scythe at home and at the hay camp)
    for (const j of WORKS) {
      const at = [];
      for (const it of its.filter(j.find)) if (it.target) { const p = game.guide.pos(it); if (at.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 40)) at.push(p); }
      if (at.length) this.jobAt[j.id] = at;
    }
    // the buildings, from their bounds
    const add = (k, f) => { const p = new Path2D(); f(p); this.shapesUp.push({ k, p }); }, ring = (p, x, y, r) => p.arc(x, y, r, 0, 7);
    this.shapes = []; // … and in metres, for the small map (src/ui/hud.js)
    this.paths = []; // the paths trodden round the houses: [{w, pts: [[x, z] …]}] (the land's own are in the map's picture)
    for (const p of game.world.placed) for (const path of p.object?.userData.paths || []) {
      const pts = path.pts.map(([x, z]) => { const v = p.object.localToWorld(p.object.position.clone().set(x, 0, z)); return [v.x, v.z]; });
      this.paths.push({ w: path.w, pts });
      add('path', (q) => pts.forEach(([x, z], k) => { const [u, v] = toMap(x, z); if (k) q.lineTo(u * U, v * U); else q.moveTo(u * U, v * U); }));
    }
    for (const p of game.world.placed) {
      const kind = SHAPES[p.model];
      if (!kind || !p.object) continue;
      const b = game.guide.box(p.object); if (kind !== 'post') this.shapes.push({ kind, x0: b.min.x, z0: b.min.z, x1: b.max.x, z1: b.max.z });
      const [u0, v0] = toMap(b.min.x, b.min.z), [u1, v1] = toMap(b.max.x, b.max.z);
      const x = u0 * U, y = v0 * U, w = (u1 - u0) * U, h = (v1 - v0) * U, cx = x + w / 2, cy = y + h / 2;
      if (kind === 'round') { add('house', (q) => ring(q, cx, cy, Math.min(w, h) / 2)); add('dot', (q) => ring(q, cx, cy, 0.6)); }
      else if (kind === 'box' || kind === 'pen') add(kind === 'box' ? 'house' : 'pen', (q) => q.rect(x, y, w, h));
      else if (kind === 'post') add('dot', (q) => ring(q, cx, cy, 0.9));
      else add('tree', (q) => ring(q, cx, cy, Math.max(3, Math.min(w, h) / 2)));
    }
    // open shelters (the smithy, the saddle's): their roofs round the thing they cover, turned as it stands
    for (const it of its) {
      const r = SHEDS[it.entry];
      if (!r || !it.target?.isMesh) continue;
      add('house', (q) => {
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = it.target.localToWorld(it.target.position.clone().set(a * r[0], 0, b * r[1])), [u, v] = toMap(w.x, w.z); q.lineTo(u * U, v * U); }
        q.closePath();
      });
    }
  }

  // ── the window ──
  // `here`: the map comes up round the player, most of the alaas in view (so whenever its leaf is turned to)
  show(tab = this.tab, here = false, sel) {
    if (tab === 'map' && this.shown && this.tab !== 'map') here = true;
    if (!this.shown && this.game && !warming()) this.fresh = news(this.game); // what is new stays marked while its leaf is open
    else if (tab !== this.tab) this.left();
    if (!this.shown || tab === this.tab) { flat(); this.draw(tab, here, sel); return; }
    const k = (id) => TABS.findIndex((t) => t[0] === id);
    this.game?.audio?.play('page');
    turnLeaf(this.el, () => this.draw(tab, here, sel), k(tab) > k(this.tab)); // a leaf of the book turns, forwards or back
  }
  // a page read over the book is closed (src/ui/ui.js `shutLeaf`): the leaf as it was left, drawn again only if something on it changed
  back(tab) {
    this.away = false;
    const id = this.ui.current;
    if ((tab && tab !== this.tab) || this.look !== this.sign()) { this.draw(tab || this.tab); return; }
    if (this.tab === 'finds') { const t = this.el.querySelector(`[data-leaf=finds] [data-entry="${id}"]`); t?.classList.remove('new'); }
  }
  sign() { return `${this.tab}|${this.ui.state.lang}|${this.ui.state.found.size}`; }
  left() { if (!this.game || warming() || (this.away && this.tab === 'finds')) return; read(this.game, this.tab); if (this.fresh) this.fresh[this.tab] = 0; }
  closed() { if (this.shown) this.left(); this.away = false; flat(); this.still(); this.tiles.clear(); this.shown = false; setTimeout(() => { if (!this.shown) this.cv.width = this.cv.height = 0; }, 900); } // (their pictures go, once the book is away)
  draw(tab, here, sel) {
    const ui = this.ui, found = ui.state.found, n = found.size;
    this.shown = true;
    this.tab = tab; this.el.querySelector('.jw').dataset.on = tab; this.sz = this.rt = null;
    const $ = (s) => this.el.querySelector(s);
    $('h2').textContent = this.t(this.title);
    $('.j-count i').style.setProperty('--p', n / ENTRIES.length);
    $('.j-count span').innerHTML = `<b>${n}</b> / ${ENTRIES.length}`;
    $('.j-lang').innerHTML = ui.langSelect(false);
    TABS.forEach(([id, , label], k) => { const b = this.el.querySelectorAll('.j-tabs button')[k]; b.classList.toggle('on', id === tab); b.lastChild.textContent = this.t(label); const n = this.fresh?.[id]; b.children[1].textContent = n ? `+${n}` : ''; });
    for (const l of this.el.querySelectorAll('.jw > .j-body > .j-leaf')) if (!l.closest('.leaf')) l.classList.toggle('on', l.dataset.leaf === tab);
    this.still(); if (tab !== 'map') this.tiles.clear(); else this.tiles.open();
    if (here && this.view && this.game) { this.sel = null; this.centre(this.game.player.pos, WIDE); } // (its leaf is up by now: a hidden one has no size)
    if (tab !== 'map') this.page = tab; // where Tab opens the book
    this.drawFoot(tab);
    if (tab === 'map') this.drawMap();
    else if (tab === 'finds') this.drawFinds($('[data-leaf=finds]'), sel);
    else if (tab === 'work') this.drawWork($('[data-leaf=work]'));
    else this.drawRiddles($('[data-leaf=riddles]'), sel);
    this.look = this.sign();
  }
  // the strip of keys along the foot: what the mouse and keys do on this leaf, and Tab, which shuts the book
  drawFoot(tab) {
    const t = (o) => esc(this.t(o)), k = (c, label, more = '') => `<button class="h-k" ${more}><span>${c}</span><em>${t(label)}</em></button>`;
    this.el.querySelector('.j-foot').innerHTML = `<div class="h-g">${tab === 'map' ? k(MOUSE.left, T.mapMove, 'disabled') + k(MOUSE.wheel, T.mapZoom, 'disabled') : k('<kbd>M</kbd>', control('map').label, 'data-tab="map"')}</div>
      ${k('<kbd>Tab</kbd>', T.closeJournal, 'data-act="close"')}<div class="h-g">${k('<kbd>L</kbd>', T.language, 'disabled')}</div>`;
  }
  // The riddles (src/interact/ways.js): what they are and how one is solved, as steps; then each on its slip of bark:
  // not found yet, it shows its post on the map; in hand: the riddle, and where its answer is; solved: the answer. `sel`: the slip just found.
  drawRiddles(box, sel) {
    const have = this.game?.save.riddles || {}, lang = this.ui.state.lang;
    const t = (k) => esc(this.t(T[k])), kb = '<kbd class="kb">E</kbd>';
    const all = RIDDLES.riddles.every((r) => have[r.id]); // (then the cranes come to dance by home: src/interact/ways.js)
    const cranes = `<img${all ? '' : ' class="grey"'} src="${esc(src('assets/ui/keep/cranes.webp'))}" alt="" decoding="async">`;
    const step = (n, art, k) => `<li><i>${n}</i><span class="rd-art">${art}</span><span>${t(k)}</span></li>`;
    box.innerHTML = `<div class="rhow"><p>${t('rdWhat')}</p><ol>${step(1, mapmark('post'), 'rd1')}${step(2, icon('riddle'), 'rd2')}${step(3, `${kb}${icon('eye')}`, 'rd3')}${step(4, icon('check'), 'rd4')}</ol></div>
      <div class="shelf">${RIDDLES.riddles.map((r) => (have[r.id] ? `<button data-entry="${r.answers[0]}">${keep(r.id)}</button>` : `<span>${foot()}</span>`)).join('')}${all ? `<button class="cranes" data-entry="kytalyk">${cranes}</button>` : `<span class="cranes">${cranes}</span>`}</div>
      <div class="rg">${RIDDLES.riddles.map((r) => {
      const s = have[r.id], e = BY_ID[r.answers[0]];
      if (s === undefined) return `<button class="rs blank" data-way="${r.way}"><span class="r-ic">${mapmark('post')}</span><p>${t('wayUnknown')}<small>${t('rdWhere')}</small></p></button>`;
      const own = esc(sakha(r.sah, lang)), text = lang === 'sah' ? `<p>${own}</p>` : `<p>${esc(r[lang])}<small>${own}</small></p>`; // (the reader's language first, the riddle's own under it)
      return s ? `<button data-entry="${e.id}" class="rs solved${sel === r.id ? ' new' : ''}">${text}<span class="ra">${this.thumb(e.id, true)}<b>${icon('check')}${nameHTML(e, lang)}</b><small>${esc(sakha(r.answer, lang))}</small></span></button>`
        : `<button data-seek="${e.id}" class="rs held${sel === r.id ? ' new' : ''}">${text}<span class="ra ask"><b>${t('rdAsk')}</b><em>${icon('map')}${t('rdWhere')}</em></span></button>`;
    }).join('')}</div>`;
    box.scrollTop = 0;
    if (sel) box.querySelector('.new')?.scrollIntoView({ block: 'center' });
  }
  // the whole alaas with its hitching posts; none found but this one: one still to find is chosen
  ways() {
    this.sel = null;
    this.centre({ x: 40, z: -70 }, 760);
    this.apply(true);
    if (this.pins.filter((x) => x.kind === 'way' && x.known).length < 2) this.select(this.pins.find((x) => x.kind === 'way' && !x.known) || null);
  }
  thumb(id, known) {
    const v = VIEWS[id] || {}, im = this.ui.images[id]?.[0], g = known ? '' : ' class="grey"'; // not found yet: without the colours
    if (v.photo) return im ? `<img${g} src="${esc(src(im.src.replace(/^(\.\/|public\/)/, '')))}" alt="" loading="lazy" decoding="async">` : '';
    return `<img${g} src="${pic(id)}" alt="" loading="lazy" decoding="async">`;
  }
  // those not looked at yet are marked new, the leaf turned to the latest of them (`sel`: to that one)
  drawFinds(box, sel) {
    const found = this.ui.state.found, groups = {}, fresh = this.game ? unread(this.game) : [];
    for (const e of ENTRIES) (groups[e.category] ||= []).push(e);
    const tile = (e) => (found.has(e.id) ? `<button class="jt${fresh.includes(e.id) ? ' new' : ''}" data-entry="${e.id}"${fresh.includes(e.id) ? ` data-new="${esc(this.t(T.isNew))}"` : ''}>${this.thumb(e.id, true)}<b>${nameHTML(e, this.ui.state.lang)}</b></button>`
      : `<button class="jt q" data-entry="${e.id}" aria-label="?">${this.thumb(e.id, false)}<i>?</i></button>`);
    const top = box.scrollTop;
    box.innerHTML = `<div class="j-cols">${Object.keys(this.cats).filter((c) => groups[c]).map((c) => `<section class="jgrp"><h4>${esc(this.t(this.cats[c]))}</h4><div class="jg">${groups[c].map(tile).join('')}</div></section>`).join('')}</div>`;
    box.scrollTop = top;
    const at = sel || fresh.at(-1);
    if (at) box.querySelector(`[data-entry="${at}"]`)?.scrollIntoView({ block: 'center' });
  }
  drawWork(box) {
    const w = this.ui.state.work || {}, seen = this.game?.save.read?.work || [], fresh = this.fresh?.work ? reached(w).filter((id) => !seen.includes(id)) : [], got = reached(w);
    box.innerHTML = `<div class="jg work">${WORKS.map((job) => {
      const done = job.done(w), name = JOB_PICS[job.id] || job.entry;
      const sum = done ? job.made(w).filter(([, n]) => n > 0).map(([ic, n, unit]) => `<span>${icon(ic)}${n}${unit || ''}</span>`).join('') : '';
      // the three things it leads to: got in colour, the others grey with how far they are
      const steps = `<span class="lv">${job.steps.map(([k, n], i) => { const id = job.id + (i ? i + 1 : ''), on = got.includes(id); return `<span class="${on ? 'on' : ''}${fresh.includes(id) ? ' fresh' : ''}"><img${on ? '' : ' class="grey"'} src="${esc(src(`assets/ui/level/${job.id}-${i + 1}.webp`))}" alt="" loading="lazy" decoding="async"><em>${on ? icon('check') : n > 1 ? `${Math.floor(w[k] || 0)}/${n}` : ''}</em></span>`; }).join('')}</span>`;
      const isNew = [job.id, job.id + 2, job.id + 3].some((id) => fresh.includes(id));
      return `<button class="jt job${done ? '' : ' q'}${isNew ? ' new' : ''}" data-job="${job.id}"${isNew ? ` data-new="${esc(this.t(T.isNew))}"` : ''}><img${done ? '' : ' class="grey"'} src="${pic(name)}" alt="" loading="lazy" decoding="async"><b>${esc(this.t(job.name))}${sum ? `<small>${sum}</small>` : ''}</b>${steps}</button>`;
    }).join('')}</div>`;
    box.querySelector('.new')?.scrollIntoView({ block: 'center' });
  }

  // ── the map ──
  // every marker: { key, kind: 'found' | 'q' | 'job', id, p (world), rank }
  collect() {
    const found = this.ui.state.found, out = [];
    const ways = this.game?.interact?.ways;
    if (ways) for (const w of WAYS) { const known = ways.found.has(w.id); out.push({ key: 'way:' + w.id, kind: 'way', id: w.id, known, name: w.name, p: this.game.guide.above({ x: w.x, y: 0, z: w.z }, 1.9), rank: known ? 0.5 : 0.8 }); }
    for (const j of WORKS) (this.jobAt?.[j.id] || []).forEach((p, k) => out.push({ key: 'job:' + j.id + (k ? '#' + k : ''), kind: 'job', id: j.id, p, rank: 1, icon: j.icon }));
    for (const e of ENTRIES) {
      const p = this.places?.[e.id];
      if (!p) continue;
      const k = found.has(e.id), big = this.named?.has(e.id); // a house or a place of its own: before what is in it
      out.push({ key: e.id, kind: k ? 'found' : 'q', id: e.id, p, rank: (k ? 2 : 4) + (big ? 0 : 1) });
    }
    return out;
  }
  drawMap() {
    const g = this.game;
    this.pins = this.collect();
    const dest = g?.guide.dest;
    this.pinBox.innerHTML = this.pins.map((m, k) => {
      if (m.kind === 'way') return `<button class="j-pin way${m.known ? ' known' : ''}" data-pin="${k}"><img${m.known ? '' : ' class="grey"'} src="${pic('way-' + m.id)}" alt=""><i>${mapmark(m.known ? 'horse' : 'post')}</i>${m.known ? `<span>${esc(this.t(m.name))}</span>` : ''}</button>`;
      const name = m.kind === 'found' && m.rank === 2 ? `<span>${nameHTML(BY_ID[m.id], this.ui.state.lang)}</span>` : ''; // a found house or place is named
      return `<button class="j-pin ${m.kind}" data-pin="${k}">${m.kind === 'job' ? mapmark(m.icon) : m.kind === 'q' ? '?' : mapmark(m.id === 'serge' ? 'post' : BY_ID[m.id].category)}${name}</button>`;
    }).join('') + '<i class="j-pin dest"></i><i class="j-pin me"></i>';
    this.pinEls = [...this.pinBox.children];
    this.destEl = this.pinEls[this.pins.length]; this.meEl = this.pinEls[this.pins.length + 1];
    for (const m of this.pins) m.uv = toMap(m.p.x, m.p.z);
    this.me = g ? toMap(g.player.pos.x, g.player.pos.z) : [0.5, 0.5]; this.pinSc = 0;
    this.placeDest(dest);
    if (!this.view) this.centre(g ? g.player.pos : { x: M.cx, z: M.cz }, WIDE);
    this.apply(true);
    this.select(this.sel && this.pins.find((m) => m.key === this.sel.key) || null);
  }
  placeDest(dest) {
    const p = dest?.at;
    this.destEl.classList.toggle('on', !!p);
    this.dest = p ? toMap(p.x, p.z) : null; // (the dashes run from the player to it: `redraw`)
    this.pinSc = 0;
    if (this.view) this.apply();
  }
  // the map's box and the local px per px of the screen (the window is zoomed on a big screen), measured once a
  // showing or resize: a read per mouse event would force a layout each time
  size() { return (this.sz ||= this.map.clientWidth ? { w: this.map.clientWidth, h: this.map.clientHeight || 1 } : null) || { w: 1, h: 1 }; }
  landed() { this.sz = this.rt = null; if (this.tab === 'map' && this.view) this.apply(true); } // the book has come to rest: where the map lies is measured afresh
  ratio() { if (!this.rt) { const r = this.map.getBoundingClientRect(); if (!r.width) return 1; this.rt = { k: this.map.clientWidth / r.width, x: r.left, y: r.top }; } return this.rt.k; }
  limits() { const { w, h } = this.size(); return { min: Math.min(w, h) / U, max: (2 * M.half / U) / 0.1 }; } // from the whole alaas to 10 cm a pixel
  // show `span` metres across (null: the scale as it is), centred on a world point
  centre(p, span) {
    const { w, h } = this.size(), L = this.limits(), [u, v] = toMap(p.x, p.z);
    const sc = span ? Math.min(L.max, Math.max(L.min, Math.min(w, h) / (span / (2 * M.half) * U))) : this.view.sc;
    this.view = { sc, tx: w / 2 - u * U * sc, ty: h / 2 - v * U * sc };
  }
  // the scale glides to where it is asked, round the point under the cursor; `now`: at once (two fingers)
  zoom(f, x, y, now) {
    const v = this.view, { w, h } = this.size(), L = this.limits(), from = this.goal?.sc || v.sc;
    const sc = Math.min(L.max, Math.max(L.min, from * f));
    this.vel = this.fly = null; this.run = false;
    this.goal = { sc, x: x ?? w / 2, y: y ?? h / 2 };
    if (now || CALM.matches) { this.scale(sc); this.goal = null; this.apply(); } else this.glide();
  }
  scale(sc) {
    const v = this.view, { x, y } = this.goal, k = sc / v.sc;
    v.tx = x - (x - v.tx) * k; v.ty = y - (y - v.ty) * k; v.sc = sc;
  }
  pan(dx, dy) {
    const t = performance.now(), p = this.vel, d = Math.max(4, t - (p?.t || 0)), k = p && d < 80 ? 0.35 : 1;
    this.vel = { t, x: (p && k < 1 ? p.x : 0) * (1 - k) + dx / d * k, y: (p && k < 1 ? p.y : 0) * (1 - k) + dy / d * k };
    if (k === 1) this.vel.x = this.vel.y = 0; // (the first move of a drag)
    if (this.goal) { this.goal.x += dx; this.goal.y += dy; }
    this.view.tx += dx; this.view.ty += dy; this.apply();
  }
  grab() { this.vel = null; this.run = false; this.fly = null; }
  // let go while it moves: it runs on a little and comes to rest
  loose() {
    const v = this.vel;
    this.run = !!v && performance.now() - v.t < 60 && Math.hypot(v.x, v.y) > 0.12 && !CALM.matches;
    if (this.run) this.glide();
  }
  // the view goes over to a world point, `span` metres across
  glideTo(p, span) {
    const a = { ...this.view };
    this.still(); this.centre(p, span);
    const b = this.view;
    if (CALM.matches) { this.apply(true); return; }
    const { w, h } = this.size(), at = (v) => [(w / 2 - v.tx) / v.sc, (h / 2 - v.ty) / v.sc];
    this.view = a; this.fly = { t: 0, a: [...at(a), Math.log(a.sc)], b: [...at(b), Math.log(b.sc)] };
    this.glide();
  }
  still() { this.goal = this.fly = this.vel = null; this.run = false; }
  glide() { this.last ??= performance.now(); this.raf ||= requestAnimationFrame((t) => this.frame(t)); }
  // a displayed frame of the map: its gliding, then the drawing, once however many mouse events there were
  frame(t) {
    this.raf = 0;
    if (this.tab !== 'map' || !this.view || !this.shown) { this.still(); this.last = null; return; }
    const v = this.view, dt = Math.min(0.05, Math.max(0, (t - (this.last ?? t)) / 1000)) || 1 / 120;
    this.last = t;
    if (this.fly) {
      const f = this.fly, { w, h } = this.size();
      f.t = Math.min(1, f.t + dt / 0.45);
      const e = 1 - (1 - f.t) ** 3, [x, y, l] = f.a.map((q, k) => q + (f.b[k] - q) * e);
      v.sc = Math.exp(l); v.tx = w / 2 - x * v.sc; v.ty = h / 2 - y * v.sc;
      if (f.t === 1) this.fly = null;
    }
    if (this.goal) {
      const l = Math.log(this.goal.sc / v.sc), end = Math.abs(l) < 0.003;
      this.scale(end ? this.goal.sc : v.sc * Math.exp(l * (1 - Math.exp(-dt / 0.065))));
      if (end) this.goal = null;
    }
    if (this.run) {
      const q = this.vel, k = Math.exp(-dt / 0.24);
      v.tx += q.x * dt * 1000; v.ty += q.y * dt * 1000; q.x *= k; q.y *= k;
      if (Math.hypot(q.x, q.y) < 0.02) { this.run = false; this.vel = null; }
    }
    this.clamp(); this.paint();
    if (this.fly || this.goal || this.run) this.glide(); else this.last = null;
  }
  // the window's middle stays on the map (its edges fade into the bark), so the player can stand in the middle anywhere
  clamp() {
    const v = this.view, { w, h } = this.size(), S = U * v.sc;
    v.tx = Math.min(w / 2, Math.max(w / 2 - S, v.tx)); v.ty = Math.min(h / 2, Math.max(h / 2 - S, v.ty));
  }
  apply(force = false) {
    if (force) { this.still(); cancelAnimationFrame(this.raf); this.raf = 0; this.last = null; this.clamp(); this.paint(true); } else this.glide();
  }
  // the world in view, metres from the map's corner, `m` px wider all round
  inView(m = 0) { const v = this.view, { w, h } = this.size(), k = 2 * M.half / (U * v.sc); return { x0: (-v.tx - m) * k, x1: (w - v.tx + m) * k, z0: (-v.ty - m) * k, z1: (h - v.ty + m) * k }; }
  paint(force = false) {
    const v = this.view;
    if (!v) return;
    if (force) this.pinSc = 0;
    this.redraw();
    this.movePins();
    const step = Math.round(Math.log2(v.sc) * 4);
    if (step !== this.step || force) { this.step = step; this.thin(); }
    // the close squares for what is in view, a few times a second while it moves and once at rest
    const t = performance.now();
    if (t - (this.asked || 0) > 140) this.ask(t);
    clearTimeout(this.settleT);
    this.settleT = setTimeout(() => { if (this.view && this.ui.open === 'journal' && this.tab === 'map') { this.sz = this.rt = null; this.ask(performance.now()); this.thin(); } }, 160);
  }
  ask(t) { this.asked = t; this.tiles.update(2 * M.half / (U * this.view.sc) / this.dev(), this.inView(40)); }
  dev() { return Math.min(2, devicePixelRatio || 1) / this.ratio(); } // device px a local px
  // The land, the houses and the way to the goal, on one canvas as big as the window onto them.
  redraw() {
    const v = this.view, c = this.cv, { w, h } = this.size();
    if (!v || w < 2 || this.tab !== 'map') return;
    const d = this.dev(), W = Math.round(w * d), H = Math.round(h * d), g = this.g2 ||= c.getContext('2d');
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    const S = U * v.sc * d, X = v.tx * d, Y = v.ty * d, r = this.inView(), small = this.game?.hud?.pic;
    // the small map's copy, already unpacked, while it has the pixels: Safari unpacks the big one anew when it has been
    // away a while (a late frame as the book opens)
    const land = small && S <= small.width * 1.1 ? small : this.land, n = land.naturalWidth || land.width;
    if (n) { // (only the part in view)
      const k = n / S, x0 = Math.max(0, X), y0 = Math.max(0, Y), x1 = Math.min(W, X + S), y1 = Math.min(H, Y + S);
      g.imageSmoothingQuality = k > 1.5 ? 'high' : 'low';
      g.drawImage(land, (x0 - X) * k, (y0 - Y) * k, (x1 - x0) * k, (y1 - y0) * k, x0, y0, x1 - x0, y1 - y0);
    }
    const m = S / (2 * M.half);
    this.tiles.each(r, (pic, x, z, s) => { const a = Math.round(X + x * m), b = Math.round(Y + z * m); g.drawImage(pic, a, b, Math.round(X + (x + s) * m) - a, Math.round(Y + (z + s) * m) - b); });
    g.setTransform(v.sc * d, 0, 0, v.sc * d, X, Y);
    g.lineCap = g.lineJoin = 'round';
    for (const { k, p } of this.shapesUp) this.ink(g, INK[k], p);
    if (this.dest && this.me) {
      const p = new Path2D(); p.moveTo(this.me[0] * U, this.me[1] * U); p.lineTo(this.dest[0] * U, this.dest[1] * U);
      this.ink(g, [null, 'rgba(255,243,214,.95)', 6], p); this.ink(g, [null, '#c46a00', 3.2, [9, 8]], p);
    }
  }
  ink(g, [fill, line, width, dash], p) {
    const px = 1 / this.view.sc;
    if (fill) { g.fillStyle = fill; g.fill(p); }
    if (line) { g.strokeStyle = line; g.lineWidth = width * px; g.setLineDash(dash ? dash.map((q) => q * px) : []); g.stroke(p); }
  }
  // The markers keep their size: moved with the map as one, placed anew only when the scale changes; those far out of view are not drawn.
  movePins() {
    const v = this.view, d = this.dev(), r = (q) => Math.round(q * d) / d;
    if (!this.pinEls?.length || !this.me) return;
    this.pinBox.style.transform = `translate(${r(v.tx)}px,${r(v.ty)}px)`;
    const far = !this.cull || Math.abs(v.tx - this.cull[0]) + Math.abs(v.ty - this.cull[1]) > 160, S = U * v.sc;
    if (this.pinSc === v.sc && !far) return;
    const { w, h } = this.size(), place = (el, [a, b], more = '') => {
      const x = a * S, y = b * S, out = x + v.tx < -320 || x + v.tx > w + 320 || y + v.ty < -240 || y + v.ty > h + 240;
      if (el.out !== out) { el.out = out; el.classList.toggle('away', out); }
      if (!out) el.style.transform = `translate(${r(x)}px,${r(y)}px)${more}`;
    };
    this.pins.forEach((m, k) => place(this.pinEls[k], m.uv));
    place(this.meEl, this.me, ` rotate(${-(this.game?.player.yaw || 0)}rad)`);
    if (this.dest) place(this.destEl, this.dest);
    this.pinSc = v.sc; this.cull = [v.tx, v.ty];
  }
  // Markers that would sit on one another: the more important one stays, the others wait for a closer look.
  thin() {
    const sc = this.view.sc, kept = [], order = this.pins.map((m, k) => k).sort((a, b) => this.rankOf(this.pins[a]) - this.rankOf(this.pins[b]));
    for (const k of order) {
      const m = this.pins[k], [u, v] = m.uv, x = u * U * sc, y = v * U * sc;
      const hide = kept.some(([kx, ky]) => Math.abs(kx - x) < 24 && Math.abs(ky - y) < 24);
      if (!hide) kept.push([x, y, k]);
      this.pinEls[k].classList.toggle('off', hide);
    }
    this.label(kept);
  }
  // The names of the kept markers: below, above, right or left of their marker, wherever they cover no marker and
  // no other name (the more important first); with no room, none until a closer look.
  label(kept) {
    const sc = this.view.sc, R = 2, boxes = kept.map(([x, y, k]) => { const h = this.pins[k].kind === 'way' ? 24 : this.pins[k].kind === 'job' ? 15 : 12; return [x - h, y - h, x + h, y + h]; });
    if (this.me) { const [a, b] = this.me.map((q) => q * U * sc); boxes.push([a - 15, b - 15, a + 15, b + 15]); }
    if (this.dest) { const [x, y] = this.dest.map((q) => q * U * sc); boxes.push([x - 12, y - 30, x + 12, y + 2]); }
    const hit = (a) => boxes.some((b) => a[0] < b[2] + R && a[2] > b[0] - R && a[1] < b[3] + R && a[3] > b[1] - R);
    for (const [x, y, k] of kept) {
      const m = this.pins[k], el = this.pinEls[k], sp = el.querySelector(':scope > span');
      if (!sp) continue;
      if (!m.lw) { m.lw = sp.offsetWidth; m.lh = sp.offsetHeight; }
      const w = m.lw || 60, h = m.lh || 16, r = m.kind === 'way' ? 24 : m.kind === 'job' ? 14 : 11;
      const at = [['b', x - w / 2, y + r + 3], ['t', x - w / 2, y - r - 3 - h], ['r', x + r + 4, y - h / 2], ['l', x - r - 4 - w, y - h / 2]]
        .map(([s, l, t]) => [s, [l, t, l + w, t + h]]).find(([, a]) => !hit(a));
      el.classList.toggle('nolab', !at);
      if (at) { el.dataset.lp = at[0]; boxes.push(at[1]); }
    }
  }
  rankOf(m) { return this.sel?.key === m.key ? 0 : m.rank; }
  // choose a marker (null: none): what it is, and what can be done with it
  select(m) {
    this.sel = m;
    this.pins.forEach((x, k) => this.pinEls[k]?.classList.toggle('on', x === m));
    this.selBox.classList.toggle('on', !!m); this.selBox.classList.toggle('ask', !!this.asking);
    if (!m) return;
    const g = this.game, going = g?.guide.dest?.key === m.key;
    let name, img = '', read = '', hint = going ? T.leading : T.leadHint, lead = true;
    const btn = (cls, data, ic, label) => `<button class="j-do ${cls}" ${data}>${ic}<span>${esc(this.t(label))}</span></button>`;
    if (m.kind === 'way') {
      name = `<b>${esc(this.t(m.known ? m.name : T.wayUnknown))}</b>`; hint = m.known ? T.rideAsk : going ? T.leading : T.wayHint; lead = !m.known; // (a found post is ridden to: no need to be led)
      img = `<img${m.known ? '' : ' class="grey"'} src="${pic('way-' + m.id)}" alt="">`;
      if (m.known) read = btn('ride', `data-answer="1"`, mapmark('horse'), T.rideHere) + btn('no', `data-answer=""`, '', T.notNow);
    } else if (m.kind === 'job') {
      const j = WORKS.find((x) => x.id === m.id), w = this.ui.state.work || {}, done = j.done(w);
      name = `<b>${esc(this.t(j.name))}</b>${done ? `<small>${j.made(w).filter(([, n]) => n > 0).map(([ic, n, unit]) => `<span>${icon(ic)}${n}${unit || ''}</span>`).join('')}</small>` : ''}`;
      img = `<img${done ? '' : ' class="grey"'} src="${pic(JOB_PICS[j.id] || j.entry)}" alt="">`;
    } else {
      const e = BY_ID[m.id], k = m.kind === 'found';
      name = k ? `<b>${nameHTML(e, this.ui.state.lang)}</b><small>${esc(this.t(this.cats[e.category]))}</small>` : `<b>${esc(this.t(T.unknown))}</b>`;
      img = this.thumb(m.id, k);
      if (k) read = btn('read', `data-open="${m.id}"`, icon('eye'), T.readMore);
    }
    this.selBox.innerHTML = `<span class="j-thumb">${img}</span><span class="j-name">${name}<em>${esc(this.t(hint))}</em></span><span class="j-dos">${read}${lead ? btn(`go${going ? ' on' : ''}`, `data-go="${esc(m.key)}"`, icon('nav'), going ? T.leadStop : T.lead) : ''}</span>`;
    this.thin();
  }
  // a found hitching post, chosen, asks whether to travel there (from wherever the player is): its two buttons, or E / Enter and Esc
  get asking() { return this.tab === 'map' && this.sel?.kind === 'way' && this.sel.known; }
  answer(yes) { if (yes) this.game?.interact.ways.ride(this.sel.id); else this.select(null); }
  // show a marker on the map (from the lists): the map leaf, centred on it, chosen
  find(key) {
    this.show('map');
    const me = this.game?.player.pos, d = (x) => (me ? Math.hypot(x.p.x - me.x, x.p.z - me.z) : 0);
    const m = this.pins.filter((x) => x.key === key || x.key.startsWith(key + '#')).sort((a, b) => d(a) - d(b))[0]; // (a job's nearest place)
    if (!m) return;
    this.centre(m.p, m.kind === 'way' ? 260 : 70);
    this.apply(true);
    this.select(m);
  }
  // be led to the chosen marker (again: no longer)
  go(key) {
    const g = this.game, m = this.pins.find((x) => x.key === key);
    if (!g || !m) return;
    if (g.guide.dest?.key === key) g.guide.clear(); else if (m.kind === 'q' || m.kind === 'found') g.guide.go({ key, id: m.id, at: m.p }); else g.guide.go({ key, job: m.kind === 'job' ? m.id : undefined, at: m.p });
    this.placeDest(g.guide.dest);
    this.select(m);
  }
  // a tap on the bare map: the gold marker there (on it: taken away); with a marker chosen: only lets it go
  tapAt(x, y) {
    const g = this.game, v = this.view;
    if (this.sel) { this.select(null); return; }
    if (!g) return;
    const u = (x - v.tx) / (U * v.sc), w = (y - v.ty) / (U * v.sc);
    if (u < 0 || u > 1 || w < 0 || w > 1) return;
    const wx = M.cx - M.half + u * 2 * M.half, wz = M.cz - M.half + w * 2 * M.half, d = g.guide.dest;
    if (d?.at && Math.hypot(d.at.x - wx, d.at.z - wz) * (U * v.sc) / (2 * M.half) < 22) g.guide.clear();
    else g.guide.go({ key: 'spot', at: new g.player.pos.constructor(wx, g.world.groundAt(wx, wz) + 1, wz) });
    this.placeDest(g.guide.dest);
  }

  // src/ui/prewarm.js: a marker of every kind and the chosen marker's pane, to be painted once while loading
  demo() {
    const at = (x, y) => `style="left:${x}%;top:${y}%"`;
    this.pins = []; this.pinEls = [];
    const named = (lp, x, cls = '') => `<button class="j-pin found${cls}" data-lp="${lp}" ${at(x, 40)}><span><span class="nm"><span class="nm-s">Алаас</span><span class="nm-l">Alaas</span></span></span></button>`; // a name on each side, one with none (`label`)
    this.pinBox.innerHTML = `${named('b', 40)}${named('t', 30)}${named('r', 20)}${named('l', 10)}${named('b', 5, ' nolab')}<button class="j-pin q" ${at(45, 45)}>?</button><button class="j-pin found" ${at(47, 45)}>${mapmark('dwelling')}</button><button class="j-pin job on" ${at(50, 50)}>${mapmark('axe')}</button><button class="j-pin way" ${at(52, 45)}><i>${mapmark('post')}</i></button><button class="j-pin way known" ${at(54, 45)}>${mapmark('horse')}<span>Алаас</span></button>
      <i class="j-pin dest on" ${at(55, 55)}></i><i class="j-pin me" ${at(60, 60)}></i>`;
    this.selBox.className = 'j-sel pane on';
    this.selBox.innerHTML = `<span class="j-thumb"></span><span class="j-name"><b><span class="nm"><span class="nm-s">Алаас</span><span class="nm-l">Alaas</span></span></b><small><span>${icon('log')}1</span></small><em>Алаас</em></span><span class="j-dos"><button class="j-do read">${icon('eye')}<span>Алаас</span></button><button class="j-do ride">${mapmark('horse')}<span>Алаас</span></button>
      <button class="j-do go">${icon('nav')}<span>Алаас</span></button><button class="j-do go on">${icon('nav')}<span>Алаас</span></button></span>`;
    this.tiles.open(); this.me = null; this.view = { sc: 0.6, tx: 0, ty: 0 }; this.redraw();
  }
  reset() { flat(); this.still(); this.tiles.clear(); this.cv.width = this.cv.height = 0; this.dest = null; this.view = null; this.sel = null; this.pins = []; this.pinEls = []; this.pinBox.innerHTML = ''; this.selBox.className = 'j-sel pane'; this.selBox.innerHTML = ''; this.tab = 'map'; this.page = null; this.shown = false; }

  wire() {
    const ui = this.ui;
    this.el.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('.sel')) return;
      if (t.closest('[data-act=close]') || t === this.el) { ui.onAction?.('close'); return; }
      const tab = t.closest('[data-tab]'), z = t.closest('[data-zoom]'), pin = t.closest('[data-pin]'), go = t.closest('[data-go]'), open = t.closest('[data-open]'), ride = t.closest('[data-answer]'), way = t.closest('[data-way]'), seek = t.closest('[data-seek]');
      const job = t.closest('[data-job]'), entry = t.closest('[data-entry]');
      if (tab) { if (ui.leaf) ui.onAction?.('leaf', tab.dataset.tab); else this.show(tab.dataset.tab); }
      else if (z) { if (+z.dataset.zoom) this.zoom(+z.dataset.zoom > 0 ? 1.6 : 1 / 1.6); else if (this.game) { this.glideTo(this.game.player.pos, 120); } }
      else if (pin) { if (e.isTrusted) return; this.select(this.pins[+pin.dataset.pin]); } // (the drawn cursor's click; a real pointer's tap is taken on the map below)
      else if (go) this.go(go.dataset.go);
      else if (ride) this.answer(!!ride.dataset.answer);
      else if (way) this.find('way:' + way.dataset.way);
      else if (seek) this.find(seek.dataset.seek);
      else if (open) ui.onAction?.('open', open.dataset.open, null, 'journal');
      else if (job) this.find('job:' + job.dataset.job);
      else if (entry) { if (ui.state.found.has(entry.dataset.entry)) { this.away = true; ui.onAction?.('open', entry.dataset.entry, null, 'journal'); } else this.find(entry.dataset.entry); }
    });
    // a free pointer or fingers on the map: one drags, two pinch; a short still touch is a tap
    const pts = new Map();
    let moved = 0, pinch = 0, t0 = 0, onPin = null;
    const local = (e) => { const k = this.ratio(), r = this.rt || { x: 0, y: 0 }; return [(e.clientX - r.x) * k, (e.clientY - r.y) * k]; };
    this.map.addEventListener('pointerdown', (e) => {
      if (document.pointerLockElement || e.target.closest('.j-ctl, .j-sel')) return;
      pts.set(e.pointerId, local(e)); this.grab();
      if (pts.size === 1) { moved = 0; t0 = performance.now(); onPin = e.target.closest('[data-pin]'); } // (a drag may start on a marker)
      pinch = 0;
      this.map.setPointerCapture?.(e.pointerId);
    });
    this.map.addEventListener('pointermove', (e) => {
      const a = pts.get(e.pointerId);
      if (!a) return;
      const p = local(e);
      if (pts.size === 1) { this.pan(p[0] - a[0], p[1] - a[1]); moved += Math.abs(p[0] - a[0]) + Math.abs(p[1] - a[1]); }
      pts.set(e.pointerId, p);
      if (pts.size === 2) {
        const [p1, p2] = [...pts.values()], d = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]);
        if (pinch) this.zoom(d / pinch, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, true);
        pinch = d; moved += 99;
      }
    });
    const up = (e) => {
      const a = pts.get(e.pointerId);
      if (!a) return;
      pts.delete(e.pointerId); pinch = 0;
      if (!pts.size) this.loose();
      if (pts.size || moved >= 8 || performance.now() - t0 > 400 || e.type !== 'pointerup') return;
      if (onPin) this.select(this.pins[+onPin.dataset.pin]); else this.tapAt(a[0], a[1]);
    };
    this.map.addEventListener('pointerup', up); this.map.addEventListener('pointercancel', up);
    this.map.addEventListener('wheel', (e) => {
      if (document.pointerLockElement) return;
      const p = local(e);
      this.zoom(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016)), p[0], p[1]);
    }, { passive: true });
    addEventListener('resize', () => { ui.seatLeaf(); this.sz = this.rt = null; if (ui.open === 'journal' && this.tab === 'map' && this.view) this.apply(true); });
  }
  // the drawn cursor (pointer locked): a drag, the wheel, a click on the bare map, at screen px
  cursorPan(dx, dy) { const k = this.ratio(); this.pan(dx * k, dy * k); }
  cursorZoom(dy, x, y) { const k = this.ratio(), r = this.rt || { x: 0, y: 0 }; this.zoom(Math.exp(-dy * 0.0016), (x - r.x) * k, (y - r.y) * k); }
  cursorTap(x, y) { const k = this.ratio(), r = this.rt || { x: 0, y: 0 }; this.tapAt((x - r.x) * k, (y - r.y) * k); }
}
