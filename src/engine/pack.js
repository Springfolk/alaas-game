// Normals, colours and other 0–1 vertex data go to the GPU as 8 bits a channel (4 bytes a vertex, not 12): done to a
// geometry just before its first render object, as the format is part of the shader's key. Skipped: data rewritten in
// play (DynamicDrawUsage), values outside the range. ?floatverts: off (A/B).
import * as THREE from 'three/webgpu';
import { urlFlag } from '../util.js';

const NAMES = { normal: Int8Array, color: Uint8Array, grime: Uint8Array };
const packed = new WeakMap(); // attribute → its packed one, or itself (geometries share attributes)
const seen = new WeakSet();

function pack(a, T) {
  if (a.itemSize < 3 || a.usage !== THREE.StaticDrawUsage || !(a.array instanceof Float32Array) || !a.count
    || a.isInstancedBufferAttribute || a.isInterleavedBufferAttribute || a.isStorageBufferAttribute) return a;
  const src = a.array, s = a.itemSize, max = T === Int8Array ? 127 : 255, lo = T === Int8Array ? -1.001 : -1e-4;
  if (src.length < a.count * s) return a;
  for (let i = 0; i < src.length; i++) if (!(src[i] >= lo && src[i] <= 1.001)) return a;
  const out = new T(a.count * 4), least = T === Int8Array ? -1 : 0;
  for (let i = 0; i < a.count; i++) for (let c = 0; c < s; c++) out[i * 4 + c] = Math.round(Math.min(1, Math.max(least, src[i * s + c])) * max);
  const p = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(out, 4), s, 0, true);
  p.name = a.name; p.packed = true;
  return p;
}

export function packGeometry(g) {
  if (!g?.attributes || seen.has(g)) return;
  seen.add(g);
  for (const [name, T] of Object.entries(NAMES)) {
    const a = g.attributes[name];
    if (!a) continue;
    if (!packed.has(a)) packed.set(a, pack(a, T));
    if (packed.get(a) !== a) g.attributes[name] = packed.get(a);
  }
}

export function packOnFirstDraw(renderer) {
  if (urlFlag('floatverts')) return;
  const objects = renderer._objects, make = objects.createRenderObject; // three r186 internals: recheck on upgrade
  objects.createRenderObject = function (...args) { packGeometry(args.find((x) => x?.isObject3D && x.geometry)?.geometry); return make.apply(this, args); };
}
