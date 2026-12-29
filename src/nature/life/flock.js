// The birds seen near (crows, kites, ducks), modelled in Blender (tools/blend/birds.py): one instanced draw a species.
// Its parts hang on joints the vertex shader turns from a few numbers a bird (`Bird` in birds.js flies it): the wings
// beat at shoulder and wrist, fold away into the wing laid along the side, the head looks about, the legs walk or tuck.
import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  Fn, attribute, vec3, vec4, float, sin, cos, pow, mix, select, smoothstep, max, dot, normalize, cross, positionGeometry,
  normalGeometry, positionPrevious, positionWorld, cameraPosition, cameraViewMatrix, varyingProperty, faceDirection,
} from 'three/tsl';
import { blendParts } from '../../models/blend.js';
import { damp, rand, KEYART } from '../../util.js';

const BODY = 0, HEAD = 1, NECK = 2, TAIL = 3, FOLD = 4, ARM = 5, HAND = 6, LEG = 7;
// the joints (m, the model's own scale): where a part's origin sits on the body; `size`: the species' scale
const KIND = {
  crow: { size: 0.92, head: [0, 0.05, 0.16], tail: [0, 0.012, -0.135], arm: [0.04, 0.04, 0.085], A: 0.205, leg: [0.026, -0.03, 0.004] },
  kite: { size: 0.88, head: [0, 0.022, 0.165], tail: [0, 0.008, -0.165], arm: [0.046, 0.034, 0.09], A: 0.33, leg: [0.03, -0.035, -0.01] },
  duck: { size: 0.88, head: [0, 0.118, 0.16], neck: [0, 0.018, 0.105], tail: [0, 0.034, -0.175], arm: [0.055, 0.034, 0.085], A: 0.185, leg: [0.04, -0.045, -0.03] },
  woodpecker: { size: 1, head: [0, 0.02, 0.078], tail: [0, 0.006, -0.062], arm: [0.02, 0.017, 0.044], A: 0.092, leg: [0.012, -0.018, 0] }, // (posed by woodpecker.js)
};
export const STAND = 0.143; // m from the ground to a standing crow's middle

function geometry(parts, name) {
  const K = KIND[name], P = [], N = [], C = [], A = [], B = [];
  const add = (part, bone, own, outer = own, side = 0) => {
    const g = parts[`${name}.${part}`]?.(); if (!g) return;
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i] + own[0], p[i + 1] + own[1], p[i + 2] + own[2]); A.push(...own, bone); B.push(...outer, side); }
    N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array);
  };
  add('body', BODY, [0, 0, 0]);
  if (K.neck) add('neck', NECK, K.neck);
  add('head', HEAD, K.head, K.neck || K.head); add('tail', TAIL, K.tail);
  for (const [q, s] of [['L', 1], ['R', -1]]) {
    const [x, y, z] = K.arm, sh = [s * x, y, z];
    add('fold' + q, FOLD, [0, 0, 0], [0, 0, 0], s); add('arm' + q, ARM, sh, sh, s); add('hand' + q, HAND, [s * (x + K.A), y, z], sh, s);
    add('leg', LEG, [s * K.leg[0], K.leg[1], K.leg[2]], undefined, s);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['pA', A, 4], ['pB', B, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  return P.length ? mergeVertices(g, 1e-5) : g;
}

const mats = new WeakMap(); // one build for the flock and the woodpecker
function material(W) {
  if (mats.has(W)) return mats.get(W);
  const I0 = attribute('iA', 'vec4'), I1 = attribute('iB', 'vec4'), I2 = attribute('iC', 'vec4'), I3 = attribute('iD', 'vec4'), I4 = attribute('iE', 'vec4'), P0 = attribute('iPA', 'vec4'), P1 = attribute('iPB', 'vec4');
  const pA = attribute('pA', 'vec4'), pB = attribute('pB', 'vec4'), vN = varyingProperty('vec3', 'flN'), vW = varyingProperty('float', 'flW');
  const mat = new THREE.MeshStandardNodeMaterial({ name: 'flock', side: THREE.DoubleSide, metalness: 0 });
  const rX = (v, a) => vec3(v.x, v.y.mul(cos(a)).sub(v.z.mul(sin(a))), v.y.mul(sin(a)).add(v.z.mul(cos(a)))); // + forward and down
  const rY = (v, a) => vec3(v.x.mul(cos(a)).add(v.z.mul(sin(a))), v.y, v.z.mul(cos(a)).sub(v.x.mul(sin(a))));
  const rZ = (v, a) => vec3(v.x.mul(cos(a)).sub(v.y.mul(sin(a))), v.x.mul(sin(a)).add(v.y.mul(cos(a))), v.z);
  const basis = (f, roll) => {
    const r0 = normalize(cross(f, vec3(0, 1, 0))), u0 = cross(r0, f), c = cos(roll), s = sin(roll);
    return [r0.mul(c).sub(u0.mul(s)).negate(), u0.mul(c).add(r0.mul(s)), f]; // (+X of the model is its left)
  };
  mat.positionNode = Fn(() => {
    const bone = pA.w, side = pB.w, own = pA.xyz, out = pB.xyz, is = (k) => bone.greaterThan(k - 0.5).and(bone.lessThan(k + 0.5));
    const phase = I2.x, amp = I2.y, fold = I2.z, dih = I2.w, hp = I3.x, hy = I3.y, np = I3.z, stride = I3.w, bp = I4.x, tuck = I4.y, tp = I4.z, step = I4.w;
    const beat = sin(phase), up = max(cos(phase), 0).mul(amp); // (the wrist draws in on the upstroke)
    const a1 = dih.add(amp.mul(beat)).toVar(), a2 = amp.mul(0.75).mul(sin(phase.sub(0.9))).sub(float(0.05).mul(float(1).sub(amp.mul(2)).max(0))).toVar();
    const s1 = float(-0.14).add(fold.mul(1.25)).sub(up.mul(0.35)).toVar(), s2 = float(0.3).add(fold.mul(1.4)).add(up.mul(0.95)).toVar();
    const tw = amp.mul(-0.4).mul(cos(phase)), open = float(1).sub(smoothstep(0.2, 0.8, fold).mul(0.985)), laid = smoothstep(0.3, 0.85, fold).mul(0.98).add(0.02);
    const swing = mix(sin(stride.add(side.mul(Math.PI / 2))).mul(step), float(1.45), tuck);
    const turn = (v, at) => { // a point (at = 1) or a direction (0)
      const o = own.mul(at), x = out.mul(at), l = v.sub(o);
      const hand = rY(rZ(rX(l, tw), side.mul(a2)), side.mul(s2)).add(o.sub(x));
      const wing = rZ(rY(select(is(HAND), hand, l), side.mul(s1)), side.mul(a1)).mul(at ? open : 1).add(x);
      const neck = rX(select(is(HEAD), rY(rX(l, hp), hy).add(o), v).sub(x), np).add(x);
      const torso = select(bone.greaterThan(4.5), wing, select(is(HEAD).or(is(NECK)), neck, select(is(TAIL), rX(l, tp).add(o), select(is(FOLD), v.mul(at ? laid : 1), v))));
      return select(is(LEG), rX(l, swing).mul(at ? float(1).sub(tuck.mul(0.45)) : 1).add(o), rX(torso, bp));
    };
    const p = turn(positionGeometry, 1).toVar(), n = turn(normalGeometry, 0).toVar();
    const place = (at, dir) => { const [R, U, F] = basis(normalize(dir.xyz), dir.w); return [at.xyz.add(R.mul(p.x).add(U.mul(p.y)).add(F.mul(p.z)).mul(at.w)), R, U, F]; };
    positionPrevious.assign(place(P0, P1)[0]);
    const [world, R, U, F] = place(I0, I1);
    vN.assign(R.mul(n.x).add(U.mul(n.y)).add(F.mul(n.z)));
    vW.assign(select(bone.greaterThan(4.5).and(bone.lessThan(6.5)).or(is(TAIL)), float(1), float(0)));
    return world;
  })();
  mat.normalNode = cameraViewMatrix.mul(vec4(vN.mul(mix(float(1), faceDirection, vW)), 0)).xyz.normalize(); // (a quill has two sides)
  const col = attribute('color', 'vec3');
  mat.colorNode = col;
  mat.roughnessNode = mix(float(0.58), float(0.82), smoothstep(0.015, 0.06, col.y)); // black feathers shine
  // the sun through spread quills
  mat.emissiveNode = col.mul(W.sunCol).mul(pow(max(dot(normalize(positionWorld.sub(cameraPosition)), W.sunDir), 0), 8)).mul(0.1).mul(vW);
  mats.set(W, mat);
  return mat;
}

const NAMES = ['iA', 'iB', 'iC', 'iD', 'iE', 'iPA', 'iPB'], STRIDE = NAMES.length * 4;
// → { write(dt) }: `birds` by kind, posed each frame; sent and drawn only while in view (a bird is ~4,500 triangles) or
// casting a shadow near. Each keeps its own row of numbers (`b.row`)
const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();
export async function buildFlock(world, birds, { W, eye }) {
  const parts = await blendParts('birds'), mat = material(W), sets = [], engine = world.engine;
  for (const kind of Object.keys(KIND)) {
    const list = birds.filter((b) => b.kind === kind), src = geometry(parts, kind);
    if (!list.length) continue;
    const g = new THREE.InstancedBufferGeometry(); g.index = src.index;
    for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(list.length * STRIDE), STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    NAMES.forEach((n, j) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, j * 4)));
    g.instanceCount = list.length; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'flock-' + kind;
    mesh.frustumCulled = false; mesh.castShadow = kind === 'crow'; mesh.receiveShadow = kind !== 'kite'; mesh.userData.dynamic = true;
    world.scene.add(mesh); sets.push({ kind, list, ib, size: KIND[kind].size, mesh });
    for (const b of list) Object.assign(b, { hp: 0, hy: 0, np: 0, bp: 0, tuck: 1, tp: 0, stride: 0, st: 0, lookT: rand(0, 3), look: 0, prev2: false, row: new Float32Array(STRIDE) });
  }
  const pose = (b, kind, dt) => {
    let hp = 0.12, np = 0, bp = 0, tuck = 1, tp = 0, st = 0, k = 7;
    b.lookT -= dt; if (b.lookT < 0) { b.lookT = rand(0.7, 3.2); b.look = Math.random() < 0.35 ? 0 : rand(-0.9, 0.9); }
    let hy = b.look;
    if (kind === 'crow') {
      if (b.mode === 'ground') {
        const walk = b.walk > 0; tuck = 0; st = walk ? 0.55 : 0; bp = walk ? -0.36 : -0.5; hp = walk ? 0.3 + 0.16 * Math.sin(b.stride * 2) : 0.42; if (walk) { b.stride += dt * 11; hy = 0; k = 14; }
        if (b.peck > 0 && !walk) { bp = 0.42; hp = 0.75; hy = 0; k = 16; }
      } else { hy = 0; const near = b.landing || 0; tuck = 1 - near; bp = -0.55 * near; tp = 0.35 * near; hp = 0.1 + 0.4 * near; }
    } else if (kind === 'kite') { hp = 0.35; hy *= 0.7; k = 2.5; } else if (b.mode === 'swim') { hp = 0.02; tuck = 1; k = 3; hy *= 1.1; } else { const l = b.mode === 'approach' && b.pos.y < eye.level + 3 ? 1 : 0; np = 0.95; hp = -0.9; hy = 0; bp = -0.4 * l; tuck = 1 - l; tp = 0.3 * l; k = 4; }
    const D = (n, to) => { b[n] = damp(b[n], to, k, dt); };
    D('hp', hp); D('hy', hy); D('np', np); D('bp', bp); D('tuck', tuck); D('tp', tp); D('st', st);
  };
  let shade = 0;
  return {
    sets,
    write(dt) {
      let stir = false;
      const cam = engine.camera, cull = !!window.game?.complete && !KEYART, far = (engine.opts?.shadowFar || 150) + 15; // (the loader draws them all, to build their shaders)
      if (cull) { cam.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
      const seen = (x, y, z) => { _s.center.set(x, y, z); _s.radius = 1.2 + 0.05 * Math.hypot(x - cam.position.x, z - cam.position.z); return _f.intersectsSphere(_s); };
      for (const { kind, list, ib, size, mesh } of sets) {
        let n = 0;
        if (kind === 'crow') { mesh.castShadow = list.some((b) => b.shown && Math.hypot(b.pos.x - eye.x, b.pos.z - eye.z) < far); mesh.userData.shadowCulled = !mesh.castShadow; } // (14k triangles in each shadow map; shadowCulled: the loader still builds its shader)
        list.forEach((b) => {
          if (!b.frozen) pose(b, kind, dt);
          const a = b.row, v = b.pos, f = b.fwd, up = kind === 'duck' && b.mode === 'swim' ? 0.035 : 0, s = b.shown ? size : 0;
          if (b.prev2) a.copyWithin(20, 0, 8); // (last frame's place and heading)
          a.set([v.x, v.y + up, v.z, s, f.x, f.y, f.z, b.roll, b.phase % (Math.PI * 200), b.amp, b.fold, b.dih, b.hp, b.hy, b.np, b.stride % (Math.PI * 200), b.bp, b.tuck, b.tp, b.st]);
          if (!b.prev2) { a.copyWithin(20, 0, 8); b.prev2 = true; }
          if (!cull || (b.shown && (seen(v.x, v.y, v.z) || (engine.reflector && seen(v.x, 2 * eye.level - v.y, v.z)) || (kind === 'crow' && Math.hypot(v.x - eye.x, v.z - eye.z) < far)))) ib.array.set(a, n++ * STRIDE);
          if (kind === 'crow' && !stir) stir = (b.mode !== 'ground' || b.walk > 0) && Math.abs(v.x - eye.x) + Math.abs(v.z - eye.z) < 30;
        });
        mesh.visible = n > 0; mesh.geometry.instanceCount = Math.max(1, n);
        if (n) ib.needsUpdate = true;
      }
      shade -= dt; if (stir && shade < 0) { shade = engine.opts?.lazyShadows === 'watch' ? 0 : 0.3; engine.sunStep?.(); } // a crow near casts a shadow: the kept maps are drawn anew with it
    },
  };
}
