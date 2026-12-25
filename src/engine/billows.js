// The clouds' noise volume (src/engine/clouds.js), made in a load worker (src/load/worker.js).
import { mulberry32 } from '../util.js';

export const BILLOWS = 48; // texels a side
// Tileable cellular (Worley) noise, three octaves summed: 1 at cell centres, 0 in the gaps
export function billows() {
  const N = BILLOWS, d = new Uint8Array(N * N * N), rnd = mulberry32(4242);
  const sum = new Float32Array(N * N * N);
  for (const [cells, w] of [[4, 0.55], [8, 0.29], [16, 0.16]]) {
    const pts = new Float32Array(cells ** 3 * 3).map(() => rnd()), s = N / cells;
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const fx = (x + 0.5) / s, fy = (y + 0.5) / s, fz = (z + 0.5) / s, cx = Math.floor(fx), cy = Math.floor(fy), cz = Math.floor(fz);
      let best = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
        const X = cx + a, Y = cy + b, Z = cz + c, k = ((X + cells) % cells + ((Y + cells) % cells) * cells + ((Z + cells) % cells) * cells * cells) * 3;
        const dx = X + pts[k] - fx, dy = Y + pts[k + 1] - fy, dz = Z + pts[k + 2] - fz, q = dx * dx + dy * dy + dz * dz;
        if (q < best) best = q;
      }
      sum[i] += w * Math.max(0, 1 - Math.sqrt(best));
    }
  }
  for (let i = 0; i < d.length; i++) d[i] = Math.min(255, sum[i] * 290);
  return d;
}
