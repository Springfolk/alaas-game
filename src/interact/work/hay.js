// От охсуу: mowing with the old Sakha scythe (саха хотуура). It is a chopping tool: each tap is a blow, swung up
// above one shoulder and brought down across the body to the other side, so its tip undercuts the grass in a
// half-circle before the mower; the blows go right to left and left to right in turn. There is a rhythm to find, told
// only by the blade: it whispers back through the grass, and a tap on that whisper lets the swing run on into the next
// blow, fuller each time (`flow`); any other tap is an ordinary blow. Now and then the meadow answers (`wake`). Two or three blows from one stance, a step on.
// The meadow's own grass is mown (the grass mask, src/nature/grass.js `mask.mow`); cut wisps lie where the blade
// went. Nothing is told in words. Props: src/models/hayfield.js.
import * as THREE from 'three/webgpu';
import { clamp, ease, fwdX, fwdZ } from '../../util.js';
import { Rake } from './rake.js';

const L = (sah, en, ru) => ({ sah, en, ru });
const TXT = {
  name: L('саха хотуура', 'Sakha scythe', 'якутская коса'),
  mow: L('оту оҕус', 'strike the grass', 'ударить по траве'),
  hang: L('хотууру ыйаа', 'hang the scythe up', 'повесить косу'),
};
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
function basisQ(y, xHint, out = new THREE.Quaternion()) {
  const Y = _v.copy(y).normalize().clone(), Z = new THREE.Vector3().crossVectors(xHint, Y).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
  return out.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// camera-space poses (origin: the grip's end): carried; for a blow from the right, raised above the right shoulder
// and swept down across to the low left (`side` -1 mirrors them: from the left to the low right)
const CARRY = { p: V(0.34, -0.5, -0.42), q: basisQ(V(-0.25, 0.25, -0.93), V(-0.9, -0.3, 0.2)) };
const pose = (p, y, x) => ({ p, y, x, q: basisQ(y, x) });
const HIGH = pose(V(0.3, -0.06, -0.44), V(0.5, 0.78, 0.38), V(-0.7, 0.3, -0.6)); // the snath up and out over the shoulder
const MID = pose(V(0.12, -0.36, -0.5), V(0.1, -0.2, -0.97), V(-1, -0.1, 0)); // across the front, the blade at the grass
const END = pose(V(-0.12, -0.44, -0.5), V(-0.6, -0.25, -0.76), V(-0.4, 0.1, 0.9)); // swept through to the low other side
const mirror = (P) => ({ p: V(-P.p.x, P.p.y, P.p.z), q: basisQ(V(-P.y.x, P.y.y, P.y.z), V(-P.x.x, P.x.y, P.x.z)) });
const SIDE = { 1: { HIGH, MID, END }, [-1]: { HIGH: mirror(HIGH), MID: mirror(MID), END: mirror(END) } };
const REACH = 2.1, HALF = 1.05; // the blade's reach (m) and half-angle (rad) from a full swing
const FLOW = 0.25, BEAT = [0.35, 0.4]; // what a blow in time adds; its time: from this far through the coming back until s after
const RISE = 0.32, BACK = 0.42; // s to swing it up; s for it to come back after a blow (the beat)

export class Hay {
  constructor(work, parts, find) {
    this.work = work;
    const game = this.game = work.game, hands = this.hands = work.hands;
    this.parts = parts;
    hands.addKind('khotuur', { p: CARRY.p.toArray(), q: CARRY.q }, {
      r: 0.25, lift: 0.03, sound: 'wood-lay',
      q: (yaw) => basisQ(V(fwdX(yaw + 1.2), 0, fwdZ(yaw + 1.2)), V(fwdX(yaw - 0.37), 0, fwdZ(yaw - 0.37))),
    });
    this.scythe = hands.addThing({ kind: 'khotuur', obj: parts.scythe, it: find(parts.scythe), name: TXT.name });
    this.scythe.it.thing = this.scythe;
    this.scythe.put = () => (!this.sw && game.player.pos.distanceTo(this.home.p) < 2.6 ? this.hangAct : undefined); // by its post: hung up
    this.home = { p: parts.scythe.position.clone(), q: parts.scythe.quaternion.clone() };
    this.rackIt = game.world.interactables.find((i) => i.rack && i.target === parts.post); // its own post (there is one by home and one at the hay camp)
    this.sw = null;
    this.side = 1; // the next blow comes from the right (1) or the left (-1)
    this.flow = 0; this.idle = 9; // how well the blows run on (0 … 1); s since the scythe came back
    this.calm = 7 + Math.random() * 6; this.larkAt = 3; // blows until the meadow may answer; answers until the lark
    this.next = 0; // the swath's next wisp
    this.lie = new Array(parts.max).fill(null); // where each wisp lies ({ x, z, s: its blow in the save }), null once raked up
    const own = hands.pose;
    hands.pose = (dt, cam) => (hands.held === this.scythe ? this.posed(dt, cam) : own?.(dt, cam));
    game.engine.scene.attach(parts.swath); // world space: wisps are placed by world coordinates
    parts.swath.position.set(0, 0, 0); parts.swath.quaternion.identity(); parts.swath.updateMatrixWorld();
    this.rake = new Rake(this, parts, find);
    // the mowing kept in the save (`save.work.swaths`: per blow x, z (dm), yaw, power (/100; below 0: its grass raked up), side) is cut again
    // once the meadow's texels are in; it is shared by every scythe (one meadow mask)
    if (!work.mowReplayed) { work.mowReplayed = true; const S = game.save.work.swaths; if (S?.length) this.mask?.whenLoaded(() => { for (let i = 0; i + 4 < S.length; i += 5) this.cut(Math.abs(S[i + 3]) / 100, S[i + 4], { s: i, bare: S[i + 3] < 0, x: S[i] / 10, z: S[i + 1] / 10, yaw: S[i + 2] / 100 }); }); }
  }
  get held() { return this.hands.held === this.scythe; }
  get mask() { return this.game.world._field?.mask; }

  actFor(it) {
    const r = this.rake.actFor(it); if (r !== undefined) return r;
    if (it.khotuur) return this.hands.held || this.sw ? null : this.hands.takeAct;
    if (it.rack) return this.held && !this.sw ? this.hangAct : undefined;
    return undefined;
  }
  // the hands with nothing in focus: the scythe strikes
  idleAct() {
    if (!this.held) return this.rake.idleAct();
    return !this.sw || this.sw.phase === 'back' ? this.mowAct : this.noAct;
  }
  noAct = { id: 'none', label: L('', '', ''), run: async () => {} };
  mowAct = { id: 'mow', label: TXT.mow, run: () => this.strike(), tap: () => { if (this.sw) this.sw.next = true; } }; // a tap mid-blow: one more after it
  hangAct = {
    id: 'hang-scythe', label: TXT.hang,
    run: async (game) => {
      if (!this.held) return;
      const t = this.hands.letGo();
      await this.hands.fly(t, this.home.p, this.home.q, 0.5);
      game.audio?.play('wood-lay', this.home.p);
      t.it.off = false; t.obj.userData.sphere = undefined;
    },
  };

  // A blow; a tap while the scythe has hardly begun to come back is kept for when it has.
  async strike() {
    if (!this.held) return;
    const was = this.sw, on = was ? was.k >= BEAT[0] : this.idle < BEAT[1];
    if (was && (was.phase !== 'back' || !on)) { was.next = true; return; }
    this.flow = on ? Math.min(1, this.flow + FLOW) : this.flow * 0.5;
    const from = was && { p: this._pose.p.clone(), q: this._pose.q.clone() }; // in time: straight up from where the swing has got to
    const g = this.game, side = this.side, power = 1 + 0.22 * this.flow + 0.1 * (g.world._wind?.dew.value || 0); // (wet grass cuts easier)
    this.side = -side;
    const sw = this.sw = { phase: 'raise', t: 0, power: 0, top: 1, side, k: 0, from };
    await new Promise((res) => { sw.go = res; });
    sw.phase = 'fall'; sw.k = 0;
    g.audio?.play('swish', g.engine.camera.position, { vol: 0.85 + 0.35 * this.flow, rate: (side > 0 ? 1.04 : 0.94) - 0.06 * this.flow });
    await new Promise((res) => { sw.cut = res; });
    this.cut(power, side);
    g.promptKey = null;
  }

  // the blade's half-circle: every tall texel within reach and in front goes down
  // `again`: a saved blow cut again at load ({ x, z, yaw }: quiet, not counted)
  cut(power, side = 1, again = null) {
    const g = this.game, pl = g.player, m = this.mask;
    const at = again || { x: pl.pos.x, z: pl.pos.z, yaw: pl.yaw };
    // from a low swing the blade has little way: a short, narrow cut
    const R = REACH * (0.42 + 0.58 * power), half = HALF * (0.45 + 0.55 * power), fx = fwdX(at.yaw), fz = fwdZ(at.yaw), x0 = at.x, z0 = at.z;
    const sx = -fz * side, sz = fx * side; // towards where the blade ends (the blow's far side)
    const cells = [];
    const n = m.mow(x0 - R, z0 - R, x0 + R, z0 + R, (x, z) => {
      const dx = x - x0, dz = z - z0, d = Math.hypot(dx, dz);
      if (d < 0.35 || d > R) return false;
      if (Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)) > half) return false;
      cells.push(x, z);
      return true;
    }, !!again);
    if (!again) g.player.springV -= 0.25 + 0.6 * power;
    if (again) { /* quiet */ } else if (n && power > 0.3) g.audio?.play('scythe', _v.set(x0 + fx, pl.pos.y, z0 + fz)); else g.audio?.step?.('grass', 1 + 2 * power);
    if (!n || again?.bare) return;
    // wisps of cut grass, lying across the blade's path, carried towards the side the blade ends on
    const sw = this.parts.swath, M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const s0 = again ? again.s : g.save.work.swaths?.length || 0;
    const first = this.next, wild = 1.1 - 0.7 * this.flow; // blows in time lay the grass in an even swath
    for (let i = 0; i < cells.length; i += 2) {
      if (Math.random() < 0.45) continue;
      const x = cells[i] + (Math.random() - 0.5) * 0.3 + sx * 0.15, z = cells[i + 1] + (Math.random() - 0.5) * 0.3 + sz * 0.15;
      // on the ground as drawn, tipped to its slope
      const W = g.world, gx = (W.drawnAt(x + 0.3, z) - W.drawnAt(x - 0.3, z)) / 0.6, gz = (W.drawnAt(x, z + 0.3) - W.drawnAt(x, z - 0.3)) / 0.6;
      p.set(x, W.drawnAt(x, z) + 0.006, z);
      q.setFromUnitVectors(_up, _v.set(-gx, 1, -gz).normalize()).multiply(_q.setFromAxisAngle(_up, Math.atan2(fx, fz) + (Math.random() - 0.5) * wild));
      sw.setMatrixAt(this.next, M4.compose(p, q, s.setScalar(0.55 + Math.random() * 0.35)));
      this.lie[this.next] = { x, z, s: s0 };
      if (sw.n <= this.next) sw.n = this.next + 1;
      this.next = (this.next + 1) % this.parts.max;
    }
    sw.instanceMatrix.needsUpdate = true;
    if (again) return;
    (g.save.work.swaths ||= []).push(Math.round(x0 * 10), Math.round(z0 * 10), Math.round(at.yaw * 100), Math.round(power * 100), side);
    this.work.count('mown', Math.round(n * m.texel * m.texel * 10) / 10);
    this.work.count('blows');
    this.toss(first, fx, fz, sx, sz);
    if (--this.calm < 0) this.wake(x0 + fx * 1.1, z0 + fz * 1.1, fx, fz);
  }

  // the cut stems leave the blade: this blow's wisps rise off the ground, turn over and fall where they will lie
  toss(first, fx, fz, sx, sz) {
    const sw = this.parts.swath, n = (this.next - first + this.parts.max) % this.parts.max, L = this.loose = [];
    for (let j = 0; j < n; j++) {
      const i = (first + j) % this.parts.max, m = sw.getMatrixAt(i, new THREE.Matrix4());
      L.push({ i, m, t: -Math.random() * 0.06, T: 0.34 + Math.random() * 0.2, up: 0.18 + Math.random() * 0.3, x: -sx * 0.5 + fx * 0.1, z: -sz * 0.5 + fz * 0.1, spin: (Math.random() - 0.5) * 3 });
    }
    this.fall(0);
  }
  fall(dt) {
    const sw = this.parts.swath, M = this._m4 ||= new THREE.Matrix4(), R = this._r4 ||= new THREE.Matrix4();
    this.loose = this.loose.filter((w) => {
      w.t += dt;
      const k = clamp(w.t / w.T, 0, 1), back = (1 - k) ** 2, e = w.m.elements;
      R.makeRotationX(w.spin * (1 - k)); M.copy(w.m).multiply(R);
      M.elements[12] = e[12] + w.x * back; M.elements[13] = e[13] + w.up * 4 * k * (1 - k) + 0.12 * (1 - k); M.elements[14] = e[14] + w.z * back;
      sw.setMatrixAt(w.i, k < 1 ? M : w.m);
      return k < 1;
    });
    sw.instanceMatrix.needsUpdate = true;
  }
  // the meadow answers, seldom: grasshoppers mostly, butterflies by day, once in a long while a lark
  wake(x, z, fx, fz) {
    const g = this.game, life = g.world.life, y = g.world.terrain.height(x, z), dewy = (g.world._wind?.dew.value || 0) > 0.4;
    this.calm = 14 + Math.random() * 26;
    if (--this.larkAt < 0) { this.larkAt = 4 + Math.random() * 4; life?.birds.flushLark(x, y, z, fx, fz); }
    else life?.startle.wake(!dewy && Math.random() < 0.4, x, y, z, fx, fz);
  }

  update(dt) {
    this.rake.update(dt);
    if (this.loose?.length) this.fall(dt);
    const sw = this.sw, g = this.game;
    const off = !this.held;
    if (this.rackIt.off !== off) { this.rackIt.off = off; g.promptKey = null; }
    if (!off) g.player.swing = !sw || sw.phase === 'back' ? 0 : sw.side * (sw.phase === 'raise' ? -0.012 : 0.02) * (0.5 + 0.5 * this.flow); // the body goes with the blade
    if (!sw) { this.idle += dt; if (this.idle > BEAT[1]) this.flow = Math.max(0, this.flow - dt * 0.6); return; }
    if (!this.held) { this.sw = null; g.player.swing = 0; return; }
    if (sw.phase === 'raise') {
      sw.t += dt;
      sw.power = sw.top * ease(Math.min(1, sw.t / (RISE * (0.5 + 0.5 * sw.top))));
      if (sw.power >= sw.top - 1e-3 && sw.go) { const f = sw.go; sw.go = null; f(); }
    } else if (sw.phase === 'fall') {
      sw.k = Math.min(1, sw.k + dt / 0.14);
      if (sw.k >= 1) { sw.phase = 'sweep'; sw.k = 0; sw.cut(); }
    } else if (sw.phase === 'sweep') {
      sw.k = Math.min(1, sw.k + dt / 0.18);
      if (sw.k >= 1) { sw.phase = 'back'; sw.k = 0; }
    } else if (sw.phase === 'back') {
      sw.k = Math.min(1, sw.k + dt / BACK);
      if (!sw.said && sw.k > 0.3) { sw.said = true; g.audio?.play('swish', g.engine.camera.position, { vol: 0.32, rate: 0.78 }); } // the beat: the blade whispers back
      if (sw.k >= 1) {
        this.sw = null; this.idle = sw.next ? 9 : 0; g.promptKey = null;
        if (sw.next) this.strike(); // the early tap's blow
      }
    }
  }

  // the held scythe while a blow runs (camera space): up over one shoulder, down across to the other side
  posed() {
    const sw = this.sw;
    if (!sw) return null;
    const P = this._pose ||= { p: new THREE.Vector3(), q: new THREE.Quaternion() }, S = SIDE[sw.side];
    const mix = (a, b, k) => { P.p.lerpVectors(a.p, b.p, k); P.q.slerpQuaternions(a.q, b.q, k); };
    const high = S.HIGH;
    if (sw.phase === 'raise') mix(sw.from || CARRY, high, sw.top ? sw.power / sw.top : 1);
    else if (sw.phase === 'fall') mix(high, S.MID, sw.k * sw.k);
    else if (sw.phase === 'sweep') mix(S.MID, S.END, ease(sw.k));
    else mix(S.END, CARRY, ease(sw.k));
    return P;
  }
}
