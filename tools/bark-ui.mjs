// The rendered bark pieces (tools/bark-ui.py) as the interface's pictures: public/assets/ui/bark/*.webp.
//   node tools/bark-ui.mjs <dir of the PNGs>      needs `cwebp` and `ffmpeg`
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2], out = new URL('../public/assets/ui/bark/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const webp = (png, name, ...o) => { execFileSync('cwebp', ['-quiet', '-m', '6', '-alpha_q', '70', ...o, png, '-o', join(out, name + '.webp')]); console.log(name, Math.round(statSync(join(out, name + '.webp')).size / 1024) + ' kB'); };
webp(join(src, 'book.png'), 'book', '-q', '76');
webp(join(src, 'leaf.png'), 'leaf', '-q', '78');
for (const k of ['slip', 'plate', 'tag']) webp(join(src, k + '.png'), k, '-q', '82');
webp(join(src, 'leaf.png'), 'bark', '-q', '78', '-crop', '200', '420', '640', '480'); // bare bark, for small round and square things
