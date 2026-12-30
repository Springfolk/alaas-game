// Prints the guide to the game, docs/guide/<lang>.md → docs/guide/alaas-guide-<lang>.pdf (A4). Edit the Markdown, then:
// npm run guide [-- sah|en|ru …] — headless system Chrome, `ffmpeg`; no dev server.
// Markdown read here: # and ##, paragraphs, - and 1. lists, tables (the first one is drawn as cards), images (several
// on a line stand side by side), **bold**, *italic*, [links](…), <kbd>.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './browser.mjs';

const DIR = new URL('../docs/guide/', import.meta.url);
const langs = process.argv.length > 2 ? process.argv.slice(2) : ['sah', 'en', 'ru'];

const picture = (src) => 'data:image/jpeg;base64,' + execFileSync('ffmpeg', // a JPEG: Chrome stores WebP in a PDF uncompressed
  ['-v', 'error', '-i', new URL(src, DIR).pathname, '-vf', "scale='min(1500,iw)':-2", '-q:v', '3', '-f', 'mjpeg', '-'], { maxBuffer: 1 << 26 }).toString('base64');
const inline = (s) => s
  .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => `<img alt="${alt}" src="${picture(src)}">`)
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');

function toHtml(md) {
  let out = '', cards = true, open = false;
  const lines = md.split('\n');
  const take = (re) => { const l = []; while (lines.length && re.test(lines[0])) l.push(lines.shift()); return l; };
  while (lines.length) {
    const l = lines[0];
    if (!l.trim()) lines.shift();
    else if (l.startsWith('# ')) out += `<h1>${inline(lines.shift().slice(2))}</h1>`;
    else if (l.startsWith('## ')) { out += `${open ? '</section>' : ''}<section><h2>${inline(lines.shift().slice(3))}</h2>`; open = true; }
    else if (l.startsWith('- ')) out += `<ul>${take(/^- /).map((x) => `<li>${inline(x.slice(2))}</li>`).join('')}</ul>`;
    else if (/^\d+\. /.test(l)) out += `<ol>${take(/^\d+\. /).map((x) => `<li>${inline(x.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    else if (l.startsWith('![')) { if (open) { out += '</section>'; open = false; } out += `<div class="pics">${inline(lines.shift())}</div>`; }
    else if (l.startsWith('|')) {
      const [head, , ...rows] = take(/^\|/).map((x) => x.trim().slice(1, -1).split('|').map((c) => inline(c.trim())));
      if (cards) out += `<div class="cards">${head.map((h, i) => `<div><b>${h}</b>${rows[0][i]}</div>`).join('')}</div>`;
      else out += `<table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
      cards = false;
    } else out += `<p>${inline(lines.shift())}</p>`;
  }
  return out + (open ? '</section>' : '');
}

const CSS = `
  @page { size: A4; margin: 15mm 17mm; }
  body { margin: 0; font: 10pt/1.45 'Open Sans', sans-serif; color: #2a1e14; }
  h1 { font: 600 25pt/1.1 'Noto Serif', serif; margin: 0 0 2mm; }
  h2 { font: 600 13.5pt/1.2 'Noto Serif', serif; color: #8a3d1c; margin: 5mm 0 1.5mm; }
  p { margin: 0 0 1.5mm; } ul, ol { margin: 0; padding-left: 5mm; } li { margin: .7mm 0; }
  a { color: #8a3d1c; } section { break-inside: avoid; }
  .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; margin: 3mm 0; }
  .cards div { background: #f3ead6; border-radius: 2mm; padding: 2.5mm 3mm; font-size: 8.8pt; line-height: 1.35; }
  .cards b { display: block; font: 600 11.5pt/1.4 'Noto Serif', serif; }
  .pics { display: flex; gap: 5mm; margin: 4mm 0; break-inside: avoid; }
  .pics img { flex: 1; min-width: 0; height: 38mm; object-fit: cover; object-position: 50% 12%; border-radius: 2mm; }
  .pics img:only-child { height: 74mm; }
  table { border-collapse: collapse; width: 100%; }
  th { text-align: left; font-weight: 600; color: #8a3d1c; } th, td { border-bottom: .3mm solid #dccfae; padding: 1mm 3mm 1mm 0; }
  td:first-child { font-weight: 600; }
  kbd { font: 600 8.5pt/1 'Open Sans', sans-serif; border: .3mm solid #b9a67c; border-bottom-width: .7mm; border-radius: 1mm; padding: .4mm 1.6mm; background: #faf5e8; }`;

const tmp = mkdtempSync(join(tmpdir(), 'guide-'));
const browser = await launch('chrome');
await Promise.all(langs.map(async (lang) => {
  const md = readFileSync(new URL(`${lang}.md`, DIR), 'utf8'), file = join(tmp, `${lang}.html`), out = new URL(`alaas-guide-${lang}.pdf`, DIR).pathname;
  writeFileSync(file, `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${md.match(/^# (.+)/)[1]}</title>
    <link rel="stylesheet" href="${new URL('../public/assets/ui/fonts.css', import.meta.url).href}"><style>${CSS}</style>${toHtml(md)}</html>`);
  const page = await browser.newPage();
  await page.goto('file://' + file);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  console.log(`alaas-guide-${lang}.pdf ${(statSync(out).size / 1e3).toFixed(0)} kB`);
}));
await browser.close();
rmSync(tmp, { recursive: true });
