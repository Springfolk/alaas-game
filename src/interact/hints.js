// The next thing to do (docs/interactions.md "Hints"): only while a job is under way or something is carried (work not
// begun is never advertised), and only to a player who stands still with idle hands. They are first left alone; still nowhere nearer after a while, a quiet line of
// words says what the hands might go to (`SAY`); later still the thing itself answers now and then as it would in
// life: resin glints on the billets, the catch splashes in the trap, hot iron spits, the hearth's fire settles with a
// knock. Going the right way puts the clock back. Indoors (or with the thing indoors) the light leads to the doorway
// first. One table of rules (`next()`), read from the jobs' own state. The sprites are made before the warm-up; only
// their uniforms, transform and `visible` change in play; the ripples are the lake's own (`world.life.water.ring`),
// the fire's lift its own flare (`fireplace.stir`).
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { LAKE } from '../world/terrain.js';
import { glintMaterial, lightMaterial } from './glint.js';
import { DOOR as URASA_DOOR } from '../models/urasa/frame.js';
import { XD, ZD, KH, GAP, PL, FX, FZ, H as BH, inner } from '../models/balagan/dims.js';

const FAR = 45; // m: glints show within this
const NEAR = 14; // m: farther off (the hearth: 7 m) the light at the thing rises as a shaft, seen over roofs and trees
const C = (r, g, b, k) => new THREE.Color(r, g, b).multiplyScalar(k);
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// rooms in a placement's local space (+X east): who is inside (x, z), the doorway's middle and its outward normal
// `free(x, y, z)` (y over the ground there): room for an eye, clear of the walls, the cover and the ceiling (the stage)
const ROOMS = {
  urasa: [{ in: (x, z) => Math.hypot(x, z) < URASA_DOOR.r - 0.15, free: (x, y, z) => y < 9 && Math.hypot(x, z) < URASA_DOOR.rAt(y) - 0.4, door: [URASA_DOOR.r, 0], n: [1, 0] }], // the door faces +X
  balagan: [
    { in: (x, z) => x > -3.7 && x < XD && Math.abs(z) < 3.15, free: (x, y, z) => y < BH - 0.15 && Math.abs(x) < inner(FX, y) - 0.25 && Math.abs(z) < inner(FZ, y) - 0.25, door: [XD, ZD], n: [1, 0] },
    { in: (x, z) => Math.abs(x) < KH.hx + 0.6 && z < -3.3 && z > KH.zc - KH.hz, free: (x, y, z) => y < KH.h - 0.15 && Math.abs(x) < KH.hx && z < -3.5 && z > KH.zc - KH.hz + 0.2, door: [KH.hx + GAP + 0.65 + PL + 0.05, -5.4], n: [1, 0] }, // the khoton's barn door (balagan/shell.js `kxd`, `KZD`)
  ],
  ampaar: [{ in: (x, z) => Math.abs(x) < 1.8 && Math.abs(z) < 1.8, free: (x, y, z) => y < 1.9 && Math.abs(x) < 1.6 && Math.abs(z) < 1.6, door: [1.9, 0], n: [1, 0] }], // walls at ±1.9 (ampaar.js `HW`)
};
// each hint's light: `px` its glint's least size on screen, `col` its colour (HDR), `glow` the bloom at the thing
// (`m` across in metres, `asp` height/width, `ring` a halo's ring), `sparks` glints per beat
const LOOK = {
  glint: { px: 16, col: C(1, 0.95, 0.84, 5), glow: { m: 0.35, col: C(1, 0.93, 0.8, 0.8) } }, // metal
  sheen: { px: 14, col: C(1, 0.9, 0.7, 4), glow: { m: 0.5, col: C(1, 0.85, 0.6, 0.65) }, sparks: 2 }, // resin, bark, wet wicker
  berries: { px: 12, col: C(1, 0.88, 0.82, 3.5), glow: { m: 0.6, col: C(1, 0.75, 0.62, 0.6) }, sparks: 2 }, // a ripe berry's skin
  ember: { px: 14, col: C(1, 0.5, 0.16, 4), glow: { m: 0.4, col: C(1, 0.45, 0.15, 1) } }, // a spit off hot iron
  fire: { glow: { m: 1.6, col: C(1, 0.55, 0.25, 0.7), ring: 1 }, near: 7 }, // the hearth's light swelling in the smoke
  rim: { px: 16, col: C(1, 0.74, 0.45, 4), glow: { m: 0.5, col: C(1, 0.62, 0.32, 1.2) }, sparks: 2, need: 0.8, aim: 0.25 }, // the firelight settling on the hearth's rim where the bark is warmed
  ripple: { px: 14, col: C(1, 0.96, 0.88, 4), glow: { m: 1.2, asp: 0.35, col: C(1, 0.95, 0.85, 0.55) }, far: 220 }, // the sun on the risen water (its glitter seen from wherever the water is)
  splash: { px: 14, col: C(1, 0.96, 0.88, 4), glow: { m: 1.2, asp: 0.35, col: C(1, 0.95, 0.85, 0.55) }, sparks: 2 },
  door: { px: 14, col: C(1, 0.93, 0.8, 3), glow: { m: 0.9, tall: 1.9, col: C(1, 0.82, 0.6, 0.6) } }, // daylight in a doorway, the jambs catching it
};
// seconds between a hint's beats
const BEAT = { rim: [0.9, 1.5], glint: [1.8, 3.2], sheen: [1.4, 2.6], ember: [1.2, 2.4], ripple: [1.6, 3], splash: [1.1, 2.4], fire: [2.4, 3.6], door: [1.6, 2.8], berries: [1.6, 2.8] };
// s without getting nearer: before the words, before the first light; between the same words again; beats this much rarer
const WORDS = 14, LIGHT = 30, AGAIN = 50, RARE = 2.2;
// Nothing is hinted to a player on the move or at work: only once they have stood `STAND` s with idle hands. The strip
// of pictures (src/ui/hud.js) of a job whose steps can't be guessed: after `PIC` s, `KNOWN` s once the job has been done
// or its strip seen twice; gone after `SHOWN` s, not again for `REST` s.
const STAND = 2.5, PIC = 4, KNOWN = 20, SHOWN = 12, REST = 60;
const DONE = { bark: 'torduya', wood: 'drywood', trap: 'mundu', hay: 'hayLaid' }; // the count of a job once done (save.work)
const L = (sah, en, ru) => ({ sah, en, ru });
const SAY = {
  trap: L('Туу хамсыыр.', 'Something stirs in the trap.', 'В верше что-то плещется.'),
  berries: L('Дьэдьэн буспут.', 'The strawberries are ripe.', 'Земляника поспела.'),
  hot: L('Тимир өссө итии.', 'The iron is still hot.', 'Железо ещё горячее.'),
  cold: L('Тимир сойбут.', 'The iron has cooled: the bellows would wake the fire.', 'Железо остыло: мехи раздуют огонь.'),
};
const SWELL = 1.8; // s: a bloom's swell and fade
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _b = new THREE.Box3(), _ray = new THREE.Raycaster();
const rand = (a, b) => a + Math.random() * (b - a);

export class Hints {
  constructor(game) {
    this.game = game;
    const its = game.world.interactables, jobs = game.work?.jobs || [];
    this.hands = game.interact.hands;
    this.fish = jobs.find((j) => j.trap); this.tuos = jobs.find((j) => j.rest && j.thing);
    this.fires = its.filter((i) => i.fireplace);
    this.heap = its.find((i) => i.rounds); this.tymtay = its.find((i) => i.tymtay); this.stone = its.find((i) => i.offering);
    this.blank = its.find((i) => i.target?.userData.forge); this.forge = its.find((i) => i.act?.id === 'forge');
    this.patches = its.filter((i) => i.berries !== undefined); this.pile = its.find((i) => i.take === 'woodpile');
    const home = this.heap ? this.centre(this.heap) : new THREE.Vector3();
    // the pool, made before the warm-up (layer 1: not in the lake mirror or the shadows); in play only uniforms,
    // transforms and `visible` change: the glint (a sun star off metal, resin, bark, water, a berry), the bloom at
    // the thing (a halo, a sheen, a shaft of light)
    this.gOp = uniform(0); this.gCol = uniform(LOOK.glint.col.clone());
    this.glint = this.sprite(glintMaterial(this.gOp, this.gCol), home, 10);
    this.bOp = uniform(0); this.bCol = uniform(new THREE.Color()); this.bRing = uniform(0); this.bShaft = uniform(0); this.bRot = uniform(0);
    this.bloom = this.sprite(lightMaterial(this.bOp, this.bCol, this.bRing, this.bShaft, this.bRot), home, 9);
    this.cur = null; this.t = 0; this.beat = 0.5; this.flash = -1; this.again = 0; this.left = 0; this.swell = -1;
    this.lit = null; this.spot = new THREE.Vector3(); this.need = 1;
    this.wait = 0; this.best = Infinity; this.told = -1e9;
    this.stood = 0; this.at = new THREE.Vector3(1e9, 0, 0); this.strip = null; this.shownAt = 0; this.rested = {};
    this.gain = { glint: 0.45, bloom: 0.28, shaft: 0.08 }; // the lights' strengths: barely there, a curious eye finds them
    this.rooms = [];
    this.pailHome = this.hands?.pail.obj.position.clone();
    for (const p of game.world.placed) for (const r of ROOMS[p.model] || []) {
      const c = Math.cos(p.yaw || 0), s = Math.sin(p.yaw || 0), tw = (x, z) => new THREE.Vector3(p.x + x * c + z * s, 0, p.z - x * s + z * c);
      const at = (k) => { const v = tw(r.door[0] + r.n[0] * k, r.door[1] + r.n[1] * k); v.y = game.world.groundAt(v.x, v.z) + 1; return v; };
      const gy = game.world.groundAt(p.x, p.z);
      this.rooms.push({ model: p.model, in: (v) => { const dx = v.x - p.x, dz = v.z - p.z; return r.in(dx * c - dz * s, dx * s + dz * c); }, free: (v) => { const dx = v.x - p.x, dz = v.z - p.z; return r.free(dx * c - dz * s, v.y - gy, dx * s + dz * c); }, doorIn: at(-0.45), doorOut: at(0.6) });
    }
  }
  room(v) { return this.rooms.find((r) => r.in(v)) || null; }
  // Does a house's wall stand between two points? (one of them inside, and the line between them not through its doorway)
  walled(a, b) {
    const ra = this.room(a), rb = this.room(b);
    if (ra === rb) return false;
    for (const r of [ra, rb]) {
      if (!r) continue;
      const x = (r.doorIn.x + r.doorOut.x) / 2, z = (r.doorIn.z + r.doorOut.z) / 2, dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) > 0.8) return true;
    }
    return false;
  }
  // a thing in another room than the player: the way there, through the doorway (a hearth seen from afar keeps its
  // smoke over the roof)
  route(c) {
    if (!c) return c;
    const P = this.game.player.pos, rp = this.room(P), rt = this.room(c.at);
    if (rp === rt) return c;
    if (rp) return { kind: 'door', at: rp.doorIn, to: c, say: c.say };
    if (c.top && P.distanceTo(c.at) > LOOK.fire.near * 2) return c;
    return { kind: 'door', at: rt.doorOut, to: c, say: c.say };
  }
  sprite(m, at, order) {
    const s = new THREE.Sprite(m);
    s.position.copy(at); s.castShadow = s.receiveShadow = false; s.renderOrder = order; s.userData.dynamic = true;
    s.layers.set(1); s.visible = false; this.game.engine.scene.add(s);
    return s;
  }

  centre(it) { return _b.setFromObject(it.target).getCenter(new THREE.Vector3()); }
  nearest(list, pos = (x) => x) {
    const P = this.game.player.pos;
    let best = null, bd = Infinity;
    for (const x of list) { const p = pos(x); if (!p) continue; const d = p.distanceToSquared(P); if (d < bd) { bd = d; best = x; } }
    return best;
  }
  // the nearest hearth by the way there (through the doorway when it is in another room); the one led to now is
  // kept until another is clearly nearer
  hearth() {
    const P = this.game.player.pos, rp = this.room(P);
    let best = null, bd = Infinity, kept = Infinity;
    for (const i of this.fires) {
      const f = i.fireplace.pos?.() || this.centre(i), rf = this.room(f), door = rp !== rf && (rp ? rp.doorIn : rf?.doorOut);
      const d = door ? P.distanceTo(door) + door.distanceTo(f) : P.distanceTo(f);
      if (i === this.fire) kept = d;
      if (d < bd) { bd = d; best = i; }
    }
    if (best !== this.fire && bd > kept * 0.8) best = this.fire;
    return (this.fire = best);
  }
  // the hearth the bark sheet in the hands is to be made at (the small map marks it), or null
  barkFire() { const T = this.tuos; return T?.held && !T.made && !T.busy ? this.hearth()?.fireplace.pos() : null; }
  // the spot on the hearth's rim before the player where a thing is held to the heat (src/interact/work/tuos.js)
  rim(it) {
    const f = it.fireplace.pos?.() || this.centre(it), P = this.game.player.pos, dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz) || 1;
    const r = it.fireplace.upright ? 0.95 : 0.75; // the front of the frame; the ohokh: its hearth's lip before the mouth
    return { kind: 'rim', it, say: 'bark', at: new THREE.Vector3(f.x + dx / d * r, f.y, f.z + dz / d * r), near: d < 3.2 };
  }
  // open water ~1.5 m out from the lake's edge on the way from `from` to its middle
  shore(from) {
    const terrain = this.game.world.terrain, dx = LAKE.x - from.x, dz = LAKE.z - from.z, d = Math.hypot(dx, dz) || 1;
    for (let s = 0; s < d; s += 1.5) {
      const x = from.x + dx / d * s, z = from.z + dz / d * s, gy = terrain.height(x, z), wy = terrain.water(x, z, gy);
      if (wy !== null && wy - gy > 0.08) return this.wet(new THREE.Vector3(x + dx / d * 1.5, wy, z + dz / d * 1.5));
    }
    return new THREE.Vector3(LAKE.x, LAKE.level, LAKE.z);
  }
  // `p` moved out into the water far enough for a ring (the lake's rings start 0.3 m in from its edge)
  wet(p) {
    const T = this.game.world.terrain, dx = LAKE.x - p.x, dz = LAKE.z - p.z, d = Math.hypot(dx, dz) || 1;
    for (let s = 0; s < 6 && T.lakeDist(p.x, p.z) - LAKE.r > -0.5; s++) { p.x += dx / d * 0.25; p.z += dz / d * 0.25; }
    return p;
  }
  // a hearth, and where its smoke leaves the roof (the urasa's smoke hole, the balagan's chimney top)
  fireHint(it) {
    if (!it) return null;
    const at = it.fireplace.pos?.() || this.centre(it);
    return { kind: 'fire', it, at, top: at.clone().setY(at.y + (it.fireplace.upright ? 3.3 : 10.5)) };
  }
  sheen(obj, at) { return { kind: 'sheen', obj, at: at || _b.setFromObject(obj).getCenter(new THREE.Vector3()) }; }

  // What the hands should go to next, and how the world says it: { at, kind, … } or null. The rules, job by job.
  next() {
    const g = this.game, h = this.hands, held = h?.held, P = g.player.pos;
    if (!h || g.acting || g.interact.seat.on) return null;
    if (g.interact.rites.some((r) => r.held)) return null; // (the khomus)
    const F = this.fish;
    if (F && !F.busy && !held) {
      if (F.state === 'set' && F.n >= 3 && P.distanceTo(F.trap.obj.position) < 45) return { kind: 'splash', at: this.wet(F.trap.obj.position.clone()), lap: true, say: 'trap' }; // the catch thrashing in the trap
    }
    const T = this.tuos;
    if (T && !T.busy) {
      if (T.held && !T.made) { // made by a fire: from afar the hearth; in its room within 7 m the spot on its rim
        const f = this.hearth(), fp = f && (f.fireplace.pos?.() || this.centre(f));
        return fp && this.room(fp) === this.room(P) && Math.hypot(fp.x - P.x, fp.z - P.z) < LOOK.fire.near ? this.rim(f) : { ...this.fireHint(f), say: 'bark' };
      }
      if (T.held && T.made) { // a тордуйа in the hands: the nearest ripe berries
        const full = this.nearest(this.patches.filter((i) => (g.interact.patches.get(i.berries)?.n ?? 1) > 0), (i) => this.centre(i));
        const at = full && this.centre(full);
        return at && at.distanceTo(P) < 80 ? { kind: 'berries', obj: full.target, at, say: 'berries' } : null;
      }
    }
    const W = this.blank?.target.userData.forge;
    if (W && W.at !== 'rest' && !held && this.forge && P.distanceTo(this.centre(this.forge)) < 14) {
      return W.heat > 0.3 ? { kind: 'ember', at: this.blank.target.getWorldPosition(new THREE.Vector3()), say: 'hot' } : { ...this.sheen(this.forge.target), say: 'cold' }; // a knife begun: the iron spits while it is hot, else the bellows
    }
    if (held?.kind === 'log') {
      const pile = h.pile.getWorldPosition(new THREE.Vector3()), fire = this.hearth(), fp = fire && (fire.fireplace.pos?.() || this.centre(fire));
      return fp && fp.distanceTo(P) < pile.distanceTo(P) ? { ...this.fireHint(fire), say: 'wood' } : { ...this.sheen(this.pile.target), say: 'wood' };
    }
    if (held === h.pail) {
      if (h.pail.level < 0.02) return { kind: 'ripple', at: this.shore(P), say: 'pail' };
      const u = this.rooms.find((r) => r.model === 'urasa'); // water carried home: the uraha's doorway, its place beside it
      return u && this.room(P) !== u && P.distanceTo(this.pailHome) > 2.5 ? { kind: 'door', at: u.doorOut, say: 'pail' } : null;
    }
    return null;
  }
  // The job whose pictures would help here, and its step (0–2) to do now: { id, step } or null
  steps() {
    const g = this.game, h = this.hands, held = h?.held, F = this.fish, T = this.tuos;
    if (!h || g.interact.seat.on) return null;
    if (T?.held) return T.made || T.busy ? null : { id: 'bark', step: 1 };
    if (held === h.pail) return h.pail.level < 0.02 ? { id: 'pail', step: 1 } : this.game.player.pos.distanceTo(this.pailHome) > 2.5 ? { id: 'pail', step: 2 } : null;
    if (held?.kind === 'log') return { id: 'wood', step: 1 };
    for (const j of g.work?.jobs || []) if (j.rake) { const n = j.rake.step(); if (n >= 0) return { id: 'hay', step: n }; }
    if (F && !F.busy && !held && g.player.pos.distanceTo(F.gap) < 7) return { id: 'trap', step: F.state === 'shore' ? 0 : F.n < 3 ? 1 : 2 };
    return null;
  }
  // every 0.2 s: how long the player has stood with idle hands, and the strip that calls for
  stand(live) {
    const g = this.game, P = g.player.pos, now = performance.now() / 1000;
    if (!live || g.acting || P.distanceTo(this.at) > 0.12) { this.stood = 0; this.at.copy(P); } else this.stood += 0.2;
    const s = this.stood > PIC ? this.steps() : null, old = this.strip;
    if (!s || now < (this.rested[s.id + s.step] || 0)) { this.strip = null; if (old && now - this.shownAt > 2) this.seen(old); return; }
    const seen = (g.save.strips ||= {})[s.id] || 0;
    if (!old && this.stood < (seen > 1 || g.save.work?.[DONE[s.id]] ? KNOWN : PIC)) return;
    if (old?.id !== s.id) this.shownAt = now;
    if (now - this.shownAt > SHOWN) { this.seen(s); this.strip = null; } else if (old?.id !== s.id || old.step !== s.step) this.strip = s;
  }
  seen({ id, step }) { const g = this.game; this.rested[id + step] = performance.now() / 1000 + REST; g.save.strips[id] = (g.save.strips[id] || 0) + 1; g.persist(); }
  // One beat of the hint `c`: what the world does now and then.
  pulse(c) {
    const g = this.game, a = g.audio, water = g.world.life?.water, L = LOOK[c.kind];
    this.lit = c; // (also a job's own beat, outside the rule table)
    if (L?.px) { this.flash = 0; this.place(c); this.left = (L.sparks || 1) - 1; this.again = 0.45; }
    if (L?.glow) this.swell = 0;
    switch (c.kind) {
      case 'ripple': water?.ring(c.at.x + rand(-0.4, 0.4), c.at.z + rand(-0.4, 0.4), 1, Math.random() < 0.3 ? 2 : 1); break; // a fish rises, now and then jumps
      case 'splash': water?.ring(c.at.x + rand(-0.3, 0.3), c.at.z + rand(-0.3, 0.3), 1, Math.random() < 0.6 ? 2 : 1); break;
      case 'rim': c.it?.fireplace.stir?.(c.near ? 0.12 : 0.22); break; // the fire breathes
      case 'fire': c.it?.fireplace.stir?.(0.45); a?.shot('wood-lay', c.at, 0.22, 1.5, a.near, rand(0.7, 0.85)); break; // a log settles: a knock, the fire lifts
    }
    if (c.lap && Math.random() < 0.5) this.sound('lake', c.at, 0.5, 1.8); // water lapping at the weir
    if (c.kind === 'berries' && (this.call = (this.call ?? 0) - 1) < 0) { this.call = 3; a?.shot(Math.random() < 0.5 ? 'thrush' : 'thrush-2', _v.copy(c.at).setY(c.at.y + 1.5), 0.25, 6, a.outside, rand(0.97, 1.04)); }
  }
  // `dur` s of a long recording from a point, faded in and out
  sound(name, at, gain, dur) {
    const a = this.game.audio, buf = a?.buffers[name];
    if (!buf) return;
    const src = a.shot(name, at, 0, 3, a.outside, rand(0.95, 1.05), rand(0, Math.max(0, buf.duration - dur - 1)));
    if (!src) return;
    const t = a.ctx.currentTime, gn = src.fade.gain;
    gn.setTargetAtTime(gain, t, 0.25); gn.setTargetAtTime(0, t + dur - 0.6, 0.2); src.stop(t + dur + 0.4);
  }

  // where this glint sits: a point of the thing's surface seen from the eye (its upper half, where the sun falls),
  // ~15 cm proud of it towards the eye (clear of its own surface, still behind walls);
  // water: round the rise; a doorway: along its jamb; a point thing (`at` only) as it is
  place(c) {
    const cam = this.game.engine.camera;
    this.spot.copy(c.at);
    if (c.obj) {
      _b.setFromObject(c.obj);
      for (let i = 0; i < 2; i++) { // two tries (a pick costs ≤ ~1 ms on a desktop); a miss: the middle
        _v.set(rand(_b.min.x, _b.max.x), rand((_b.min.y + _b.max.y) / 2, _b.max.y), rand(_b.min.z, _b.max.z));
        _ray.set(cam.position, _w.subVectors(_v, cam.position).normalize());
        const hit = _ray.intersectObject(c.obj, true)[0];
        if (hit) { this.spot.copy(hit.point); break; }
      }
    } else if (c.kind === 'ripple' || c.kind === 'splash') {
      const a = rand(0, 7), q = Math.sqrt(Math.random()) * 0.6;
      this.spot.x += Math.cos(a) * q; this.spot.z += Math.sin(a) * q;
    } else if (c.kind === 'door') this.spot.y += rand(-0.35, 0.55); // up and down the jamb
    this.glint.position.copy(this.spot).addScaledVector(_w.subVectors(cam.position, this.spot).normalize(), Math.min(0.18, this.spot.distanceTo(cam.position) * 0.1));
  }

  // metres across at distance `d` for `px` CSS pixels on screen
  m(px, d) { return d * 2 * Math.tan(THREE.MathUtils.degToRad(this.game.engine.camera.fov) / 2) * px / innerHeight; }

  // How long the player has gone without getting nearer to it (every 0.2 s): the words come first, the light later.
  patience(c) {
    const key = c?.say || '';
    if (key !== this.key) { this.key = key; this.wait = 0; this.told = -1e9; this.best = Infinity; if (!key) this.game.ui.murmur(null); }
    if (!c) return;
    const d = this.game.player.pos.distanceTo((c.to || c).at);
    if (d < this.best - 1.2) { this.best = d; this.wait = Math.max(0, Math.min(this.wait, LIGHT) - 6); } else this.wait += 0.2;
    if (key && this.wait > WORDS && this.stood > STAND && performance.now() - this.told > AGAIN * 1000 && SAY[key]) { this.told = performance.now(); this.game.ui.murmur(SAY[key]); }
  }

  update(dt) {
    const g = this.game;
    if ((this.t -= dt) <= 0) {
      this.t = 0.2;
      const live = !g.title && !g.paused && !g.ui.modal && !g.stage?.on;
      let c = null;
      try { c = live ? this.route(this.next()) : null; } catch (e) { if (!this.warned) { this.warned = true; console.warn('hints: a rule no longer fits its job', e); } } // a job reworked under the table never stops the frame
      if (c?.kind !== this.cur?.kind) { this.beat = c?.kind === 'fire' ? 0.6 : 0.3; this.call = 0; this.left = 0; }
      this.stand(live);
      this.patience(c);
      this.cur = c;
    }
    const c = this.cur, cam = g.engine.camera, H = innerHeight;
    if (c && BEAT[c.kind] && this.wait > (c.say === 'bark' ? 0 : c.near ? LIGHT / 4 : LIGHT) && this.stood > STAND && (this.beat -= dt) <= 0) { const [lo, hi] = BEAT[c.kind]; this.beat = rand(lo, hi) * RARE; this.pulse(c); }
    const lit = this.lit, L = lit && LOOK[lit.kind];
    if (lit && this.left > 0 && (this.again -= dt) <= 0) { this.left--; this.again = rand(0.3, 0.6); this.flash = 0; this.place(lit); }
    // how much the hint is needed: full far off, fading on the way in, faint once the eye is on it (eased: no pop)
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), th = tv * cam.aspect;
    if (lit) {
      _v.copy(lit.at).applyMatrix4(cam.matrixWorldInverse);
      const aim = 1 - smooth(0.07, 0.22, Math.atan2(Math.hypot(_v.x, _v.y), -_v.z)); // within ~4–13° of the view's middle
      const far = lit.to ? cam.position.distanceTo(lit.to.at) : _v.length(); // a doorway on the way: as far as the thing
      const want = (L.need ?? 0.3 + 0.7 * smooth(2, 18, far)) * (1 - (L.aim ?? 0.85) * aim); // (a spot to go to: stays, settled on it)
      this.need += (want - this.need) * (1 - Math.exp(-dt / 0.4));
    }
    const need = this.need;
    // the glint: a quick rise, a flicker and out (~0.5 s), on the thing's surface seen from here
    if (this.flash >= 0) {
      this.flash += dt;
      const k = this.flash / 0.5, d = cam.position.distanceTo(this.spot);
      if (k >= 1 || !L?.px || d > (L.far || FAR)) { this.flash = -1; this.glint.visible = false; } else {
        this.gCol.value.copy(L.col);
        this.gOp.value = Math.sin(Math.PI * k) ** 2 * (0.75 + 0.25 * Math.sin(this.flash * 70)) * need * this.gain.glint;
        const s = this.m(Math.max(L.px, 0.025 * H), d) * THREE.MathUtils.clamp(5 / d, 1, 1.3); // larger close by
        this.glint.scale.set(s, s, 1);
        this.glint.visible = true;
      }
    }
    // the bloom at the thing: a slow swell and fade with each beat
    let env = 0;
    if (this.swell >= 0) { this.swell += dt; const k = this.swell / SWELL; if (k >= 1 || !L?.glow) this.swell = -1; else env = Math.sin(Math.PI * Math.sqrt(k)) ** 2; }
    this.bloom.visible = false;
    if (env <= 0) return;
    env *= need;
    // where the thing is in the view: `inV` 1 well inside, 0 at the edge or out of it
    _v.copy(lit.at).applyMatrix4(cam.matrixWorldInverse);
    const sx = _v.x / -_v.z, sy = _v.y / -_v.z;
    const inV = _v.z < 0 ? 1 - smooth(0.45, 1.1, Math.max(Math.abs(sx) / th, Math.abs(sy) / tv)) : 0;
    const G = L.glow, far = cam.position.distanceTo(lit.at) > (L.near ?? NEAR), top = far && lit.top;
    const at = top || lit.at, d = cam.position.distanceTo(at); // a hearth from afar: its light in the smoke over the roof
    if (far && !top) { // a shaft of sunlight falling on it
      const w = Math.max(3, this.m(0.09 * H, d));
      _w.copy(g.engine.sun.position).transformDirection(cam.matrixWorldInverse); // the sun's side of the view
      this.bRot.value = THREE.MathUtils.clamp(-_w.x * 0.6, -0.35, 0.35);
      this.bloom.scale.set(w, w * 2.5, 1); this.bloom.center.set(0.5, 0.03); this.bloom.position.copy(at);
      this.bShaft.value = 1; this.bOp.value = env * this.gain.shaft * (1 + 4 * smooth(30, 120, d)) * inV; // brighter the farther: over a rise or roofs
    } else {
      const w = Math.max(G.m, this.m(0.06 * H, d) * (G.asp ? 1.6 : 1));
      this.bloom.scale.set(w, w * (G.asp || G.tall || 1), 1); this.bloom.center.set(0.5, 0.5); this.bRot.value = 0;
      this.bloom.position.copy(at).addScaledVector(_w.subVectors(cam.position, at).normalize(), Math.min(0.3, d * 0.1));
      if (G.asp) this.bloom.position.y += w * G.asp * 0.3; // lying on the water or the grass, not sunk in it
      this.bShaft.value = 0; this.bOp.value = env * this.gain.bloom * inV;
    }
    this.bCol.value.copy(G.col); this.bRing.value = G.ring || 0;
    this.bloom.visible = inV > 0;
  }
}
