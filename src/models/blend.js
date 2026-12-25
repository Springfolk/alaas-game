// Parts modelled in Blender (tools/blend/*.py → blend/<file>.bin; docs/models.md). A model asks for its file and puts
// the parts into its buckets like any other geometry; with baked geometry (src/load/geocache.js) the merge comes from
// the pack and the file is never fetched.
import * as THREE from 'three/webgpu';
import { bucketReplay } from '../load/geocache.js';

const URLS = import.meta.glob('./blend/*.bin', { query: '?url', import: 'default', eager: true });
const EMPTY = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) }); // (`then`: it is awaited)
const loads = new Map();

// → { name: () => a fresh BufferGeometry (position, normal, colour, uv in metres off the widest side) }
export async function blendParts(file) {
  if (bucketReplay()) return EMPTY;
  if (!loads.has(file)) loads.set(file, fetch(URLS[`./blend/${file}.bin`]).then((r) => r.body.pipeThrough(new DecompressionStream('deflate-raw'))).then((s) => new Response(s).arrayBuffer()).then(read));
  return loads.get(file);
}

function read(buf) {
  const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), out = {};
  for (const [name, { at, n, tris, s, c }] of Object.entries(head)) {
    const o = 4 + hl + at, q = new Int16Array(buf, o, n * 3), nr = new Int8Array(buf, o + n * 6, n * 3), cl = new Uint8Array(buf, o + n * 9, n * 3), idx = new Uint32Array(buf, o + n * 12 + (-(n * 12) & 3), tris * 3);
    out[name] = () => {
      const m = tris * 3, P = new Float32Array(m * 3), N = new Float32Array(m * 3), C = new Float32Array(m * 3), U = new Float32Array(m * 2);
      for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) { const v = idx[i] * 3 + k; P[i * 3 + k] = q[v] * s + c[k]; N[i * 3 + k] = nr[v] / 127; C[i * 3 + k] = cl[v] / 80; }
      for (let t = 0; t < m; t += 3) { // flat on the side the triangle faces most
        const w = [0, 1, 2].map((k) => Math.abs(N[t * 3 + k] + N[t * 3 + 3 + k] + N[t * 3 + 6 + k])), a = w.indexOf(Math.max(...w)), [u, v] = a === 0 ? [2, 1] : a === 1 ? [0, 2] : [0, 1];
        for (let i = t; i < t + 3; i++) { U[i * 2] = P[i * 3 + u]; U[i * 2 + 1] = P[i * 3 + v]; }
      }
      const g = new THREE.BufferGeometry();
      for (const [k, a, z] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, z));
      return g;
    };
  }
  return out;
}
