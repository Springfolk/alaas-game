// The pictures of a job's steps (docs/ui.md `h-make`; `STEPS` in src/ui/hud.js), taken in the game itself:
// public/assets/ui/make/<job>-<step>.webp, 160 px. node tools/make-pics.mjs [bark|wood|pail|trap|hay|cranes …] — needs the dev server (PORT) and `cwebp`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, PORT as port } from './browser.mjs';

const want = process.argv.slice(2), wants = (k) => !want.length || want.includes(k);
const out = new URL('../public/assets/ui/make/', import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'make-'));
mkdirSync(out, { recursive: true });
const browser = await launch('chrome');
const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
page.on('pageerror', (e) => console.warn('pageerror:', e.message));
await page.goto(`http://127.0.0.1:${port}/?auto&notouch&q=high`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.game?.sharp, null, { timeout: 90000 });
await page.addStyleTag({ content: 'body > *:not(canvas), .h-make { visibility: hidden !important; }' });
await page.evaluate(() => { window.game.hints.update = () => {}; }); // (no lights of the hints in the pictures)
const shot = async (name, clip) => {
  const png = join(tmp, name.replace(/.*\//, '') + '.png');
  await page.screenshot({ path: png, clip });
  execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', '-resize', '160', '160', png, '-o', `${out}${name}.webp`]);
};
// the view from `r` m off a point, `yaw` round it and `el` over it (radians), then the picture
const ALL = { x: 0, y: 0, width: 640, height: 640 };
const look = async (name, at, r, yaw, el, fov = 40) => {
  await page.evaluate(([a, r, yaw, el, fov]) => {
    const p = window.game.player, D = 180 / Math.PI, h = r * Math.cos(el);
    p.view = [a[0] + Math.sin(yaw) * h, a[1] + r * Math.sin(el), a[2] + Math.cos(yaw) * h, yaw * D, -el * D, fov];
  }, [at, r, yaw, el, fov]);
  await page.waitForTimeout(1800);
  await shot(name, ALL);
};
const at = (f, ...a) => page.evaluate(f, ...a);
if (wants('wood')) {
  const b = await at(() => { const g = window.game, t = g.work.jobs.find((j) => j.things && !j.rest).things[4].obj, p = t.localToWorld(t.position.clone().set(0, (t.userData.len ?? 0.8) / 2, 0)); g.player.frozen = true; g.player.place(p.x + 6, p.z + 6, 0); return [p.x, p.y, p.z]; });
  await look('wood-branch', b, 1.6, 0.6, 0.95);
  const f = await at(() => { const g = window.game, i = g.world.interactables.find((i) => i.fireplace), q = i.fireplace.pos(); g.player.place(q.x + 2, q.z + 1, 0); i.fireplace.fuel(); i.fireplace.fuel(); return [q.x, q.y + 0.15, q.z]; });
  await look('wood-fire', f, 1.9, 1.3, 0.55);
  const w = await at(() => { const g = window.game, v = g.interact.hands.pile.getWorldPosition(g.player.pos.clone()); g.player.place(v.x + 5, v.z + 5, 0); return [v.x, v.y + 0.45, v.z]; });
  await look('wood-pile', w, 3.2, 0, 0.4);
}
if (wants('pail')) {
  const p = await at(() => { const g = window.game, p = g.interact.hands.pail.obj.position; g.player.frozen = true; g.player.place(p.x + 4, p.z + 4, 0); return [p.x, p.y + 0.15, p.z]; });
  await look('pail-empty', p, 1.5, 1.2, 0.75);
  const w = await at(() => {
    const g = window.game, h = g.interact.hands, q = h.pail.obj.position, s = g.hints.shore(q.clone());
    window.__home = q.clone(); q.set(s.x, s.y - 0.12, s.z); h.pail.level = 1; h.pail.obj.updateMatrixWorld(); g.world.life.water.ring(s.x, s.z, 1, 1); g.player.place(s.x + 4, s.z - 4, 0);
    return [s.x, s.y + 0.1, s.z];
  });
  await look('pail-lake', w, 1.5, 1.57, 0.6);
  await at(() => { const g = window.game, q = g.interact.hands.pail.obj.position; q.copy(window.__home); g.player.place(q.x + 7, q.z + 3, 0); });
  await look('pail-home', [p[0], p[1] + 0.9, p[2]], 5.2, 1.2, 0.18);
}
if (wants('trap')) {
  const t = await at(() => { const g = window.game, F = g.hints.fish; g.player.frozen = true; g.player.place(F.gap.x + 2, F.gap.z - 4, 0); const o = F.trap.obj; o.position.copy(F.sets.p); o.quaternion.copy(F.sets.q); o.position.y += 0.35; const p = o.position; return { gap: [p.x - 0.35, p.y - 0.15, p.z], b: [F.basket.x, F.basket.y + 0.35, F.basket.z] }; });
  await look('trap-set', t.gap, 2.2, 1.35, 0.6);
  await at(() => { const F = window.game.hints.fish; F.trap.obj.position.copy(F.sets.p); F.state = 'set'; F.t = 300; F.luck = 1; });
  await page.waitForTimeout(400);
  await look('trap-wait', [t.gap[0], t.gap[1] - 0.25, t.gap[2]], 1.15, 1.35, 1.0);
  await at(() => { const F = window.game.hints.fish; F.state = 'shore'; F.parts.inBasket.userData.show(F.parts.max.basket); });
  await look('trap-lift', t.b, 1.5, 2.3, 0.7);
}
if (wants('hay')) {
  const s = await at(() => {
    const g = window.game, H = window.__hay = g.work.jobs.filter((j) => j.rake).pop(), P = g.player, h = H.home.p, x = h.x - 1, z = h.z - 6;
    P.frozen = true;
    for (let i = 0; i < 6; i++) { P.place(x + (i % 3) * 1.3 - 1.3, z + (i > 2 ? 1.4 : 0), i % 2 ? 2 : -1); H.cut(1, 1); }
    P.place(x, z + 1.8, 0); H.rake.thing.obj.visible = true; g.interact.hands.hold(H.rake.thing);
    return [x, g.world.terrain.height(x, z), z];
  });
  await page.waitForTimeout(700);
  await at(([x, y, z]) => { const g = window.game, R = window.__hay.rake, o = R.thing.obj, P = g.player; R.pull(); R.update(0.42); R.update = () => {}; g.interact.hands.held = null; P.place(x + 5, z + 5, 0); o.rotation.set(-1.35, 0, 0); o.rotateY(Math.PI); o.position.set(x + 0.1, y + 0.42, z + 1.9); }, s);
  await look('hay-swath', [s[0], s[1] + 0.1, s[2] + 0.3], 1.9, 0.55, 0.75);
  await at(([x, , z]) => { const R = window.__hay.rake, h = R.heaps[0]; delete R.update; R.flying = []; R.k = -1; for (const o of R.heaps) { o.hay = o.h = 0; R.shape(o); } R.heapAt(x, z, 60); h.h = 60; R.shape(h); R.thing.obj.visible = false; }, s);
  await look('hay-heap', [s[0], s[1] + 0.3, s[2]], 2.6, 0.7, 0.4);
  const k = await at(() => { const R = window.__hay.rake; R.laid = R.high = 5; R.stand(); return [R.pole.x, R.pole.y + 1.2, R.pole.z]; });
  await look('hay-stack', k, 5.4, 0.9, 0.16);
}
if (wants('cranes')) { // the tenth place on the riddles' shelf
  const c = await at(() => { const g = window.game, [x, z] = g.world.life.kytalyk.at(); g.player.frozen = true; g.player.place(x + 14, z + 9, 0); return [x + 1.1, g.world.terrain.height(x, z) + 0.95, z]; });
  await page.waitForTimeout(1500);
  await at(() => window.game.world.life.kytalyk.go('dance'));
  await page.waitForTimeout(2600);
  await look('../keep/cranes', c, 5.4, 0.5, 0.1);
}
if (wants('bark')) {
  await page.evaluate(() => { window.game.player.view = null; });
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
  await over(); await page.waitForTimeout(2500); await shot('bark-sheet', { x: 50, y: 90, width: 540, height: 540 });
  await page.evaluate(async () => {
    const g = window.game, t = g.hints.tuos, fire = g.world.interactables.find((i) => i.fireplace), q = fire.fireplace.pos();
    g.player.frozen = false; g.applySettings();
    await t.hands.takeAct.run(g, t.thing.it);
    g.player.place(q.x + 1.5, q.z + 0.3, Math.atan2(1.5, 0.3));
  });
  await page.waitForTimeout(1200);
  const made = page.evaluate(() => window.game.hints.tuos.make());
  await page.waitForFunction(() => window.game.hints.tuos.heat > 1.45, null, { timeout: 20000, polling: 16 });
  await shot('bark-fire', { x: 130, y: 60, width: 440, height: 440 });
  await made;
  await page.evaluate(() => { const t = window.game.hints.tuos, o = t.hands.letGo().obj; o.position.copy(t.rest.p); o.quaternion.copy(t.rest.q); t.parts.berries.userData.show(34); });
  await over(); await page.waitForTimeout(2500); await shot('bark-vessel', { x: 120, y: 90, width: 420, height: 420 });
}
await browser.close(); rmSync(tmp, { recursive: true });
