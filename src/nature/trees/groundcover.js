// The forest floor round the player: lingonberry mats, moss cushions, ferns in the damp hollows, needles with cones and
// twigs. Every cell of a world grid holds its own plant (hashed, so it never moves); the instance lists are refilled
// as the player walks, a fuller mesh within FINE m, and at the far edge everything sinks into the ground.
import * as THREE from 'three/webgpu';
import { attribute, positionLocal, positionPrevious, smoothstep, vec3, Fn } from 'three/tsl';
import { Instances } from '../../engine/instances.js';
import { LeafMaterial } from '../leaflight.js';
import { TIER } from '../../engine/tier.js';
import { PLACEMENTS } from '../../world/layout.js';
import { trailDist } from '../../world/trail.js';
import { fbm, smooth, mulberry32, KEYART } from '../../util.js';
import { U } from './materials.js';

const CELL = 1.05;
// [m drawn, m of the fuller mesh]
const [REACH, FINE] = KEYART ? [90, 40] : { high: [40, 11], medium: [34, 9], low: [22, 6], mobile: [17, 5] }[TIER.name] || [34, 9];

class Geo {
  P = []; N = []; C = []; I = [];
  v(p, n, c) { this.P.push(...p); this.N.push(...n); this.C.push(...c); return this.P.length / 3 - 1; }
  tri(...i) { this.I.push(...i); }
  done() {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [['position', this.P], ['normal', this.N], ['color', this.C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    g.setIndex(this.I);
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// a leaf: two halves folded along the midrib; normals eased towards up, so a mat lights as one soft surface
function leaf(g, at, dir, L, w, c, fold = 0.35) {
  const s = V(-dir.z, 0, dir.x).normalize(), u = s.clone().cross(dir).normalize(); if (u.y < 0) u.negate();
  const mid = at.clone().addScaledVector(dir, L * 0.5), n = u.clone().multiplyScalar(0.5).add(V(0, 0.8, 0)).normalize().toArray();
  const a = g.v(at.toArray(), n, tint(c, 0.7)), b = g.v(at.clone().addScaledVector(dir, L).toArray(), n, tint(c, 1.1));
  const l = g.v(mid.clone().addScaledVector(s, w).addScaledVector(u, w * fold).toArray(), n, c), r = g.v(mid.clone().addScaledVector(s, -w).addScaledVector(u, w * fold).toArray(), n, tint(c, 0.92));
  g.tri(a, l, b, a, b, r);
}

function lingonberry(rng, fine) { // leathery oval leaves in low sprigs; in July the berries are still pale
  const g = new Geo(), n = fine ? 84 : 34, R = 0.62;
  for (let i = 0; i < n; i++) {
    const d = R * Math.sqrt((i + rng() * 0.8) / n), a = i * 2.4 + rng() * 0.6, h = (0.06 + rng() * 0.085) * (1 - 0.45 * (d / R) ** 2), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const m = fine ? 8 : 3, young = rng() < 0.22, base = young ? [0.17, 0.24, 0.035] : [0.058, 0.115, 0.02], k = 0.8 + rng() * 0.45;
    for (let j = 0; j < m; j++) {
      const t = (j + 0.6) / m, b = j * 2.4 + a, dir = V(Math.cos(b), 0.25 + 0.75 * t, Math.sin(b)).normalize();
      leaf(g, V(x, h * t, z), dir, (fine ? 0.037 : 0.1) * (1.1 - 0.25 * t), fine ? 0.0135 : 0.042, tint(base, k * (0.6 + 0.5 * t)));
    }
    if (fine && rng() < 0.3) for (let q = 0; q < 3; q++) { // berries: small eight-sided beads
      const c = V(x + (rng() - 0.5) * 0.03, h + 0.004 + rng() * 0.01, z + (rng() - 0.5) * 0.03), r = 0.0042, pink = rng() < 0.4 ? [0.62, 0.2, 0.16] : [0.55, 0.6, 0.36];
      const o = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map((e) => g.v([c.x + e[0] * r, c.y + e[1] * r, c.z + e[2] * r], e, pink));
      for (let e = 0; e < 4; e++) { g.tri(o[e], o[4], o[(e + 1) % 4]); g.tri(o[e], o[(e + 1) % 4], o[5]); }
    }
  }
  return g.done();
}

function moss(rng, fine) { // a cushion: lumps of moss grown together, its rim under the litter
  const g = new Geo(), NR = fine ? 14 : 5, NA = fine ? 34 : 12, R = 0.42, sd = rng() * 50;
  const h = (x, z) => { const d = Math.hypot(x, z) / R; return 0.085 * Math.sqrt(Math.max(0, 1 - d * d)) * (0.85 + 0.45 * fbm(x * 9 + sd, z * 9, 3)) + 0.012 * fbm(x * 30, z * 30 + sd, 8, 2) - 0.05 * d ** 3; };
  for (let i = 0; i <= NR; i++) for (let j = 0; j < (i ? NA : 1); j++) {
    const a = j / NA * Math.PI * 2, d = R * i / NR * (1 + 0.7 * fbm(Math.cos(a) * 1.9 + sd, Math.sin(a) * 1.9, 9)), x = Math.cos(a) * d, z = Math.sin(a) * d, e = 0.02;
    const n = V(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(), k = 0.85 + 2.2 * Math.max(0, h(x, z));
    g.v([x, h(x, z), z], n.toArray(), tint([0.045, 0.058, 0.012], k * (1 - 0.4 * smooth(0.7, 1, i / NR))));
  }
  const at = (i, j) => (i ? 1 + (i - 1) * NA + (j % NA) : 0);
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { if (i) g.tri(at(i, j), at(i, j + 1), at(i + 1, j)); g.tri(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
  for (let i = 0; i < (fine ? 2100 : 150); i++) { // its shoots: what the eye takes for moss
    const a = rng() * 6.283, d = R * (1 + 0.7 * fbm(Math.cos(a) * 1.9 + sd, Math.sin(a) * 1.9, 9)) * (rng() < 0.4 ? 0.8 + 0.42 * rng() * rng() : Math.sqrt(rng())), x = Math.cos(a) * d, z = Math.sin(a) * d, y = Math.max(h(x, z), 0) + 0.006, s = (fine ? 0.018 : 0.04) * (0.7 + rng() * 0.7), b = rng() * 6.283, k = 0.55 + rng() * 0.9, lean = 0.3 + rng() * 1.1; // (leaning: seen from above too)
    const n = V(x * 1.2, 0.8, z * 1.2).normalize().toArray(), c = tint(rng() < 0.2 ? [0.24, 0.26, 0.045] : [0.13, 0.17, 0.03], k);
    g.tri(g.v([x + Math.cos(b) * s * 0.55, y - 0.004, z + Math.sin(b) * s * 0.55], n, tint(c, 0.5)), g.v([x - Math.cos(b) * s * 0.55, y - 0.004, z - Math.sin(b) * s * 0.55], n, tint(c, 0.45)), g.v([x - Math.sin(b) * s * lean, y + s * (1.5 - 0.5 * lean), z + Math.cos(b) * s * lean], n, tint(c, 1.25)));
  }
  return g.done();
}

function fern(rng, fine) { // a crown of arching fronds, the pinnae paired along each, shorter to the tip
  const g = new Geo(), F = fine ? 9 : 6, M = fine ? 19 : 11;
  for (let f = 0; f < F; f++) {
    const a = f / F * Math.PI * 2 + rng() * 0.5, L = 0.36 + rng() * 0.2, o = V(Math.cos(a), 0, Math.sin(a)), s = V(-o.z, 0, o.x), k = 0.85 + rng() * 0.3;
    const p = (t) => o.clone().multiplyScalar(L * (0.1 + 0.95 * t ** 1.15)).add(V(0, L * (1.25 * t - 0.95 * t * t), 0));
    for (let i = 0; i < M; i++) {
      const t = 0.2 + 0.8 * (i + 0.5) / M, c = p(t), w = 0.145 * (L / 0.46) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t) ** 0.85) + 0.008, b = (fine ? 0.0105 : 0.017), fw = p(Math.min(1, t + 0.05)).sub(c).normalize();
      for (const e of [-1, 1]) {
        const n = V(0, 0.9, 0).addScaledVector(s, e * 0.25).normalize().toArray(), col = tint([0.085, 0.165, 0.025], k * (0.7 + 0.45 * t));
        const q = [c.clone().addScaledVector(fw, -b), c.clone().addScaledVector(fw, b), c.clone().addScaledVector(s, e * w).addScaledVector(fw, w * 0.3).add(V(0, -w * 0.22, 0))].map((x, y) => g.v(x.toArray(), n, y === 2 ? tint(col, 1.15) : col));
        g.tri(...q);
      }
    }
  }
  return g.done();
}

function litter(rng) { // fallen needles, two or three cones, twigs: near only
  const g = new Geo(), R = 0.5, spot = () => { const d = R * Math.sqrt(rng()), a = rng() * 6.283; return V(Math.cos(a) * d, 0.006 + rng() * 0.008, Math.sin(a) * d); };
  const stick = (at, a, L, w, c, up = 0.1) => {
    const d = V(Math.cos(a), up, Math.sin(a)).multiplyScalar(L), s = V(-Math.sin(a) * w, 0, Math.cos(a) * w), n = [0, 1, 0];
    const i = [at.clone().sub(s), at.clone().add(s), at.clone().add(d)].map((p) => g.v(p.toArray(), n, c)); g.tri(...i);
  };
  for (let i = 0; i < 130; i++) stick(spot(), rng() * 6.283, 0.022 + rng() * 0.02, 0.0013, tint(rng() < 0.75 ? [0.4, 0.22, 0.085] : [0.5, 0.36, 0.17], 0.75 + rng() * 0.5));
  for (let i = 0; i < 7; i++) stick(spot(), rng() * 6.283, 0.1 + rng() * 0.16, 0.004, tint([0.15, 0.115, 0.085], 0.8 + rng() * 0.5), 0.05);
  for (let i = 0; i < 3; i++) { // a larch cone: rings of open scales
    const c = spot(), a = rng() * 6.283, d = V(Math.cos(a), 0.15, Math.sin(a)).normalize(), s = V(-d.z, 0, d.x).normalize(), u = s.clone().cross(d).negate();
    for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) {
      const b = (q + (r % 2) / 2) / 6 * 6.283, o = s.clone().multiplyScalar(Math.cos(b)).addScaledVector(u, Math.sin(b)), k = 0.011 * Math.sin(0.5 + r * 0.5), at = c.clone().addScaledVector(d, r * 0.0045).add(V(0, 0.008, 0));
      const e = s.clone().multiplyScalar(-Math.sin(b)).addScaledVector(u, Math.cos(b)).multiplyScalar(0.0055), n = o.clone().add(V(0, 0.5, 0)).normalize().toArray(), col = tint([0.24, 0.15, 0.09], 0.7 + 0.1 * r);
      g.tri(g.v(at.toArray(), n, tint(col, 0.5)), g.v(at.clone().addScaledVector(o, k).add(e).toArray(), n, col), g.v(at.clone().addScaledVector(o, k).sub(e).toArray(), n, col));
    }
  }
  return g.done();
}

export function buildGroundCover(world) {
  const T = world.terrain, rng = mulberry32(2207), group = new THREE.Group(); group.name = 'ground-cover';
  const mat = new LeafMaterial({ name: 'ground-cover', side: THREE.DoubleSide, roughness: 0.62, metalness: 0 });
  mat.colorNode = attribute('color', 'vec3');
  mat.positionNode = Fn(() => { // (runs on the instanced position: world metres)
    const p = positionLocal.sub(vec3(0, smoothstep(REACH * 0.72, REACH - 1.5, positionLocal.xz.sub(U.eye.xz).length()).mul(0.55), 0)).toVar();
    positionPrevious.assign(p);
    return p;
  })();
  const kinds = { berry: [lingonberry(rng, true), lingonberry(rng, false)], moss: [moss(rng, true), moss(rng, false)], fern: [fern(rng, true), fern(rng, false)], litter: [litter(rng), null] };
  const area = (r) => Math.ceil(Math.PI * (r + CELL) ** 2 / CELL ** 2);
  const sets = Object.fromEntries(Object.entries(kinds).map(([k, lods]) => [k, lods.map((g, i) => {
    if (!g) return null;
    const m = new Instances(g, mat, area(i ? REACH : FINE)); m.n = 0;
    m.name = `ground-cover-${k}`; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; group.add(m);
    return m;
  })]));

  // what grows in a cell: kept while it is within reach (its height and tilt cost a few terrain samples)
  const clear = PLACEMENTS.flatMap((p) => (p.model === 'bear-signs' ? [[p.x + 1.5, p.z - 0.3, 1.8], [p.x - 1.1, p.z, 0.4]] : p.clear ? [[p.x, p.z, 0.75]] : p.model === 'waypost' || p.pad ? [[p.x, p.z, (p.pad || 0) + 1.5]] : []));
  const cells = new Map(), q = new THREE.Quaternion(), yaw = new THREE.Quaternion(), up = V(0, 1, 0), nrm = V(0, 1, 0), pos = V(0, 0, 0), scl = V(1, 1, 1);
  const grow = (i, j) => {
    const r = mulberry32(((i + 5000) * 73856093 ^ (j + 5000) * 19349663) >>> 0); r();
    const x = (i + 0.1 + r() * 0.8) * CELL, z = (j + 0.1 + r() * 0.8) * CELL, f = T.forest(x, z), out = [];
    if (f < 0.35 || trailDist(x, z) < 0.62 || clear.some(([a, b, c]) => (x - a) ** 2 + (z - b) ** 2 < c * c)) return out;
    const y = world.drawnAt(x, z, null, null), e = 0.4;
    nrm.set(world.drawnAt(x - e, z, null, null) - world.drawnAt(x + e, z, null, null), 2 * e, world.drawnAt(x, z - e, null, null) - world.drawnAt(x, z + e, null, null)).normalize();
    const add = (kind, s, sy, dy = 0) => { q.setFromUnitVectors(up, nrm).multiply(yaw.setFromAxisAngle(up, r() * 6.283)); pos.set(x, y + dy, z); scl.set(s, s * sy, s); out.push({ kind, x, z, m: new THREE.Matrix4().compose(pos, q, scl) }); };
    const thick = smooth(0.35, 0.8, f), berry = smooth(-0.2, 0.06, fbm(x * 0.075, z * 0.075, 31)), damp = smooth(-0.08, 0.16, fbm(x * 0.045, z * 0.045, 37));
    if (r() < 0.3 * damp * thick) add('fern', 1 + r() * 0.7, 1);
    else if (r() < (0.15 + 0.85 * berry) * thick) add('berry', 0.85 + r() * 0.55, 0.9 + r() * 0.4);
    else if (r() < (0.16 + 0.4 * damp) * thick) add('moss', 0.6 + r() * 0.75, 0.8 + r() * 0.5);
    if (r() < 0.6 * thick) add('litter', 0.9 + r() * 0.4, 1, 0.004);
    return out;
  };
  // the cells within reach, nearest first: what the frame has no time to grow waits for the next one
  const near = [], R = Math.ceil(REACH / CELL);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i, j) * CELL < REACH) near.push([i, j]);
  near.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
  const all = Object.values(sets).flat().filter(Boolean), F2 = FINE * FINE, KEPT = near.length * 3;
  let lx = 1e9, lz = 1e9, waiting = false;
  const refresh = (ex, ez, ms = 1.5) => {
    lx = ex; lz = ez; waiting = false;
    for (const m of all) m._k = 0;
    const ci = Math.floor(ex / CELL), cj = Math.floor(ez / CELL), t0 = performance.now();
    if (T.rimDist(ex, ez) > 230) for (const [di, dj] of near) {
      const i = ci + di, j = cj + dj, key = i * 65536 + j; let c = cells.get(key);
      if (!c) { if (waiting || performance.now() - t0 > ms) { waiting = true; continue; } cells.set(key, c = grow(i, j)); }
      for (const o of c) { const m = sets[o.kind][(o.x - ex) ** 2 + (o.z - ez) ** 2 < F2 ? 0 : 1]; if (m && m._k < m.max) m.setMatrixAt(m._k++, o.m); }
    }
    for (const m of all) if (m._k || m.n) { m.n = m._k; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, Math.max(1, m._k) * 16); m.instanceMatrix.needsUpdate = true; }
    if (cells.size > KEPT) for (const [key] of cells) { const i = Math.round(key / 65536), j = key - i * 65536; if (Math.abs(i - ci) > R + 4 || Math.abs(j - cj) > R + 4) cells.delete(key); }
  };
  world.updaters.push((dt, { camera }) => { const e = camera.position; if (waiting || Math.hypot(e.x - lx, e.z - lz) > 1.5) refresh(e.x, e.z); });
  const cam = world.engine?.camera?.position; refresh(cam?.x ?? 0, cam?.z ?? 0, 1e9);
  return { object: group, sets, refresh };
}
