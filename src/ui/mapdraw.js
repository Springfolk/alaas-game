// The journal map's drawing (docs/ui.md): the alaas from straight above as a map drawn and burnt on birch bark, from the terrain's own
// functions (relief shading and contour lines, the lake, the taiga, the trodden paths), north up. One square of the
// world at any resolution: the whole map baked once (tools/bake-map.mjs), its close tiles drawn on demand
// (src/ui/maptiles.js, in a worker). Pure: no DOM, no three.

// RGBA pixels (size × size) for the world square [x0, x0 + span] × [z0, z0 + span] (m); `M` = the whole map's extent
// ({ cx, cz, half }: its edge fades out onto the page).
export function drawMap(T, x0, z0, span, size, M) {
  const px = span / size; // m per pixel
  const G = (size >> 1) + 3, cell = 2 * px; // a grid at half the resolution, one cell over each edge
  const gx = x0 - cell, gz = z0 - cell;
  const hgt = new Float32Array(G * G), wat = new Float32Array(G * G), forest = new Float32Array(G * G), path = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x = gx + i * cell, z = gz + j * cell, h = T.height(x, z), k = j * G + i;
    hgt[k] = h;
    const w = T.water(x, z, h);
    wat[k] = w === null ? 0 : w - h;
    forest[k] = T.forest(x, z);
    path[k] = T.splat(x, z, h)[2];
  }
  const at = (a, u, v) => { // bilinear
    const x = Math.min(G - 1.001, Math.max(0, u)), y = Math.min(G - 1.001, Math.max(0, v)), i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * G + i;
    return (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + G] * (1 - fx) + a[k + G + 1] * fx) * fy;
  };
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = sm(0, 1, x - i), b = sm(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
  const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.1 + 5, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3 + 9) * 0.2;
  const d = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / 2 + 1, v = (y + 0.5) / 2 + 1; // (pixel centre on the grid)
    const h = at(hgt, u, v), w = at(wat, u, v), f = at(forest, u, v), p = at(path, u, v);
    const dx = (at(hgt, u + 1, v) - at(hgt, u - 1, v)) / (2 * cell), dz = (at(hgt, u, v + 1) - at(hgt, u, v - 1)) / (2 * cell);
    const shade = Math.min(1.07, Math.max(0.66, 1 + (-dx - dz) * 1.5)); // lit from the north-west; never past the bark's own colour
    const wx = x0 + (x + 0.5) * px, wz = z0 + (y + 0.5) * px;
    // the meadow: a thin green wash on the bark, bare up the slope; the bark's own lines along it
    const up = sm(91.5, 100, h), wash = fbm(wx * 0.021, wz * 0.021), line = fbm(wx * 0.012, wz * 0.9);
    let r = mix(216, 232, up), g = mix(186, 197, up), b = mix(130, 151, up);
    { const k = (wash - 0.5) * 22 + (line - 0.5) * 14; r += k; g += k * 0.9; b += k * 0.7; }
    // trodden earth
    const pk = sm(0.45, 0.75, p) * 0.75;
    r = mix(r, 172, pk); g = mix(g, 118, pk); b = mix(b, 70, pk);
    // taiga: darker, with the grain of tree crowns
    if (f > 0.02) {
      const cu = wx / 3.2, cv = wz / 3.2, ci = Math.floor(cu), cj = Math.floor(cv), edge = px / 3.2; // crowns ~3 m apart
      let dot = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { // each cell's crown, off its centre, of its own size
        const I = ci + a, J = cj + b;
        if (hash(I, J) >= f * 0.9) continue;
        const ox = I + 0.5 + (hash(I + 17.3, J) - 0.5) * 0.5, oz = J + 0.5 + (hash(I, J + 9.1) - 0.5) * 0.5, rr = 0.3 + hash(I + 3.7, J + 5.3) * 0.18;
        dot = Math.max(dot, 1 - sm(rr - edge, rr, Math.hypot(cu - ox, cv - oz)));
      }
      const t = sm(0.05, 0.6, f);
      const s = (wash - 0.5) * 26;
      r = mix(r, 176 + s - dot * 52, t); g = mix(g, 150 + s - dot * 46, t); b = mix(b, 98 + s * 0.7 - dot * 32, t);
    }
    r *= shade; g *= shade; b *= shade;
    // contour lines every metre (every fifth stronger), thinning out where the ground is level; about a pixel
    // wide at the whole map's scale, finer in metres as the picture gets closer
    const grad = Math.hypot(dx, dz) * px;
    if (grad > 0.004 * px / 0.4 && w <= 0) {
      const fr = Math.abs(((h % 1) + 1) % 1 - 0.5), dist = (0.5 - fr) / grad; // px from the nearest line
      const major = Math.abs(Math.round(h) % 5) === 0;
      const a = Math.max(0, 1 - dist / (major ? 1.1 : 0.7)) * (major ? 0.34 : 0.2);
      r = mix(r, 88, a); g = mix(g, 52, a); b = mix(b, 24, a);
    }
    // the lake: a pale shallows, deeper blue outward, a burnt shoreline
    if (w > 0) {
      const deep = sm(0, 1.6, w);
      const s = (wash - 0.5) * 24 + (line - 0.5) * 14;
      r = mix(168, 92, deep) + s; g = mix(186, 134, deep) + s; b = mix(170, 146, deep) + s;
      const edge = 1 - sm(0, 0.06, w);
      r = mix(r, 84, edge); g = mix(g, 60, edge); b = mix(b, 40, edge);
    } else if (w > -0.25 && at(wat, u, v) === 0 && h < 90.6 + 0.35) { r = mix(r, 236, 0.4); g = mix(g, 212, 0.4); b = mix(b, 164, 0.4); } // the wet shore
    // towards the map's edge the wash runs out, unevenly, and the page shows
    const e = Math.max(Math.abs((wx - M.cx) / M.half), Math.abs((wz - M.cz) / M.half)), vg = sm(0.84, 0.97, e + (wash - 0.5) * 0.16);
    const k = (y * size + x) * 4;
    d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255 * (1 - vg);
  }
  return d;
}
