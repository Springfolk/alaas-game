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
function copy(book) {
  const c = clone(book), a = book.querySelectorAll('.j-list'), b = c.querySelectorAll('.j-list');
  a.forEach((el, i) => {
    if (!el.classList.contains('on')) { b[i].replaceChildren(); return; }
    const y = el.scrollTop; b[i].style.overflow = 'clip';
    if (y) for (const ch of b[i].children) { ch.style.position = 'relative'; ch.style.top = `${-y}px`; }
  });
  c.querySelectorAll('img').forEach((im) => { im.loading = 'eager'; im.decoding = 'sync'; });
  c.querySelector('.j-tabs')?.style.setProperty('visibility', 'hidden');
  return c;
}
const PAGE = { l: `inset(${-OUT}px 50% ${-OUT}px ${-OUT}px)`, r: `inset(${-OUT}px ${-OUT}px ${-OUT}px 50%)`, all: 'none' };
function sheet(box, book, side) {
  const s = document.createElement('div'), sh = document.createElement('i');
  s.className = 'leaf'; s.style.clipPath = PAGE[side]; s.append(book, sh); box.append(s);
  return { s, sh };
}

export function turnLeaf(box, change, fwd) {
  end?.();
  const book = box.querySelector('.jw'), one = matchMedia('(max-width: 700px)').matches;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !book.animate) { change(); return; }
  const old = copy(book), cover = sheet(box, old, 'all'); // the old spread, still, until the new one's pictures are there
  change();
  let anims = [], over = false;
  const done = end = () => { if (over) return; over = true; end = null; for (const a of anims) a.cancel(); box.querySelectorAll('.leaf').forEach((e) => e.remove()); };
  const imgs = [...book.querySelectorAll('.j-leaf.on img')].slice(0, 24); imgs.forEach((i) => { i.loading = 'eager'; });
  Promise.race([Promise.all(imgs.map((i) => (i.complete ? i.decode().catch(() => {}) : new Promise((ok) => { i.onload = i.onerror = ok; })))), new Promise((ok) => setTimeout(ok, 260))]).then(() => requestAnimationFrame(() => {
    if (over) return;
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
      const sh = cover;
      if (fwd) rot(sh, 0, -92, 0, MS * 0.7, 'cubic-bezier(.45,0,.75,.75)', '-8px 50%');
      else { const n = sheet(box, copy(book), 'all'); rot(n, -92, 0, 0, MS * 0.8, 'cubic-bezier(.2,.4,.4,1)', '-8px 50%'); }
      last = MS * (fwd ? 0.7 : 0.8);
    } else {
      // the page left lying (its other half opens on the new spread under it), the leaf's front, then its back
      cover.s.style.clipPath = PAGE[fwd ? 'l' : 'r']; cover.s.style.zIndex = 2;
      const front = sheet(box, clone(old), fwd ? 'r' : 'l'), back = sheet(box, copy(book), fwd ? 'l' : 'r'), h = MS / 2, s = fwd ? 1 : -1;
      rot(front, 0, -90 * s, 0, h, IN, '50% 50%');
      rot(back, 90 * s, 0, h, MS, OUTE, '50% 50%');
      go(front.s, [{ visibility: 'visible' }, { visibility: 'visible', offset: 0.999 }, { visibility: 'hidden' }], { duration: h });
      go(back.s, [{ visibility: 'hidden' }, { visibility: 'visible', offset: 0.001 }, { visibility: 'visible' }], { delay: h, duration: h });
      last = MS;
    }
    setTimeout(done, last + 30);
  }));
}
export const flat = () => end?.(); // the turn over at once (the book closes)

// The journal opening and shutting: three stills of the book (tools/bark-ui.py `open0`–`open2`: shut, its cover lifting, its
// cover going over) held for a beat each, like a stop-motion film, while the book itself glides to its place. The spine
// is the stills' middle: they lie over the open book as wide as it (a phone's one leaf: their right half does).
const HOLD = [210, 150, 150], SHUT = [80, 90, 170];
let film = null, box = null;
export function flip(journal, open, done) {
  film?.();
  if (!box) {
    box = document.createElement('div'); box.id = 'flip';
    box.innerHTML = [0, 1, 2].map((k) => `<img alt="" decoding="sync" src="${versioned(import.meta.env.BASE_URL + `assets/ui/bark/open${k}.webp`)}">`).join('');
    document.body.append(box);
  }
  const jw = journal.querySelector('.jw'), im = [...box.children];
  if (document.documentElement.classList.contains('prewarm') || !jw.animate || matchMedia('(prefers-reduced-motion: reduce)').matches || !im.every((i) => i.complete && i.naturalWidth)) return;
  const r = jw.getBoundingClientRect(), one = matchMedia('(max-width: 700px)').matches, ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
  const o = (one ? 19 : 38) * ui, w = one ? 2 * (r.width + o) : r.width + 2 * o;
  box.style.cssText = `left:${(one ? r.left - r.width - o : r.left - o).toFixed(1)}px;top:${(r.top - o).toFixed(1)}px;width:${w.toFixed(1)}px;height:${(r.height + 2 * o).toFixed(1)}px;transform-origin:${one ? '75%' : '50%'} 50%`;
  // shut, it lies in the middle of the view; opening, its spine goes there
  const away = `translate(${one ? 0 : -r.width / 4}px,${r.height * 0.05}px) scale(.86)`, here = 'translate(0,0) scale(1)';
  const T = open ? HOLD : SHUT, all = T[0] + T[1] + T[2], opt = { duration: all + (open ? 190 : 0), easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'both' };
  const show = (k) => im.forEach((i, n) => { i.style.visibility = n === k ? 'visible' : 'hidden'; });
  const anims = [box.animate(open ? [{ transform: away }, { transform: here }] : [{ transform: here }, { transform: away }], opt)], waits = [];
  if (open) {
    anims.push(jw.animate([{ transform: away }, { transform: here }], opt), box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, fill: 'both' }));
    journal.classList.add('opening');
  } else anims.push(box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: all, fill: 'both' }));
  box.classList.add('on');
  const over = film = () => { if (film !== over) return; film = null; waits.forEach(clearTimeout); box.classList.remove('on'); journal.classList.remove('opening'); anims.forEach((a) => a.cancel()); done?.(); };
  const at = (ms, fn) => waits.push(setTimeout(fn, ms));
  show(open ? 0 : 2);
  at(T[0], () => show(1)); at(T[0] + T[1], () => show(open ? 2 : 0));
  if (open) at(all, () => { box.classList.remove('on'); journal.classList.remove('opening'); }); // the open book itself, still gliding
  at(opt.duration + 20, over);
}
