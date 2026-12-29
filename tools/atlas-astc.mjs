// The impostor atlases for phones, GPU-compressed (ASTC 6×6, alpha kept): the forest's at half size, the homestead's whole.
// File as tex-astc.mjs's; meta.json notes the key it was made for (`astc`). Rerun after bake-impostors.mjs.
// Usage: ASTCENC=<path to Arm's astcenc> node tools/atlas-astc.mjs
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { deflateRawSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = new URL('../public/assets/impostors/', import.meta.url).pathname, astcenc = process.env.ASTCENC || 'astcenc';
const meta = JSON.parse(readFileSync(dir + 'meta.json', 'utf8')), tmp = mkdtempSync(join(tmpdir(), 'atlas-')), B = 6;
for (const [name, m] of Object.entries(meta)) {
  for (const k of ['albedo', 'normal']) {
    const s = name === 'forest' ? 0.5 : 1, W = Math.round(m.width * s / B) * B, H = Math.round(m.height * s / B) * B, mips = [];
    for (let x = W, y = H; ; x = Math.max(1, x >> 1), y = Math.max(1, y >> 1)) {
      const png = join(tmp, `${name}-${k}-${mips.length}.png`), out = png.replace('.png', '.astc');
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}${name}-${k}.webp`, '-vf', `format=rgba,scale=${x}:${y}:flags=area`, png]);
      execFileSync(astcenc, ['-cl', png, out, `${B}x${B}`, '-thorough', '-silent']);
      mips.push(readFileSync(out).subarray(16));
      if (x === 1 && y === 1) break;
    }
    const raw = Buffer.concat([Buffer.from(new Uint32Array([B, W, H, mips.length]).buffer), ...mips]), z = deflateRawSync(raw, { level: 9 });
    writeFileSync(`${dir}${name}-${k}.astc`, z);
    console.log(`${name}-${k} ${W}×${H}  file ${(z.length / 1e6).toFixed(2)} MB, on the GPU ${(raw.length / 1e6).toFixed(2)} MB`);
  }
  m.astc = m.key;
}
rmSync(tmp, { recursive: true });
writeFileSync(dir + 'meta.json', JSON.stringify(meta, null, 2) + '\n');
