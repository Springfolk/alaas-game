// The journal (docs/ui.md): a book of birch bark open on one of four leaves, turned by its leather tabs. The map: the alaas drawn from above (baked by
// tools/bake-map.mjs), dragged and zoomed (finger, pinch, wheel, the drawn cursor), with the buildings, the player's
// place and facing, a small drawing by kind where a found thing is, a "?" where one waits, a green one at each place of
// a job, the names of the found houses and places; choosing a marker shows what it is, with a button to look at it
// closer (found) and one to be led there (the finder, src/ui/guide.js: dashes run there from the player), or at a found
// hitching post one to ride there; a tap on the bare map puts the gold pin there. Finds: the entries as pictures, by kind. Work: each job as a picture with what the hands have made. DOM only; built once, filled when shown.
import ENTRIES from '../data/entries.json';
import JOURNAL from '../data/journal.json';
import { versioned } from '../load/assetv.js';
import { WORKS } from '../interact/work/list.js';
import { VIEWS } from './stage.js';
import { icon } from './icons.js';
import { mapmark } from './mapmarks.js';
import { nameHTML, sakha } from './names.js';
import { T } from './i18n.js';
import { MapTiles } from './maptiles.js';
import RIDDLES from '../data/riddles.json';
import { WAYS } from '../world/ways.js';
import { turnLeaf, flat } from './leaf.js';

const BY_ID = Object.fromEntries(ENTRIES.map((e) => [e.id, e]));
export const MAP = JOURNAL.map;
const M = MAP; // { size, cx, cz, half }: the world square the picture covers
const U = 1000; // the map layer's own size, px
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const src = (s) => versioned(import.meta.env.BASE_URL + s);
const pic = (name) => esc(src(`assets/ui/journal/${name}.webp`));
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
const SHAPES = { urasa: 'round', balagan: 'box', ampaar: 'box', kuruo: 'pen', sele: 'pen', hayfield: 'pen', serge: 'post', 'sacred-birch': 'tree' };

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
      <nav class="j-tabs">${TABS.map(([id, ic]) => `<button data-tab="${id}">${icon(ic)}<span></span></button>`).join('')}</nav>
      <div class="j-body">
        <div class="j-leaf j-map" data-leaf="map" data-map>
          <div class="j-world"><img alt="" draggable="false" decoding="sync"><div class="j-tiles"></div><svg viewBox="0 0 ${U} ${U}"></svg><svg class="j-route" viewBox="0 0 ${U} ${U}"><line/><line/></svg><div class="j-pins"></div></div>
          <div class="j-ctl"><button data-zoom="1">${icon('plus')}</button><button data-zoom="-1">${icon('minus')}</button><button data-zoom="0">${icon('me')}</button></div>
          <div class="j-sel pane"></div>
        </div>
        <div class="j-leaf j-list client" data-leaf="finds"></div>
        <div class="j-leaf j-list client work" data-leaf="work"></div>
        <div class="j-leaf j-list client riddles" data-leaf="riddles"></div>
      </div>
    </div>`;
    const $ = (s) => this.el.querySelector(s);
    this.map = $('.j-map'); this.world = $('.j-world'); this.pinBox = $('.j-pins'); this.selBox = $('.j-sel'); this.svg = $('.j-world svg'); this.route = [...this.el.querySelectorAll('.j-route line')];
    $('.j-world img').src = src('assets/ui/journal/map.webp');
    this.tiles = new MapTiles($('.j-tiles'), M); // close up: drawn squares over it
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
    const shapes = [];
    this.shapes = []; // … and in metres, for the small map (src/ui/hud.js)
    this.paths = []; // the paths trodden round the houses: [{w, pts: [[x, z] …]}] (the land's own are in the map's picture)
    for (const p of game.world.placed) for (const path of p.object?.userData.paths || []) {
      const pts = path.pts.map(([x, z]) => { const v = p.object.localToWorld(p.object.position.clone().set(x, 0, z)); return [v.x, v.z]; });
      this.paths.push({ w: path.w, pts });
      shapes.push(`<polyline class="m-path" points="${pts.map(([x, z]) => toMap(x, z).map((q) => (q * U).toFixed(2)).join(',')).join(' ')}"/>`);
    }
    for (const p of game.world.placed) {
      const kind = SHAPES[p.model];
      if (!kind || !p.object) continue;
      const b = game.guide.box(p.object); if (kind !== 'post') this.shapes.push({ kind, x0: b.min.x, z0: b.min.z, x1: b.max.x, z1: b.max.z });
      const [u0, v0] = toMap(b.min.x, b.min.z), [u1, v1] = toMap(b.max.x, b.max.z);
      const x = u0 * U, y = v0 * U, w = (u1 - u0) * U, h = (v1 - v0) * U, cx = x + w / 2, cy = y + h / 2;
      if (kind === 'round') shapes.push(`<circle class="m-house" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(Math.min(w, h) / 2).toFixed(2)}"/><circle class="m-dot" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r=".6"/>`);
      else if (kind === 'box') shapes.push(`<rect class="m-house" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx=".8"/>`);
      else if (kind === 'pen') shapes.push(`<rect class="m-pen" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx=".5"/>`);
      else if (kind === 'post') shapes.push(`<circle class="m-post" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r=".9"/>`);
      else shapes.push(`<circle class="m-tree" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${Math.max(3, Math.min(w, h) / 2).toFixed(2)}"/>`);
    }
    // open shelters (the smithy, the saddle's): their roofs round the thing they cover, turned as it stands
    for (const it of its) {
      const r = SHEDS[it.entry];
      if (!r || !it.target?.isMesh) continue;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const w = it.target.localToWorld(it.target.position.clone().set(a * r[0], 0, b * r[1])), [u, v] = toMap(w.x, w.z);
        return `${(u * U).toFixed(2)},${(v * U).toFixed(2)}`;
      });
      shapes.push(`<polygon class="m-house" points="${pts.join(' ')}"/>`);
    }
    this.svg.innerHTML = shapes.join('');
  }

  // ── the window ──
  // `here`: the map comes up round the player (at the scale it was left at)
  show(tab = this.tab, here = false, sel) {
    if (!this.shown || tab === this.tab) { flat(); this.draw(tab, here, sel); return; }
    const k = (id) => TABS.findIndex((t) => t[0] === id);
    this.game?.audio?.play('page');
    turnLeaf(this.el, () => this.draw(tab, here, sel), k(tab) > k(this.tab)); // a leaf of the book turns, forwards or back
  }
  closed() { flat(); this.tiles.clear(); this.shown = false; } // (their pictures go)
  draw(tab, here, sel) {
    const ui = this.ui, found = ui.state.found, n = found.size;
    this.shown = true;
    this.tab = tab; this.el.querySelector('.jw').dataset.on = tab; this.sz = this.rt = null;
    if (here && this.view && this.game) { this.sel = null; this.centre(this.game.player.pos, null); }
    const $ = (s) => this.el.querySelector(s);
    $('h2').textContent = this.t(this.title);
    $('.j-count i').style.setProperty('--p', n / ENTRIES.length);
    $('.j-count span').innerHTML = `<b>${n}</b> / ${ENTRIES.length}`;
    $('.j-lang').innerHTML = ui.langSelect(false);
    TABS.forEach(([id, , label], k) => { const b = this.el.querySelectorAll('.j-tabs button')[k]; b.classList.toggle('on', id === tab); b.lastChild.textContent = this.t(label); });
    for (const l of this.el.querySelectorAll('.jw > .j-body > .j-leaf')) if (!l.closest('.leaf')) l.classList.toggle('on', l.dataset.leaf === tab);
    if (tab !== 'map') this.tiles.clear();
    if (tab === 'map') this.drawMap();
    else if (tab === 'finds') this.drawFinds($('[data-leaf=finds]'));
    else if (tab === 'work') this.drawWork($('[data-leaf=work]'));
    else this.drawRiddles($('[data-leaf=riddles]'), sel);
  }
  // The riddles (src/interact/ways.js): what they are and how one is solved, as steps; then each on its slip of bark:
  // not found yet, it shows its post on the map; in hand: the riddle, and where its answer is; solved: the answer. `sel`: the slip just found.
  drawRiddles(box, sel) {
    const have = this.game?.save.riddles || {}, lang = this.ui.state.lang;
    const t = (k) => esc(this.t(T[k])), kb = '<kbd class="kb">E</kbd>';
    const step = (n, art, k) => `<li><i>${n}</i><span class="rd-art">${art}</span><span>${t(k)}</span></li>`;
    box.innerHTML = `<div class="rhow"><p>${t('rdWhat')}</p><ol>${step(1, mapmark('post'), 'rd1')}${step(2, icon('riddle'), 'rd2')}${step(3, `${kb}${icon('eye')}`, 'rd3')}${step(4, icon('check'), 'rd4')}</ol></div>
      <div class="rg">${RIDDLES.riddles.map((r) => {
      const s = have[r.id], e = BY_ID[r.answers[0]];
      if (s === undefined) return `<button class="rs blank" data-way="${r.way}"><span class="r-ic">${mapmark('post')}</span><p>${t('wayUnknown')}<small>${t('rdWhere')}</small></p></button>`;
      const own = lang === 'sah' ? '' : `<small>${esc(r[lang])}</small>`, text = `<p>${esc(sakha(r.sah, lang))}${own}</p>`;
      return s ? `<button data-entry="${e.id}" class="rs solved${sel === r.id ? ' new' : ''}">${text}<span class="ra">${this.thumb(e.id, true)}<b>${icon('check')}${nameHTML(e, lang)}</b><small>${esc(sakha(r.answer, lang))}</small></span></button>`
        : `<button data-seek="${e.id}" class="rs held${sel === r.id ? ' new' : ''}">${text}<span class="ra ask"><b>${t('rdAsk')}</b><em>${icon('map')}${t('rdWhere')}</em></span></button>`;
    }).join('')}</div>`;
    box.scrollTop = 0;
    if (sel) box.querySelector('.new')?.scrollIntoView({ block: 'center' });
  }
  // the whole alaas with its hitching posts, one chosen (none: the nearest found other than `but`)
  ways(but) {
    this.sel = null;
    this.centre({ x: 40, z: -70 }, 760);
    this.apply(true);
    const m = this.pins.find((x) => x.kind === 'way' && x.known && x.id !== but) || this.pins.find((x) => x.kind === 'way' && !x.known);
    if (m) this.select(m);
  }
  thumb(id, known) {
    const v = VIEWS[id] || {}, im = this.ui.images[id]?.[0];
    if (v.photo) return known && im ? `<img src="${esc(src(im.src.replace(/^(\.\/|public\/)/, '')))}" alt="" loading="lazy" decoding="async">` : '';
    return `<img src="${pic(known ? id : id + '.s')}" alt="" loading="lazy" decoding="async">`;
  }
  drawFinds(box) {
    const found = this.ui.state.found, groups = {};
    for (const e of ENTRIES) (groups[e.category] ||= []).push(e);
    const tile = (e) => (found.has(e.id) ? `<button class="jt" data-entry="${e.id}">${this.thumb(e.id, true)}<b>${nameHTML(e, this.ui.state.lang)}</b></button>`
      : `<button class="jt q" data-entry="${e.id}" aria-label="?">${this.thumb(e.id, false)}<i>?</i></button>`);
    const top = box.scrollTop;
    box.innerHTML = `<div class="j-cols">${Object.keys(this.cats).filter((c) => groups[c]).map((c) => `<section class="jgrp"><h4>${esc(this.t(this.cats[c]))}</h4><div class="jg">${groups[c].map(tile).join('')}</div></section>`).join('')}</div>`;
    box.scrollTop = top;
  }
  drawWork(box) {
    const w = this.ui.state.work || {};
    box.innerHTML = `<div class="jg work">${WORKS.map((job) => {
      const done = job.done(w), name = JOB_PICS[job.id] || job.entry;
      const got = done ? job.made(w).filter(([, n]) => n > 0).map(([ic, n, unit]) => `<span>${icon(ic)}${n}${unit || ''}</span>`).join('') : '';
      return `<button class="jt job${done ? '' : ' q'}" data-job="${job.id}"><img src="${pic(done ? name : name + '.s')}" alt="" loading="lazy" decoding="async"><b>${esc(this.t(job.name))}${got ? `<small>${got}</small>` : ''}</b></button>`;
    }).join('')}</div>`;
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
      const [u, v] = toMap(m.p.x, m.p.z);
      if (m.kind === 'way') return `<button class="j-pin way${m.known ? ' known' : ''}" data-pin="${k}" style="left:${(u * 100).toFixed(3)}%;top:${(v * 100).toFixed(3)}%">${mapmark(m.known ? 'horse' : 'post')}${m.known ? `<span>${esc(this.t(m.name))}</span>` : ''}</button>`;
      const name = m.kind === 'found' && m.rank === 2 ? `<span>${nameHTML(BY_ID[m.id], this.ui.state.lang)}</span>` : ''; // a found house or place is named
      return `<button class="j-pin ${m.kind}" data-pin="${k}" style="left:${(u * 100).toFixed(3)}%;top:${(v * 100).toFixed(3)}%">${m.kind === 'job' ? mapmark(m.icon) : m.kind === 'q' ? '?' : mapmark(m.id === 'serge' ? 'post' : BY_ID[m.id].category)}${name}</button>`;
    }).join('') + '<i class="j-pin dest"></i><i class="j-pin me"></i>';
    this.pinEls = [...this.pinBox.children];
    this.destEl = this.pinEls[this.pins.length]; this.meEl = this.pinEls[this.pins.length + 1];
    if (g) {
      const [u, v] = toMap(g.player.pos.x, g.player.pos.z);
      this.meEl.style.left = `${u * 100}%`; this.meEl.style.top = `${v * 100}%`;
      this.meEl.style.setProperty('--r', `${-g.player.yaw}rad`);
    }
    this.placeDest(dest);
    if (!this.view) this.centre(g ? g.player.pos : { x: M.cx, z: M.cz }, 190);
    this.apply(true);
    this.select(this.sel && this.pins.find((m) => m.key === this.sel.key) || null);
  }
  placeDest(dest) {
    const p = dest?.at;
    this.destEl.classList.toggle('on', !!p);
    if (p) { const [u, v] = toMap(p.x, p.z); this.destEl.style.left = `${u * 100}%`; this.destEl.style.top = `${v * 100}%`; }
    // the dashes from the player to it
    const me = this.game?.player.pos, a = p && me && toMap(me.x, me.z), b = a && toMap(p.x, p.z);
    for (const l of this.route) { l.style.display = b ? '' : 'none'; if (b) [['x1', a[0]], ['y1', a[1]], ['x2', b[0]], ['y2', b[1]]].forEach(([k, q]) => l.setAttribute(k, (q * U).toFixed(2))); }
  }
  // the map's box and the local px per px of the screen (the window is zoomed on a big screen), measured once a
  // showing or resize: a read per mouse event would force a layout each time
  size() { return (this.sz ||= this.map.clientWidth ? { w: this.map.clientWidth, h: this.map.clientHeight || 1 } : null) || { w: 1, h: 1 }; }
  landed() { this.sz = this.rt = null; } // the book has come to rest: where the map lies is measured afresh
  ratio() { if (!this.rt) { const r = this.map.getBoundingClientRect(); if (!r.width) return 1; this.rt = { k: this.map.clientWidth / r.width, x: r.left, y: r.top }; } return this.rt.k; }
  limits() { const { w, h } = this.size(); return { min: Math.min(w, h) / U, max: (2 * M.half / U) / 0.1 }; } // from the whole alaas to 10 cm a pixel
  // show `span` metres across (null: the scale as it is), centred on a world point
  centre(p, span) {
    const { w, h } = this.size(), L = this.limits(), [u, v] = toMap(p.x, p.z);
    const sc = span ? Math.min(L.max, Math.max(L.min, Math.min(w, h) / (span / (2 * M.half) * U))) : this.view.sc;
    this.view = { sc, tx: w / 2 - u * U * sc, ty: h / 2 - v * U * sc };
  }
  zoom(f, x, y) {
    const v = this.view, { w, h } = this.size(), L = this.limits();
    x ??= w / 2; y ??= h / 2;
    const sc = Math.min(L.max, Math.max(L.min, v.sc * f)), k = sc / v.sc;
    v.tx = x - (x - v.tx) * k; v.ty = y - (y - v.ty) * k; v.sc = sc;
    this.apply();
  }
  pan(dx, dy) { this.view.tx += dx; this.view.ty += dy; this.apply(); }
  apply(force = false) {
    const v = this.view, { w, h } = this.size(), S = U * v.sc;
    // the map fills the window; where it is smaller it sits in the middle
    v.tx = S < w ? (w - S) / 2 : Math.min(0, Math.max(w - S, v.tx)); v.ty = S < h ? (h - S) / 2 : Math.min(0, Math.max(h - S, v.ty));
    if (force) { cancelAnimationFrame(this.raf); this.raf = 0; this.paint(true); } else this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.paint(); });
  }
  // the view on the page, once a displayed frame however many mouse events moved it
  paint(force = false) {
    const v = this.view;
    if (!v) return;
    this.world.style.transform = `translate(${v.tx.toFixed(1)}px,${v.ty.toFixed(1)}px) scale(${v.sc.toFixed(4)})`;
    const step = Math.round(Math.log2(v.sc) * 4);
    if (step !== this.step || force) { this.step = step; this.world.style.setProperty('--k', (1 / v.sc).toFixed(4)); this.thin(); }
    // a layer of its own while it moves (cheap to move, drawn at the scale it had); at rest drawn again at its own
    // scale, and the close squares for what is in view
    this.world.classList.add('moving');
    clearTimeout(this.settleT);
    this.settleT = setTimeout(() => this.settle(), 180);
  }
  settle() {
    const v = this.view;
    if (!v || this.ui.open !== 'journal' || this.tab !== 'map') return;
    this.world.classList.remove('moving');
    this.sz = this.rt = null; // measured afresh for the next move
    const { w, h } = this.size(), S = U * v.sc, span = 2 * M.half, m = (px) => px / S * span;
    const dev = Math.min(2, devicePixelRatio || 1) / this.ratio(); // device px per local px
    this.tiles.update(span / S / dev, { x0: m(-v.tx), x1: m(w - v.tx), z0: m(-v.ty), z1: m(h - v.ty) });
  }
  // Markers that would sit on one another: the more important one stays, the others wait for a closer look.
  thin() {
    const sc = this.view.sc, kept = [], order = this.pins.map((m, k) => k).sort((a, b) => this.rankOf(this.pins[a]) - this.rankOf(this.pins[b]));
    for (const k of order) {
      const m = this.pins[k], [u, v] = toMap(m.p.x, m.p.z), x = u * U * sc, y = v * U * sc;
      const hide = kept.some(([kx, ky]) => Math.abs(kx - x) < 24 && Math.abs(ky - y) < 24);
      if (!hide) kept.push([x, y, k]);
      this.pinEls[k].classList.toggle('off', hide);
    }
    this.label(kept);
  }
  // The names of the kept markers: below, above, right or left of their marker, wherever they cover no marker and
  // no other name (the more important first); with no room, none until a closer look.
  label(kept) {
    const sc = this.view.sc, R = 2, boxes = kept.map(([x, y, k]) => { const h = /job|way/.test(this.pins[k].kind) ? 15 : 12; return [x - h, y - h, x + h, y + h]; });
    for (const el of [this.meEl, this.destEl]) if (el && (el === this.meEl || el.classList.contains('on'))) { const x = parseFloat(el.style.left) / 100 * U * sc, y = parseFloat(el.style.top) / 100 * U * sc; if (x === x) boxes.push(el === this.meEl ? [x - 15, y - 15, x + 15, y + 15] : [x - 12, y - 30, x + 12, y + 2]); }
    const hit = (a) => boxes.some((b) => a[0] < b[2] + R && a[2] > b[0] - R && a[1] < b[3] + R && a[3] > b[1] - R);
    for (const [x, y, k] of kept) {
      const m = this.pins[k], el = this.pinEls[k], sp = el.querySelector(':scope > span');
      if (!sp) continue;
      if (!m.lw) { m.lw = sp.offsetWidth; m.lh = sp.offsetHeight; }
      const w = m.lw || 60, h = m.lh || 16, r = /job|way/.test(m.kind) ? 14 : 11;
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
    this.selBox.classList.toggle('on', !!m);
    if (!m) return;
    const g = this.game, going = g?.guide.dest?.key === m.key;
    let name, img = '', read = '', hint = going ? T.leading : T.leadHint, lead = true;
    const btn = (cls, data, ic, label) => `<button class="j-do ${cls}" ${data}>${ic}<span>${esc(this.t(label))}</span></button>`;
    if (m.kind === 'way') {
      name = `<b>${esc(this.t(m.known ? m.name : T.wayUnknown))}</b>`; hint = m.known ? T.rideHint : going ? T.leading : T.wayHint; lead = !m.known; // (a found post is ridden to: no need to be led)
      img = `<img src="${pic(m.known ? 'serge' : 'serge.s')}" alt="">`;
      if (m.known) read = btn('ride', `data-ride="${m.id}"`, mapmark('horse'), T.rideHere);
    } else if (m.kind === 'job') {
      const j = WORKS.find((x) => x.id === m.id), w = this.ui.state.work || {}, done = j.done(w);
      name = `<b>${esc(this.t(j.name))}</b>${done ? `<small>${j.made(w).filter(([, n]) => n > 0).map(([ic, n, unit]) => `<span>${icon(ic)}${n}${unit || ''}</span>`).join('')}</small>` : ''}`;
      img = `<img src="${pic(done ? JOB_PICS[j.id] || j.entry : (JOB_PICS[j.id] || j.entry) + '.s')}" alt="">`;
    } else {
      const e = BY_ID[m.id], k = m.kind === 'found';
      name = k ? `<b>${nameHTML(e, this.ui.state.lang)}</b><small>${esc(this.t(this.cats[e.category]))}</small>` : `<b>${esc(this.t(T.unknown))}</b>`;
      img = this.thumb(m.id, k);
      if (k) read = btn('read', `data-open="${m.id}"`, icon('eye'), T.readMore);
    }
    this.selBox.innerHTML = `<span class="j-thumb">${img}</span><span class="j-name">${name}<em>${esc(this.t(hint))}</em></span><span class="j-dos">${read}${lead ? btn(`go${going ? ' on' : ''}`, `data-go="${esc(m.key)}"`, icon('nav'), going ? T.leadStop : T.lead) : ''}</span>`;
    this.thin();
  }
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
    this.pinBox.innerHTML = `${named('b', 40)}${named('t', 30)}${named('r', 20)}${named('l', 10)}${named('b', 5, ' nolab')}<button class="j-pin q" ${at(45, 45)}>?</button><button class="j-pin found" ${at(47, 45)}>${mapmark('dwelling')}</button><button class="j-pin job on" ${at(50, 50)}>${mapmark('axe')}</button><button class="j-pin way" ${at(52, 45)}>${mapmark('post')}</button><button class="j-pin way known" ${at(54, 45)}>${mapmark('horse')}<span>Алаас</span></button>
      <i class="j-pin dest on" ${at(55, 55)}></i><i class="j-pin me" ${at(60, 60)}></i>`;
    this.selBox.className = 'j-sel pane on';
    this.selBox.innerHTML = `<span class="j-thumb"></span><span class="j-name"><b><span class="nm"><span class="nm-s">Алаас</span><span class="nm-l">Alaas</span></span></b><small><span>${icon('log')}1</span></small><em>Алаас</em></span><span class="j-dos"><button class="j-do read">${icon('eye')}<span>Алаас</span></button><button class="j-do ride">${mapmark('horse')}<span>Алаас</span></button>
      <button class="j-do go">${icon('nav')}<span>Алаас</span></button><button class="j-do go on">${icon('nav')}<span>Алаас</span></button></span>`;
    this.route.forEach((l) => { l.style.display = ''; l.setAttribute('x2', 400); l.setAttribute('y2', 500); });
    this.view = { sc: 0.6, tx: 0, ty: 0 };
    this.world.style.transform = 'translate(0px,0px) scale(.6)';
    this.world.style.setProperty('--k', '1.6667');
  }
  reset() { flat(); this.tiles.clear(); this.view = null; this.sel = null; this.pins = []; this.pinEls = []; this.pinBox.innerHTML = ''; this.selBox.className = 'j-sel pane'; this.selBox.innerHTML = ''; this.tab = 'map'; this.shown = false; }

  wire() {
    const ui = this.ui;
    this.el.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('.sel')) return;
      if (t.closest('[data-act=close]') || t === this.el) { ui.onAction?.('close'); return; }
      const tab = t.closest('[data-tab]'), z = t.closest('[data-zoom]'), pin = t.closest('[data-pin]'), go = t.closest('[data-go]'), open = t.closest('[data-open]'), ride = t.closest('[data-ride]'), way = t.closest('[data-way]'), seek = t.closest('[data-seek]');
      const job = t.closest('[data-job]'), entry = t.closest('[data-entry]');
      if (tab) this.show(tab.dataset.tab);
      else if (z) { if (+z.dataset.zoom) this.zoom(+z.dataset.zoom > 0 ? 1.6 : 1 / 1.6); else if (this.game) { this.centre(this.game.player.pos, 120); this.apply(true); } }
      else if (pin) { if (e.isTrusted) return; this.select(this.pins[+pin.dataset.pin]); } // (the drawn cursor's click; a real pointer's tap is taken on the map below)
      else if (go) this.go(go.dataset.go);
      else if (ride) this.game?.interact.ways.ride(ride.dataset.ride);
      else if (way) this.find('way:' + way.dataset.way);
      else if (seek) this.find(seek.dataset.seek);
      else if (open) ui.onAction?.('open', open.dataset.open, null, 'journal');
      else if (job) this.find('job:' + job.dataset.job);
      else if (entry) { if (ui.state.found.has(entry.dataset.entry)) ui.onAction?.('open', entry.dataset.entry, null, 'journal'); else this.find(entry.dataset.entry); }
    });
    // a free pointer or fingers on the map: one drags, two pinch; a short still touch is a tap
    const pts = new Map();
    let moved = 0, pinch = 0, t0 = 0, onPin = null;
    const local = (e) => { const k = this.ratio(), r = this.rt || { x: 0, y: 0 }; return [(e.clientX - r.x) * k, (e.clientY - r.y) * k]; };
    this.map.addEventListener('pointerdown', (e) => {
      if (document.pointerLockElement || e.target.closest('.j-ctl, .j-sel')) return;
      pts.set(e.pointerId, local(e));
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
        if (pinch) this.zoom(d / pinch, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2);
        pinch = d; moved += 99;
      }
    });
    const up = (e) => {
      const a = pts.get(e.pointerId);
      if (!a) return;
      pts.delete(e.pointerId); pinch = 0;
      if (pts.size || moved >= 8 || performance.now() - t0 > 400 || e.type !== 'pointerup') return;
      if (onPin) this.select(this.pins[+onPin.dataset.pin]); else this.tapAt(a[0], a[1]);
    };
    this.map.addEventListener('pointerup', up); this.map.addEventListener('pointercancel', up);
    this.map.addEventListener('wheel', (e) => {
      if (document.pointerLockElement) return;
      const p = local(e);
      this.zoom(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016)), p[0], p[1]);
    }, { passive: true });
    addEventListener('resize', () => { this.sz = this.rt = null; if (ui.open === 'journal' && this.tab === 'map' && this.view) this.apply(true); });
  }
  // the drawn cursor (pointer locked): a drag, the wheel, a click on the bare map, at screen px
  cursorPan(dx, dy) { const k = this.ratio(); this.pan(dx * k, dy * k); }
  cursorZoom(dy, x, y) { const k = this.ratio(), r = this.rt || { x: 0, y: 0 }; this.zoom(Math.exp(-dy * 0.0016), (x - r.x) * k, (y - r.y) * k); }
  cursorTap(x, y) { const k = this.ratio(), r = this.rt || { x: 0, y: 0 }; this.tapAt((x - r.x) * k, (y - r.y) * k); }
}
