// Runtime-compile check: loads the game, then walks a route round the homestead (yard, inside the houses,
// the lake) turning the view, then rides, reads and rests through the times of the day, and reports every shader built and pipeline created during the walk.
// node tools/walkcheck.mjs [chrome|webkit|phone] [query] — needs the dev server (PORT).
// Default: the walk starts once the world is complete (game.complete): must be 0/0.
// EARLY=1: it starts at "ready", while the loader still streams shaders; builds then are expected, but each
// must be time-sliced: pass = no frame gap over 50 ms. Either way a stale bake (a load warning naming `npm run bake-…`) fails.
import { launch, pageOptions, PORT as port } from './browser.mjs';
const [kind = 'chrome', query = ''] = process.argv.slice(2);
const browser = await launch(kind);
const page = await browser.newPage(pageOptions(kind, { viewport: { width: 1280, height: 720 } }));
if (process.env.INIT) await page.addInitScript(process.env.INIT); // INIT=js: run before the game (e.g. a save with custom video options)
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const stale = []; // a baked piece out of date (geometry generated or atlas baked at load): fails the check
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); else if (/npm run bake-/.test(m.text())) stale.push(m.text()); });
const ROUTE = [[62, -211, 1.69], [30, -212, 1.5], [9, -214, 1.2], [4, -205, -1.4], [0.4, -205.6, -1.4], [-14, -203, 0], [-17, -200, 2],
  [3, -186, 3], [26, -225, 0.5], [40, -203, -2], [14, -170, 3.1], [6, -100, 3.1], [6, -66, Math.PI], [-60, -330, 0.3], [-28, -335, 0], [-46, -337, 1.2], [41, -343, 0], [62, -211, 1.69]];
let res;
for (let attempt = 1; ; attempt++) try { // Vite reloads the page when files change: retry
  await page.goto(`http://127.0.0.1:${port}/?auto&${query}`, { waitUntil: 'domcontentloaded' });
  // (from `ready`: between `complete` and `ready` the loading view still draws, not game.frame)
  await page.waitForFunction((early) => window.game?.ready && (early || window.game.complete || !window.game.finish), !!process.env.EARLY, { timeout: 300000 });
  res = await page.evaluate(async ([ROUTE, early]) => {
    const g = window.game, r = g.engine.renderer, built = [], pipes = [];
    const cnb = r.backend.createNodeBuilder.bind(r.backend);
    const where = (o) => { const up = []; for (let p = o.parent; p && up.length < 3; p = p.parent) up.push(p.name || p.type); return up.join(' < '); }; // an unnamed mesh: its parents say which
    r.backend.createNodeBuilder = (o, rr) => { built.push(`${o.name || o.type}/${o.material?.name || o.material?.type}${o.name ? '' : ` in ${where(o)}`}`); return cnb(o, rr); };
    const crp = r.backend.createRenderPipeline.bind(r.backend);
    r.backend.createRenderPipeline = (ro, p) => { pipes.push(`${ro.object.name || ro.object.type}/${ro.material.name || ro.material.type}`); return crp(ro, p); };
    const ccp = r.backend.createComputePipeline.bind(r.backend);
    r.backend.createComputePipeline = (cp, b) => { pipes.push('compute'); return ccp(cp, b); };
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    let worst = 0, over = 0, last = performance.now();
    const f = g.frame.bind(g);
    g.frame = (now) => { const t = performance.now(); worst = Math.max(worst, t - last); if (t - last > 50) over++; last = t; f(now); };
    for (const [x, z, yaw] of ROUTE) {
      g.player.place(x, z, yaw);
      for (let k = 0; k < 8; k++) { g.player.yaw = g.player.aimYaw = yaw + k * Math.PI / 4; await wait(120); }
    }
    // then the acts that change the world or its light: every time of the day, a post marked and ridden from, a riddle
    // solved, the journal's leaves (not timed: the changes happen behind closed eyes)
    const walked = { worst: Math.round(worst), over };
    if (!early) {
      const w = g.interact.ways, post = w.posts.get('home');
      await g.run(w.actFor(post), post); await wait(900);
      for (const t of ['map', 'finds', 'work', 'riddles']) { g.ui.showJournal(t); await wait(700); }
      g.closeUI();
      g.inspect(g.world.interactables.find((i) => i.entry === 'urasa')); await wait(1500); g.closeUI();
      w.found.add('birch'); for (const it of w.posts.values()) w.dress(it);
      await w.ride('birch'); await wait(600);
      for (const t of ['morning', 'evening', 'night', 'day']) {
        await g.interact.rest.until(t); await wait(500);
        for (const [x, z, yaw] of [ROUTE[0], ROUTE[4], ROUTE[12], ROUTE[13]]) { g.player.place(x, z, yaw); await wait(350); }
      }
    }
    return { built, pipes, ...walked, complete: !!g.complete };
  }, [ROUTE, !!process.env.EARLY]);
  break;
} catch (e) { if (attempt >= 4) throw e; console.log('retry: ' + e.message.split('\n')[0]); }
const early = !!process.env.EARLY, pass = (early ? res.over === 0 : res.built.length + res.pipes.length === 0) && !stale.length;
console.log(`${kind} ${query || '(default)'}${early ? ' EARLY (walk from ready)' : ' (walk once complete)'}: ${res.built.length} shaders built, ${res.pipes.length} pipelines created; worst frame gap ${res.worst} ms, ${res.over} over 50 ms${early ? `; complete by the end: ${res.complete}` : ''}; ${stale.length} stale bakes → ${pass ? 'PASS' : 'FAIL'}`);
for (const b of [...new Set([...res.built, ...res.pipes])].slice(0, 30)) console.log('  ' + b);
for (const l of [...new Set(stale)]) console.log('  stale: ' + l);
for (const l of errs.slice(0, 8)) console.log('  ! ' + l);
await browser.close();
