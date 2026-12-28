// The phone tier's textures, GPU-compressed (ASTC): every colour and normal map ships as `<name>.astc` (512) and
// `<name>@256.astc` (the first pass of a load), each arm map at 256 alone (src/load/astc.js reads it; src/data/tex-astc.json lists them). 8×8 blocks where that is no further from
// the original than the WebP of that size, else 6×6 (4×4 if that falls short too). Rows bottom up, as bitmap.js decodes. File: deflated
// [u32 block, width, height, mips] + each mip's blocks. Rerun after tex-sizes.mjs.
// Usage: ASTCENC=<path to Arm's astcenc> node tools/tex-astc.mjs [set …]
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { deflateRawSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = promisify(execFile), astcenc = process.env.ASTCENC || 'astcenc';
const root = new URL('../public/assets/tex/', import.meta.url).pathname, list = new URL('../src/data/tex-astc.json', import.meta.url).pathname;
const only = process.argv.slice(2), tmp = mkdtempSync(join(tmpdir(), 'astc-'));
const ff = (...a) => run('ffmpeg', ['-v', 'error', '-y', ...a]);
const psnr = async (a, b, nor, E) => {
  const z = `scale=${E}:${E},format=rgb24${nor ? ',lutrgb=b=0' : ''}`;
  const { stderr } = await run('ffmpeg', ['-i', a, '-i', b, '-lavfi', `[0]${z}[a];[1]${z}[b];[a][b]psnr`, '-f', 'null', '-']);
  const v = stderr.match(/average:(inf|[\d.]+)/)[1];
  return v === 'inf' ? 99 : +v;
};

async function encode(src, id, nor, block, w, h) {
  const W = Math.round(w / block) * block, H = Math.round(h / block) * block, mips = [];
  for (let m = 0, x = W, y = H; ; m++, x = Math.max(1, x >> 1), y = Math.max(1, y >> 1)) {
    const png = join(tmp, `${id}-${block}-${m}.png`), out = png.replace('.png', '.astc');
    await ff('-i', src, '-vf', `vflip,scale=${x}:${y}:flags=area,format=rgb24`, png);
    await run(astcenc, [nor ? '-cl' : '-cs', png, out, `${block}x${block}`, '-thorough', '-silent', ...(nor ? ['-esw', 'rg01'] : [])]);
    mips.push(readFileSync(out).subarray(16));
    if (x === 1 && y === 1) break;
  }
  const back = join(tmp, `${id}-${block}-back.png`);
  await run(astcenc, [nor ? '-dl' : '-ds', join(tmp, `${id}-${block}-0.astc`), back, '-silent']);
  return { W, H, block, mips, back };
}

const done = existsSync(list) && only.length ? JSON.parse(readFileSync(list, 'utf8')) : {};
const jobs = readdirSync(root).filter((s) => !only.length || only.includes(s)).flatMap((s) => ['diff', 'nor', 'arm'].map((k) => [s, k])).filter(([s, k]) => existsSync(`${root}${s}/${k}.webp`)).flatMap(([s, k]) => (k === 'arm' ? [[s, k, 256]] : [[s, k, 256], [s, k, 512]]));
let was = 0, now = 0, gpu = 0;
async function one([set, k, E]) {
  const src = `${root}${set}/${k}.webp`, nor = k === 'nor', id = `${set}-${k}-${E}`;
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,pix_fmt', '-of', 'csv=p=0', src]);
  const [w0, h0, fmt] = stdout.trim().split(','), full = Math.max(w0, h0);
  if (full < 256) return;
  if (/yuva|rgba|argb/.test(fmt)) { // an alpha channel in use stays a WebP
    const { stderr } = await run('ffmpeg', ['-i', src, '-vf', 'alphaextract,signalstats,metadata=print', '-f', 'null', '-']);
    if (+stderr.match(/YMIN=(\d+)/)?.[1] < 250) { console.log(`${id}: alpha, skipped`); return; }
  }
  const s = Math.min(1, E / full), w = Math.round(w0 * s), h = Math.round(h0 * s);
  const webp = existsSync(`${root}${set}/${k}@${E}.webp`) ? `${root}${set}/${k}@${E}.webp` : src, ref = join(tmp, `${id}-ref.png`), flip = join(tmp, `${id}-flip.png`);
  await ff('-i', src, '-vf', `scale=${w}:${h}:flags=area,format=rgb24`, ref);
  await ff('-i', ref, '-vf', 'vflip', flip);
  const today = Math.min(await psnr(webp, ref, nor, E), 40);
  let a = await encode(src, id, nor, 8, w, h), q = await psnr(a.back, flip, nor, E);
  if (q < today) { a = await encode(src, id, nor, 6, w, h); q = await psnr(a.back, join(tmp, `${id}-6-0.png`), nor, E); }
  if (q < today - 1) { a = await encode(src, id, nor, 4, w, h); q = await psnr(a.back, flip, nor, E); }
  const raw = Buffer.concat([Buffer.from(new Uint32Array([a.block, a.W, a.H, a.mips.length]).buffer), ...a.mips]), z = deflateRawSync(raw, { level: 9 });
  writeFileSync(`${root}${set}/${k}${E === 256 ? '@256' : ''}.astc`, z);
  if (E === 512 || k === 'arm') done[`${set}/${k}.webp`] = k === 'arm' ? 256 : Math.max(a.W, a.H);
  was += readFileSync(webp).length; now += z.length; gpu += raw.length;
  console.log(`${id.padEnd(28)} ${a.block}×${a.block} ${a.W}×${a.H}  ${today.toFixed(1)} → ${q.toFixed(1)} dB  ${(readFileSync(webp).length / 1024) | 0} → ${(z.length / 1024) | 0} KB`);
}
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await one(j); }));
rmSync(tmp, { recursive: true });
writeFileSync(list, JSON.stringify(done, Object.keys(done).sort()) + '\n');
console.log(`${Object.keys(done).length} textures: download ${(was / 1e6).toFixed(1)} → ${(now / 1e6).toFixed(1)} MB, on the GPU ${(gpu / 1e6).toFixed(1)} MB`);
