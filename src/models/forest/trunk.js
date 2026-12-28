// What the forest's single trees share (ribbon-larch, bear-signs, snag): points on a generated trunk, shapes laid on
// its bark, and the tree attributes for meshes wearing the bark material.
import * as THREE from 'three/webgpu';
import { smooth } from '../../util.js';

export const treeOf = (t) => ({ lod0: t.lod0, trunk: t.skeleton.trunk.pts.map(({ p, r }) => ({ p, r })), low: (t.skeleton.low || []).map((l) => ({ pts: l.pts.map(({ p, r }) => ({ p, r })) })) });

export const along = (trunk) => (y) => {
  for (let k = 0; k < trunk.length - 1; k++) {
    const a = trunk[k], b = trunk[k + 1];
    if (y <= b.p.y) { const t = (y - a.p.y) / (b.p.y - a.p.y); return { p: a.p.clone().lerp(b.p, t), r: a.r + (b.r - a.r) * t }; }
  }
  return { p: trunk.at(-1).p.clone(), r: 0.01 };
};

// A strip on the bark. line: [[height, angle], …]; across: [[offset (m), rise off the bark (m), [r, g, b]], …]; w(t): its width
export function onBark(at, line, across, w = () => 1) {
  const pos = [], col = [], uv = [], idx = [], m = across.length, n = line.length;
  line.forEach(([y, a], i) => {
    const [y0, a0] = line[Math.max(0, i - 1)], [y1, a1] = line[Math.min(n - 1, i + 1)], c = at(y), k = w(i / (n - 1));
    let dy = y1 - y0, da = (a1 - a0) * c.r; const l = Math.hypot(dy, da) || 1; dy /= l; da /= l;
    for (const [o, h, rgb] of across) {
      const q = at(y - da * o * k), b = a + dy * o * k / c.r, r = q.r + h * Math.min(1, k * 1.5);
      pos.push(q.p.x + Math.cos(b) * r, y - da * o * k, q.p.z + Math.sin(b) * r); col.push(...rgb); uv.push(b * c.r, y);
    }
  });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
  const g = new THREE.BufferGeometry();
  for (const [k, v, s] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function treeAttrs(g, ao = 0.85) {
  const n = g.attributes.position.count, info = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { info[i * 4] = ao; info[i * 4 + 2] = g.attributes.position.getY(i); }
  g.setAttribute('info', new THREE.BufferAttribute(info, 4));
  g.setAttribute('wnd', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  return g;
}

// Loose slivers lying about (needles, chips, torn bark): `at(rng)` → [x, y, z]; a bent triangle pair each
export function slivers(rng, n, at, { len = [0.02, 0.03], w = 0.002, tilt = 0.5, colors }) {
  const pos = [], nor = [], col = [], uv = [], idx = [], d = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at(rng), a = rng() * Math.PI * 2, L = len[0] + rng() * (len[1] - len[0]), c = colors[(rng() * colors.length) | 0], k = 0.8 + rng() * 0.4;
    d.set(Math.cos(a), (rng() - 0.3) * tilt, Math.sin(a)).normalize(); s.set(-d.z, 0, d.x).normalize(); u.crossVectors(s, d); if (u.y < 0) u.negate();
    const o = pos.length / 3;
    for (const [t, q] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { pos.push(x + d.x * L * t + s.x * w * q, y + d.y * L * t, z + d.z * L * t + s.z * w * q); nor.push(u.x, u.y, u.z); col.push(c[0] * k, c[1] * k, c[2] * k); uv.push(t, q); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, v, z] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, z));
  g.setIndex(idx);
  return g;
}

// The wind leaves the tree still below `y0` and takes it fully from `y1` up: what is laid or tied on it does not sway
export function stand(geos, y0, y1) {
  for (const { attributes: { position: p, wnd: w } } of geos) for (let i = 0; i < p.count; i++) {
    const k = smooth(y0, y1, p.getY(i));
    if (k < 1) { w.setX(i, w.getX(i) * k); w.setY(i, w.getY(i) * k); }
  }
}
