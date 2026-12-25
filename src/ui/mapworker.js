// The journal map's close tiles (src/ui/maptiles.js): one square of the world drawn (src/ui/mapdraw.js), sent back as a bitmap.
import { Terrain } from '../world/terrain.js';
import { drawMap } from './mapdraw.js';

const T = new Terrain();
onmessage = async ({ data: m }) => {
  if (m.pads) { T.pads = m.pads; return; }
  const { key, x0, z0, span, size, M } = m;
  try {
    const pic = await createImageBitmap(new ImageData(drawMap(T, x0, z0, span, size, M), size));
    postMessage({ key, pic }, [pic]);
  } catch { postMessage({ key, pic: null }); } // (src/ui/maptiles.js leaves that square to the baked picture)
};
