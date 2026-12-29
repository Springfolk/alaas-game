// The mowing place at the edge of the uncut hay meadow (logic: src/interact/work/hay.js): a forked post with the
// old Sakha scythe (саха хотуура) hung on it, and the cut grass that will lie in the swaths (instanced, shown
// as the mower goes). The scythe after the museum pieces described in docs/content.md (`hay-making`): an iron
// blade about 75 cm long and two fingers wide, curved, set at an open angle on a straight handle of about
// 73 cm whose end bends a fist's length for the left hand and is wrapped in birch bark.
import { Bucket, addLog, boxUV, logGeo, mtx } from './yardlife/kit.js';
import { roundStack, strawFringe } from './yardlife/hay.js';
import { grainAlong } from './yardlife/forged.js';
import { yardMats } from './yardlife/mats.js';
import { Instances } from '../engine/instances.js';
import { LeafMaterial } from '../nature/leaflight.js';

export const SCYTHE = { handle: 0.73, blade: 0.75 }; // the handle along +Y from the grip's end; the blade runs on from its top towards +X
const SWATH = 480, HEAPS = 6, MORE = 4; // MORE: stacks the player may raise besides the one at the pole
const RAKE = 1.62, POLE = [2.9, -1.7]; // the rake's haft; where the stack's pole stands (its middle, from the post)

export default async function build(ctx, placement) {
  const { THREE: T, terrain, rng } = ctx;
  const px = placement.x, pz = placement.z, py = placement.y;
  const ground = (x, z) => terrain.height(px + x, pz + z) - py;
  const M = yardMats();
  const object = new T.Group();
  object.name = 'hayfield';
  const interactables = [], colliders = [];

  // ── the post: a larch stake with a fork, its foot trodden bare ──
  const B = new Bucket(ground, { drape: true });
  const g0 = ground(0, 0);
  addLog(B, [0, g0 - 0.4, 0], [0.03, g0 + 1.5, 0.02], 0.055, 0.045, rng, M.wood, M.end, { seg: 8 });
  addLog(B, [0.02, g0 + 1.22, 0.01], [0.2, g0 + 1.52, 0.06], 0.03, 0.022, rng, M.wood, M.end, { seg: 6, step: 0.2 });
  for (const m of B.build(object)) m.castShadow = true;
  colliders.push({ x: 0, z: 0, r: 0.12 });

  // ── the scythe ──
  const scythe = new T.Group(); scythe.name = 'khotuur';
  {
    const S = new Bucket(() => -1);
    const H = SCYTHE.handle;
    // the handle: straight, swelling at the grip's end, which turns a fist's length aside
    const h = logGeo(H, 0.017, 0.015, rng, { seg: 8, step: 0.1, bend: 0.006, wob: 0.03, caps: true });
    S.add(grainAlong(h.side), M.fresh, null, [0.66, 0.56, 0.44]); S.add(h.caps, M.end, null, [0.7, 0.6, 0.5]);
    const grip = logGeo(0.11, 0.019, 0.021, rng, { seg: 8, step: 0.05, caps: true });
    const gm = mtx([0, 0.012, 0], [0, 0, Math.PI / 2 + 0.5]);
    S.add(grip.side, M.birch, gm, [0.86, 0.78, 0.62]); S.add(grip.caps, M.end, gm); // wrapped in a thin layer of birch bark
    // the blade: a curved strip, thick at the spine, the edge on the inside of the curve; a tang bound on with willow
    const L = SCYTHE.blade, N = 18, pos = [], uv = [], idx = [], col = [];
    const a0 = 0.72; // the blade leaves the handle's line by this much (an open angle of about 140°)
    for (let i = 0; i <= N; i++) {
      const t = i / N, bend = a0 + t * 0.55; // curving on towards the point
      // integrate the centre line
      const ang = bend, w = 0.028 * (1 - 0.75 * t ** 2.2) + 0.004; // two fingers wide, narrowing to the point
      const x = (i ? pos[(i - 1) * 12] : 0), y = (i ? pos[(i - 1) * 12 + 1] : H);
      const nx = i ? x + Math.sin(ang) * L / N : 0, ny = i ? y + Math.cos(ang) * L / N : H;
      const ex = Math.cos(ang), ey = -Math.sin(ang); // across the blade, towards the edge (inside of the curve)
      for (const [o, z, c] of [[0, 0.0022, 0.55], [0, -0.0022, 0.55], [w, 0.0003, 1.5], [w, -0.0003, 1.5]]) {
        pos.push(nx + ex * o, ny + ey * o, z); uv.push(t * L * 3, o * 3); col.push(c, c, c * 1.02);
      }
    }
    for (let i = 0; i < N; i++) { const a = i * 4, b = a + 4; idx.push(a, b, a + 2, a + 2, b, b + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3, a, a + 1, b, b, a + 1, b + 1); }
    const blade = new T.BufferGeometry();
    blade.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); blade.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); blade.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    blade.setIndex(idx); blade.computeVertexNormals();
    S.add(blade, M.iron, null);
    for (const y of [H - 0.02, H - 0.055, H - 0.09]) S.add(new T.TorusGeometry(0.02, 0.004, 4, 12).rotateX(Math.PI / 2), M.lash, mtx([0, y, 0]));
    S.add(boxUV(new T.BoxGeometry(0.008, 0.05, 0.012), 8), M.end, mtx([-0.014, H - 0.03, 0]), [0.6, 0.5, 0.42]); // the wedge (ытаһа)
    for (const m of S.build(scythe)) m.castShadow = true;
    scythe.userData.tip = new T.Vector3(pos[N * 12], pos[N * 12 + 1], 0);
  }
  // hung in the fork: the handle's top lies in the crotch between post and branch, the blade arching back over the
  // post's top, the handle across the fork, hanging down behind it
  {
    const up = new T.Vector3(0, 0.6, -0.8), crotch = new T.Vector3(0.1, g0 + 1.43, 0.035);
    scythe.position.copy(crotch).addScaledVector(up, 0.12 - SCYTHE.handle);
    const x = new T.Vector3(-1, 0, 0);
    scythe.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, up, new T.Vector3().crossVectors(x, up)));
  }
  scythe.userData.dynamic = true;
  object.add(scythe);
  interactables.push({ target: scythe, khotuur: true, entry: 'hay-making', label: { sah: 'саха хотуура', en: 'Sakha scythe (sakha khotuura)', ru: 'якутская коса (саха хотуура)' } });
  const hidden = new T.MeshBasicMaterial({ visible: false });
  const post = new T.Mesh(new T.BoxGeometry(0.3, 1.5, 0.3), hidden);
  post.position.set(0, g0 + 0.75, 0); post.castShadow = false; object.add(post);
  interactables.push({ target: post, rack: true, entry: 'hay-making', label: { sah: 'хотуур баҕаната', en: 'the scythe post', ru: 'столб для косы' } });

  // ── the rake (тараах): twelve wooden teeth on a bar, a long haft; along +Y from the grip's end, the teeth to +Z ──
  const rake = new T.Group(); rake.name = 'taraakh';
  {
    const S = new Bucket(() => -1), W = [0.7, 0.66, 0.6], hw = 0.28;
    const h = logGeo(RAKE, 0.017, 0.015, rng, { seg: 7, step: 0.2, bend: 0.01, wob: 0.03, caps: true });
    S.add(grainAlong(h.side), M.wood, null, W); S.add(h.caps, M.end);
    S.add(new T.BoxGeometry(2 * hw, 0.035, 0.03), M.wood, mtx([0, RAKE, 0]), W);
    for (let k = 0; k < 12; k++) S.add(new T.CylinderGeometry(0.0045, 0.006, 0.085, 5).rotateX(Math.PI / 2).translate(0, 0, 0.05), M.wood, mtx([-hw + 0.02 + (k / 11) * (2 * hw - 0.04), RAKE, 0]), [0.74, 0.7, 0.64]);
    for (const s of [-1, 1]) S.add(new T.CylinderGeometry(0.007, 0.007, Math.hypot(0.15, 0.22), 4), M.wood, mtx([s * 0.075, RAKE - 0.11, 0], [0, 0, -s * Math.atan2(0.15, 0.22)]), W);
    for (const m of S.build(rake)) m.castShadow = true;
    // leaned on the post, its bar up
    const foot = new T.Vector3(-0.42, ground(-0.42, 0.3), 0.3), up = new T.Vector3(-0.055, g0 + 1.42, 0.05).sub(foot).normalize(), z = new T.Vector3(-0.6, 0, 0.5).addScaledVector(up, -new T.Vector3(-0.6, 0, 0.5).dot(up)).normalize();
    rake.position.copy(foot); rake.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(up, z), up, z));
  }
  rake.userData.dynamic = true; object.add(rake);
  interactables.push({ target: rake, rakeTool: true, entry: 'hay-making', label: { sah: 'тараах', en: 'hay rake (taraakh)', ru: 'грабли (тараах)' } });

  // ── what is raked: a heap (бугул) many times, the same as an armful, and the stack (кэбиһии) growing round its pole ──
  const loose = (R, H, n, len, tint, far) => { // (its own meshes: they are shown, moved and scaled in play)
    const S = new Bucket(() => -1), G = new T.Group(), { g } = roundStack(R, H, rng, { seg: 28, rings: 14 });
    S.add(g, M.hayGreen, null, tint); S.add(strawFringe(g, n, 307 + n, { len, out: 0.1 }), M.hayGreen, null, tint);
    for (const m of S.build(G)) { m.castShadow = true; if (far) m.userData.seen = 'near'; }
    if (far) { // its few triangles for the distance (src/engine/merge.js `seen`): the same group, so as high as the hay laid
      const F = new Bucket(() => -1);
      F.add(roundStack(R + 0.06, H + 0.04, () => 0.5, { seg: 14, rings: 7 }).g, M.hayGreen, null, tint);
      for (const m of F.build(G)) { m.castShadow = true; m.userData.seen = 'far'; }
    }
    G.userData.dynamic = G.userData.roams = true;
    return G;
  };
  const hidden2 = new T.MeshBasicMaterial({ visible: false });
  const box = (w, h, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, w), hidden2); b.position.set(x, y, z); b.castShadow = false; b.userData.dynamic = true; object.add(b); return b; };
  const heap = loose(0.62, 0.78, 900, 0.26, [0.98, 1.24, 1.05]), heaps = [heap], boxes = [];
  while (heaps.length < HEAPS) heaps.push(heap.clone());
  for (const h of heaps) {
    object.add(h);
    const b = box(0.9, 0.6, 0, -50, 0); boxes.push(b);
    interactables.push({ target: b, heap: true, off: true, entry: 'hay-making', label: { sah: 'бугул', en: 'heap of hay (bugul)', ru: 'копна (бугул)' } });
  }
  const bundle = heap.clone(); object.add(bundle);
  const [sx, sz] = POLE, s0 = ground(sx, sz);
  const pole = new T.Group(), BP = new Bucket(ground);
  addLog(BP, [sx, s0 - 0.35, sz], [sx + 0.04, s0 + 2.75, sz - 0.03], 0.05, 0.034, rng, M.wood, M.end, { seg: 7, bend: 0.01 });
  for (const a of [-0.45, 0, 0.45]) addLog(BP, [sx - 0.95, ground(sx - 0.95, sz + a) + 0.05, sz + a], [sx + 0.95, ground(sx + 0.95, sz + a * 1.1) + 0.05, sz + a * 1.1], 0.045, 0.036, rng, M.wood, M.end, { seg: 6 });
  for (const m of BP.build(pole)) m.castShadow = true;
  object.add(pole);
  const stack = loose(1.2, 2.35, 2200, 0.38, [1.08, 1.2, 1.1], true); stack.position.set(sx, s0 + 0.04, sz); object.add(stack);
  const stackBox = box(1.3, 2.4, sx, s0 + 1.2, sz);
  interactables.push({ target: stackBox, stackPole: true, entry: 'hay-making', label: { sah: 'кэбиһии', en: 'haystack (kebihii)', ru: 'стог (кэбиһии)' } });
  // the ones raised elsewhere: the same pole, bed and hay, out of sight until begun (moved by src/interact/work/rake.js)
  const more = [];
  for (let i = 0; i < MORE; i++) {
    const at = new T.Group(), p = pole.clone(), h = stack.clone();
    p.position.set(-sx, -s0, -sz); h.position.set(0, 0.04, 0); at.add(p, h); at.userData.dynamic = at.userData.roams = true; at.visible = false; object.add(at);
    const b = box(1.3, 2.4, 0, -50, 0); more.push({ at, stack: h, box: b });
    interactables.push({ target: b, stackPole: true, off: true, entry: 'hay-making', label: { sah: 'кэбиһии', en: 'haystack (kebihii)', ru: 'стог (кэбиһии)' } });
  }

  // ── cut grass: a wisp of a score of blades, laid where the scythe went ──
  const wisp = (() => {
    const pos = [], col = [], idx = [];
    for (let b = 0; b < 20; b++) {
      const len = 0.42 + rng() * 0.32, o = (rng() - 0.5) * 0.24, a = (rng() - 0.5) * 0.6, y = 0.03 + rng() * 0.085, w = 0.009 + rng() * 0.006, s = (rng() - 0.5) * 0.3;
      const dx = Math.cos(a), dz = Math.sin(a), k = pos.length / 3, g = 0.7 + rng() * 0.5;
      for (const [t, lift] of [[0, 0], [0.5, 0.012 * (rng() - 0.3)], [1, 0]]) {
        const cx = s + dx * len * t, cz = o + dz * len * t, ww = w * (1 - t * 0.8);
        pos.push(cx - dz * ww, y + lift, cz + dx * ww, cx + dz * ww, y + lift, cz - dx * ww);
        const c = [0.21 * g, 0.255 * g, 0.06 * g]; col.push(...c, ...c);
      }
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 2, k + 4, k + 3, k + 3, k + 4, k + 5);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); // lit as the ground is
    return g;
  })();
  const swath = new Instances(wisp, new LeafMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: T.DoubleSide }), SWATH);
  swath.material.name = 'cut-grass';
  swath.name = 'swath'; swath.castShadow = false; swath.frustumCulled = false;
  const zero = new T.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < SWATH; i++) swath.setMatrixAt(i, zero);
  swath.n = 0; // as many as have been cut (hay.js)
  
  swath.userData.dynamic = true;
  object.add(swath);

  object.userData.mown = [{ x: 0, z: 0, rx: 1.3, rz: 1.3 }, { x: sx, z: sz, rx: 1.6, rz: 1.6 }];
  object.userData.work = { job: 'hay', object, scythe, post, swath, max: SWATH, rake, rakeLen: RAKE, heaps, boxes, bundle, stack, stackBox, more };
  return { object, colliders, floors: [], interactables };
}
