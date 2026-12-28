// The pictures of what a carried thing becomes (docs/ui.md `h-make`), taken in the game itself:
// public/assets/ui/make/bark-{sheet,fire,vessel}.webp, 160 px. node tools/make-pics.mjs — needs the dev server (PORT) and `cwebp`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, PORT as port } from './browser.mjs';

const out = new URL('../public/assets/ui/make/', import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'make-'));
mkdirSync(out, { recursive: true });
const browser = await launch('chrome');
const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
page.on('pageerror', (e) => console.warn('pageerror:', e.message));
await page.goto(`http://127.0.0.1:${port}/?auto&notouch&q=high`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.game?.sharp, null, { timeout: 90000 });
await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' });
const shot = async (name, clip) => {
  const png = join(tmp, name + '.png');
  await page.screenshot({ path: png, clip });
  execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', '-resize', '160', '160', png, '-o', `${out}bark-${name}.webp`]);
};
// from over the work hide, close
const over = async () => {
  await page.evaluate(() => {
    const g = window.game, t = g.hints.tuos, v = window.__v = t.rest.p.clone(); t.thing.obj.parent.localToWorld(v);
    g.player.frozen = true; g.player.place(v.x - 0.75, v.z - 0.55, 0); g.player.settings.fov = 15;
  });
  await page.waitForTimeout(600); // (the eye settles there)
  await page.evaluate(() => {
    const p = window.game.player, e = window.game.engine.camera.position, v = window.__v, x = e.x - v.x, z = e.z - v.z;
    p.yaw = p.aimYaw = Math.atan2(x, z); p.pitch = p.aimPitch = -Math.atan2(e.y - v.y, Math.hypot(x, z));
  });
};
await over(); await page.waitForTimeout(2500); await shot('sheet', { x: 50, y: 90, width: 540, height: 540 });
await page.evaluate(async () => {
  const g = window.game, t = g.hints.tuos, fire = g.world.interactables.find((i) => i.fireplace), q = fire.fireplace.pos();
  g.player.frozen = false; g.applySettings();
  await t.hands.takeAct.run(g, t.thing.it);
  g.player.place(q.x + 1.5, q.z + 0.3, Math.atan2(1.5, 0.3));
});
await page.waitForTimeout(1200);
const made = page.evaluate(() => window.game.hints.tuos.make());
await page.waitForFunction(() => window.game.hints.tuos.heat > 1.45, null, { timeout: 20000, polling: 16 });
await shot('fire', { x: 130, y: 60, width: 440, height: 440 });
await made;
await page.evaluate(() => { const t = window.game.hints.tuos, o = t.hands.letGo().obj; o.position.copy(t.rest.p); o.quaternion.copy(t.rest.q); t.parts.berries.userData.show(34); });
await over(); await page.waitForTimeout(2500); await shot('vessel', { x: 120, y: 90, width: 420, height: 420 });
await browser.close(); rmSync(tmp, { recursive: true });
