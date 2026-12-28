// A lone hitching post (сэргэ) of the round of nine (src/world/ways.js, src/interact/ways.js): the homestead's smaller
// post, taller, a horsehair rein wound at its neck and a салама below it, its cloth and white mane stirring in the wind
// (what catches the eye from afar), and a birch-bark slip hung by a thread: the riddle. Once it is found a big tuft of
// white mane is tied on.
import * as THREE from 'three/webgpu';
import { smallPost } from './serge.js';
import { tube, merge, surfaceOf } from './yard/geo.js';
import { larch, rope, hair, cloth, birchBark } from './yard/mat.js';
import { groundOf, tuft, ribbon, noSway } from './yard/bits.js';
import { section } from '../load/geocache.js';

const TAU = Math.PI * 2, H = 2.9, SLIP = 1.52; // m: the post, the thread of the slip (before the eyes)
const CLOTH = [[0.95, 0.94, 0.9], [0.2, 0.46, 0.78], [0.95, 0.94, 0.9], [0.8, 0.16, 0.1], [0.93, 0.7, 0.14], [0.95, 0.94, 0.9], [0.24, 0.52, 0.24]]; // white most of all: the aiyy's

// the slip: a strip of bark curling along its length, edges cut a little uneven; uv in metres
function slip(rng) {
  const w = 0.105, h = 0.17, nx = 10, ny = 8, pos = [], uv = [], col = [], idx = [];
  for (const side of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx - 0.5, v = j / ny, ragged = (j === 0 || j === ny ? (rng() - 0.5) * 0.006 : 0);
    const a = u * 1.15, R = w / 1.15;
    pos.push(Math.cos(a) * R - R + side * -0.0012, -h * v + ragged, Math.sin(a) * R);
    uv.push(u * w * 8, v * h * 2);
    const line = v > 0.18 && v < 0.86 && Math.abs(u) < 0.36 && Math.abs((v * 7.5) % 1 - 0.5) < 0.12 && Math.sin(u * 97 + j * 5) > -0.35; // writing pressed into it
    const c = side ? 0.62 : line ? 0.42 : 1.0; col.push(c * 1.02, c * 0.9, c * 0.74);
  }
  const n = (nx + 1) * (ny + 1);
  for (const side of [0, 1]) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = side * n + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if (side) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export default async function build(ctx, placement) {
  const { rng } = ctx, object = new THREE.Group(), gy = groundOf(ctx, placement)(0, 0);
  object.name = 'waypost';
  const geo = section(() => smallPost(rng, gy, H).scale(1.45, 1, 1.45));
  const post = new THREE.Mesh(geo, larch(ctx, { lichen: 0.45 }));
  post.name = 'waypost'; post.castShadow = true;
  object.add(post);

  const neck = gy + H - 0.2;
  const parts = section(() => {
    const surf = surfaceOf(geo, 0, 0), on = (y, a, out) => { const s = surf(y, a), r = s.r + out; return new THREE.Vector3(s.cx + Math.cos(a) * r, y, s.cz - Math.sin(a) * r); };
    // the rein: three turns round the neck and an end hanging down the side
    const wound = [], tail = [];
    for (let k = 0; k <= 96; k++) wound.push(on(neck - 0.012 + k / 96 * 0.024, k / 96 * 3 * TAU + 1.2, 0.0042));
    for (let k = 0; k <= 24; k++) tail.push(on(neck - 0.01 - k / 24 * 0.52, 1.2 + k / 24 * 0.25, 0.0042 + Math.sin(k / 24 * Math.PI) * 0.012));
    const knot = on(neck - 0.01, 1.2, 0.006), at = on(gy + SLIP, 0, 0.012);
    // the салама: a white and black hair rope wound loosely down from the neck, hung in turn with cloth and white mane
    const sal = [], hung = [], strips = [], turns = 2.6, low = 0.75, down = (k) => on(neck - 0.09 - low * k, 0.8 + k * turns * TAU, 0.006 + 0.012 * Math.abs(Math.sin(k * 9)));
    for (let k = 0; k <= 120; k++) sal.push(down(k / 120));
    for (let k = 0; k < 19; k++) {
      const t = (k + 0.5) / 19, p = down(t), a = 0.8 + t * turns * TAU, out = [Math.cos(a) * 0.3, -1, -Math.sin(a) * 0.3];
      if (k % 2) hung.push(...tuft(rng, p.toArray(), { len: 0.34 + rng() * 0.12, locks: 34, spread: 0.024, width: 0.008, color: [0.93, 0.91, 0.84], dir: out }));
      else strips.push(ribbon(rng, p.toArray(), { len: 0.6 + rng() * 0.3, width: 0.085 + rng() * 0.025, color: CLOTH[(k >> 1) % CLOTH.length], dir: out }));
    }
    return { rein: merge([tube(wound, 0.004, { radial: 6 }), tube(tail, 0.004, { radial: 6 })].map(noSway)), mane: merge([...tuft(rng, knot.toArray(), { len: 0.7, locks: 90, spread: 0.04, width: 0.01, color: [0.92, 0.89, 0.8] })]), at: at.toArray(), sal: noSway(tube(sal, 0.005, { radial: 6 })), hung: merge(hung), strips: merge(strips) };
  });
  const rein = new THREE.Mesh(parts.rein, rope({ key: 'way-rein', colors: [0xe9e4d6, 0x1a1712], plies: 2, pitch: 0.024, radius: 0.004 }));
  rein.castShadow = false; object.add(rein);
  const sal = new THREE.Mesh(parts.sal, rope({ key: 'salama', colors: [0xe9e4d6, 0x1a1712], plies: 2, pitch: 0.02, radius: 0.0028 }));
  const strips = new THREE.Mesh(parts.strips, cloth('way-strips', 0.1));
  sal.castShadow = false; object.add(sal, new THREE.Mesh(parts.hung, hair('salama-hair', 0.02)), strips);
  const mane = new THREE.Mesh(parts.mane, hair('serge-hair'));
  mane.castShadow = false; mane.visible = false; mane.userData.dynamic = true; object.add(mane);

  const paper = new THREE.Group();
  paper.position.set(parts.at[0] + 0.012, parts.at[1], parts.at[2]);
  paper.userData.dynamic = true;
  const bark = new THREE.Mesh(slip(rng), birchBark('serge-bark'));
  bark.position.y = -0.075; bark.castShadow = false;
  const thread = new THREE.Mesh(tube([[0, 0.004, 0], [0.002, -0.04, 0.001], [0, -0.078, 0]], 0.0011, { radial: 4 }), bark.material);
  thread.castShadow = false;
  paper.add(bark, thread);
  object.add(paper);

  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, H + 0.1, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = gy + H / 2; hit.castShadow = false; object.add(hit);

  object.userData.noPicture = true;
  object.userData.bare = [{ x: 0, z: 0, r: 0.4 }];
  object.userData.mown = [{ x: 0, z: 0, rx: 2.1, rz: 2.1 }];
  let t = rng() * 9;
  const it = { entry: 'serge', target: hit, way: { id: placement.way, paper, mane } };
  return {
    object, floors: [], interactables: [it], colliders: [{ x: 0, z: 0, r: 0.15 }],
    update: (dt, { player }) => { // the slip turns and lifts in the breeze
      if (!paper.visible || Math.abs(player.pos.x - placement.x) + Math.abs(player.pos.z - placement.z) > 40) return;
      t += dt;
      paper.rotation.set(Math.sin(t * 1.9) * 0.05, Math.sin(t * 0.8) * 0.35 + Math.sin(t * 2.3) * 0.12, 0.1 + Math.sin(t * 1.3) * 0.08);
    },
  };
}
