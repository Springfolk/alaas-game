// What the scythe wakes, now and then: grasshoppers springing out of the grass, a few butterflies lifting off it.
// One small mesh moved on the GPU from the moment it was woken; not drawn in between. (The lark: birds.js.)
import * as THREE from 'three/webgpu';
import { Fn, attribute, vec2, vec3, vec4, float, sin, cos, abs, mix, select, smoothstep, hash, uniform, instanceIndex, normalize, cross, positionPrevious, cameraViewMatrix, varyingProperty, faceDirection } from 'three/tsl';

const HOPPERS = 7, FLIES = 4, N = HOPPERS + FLIES;
const LIFE = [1.4, 11]; // s: hoppers, butterflies

// `position` = (across, along, up) at unit size; `part` = (−1/1 the wing's side, 0 body; 0 hopper's, 1 butterfly's)
function geometry() {
  const P = [], A = [], C = [], I = [];
  const fan = (pts, side, kind, col, rim = col) => { const o = P.length / 3; pts.forEach((p, i) => { P.push(...p); A.push(side, kind); C.push(...(i ? rim : col)); }); for (let i = 1; i < pts.length - 1; i++) I.push(o, o + i, o + i + 1); };
  // a grasshopper: a wedge of a body, wing cases along the back, the long hind legs
  const G = [0.36, 0.3, 0.12], B = [0.2, 0.13, 0.06], R = [0.75, 0.1, 0.05];
  for (const s of [-1, 1]) {
    fan([[0, 0.5, 0.12], [s * 0.1, 0.38, 0.02], [s * 0.1, -0.1, 0], [0, -0.62, 0.02], [0, -0.1, 0.17]], 0, 0, G);
    fan([[0, 0.5, 0.12], [0, -0.1, -0.1], [0, -0.62, 0.02], [s * 0.1, -0.1, 0], [s * 0.1, 0.38, 0.02]], 0, 0, [0.4, 0.4, 0.16]);
    fan([[s * 0.04, 0.2, 0.17], [s * 0.13, -0.2, 0.1], [s * 0.05, -0.85, 0.1], [0, -0.3, 0.2]], 0, 0, B);
    fan([[s * 0.1, 0, 0], [s * 0.17, -0.42, 0.32], [s * 0.13, -0.5, 0.26]], 0, 0, G); fan([[s * 0.17, -0.42, 0.32], [s * 0.2, -1.05, -0.16], [s * 0.15, -0.46, 0.28]], 0, 0, B);
  }
  // … and the red hind wings it flashes as it springs
  for (const s of [-1, 1]) fan([[s * 0.05, 0.2, 0.14], [s * 0.75, 0.3, 0.16], [s * 0.85, 0.02, 0.16], [s * 0.6, -0.3, 0.14], [s * 0.05, -0.3, 0.12]], s, 0, R, [0.3, 0.06, 0.04]);
  // a butterfly: fore and hind wing a side, a slim body
  const W = [1, 1, 1], E = [0.12, 0.09, 0.07];
  for (const s of [-1, 1]) {
    fan([[0.02 * s, 0.1, 0], [0.45 * s, 0.56, 0], [0.86 * s, 0.66, 0], [0.96 * s, 0.5, 0], [0.8 * s, 0.14, 0], [0.45 * s, -0.02, 0], [0.02 * s, -0.04, 0]], s, 1, W, [0.62, 0.6, 0.58]);
    fan([[0.02 * s, 0, 0], [0.5 * s, 0.02, 0], [0.72 * s, -0.16, 0], [0.66 * s, -0.42, 0], [0.4 * s, -0.56, 0], [0.12 * s, -0.42, 0]], s, 1, W, [0.55, 0.52, 0.5]);
  }
  fan([[0, 0.3, 0.02], [0.035, 0, 0.02], [0, -0.35, 0.02], [-0.035, 0, 0.02]], 0, 1, E);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(A, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}

export function buildStartle(world, { K }) {
  const from = uniform(new THREE.Vector3(0, -900, 0)), way = uniform(new THREE.Vector2(0, 1)), t0 = uniform(-100), kind = uniform(0);
  const P = attribute('position', 'vec3'), part = attribute('part', 'vec2'), tint = attribute('color', 'vec3');
  const vN = varyingProperty('vec3', 'stN'), vC = varyingProperty('vec3', 'stC');
  const h = (k) => hash(instanceIndex.add(k * 7919 + 101).add(t0.mul(10).toUint()));
  const fly = instanceIndex.greaterThanEqual(HOPPERS);
  const side = vec2(way.y.negate(), way.x);
  const at = (t) => {
    const a = h(1).sub(0.5).mul(2.4), d = way.mul(cos(a)).add(side.mul(sin(a))); // ahead of the mower, fanned out
    const seat = from.xz.add(d.mul(h(2).mul(0.9).add(0.2)));
    // hoppers: one spring each, a moment apart, down into the grass again
    const th = t.sub(h(3).mul(0.5)).max(0), up = h(4).mul(0.9).add(2.6), yh = up.mul(th).sub(th.mul(th).mul(4.9));
    const ph = vec3(0, from.y.add(0.22).add(yh), 0).add(vec3(1, 0, 1).mul(seat.add(d.mul(th.mul(h(5).add(1.5)))).xyy));
    const sh = select(th.greaterThan(0).and(yh.greaterThan(-0.2)), h(6).mul(0.012).add(0.042), float(0));
    // butterflies: up out of the grass, then wandering off
    const tb = t.sub(h(3).mul(0.8)).max(0), w = tb.mul(0.9).add(h(7).mul(6));
    const xb = seat.add(d.mul(tb.mul(0.2))).add(vec2(sin(w.mul(1.7)), cos(w.mul(1.3))).mul(smoothstep(0, 2, tb).mul(0.7)));
    const yb = from.y.add(0.2).add(smoothstep(0, 2.4, tb).mul(h(8).mul(0.6).add(0.75))).add(abs(sin(tb.mul(6.5))).mul(0.08)).add(tb.mul(0.05));
    const sb = h(9).mul(0.012).add(0.046).mul(smoothstep(0, 0.15, tb)).mul(float(1).sub(smoothstep(LIFE[1] - 2.5, LIFE[1] - 0.2, tb)));
    const mine = select(fly, kind, float(1).sub(kind));
    return { p: select(fly, vec3(xb.x, yb, xb.y), vec3(ph.x, ph.y, ph.z)), s: select(fly, sb, sh).mul(mine), d, climb: up.sub(th.mul(9.8)).mul(0.3) };
  };
  const place = (t, out) => {
    const A = at(t), A2 = at(t.add(0.04)), v = A2.p.sub(A.p);
    const f = normalize(select(fly, vec3(v.x, 0, v.z), vec3(A.d.x, A.climb, A.d.y)).add(vec3(1e-4, 0, 0)));
    const r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
    const beat = sin(t.mul(54).add(h(10).mul(6))).mul(0.62).add(0.55).mul(abs(part.x)); // the wings, half-shut to open
    const own = select(part.y.greaterThan(0.5).equal(fly), float(1), float(0)); // the other kind's triangles: folded to a point
    const x = P.x.mul(cos(beat)), y = P.z.add(abs(P.x).mul(sin(beat)));
    if (out) vN.assign(normalize(u.mul(cos(beat)).sub(r.mul(part.x.mul(sin(beat))))));
    return A.p.add(r.mul(x).add(f.mul(P.y)).add(u.mul(y)).mul(A.s.mul(own)));
  };
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.75, metalness: 0 });
  mat.name = 'startle';
  mat.positionNode = Fn(() => {
    const p = place(K.time.sub(t0), true);
    positionPrevious.assign(place(K.prev.sub(t0)));
    const sp = h(11), wing = select(sp.lessThan(0.4), vec3(0.62, 0.22, 0.04), select(sp.lessThan(0.75), vec3(0.86, 0.85, 0.78), vec3(0.25, 0.33, 0.72)));
    vC.assign(tint.mul(select(fly, mix(vec3(1), wing, abs(part.x)), h(12).mul(0.5).add(0.8).mul(vec3(1)))));
    return p;
  })();
  mat.normalNode = cameraViewMatrix.mul(vec4(vN.mul(faceDirection), 0)).xyz.normalize();
  mat.colorNode = vC;
  const mesh = new THREE.Mesh(geometry(), mat);
  mesh.name = 'life-startle'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.layers.set(1);
  world.scene.add(mesh);
  let end = 0;
  world.updaters.push(() => { if (mesh.visible && window.game?.complete && K.time.value > end) mesh.visible = false; }); // (the loader draws it, to build its shader)
  return {
    mesh,
    // `flies`: butterflies, else grasshoppers; from (x, y, z), the mower facing (fx, fz)
    wake(flies, x, y, z, fx, fz) {
      from.value.set(x, y, z); way.value.set(fx, fz); kind.value = flies ? 1 : 0;
      t0.value = K.time.value; end = t0.value + LIFE[flies ? 1 : 0]; mesh.visible = true;
    },
  };
}
