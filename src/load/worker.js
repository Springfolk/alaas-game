// Load-time worker: pure-CPU generation off the main thread. Messages { id, type, ...args } → { id, result }
// (typed arrays and bitmaps transferred). Types: 'ground' (grid samples), 'pack' (a ground splat set's texels),
// 'field' / 'mask' (grass.js's meadow field and homestead mask texels), 'scatter' (the taiga's trees), 'geo' (a pack), 'bitmap' (a texture image),
// 'billows' (the clouds' noise), 'simplify' (a shadow proxy's triangles), 'settle' (meshes onto the drawn ground: src/world/settle-data.js).
import { Terrain } from '../world/terrain.js';
import { groundSamples, packSet } from '../world/ground-data.js';
import { fieldTexels, maskTexels } from '../nature/grass/field.js';
import { scatterTrees } from '../nature/trees/scatter.js';
import { fetchPack } from './geocodec.js';
import { loadBitmap } from './bitmap.js';
import { simplifyShadow } from './simplify.js';
import { settleMeshes } from '../world/settle-data.js';
import { billows } from '../engine/billows.js';

const buffers = (o, out = []) => {
  if (ArrayBuffer.isView(o)) out.push(o.buffer);
  else if (typeof ImageBitmap !== 'undefined' && o instanceof ImageBitmap) out.push(o);
  else if (o && typeof o === 'object') for (const v of Object.values(o)) buffers(v, out);
  return out;
};
const terrain = (pads) => Object.assign(new Terrain(), { pads });

const JOBS = {
  ground: ({ pads, sizes }) => sizes.map((N) => groundSamples(terrain(pads), N)),
  pack: ({ base, max }) => packSet(base, max),
  field: ({ pads, spots }) => fieldTexels(terrain(pads), spots),
  mask: ({ R, G, spots, mask }) => maskTexels(R, G, spots, mask),
  scatter: ({ pads, ...args }) => scatterTrees(terrain(pads), args),
  geo: ({ url }) => fetchPack(url), // a baked geometry pack (src/load/geocache.js)
  bitmap: ({ url, max, flip }) => loadBitmap(url, max, 3, flip), // a texture image (src/load/bitmap.js)
  simplify: (args) => simplifyShadow(args), // a shadow proxy (src/load/simplify.js)
  billows: () => billows(), // the clouds' noise volume (src/engine/billows.js)
  settle: (args) => ({ meshes: settleMeshes(args), pos: args.meshes.map((m) => m.pos) }), // moved positions back (src/world/settle.js)
};

self.onmessage = async ({ data: { id, type, assetV, ...args } }) => {
  if (assetV !== undefined) { self.__ASSET_V__ = assetV; return; } // workers.js, before any job
  try {
    const result = await JOBS[type](args);
    self.postMessage({ id, result }, [...new Set(buffers(result))]);
  } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
};
