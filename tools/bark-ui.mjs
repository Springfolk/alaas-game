// The rendered bark pieces (tools/bark-ui.py) as the interface's pictures: public/assets/ui/bark/*.webp.
//   node tools/bark-ui.mjs <dir of the PNGs>      needs `cwebp` and `ffmpeg`
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2], out = new URL('../public/assets/ui/bark/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const webp = (png, name, ...o) => { execFileSync('cwebp', ['-quiet', '-m', '6', '-alpha_q', '70', ...o, png, '-o', join(out, name + '.webp')]); console.log(name, Math.round(statSync(join(out, name + '.webp')).size / 1024) + ' kB'); };
const some = (k) => existsSync(join(src, k + '.png')); // (a few pieces redrawn: the rest stay)
for (const k of ['paper', 'white', 'hide'].filter(some)) webp(join(src, k + '.png'), k, '-q', '76');
for (const k of ['cover', 'leaf', 'tag', 'slip', 'spine'].filter(some)) webp(join(src, k + '.png'), k, '-q', '86');
for (const k of ['open0', 'open1', 'open2'].filter(some)) webp(join(src, k + '.png'), k, '-q', '70'); // on screen for a tenth of a second each
for (const k of ['strip', 'plate'].filter(some)) webp(join(src, k + '.png'), k, '-q', '82');
if (some('mini')) webp(join(src, 'mini.png'), 'mini', '-q', '84', '-alpha_q', '100', '-resize', '400', '0');
if (some('paper')) webp(join(src, 'paper.png'), 'bark', '-q', '78', '-crop', '200', '420', '640', '480'); // bare bark, for small round and square things
