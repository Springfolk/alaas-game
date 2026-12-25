// Sky: the Preetham/Perez clear-sky model (measured luminance and colour distribution, in absolute units
// matched to the sun) under fair-weather cumulus 1.8 km up (clouds.js). The cloud field is shared with
// the sun's cloud shadows (cloudField), so every cloud in the sky throws the shadow drifting over the alaas.
// Below the horizon the dome shows sunlit ground, so the environment map lights walls from below with
// grass-green bounce instead of more blue sky.
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec2, vec3, vec4, acos, clamp, dot, exp, max, mix, normalize, smoothstep, positionWorld, cameraPosition,
  mx_noise_float, uniform, mat3,
} from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';

export const CLOUD_Y = 1800;                  // cloud base height, metres
export const WIND_V = { x: 4.2, y: 3.1 };     // m/s the field's own coordinates run on: the clouds drift the other way
export const cloudClock = uniform(0);         // s, kept by the engine
export const cloudCover = uniform(0.27);      // noise threshold: lower = more sky covered
const TURBIDITY = 1.9;                 // dry, clean continental summer air
const KCD = 1 / 18;                           // scene radiance per kcd/m² (sun intensity 5 ≈ 90 klux direct)
// Preetham's chromaticities land slightly magenta in sRGB; this white balance gives a blue-white horizon
const WB = uniform(new THREE.Vector3(0.88, 1, 0.93));
// a low sun: Preetham turns olive; the air there is rose and lilac instead
const WB_DAY = new THREE.Vector3(0.88, 1, 0.93), WB_LOW = new THREE.Vector3(1.0, 0.9, 1.1), WB_NIGHT = new THREE.Vector3(0.86, 0.86, 1.32);
// what lights thin airborne things that no lamp shader reaches (smoke, steam): the sun and the sky, as radiance off white
export const airSun = uniform(new THREE.Color()), airSky = uniform(new THREE.Color()), airDir = uniform(new THREE.Vector3(0, 1, 0));
const GROUND_ALBEDO = new THREE.Color(0.075, 0.095, 0.045); // meadow + forest seen from afar

// Cloud cover noise at a point of the cloud plane (metres) at time `t`: the clouds and their shadows alike.
export const cloudField = (p, t = cloudClock, fine = true) => {
  const q = p.add(vec2(WIND_V.x, WIND_V.y).mul(t));
  const f = mx_noise_float(q.mul(0.00074)).add(mx_noise_float(q.mul(0.0021)).mul(0.42)).add(mx_noise_float(q.mul(0.00016).add(3.7)).mul(0.5)); // the last: open sky and cloudier stretches
  return fine ? f.add(mx_noise_float(q.mul(0.0062)).mul(0.2)) : f;
};

// ---- Perez distribution with Preetham's turbidity fits (CPU side: coefficients per sun position) ----
const perez = (T) => ({
  A: [0.1787 * T - 1.463, -0.0193 * T - 0.2592, -0.0167 * T - 0.2608],
  B: [-0.3554 * T + 0.4275, -0.0665 * T + 0.0008, -0.095 * T + 0.0092],
  C: [-0.0227 * T + 5.3251, -0.0004 * T + 0.2125, -0.0079 * T + 0.2102],
  D: [0.1206 * T - 2.5771, -0.0641 * T - 0.8989, -0.0441 * T - 1.6537],
  E: [-0.067 * T + 0.3703, -0.0033 * T + 0.0452, -0.0109 * T + 0.0529],
});
const F = (c, i, cosT, g) => (1 + c.A[i] * Math.exp(c.B[i] / Math.max(cosT, 0.01))) * (1 + c.C[i] * Math.exp(c.D[i] * g) + c.E[i] * Math.cos(g) ** 2);
function zenith(T, ts) {
  const chi = (4 / 9 - T / 120) * (Math.PI - 2 * ts);
  const Y = Math.max(0.05, (4.0453 * T - 4.971) * Math.tan(chi) - 0.2155 * T + 2.4192);
  const t2 = ts * ts, t3 = t2 * ts;
  const x = T * T * (0.00166 * t3 - 0.00375 * t2 + 0.00209 * ts) + T * (-0.02903 * t3 + 0.06377 * t2 - 0.03202 * ts + 0.00394) + (0.11693 * t3 - 0.21196 * t2 + 0.06052 * ts + 0.25886);
  const y = T * T * (0.00275 * t3 - 0.0061 * t2 + 0.00317 * ts) + T * (-0.04214 * t3 + 0.0897 * t2 - 0.04153 * ts + 0.00516) + (0.15346 * t3 - 0.26756 * t2 + 0.0667 * ts + 0.26688);
  return [Y * KCD, x, y];
}
const xyYtoRGB = (Y, x, y) => {
  const X = (x / y) * Y, Z = ((1 - x - y) / y) * Y;
  return new THREE.Color().setRGB(WB.value.x * Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z), WB.value.y * Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z), WB.value.z * Math.max(0, 0.0557 * X - 0.204 * Y + 1.057 * Z), THREE.LinearSRGBColorSpace);
};

export function makeSky(engine) {
  const sky = new SkyMesh();
  sky.scale.setScalar(5500);
  sky.cloudCoverage.value = 0; // SkyMesh's own clouds and atmosphere are replaced below
  const P = sky.perez = { A: uniform(new THREE.Vector3()), B: uniform(new THREE.Vector3()), C: uniform(new THREE.Vector3()), D: uniform(new THREE.Vector3()), E: uniform(new THREE.Vector3()), zen: uniform(new THREE.Vector3()) };
  sky.ground = uniform(new THREE.Color());
  sky.horizon = uniform(new THREE.Color());
  const sunRadiance = engine.sunColor; // sun colour × intensity (kept by Engine.setSun)
  const toRGB = mat3(vec3(3.2406, -0.9689, 0.0557), vec3(-1.5372, 1.8758, -0.204), vec3(-0.4986, 0.0415, 1.057));

  sky.material.colorNode = Fn(() => {
    const L = normalize(sky.sunPosition);
    const dir = normalize(positionWorld.sub(cameraPosition));
    const up = max(dir.y, 0.01);
    const cosG = dot(dir, L).toVar();
    const g = acos(clamp(cosG, -1, 1));
    // Perez: (1 + A e^(B/cosθ)) (1 + C e^(Dγ) + E cos²γ), for Y, x, y at once; zen = zenith xyY / F(0, θs)
    const f = vec3(1).add(P.A.mul(exp(P.B.div(up)))).mul(vec3(1).add(P.C.mul(exp(P.D.mul(g)))).add(P.E.mul(cosG.mul(cosG))));
    const xyY = f.mul(P.zen);
    const Y = xyY.x, x = xyY.y, y = xyY.z;
    const air = toRGB.mul(vec3(x.div(y).mul(Y), Y, float(1).sub(x).sub(y).div(y).mul(Y))).max(0).mul(WB).toVar();
    // the sun disc (~0.53°), hidden in the env-map capture
    const disc = smoothstep(0.99996, 0.999975, cosG).mul(sky.showSunDisc);
    const col = air.add(sunRadiance.mul(2600).mul(disc)).toVar();

    const c = engine.clouds.node(dir).toVar();
    col.assign(col.mul(float(1).sub(c.a)).add(c.rgb));
    // below the horizon: sunlit ground, blending through the haze band
    return vec4(mix(sky.ground, col, smoothstep(-0.06, 0.0, dir.y)), 1);
  })();
  return sky;
}

// Called by Engine.setSun: Perez coefficients for this sun, and the colours the haze and ground take.
// Returns sky radiance 2° above the horizon at 90° from the sun (horizon) and towards it (towardSun).
export function updateSky(sky, L, sunRadiance) {
  const ts = Math.acos(Math.min(1, Math.max(-1, L.y))), elev = 90 - THREE.MathUtils.radToDeg(ts);
  WB.value.lerpVectors(WB_LOW, WB_DAY, THREE.MathUtils.smoothstep(elev, 6, 26));
  if (elev < 6) WB.value.lerp(WB_NIGHT, 1 - THREE.MathUtils.smoothstep(elev, 1, 6));
  const c = perez(TURBIDITY), z = zenith(TURBIDITY, ts);
  const P = sky.perez;
  for (const k of ['A', 'B', 'C', 'D', 'E']) P[k].value.set(...c[k]);
  P.zen.value.set(z[0] / F(c, 0, 1, ts), z[1] / F(c, 1, 1, ts), z[2] / F(c, 2, 1, ts));
  const at = (d) => {
    const g = Math.acos(Math.min(1, Math.max(-1, d.dot(L))));
    return xyYtoRGB(z[0] * F(c, 0, d.y, g) / F(c, 0, 1, ts), z[1] * F(c, 1, d.y, g) / F(c, 1, 1, ts), z[2] * F(c, 2, d.y, g) / F(c, 2, 1, ts));
  };
  const h = new THREE.Vector3(L.x, 0, L.z).normalize();
  const e = Math.sin(THREE.MathUtils.degToRad(2)), ce = Math.cos(THREE.MathUtils.degToRad(2));
  const horizon = at(new THREE.Vector3(-h.z * ce, e, h.x * ce));
  const towardSun = at(new THREE.Vector3(h.x * ce, e, h.z * ce));
  const zen = at(new THREE.Vector3(0, 1, 0));
  // ground: albedo × (sun + sky irradiance) / π; sky irradiance ≈ π × (zenith + horizon) / 2
  const irr = sunRadiance.clone().multiplyScalar(Math.max(L.y, 0)).add(zen.clone().add(horizon).multiplyScalar(Math.PI / 2));
  sky.ground.value.copy(irr.multiply(GROUND_ALBEDO).multiplyScalar(1 / Math.PI));
  sky.horizon.value.copy(horizon);
  airDir.value.copy(L);
  airSun.value.copy(sunRadiance).multiplyScalar(1 / Math.PI);
  airSky.value.copy(zen).add(horizon).multiplyScalar(0.5);
  return { horizon, towardSun, zenith: zen };
}
