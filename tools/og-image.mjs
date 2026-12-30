// Renders the link-preview image public/og.jpg (1200×630, Open Graph / Twitter card): the promo picture
// (tools/key-art.mjs), the icon, «Алаас», the README's Sakha line and a play call-to-action; and the itch.io cover docs/img/itch/cover.jpg. node tools/og-image.mjs — headless system Chrome; no dev server.
import { mkdtempSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './browser.mjs';

const root = new URL('..', import.meta.url);
const at = (p) => new URL(p, root).pathname;
const url = (p) => new URL(p, root).href;
const out = at('public/og.jpg');

const html = `<!doctype html><link rel="stylesheet" href="${url('public/assets/ui/fonts.css')}"><style>
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #2b2a22 url(${url('docs/img/promo.webp')}) 0 0 / 1200px auto no-repeat; }
  body::before { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(22,16,10,.1), rgba(22,16,10,.1) 40%, rgba(22,16,10,.82) 100%); }
  img { position: absolute; left: 72px; top: 412px; width: 150px; height: 150px; filter: drop-shadow(0 3px 10px rgba(0,0,0,.45)); }
  h1 { position: absolute; left: 252px; top: 424px; margin: 0; font: 600 108px/1 'Noto Serif', serif; color: #f3ead6; text-shadow: 0 2px 14px rgba(0,0,0,.5); }
  p { position: absolute; left: 256px; top: 552px; margin: 0; font: 400 34px/1.3 'Noto Serif', serif; color: #efe6d2; text-shadow: 0 1px 8px rgba(0,0,0,.6); }
  b { position: absolute; right: 72px; top: 456px; padding: 14px 30px; border-radius: 999px; font: 700 30px/1 'Open Sans', sans-serif; color: #21160f; background: #f3ead6; box-shadow: 0 4px 16px rgba(0,0,0,.4); }
</style>
<img src="${url('docs/img/icon.svg')}"><h1>Алаас</h1><p>Киин Саха сирин алааһыгар сайылык</p><b>Play free in your browser ▸</b>`;

// the itch.io page's cover (630×500 at 2×): the urasa over the icon and the name
const cover = `<!doctype html><link rel="stylesheet" href="${url('public/assets/ui/fonts.css')}"><style>
  body { margin: 0; width: 630px; height: 500px; overflow: hidden; position: relative; background: #2b2a22 url(${url('docs/img/promo.webp')}) -370px -22px / 1000px auto no-repeat; }
  body::before { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(22,16,10,0) 50%, rgba(22,16,10,.8) 100%); }
  div { position: absolute; inset: auto 0 26px; display: flex; align-items: center; justify-content: center; gap: 20px; }
  img { width: 118px; height: 118px; filter: drop-shadow(0 3px 10px rgba(0,0,0,.45)); }
  h1 { margin: 0 0 10px; font: 600 104px/1 'Noto Serif', serif; color: #f3ead6; text-shadow: 0 2px 14px rgba(0,0,0,.5); }
</style><div><img src="${url('docs/img/icon.svg')}"><h1>Алаас</h1></div>`;

const tmp = mkdtempSync(join(tmpdir(), 'og-image-'));
const browser = await launch('chrome');
for (const [body, width, height, deviceScaleFactor, to] of [[html, 1200, 630, 1, out], [cover, 630, 500, 2, at('docs/img/itch/cover.jpg')]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  writeFileSync(join(tmp, 'page.html'), body);
  await page.goto('file://' + join(tmp, 'page.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: to, type: 'jpeg', quality: 86 });
  await page.close();
  console.log(`${to.split('/').pop()} ${(statSync(to).size / 1e3).toFixed(0)} kB`);
}
await browser.close();
rmSync(tmp, { recursive: true });
