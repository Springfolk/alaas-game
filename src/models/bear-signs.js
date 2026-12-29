// What the bear left by the trail, never the bear: a larch it stood up against and clawed (torn bark, pale gouges, resin,
// a few hairs) and an ants' hill dug open on one side.
import * as THREE from 'three/webgpu';
import { makeTree } from '../nature/trees/gen.js';
import { barkMaterial, leafMaterial } from '../nature/trees/materials.js';
import { merge, tube } from './yard/geo.js';
import { plain, hair } from './yard/mat.js';
import { tuft, groundOf } from './yard/bits.js';
import { fbm, smooth } from '../util.js';
import { section } from '../load/geocache.js';
import { along, onBark, slivers, treeOf, stand } from './forest/trunk.js';

const TREE = [-1.1, 0], HILL = [1.5, -0.3], R = 1.0, H = 0.66; // local (x, z); the hill's radius and height
const FACE = 1.25; // the clawed side: towards the trail (+Z is π/2)
const WOOD = [0.62, 0.45, 0.27], INNER = [0.36, 0.18, 0.1], LIP = [0.12, 0.075, 0.05];

// height of the hill over the ground at (dx, dz) from its middle; the dug side opens to the trail
const DIG = [0.2, 0.6];
function hillAt(x, z) {
  const d = Math.hypot(x, z) / R, n = fbm(x * 3.1, z * 3.1, 41);
  let h = H * Math.max(0, 1 - Math.pow(d, 2.6)) * (1 + 0.2 * n) + 0.03 * n * Math.max(0, 1 - d);
  const e = Math.hypot((x - DIG[0]) / 0.5, (z - DIG[1]) / 0.52), dug = 1 - smooth(0.45, 1.05, e + 0.12 * n);
  h = h * (1 - dug) + Math.min(h, 0.05 + 0.03 * n) * dug;
  const s = Math.hypot((x - 0.3) / 0.75, (z - 1.12) / 0.42); // what the paws threw out, in front of the hole
  return { h: h + 0.1 * Math.max(0, 1 - s * s) * (1 + n), dug };
}

const RIM = 1.75;
const edgeAt = (x, z) => smooth(0.95, 1.5, Math.hypot(x, z) + 0.7 * fbm(x * 2.6, z * 2.6, 12)); // its rim goes under the ground

export default async function build(ctx, placement) {
  const { rng } = ctx, ground = groundOf(ctx, placement), object = new THREE.Group();
  object.name = 'bear-signs'; object.userData.amongTrees = true;

  // ── the clawed larch ──
  const v = section(() => treeOf(makeTree('larch', 7331, { H: 20, r0: 0.2, crownBase: 0.42 }))), at = along(v.trunk); stand([v.lod0.bark, v.lod0.leaves], 3, 10);
  const tree = new THREE.Group(); tree.name = 'bear-larch'; tree.position.set(TREE[0], ground(...TREE) - 0.04, TREE[1]);
  const bark = new THREE.Mesh(v.lod0.bark, barkMaterial('larch', { lod: false })), leaves = new THREE.Mesh(v.lod0.leaves, leafMaterial('larch', { lod: false }));
  bark.name = 'bear-larch-trunk'; leaves.name = 'bear-larch-leaves'; bark.castShadow = leaves.castShadow = true;
  const scars = [], resin = [];
  // where the bark came away: inner bark, a ragged edge standing off the trunk
  for (const [ya, yb, a, w] of [[1.42, 2.2, 0, 0.085], [1.0, 1.5, 0.42, 0.05], [1.75, 2.3, -0.5, 0.045]]) {
    const line = []; for (let i = 0; i <= 18; i++) line.push([yb + (ya - yb) * i / 18, FACE + a + 0.05 * Math.sin(i * 0.9)]);
    const seed = rng() * 9;
    scars.push(onBark(at, line, [[-w * 1.12, -0.004, LIP], [-w, 0.011, LIP], [-w * 0.86, 0.003, INNER], [0, 0.004, INNER.map((c) => c * 1.15)], [w * 0.86, 0.003, INNER], [w, 0.011, LIP], [w * 1.12, -0.004, LIP]],
      (t) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0.02, t * 0.98 + 0.01))), 0.45) * (0.82 + 0.3 * fbm(t * 6, seed, 7))));
  }
  // the claws: five side by side, drawn down and a little across; the wood pale in them
  for (const [top, L, a, lean, s] of [[2.32, 0.78, -0.02, 0.1, 1], [2.12, 0.55, 0.5, -0.16, 0.9], [1.72, 0.5, -0.42, 0.12, 0.9], [2.5, 0.42, 0.24, 0.05, 0.8]])
    for (let i = 0; i < 5; i++) {
      const o = (i - 2) * 0.033 * s, r = at(top).r, l = L * (1 - 0.09 * Math.abs(i - 1.6)) * (0.9 + rng() * 0.2), y = top - 0.05 * Math.abs(i - 2) - rng() * 0.03, line = [];
      for (let k = 0; k <= 9; k++) line.push([y - l * k / 9, FACE + a + (o + lean * l * (k / 9) ** 1.4 + 0.003 * Math.sin(k * 1.7 + i)) / r]);
      const w = 0.0062 * s;
      scars.push(onBark(at, line, [[-w * 1.9, 0.004, LIP], [-w * 1.1, 0.0135, INNER], [-w * 0.5, 0.0075, WOOD], [w * 0.5, 0.0075, WOOD.map((c) => c * 1.12)], [w * 1.1, 0.0135, INNER], [w * 1.9, 0.004, LIP]], (t) => Math.min(1, 0.35 + t * 5) * (1 - 0.75 * t * t)));
      if (rng() < 0.5) { // resin run down from the gouge's end
        const [ye, ae] = line.at(-2), run = []; for (let k = 0; k <= 5; k++) { const yy = ye - k * (0.018 + 0.01 * i / 4), c = at(yy); run.push(new THREE.Vector3(c.p.x + Math.cos(ae) * (c.r + 0.009), yy, c.p.z + Math.sin(ae) * (c.r + 0.009))); }
        resin.push(tube(run, (t) => 0.0028 + 0.0022 * t * (t < 1 ? 1 : 0.4), { radial: 6, color: (_t, _s, c) => { c[0] = 0.72; c[1] = 0.43; c[2] = 0.12; } }));
      }
    }
  const scar = new THREE.Mesh(merge(scars), plain('bear-scar', { roughness: 0.86, side: THREE.DoubleSide, bump: 0.0025, bumpFreq: 70 }));
  const drops = new THREE.Mesh(merge(resin), plain('bear-resin', { roughness: 0.22 }));
  const hairs = []; for (const [y, a] of [[1.55, 0.12], [1.3, 0.3], [1.95, -0.3]]) { const c = at(y); hairs.push(...tuft(rng, [c.p.x + Math.cos(FACE + a) * (c.r + 0.008), y, c.p.z + Math.sin(FACE + a) * (c.r + 0.008)], { len: 0.07, locks: 7, spread: 0.004, width: 0.0016, color: [0.17, 0.1, 0.055] })); }
  tree.add(bark, leaves, scar, drops, new THREE.Mesh(merge(hairs), hair('salama-hair', 0.02)));
  object.add(tree);

  // ── the ants' hill: needles and earth heaped up, one side dug to the bottom ──
  const hill = new THREE.Group(); hill.name = 'ant-hill'; hill.position.set(HILL[0], 0, HILL[1]);
  const gy = (x, z) => ground(HILL[0] + x, HILL[1] + z), NA = 64, NR = 34;
  const pos = [], col = [], uv = [], idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) {
    const d = RIM * i / NR, a = j / NA * Math.PI * 2, x = Math.cos(a) * d, z = Math.sin(a) * d, { h, dug } = hillAt(x, z);
    const edge = edgeAt(x, z), k = 0.78 + 0.6 * fbm(x * 9, z * 9, 5) + 0.25 * (rng() - 0.5);
    pos.push(x, gy(x, z) + h + 0.012 - 0.16 * edge, z); uv.push(x, z);
    const c = [0.1, 0.052, 0.024], m = [0.036, 0.021, 0.013]; for (let q = 0; q < 3; q++) col.push((c[q] + (m[q] - c[q]) * dug) * k);
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  for (const [k, a, s] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  g.setIndex(idx); g.computeVertexNormals();
  const spot = (max) => (r) => { const d = max * Math.sqrt(r()), a = r() * Math.PI * 2, x = Math.cos(a) * d, z = Math.sin(a) * d; return [x, gy(x, z) + Math.max(0.004, hillAt(x, z).h + 0.014 - 0.16 * edgeAt(x, z)), z]; };
  const needles = slivers(rng, 9500, spot(1.4), { len: [0.03, 0.062], w: 0.0021, tilt: 0.7, colors: [[0.24, 0.125, 0.055], [0.32, 0.18, 0.08], [0.13, 0.07, 0.04], [0.4, 0.26, 0.13]] });
  const twigs = slivers(rng, 420, spot(1.7), { len: [0.06, 0.15], w: 0.003, tilt: 0.35, colors: [[0.2, 0.15, 0.11], [0.3, 0.24, 0.18]] });
  const heap = new THREE.Mesh(merge([g]), plain('ant-hill', { roughness: 0.95, side: THREE.DoubleSide, bump: 0.006, bumpFreq: 95 })); heap.name = 'ant-hill-earth'; heap.castShadow = true;
  const litter = new THREE.Mesh(merge([needles, twigs]), plain('forest-litter', { roughness: 0.9, side: THREE.DoubleSide })); litter.name = 'forest-litter';
  hill.add(heap, litter); object.add(hill);

  // torn bark lying at the larch's foot
  const flakes = slivers(rng, 46, (r) => { const a = FACE + (r() - 0.5) * 2.4, d = 0.3 + r() * 0.75, x = TREE[0] + Math.cos(a) * d, z = TREE[1] + Math.sin(a) * d; return [x, ground(x, z) + 0.005, z]; }, { len: [0.03, 0.1], w: 0.012, tilt: 0.3, colors: [[0.24, 0.13, 0.08], [0.36, 0.2, 0.12], [0.52, 0.37, 0.22]] });
  object.add(new THREE.Mesh(flakes, litter.material));

  object.userData.paths = [{ w: 0.95, pts: [[HILL[0] - 0.1, HILL[1]], [HILL[0] + 0.25, HILL[1] + 0.5]] }]; // no grass on the hill
  return {
    object, floors: [],
    colliders: [{ x: TREE[0], z: TREE[1], r: 0.28 }, { x: HILL[0], z: HILL[1] - 0.15, r: 0.7 }],
    interactables: [{ entry: 'bear', target: tree }, { entry: 'bear', target: hill }],
  };
}
