// Renders the loading screen's key art and the promo picture from the game itself and encodes it (docs/loading.md):
// public/assets/ui/keyart-{1920,960,phone}.{avif,webp}, the inline blurred placeholder in index.html and the promo
// picture docs/img/promo.webp.
// npm run key-art — needs the dev server (PORT; `/src` imports), `cwebp`, `avifenc` and `ffmpeg`. Rerun after changing
// a model, the light or the sun.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, PORT as port } from './browser.mjs';

// ?cam=x,y,z,yaw°,pitch°,fov° at an `hour`; rendered at 2× the largest output and scaled down (supersampling).
// `query`: the lake shots in the high tier (its mirror holds the forest, ?keyart's does not), the yard with ?keyart
const LAKE = { hour: 20.3, query: 'q=high&sharp' };
const SHOTS = [
  // the loading screen: the sun going down over the lake, the water under it for the title
  { name: 'wide', cam: '60,90.94,10,58,-0.4,60', w: 1920, h: 1080, ...LAKE },
  { name: 'phone', cam: '60,90.94,10,57,-2,72', w: 960, h: 1600, ...LAKE }, // portrait 3:5
  // the promo picture (banner, link preview, itch.io cover): the yard in the morning, the urasa on the right third
  { name: 'yard', cam: '24,94.16,-214,133.5,-1,51', w: 1920, h: 1080, hour: 8, query: 'keyart' },
];
const OUT = new URL('../public/assets/ui/', import.meta.url).pathname;
const HTML = new URL('../index.html', import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), 'keyart-'));
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'inherit'] });

const browser = await launch('chrome');
const shoot = async (s) => {
  const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.warn('console:', m.text()); });
  try {
    // ?keyart (src/util.js): high tier maxed, no LOD/impostors/size culling
    await page.goto(`http://127.0.0.1:${port}/?auto&${s.query}&clock=${s.hour}&cam=${s.cam}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.game?.complete, null, { timeout: 600000, polling: 500 });
    await page.addStyleTag({ content: 'body > :not(#game) { display: none !important; }' }); // no interface
    const t0 = Date.now();
    await page.evaluate(async ([hour, x, z]) => { // every texture at full size, then ≥150 frames and ≥5 s: TRAA history and exposure settle
      const { clock, player, world, engine } = window.game;
      engine.dynamicResolution = () => {};
      clock.at = hour; clock.held = false; clock.set(hour); clock.run(8); clock.held = true; // the sun and the sky light both step
      player.pos.x = x; player.pos.z = z; // the near grass grows round the player
      world.scene.traverse((o) => { if (/^(life-birds|flock-)/.test(o.name)) o.layers.disableAll(); }); // a bird would freeze anywhere, the urasa's wall included
      await (await import('/src/engine/materials.js')).texturesLoaded();
      const t = performance.now();
      for (let n = 0; n < 150 || performance.now() - t < 5000; n++) await new Promise((r) => requestAnimationFrame(r));
    }, [s.hour, +s.cam.split(',')[0], +s.cam.split(',')[2]]);
    console.log(`${s.name}: settled in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    await page.screenshot({ path: join(tmp, `${s.name}.png`), timeout: 120000 });
  } finally { await page.close(); }
};
for (const s of SHOTS) {
  for (let tries = 3; ; ) {
    try { await shoot(s); break; } catch (e) { // e.g. a dev-server reload mid-shot (a file changed)
      if (--tries === 0) throw e;
      console.warn(`${s.name}: ${e.message.split('\n')[0]} — retrying`);
    }
  }
}
await browser.close();

// scale (lanczos) → AVIF + WebP; sizes: desktop ≤ ~250 kB, phone ≤ ~80 kB
const encode = (src, out, w, h, { avif, webp }) => {
  const png = join(tmp, `${out}.png`);
  run('ffmpeg', ['-v', 'error', '-y', '-i', join(tmp, `${src}.png`), '-vf', `scale=${w}:${h}:flags=lanczos`, png]);
  run('avifenc', ['-q', String(avif), '-s', '4', '-y', '420', png, join(OUT, `${out}.avif`)]);
  run('cwebp', ['-quiet', '-q', String(webp), '-m', '6', '-sharp_yuv', png, '-o', join(OUT, `${out}.webp`)]);
  for (const ext of ['avif', 'webp']) console.log(`${out}.${ext}  ${(statSync(join(OUT, `${out}.${ext}`)).size / 1024).toFixed(0)} kB`);
};
encode('wide', 'keyart-1920', 1920, 1080, { avif: 66, webp: 84 });
encode('wide', 'keyart-960', 960, 540, { avif: 62, webp: 80 });
encode('phone', 'keyart-phone', 960, 1600, { avif: 60, webp: 78 });
run('cwebp', ['-quiet', '-q', '88', '-m', '6', '-sharp_yuv', '-resize', '1920', '1080', join(tmp, 'yard.png'), '-o', new URL('../docs/img/promo.webp', import.meta.url).pathname]);

// the placeholder: 48×27, blurred, inlined as the layer's background (first paint before any request)
const lqip = join(tmp, 'lqip.webp');
run('ffmpeg', ['-v', 'error', '-y', '-i', join(tmp, 'wide.png'), '-vf', 'scale=48:27:flags=area,gblur=sigma=0.7', join(tmp, 'lqip.png')]);
run('cwebp', ['-quiet', '-q', '60', join(tmp, 'lqip.png'), '-o', lqip]);
const uri = 'data:image/webp;base64,' + readFileSync(lqip).toString('base64');
const html = readFileSync(HTML, 'utf8');
const next = html.replace(/(\/\* keyart-lqip \*\/ url\()[^)]*\)/, `$1${uri})`);
if (next === html && !html.includes(uri)) console.warn('index.html: no `/* keyart-lqip */ url(…)` marker found');
writeFileSync(HTML, next);
console.log(`placeholder ${uri.length} bytes inline`);
rmSync(tmp, { recursive: true });
