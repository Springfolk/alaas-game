// ?hitchtest (with ?remotelog's relay): on a real device, which background job makes frames late. In the forest and by
// the urasa the view sways as in play while each job runs alone, in random order, three times over: late refreshes per
// block (at 60 a second, however the phone is paced), then the whole cost of each in ms (batches of frames against one wait for the GPU, not held to the display).
const SPOTS = { forest: [-24, -338, -2.2], urasa: [2, -205, 1.2] };
const JOBS = { bare: [], sky: ['sky'], shadows: ['shadows'], clouds: ['clouds'], trees: ['trees'], sun: ['sun', 'shadows'], all: ['sky', 'shadows', 'clouds', 'trees', 'sun'], 'all, low res': ['sky', 'shadows', 'clouds', 'trees', 'sun'] };
// ?hitchtest=walk: a walk through the forest as in play (add &clock=13: time runs), with the pacing and resolution the
// game chooses itself against held ones: how long each picture stood.
const ROUTE = [[-44, -340], [-31, -340], [-24, -338], [-9, -338], [1, -336]], SPEED = 2.4;
const BLOCK = 3000, REPS = 3;

export async function hitchTest(game) {
  const e = game.engine, r = e.renderer, dev = r.backend.device, P = game.player, forest = game.world.forest;
  const log = (s) => console.info(`hitchtest ${s}`), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const note = document.createElement('div');
  note.style.cssText = 'position:fixed;inset:auto 0 0;z-index:9999;padding:18px;background:#000c;color:#fff;font:600 18px system-ui;text-align:center';
  document.body.append(note);
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  const sixty = () => { for (const k of (e.knobs || []).filter((q) => q.fits)) k.set(e, false); e.knobs = (e.knobs || []).filter((q) => !q.fits); e.paceSkip = 0; };
  if (new URLSearchParams(location.search).get('hitchtest') === 'walk') { await walk(); return; }
  if (new URLSearchParams(location.search).get('hitchtest') === 'stand') { await stand(); return; }
  const own = { shadows: e.lazyShadows, clouds: e.cloudMap?.render };
  const on = (jobs) => {
    e.lazyShadows = jobs.includes('shadows') ? own.shadows : () => { e.sun.shadow.autoUpdate = e.sun.shadow.needsUpdate = false; };
    if (e.cloudMap) e.cloudMap.render = jobs.includes('clouds') ? own.clouds : () => {};
    e.skyJobs = null; if (jobs.includes('sky')) e.bakeSkySoon();
  };
  const res = (s) => { e.resScale = s; e.applyResolution(); };
  e.dynamicResolution = () => {}; // (the resolution stands still but where a step says so)
  const low = e.resFloor(), sum = {};
  const total = Object.keys(SPOTS).length * REPS * Object.keys(JOBS).length;
  let n = 0;
  log(`start · tier ${e.tier} · px ratio ${r.getPixelRatio()} · low ${low.toFixed(2)}`);
  for (const [spot, [x, z, yaw]] of Object.entries(SPOTS)) {
    P.place(x, z, yaw); on(['shadows', 'clouds']); res(1); sixty();
    await wait(2500);
    for (let k = 0; k < REPS; k++) for (const name of Object.keys(JOBS).map((j) => [Math.random(), j]).sort((a, b) => a[0] - b[0]).map((j) => j[1])) {
      const jobs = JOBS[name], s = name === 'all, low res' ? low : 1;
      note.textContent = `Testing ${++n} of ${total}: leave the phone alone`;
      if (Math.abs(e.resScale - s) > 0.01) res(s);
      on(jobs);
      await wait(400);
      const gaps = await new Promise((ok) => {
        const t0 = performance.now(), a = []; let last = t0, tree = 0, sun = 0;
        const tick = () => {
          const t = performance.now(); a.push(t - last); last = t;
          P.yaw = P.aimYaw = yaw + Math.sin((t - t0) / 500) * 0.19;
          if (jobs.includes('trees') && t - tree > 250) { tree = t; forest.refresh(e.camera.position.x, e.camera.position.z); }
          if (jobs.includes('sun') && t - sun > 500) { sun = t; e.moveSun(e.sunElev, e.sunAz); e.sunStep(); }
          if (t - t0 < BLOCK) requestAnimationFrame(tick); else ok(a);
        };
        requestAnimationFrame(tick);
      });
      const late = Math.max(0, Math.round(gaps.reduce((a, g) => a + g, 0) / (1000 / 60)) - gaps.length), worst = Math.round(Math.max(...gaps));
      (sum[`${spot} · ${name}`] ||= []).push(late);
      log(`${spot} · ${name} · late ${late} · worst ${worst}`);
    }
    if (dev) await costs(spot);
  }
  async function costs(spot) {
    note.textContent = 'Measuring costs';
    const pace = e.pace; e.pace = () => false; res(1);
    const done = async () => { // (Safari answers onSubmittedWorkDone a frame later at any load: a buffer read back instead)
      const b = dev.createBuffer({ size: 4, usage: 9 }), s = dev.createBuffer({ size: 4, usage: 4 }), c = dev.createCommandEncoder(); // (MAP_READ | COPY_DST, COPY_SRC)
      c.copyBufferToBuffer(s, 0, b, 0, 4); dev.queue.submit([c.finish()]);
      await b.mapAsync(1); b.destroy(); s.destroy();
    };
    let clock = performance.now(), map = null;
    e.lazyShadows = () => { const s = e.sun.shadow; s.autoUpdate = false; s.needsUpdate = map !== null; s.only = map; };
    if (e.cloudMap) e.cloudMap.render = () => {};
    const batch = async (pre) => {
      const a = [];
      for (let k = 0; k < 5; k++) {
        await done(); const t = performance.now();
        for (let i = 0; i < 6; i++) { r._nodes.nodeFrame.update(); pre?.(i); game.frame(clock += 1000 / 60); }
        await done(); a.push((performance.now() - t) / 6);
      }
      return a.sort((p, q) => p - q)[2].toFixed(1);
    };
    e.skyJobs = null; await batch();
    const out = { frame: await batch() };
    map = 0; out['+ near shadows'] = await batch(); map = 1; out['+ far shadows'] = await batch(); map = null;
    for (const k of [0, 1, 6]) out[`+ sky piece ${k}`] = await batch(() => { e.bakeSkySoon(); e.skyJobs = [e.skyJobs[k]]; });
    e.skyJobs = null;
    if (e.cloudMap) out['+ cloud map'] = await batch(() => { e.cloudMap.at = -1e9; own.clouds.call(e.cloudMap, r, e.camera, e.sky.sunPosition.value); });
    out['+ tree lists'] = await batch(() => forest.refresh(e.camera.position.x, e.camera.position.z));
    out['frame again'] = await batch(); // (against the first: does the phone slow down meanwhile)
    res(low); await batch(); out['frame, low res'] = await batch(); res(1);
    log(`costs ${spot} ${JSON.stringify(out)}`);
    e.pace = pace;
  }
  // ?hitchtest=stand: nothing moves, a minute at full resolution against a minute below it, twice: does the device itself
  // slow down after a while of hard work (its JS time then rises with the late frames)
  async function stand() {
    const secs = +new URLSearchParams(location.search).get('secs') || 60, all = {};
    e.dynamicResolution = () => {}; note.textContent = 'Warming up'; sixty(); e.resScale = 0.85; e.applyResolution(); await wait(8000);
    let n = 0;
    for (const s of [0.85, 1, 1, 0.85]) {
      note.textContent = `Standing ${++n} of 4: leave the phone alone`;
      e.resScale = s; e.applyResolution(); sixty(); await wait(1000);
      const frame = game.frame, parts = []; let last = 0, part = null;
      const t0 = performance.now();
      const timed = game.frame = (now) => {
        const t = performance.now(), k = Math.floor((t - t0) / 5000);
        if (part?.k !== k) parts.push(part = { k, late: 0, js: [] });
        if (last && t - last >= 28) part.late++;
        last = t; frame.call(game, now); part.js.push(performance.now() - t);
      };
      timed.logged = true;
      await wait(secs * 1000);
      game.frame = frame;
      const late = parts.map((p) => p.late);
      (all[s] ||= []).push(late.reduce((a, b) => a + b, 0));
      log(`stand ${s} · late per 5 s: ${late.join(' ')} · js median ${parts.map((p) => p.js.sort((a, b) => a - b)[p.js.length >> 1].toFixed(0)).join(' ')}`);
    }
    log(`sum ${JSON.stringify(all)}`); log('done'); awake?.release();
    note.textContent = 'Done. Keep this one tab open.';
  }
  async function walk() {
    const govern = e.dynamicResolution, all = {}, kept = {}; // (what each way has learnt of the resolution stays its own)
    const MODES = { now: null, 'without thrift': null };
    // (first as in play until the pace has settled)
    note.textContent = 'Warming up'; P.place(...ROUTE[0], 0); await wait(12000);
    let n = 0;
    for (let k = 0; k < 4; k++) for (const name of Object.keys(MODES).map((j) => [Math.random(), j]).sort((a, b) => a[0] - b[0]).map((j) => j[1])) {
      note.textContent = `Walk ${++n} of 8: leave the phone alone`;
      const s = MODES[name]; e.setThrift(name === 'now'); Object.assign(e, kept[name]);
      if (s) { e.dynamicResolution = () => {}; sixty(); if (Math.abs(e.resScale - s) > 0.01) { e.resScale = s; e.applyResolution(); } } else e.dynamicResolution = govern;
      P.place(ROUTE[0][0], ROUTE[0][1], -Math.PI / 2); if (!s) { e.resScale = 0.85; e.applyResolution(); e.gov = null; } await wait(1500);
      const frame = game.frame, gaps = [], steps = []; let last = 0, leg = 1, was = '';
      const t0 = performance.now();
      await new Promise((ok) => {
        const walked = game.frame = (now) => {
          const t = performance.now(), dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
          if (last) gaps.push(t - last);
          last = t;
          const [x, z] = ROUTE[leg], dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz);
          P.pos.x += dx / d * SPEED * dt; P.pos.z += dz / d * SPEED * dt;
          P.yaw = P.aimYaw = yaw + Math.sin((t - t0) / 900) * 0.7; // (looking about)
          const state = `${e.paceR?.toFixed(2)}@${e.resScale.toFixed(2)}`;
          if (state !== was) steps.push(`${((t - t0) / 1000).toFixed(1)}s ${was = state}`);
          frame.call(game, now);
          if (d < 0.6 && ++leg === ROUTE.length) ok();
        };
        walked.logged = true; // (?remotelog times the one within)
      });
      game.frame = frame;
      steps.push(`end ${e.resScale.toFixed(2)}`);
      kept[name] = { resCeil: e.resCeil, resCeilAt: e.resCeilAt, ceilWait: e.ceilWait };
      const h = [20, 37, 54, 1e9].map((m, i, a) => gaps.filter((g) => g <= m && g > (a[i - 1] || 0)).length); // (pictures that stood one, two, three, more refreshes of 60 Hz)
      (all[name] ||= []).push(h);
      log(`walk ${name} · stood 1/2/3/more: ${h.join('/')} · worst ${Math.round(Math.max(...gaps))} · refreshes a picture@resolution: ${steps.join(', ')}`);
    }
    log(`sum ${JSON.stringify(all)}`); log('done');
    awake?.release();
    note.textContent = 'Done. Keep this one tab open.';
  }
  awake?.release();
  log(`sum ${JSON.stringify(sum)}`);
  log('done');
  note.textContent = 'Done. Keep this one tab open.';
}
