// The old larch by the game trail, home of the mistress of the land: burls on its trunk, thick dry limbs stretched over
// the way, white horsehair and faded cloth on them, a horsehair rope (дэлбиргэ) from the trunk to a limb. Explained
// only: nothing is offered here in play. It carries the trail's own path for the ground and the grass.
import * as THREE from 'three/webgpu';
import { makeTree } from '../nature/trees/gen.js';
import { barkMaterial, leafMaterial } from '../nature/trees/materials.js';
import { tube, merge, sagCurve, tris } from './yard/geo.js';
import { rope, hair, cloth } from './yard/mat.js';
import { tuft, ribbon, setColor, noSway } from './yard/bits.js';
import { section } from '../load/geocache.js';
import { along, treeOf, treeAttrs, stand } from './forest/trunk.js';
import { TRAIL, TRAIL_W } from '../world/trail.js';

const FADED = [[0.78, 0.77, 0.7], [0.2, 0.34, 0.56], [0.7, 0.54, 0.16], [0.76, 0.75, 0.7], [0.5, 0.11, 0.08], [0.2, 0.38, 0.17]];
const WHITE = [0.9, 0.88, 0.8];
// the dry limbs: [height, azimuth (+Z, the trail's side, is π/2), length, rise]
const LIMBS = [[2.45, 1.5, 4.4, 0.0], [2.75, 0.55, 3.6, 0.06], [2.6, 2.5, 3.8, 0.03], [3.2, 1.95, 3.4, 0.1], [2.9, -0.5, 2.9, 0.06], [3.0, 3.9, 2.8, 0.1]];

export default async function build(ctx, placement) {
  const { rng } = ctx, object = new THREE.Group();
  object.name = 'ribbon-larch'; object.userData.amongTrees = true;
  const v = section(() => treeOf(makeTree('larch', 5117, { H: 22, r0: 0.34, crownBase: 0.23, Lmax: 3.9, lowLimbs: LIMBS.map(([y, az, L, elev]) => ({ y, az, L, elev, r: 0.075, droop: 0.05 })) })));
  stand([v.lod0.bark, v.lod0.leaves], 4.6, 12);
  const at = along(v.trunk);

  // ── burls: lumps grown out of the trunk, in its own bark ──
  const burls = section(() => {
    const parts = [];
    for (const [y, a, s] of [[0.75, 1.2, 0.15], [1.25, 2.3, 0.11], [1.62, 0.7, 0.13], [2.0, 1.75, 0.09], [2.35, -0.4, 0.14], [1.1, -1.6, 0.13], [3.8, 1.3, 0.12]]) {
      const g = new THREE.SphereGeometry(1, 14, 10), P = g.attributes.position, c = at(y);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), q = P.getY(i), z = P.getZ(i), k = s * (1 + 0.12 * Math.sin(x * 5 + y * 9) + 0.1 * Math.sin(q * 7 + z * 4));
        P.setXYZ(i, x * k, q * k * 1.15, z * k);
      }
      g.translate(c.p.x + Math.cos(a) * (c.r - s * 0.25), y, c.p.z + Math.sin(a) * (c.r - s * 0.25));
      g.computeVertexNormals(); parts.push(setWhite(g));
    }
    return treeAttrs(merge(parts), 0.8);
  });
  const wood = barkMaterial('larch', { lod: false });
  const bark = new THREE.Mesh(v.lod0.bark, wood), lumps = new THREE.Mesh(burls, wood), leaves = new THREE.Mesh(v.lod0.leaves, leafMaterial('larch', { lod: false }));
  bark.name = 'ribbon-larch-trunk'; lumps.name = 'ribbon-larch-burls'; leaves.name = 'ribbon-larch-leaves';
  bark.castShadow = lumps.castShadow = leaves.castShadow = true;
  const trunk = new THREE.Group(); trunk.name = 'ribbon-larch-target'; trunk.add(bark, lumps);
  object.add(trunk, leaves);

  // ── on the limbs: horsehair hanks and cloth strips, tied where a hand reaches from a horse ──
  const hairs = [], cloths = [], knots = [];
  const tie = (p, r, d, kind, i) => {
    const c = kind === 'hair' ? WHITE : FADED[i % FADED.length], under = p.clone().add(new THREE.Vector3(0, -r - 0.004, 0)).toArray();
    knots.push(setColor(tube([p.clone().addScaledVector(d, -0.013), p.clone().addScaledVector(d, 0.013)], r + 0.005, { radial: 7 }), c));
    if (kind === 'hair') hairs.push(...tuft(rng, under, { len: 0.3 + rng() * 0.16, locks: 44, spread: 0.02, width: 0.0075, color: i % 5 === 3 ? [0.16, 0.12, 0.09] : WHITE }));
    else { cloths.push(ribbon(rng, under, { len: 0.34 + rng() * 0.24, width: 0.05 + rng() * 0.018, color: c })); if (rng() < 0.5) cloths.push(ribbon(rng, under, { len: 0.24 + rng() * 0.18, width: 0.045, color: c })); }
  };
  let n = 0;
  v.low.forEach(({ pts }, l) => {
    const N = l < 4 ? 8 : 5;
    for (let i = 0; i < N; i++) {
      const f = (0.24 + 0.7 * (i + rng() * 0.6) / N) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), a = pts[k], b = pts[k + 1], t = f - k;
      tie(a.p.clone().lerp(b.p, t), a.r + (b.r - a.r) * t, b.p.clone().sub(a.p).normalize(), n % 2 ? 'cloth' : 'hair', n); n++;
    }
  });
  // ── the дэлбиргэ: a white horsehair rope round the trunk, then out to the limb over the trail, hung in turn with hair and cloth ──
  const y0 = 1.85, a0 = 1.0, loop = [];
  for (let i = 0; i <= 40; i++) { const a = a0 + i / 40 * Math.PI * 2, y = y0 + 0.02 * Math.sin(a * 2), c = at(y); loop.push(new THREE.Vector3(c.p.x + Math.cos(a) * (c.r + 0.006), y, c.p.z + Math.sin(a) * (c.r + 0.006))); }
  const far = v.low[1].pts, tip = far[far.length - 2], end = tip.p.clone().add(new THREE.Vector3(0, -tip.r - 0.004, 0));
  const line = sagCurve(loop.at(-1).toArray(), end.toArray(), 0.34, 0.06);
  for (let i = 5, j = 0; i < line.length - 3; i += 4, j++) {
    const p = line[i].toArray();
    if (j % 2) cloths.push(ribbon(rng, p, { len: 0.22 + rng() * 0.1, width: 0.045, color: FADED[(j >> 1) % FADED.length] })); else hairs.push(...tuft(rng, p, { len: 0.22, locks: 34, spread: 0.018, width: 0.007, color: WHITE }));
  }
  const ropes = new THREE.Mesh(merge([tube(loop, 0.0055, { radial: 7 }), tube(line, 0.0055, { radial: 7 })]), rope({ key: 'delbirge-rope', colors: [0xe9e4d6, 0xd2cab8], plies: 2, pitch: 0.035, radius: 0.0055 }));
  const hung = new THREE.Group(); hung.name = 'delbirge';
  hung.add(ropes, new THREE.Mesh(merge(hairs), hair('salama-hair', 0.02)), new THREE.Mesh(merge([...cloths, ...knots.map(noSway)]), cloth('sacred-birch-strips', 0.04)));
  object.add(hung);

  object.userData.paths = [{ w: TRAIL_W, pts: TRAIL.map(([x, z]) => [x - placement.x, z - placement.z]) }]; // (the placement's yaw is 0)
  object.userData.info = { tris: tris(v.lod0.bark) + tris(v.lod0.leaves) };
  const foot = at(0.3).p;
  return { object, colliders: [{ x: foot.x, z: foot.z, r: 0.46 }], floors: [], interactables: [{ entry: 'spirit-larch', target: trunk }, { entry: 'spirit-larch', target: hung }] };
}

function setWhite(g) { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }
