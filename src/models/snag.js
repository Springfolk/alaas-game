// A dead larch the woodpecker works (src/nature/life/woodpecker.js): silvered trunk, its pits in the wood, chips at the
// foot. `userData.perch`: the trunk as at(y) and the side (angle) the bird keeps to.
import * as THREE from 'three/webgpu';
import { makeTree } from '../nature/trees/gen.js';
import { barkMaterial } from '../nature/trees/materials.js';
import { merge } from './yard/geo.js';
import { plain } from './yard/mat.js';
import { groundOf } from './yard/bits.js';
import { section } from '../load/geocache.js';
import { along, onBark, slivers, treeOf, stand } from './forest/trunk.js';

const PALE = [0.66, 0.5, 0.31], RIM = [0.4, 0.28, 0.17], DEEP = [0.03, 0.018, 0.012];

export default async function build(ctx, placement) {
  const { rng } = ctx, ground = groundOf(ctx, placement), object = new THREE.Group(), { face = 0.9, seed = 611 } = placement;
  object.name = 'snag'; object.userData.amongTrees = true;
  const v = section(() => { const t = treeOf(makeTree('deadLarch', seed, { H: 17 })); return { bark: t.lod0.bark, trunk: t.trunk }; }), at = along(v.trunk); stand([v.bark], 5, 14);
  const trunk = new THREE.Mesh(v.bark, barkMaterial('deadLarch', { lod: false })); trunk.name = 'snag-trunk'; trunk.castShadow = true;
  const pits = [];
  for (let i = 0; i < 24; i++) { // pecked open: a pale rim, a dark hole
    const y = 2.3 + rng() * 2.6, a = face + (rng() - 0.5) * 1.5, s = 0.006 + rng() * 0.007, L = s * (1.4 + rng() * 1.4), line = [];
    for (let k = 0; k <= 8; k++) line.push([y - L + 2 * L * k / 8, a]);
    pits.push(onBark(at, line, [[-s * 1.5, 0.001, RIM], [-s, 0.005, PALE], [-s * 0.5, 0.0045, DEEP], [s * 0.5, 0.0045, DEEP], [s, 0.005, PALE], [s * 1.5, 0.001, RIM]], (t) => Math.sqrt(Math.max(0.02, Math.sin(Math.PI * t)))));
  }
  const chips = slivers(rng, 130, (r) => { const a = face + (r() - 0.5) * 1.8, d = 0.15 + r() * r() * 1.1, x = Math.cos(a) * d, z = Math.sin(a) * d; return [x, ground(x, z) + 0.005, z]; }, { len: [0.012, 0.045], w: 0.004, tilt: 0.4, colors: [[0.6, 0.45, 0.28], [0.7, 0.55, 0.36], [0.45, 0.33, 0.22]] });
  object.add(trunk, new THREE.Mesh(merge(pits), plain('snag-pits', { roughness: 0.9, side: THREE.DoubleSide })), new THREE.Mesh(chips, plain('forest-litter', { roughness: 0.9, side: THREE.DoubleSide })));
  object.userData.perch = { at, face };
  return { object, colliders: [{ x: 0, z: 0, r: 0.24 }], floors: [], interactables: [] };
}
