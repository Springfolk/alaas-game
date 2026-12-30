// Renders the wide logo, docs/img/itch/logo.png (transparent; itch.io lays it over the promo pictures in place of the
// title): the icon (tools/make-icon.mjs), «Алаас» in Noto Serif with the icon's dark rim, and under it the arcade band
// of the urasa's cover (tools/ornament-traces.mjs, docs/patterns.md). Reads on white and on black.
// node tools/logo.mjs — headless system Chrome; no dev server.
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './browser.mjs';
import { ARCADE as A } from './ornament-traces.mjs';

const url = (p) => new URL('../' + p, import.meta.url).href;
const out = new URL('../docs/img/itch/logo.png', import.meta.url).pathname;
const DARK = '#21160f', CREAM = '#f3ead6', RIM = 15; // the icon's colours and its rim at this size
const H = 500, X = 560, BAND = { y: 352, h: 104 };

const html = `<!doctype html><link rel="stylesheet" href="${url('public/assets/ui/fonts.css')}"><style>body { margin: 0; } svg { display: block; }</style>
<svg xmlns="http://www.w3.org/2000/svg" height="${H}">
  <image href="${url('docs/img/icon.svg')}" x="2" y="2" width="496" height="496"/>
  <text x="${X}" y="296" font-family="Noto Serif" font-weight="600" font-size="340" letter-spacing="4" fill="${CREAM}" stroke="${DARK}" stroke-width="${2 * RIM}" stroke-linejoin="round" paint-order="stroke">Алаас</text>
  <g id="band"></g>
</svg>`;
// the band as wide as the letters' ink: whole repeats, stretched to fit
const draw = async ([path, w, strips, X, BAND, RIM, DARK, CREAM, H, h]) => {
  await document.fonts.load('600 340px "Noto Serif"', 'Алаас'); await document.fonts.ready;
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '600 340px "Noto Serif"'; ctx.letterSpacing = '4px';
  const m = ctx.measureText('Алаас'), x = X - m.actualBoundingBoxLeft, W = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const s = BAND.h / h, n = Math.round(W / (w * s)), sx = W / n / w;
  let o = `<rect x="${x - RIM}" y="${BAND.y - RIM}" width="${W + 2 * RIM}" height="${BAND.h + 2 * RIM}" rx="${RIM}" fill="${DARK}"/><rect x="${x}" y="${BAND.y}" width="${W}" height="${BAND.h}" fill="${CREAM}"/>`;
  for (let i = 0; i < n; i++) o += `<path d="${path}" fill="${DARK}" stroke="${DARK}" stroke-width="14" transform="translate(${x + i * w * sx} ${BAND.y}) scale(${sx} ${s})"/>`;
  for (const [a, b] of strips) o += `<rect x="${x}" y="${BAND.y + (a + 52) * s}" width="${W}" height="${(b + 1 - a - 104) * s}" fill="${DARK}"/>`; // cream edges round each strip
  document.getElementById('band').innerHTML = o;
  const width = Math.ceil(x + W + RIM + 2);
  document.querySelector('svg').setAttribute('width', width);
  return width;
};

const tmp = mkdtempSync(join(tmpdir(), 'logo-'));
const browser = await launch('chrome');
const page = await browser.newPage({ viewport: { width: 2000, height: H }, deviceScaleFactor: 1.5 });
writeFileSync(join(tmp, 'page.html'), html);
await page.goto('file://' + join(tmp, 'page.html'));
const width = await page.evaluate(draw, [A.path, A.w, A.strips, X, BAND, RIM, DARK, CREAM, H, A.h]);
await page.waitForTimeout(300);
await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width, height: H } });
await browser.close();
rmSync(tmp, { recursive: true });
console.log(`logo.png ${width * 1.5}×${H * 1.5}`);
