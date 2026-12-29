// A page of the open book turning (src/ui/journal.js): both spreads as they really look. `box` holds the book (`.jw`);
// `change()` draws the new spread in it. The old spread lies over the new one while the leaf goes round the fold: its
// front is the old page, its back the new one (a phone's book is one leaf: it turns away round its left edge). Copies
// of the book, clipped to a page; gone once it lies flat. In a copy a scrolled page is shifted, not scrolled: iOS drops
// the edge pictures (border-image) of a moving box that holds a scroller.
import { versioned } from '../load/assetv.js';

const MS = 640, OUT = 70; // OUT: px of the book's edge outside its box
let end = null;

// (a canvas is copied blank: its drawing goes over by hand)
function clone(el) {
  const c = el.cloneNode(true), b = c.querySelectorAll('canvas');
  el.querySelectorAll('canvas').forEach((a, i) => { if (a.width && a.height) b[i].getContext('2d').drawImage(a, 0, 0); });
  return c;
}
// `side`: the page it is for ('l', 'r', 'all'): pictures out of sight there are left out, so nothing unseen is decoded.
// `take`: its pictures are the book's own, already decoded (a copy of a picture is blank for a frame or more); the book
// keeps their copies.
function copy(book, side = 'all', take = false) {
  const own = '.j-list, .rd-in, .rd-r', c = clone(book), a = book.querySelectorAll(own), b = c.querySelectorAll(own);
  c.style.visibility = ''; // (the page read is unseen while its copy turns)
  const R = book.getBoundingClientRect(), mid = R.left + R.width / 2, from = [...book.querySelectorAll('img')], to = [...c.querySelectorAll('img')];
  const seen = from.map((im) => { const r = im.getBoundingClientRect(); return r.width > 0 && r.bottom > R.top && r.top < R.bottom && (side === 'all' || (side === 'l' ? r.left < mid : r.right > mid)); });
  a.forEach((el, i) => {
    if (el.classList.contains('j-list') && !el.classList.contains('on')) { b[i].replaceChildren(); return; }
    const y = el.scrollTop, bar = el.offsetWidth - el.clientWidth; b[i].style.overflow = 'clip';
    if (bar) b[i].style.paddingRight = `${parseFloat(getComputedStyle(el).paddingRight) + bar}px`; // (its scrollbar's room)
    if (y) for (const ch of b[i].children) { ch.style.position = 'relative'; ch.style.top = `${-y}px`; }
  });
  to.forEach((im, i) => {
    if (!seen[i]) im.removeAttribute('src');
    else if (take && from[i].complete && !from[i].coming) { const hole = document.createComment(''); im.replaceWith(hole); from[i].replaceWith(im); hole.replaceWith(from[i]); }
    im.loading = 'eager'; im.decoding = 'sync';
  });
  c.querySelector('.j-tabs')?.style.setProperty('visibility', 'hidden');
  return c;
}
const drawn = (...els) => Promise.all(els.flatMap((e) => [...e.querySelectorAll('img[src]')]).map((i) => i.decode().catch(() => {})));
const atMost = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]);
const PAGE = { l: `inset(${-OUT}px 50% ${-OUT}px ${-OUT}px)`, r: `inset(${-OUT}px ${-OUT}px ${-OUT}px 50%)`, all: 'none' };
function sheet(box, book, side) {
  const s = document.createElement('div'), sh = document.createElement('i');
  s.className = 'leaf'; s.style.clipPath = PAGE[side]; s.append(book, sh); box.append(s);
  return { s, sh };
}

// `page`: the page read over the book (`.rd`, src/ui/ui.js), when there is one: asked before and after the change. It
// lies on another layer, over the turning leaf: unseen while it turns, a copy of it in the book's place.
export function turnLeaf(box, change, fwd, page = () => null) {
  end?.();
  const jw = box.querySelector('.jw'), one = matchMedia('(max-width: 700px)').matches;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !jw.animate) { change(); return; }
  const was = page() || jw, front = one ? null : copy(was, fwd ? 'r' : 'l');
  const cover = sheet(box, copy(was, 'all', true), 'all'); // the old spread, still, until the new one is ready to be seen
  change();
  const top = page(), book = top || jw, waits = [];
  if (top) top.style.visibility = 'hidden';
  let anims = [], over = false;
  const done = end = () => { if (over) return; over = true; end = null; if (top) top.style.visibility = ''; waits.forEach(clearTimeout); for (const a of anims) a.cancel(); box.querySelectorAll('.leaf').forEach((e) => e.remove()); };
  const R = book.getBoundingClientRect(), imgs = [...book.querySelectorAll('.j-leaf.on img, .rd-l img')].filter((i) => { const r = i.getBoundingClientRect(); return r.bottom > R.top && r.top < R.bottom; }).slice(0, 40);
  imgs.forEach((i) => { i.loading = 'eager'; });
  atMost(Promise.all(imgs.map((i) => i.coming || i.decode().catch(() => {}))), 260).then(async () => {
    if (over) return;
    // every sheet of the turn is made and its pictures decoded before the first moves (they lie under the cover)
    const under = top && (!one || fwd) ? sheet(box, copy(top, one ? 'all' : fwd ? 'r' : 'l'), 'all') : null;
    const fr = front && sheet(box, front, fwd ? 'r' : 'l'), bk = one ? (fwd ? null : sheet(box, copy(book), 'all')) : sheet(box, copy(book, fwd ? 'l' : 'r'), fwd ? 'l' : 'r');
    if (under) box.insertBefore(under.s, cover.s);
    for (const l of [fr, bk]) if (l) { l.s.style.opacity = 0.001; l.s.style.willChange = 'transform'; } // (painted, not seen yet)
    await atMost(drawn(...[under, fr, bk].filter(Boolean).map((l) => l.s)), 120);
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    if (over) return;
    for (const l of [fr, bk]) if (l) l.s.style.opacity = '';
    const go = (o, keys, opt) => { const a = o.animate(keys, { fill: 'both', ...opt }); anims.push(a); return a; };
    const rot = (o, from, to, a, b, ease, origin) => {
      o.s.style.transformOrigin = origin; o.s.style.zIndex = 3;
      go(o.s, [{ transform: `rotateY(${from}deg)` }, { transform: `rotateY(${to}deg)` }], { delay: a, duration: b - a, easing: ease });
      // the page darkens as it stands up from the book
      go(o.sh, [{ opacity: Math.abs(from) / 90 * 0.55 }, { opacity: Math.abs(to) / 90 * 0.55 }], { delay: a, duration: b - a, easing: ease });
    };
    const IN = 'cubic-bezier(.5,0,.9,.6)', OUTE = 'cubic-bezier(.1,.4,.5,1)';
    let last;
    if (one) {
      if (fwd) rot(cover, 0, -92, 0, MS * 0.7, 'cubic-bezier(.45,0,.75,.75)', '-8px 50%');
      else rot(bk, -92, 0, 0, MS * 0.8, 'cubic-bezier(.2,.4,.4,1)', '-8px 50%');
      last = MS * (fwd ? 0.7 : 0.8);
    } else {
      // the page left lying (its other half opens on the new spread under it), the leaf's front, then its back
      cover.s.style.clipPath = PAGE[fwd ? 'l' : 'r']; cover.s.style.zIndex = 2;
      const h = MS / 2, s = fwd ? 1 : -1;
      rot(fr, 0, -90 * s, 0, h, IN, '50% 50%');
      rot(bk, 90 * s, 0, h, MS, OUTE, '50% 50%');
      go(fr.s, [{ visibility: 'visible' }, { visibility: 'visible', offset: 0.999 }, { visibility: 'hidden' }], { duration: h });
      go(bk.s, [{ visibility: 'hidden' }, { visibility: 'visible', offset: 0.001 }, { visibility: 'visible' }], { delay: h, duration: h });
      last = MS;
    }
    waits.push(setTimeout(done, last + 30));
  });
}
export const flat = () => end?.(); // the turn over at once (the book closes)

// The journal opening and shutting. Opening, the small shut journal of the play view (`seat`, src/ui/hud.js; none: it comes
// up in the middle) grows on its way to the middle and becomes the shut book; then three stills (tools/bark-ui.py
// `open0`–`open2`: shut, its cover lifting, its cover going over) held for a beat each, like a stop-motion film, while the
// book glides to its place. Shutting, the same back. The stills keep their own shape whatever the screen's: as large as
// fits over the open book, spine on its middle (a phone's one leaf: their right half); its pages unfold from there.
// The flight takes the place of the shut book's beat: with it or without, the open book is there after half a second.
const HOLD = [210, 150, 150], FLOWN = [0, 130, 140], SHUT = [80, 90, 130], FLY = 240;
const COVER = { x: 0.7392, y: 0.5, w: 0.4784, h: 0.93 }; // the shut cover in the stills' frame
const MINI = { x: 0.4824, y: 0.4846, w: 0.8765, h: 0.8923 }; // … and in the small one's picture
let film = null, box = null;
export function flip(journal, open, seat, done) {
  film?.();
  if (!box) {
    box = document.createElement('div'); box.id = 'flip';
    box.innerHTML = [0, 1, 2].map((k) => `<img alt="" decoding="sync" src="${versioned(import.meta.env.BASE_URL + `assets/ui/bark/open${k}.webp`)}">`).join('');
    document.body.append(box);
  }
  const jw = journal.querySelector('.jw'), im = [...box.children];
  if (document.documentElement.classList.contains('prewarm') || !jw.animate || matchMedia('(prefers-reduced-motion: reduce)').matches || !im.every((i) => i.complete && i.naturalWidth)) return;
  const r = jw.getBoundingClientRect(), one = matchMedia('(max-width: 700px)').matches, ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
  const o = parseFloat(getComputedStyle(jw, '::before').borderImageOutset) * ui, R = im[0].naturalWidth / im[0].naturalHeight, h = Math.min(r.height + 2 * o, (r.width + 2 * o) * (one ? 2 : 1) / R), w = h * R;
  const x = r.left + r.width / 2 - w * (one ? 0.75 : 0.5), y = r.top + r.height / 2 - h / 2;
  box.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;transform-origin:${one ? '75%' : '50%'} 50%`;
  // shut, it lies in the middle of the view; opening, its spine goes there
  const K = 0.86, ax = one ? 0 : -w * 0.23, ay = r.height * 0.05, away = `translate(${ax}px,${ay}px) scale(${K})`, here = 'translate(0,0) scale(1)';
  const T = open ? (seat ? FLOWN : HOLD) : SHUT, all = T[0] + T[1] + T[2], opt = { duration: all + (open ? 190 : 0), easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'both' };
  const from = open && seat ? FLY : 0; // the film waits for the flight
  const show = (k) => im.forEach((i, n) => { i.style.visibility = n === k ? 'visible' : 'hidden'; });
  const anims = [], waits = [], go = (el, keys, op) => { const a = el.animate(keys, op); anims.push(a); return a; };
  const at = (ms, fn) => waits.push(setTimeout(fn, ms));
  let small = null;
  const over = film = () => {
    if (film !== over) return;
    film = null; waits.forEach(clearTimeout); box.classList.remove('on'); journal.classList.remove('opening', 'shutting'); small?.remove();
    if (!open || !journal.classList.contains('show')) seat?.classList.remove('away');
    anims.forEach((a) => a.cancel()); done?.();
  };
  // the way between the seat and the middle, for the small journal and the shut book alike: they lie on each other all along
  const fly = (delay, out) => {
    const m = new DOMMatrix(getComputedStyle(seat).transform), b = seat.getBoundingClientRect(), book = seat.classList.contains('k-journal');
    const sw = 132 * ui, sh = sw * 1.1475, sc = book ? Math.hypot(m.a, m.b) : b.height / sh, rot = Math.atan2(m.b, m.a);
    const ox = x + w * (one ? 0.75 : 0.5), oy = y + h / 2, cx = x + w * COVER.x - ox, cy = y + h * COVER.y - oy; // the cover's middle from the frame's origin
    const mid = { x: ox + ax + cx * K, y: oy + ay + cy * K, w: w * COVER.w * K, h: h * COVER.h * K, r: 0 };
    const lx = (MINI.x - 0.5) * sw, ly = (MINI.y - 0.5) * sh; // its cover from its own middle
    const home = { x: b.left + b.width / 2 + (book ? lx * m.a + ly * m.c : 0), y: b.top + b.height / 2 + (book ? lx * m.b + ly * m.d : 0), w: sw * MINI.w * sc, h: sh * MINI.h * sc, r: rot };
    const big = (p) => `translate(${p.x - ox}px,${p.y - oy}px) rotate(${p.r}rad) scale(${p.w / (w * COVER.w)},${p.h / (h * COVER.h)}) translate(${-cx}px,${-cy}px)`;
    const tiny = (p) => `translate(${p.x - sw / 2}px,${p.y - sh / 2}px) rotate(${p.r}rad) scale(${p.w / (sw * MINI.w)},${p.h / (sh * MINI.h)}) translate(${-lx}px,${-ly}px)`;
    small = document.createElement('div'); small.id = 'flybook'; small.style.cssText = `width:${sw}px;height:${sh}px`;
    const c = (book ? seat : document.querySelector('.k-journal')).cloneNode(true); c.querySelectorAll('span, b').forEach((e) => e.remove()); c.classList.remove('new', 'away'); c.querySelector('em').textContent = jw.querySelector('h2').textContent;
    small.append(c); document.body.append(small);
    const op = { duration: FLY, delay, easing: out ? 'cubic-bezier(.4,.1,.5,.95)' : 'cubic-bezier(.4,0,.25,1)', fill: 'both' }, way = (f) => (out ? [{ transform: f(home) }, { transform: f(mid) }] : [{ transform: f(mid) }, { transform: f(home) }]);
    go(small, way(tiny), op);
    go(small, out ? [{ opacity: book ? 1 : 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1, offset: 0.8 }, { opacity: book ? 1 : 0 }], { duration: FLY, delay, fill: 'both' });
    go(box, way(big), { ...op, fill: out ? 'backwards' : 'forwards' });
    // the shut book lies under the small one, and is not there while that one is small
    go(box, out ? [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.55 }, { opacity: 0 }], { duration: FLY, delay, fill: out ? 'backwards' : 'forwards' });
    if (book) seat.classList.add('away');
  };
  // the open book's own shape, from the stills' to the screen's
  const cut = (k) => `inset(${(k ? (r.height - h) / 2 : -90 * ui) / ui}px ${(k ? (r.width - (one ? w / 2 : w)) / 2 : -90 * ui) / ui}px)`;
  if (open) {
    go(jw, [{ clipPath: cut(1) }, { clipPath: cut(0) }], { duration: 190, delay: from + all, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'both' });
    go(box, [{ transform: away }, { transform: here }], { ...opt, delay: from, fill: seat ? 'forwards' : 'both' });
    go(jw, [{ transform: away }, { transform: here }], { ...opt, delay: from });
    if (seat) { fly(0, true); at(FLY - 30, () => { small.style.display = 'none'; }); } else go(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 110, fill: 'both' });
    journal.classList.add('opening');
  } else {
    journal.classList.add('shutting'); at(100, () => journal.classList.remove('shutting'));
    go(jw, [{ clipPath: cut(0) }, { clipPath: cut(1) }], { duration: 100, easing: 'ease-in', fill: 'both' });
    go(box, [{ transform: here }, { transform: away }], opt);
    if (seat) fly(all, false); else go(box, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: all, fill: 'both' });
  }
  box.classList.add('on');
  show(open ? 0 : 2);
  at(from + T[0] - (from && 30), () => show(1)); at(from + T[0] + T[1], () => show(open ? 2 : 0));
  if (open) at(from + all, () => { box.classList.remove('on'); journal.classList.remove('opening'); }); // the open book itself, still gliding
  at(from + opt.duration + (open ? 20 : seat ? FLY : 20), over);
}
