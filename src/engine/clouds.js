// The clouds: fair-weather cumulus ray-marched into a panorama (azimuth × elevation), a strip of columns a frame, so
// a sky pixel only reads textures. Two panoramas: one is shown while the other is drawn, then they cross-fade; between
// redraws the shown one drifts by reprojection through the clouds' mean height (wind and the walker's own steps).
// Where the clouds stand comes from sky.js `cloudField`, as the shadows on the ground do.
import * as THREE from 'three/webgpu';
import {
  Fn, If, Loop, Break, float, vec2, vec3, vec4, clamp, dot, exp, max, mix, normalize, pow, smoothstep, uniform, uv, texture, texture3D,
  sin, cos, atan, sqrt, asin, hash, screenCoordinate, mx_noise_float,
} from 'three/tsl';
import { cloudField, cloudCover, cloudClock, CLOUD_Y, WIND_V } from './sky.js';
import { work } from '../load/workers.js';
import { billows, BILLOWS } from './billows.js';
import { KEYART } from '../util.js';

const THICK = 900;                     // tallest cumulus, m
const MEAN = CLOUD_Y + 300;            // the height the drift is reprojected through
const SPAN = 49152, FIELD = 512;       // the coarse field read by the march: metres across, texels
const SIZE = { high: [4096, 768, 84], medium: [2560, 480, 50], low: [2048, 384, 36], mobile: [1536, 320, 34], verylow: [1280, 256, 26] }; // width, height, steps
const STRIPS = 144;                    // frames a redraw takes
const HOLD = 14, FADE = 5;             // s between redraws, s of the cross-fade
const HURRY = { strips: 36, phone: 64, hold: 0, fade: 0.55 }; // the same while the time-lapse runs (engine.pass > 1); a phone's strips are thinner

// The billows' volume: blank until the worker's texels are in; `then` runs once they are.
function billowVolume(then) {
  const N = BILLOWS, t = new THREE.Data3DTexture(new Uint8Array(N * N * N), N, N, N);
  t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1; t.needsUpdate = true;
  work('billows', {}, billows).then((d) => { t.image.data = d; t.needsUpdate = true; then(); });
  return t;
}

export function makeClouds(engine) {
  const [W, H, STEPS] = SIZE[engine.tier] || SIZE.medium;
  let last = null; // the last whole draw, repeated once the noise is in
  const vol = billowVolume(() => { if (KEYART) engine.setSun(engine.sunElev, engine.sunAz); else if (last) api.draw(...last); });
  const target = (w, h, wrapS) => {
    const rt = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    rt.texture.wrapS = wrapS; rt.texture.wrapT = THREE.ClampToEdgeWrapping;
    return rt;
  };
  const pano = [target(W, H, THREE.RepeatWrapping), target(W, H, THREE.RepeatWrapping)];
  const field = target(FIELD, FIELD, THREE.ClampToEdgeWrapping);
  // each panorama's drift since it was drawn (m on the cloud plane), and how far the second covers the first
  const drift = [uniform(new THREE.Vector2()), uniform(new THREE.Vector2())], blend = uniform(0), rise = uniform(MEAN - 100);
  // the redraw's own eye, clock and light (fixed while its strips are drawn)
  const U = {
    eye: uniform(new THREE.Vector3()), clock: uniform(0), sun: uniform(new THREE.Vector3(0, 1, 0)), light: uniform(new THREE.Color()),
    top: uniform(new THREE.Color()), low: uniform(new THREE.Color()), ground: uniform(new THREE.Color()),
  };

  const fieldMat = new THREE.NodeMaterial();
  fieldMat.toneMapped = false;
  fieldMat.fragmentNode = Fn(() => {
    const p = U.eye.xz.add(uv().sub(0.5).mul(SPAN));
    return vec4(cloudField(p, U.clock, false), 0, 0, 1);
  })();

  // thickness 0–1 of the cloud standing over a point of the plane
  const column = (xz) => {
    const q = xz.sub(U.eye.xz).div(SPAN).add(0.5);
    return smoothstep(cloudCover.sub(0.12), cloudCover.add(0.5), texture(field.texture, q).level(0).r);
  };
  const drifted = (p) => p.add(vec3(WIND_V.x, 0, WIND_V.y).mul(U.clock));
  // density at a point: billows (round cells of ~700, 260 and 90 m) standing out of a level that rises towards a
  // cloud's top and rim, so its crown is heaped and its base flat
  const density = Fn(([p, fine]) => {
    const h = p.y.sub(CLOUD_Y).div(THICK).toVar();
    const T = column(p.xz).toVar();
    const d = float(0).toVar();
    If(T.greaterThan(h.mul(0.8)), () => {
      const q = drifted(p).toVar();
      const v = texture3D(vol, q.div(2800)).level(0).r.mul(0.62).add(texture3D(vol, q.div(1050).add(vec3(0.37, 0.11, 0.73))).level(0).r.mul(0.38)).toVar();
      const level = mix(0.88, 0.2, T).add(h.mul(h.mul(0.75).add(0.35)));
      const e = v.sub(level).toVar();
      If(fine.greaterThan(0.5).and(e.greaterThan(0)), () => { e.subAssign(float(1).sub(texture3D(vol, q.div(330).add(vec3(0.7, 0.3, 0.1))).level(0).r).mul(0.12)); });
      d.assign(clamp(e.mul(7), 0, 1).mul(smoothstep(0, 0.05, h)));
    });
    return d;
  });

  const SIGMA = 0.021; // extinction, 1/m
  const mat = new THREE.NodeMaterial();
  mat.toneMapped = false;
  mat.fragmentNode = Fn(() => {
    const phi = uv().x.sub(0.5).mul(2 * Math.PI), el = uv().y.mul(uv().y).mul(Math.PI / 2);
    const dir = vec3(sin(phi).mul(cos(el)), sin(el), cos(phi).mul(cos(el)).negate()).toVar();
    const up = max(dir.y, 0.012).toVar();
    const cosG = dot(dir, U.sun);
    const t0 = float(CLOUD_Y).sub(U.eye.y).div(up), t1 = t0.add(float(THICK).div(up).min(7200));
    const dt = t1.sub(t0).div(STEPS).toVar();
    const t = t0.add(dt.mul(hash(screenCoordinate.x.add(screenCoordinate.y.mul(4099)))))
      .toVar();
    // light through the cloud: two lobes, forward (the silver lining) and back
    const hg = (g) => float((1 - g * g) / (4 * Math.PI)).div(pow(float(1 + g * g).sub(cosG.mul(2 * g)), 1.5));
    const phase = hg(0.76).mul(0.42).add(hg(-0.16).mul(0.58)).add(0.045).toVar();
    const col = vec3(0).toVar(), T = float(1).toVar(), far = float(0).toVar(), wsum = float(0).toVar();
    Loop(STEPS, () => {
      const p = U.eye.add(dir.mul(t)).toVar();
      const d = density(p, float(1)).toVar();
      If(d.greaterThan(0.004), () => {
        // towards the sun: five growing steps
        const od = float(0).toVar(), s = float(38).toVar(), at = float(0).toVar();
        Loop(5, () => {
          at.addAssign(s);
          od.addAssign(density(p.add(U.sun.mul(at)), float(0)).mul(s));
          s.mulAssign(1.75);
        });
        const h = p.y.sub(CLOUD_Y).div(THICK).clamp(0, 1);
        const tau = od.mul(SIGMA);
        // Beer's law, with the light scattered many times over (it goes deeper and evens out)
        const sun = exp(tau.negate()).mul(phase).add(exp(tau.mul(-0.22)).mul(0.052)).add(exp(tau.mul(-0.06)).mul(0.013));
        const amb = mix(U.ground.mul(0.9).add(U.low.mul(0.28)), U.top.mul(0.75).add(U.low.mul(0.42)), smoothstep(0, 0.75, h));
        const lit = U.light.mul(sun).mul(3.5).add(amb.mul(0.62));
        const a = float(1).sub(exp(d.mul(dt).mul(-SIGMA)));
        col.addAssign(lit.mul(a).mul(T));
        far.addAssign(t.mul(a).mul(T)); wsum.addAssign(a.mul(T));
        T.mulAssign(float(1).sub(a));
      });
      If(T.lessThan(0.01), () => { Break(); });
      t.addAssign(dt);
    });
    // far clouds sink into the haze
    const aerial = exp(far.div(wsum.max(1e-3)).mul(-1 / 21000));
    const low = smoothstep(0.012, 0.075, dir.y);
    const A = float(1).sub(T).mul(aerial).mul(low);
    const C = col.div(wsum.max(1e-3)).mul(A).toVar();
    // high thin ice cloud behind: torn veils here and there, open sky between; the air up there turns and folds, so
    // their threads bend, fan out and fray, none runs straight across the sky
    const q = U.eye.xz.add(dir.xz.mul(float(8200).div(up))).add(vec2(WIND_V.x, WIND_V.y).mul(U.clock.mul(2.2))).div(1000).toVar(); // km
    const n2 = (p, s) => mx_noise_float(vec3(p, s));
    const ice = float(0).toVar();
    // (only where it can show: up in the sky, not behind solid cloud, inside a torn patch)
    If(dir.y.greaterThan(0.1).and(A.lessThan(0.985)), () => {
      const patch = smoothstep(-0.3, 0.3, n2(q.mul(0.04), 11.5).add(n2(q.mul(0.11), 13.1).mul(0.4))).toVar();
      If(patch.greaterThan(0.004), () => {
        const big = vec2(n2(q.mul(0.055), 1.7), n2(q.mul(0.055), 8.3)).toVar();
        const eddy = vec2(n2(q.mul(0.19).add(big), 3.1), n2(q.mul(0.19).add(big), 5.9)).toVar();
        const w = q.add(big.mul(13)).add(eddy.mul(2)).toVar();
        // the threads' own course swings with the big folds
        const turn = big.x.mul(0.45).add(0.6), ct = cos(turn), st = sin(turn);
        const r = vec2(w.x.mul(ct).add(w.y.mul(st)), w.y.mul(ct).sub(w.x.mul(st))).toVar();
        const veil = n2(vec2(r.x.mul(0.1), r.y.mul(0.17)), 2.2).add(n2(vec2(r.x.mul(0.24), r.y.mul(0.5)), 4.4).mul(0.5));
        const fray = n2(vec2(r.x.mul(0.5), r.y.mul(1.5)).add(eddy.mul(1.5)), 6.6).mul(0.5).add(n2(vec2(r.x.mul(1.3), r.y.mul(3.2)).add(eddy.mul(3)), 9.9).mul(0.28));
        ice.assign(smoothstep(-0.12, 0.62, veil.add(fray.mul(smoothstep(-0.2, 0.5, veil).mul(0.7).add(0.15)))).mul(patch).mul(0.6).mul(smoothstep(0.1, 0.42, dir.y)));
      });
    });
    const iceC = U.light.mul(hg(0.6).mul(0.5).add(0.06)).add(U.top.mul(0.5));
    const rest = float(1).sub(A).mul(ice);
    return vec4(C.add(iceC.mul(rest)), A.add(rest));
  })();
  const fq = new THREE.QuadMesh(fieldMat), quad = new THREE.QuadMesh(mat);

  let steps = STRIPS, fadeT = FADE, next = null; // (`next`: the light the coming redraw is drawn in)
  let shown = 0, strip = -1, age = 0, fade = 0, snap = [null, null], pend = null;
  const begin = (cam) => {
    if (next) { U.sun.value.copy(next.L); U.light.value.copy(next.light); U.top.value.copy(next.top); U.low.value.copy(next.low); U.ground.value.copy(next.ground); next = null; }
    U.eye.value.copy(cam.position); U.clock.value = cloudClock.value;
    pend = { x: cam.position.x, z: cam.position.z, t: cloudClock.value };
  };
  const within = (r, rt, fn) => {
    const prev = r.getRenderTarget(), clear = r.autoClear;
    r.autoClear = false; r.setRenderTarget(rt);
    try { fn(); } finally { r.setRenderTarget(prev); r.autoClear = clear; }
  };
  const drawField = (r) => engine.did?.('clouds') || within(r, field, () => fq.render(r));
  const drawStrip = (r, rt, i, n) => {
    const x0 = Math.floor(W * i / n), x1 = Math.floor(W * (i + 1) / n);
    rt.scissor.set(x0, 0, x1 - x0, H); rt.scissorTest = true;
    within(r, rt, () => quad.render(r));
  };
  const place = (cam) => {
    rise.value = MEAN - cam.position.y;
    for (const k of [0, 1]) if (snap[k]) drift[k].value.set(cam.position.x - snap[k].x + WIND_V.x * (cloudClock.value - snap[k].t), cam.position.z - snap[k].z + WIND_V.y * (cloudClock.value - snap[k].t));
  };
  const toUV = (dir, k) => { // the direction this panorama saw it in
    const p = dir.xz.mul(rise.div(max(dir.y, 0.012))).add(drift[k]);
    const d = normalize(vec3(p.x, rise, p.y));
    return vec2(atan(d.x, d.z.negate()).div(2 * Math.PI).add(0.5), sqrt(asin(d.y.clamp(0, 1)).div(Math.PI / 2)));
  };

  const api = {
    // premultiplied cloud light and cover along `dir` (sky.js)
    node: (dir) => mix(texture(pano[0].texture, toUV(dir, 0)).level(0), texture(pano[1].texture, toUV(dir, 1)).level(0), blend),
    setLight(L, light, air, ground) { next = { L: L.clone(), light: light.clone(), top: air.zenith, low: air.horizon, ground: ground.clone() }; },
    // the whole panorama at once (loading, a new sun)
    draw(r, cam) {
      last = [r, cam];
      begin(cam); drawField(r);
      const back = 1 - shown;
      for (let i = 0; i < 24; i++) drawStrip(r, pano[back], i, 24);
      snap[back] = pend; shown = back; blend.value = back; strip = -1; age = 0; fade = 0;
      place(cam);
    },
    update(dt, r, cam) {
      if (!snap[shown]) return;
      if (fade > 0) {
        fade = Math.max(0, fade - dt / fadeT);
        const k = 1 - fade; blend.value = shown ? k : 1 - k;
      } else if (strip >= 0) {
        const back = 1 - shown;
        drawStrip(r, pano[back], strip, steps);
        if (++strip === steps) { fadeT = engine.pass > 1 ? HURRY.fade : FADE; snap[back] = pend; shown = back; strip = -1; age = 0; fade = 1; }
      } else if ((age += dt) > (engine.pass > 1 ? HURRY.hold : HOLD)) { steps = engine.pass > 1 ? (engine.phone ? HURRY.phone : HURRY.strips) : STRIPS; begin(cam); drawField(r); strip = 0; }
      place(cam);
    },
  };
  return api;
}
