// The phone tier's GPU-compressed textures (tools/tex-astc.mjs): an eighth of the memory of the same image as RGBA.
// Where the GPU takes ASTC (every iPhone, Android since ~2016) the 256 step loads `<name>@256.astc` and the 512 step
// `<name>.astc` instead of the WebP; elsewhere, or if it fails, the WebP. `?noastc`: off (A/B).
import { RGBA_ASTC_4x4_Format, RGBA_ASTC_6x6_Format, RGBA_ASTC_8x8_Format } from 'three/webgpu';
import LIST from '../data/tex-astc.json';
import { versioned } from './assetv.js';
import { TIER } from '../engine/tier.js';
import { urlFlag } from '../util.js';

const FORMATS = { 4: RGBA_ASTC_4x4_Format, 6: RGBA_ASTC_6x6_Format, 8: RGBA_ASTC_8x8_Format };

// the compressed file of the texture at `url` for a load at `max`, or null
export function astcURL(url, max, renderer) {
  const rel = url.match(/assets\/tex\/(.+\.webp)$/)?.[1];
  if (max > 512 || !LIST[rel] || !takesAstc(renderer) || (max > 256 && LIST[rel] <= 256)) return null; // (arm.webp ships compressed at 256 alone: phones never draw it larger)
  return versioned(url.replace(/\.webp$/, max > 256 ? '.astc' : '@256.astc'));
}
export const takesAstc = (renderer) => TIER.name === 'mobile' && !!renderer?.hasFeature('texture-compression-astc') && !urlFlag('noastc');

export async function loadAstc(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  const [block, width, height, n] = new Uint32Array(buf, 0, 4), mipmaps = [];
  for (let m = 0, at = 16, w = width, h = height; m < n; m++, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) {
    const size = Math.ceil(w / block) * Math.ceil(h / block) * 16;
    mipmaps.push({ data: new Uint8Array(buf, at, size), width: w, height: h });
    at += size;
  }
  return { width, height, format: FORMATS[block], mipmaps };
}

// `t` becomes a compressed texture (its GPU texture dropped by the caller first: a rebind, no new shader)
export function useAstc(t, a) {
  t.isCompressedTexture = true; t.generateMipmaps = false;
  t.format = a.format; t.mipmaps = a.mipmaps;
}
