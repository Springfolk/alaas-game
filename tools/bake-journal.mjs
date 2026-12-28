// Bakes what the inspect stage and the journal need from the game itself (docs/ui.md, docs/loading.md):
//  1. `dir` of every entry's view in src/data/views.json: the side its thing is best seen from (clear of others by rays cast
//     from all round, its broad side, the light on it; `fix` keeps the one it has), and how far it turns from there before
//     something is in the way (`turn` [left, right] °, or `free`);
//  2. the journal's pictures, public/assets/ui/journal/<id>.webp: each entry's view as the stage shows it; work-<job>.webp for the jobs; way-<post>.webp for the hitching posts, each before what its rider looks at. (The journal's map: tools/bake-map.mjs.)
// npm run bake-journal [-- id …] — needs the dev server (PORT) and `cwebp`. Rerun after changing a model, the layout
// or the light (after bake-geometry and bake-impostors).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, PORT as port } from './browser.mjs';

const only = process.argv.slice(2);
const ROOT = new URL('..', import.meta.url).pathname;
const VIEWS = join(ROOT, 'src/data/views.json'), OUT = join(ROOT, 'public/assets/ui/journal');
const WORK = { split: 'block', hay: 'khotuur', tuos: 'bark', gather: 'drywood' }; // a job's own thing (flag on its interactable); the others share their entry's picture
const S = 512;
mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'journal-'));
const views = JSON.parse(readFileSync(VIEWS, 'utf8'));

const SHARDS = 4; // the rays take a while: shared out over browsers of their own
const open = async (query) => {
  const browser = await launch('chrome'), page = await browser.newPage({ viewport: { width: S, height: S } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.goto(`http://127.0.0.1:${port}/?auto&sharp&notouch&${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.game?.complete && window.game.sharp, null, { timeout: 600000, polling: 500 });
  return { browser, page };
};
const HIDE = '#hints, #dot, #prompt, #hud, #toasts, #title, #fps, #card, #guide, #gshimmer, #dip { display: none !important; }';

// 1. the side each thing is best seen from
const castAll = async ({ views, only }) => {
  const { pickThing, boundsOf, cornersOf, frameTo, fitDist } = await import('/src/ui/stage.js');
  const g = window.game, world = g.world, scene = g.engine.scene, D2R = Math.PI / 180;
  const THREE = { Raycaster: g.ray.constructor, Vector3: g.player.pos.constructor };
  const sun = g.engine.sun.position.clone().setY(0).normalize();
  // everything a view could be blocked by: drawn meshes that still hold their vertices
  const solid = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.layers.test(g.engine.camera.layers) || !o.geometry?.attributes.position?.array?.length) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    const m = o.material;
    if (!m || m.visible === false || m.colorWrite === false || m.transparent || o.userData.interactable) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
    if (s.radius > 400) return; // sky, ground
    solid.push({ o, s });
  });
  const ray = new THREE.Raycaster(), out = {}, v = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const dirOf = (yaw, el) => new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  const area = (q, d) => { // of the box's outline, seen along d
    right.set(d.z, 0, -d.x).normalize(); up.crossVectors(d, right);
    const [a, b, c] = [1, 2, 4].map((k) => q[k].clone().sub(q[0])), n = [_x.crossVectors(a, b).dot(d), _x.crossVectors(a, c).dot(d), _x.crossVectors(b, c).dot(d)];
    return n.reduce((a, x) => a + Math.abs(x), 0);
  }, _x = new THREE.Vector3();
  for (const id of Object.keys(views)) {
    const view = views[id];
    if (view.cam || view.photo || (only.length && !only.includes(id))) continue;
    const it = pickThing(world, id, view);
    if (!it) { out[id] = null; continue; }
    const b = boundsOf(world, it);
    b.q = cornersOf(it, b) || Array.from({ length: 8 }, (_, k) => new THREE.Vector3(k & 1 ? b.r : -b.r, k & 2 ? 0.6 : -0.6, k & 4 ? b.r : -b.r));
    frameTo(view, b);
    const near = b.r <= 1.5, q = b.q;
    const els = near ? [8, 22, 34, 46, 58] : [7, 13, 20], N = 24, room = !view.outside && g.hints?.rooms.find((r) => r.in(b.c) && r.free(b.c)) || null;
    const cand = solid.filter((x) => x.s.center.distanceTo(b.c) < b.r * 9 + x.s.radius + 1).map((x) => x.o);
    const at = (yaw, el) => {
      const d = dirOf(yaw, el), P = d.clone().multiplyScalar(fitDist(q, d, 0.25, 0.25) * (view.dist || 1)).add(b.c);
      if (P.y < world.groundAt(P.x, P.z) + (near ? 0.12 : 0.3) || (room && near && !room.free(P))) return 0;
      right.set(d.z, 0, -d.x).normalize(); up.crossVectors(d, right);
      const ext = (n) => Math.max(...q.map((p) => Math.abs(p.dot(n)))) * 0.6, rx = ext(right), uy = ext(up);
      let free = 0;
      const pts = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7]];
      for (const [x, y] of pts) {
        v.copy(b.c).addScaledVector(right, x * rx).addScaledVector(up, y * uy);
        const len = v.distanceTo(P);
        ray.set(P, v.sub(P).normalize()); ray.near = 0.02; ray.far = Math.max(0.05, len - Math.max(...q.map((p) => p.dot(d))) * 1.05 - 0.02);
        if (!ray.intersectObjects(cand, false).length) free++;
      }
      return free / pts.length;
    };
    const Y = (k) => ((k % N + N) % N) / N * Math.PI * 2;
    if (view.fix) { // its side is given: only how far it turns
      const row = Array.from({ length: N }, (_, k) => at(view.dir[0] * D2R + Y(k), view.dir[1] * D2R)); out[id] = { dir: view.dir, row, s: 1 };
    } else {
      const score = els.map((el) => Array.from({ length: N }, (_, k) => at(Y(k), el * D2R)));
      const big = Math.max(...els.map((el) => Math.max(...Array.from({ length: N }, (_, k) => area(q, dirOf(Y(k), el * D2R))))));
      let best = null;
      els.forEach((el, e) => { for (let k = 0; k < N; k++) {
        const d = dirOf(Y(k), el * D2R), f = score[e];
        const clear = f[k] * 0.5 + (f[(k + 1) % N] + f[(k + N - 1) % N]) * 0.2 + (f[(k + 2) % N] + f[(k + N - 2) % N]) * 0.05;
        // clear of others first; then its broad side, three-quarter on, from a natural height, the light on it
        const s = clear + 0.35 * area(q, d) / big + (near ? [0, 0.06, 0.08, 0.02, -0.08][e] : 0) + (room ? 0 : 0.1 * d.clone().setY(0).normalize().dot(sun));
        if (!best || s > best.s) best = { s, e, k, clear };
      } });
      out[id] = { dir: [Math.round(best.k / N * 360), els[best.e]], row: Array.from({ length: N }, (_, i) => score[best.e][(best.k + i) % N]), s: +best.clear.toFixed(2) };
    }
    const o = out[id], ok = o.row.map((x) => x >= 0.7);
    o.free = ok.every(Boolean);
    let hi = 0, lo = 0; while (hi < N / 2 && ok[hi + 1]) hi++; while (lo < N / 2 && ok[(N - lo - 1) % N]) lo++;
    o.turn = [Math.max(15, lo * 15), Math.max(15, hi * 15)]; delete o.row;
  }
  return out;
};
const ids = Object.keys(views).filter((id) => !views[id].cam && !views[id].photo && (!only.length || only.includes(id)));
const dirs = Object.assign({}, ...await Promise.all(Array.from({ length: Math.min(SHARDS, ids.length) }, async (_, k) => {
  const { browser, page } = await open('keepgeo&q=medium&noaa');
  const r = await page.evaluate(castAll, { views, only: ids.filter((_, i) => i % SHARDS === k) });
  await browser.close();
  return r;
})));
for (const [id, d] of Object.entries(dirs)) {
  if (!d) { console.warn(`${id}: no thing in the world`); continue; }
  views[id].dir = d.dir;
  if (d.free) views[id].free = true; else delete views[id].free;
  if (!d.free) views[id].turn = d.turn; else delete views[id].turn;
  if (d.s < 0.75) console.warn(`${id}: best view only ${d.s} clear (${d.dir}) — give it a "dir" and "fix": true`);
}
writeFileSync(VIEWS, JSON.stringify(views, null, 1) + '\n');
if (process.env.VIEWS_ONLY) process.exit(0);
console.log(`views: ${Object.keys(dirs).length} directions`);
await new Promise((r) => setTimeout(r, 1500)); // the dev server takes the new views up
const { browser, page } = await open('q=high');
await page.addStyleTag({ content: HIDE });

// 2. the pictures
const webp = (png, name, size, q = 74) => execFileSync('cwebp', ['-quiet', '-q', String(q), '-resize', String(size), '0', png, '-o', join(OUT, name)]);
const settle = () => page.evaluate(async () => { window.game.engine.adaptFast = 1; const t = performance.now(); for (let n = 0; n < 80 || performance.now() - t < 1600; n++) await new Promise((r) => requestAnimationFrame(r)); }); // the eye adapted, TRAA settled
await page.evaluate(() => { window.game.player.settings.motion = 0; window.game.input.locked = true; });
const shots = Object.keys(views).filter((id) => !views[id].photo).map((id) => ({ name: id, id }))
  .concat(Object.entries(WORK).map(([job, flag]) => ({ name: 'work-' + job, flag })))
  .filter((s) => !only.length || only.includes(s.name));
for (const s of shots) {
  const ok = await page.evaluate(({ id, flag }) => {
    const g = window.game;
    if (g.stage.on) { g.stage.on = false; g.stage.s = null; }
    const it = flag ? g.world.interactables.find((i) => i[flag] && i.target) : null;
    if (flag && !it) return false;
    if (it) { const c = new (g.player.pos.constructor)(); it.target.getWorldPosition(c); g.player.place(c.x + 1.4, c.z + 1.1, 0); g.player.update(0); g.engine.camera.updateMatrixWorld(); }
    const mode = g.stage.open(it ? (it.entry || 'ottuk-mas') : id, it);
    Object.assign(g.stage.area, { x: 0, y: 0, w: 0.84, h: 0.84 });
    if (g.stage.s) { g.stage.s.t = 1; g.stage.s.fov = 40; if (it) { g.stage.s.el = 0.6; g.stage.s.maxD = 0; } }
    clearTimeout(g.stage.cutT);
    return mode;
  }, s);
  if (!ok || ok === 'photo') { console.warn(`${s.name}: nothing to show`); continue; }
  await settle();
  const png = join(tmp, s.name + '.png');
  await page.screenshot({ path: png });
  webp(png, s.name + '.webp', 320);
}
await page.evaluate(() => { const g = window.game; g.stage.on = false; g.stage.s = null; });
const { WAYS } = await import('../src/world/ways.js');
await page.evaluate(() => { const g = window.game; g.ui.close(); g.player.frozen = true; });
for (const w of WAYS) {
  if (only.length && !only.includes('way-' + w.id)) continue;
  await page.evaluate((w) => {
    const g = window.game, c = g.engine.camera, dx = w.face[0] - w.x, dz = w.face[1] - w.z, d = Math.hypot(dx, dz), x = w.x - dx / d * 3.4 - dz / d * 0.5, z = w.z - dz / d * 3.4 + dx / d * 0.5;
    g.player.place(x, z, Math.atan2(-(w.x - x), -(w.z - z))); g.player.pitch = -0.05; c.fov = 46; c.updateProjectionMatrix();
  }, w);
  await settle();
  const png = join(tmp, `way-${w.id}.png`);
  await page.screenshot({ path: png });
  webp(png, `way-${w.id}.webp`, 256);
}
console.log(`pictures: ${shots.length} in ${OUT}`);
await browser.close();
rmSync(tmp, { recursive: true, force: true });
