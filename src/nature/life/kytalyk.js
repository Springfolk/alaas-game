// The white cranes (кыталык): a pair on the far meadow, beyond the lake from the homestead. From there they are two
// white specks and a call; who comes near without running sees them dance (bows, the call together, leaps with the
// wings open, a turn round each other), and that is what finds their card. Run at them, or come too close, and they
// fly to their next place, to be followed. Modelled in Blender (tools/blend/kytalyk.py), one skinned mesh a bird:
// its parts are weighted to bones here, and the bones posed from a few angles (POSE) eased towards.
import * as THREE from 'three/webgpu';
import { blendParts } from '../../models/blend.js';
import { rand, damp, clamp, smooth } from '../../util.js';

export const SPOTS = [[122, 168], [-100, 165], [190, -62], [36, -160]]; // open meadow, clear of the posts and paths
const HOME = 3; // the last, below the homestead: once every riddle is solved (src/interact/ways.js), theirs for good
const NEAR = 40, WARY = 52, CLOSE = 10; // m: they dance for who comes this near; fly from a runner; from anyone
const HIP = 0.765;
const BELIEF = { sah: 'Кыталык үҥкүүтүн көрбүт киһи дьоллоох буолар.', en: 'Who sees the white cranes dance will be happy.', ru: 'Кто увидит танец стерхов, будет счастлив.' };

// the joints: [name, parent, x, y, z] from the parent's (the parts' own origins)
const BONES = [['hip', null, 0, 0, 0], ['foldL', 'hip', 0, 0, 0], ['foldR', 'hip', 0, 0, 0], ['neck1', 'hip', 0, 0.105, 0.315], ['neck2', 'neck1', 0, 0.255, 0], ['head', 'neck2', 0, 0.248, 0.002],
  ['armL', 'hip', 0.07, 0.075, 0.15], ['handL', 'armL', 0.49, 0.012, 0.008], ['armR', 'hip', -0.07, 0.075, 0.15], ['handR', 'armR', -0.49, 0.012, 0.008],
  ['thighL', 'hip', 0.05, -0.05, 0], ['shinL', 'thighL', 0, -0.35, 0], ['thighR', 'hip', -0.05, -0.05, 0], ['shinR', 'thighR', 0, -0.35, 0]];
const PART = { body: 'hip', thighL: 'thigh', thighR: 'thigh', shinL: 'shin', shinR: 'shin' };
// pitch: the body's (+ breast down); n1, n2, hd: neck and head (+ forward); open: the wings 0 folded … 1 spread
const POSE = {
  up: { pitch: -0.12, n1: 0.42, n2: -0.32, hd: 0.02, open: 0 },
  feed: { pitch: 0.42, n1: 1.5, n2: 0.62, hd: -0.35, open: 0 },
  bow: { pitch: 0.62, n1: 1.25, n2: 0.25, hd: 0.1, open: 0.85 },
  call: { pitch: -0.3, n1: 0.22, n2: -0.2, hd: -0.95, open: 0.12 },
  leap: { pitch: -0.42, n1: 0.55, n2: -0.35, hd: 0.1, open: 1 },
  wheel: { pitch: 0.05, n1: 0.7, n2: -0.45, hd: 0.0, open: 0.9 },
  fly: { pitch: -0.04, n1: 1.5, n2: 0.08, hd: -1.5, open: 1 },
};
const DANCE = 24; // s
const LEAPS = [[6.4, 8.9, 11.4], [7.6, 10.1, 12.4]], AIR = 1.05; // s into the dance, each bird's; in the air

function geometry(parts) {
  const P = [], N = [], C = [], I = [], W = [];
  const at = {};
  for (const [name, up, x, y, z] of BONES) at[name] = new THREE.Vector3(x, y, z).add(up ? at[up] : new THREE.Vector3());
  const ix = Object.fromEntries(BONES.map(([n], i) => [n, i]));
  const add = (part, bone) => {
    const g = parts[part](); if (!g) return;
    const o = at[bone], p = g.attributes.position.array, b = ix[bone];
    for (let i = 0; i < p.length; i += 3) P.push(p[i] + o.x, p[i + 1] + o.y, p[i + 2] + o.z);
    N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array);
    for (let i = 1; i < p.length; i += 3) { // the neck bends over a stretch, not at a hinge
      const y = p[i], [j, w] = part === 'neck1' ? [ix.neck2, 0.5 * smooth(0.15, 0.255, y)] : part === 'neck2' ? [ix.neck1, 0.5 * smooth(0.10, 0, y)] : [0, 0];
      I.push(b, j, 0, 0); W.push(1 - w, w, 0, 0);
    }
  };
  for (const n of ['body', 'foldL', 'foldR', 'neck1', 'neck2', 'head', 'armL', 'armR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR']) add(PART[n] && n !== 'body' ? PART[n] : n, PART[n] === 'hip' ? 'hip' : n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  return g;
}

export async function buildKytalyk(ctx, world, { W, call }) {
  const T = world.terrain, geo = geometry(await blendParts('kytalyk'));
  const mat = new THREE.MeshStandardNodeMaterial({ name: 'kytalyk', vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  const ground = (x, z) => T.height(x, z);
  const birds = [0, 1].map((k) => {
    const bones = {}, list = BONES.map(([name, up, x, y, z]) => { const b = bones[name] = new THREE.Bone(); b.position.set(x, y, z); if (up) bones[up].add(b); return b; });
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = 'kytalyk'; mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
    mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.8, -1), new THREE.Vector3(1, 0.8, 1)); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.dynamic = true;
    mesh.scale.setScalar(k ? 0.94 : 1);
    world.scene.add(mesh);
    return { k, mesh, bones, x: 0, z: 0, yaw: 0, y: 0, h: 0, ph: k * 2, p: { ...POSE.up }, lift: 0.1, walk: 0, step: 0, stepT: rand(2, 5), feed: k ? 3 : 6, legs: 0, roll: 0, pitch: 0 };
  });
  // what the stage frames (docs/ui.md): the pair's place
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 2.6), new THREE.MeshBasicMaterial({ visible: false }));
  proxy.userData.dynamic = true; proxy.castShadow = false;
  world.scene.add(proxy);
  world.interactables.push({ entry: 'kytalyk', target: proxy });

  let spot = 0, mode = 'graze', t = 0, wait = 6, callT = rand(12, 25), seen = 0, told = false, homed = false, due = false, called = 0, path = null, culled = false;
  const settle = (i) => {
    spot = i;
    const [x, z] = SPOTS[i];
    birds.forEach((b, k) => { b.x = x + (k ? 1.1 : -1.1); b.z = z; b.yaw = k ? -Math.PI / 2 : Math.PI / 2; b.y = 0; b.h = 0; b.legs = 0; });
    proxy.position.set(x, ground(x, z) + 0.95, z); proxy.updateMatrixWorld(true);
    mode = 'graze'; t = 0; wait = 5;
  };
  settle(0);

  const mine = () => window.game?.save?.cranes;
  const away = (to) => { // up, over the land to the next place (home's own: back to it)
    const next = to ?? (spot === HOME ? 0 : mine() ? HOME : (spot + 1) % HOME), [nx, nz] = SPOTS[next];
    mode = 'fly'; t = 0;
    path = birds.map((b) => {
      const side = b.k ? 1.7 : -1.7, a = new THREE.Vector3(b.x, ground(b.x, b.z) + HIP, b.z), e = new THREE.Vector3(nx + (b.k ? 1.1 : -1.1), 0, nz); e.y = ground(e.x, e.z) + HIP;
      const d = e.clone().sub(a).setY(0), l = d.length(); d.divideScalar(l);
      const q = (f, h) => a.clone().addScaledVector(d, l * f).add(new THREE.Vector3(-d.z * side, 0, d.x * side)).setY(Math.max(a.y, e.y) + h);
      const c = new THREE.CatmullRomCurve3([a, q(0.07, 3), q(0.22, 13), q(0.5, 22), q(0.8, 13), q(0.94, 2.6), e], false, 'centripetal');
      return { c, len: c.getLength(), u: -b.k * 0.012 };
    });
    path.next = next;
    call('crane', birds[0].mesh.position, 0.7, 45);
  };

  const look = new THREE.Vector3(), eye = new THREE.Vector3(), tan = new THREE.Vector3();
  const pose = (b, name, k, dt, o = {}) => { const P = POSE[name]; for (const q in P) b.p[q] = damp(b.p[q], o[q] ?? P[q], k, dt); };
  const turn = (b, yaw, k, dt) => { b.yaw += Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * (1 - Math.exp(-k * dt)); };
  const face = (b, x, z) => Math.atan2(x - b.x, z - b.z);

  function graze(b, dt, eyeing, still) { // pick, look up, a few steps
    if (eyeing) { pose(b, 'up', 4, dt); turn(b, face(b, eye.x, eye.z) + (b.k ? 0.5 : -0.4), 1.6, dt); b.walk = 0; return; }
    b.stepT -= dt; b.feed -= dt;
    if (b.feed < -rand(2, 5)) b.feed = rand(3, 8);
    if (b.stepT < 0 && !still) {
      b.stepT = rand(4, 9); b.walk = rand(1.2, 2.6);
      const [x, z] = SPOTS[spot], h = Math.hypot(b.x - x, b.z - z);
      b.go = h > 4 ? face(b, x, z) : b.yaw + rand(-1, 1);
    }
    const w = b.walk > 0; if (w) { b.walk -= dt; turn(b, b.go, 2, dt); }
    if (b.feed > 0 && !w) pose(b, 'feed', 2.6, dt, { n1: 1.5 + 0.1 * Math.sin(b.ph * 2.2) }); else pose(b, 'up', 2.6, dt, { n1: 0.42 + (w ? 0.08 * Math.sin(b.step * 2) : 0) });
  }
  function dance(b, dt, still) {
    const o = birds[1 - b.k], air = LEAPS[b.k].find((s) => t > s - 0.35 && t < s + AIR + 0.35);
    b.walk = 0;
    if (t < 13.6) turn(b, face(b, o.x, o.z) + (air ? 0.5 * Math.sin((t - air) * 3) : 0), 3, dt);
    b.h = 0;
    if (t < 3.2) { const s = b.k ? 1.5 : 0.3; pose(b, t > s && t < s + 1.1 ? 'bow' : 'up', 4.5, dt); }
    else if (t < 6.1) pose(b, 'call', 5, dt, { hd: -0.85 - 0.12 * Math.sin(t * 9 + b.k) });
    else if (t < 13.6) {
      if (air) {
        const u = clamp((t - air) / AIR, 0, 1); b.h = 4 * u * (1 - u) * 1.15;
        if (t < air) pose(b, 'bow', 9, dt, { open: 0.6, pitch: 0.3, n1: 0.8 }); else pose(b, 'leap', 9, dt);
      } else pose(b, 'up', 4, dt, { open: 0.45, pitch: 0.02 });
    } else if (t < 19) { // round each other
      if (!still) { const [cx, cz] = [(b.x + o.x) / 2, (b.z + o.z) / 2], r = Math.max(1.2, Math.hypot(b.x - o.x, b.z - o.z) / 2), a = Math.atan2(b.z - cz, b.x - cx) + dt * 1.15 / r * smooth(13.6, 14.6, t); b.nx = cx + Math.cos(a) * r; b.nz = cz + Math.sin(a) * r; turn(b, Math.atan2(-Math.sin(a), Math.cos(a)) - 0.5, 4, dt); b.walk = 0.2; b.orbit = true; }
      pose(b, 'wheel', 4, dt, { n2: -0.45 + 0.25 * Math.sin(t * 3 + b.k * 2), pitch: 0.05 + 0.1 * Math.sin(t * 3) });
    } else if (t < 21.6) { turn(b, face(b, o.x, o.z), 3, dt); pose(b, t < 21 ? 'bow' : 'up', 3.4, dt, t < 21 ? { open: 1 } : {}); } else pose(b, 'up', 2.4, dt);
  }

  function write(b, dt) {
    const { p, bones: B, mesh } = b;
    b.ph += dt;
    if (b.orbit) { b.x = b.nx; b.z = b.nz; b.orbit = false; b.step += dt * 5; } else if (b.walk > 0) { const v = 0.55; b.x += Math.sin(b.yaw) * v * dt; b.z += Math.cos(b.yaw) * v * dt; b.step += dt * 3.4; }
    const s = b.walk > 0 ? 1 : 0; b.sw = damp(b.sw || 0, s, 6, dt);
    const flying = mode === 'fly', air = flying ? b.legs : clamp(b.h * 3, 0, 1);
    mesh.position.set(b.x, flying ? b.y : ground(b.x, b.z) + HIP * mesh.scale.y + b.h, b.z);
    mesh.rotation.set(0, b.yaw, 0, 'YXZ'); if (flying) { mesh.rotation.x = b.pitch; mesh.rotation.z = b.roll; }
    B.hip.rotation.x = p.pitch;
    B.neck1.rotation.x = p.n1; B.neck2.rotation.x = p.n2; B.head.rotation.x = p.hd;
    // wings: folded ones shrink into the back as the open ones unfold
    const op = clamp(p.open, 0, 1), beat = flying ? 1.9 : b.h > 0.02 ? 2.3 : 0.55, amp = flying ? 0.55 * b.flap : b.h > 0.02 ? 0.62 : 0.12;
    b.wp = (b.wp || b.k) + dt * beat * Math.PI * 2;
    const lift = (flying ? 0.1 : 0.42) + amp * Math.sin(b.wp), hand = (flying ? 0.05 : 0.12) + amp * 0.75 * Math.sin(b.wp - 0.9), sw = (1 - op) * 1.25;
    for (const [q, d] of [['L', 1], ['R', -1]]) {
      const k = 0.02 + 0.98 * smooth(0.08, 0.6, op);
      B['arm' + q].scale.setScalar(k); B['arm' + q].rotation.set(0, d * sw * 0.9, d * lift * (0.3 + 0.7 * op), 'ZYX'); B['hand' + q].rotation.set(0, d * sw, d * hand * op, 'ZYX');
      const f = 1 - 0.97 * smooth(0.1, 0.55, op); B['fold' + q].scale.set(f, f, f);
      // legs under the bird whatever its body does; a stride; dangling in a leap; trailing in flight
      const st = Math.sin(b.step + (d > 0 ? 0 : Math.PI)), li = Math.max(0, Math.cos(b.step + (d > 0 ? 0 : Math.PI)));
      B['thigh' + q].rotation.x = -p.pitch + (flying ? 1.52 * air : -0.5 * air * (d > 0 ? 1 : 0.55)) + b.sw * (-0.34 * st - 0.35 * li);
      B['shin' + q].rotation.x = (flying ? 0.04 : 0.8 * air) + b.sw * 0.95 * li;
    }
  }

  world.updaters.push((dt) => {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.1); t += dt;
    const g = window.game; if (g?.complete && !culled) { culled = true; for (const b of birds) b.mesh.frustumCulled = true; } // (drawn wherever they are until every shader is built)
    const st = g?.stage, shown = st?.on && st.s?.id === 'kytalyk', me = !st?.on;
    if (W.player.value.y > -900) eye.copy(W.player.value);
    if (g?.save && !homed) { homed = true; if (mine()) settle(HOME); }
    const d = Math.hypot(eye.x - birds[0].x, eye.z - birds[0].z), ran = me && (g?.player?.speed || 0) > 3;
    if (shown && mode === 'fly') settle(path.next); // the book opens on them where they were going
    if (mode === 'fly') {
      let done = true;
      for (const b of birds) {
        const P = path[b.k];
        P.u += 11.5 * (0.35 + 0.65 * smooth(0, 0.05, P.u)) * (1 - 0.6 * smooth(0.93, 1, P.u)) * dt / P.len;
        const u = clamp(P.u, 0, 1), q = P.c.getPointAt(u); P.c.getTangentAt(Math.max(u, 0.002), tan);
        const yaw = Math.atan2(tan.x, tan.z), dy = Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw));
        b.yaw += dy * (1 - Math.exp(-4 * dt)); b.roll = damp(b.roll, clamp(-dy * 1.2, -0.5, 0.5), 3, dt);
        b.x = q.x; b.y = q.y; b.z = q.z;
        const land = smooth(0.965, 0.998, u);
        b.pitch = damp(b.pitch, -Math.asin(clamp(tan.y, -1, 1)) * 0.7 - 0.45 * land, 5, dt);
        b.legs = damp(b.legs, (1 - land) * smooth(0.01, 0.06, u), 5, dt); b.flap = u > 0.72 && u < 0.955 ? damp(b.flap, 0.12, 2, dt) : damp(b.flap || 1, 1, 4, dt);
        pose(b, land > 0.4 ? 'leap' : 'fly', 4, dt);
        if (u < 1) done = false;
      }
      if (done) { settle(path.next); for (const b of birds) { b.roll = b.pitch = 0; b.x = path[b.k].c.points.at(-1).x; } }
    } else {
      if (due) { due = false; if (spot !== HOME) { away(HOME); return; } } // (called home, once they have landed)
      const eyeing = me && d < 26 && mode === 'graze';
      if (me && (d < CLOSE || (ran && d < (spot === HOME ? WARY / 2 : WARY)))) { away(); if (g.player) g.player.gazeTo = 0; } else if (mode === 'graze') {
        wait -= dt * (d < NEAR || shown ? 1 : 0.12); // (now and then for nobody)
        if (shown) wait = Math.min(wait, 1.2); else if (d < NEAR && !told) wait = Math.min(wait, 2.5);
        if (wait < 0 && !(ran && d < NEAR)) { mode = 'dance'; t = 0; called = 0; for (const b of birds) b.walk = 0; }
      } else if (t > DANCE) { mode = 'graze'; wait = rand(14, 30); }
      if (mode === 'dance' && called < 2 && t > 3.3 + called * 1.3) { call('crane', birds[called].mesh.position, 0.75, 40); called++; }
      for (const b of birds) { b.roll = b.pitch = 0; if (mode === 'dance') dance(b, dt, shown); else { b.h = 0; graze(b, dt, eyeing, shown); } }
      callT -= dt; if (callT < 0) { callT = rand(28, 60); if (d > 45 && mode === 'graze') call('crane', birds[0].mesh.position, 0.6, 70); } // the call from beyond the lake
    }
    for (const b of birds) write(b, dt);
    // watching: the eyes narrow on the dance, and the card is found
    let gaze = 0;
    if (me && g?.player && mode === 'dance' && d < NEAR + 10) {
      g.engine.camera.getWorldDirection(look); tan.set((birds[0].x + birds[1].x) / 2 - eye.x, 0, (birds[0].z + birds[1].z) / 2 - eye.z).normalize(); look.y = 0; look.normalize();
      if (look.dot(tan) > 0.975) { gaze = smooth(4, 16, d); if ((seen += dt) > 6 && !told) { told = true; g.discover('kytalyk'); setTimeout(() => g.ui.murmur(BELIEF, 7000), 2800); } }
    }
    if (g?.player) g.player.gazeTo = gaze;
  });
  return { birds, spots: SPOTS, come: () => { due = true; }, go: (m) => { if (m === 'fly') away(); else { mode = m; t = 0; called = 0; } }, get mode() { return mode; }, at: () => [birds[0].x, birds[0].z] };
}
