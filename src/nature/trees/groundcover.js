// The forest floor round the player: lingonberry mats, moss cushions, ferns in the damp hollows, needles with cones and
// twigs. Every cell of a world grid holds its own plant (hashed, so it never moves); the instance lists are refilled
// as the player walks. One mesh a kind: each leaf has the distance it is gone by (`v`) and dwindles into its own stem on
// the way there, while those that stay fill out (`big`); past FINE m an index of only the staying ones is drawn, so
// nothing swaps, rises or fades as a whole.
import * as THREE from 'three/webgpu';
import { attribute, mix, positionLocal, positionPrevious, smoothstep, vec4, Fn } from 'three/tsl';
import { Instances, matrix } from '../../engine/instances.js';
import { LeafMaterial } from '../leaflight.js';
import { TIER } from '../../engine/tier.js';
import { PLACEMENTS } from '../../world/layout.js';
import { trailDist } from '../../world/trail.js';
import { fbm, smooth, mulberry32, KEYART } from '../../util.js';
import { U } from './materials.js';

const CELL = 1.05;
// [m drawn, m of the full mesh]
const [REACH, FINE] = KEYART ? [90, 40] : { high: [44, 11], medium: [38, 9], low: [26, 6], mobile: [26, 6], verylow: [18, 4.5] }[TIER.name] || [38, 9];
const STEP = 1.5; // m walked between refills: no leaf goes that close before FINE, so the change of index shows nothing
// gone by: a leaf that stays past FINE, r 0–1 of them; one that does not
const far = (r) => REACH * (1 - 0.55 * r), near = (r) => FINE * 0.36 + (FINE * 0.64 - STEP - 0.1) * r;

class Geo {
  P = []; N = []; C = []; I = []; A = []; B = []; J = [];
  at = [0, 0, 0]; gone = REACH; big = 1; // of what is added next: where it dwindles to, the m it is gone by, its size far off
  v(p, n, c) { this.P.push(...p); this.N.push(...n); this.C.push(...c); this.A.push(...this.at, this.gone); this.B.push(this.big); return this.P.length / 3 - 1; }
  tri(...i) { this.I.push(...i); if (this.gone > FINE) this.J.push(...i); }
  grow(at, gone, big = 1) { this.at = at; this.gone = gone; this.big = big; }
  // [the full mesh, the one past FINE]: the same vertices
  done(J = this.J) {
    const full = new THREE.BufferGeometry(), lite = new THREE.BufferGeometry();
    for (const [k, a, n] of [['position', this.P, 3], ['normal', this.N, 3], ['color', this.C, 3], ['leafAt', this.A, 4], ['leafBig', this.B, 1]]) { const t = new THREE.Float32BufferAttribute(a, n); full.setAttribute(k, t); lite.setAttribute(k, t); }
    full.setIndex(this.I); lite.setIndex(J);
    return [full, J.length ? lite : null];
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

const spread = (i) => (i * 0.61803) % 1; // evenly over 0–1 in any run of i

function lingonberry(rng) { // leathery oval leaves in low sprigs; in July the berries are still pale
  const g = new Geo(), n = 84, m = 8, R = 0.62, STAY = 0.2;
  for (let i = 0; i < n; i++) {
    const d = R * Math.sqrt((i + rng() * 0.8) / n), a = i * 2.4 + rng() * 0.6, h = (0.06 + rng() * 0.085) * (1 - 0.45 * (d / R) ** 2), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const base = rng() < 0.22 ? [0.17, 0.24, 0.035] : [0.058, 0.115, 0.02], k = 0.8 + rng() * 0.45;
    for (let j = 0; j < m; j++) {
      const t = (j + 0.6) / m, b = j * 2.4 + a, dir = V(Math.cos(b), 0.25 + 0.75 * t, Math.sin(b)).normalize(), q = spread(i * m + j), at = V(x, h * t, z);
      g.grow(at.toArray(), q < STAY ? far(q / STAY) : near((q - STAY) / (1 - STAY)), 2);
      leaf(g, at, dir, 0.037 * (1.1 - 0.25 * t), 0.0135, tint(base, k * (0.6 + 0.5 * t)));
    }
    if (rng() < 0.3) for (let q = 0; q < 3; q++) { // berries: small eight-sided beads
      const c = V(x + (rng() - 0.5) * 0.03, h + 0.004 + rng() * 0.01, z + (rng() - 0.5) * 0.03), r = 0.0042, pink = rng() < 0.4 ? [0.62, 0.2, 0.16] : [0.55, 0.6, 0.36];
      g.grow(c.toArray(), near(rng()));
      const o = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map((e) => g.v([c.x + e[0] * r, c.y + e[1] * r, c.z + e[2] * r], e, pink));
      for (let e = 0; e < 4; e++) { g.tri(o[e], o[4], o[(e + 1) % 4]); g.tri(o[e], o[(e + 1) % 4], o[5]); }
    }
  }
  return g.done();
}

function moss(rng) { // a cushion: lumps of moss grown together, its rim under the litter
  const g = new Geo(), NR = 14, NA = 34, R = 0.42, sd = rng() * 50, STAY = 0.2;
  const h = (x, z) => { const d = Math.hypot(x, z) / R; return 0.085 * Math.sqrt(Math.max(0, 1 - d * d)) * (0.85 + 0.45 * fbm(x * 9 + sd, z * 9, 3)) + 0.012 * fbm(x * 30, z * 30 + sd, 8, 2) - 0.05 * d ** 3; };
  for (let i = 0; i <= NR; i++) for (let j = 0; j < (i ? NA : 1); j++) {
    const a = j / NA * Math.PI * 2, d = R * i / NR * (1 + 0.7 * fbm(Math.cos(a) * 1.9 + sd, Math.sin(a) * 1.9, 9)), x = Math.cos(a) * d, z = Math.sin(a) * d, e = 0.02;
    const n = V(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(), k = 0.85 + 2.2 * Math.max(0, h(x, z));
    g.v([x, h(x, z), z], n.toArray(), tint([0.045, 0.058, 0.012], k * (1 - 0.4 * smooth(0.7, 1, i / NR))));
  }
  // (past FINE every other ring and spoke of it)
  const at = (i, j) => (i ? 1 + (i - 1) * NA + (j % NA) : 0), J = g.J;
  const cushion = (s, out) => { for (let i = 0; i < NR; i += s) for (let j = 0; j < NA; j += s) { if (i) out.push(at(i, j), at(i, j + s), at(i + s, j)); out.push(at(i, j + s), at(i + s, j + s), at(i + s, j)); } };
  cushion(1, g.I); cushion(2, J);
  for (let i = 0; i < 2100; i++) { // its shoots: what the eye takes for moss
    const a = rng() * 6.283, d = R * (1 + 0.7 * fbm(Math.cos(a) * 1.9 + sd, Math.sin(a) * 1.9, 9)) * (rng() < 0.4 ? 0.8 + 0.42 * rng() * rng() : Math.sqrt(rng())), x = Math.cos(a) * d, z = Math.sin(a) * d, y = Math.max(h(x, z), 0) + 0.006, s = 0.018 * (0.7 + rng() * 0.7), b = rng() * 6.283, k = 0.55 + rng() * 0.9, lean = 0.3 + rng() * 1.1; // (leaning: seen from above too)
    const n = V(x * 1.2, 0.8, z * 1.2).normalize().toArray(), c = tint(rng() < 0.2 ? [0.24, 0.26, 0.045] : [0.13, 0.17, 0.03], k), q = spread(i);
    g.grow([x, y, z], q < STAY ? far(q / STAY) : near((q - STAY) / (1 - STAY)), 1.9);
    g.tri(g.v([x + Math.cos(b) * s * 0.55, y - 0.004, z + Math.sin(b) * s * 0.55], n, tint(c, 0.5)), g.v([x - Math.cos(b) * s * 0.55, y - 0.004, z - Math.sin(b) * s * 0.55], n, tint(c, 0.45)), g.v([x - Math.sin(b) * s * lean, y + s * (1.5 - 0.5 * lean), z + Math.cos(b) * s * lean], n, tint(c, 1.25)));
  }
  return g.done();
}

function fern(rng) { // a crown of arching fronds, the pinnae paired along each, shorter to the tip
  const g = new Geo(), F = 9, M = 16;
  for (let f = 0; f < F; f++) {
    const a = f / F * Math.PI * 2 + rng() * 0.5, L = 0.36 + rng() * 0.2, o = V(Math.cos(a), 0, Math.sin(a)), s = V(-o.z, 0, o.x), k = 0.85 + rng() * 0.3;
    const p = (t) => o.clone().multiplyScalar(L * (0.1 + 0.95 * t ** 1.15)).add(V(0, L * (1.25 * t - 0.95 * t * t), 0));
    g.grow([0, 0, 0], far(spread(f)));
    for (let i = 0; i < M; i++) {
      const t = 0.2 + 0.8 * (i + 0.5) / M, c = p(t), w = 0.145 * (L / 0.46) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t) ** 0.85) + 0.008, b = 0.012, fw = p(Math.min(1, t + 0.05)).sub(c).normalize();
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
    g.grow(at.toArray(), near(rng()));
    const i = [at.clone().sub(s), at.clone().add(s), at.clone().add(d)].map((p) => g.v(p.toArray(), n, c)); g.tri(...i);
  };
  for (let i = 0; i < 130; i++) stick(spot(), rng() * 6.283, 0.022 + rng() * 0.02, 0.0013, tint(rng() < 0.75 ? [0.4, 0.22, 0.085] : [0.5, 0.36, 0.17], 0.75 + rng() * 0.5));
  for (let i = 0; i < 7; i++) stick(spot(), rng() * 6.283, 0.1 + rng() * 0.16, 0.004, tint([0.15, 0.115, 0.085], 0.8 + rng() * 0.5), 0.05);
  for (let i = 0; i < 3; i++) { // a larch cone: rings of open scales
    const c = spot(); g.grow(c.toArray(), near(0.5 + rng() / 2));
    const a = rng() * 6.283, d = V(Math.cos(a), 0.15, Math.sin(a)).normalize(), s = V(-d.z, 0, d.x).normalize(), u = s.clone().cross(d).negate();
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
    const leaf = attribute('leafAt', 'vec4'), at = matrix.mul(vec4(leaf.xyz, 1)).xyz.toVar(), d = at.xz.sub(U.eye.xz).length().toVar();
    const size = smoothstep(leaf.w.mul(0.62), leaf.w, d).oneMinus().mul(mix(1, attribute('leafBig', 'float'), smoothstep(FINE * 0.25, FINE, d)));
    const p = at.add(positionLocal.sub(at).mul(size)).toVar();
    positionPrevious.assign(p);
    return p;
  })();
  const kinds = { berry: lingonberry(rng), moss: moss(rng), fern: fern(rng), litter: litter(rng) };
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
  // the cells within reach, nearest first. Grown a few a frame, then all are listed at once (what is not there yet is far off and still nothing)
  const around = [], R = Math.ceil(REACH / CELL);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i, j) * CELL < REACH) around.push([i, j]);
  around.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
  const all = Object.values(sets).flat().filter(Boolean), F2 = FINE * FINE, KEPT = around.length * 3;
  let lx = 1e9, lz = 1e9, next = around.length;
  // listed: what stands in the view's horizontal cone (half the FOV + CONE) or within NEAR m; a turn past TURN lists anew
  const CONE = 0.45, TURN = 0.2, NEAR = 5, fwd = V(0, 0, 0), view = { x: 0, z: 1, cos: -1, yaw: 0 };
  const refresh = (ex, ez, ms = 1) => {
    const ci = Math.floor(lx / CELL), cj = Math.floor(lz / CELL), t0 = performance.now(), wooded = T.rimDist(lx, lz) > 230;
    for (; wooded && next < around.length; next++) {
      const i = ci + around[next][0], j = cj + around[next][1], key = i * 65536 + j;
      if (cells.has(key)) continue;
      if (performance.now() - t0 > ms) return;
      cells.set(key, grow(i, j));
    }
    next = Infinity;
    for (const m of all) m._k = 0;
    if (wooded) for (const [di, dj] of around) for (const o of cells.get((ci + di) * 65536 + cj + dj)) {
      const dx = o.x - ex, dz = o.z - ez, d2 = dx * dx + dz * dz;
      if (d2 > NEAR * NEAR && view.x * dx + view.z * dz < view.cos * Math.sqrt(d2)) continue;
      const m = sets[o.kind][d2 < F2 ? 0 : 1]; if (m && m._k < m.max) m.setMatrixAt(m._k++, o.m);
    }
    for (const m of all) if (m._k || m.n) { m.n = m._k; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, Math.max(1, m._k) * 16); m.instanceMatrix.needsUpdate = true; }
    if (cells.size > KEPT) for (const [key] of cells) { const i = Math.round(key / 65536), j = key - i * 65536; if (Math.abs(i - ci) > R + 4 || Math.abs(j - cj) > R + 4) cells.delete(key); }
  };
  const move = (x, z, ms) => { if (Math.hypot(x - lx, z - lz) > STEP * 0.8) { lx = x; lz = z; next = 0; } if (next < Infinity) refresh(x, z, ms); };
  // (run by forest.js after the trees' lists: not in a frame that refilled those, but for a fast turn)
  const update = (camera) => {
    camera.getWorldDirection(fwd);
    const h = Math.hypot(fwd.x, fwd.z), yaw = Math.atan2(fwd.x, fwd.z), off = Math.abs(Math.atan2(Math.sin(yaw - view.yaw), Math.cos(yaw - view.yaw))), cone = !KEYART && h > 0.25;
    if (world.engine?.busy && off < TURN * 1.8 && cone === view.cos > -1) return;
    const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect), cos = cone ? Math.cos(Math.min(Math.PI, half + CONE + TURN)) : -1;
    if (off > TURN || Math.abs(cos - view.cos) > 0.02) { Object.assign(view, { x: fwd.x / (h || 1), z: fwd.z / (h || 1), cos, yaw }); if (next === Infinity) next = around.length; }
    move(camera.position.x, camera.position.z);
  };
  const cam = world.engine?.camera?.position; move(cam?.x ?? 0, cam?.z ?? 0, 1e9);
  return { object: group, sets, update };
}
