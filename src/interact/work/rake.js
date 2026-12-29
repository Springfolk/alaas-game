// The mown grass raked together (от мунньуу) into heaps (бугул), the heaps carried in the arms to the pole and laid
// into a stack (кэбиһии) that stays; with that one full, the next is begun wherever the player lays the hay. The rake draws whatever lies in front of the mower towards the nearest heap, or
// into a new one; an armful is a whole heap. Each hayfield (src/models/hayfield.js) has its own heaps and stack.
// Saved: `save.work.heaps[field]` = [x, z (dm), hay, …], `save.work.stacks[field]` = heaps
// laid at the pole, `save.work.more[field]` = [x, z (dm), heaps laid, …] for the others.
import * as THREE from 'three/webgpu';
import { clamp, damp, ease, fwdX, fwdZ } from '../../util.js';

const L = (sah, en, ru) => ({ sah, en, ru });
const TXT = {
  rake: L('тараах', 'hay rake', 'грабли'),
  hay: L('от', 'armful of hay', 'охапка сена'),
  pull: L('оту тараа', 'rake the hay together', 'сгрести сено'),
  lift: L('оту ыл', 'take the hay in your arms', 'взять сено в охапку'),
  lay: L('оту кэбис', 'lay it on the stack', 'уложить в стог'),
  begin: L('кэбиһиини саҕалаа', 'start a haystack here', 'начать стог здесь'),
  drop: L('оту уур', 'put the hay down', 'положить сено'),
  back: L('төттөрү уур', 'put it back', 'вернуть на место'),
};
export const HEAP = 60, STACK = 6; // wisps in a full heap; heaps in a full stack
const NEAR = 5, REACH = 2.7, HALF = 0.62; // m to a heap the hay still goes to; the rake's reach and half-angle
const PULL = 0.55, LIFT = 0.38; // s
const _t = new THREE.Vector3(), _g = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
// a rake's turn: its haft along `y`, the teeth to the side away from `x` × `y`
const turn = (y, x, out = new THREE.Quaternion()) => { _d.copy(y).normalize(); _z.crossVectors(x, _d).normalize(); _x.crossVectors(_d, _z); return out.setFromRotationMatrix(_m.makeBasis(_x, _d, _z)); };
const CARRY = { p: V(0.3, -0.72, -0.2), q: turn(V(-0.12, 0.62, -0.78), V(-1, 0, 0)) };
const GRIP = V(0.2, -0.5, -0.12); // where the hands hold it while it works (camera space)

export class Rake {
  constructor(hay, parts, find) {
    this.hay = hay; this.parts = parts;
    const work = this.work = hay.work, g = this.game = work.game, hands = this.hands = hay.hands;
    this.n = (work.fields = (work.fields || 0) + 1) - 1;
    hands.addKind('rake', { p: CARRY.p.toArray(), q: CARRY.q }, { r: 0.3, lift: 0.05, sound: 'wood-lay', q: (yaw) => turn(V(fwdX(yaw), 0, fwdZ(yaw)), V(fwdZ(yaw), 0, -fwdX(yaw))) });
    hands.addKind('hay', { p: [0, -0.68, -0.66], r: [0, 0, 0] }, { r: 0.4, lift: 0, q: () => new THREE.Quaternion(), sound: 'wood-lay' });
    const obj = parts.rake;
    this.home = { p: obj.getWorldPosition(V(0, 0, 0)), q: obj.getWorldQuaternion(new THREE.Quaternion()) };
    this.thing = hands.addThing({ kind: 'rake', obj, it: find(obj), name: TXT.rake });
    this.thing.it.thing = this.thing;
    this.thing.put = () => (g.player.pos.distanceTo(this.home.p) < 2.6 ? this.backAct : undefined);
    this.bundle = hands.addThing({ kind: 'hay', obj: parts.bundle, it: { off: true }, name: TXT.hay, hay: 0 });
    this.bundle.put = () => this.dropAct;
    parts.bundle.visible = false;
    // the heaps, in world space
    this.heaps = parts.heaps.map((o, i) => { g.engine.scene.attach(o); g.engine.scene.attach(parts.boxes[i]); return { o, it: find(parts.boxes[i]), hay: 0, h: 0 }; });
    // the stacks: the one at the field's pole, and those the player begins elsewhere (`at`: its pole and bed, unseen until then)
    const rick = (stack, box, at) => { const p = stack.getWorldPosition(V(0, 0, 0)), wall = { kind: 'circle', x: p.x, z: p.z, r: 0.14 }; if (!at) g.world.colliders.push(wall); return { p, stack, it: find(box), wall, at, on: !at, laid: 0, high: 0 }; };
    for (const m of parts.more) { g.engine.scene.attach(m.at); g.engine.scene.attach(m.box); }
    this.ricks = [rick(parts.stack, parts.stackBox), ...parts.more.map((m) => rick(m.stack, m.box, m.at))];
    const W = g.save.work, S = W.heaps?.[this.n] || [];
    for (let i = 0; i + 2 < S.length; i += 3) this.heapAt(S[i] / 10, S[i + 1] / 10, S[i + 2]);
    for (const h of this.heaps) { h.h = h.hay; this.shape(h); }
    this.ricks[0].laid = W.stacks?.[this.n] || 0;
    const O = W.more?.[this.n] || [];
    for (let i = 0; i + 2 < O.length && i / 3 + 1 < this.ricks.length; i += 3) { const k = this.ricks[i / 3 + 1]; this.found(k, O[i] / 10, O[i + 1] / 10); k.laid = O[i + 2]; }
    for (const k of this.ricks) { k.high = k.laid; this.stand(k); }
    this.flying = []; this.k = -1;
    const own = hands.pose;
    hands.pose = (dt, cam) => (hands.held === this.thing ? this.posed(cam) : own?.(dt, cam));
  }
  get held() { return this.hands.held === this.thing; }
  get carrying() { return this.hands.held === this.bundle; }
  get pole() { return this.ricks[0].p; }
  // the stack within reach that still takes hay
  atPole() { return this.ricks.find((k) => k.on && k.laid < STACK && this.game.player.pos.distanceTo(k.p) < 3.4); }
  // where a new stack could stand in front of the player: none unfinished, open meadow near the field, clear of everything; or null
  site() {
    const free = this.ricks.find((k) => !k.on), P = this.game.player, W = this.game.world;
    if (!free || this.ricks.some((k) => k.on && k.laid < STACK)) return null;
    const x = P.pos.x + fwdX(P.yaw) * 2.2, z = P.pos.z + fwdZ(P.yaw) * 2.2, h = W.terrain.height(x, z);
    if (Math.hypot(x - this.pole.x, z - this.pole.z) > 45 || !this.hay.mask.open(x, z, 1.2)) return null;
    for (const [a, b] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (Math.abs(W.terrain.height(x + a, z + b) - h) > 0.25) return null;
    const c = W.collide(x, z, 1.3, h);
    return Math.hypot(c.x - x, c.z - z) < 0.05 ? { free, x, z } : null;
  }
  // a pole is set on its bed there
  found(k, x, z) {
    const W = this.game.world, y = W.drawnAt(x, z);
    k.at.position.set(x, y, z); k.at.rotation.y = x * 5 + z; k.at.visible = k.on = true; k.p.set(x, y + 0.04, z); k.at.updateMatrixWorld();
    k.it.target.position.set(x, y + 1.2, z); k.it.target.userData.sphere = undefined; k.it.target.updateMatrixWorld(); k.it.off = false;
    k.wall.x = x; k.wall.z = z; W.colliders.push(k.wall);
  }

  actFor(it) {
    if (it === this.thing.it) return this.hands.held ? null : this.hands.takeAct;
    const k = this.ricks.find((o) => o.it === it);
    if (k) return this.carrying && k.laid < STACK ? this.layAct : undefined;
    const h = this.heaps.find((o) => o.it === it);
    if (h) return this.hands.held ? undefined : this.liftAct;
    return undefined;
  }
  idleAct() {
    if (this.carrying) {
      if (this.atPole()) return this.layAct;
      const now = performance.now(); if (now - (this.sought || 0) > 200) { this.sought = now; this.here = this.site(); }
      return this.here ? this.beginAct : null;
    }
    if (!this.held) return null;
    if (this.k >= 0) return this.busyAct;
    const now = performance.now();
    if (now - (this.looked || 0) > 150) { this.looked = now; this.some = this.within(REACH, HALF, 1).length > 0; }
    return this.some ? this.pullAct : null;
  }
  busyAct = { id: 'none', label: L('', '', ''), run: async () => {}, tap: () => { this.again = true; } };
  pullAct = { id: 'rake', label: TXT.pull, run: async () => this.pull() };
  backAct = {
    id: 'back', label: TXT.back,
    run: async (game) => {
      if (!this.held) return;
      this.k = -1;
      const t = this.hands.letGo();
      await this.hands.fly(t, this.home.p, this.home.q, 0.5);
      game.audio?.play('wood-lay', this.home.p);
      t.it.off = false; t.obj.userData.sphere = undefined;
    },
  };
  liftAct = {
    id: 'lift-hay', label: TXT.lift,
    run: async (game, it) => {
      const h = this.heaps.find((o) => o.it === it), b = this.bundle;
      if (!h || !h.hay || this.hands.held) return;
      b.hay = h.hay; h.hay = h.h = 0; this.shape(h); this.keep();
      b.obj.position.copy(h.o.position); b.obj.quaternion.copy(h.o.quaternion); b.obj.scale.setScalar(this.size(b.hay) * 0.62);
      this.hands.hold(b); this.hands.weigh(0.35); this.rustle(1.6);
      game.promptKey = null;
    },
  };
  dropAct = {
    id: 'drop-hay', label: TXT.drop,
    run: async () => {
      const b = this.bundle, P = this.game.player;
      if (!this.carrying) return;
      const x = P.pos.x + fwdX(P.yaw) * 1.1, z = P.pos.z + fwdZ(P.yaw) * 1.1, h = this.nearHeap(x, z, 1.6) || this.heapAt(x, z, 0);
      if (!h) return;
      this.hands.letGo();
      await this.hands.fly(b, V(h.o.position.x, h.o.position.y + 0.1, h.o.position.z), new THREE.Quaternion(), 0.35);
      b.obj.visible = false; h.hay += b.hay; this.keep(); this.rustle(1.4);
    },
  };
  beginAct = {
    id: 'begin-stack', label: TXT.begin,
    run: async () => {
      const at = this.carrying && this.site(); this.here = null;
      if (!at) return;
      this.found(at.free, at.x, at.z); this.game.audio?.play('wood-lay', at.free.p);
      await this.lay(at.free);
    },
  };
  layAct = { id: 'lay-hay', label: TXT.lay, run: async () => { const k = this.atPole(); if (k) await this.lay(k); } };
  async lay(k) {
    const b = this.bundle;
    if (!this.carrying) return;
    this.hands.letGo();
    const n = Math.min(1, b.hay / HEAP); // (a small heap raises it by as much)
    await this.hands.fly(b, V(k.p.x, k.p.y + 0.3 + this.top(k.laid) * 0.8, k.p.z), new THREE.Quaternion(), 0.55);
    b.obj.visible = false; this.rustle(2);
    k.laid = Math.min(STACK, k.laid + n); if (k.laid > STACK - 0.02) k.laid = STACK;
    this.keepStacks();
    this.work.count('hayLaid');
    if (k.laid === STACK) this.work.count('haystacks');
    this.game.promptKey = null;
  }
  keepStacks() {
    const W = this.game.save.work, S = W.stacks ||= [], O = W.more ||= [], two = (v) => Math.round(v * 100) / 100;
    S[this.n] = two(this.ricks[0].laid); for (let i = 0; i < S.length; i++) S[i] ||= 0;
    O[this.n] = this.ricks.slice(1).filter((k) => k.on).flatMap((k) => [Math.round(k.p.x * 10), Math.round(k.p.z * 10), two(k.laid)]); for (let i = 0; i < O.length; i++) O[i] ||= [];
    this.game.persist();
  }
  rustle(k) { const a = this.game.audio; a?.step?.('grass', k); setTimeout(() => a?.step?.('grass', k * 0.7), 130); }

  // the wisps lying in the rake's sweep (of whichever field's scythe cut them); at most `max`
  within(R, half, max = Infinity) {
    const P = this.game.player, fx = fwdX(P.yaw), fz = fwdZ(P.yaw), out = [], c = Math.cos(half);
    for (const j of this.work.jobs) if (j.lie) for (let i = 0; i < j.lie.length; i++) {
      const w = j.lie[i]; if (!w) continue;
      const dx = w.x - P.pos.x, dz = w.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d > R || d < 0.3 || (dx * fx + dz * fz) / d < c) continue;
      out.push({ j, i, w }); if (out.length >= max) return out;
    }
    return out;
  }
  // hay lying loose within `R` m of the player, all round
  loose(R = 6) { return this.within(R, Math.PI).length; }

  // the next step of the hay for a player standing here (the strip of pictures: src/interact/hints.js), or −1
  step() {
    const P = this.game.player.pos, held = this.hands.held;
    if (this.carrying) return 2;
    if (held && held !== this.thing && held.kind !== 'khotuur') return -1;
    if (this.loose() >= (this.held ? 1 : 45)) return 0; // (four blows' grass on the ground)
    return this.ricks.some((k) => !k.on || k.laid < STACK) && this.heaps.some((h) => h.hay >= 20 && h.o.position.distanceTo(P) < 7) ? 1 : -1;
  }

  size(hay) { return Math.cbrt(clamp(hay / HEAP, 0.06, 1.3)); }
  shape(h) {
    h.o.visible = h.h > 0.5; h.it.off = h.hay < 1;
    if (h.o.visible) h.o.scale.setScalar(this.size(h.h));
  }
  nearHeap(x, z, R = NEAR) {
    let best = null, bd = R;
    for (const h of this.heaps) if (h.hay > 0 && h.hay < HEAP * 1.25) { const d = Math.hypot(h.o.position.x - x, h.o.position.z - z); if (d < bd) { bd = d; best = h; } }
    return best;
  }
  heapAt(x, z, hay) {
    const h = this.heaps.find((o) => !o.hay && !(o.h > 0.5)), W = this.game.world;
    if (!h) return null;
    const c = W.collide(x, z, 0.55, W.terrain.height(x, z));
    h.o.position.set(c.x, W.drawnAt(c.x, c.z) - 0.02, c.z); h.o.rotation.y = c.x * 7 + c.z * 3; h.hay = hay;
    h.it.target.position.copy(h.o.position).setY(h.o.position.y + 0.3); h.it.target.userData.sphere = undefined; h.it.target.updateMatrixWorld();
    return h;
  }
  keep() {
    const S = [];
    for (const h of this.heaps) if (h.hay >= 1) S.push(Math.round(h.o.position.x * 10), Math.round(h.o.position.z * 10), Math.round(h.hay));
    const A = this.game.save.work.heaps ||= []; A[this.n] = S; for (let i = 0; i < A.length; i++) A[i] ||= [];
    this.game.persist();
  }

  // one stroke: the teeth down in the hay, drawn towards the feet; the wisps they catch slide on into the heap
  pull() {
    if (!this.held || this.k >= 0) return;
    const P = this.game.player, got = this.within(REACH, HALF);
    if (!got.length) return;
    this.k = 0; this.again = false; this.game.promptKey = null;
    const x = P.pos.x + fwdX(P.yaw) * 1.25, z = P.pos.z + fwdZ(P.yaw) * 1.25;
    const h = this.nearHeap(x, z) || this.heapAt(x, z, 0);
    if (!h) { this.k = -1; return; } // (every heap of the field stands full)
    const S = this.game.save.work.swaths || [], M = new THREE.Matrix4();
    for (const { j, i, w } of got) {
      j.lie[i] = null; j.loose = j.loose?.filter((o) => o.i !== i);
      if (S[w.s + 3] > 0) S[w.s + 3] *= -1; // that blow's grass is off the ground (src/interact/work/hay.js)
      this.flying.push({ j, i, h, m: j.parts.swath.getMatrixAt(i, M).clone(), t: -0.12 - 0.3 * (Math.hypot(w.x - P.pos.x, w.z - P.pos.z) < 1.4 ? 1 : 0) - Math.random() * 0.08, T: 0.4 + Math.random() * 0.15 });
    }
    h.hay += got.length; this.keep(); h.it.off = false;
    this.work.count('raked', got.length);
  }

  top(n) { return 2.35 * clamp(0.16 + 0.84 * n / STACK, 0, 1); } // m: how high the stack stands
  stand(o) {
    const n = o.high, s = o.stack, k = clamp(n / STACK, 0, 1);
    s.visible = n > 0.05;
    const r = 0.72 + 0.28 * Math.sqrt(k);
    s.scale.set(r, this.top(n) / 2.35, r); s.updateMatrixWorld();
    o.wall.r = n > 0.05 ? 1.05 * r : 0.14;
  }

  update(dt) {
    // the heaps and the stack settle to their size
    for (const h of this.heaps) if (Math.abs(h.h - h.hay) > 0.3) {
      const wait = this.flying.some((w) => w.h === h && w.t < w.T * 0.6);
      if (!wait) { h.h = damp(h.h, h.hay, 5, dt); if (Math.abs(h.h - h.hay) <= 0.3) h.h = h.hay; this.shape(h); }
    }
    for (const k of this.ricks) if (Math.abs(k.high - k.laid) > 0.004) { k.high = damp(k.high, k.laid, 4, dt); if (Math.abs(k.high - k.laid) <= 0.004) k.high = k.laid; this.stand(k); }
    if (this.flying.length) {
      const M = this._m4 ||= new THREE.Matrix4(), dirty = new Set();
      this.flying = this.flying.filter((w) => {
        w.t += dt;
        const k = ease(clamp(w.t / w.T, 0, 1)), e = w.m.elements, o = w.h.o.position, s = this.parts;
        M.copy(w.m);
        M.elements[12] = e[12] + (o.x - e[12]) * k; M.elements[14] = e[14] + (o.z - e[14]) * k;
        M.elements[13] = e[13] + (o.y + 0.25 * this.size(w.h.h || 1) - e[13]) * k + Math.sin(k * Math.PI) * 0.06;
        w.j.parts.swath.setMatrixAt(w.i, k < 1 ? M : zero); dirty.add(w.j.parts.swath);
        return k < 1 && s;
      });
      for (const s of dirty) s.instanceMatrix.needsUpdate = true;
    }
    if (this.k < 0) return;
    if (!this.held) { this.k = -1; return; }
    const was = this.k; this.k += dt;
    if (was < 0.12 && this.k >= 0.12) { this.rustle(1.5); this.game.player.springV -= 0.2; }
    if (this.k > PULL + LIFT) { this.k = -1; this.looked = 0; this.game.promptKey = null; if (this.again) this.pull(); }
  }

  // reaching out, the teeth on the ground, drawn in, lifted back (camera space; the ground's point from the world)
  posed(cam) {
    if (this.k < 0) return null;
    const P = this.game.player, W = this.game.world, O = this._pose ||= { p: V(0, 0, 0), q: new THREE.Quaternion() };
    const a = clamp(this.k / 0.12, 0, 1), b = clamp((this.k - 0.12) / (PULL - 0.12), 0, 1), c = ease(clamp((this.k - PULL) / LIFT, 0, 1));
    const d = 2.05 - 0.95 * ease(b), x = P.pos.x + fwdX(P.yaw) * d, z = P.pos.z + fwdZ(P.yaw) * d;
    _t.set(x, W.drawnAt(x, z) + 0.07 + 0.25 * (1 - a), z).applyMatrix4(cam.matrixWorldInverse);
    _g.copy(GRIP); _g.z += 0.22 * b;
    const dir = _d.copy(_t).sub(_g).normalize().clone();
    turn(dir, _x.set(-1, 0, 0), O.q);
    O.p.copy(_t).addScaledVector(dir, -this.parts.rakeLen);
    if (c > 0) { O.p.lerp(CARRY.p, c); O.q.slerp(CARRY.q, c); } else if (a < 1) { O.p.lerp(CARRY.p, 1 - ease(a)); O.q.slerp(_q.copy(CARRY.q), 1 - ease(a)); }
    return O;
  }
}
