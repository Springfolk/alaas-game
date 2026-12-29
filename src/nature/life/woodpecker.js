// The woodpecker (тиит тоҥсоҕойо) of the north forest: its drumming carries across the alaas, and following it leads to
// the bird, clinging to one of the dead larches by the game trail (src/models/snag.js): it drums, hitches up and round
// the trunk, chisels so that chips fall. Who comes too near sends it, bounding, to the next larch. Watching it finds
// its card.
import * as THREE from 'three/webgpu';
import { Bird } from './birds.js';
import { buildFlock } from './flock.js';
import { Instances } from '../../engine/instances.js';
import { rand, damp, clamp, smooth } from '../../util.js';

const OFF = 0.043, CLOSE = 4.2, SEEN = 17; // m: the body off the bark; it flies from this near; it can be watched from
const ROLL = { at: 2.52, len: 0.68, hz: 21 }; // one drum roll in the recording (s), its strokes
const CHIPS = 14;

export async function buildWoodpecker(ctx, world, { W }) {
  const snags = world.placed.filter((p) => p.model === 'snag');
  if (!snags.length) return null;
  const b = new Bird(null, 'woodpecker');
  const eye = new THREE.Vector3(), flock = await buildFlock(world, [b], { W, eye });
  Object.assign(b, { shown: 1, fold: 1, frozen: true, tuck: 0, amp: 0, dih: 0 });

  const perch = snags.map(({ object, x, z, y }) => ({ ...object.userData.perch, o: new THREE.Vector3(x, y, z) }));
  // the place on trunk `i` at height y, angle a: the body's middle and the way out from the bark
  const out = new THREE.Vector3(), spot = new THREE.Vector3();
  const cling = (i, y, a) => { const c = perch[i].at(y); out.set(Math.cos(a), 0, Math.sin(a)); return spot.copy(perch[i].o).add(c.p).addScaledVector(out, c.r + OFF); };
  const upright = (v) => v.copy(out).multiplyScalar(-0.12).setY(1).normalize(); // head up, breast to the trunk

  const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), new THREE.MeshBasicMaterial({ visible: false })); // what the stage frames
  proxy.userData.dynamic = true; proxy.castShadow = false; world.scene.add(proxy);
  world.interactables.push({ entry: 'woodpecker', target: proxy });

  // chips off the bill
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute([-0.011, 0, -0.003, 0.011, 0.002, -0.002, 0.009, 0, 0.004, -0.01, 0.002, 0.003], 3)); cg.setIndex([0, 1, 2, 0, 2, 3]); cg.computeVertexNormals();
  const chips = new Instances(cg, new THREE.MeshStandardNodeMaterial({ name: 'woodpecker-chips', color: 0xd9b98a, roughness: 0.9, side: THREE.DoubleSide }), CHIPS);
  chips.name = 'woodpecker-chips'; chips.n = 0; chips.frustumCulled = false; chips.userData.dynamic = true; world.scene.add(chips);
  const fall = Array.from({ length: CHIPS }, () => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), e: new THREE.Euler(), s: 1 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3();
  let next = 0, live = false;
  const chip = (bill) => { const c = fall[next = (next + 1) % CHIPS]; c.t = 3; c.p.copy(bill); c.v.copy(out).multiplyScalar(rand(0.3, 1)).add(s3.set(rand(-0.4, 0.4), rand(0, 0.7), rand(-0.4, 0.4))); c.e.set(rand(0, 6), rand(0, 6), rand(0, 6)); c.s = rand(0.6, 1.5); live = true; };
  const chipsStep = (dt) => {
    if (!live) return;
    let n = 0;
    for (const c of fall) {
      if (c.t <= 0) continue;
      c.t -= dt; c.v.y -= 9.8 * dt; c.v.multiplyScalar(Math.exp(-2.6 * dt)); c.p.addScaledVector(c.v, dt); c.e.x += 9 * dt; c.e.z += 6 * dt;
      if (c.p.y < world.terrain.height(c.p.x, c.p.z)) c.t = 0;
      if (c.t > 0) chips.setMatrixAt(n++, m4.compose(c.p, q.setFromEuler(c.e), s3.setScalar(c.s)));
    }
    chips.n = n; chips.instanceMatrix.needsUpdate = true; live = n > 0;
  };

  let at = 0, y = 3.1, a = perch[0].face, yTo = y, aTo = a, mode = 'cling', act = 'look', t = 0, wait = 2, seen = 0, told = false, path = null, u = 0, len = 1, tap = 0, look = 0, stroke = 0;
  const voice = () => {
    const A = window.game?.audio; if (!A?.buffers?.woodpecker || !A.outside) return;
    const src = A.shot('woodpecker', b.pos, 0.62, 26, A.outside, 1, ROLL.at); if (src) src.stop(A.ctx.currentTime + ROLL.len);
  };
  const settle = (i) => { at = i; y = yTo = rand(2.7, 3.5); a = aTo = perch[i].face + rand(-0.25, 0.25); mode = 'cling'; act = 'look'; t = 0; wait = rand(1, 2.5); };
  const land = () => { b.pos.copy(cling(at, y, a)); upright(b.fwd); b.roll = 0; b.fold = 1; b.tuck = 0; b.amp = 0; proxy.position.copy(b.pos); proxy.updateMatrixWorld(true); };
  settle(0); land();

  const away = () => {
    const from = b.pos.clone(), to = (at + 1) % perch.length, ny = rand(2.8, 3.6), na = perch[to].face + rand(-0.2, 0.2), o0 = out.clone();
    const end = cling(to, ny, na).clone(), o1 = out.clone(), P = [from, from.clone().addScaledVector(o0, 1.3).add(new THREE.Vector3(0, 0.25, 0))];
    const a1 = P[1], b1 = end.clone().addScaledVector(o1, 2.4).add(new THREE.Vector3(0, -0.75, 0)), d = a1.distanceTo(b1), n = Math.max(2, Math.round(d / 4.5));
    for (let k = 1; k < n * 2; k++) P.push(a1.clone().lerp(b1, k / (n * 2)).add(new THREE.Vector3(0, 1.6 * Math.sin(Math.PI * k / (n * 2)) + (k % 2 ? 0.45 : -0.3), 0))); // it bounds: a burst of beats up, wings shut down
    P.push(b1, end);
    path = new THREE.CatmullRomCurve3(P, false, 'centripetal'); len = path.getLength(); u = 0; mode = 'fly'; at = to; y = yTo = ny; a = aTo = na;
  };

  const tan = new THREE.Vector3(), dir = new THREE.Vector3(), bill = new THREE.Vector3();
  const ease = (o, k, dt) => { for (const n in o) b[n] = damp(b[n], o[n], k, dt); };
  world.updaters.push((dt) => {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.1); t += dt;
    const g = window.game, st = g?.stage, shown = st?.on && st.s?.id === 'woodpecker', me = !st?.on;
    if (W.player.value.y > -900) eye.copy(W.player.value);
    const d = eye.distanceTo(b.pos);
    if (shown && mode === 'fly') { settle(at); land(); }
    if (mode === 'fly') {
      u = Math.min(1, u + 8.5 * (0.45 + 0.55 * smooth(0, 0.08, u)) * (1 - 0.55 * smooth(0.86, 1, u)) * dt / len);
      path.getPointAt(u, b.pos); path.getTangentAt(clamp(u, 0.002, 0.998), tan);
      const near = smooth(0.95, 1, u), beat = near > 0 || u < 0.1 || tan.y > -0.02 ? 1 : 0;
      tan.y += near * 1.6; b.fwd.lerp(tan.normalize(), 1 - Math.exp(-12 * dt)).normalize();
      ease({ hp: 0.05, hy: 0, bp: -0.35 * near, tuck: 1 - near, tp: 0.5 * near, fold: beat ? 0.05 : 0.95 }, 14, dt);
      b.phase += dt * Math.PI * 2 * 11; b.amp = damp(b.amp, beat ? 0.85 : 0, 16, dt);
      if (u >= 1) { mode = 'cling'; act = 'look'; t = 0; wait = rand(1.5, 3); cling(at, y, a); }
    } else {
      if (me && d < CLOSE) { away(); b.fold = 0.4; } else {
        if (act === 'look' && t > wait) { // what next: a roll on the dry wood, work on it, or a hitch along the trunk
          const r = Math.random() * (shown ? 0.75 : 1); t = 0;
          if (r < 0.42) { act = 'drum'; stroke = 0; voice(); } else if (r < 0.75) { act = 'peck'; wait = rand(1.6, 3.2); tap = 0; } else { act = 'hop'; const up = y > 4.4 ? -1 : y < 2.5 ? 1 : Math.random() < 0.7 ? 1 : -1; yTo = clamp(y + up * rand(0.12, 0.4), 2.4, 4.6); aTo = perch[at].face + rand(-0.55, 0.55); }
        }
        let hp = 0.85, hy = 0, bp = -0.3, k = 9;
        if (act === 'look') { if (Math.random() < dt * 1.4) look = rand(-0.9, 0.9); hy = look; hp = 0.55; }
        else if (act === 'drum') { stroke += dt * ROLL.hz * Math.PI * 2; const s = 0.5 + 0.5 * Math.sin(stroke); hp = 1.2 + 0.24 * s; bp = -0.34 + 0.1 * s; k = 90; if (t > ROLL.len) { act = 'look'; t = 0; wait = d < 40 ? rand(2.5, 6) : rand(9, 26); look = 0; } }
        else if (act === 'peck') { // a blow every third of a second, drawn back slowly, struck fast
          const p = (t * 3.1) % 1, blow = p > 0.8 ? smooth(0.8, 0.9, p) * (1 - smooth(0.93, 1, p)) : 0; hp = 0.9 + 0.56 * blow; bp = -0.4 + 0.2 * blow; k = 60;
          if (blow > 0.5 && tap === 0) { tap = 1; if (d < 45) { bill.copy(b.pos).addScaledVector(out, -OFF + 0.012); bill.y += 0.1; chip(bill); if (Math.random() < 0.6) chip(bill); if (d < 22) world.engine && window.game?.audio?.shot?.('wood-take', b.pos, 0.1, 2.5, window.game.audio.outside, 2.2, 0)?.stop?.(window.game.audio.ctx.currentTime + 0.09); } } else if (p < 0.5) tap = 0;
          if (t > wait) { act = 'look'; t = 0; wait = rand(1, 3); }
        } else if (act === 'hop') { // short hitches: both feet at once
          const h = Math.sin(clamp((t * 3.4) % 1, 0, 1) * Math.PI) ** 2, r = 1 - Math.exp(-9 * h * dt); y += (yTo - y) * r; a += (aTo - a) * r; bp = -0.3 + 0.12 * h;
          if (Math.abs(yTo - y) < 0.01 || t > 3) { act = 'look'; t = 0; wait = rand(0.6, 2.4); }
        }
        ease({ hp, hy, bp }, k, dt); ease({ tuck: 0, tp: -0.28, fold: 1, amp: 0 }, 10, dt); // the tail's stiff quills prop it on the bark
        b.pos.copy(cling(at, y, a)); upright(dir); b.fwd.lerp(dir, 1 - Math.exp(-14 * dt)).normalize(); b.roll = 0;
        if (shown || !st?.on) { proxy.position.copy(b.pos); if (g?.complete) proxy.updateMatrixWorld(); }
      }
    }
    if (d < 260 || !g?.complete) flock.write(dt);
    else flock.sets[0].mesh.visible = false;
    chipsStep(dt);
    // watched: the eyes narrow on it, and its card is found
    if (me && g?.player && mode === 'cling' && d < SEEN) {
      g.engine.camera.getWorldDirection(dir); tan.copy(b.pos).sub(g.engine.camera.position).normalize();
      if (dir.dot(tan) > 0.985) { g.player.gazeTo = Math.max(g.player.gazeTo || 0, smooth(3, 10, d) * 0.9); if ((seen += dt) > 2.6 && !told) { told = true; g.discover('woodpecker'); } }
    }
  });
  return { bird: b, go: (m) => { if (m === 'fly') away(); else { act = m; t = 0; wait = 3; stroke = 0; if (m === 'drum') voice(); } }, get mode() { return mode === 'fly' ? 'fly' : act; }, at: () => b.pos.toArray() };
}
