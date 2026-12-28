// ?hitchtest (with ?remotelog's relay): on a real device, which background job makes frames late. In the forest and by
// the urasa the view sways as in play while each job runs alone, in random order, three times over: late refreshes per
// block (at 60 a second, however the phone is paced), then the whole cost of each in ms (batches of frames against one wait for the GPU, not held to the display).
const SPOTS = { forest: [-24, -338, -2.2], urasa: [2, -205, 1.2] };
const JOBS = { bare: [], sky: ['sky'], shadows: ['shadows'], clouds: ['clouds'], trees: ['trees'], sun: ['sun', 'shadows'], all: ['sky', 'shadows', 'clouds', 'trees', 'sun'], 'all, low res': ['sky', 'shadows', 'clouds', 'trees', 'sun'] };
// ?hitchtest=walk: a walk through the forest as in play (add &clock=13: time runs), with the pacing and resolution the
// game chooses itself: how long each picture stood.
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
  if (new URLSearchParams(location.search).get('hitchtest') === 'chip') { await chip(); return; }
  if (new URLSearchParams(location.search).get('hitchtest') === 'probe') { await probe(); return; }
  if (new URLSearchParams(location.search).get('hitchtest') === 'ahead') { await ahead(); return; }
  if (new URLSearchParams(location.search).get('hitchtest') === 'stand') { await stand(); return; }
  if (new URLSearchParams(location.search).get('hitchtest') === 'layers') { await layers(); return; }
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
  // ?hitchtest=layers: ms a frame with each layer of the view hidden against all of it, in turns (what the display's 60 hides)
  async function layers() {
    const LAYERS = { 'ground cover': ['ground-cover'], grass: ['grass-near', 'grass-mid'], flowers: ['flowers-', 'shore-plants'], trees: ['forest'], 'far trees': ['forest-impostors', 'forest-canopy'], ground: ['ground'], 'summer house': ['urasa'], 'winter house': ['balagan'], posts: ['serge'], yard: ['yardlife', 'chores', 'ampaar', 'kuruo', 'sele'], 'far homestead': ['impostors', 'swath'], birds: ['flock-', 'life-'], 'low resolution': null };
    const done = async () => {
      const b = dev.createBuffer({ size: 4, usage: 9 }), s = dev.createBuffer({ size: 4, usage: 4 }), c = dev.createCommandEncoder();
      c.copyBufferToBuffer(s, 0, b, 0, 4); dev.queue.submit([c.finish()]); await b.mapAsync(1); b.destroy(); s.destroy();
    };
    e.dynamicResolution = () => {}; e.pace = () => false; e.lazyShadows = () => { e.sun.shadow.autoUpdate = e.sun.shadow.needsUpdate = false; };
    let clock = performance.now();
    const batch = async (n = 12) => { await done(); const t = performance.now(); for (let i = 0; i < n; i++) { r._nodes.nodeFrame.update(); game.frame(clock += 1000 / 60); if (i % 4 === 3) await done(); } await done(); return (performance.now() - t) / n; };
    const med = (a) => a.sort((p, q) => p - q)[a.length >> 1], res = (s) => { e.resScale = s; e.applyResolution(); };
    for (const [spot, at] of Object.entries({ ...SPOTS, start: [62, -211, 1.69] })) {
      P.place(...at); res(1); await batch(60);
      const cost = {}, all = [];
      for (let k = 0; k < 5; k++) for (const [name, keys] of Object.entries(LAYERS)) {
        note.textContent = `Weighing the ${spot}, ${k + 1} of 5: leave the phone alone`;
        const hid = [];
        if (keys) e.scene.traverse((o) => { if (o.layers.mask && o.name && keys.some((q) => (q.endsWith('-') ? o.name.startsWith(q) : o.name === q))) o.traverse((c) => { if (c.layers.mask) { hid.push([c, c.layers.mask]); c.layers.mask = 0; } }); });
        const a = await batch();
        if (!keys) { res(e.resFloor()); await batch(4); }
        const b = await batch();
        for (const [o, m] of hid) o.layers.mask = m;
        if (!keys) { res(1); await batch(4); }
        const c = await batch();
        (cost[name] ||= []).push(keys ? c - (a + b) / 2 : (a + c) / 2 - b); all.push(c);
      }
      log(`layers ${spot} · whole ${med(all).toFixed(1)} ms · each: ${Object.entries(cost).map(([k, v]) => [k, med(v)]).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
    }
    log('done'); awake?.release(); note.textContent = 'Done. Keep this one tab open.';
  }
  // ?hitchtest=chip: is it the phone that slows, not the game? After each frame a small fixed sum is timed: its time grows
  // only with a slower processor. A walk back and forth, by turns with the clock running, held, and at half the frames
  async function chip() {
    const T = +new URLSearchParams(location.search).get('secs') || 50, held = game.clock.held;
    const sum = () => { const t = performance.now(); let x = 1; for (let i = 0; i < 400000; i++) x = (Math.imul(x, 1664525) + i) | 0; window.__x = x; return performance.now() - t; };
    const rate = (n) => { for (const k of (e.knobs || [])) k.set(e, false); e.knobs = []; e.paceSkip = 0; e.setRate(n); e.gov = null; };
    note.textContent = 'Warming up'; P.place(...ROUTE[0], 0); await wait(8000);
    let t0 = performance.now(), last = 0, walkT = 0;
    const frame = game.frame;
    let late = [], sums = [];
    const timed = game.frame = (now) => {
      const t = performance.now(), dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      if (last && t - last >= 28 * (e.paceR || 1)) late.push((t - t0) / 1000);
      last = t; walkT += dt;
      P.pos.x = -21 - 22 * Math.cos(walkT * 0.11); P.pos.z = -339; P.yaw = P.aimYaw = -Math.PI / 2 + Math.sin(walkT * 1.1) * 0.7;
      frame.call(game, now); sums.push([(t - t0) / 1000, sum()]);
    };
    timed.logged = true;
    let n = 0; const ways = ['clock runs', 'clock held', '30 fps', 'clock runs'];
    for (const way of ways) {
      note.textContent = `Part ${++n} of ${ways.length}: leave the phone alone`;
      game.clock.held = way === 'clock held'; rate(way === '30 fps' ? 30 : 60); t0 = performance.now(); last = 0; late = []; sums = [];
      await wait(T * 1000);
      const by = Array.from({ length: Math.ceil(T / 2) }, () => [0, []]);
      for (const t of late) if (by[t / 2 | 0]) by[t / 2 | 0][0]++;
      for (const [t, v] of sums) by[t / 2 | 0]?.[1].push(v);
      log(`chip ${way} · from ${Math.round(t0 / 1000)} s · per 2 s late: ${by.map((b) => b[0]).join(' ')} · the sum, ms ×10: ${by.map((b) => Math.round((b[1].reduce((q, v) => q + v, 0) / (b[1].length || 1)) * 10)).join(' ')}`);
    }
    game.frame = frame; game.clock.held = held; log('done'); awake?.release(); note.textContent = 'Done. Keep this one tab open.';
  }
  // ?hitchtest=probe: the game stands still and one plain triangle keeps the GPU as busy as the game does: what is late
  // now is the phone or the browser, not the game. Then the game's walk again, to compare
  async function probe() {
    const T = +new URLSearchParams(location.search).get('secs') || 75, ctx = r.backend.context, fmt = navigator.gpu.getPreferredCanvasFormat();
    const mod = dev.createShaderModule({ code: `@group(0) @binding(0) var<uniform> n: vec4f;
      @vertex fn v(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0., 1.); }
      @fragment fn f(@builtin(position) p: vec4f) -> @location(0) vec4f { var x = p.xy * .001; for (var i = 0.; i < n.x; i += 1.) { x = sin(x * 1.7 + vec2f(x.y, i)); } return vec4f(x * .05 + .2, .25, 1.); }` });
    const tex = () => (ctx.getCurrentTexture ? ctx : r.domElement.getContext('webgpu')).getCurrentTexture();
    const pipe = dev.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'v' }, fragment: { module: mod, entryPoint: 'f', targets: [{ format: tex().format || fmt }] } });
    const ub = dev.createBuffer({ size: 16, usage: 72 }), bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
    const src = dev.createBuffer({ size: 4, usage: 4 });
    const draw = (n) => {
      dev.queue.writeBuffer(ub, 0, new Float32Array([n, 0, 0, 0]));
      const c = dev.createCommandEncoder(), q = c.beginRenderPass({ colorAttachments: [{ view: tex().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      q.setPipeline(pipe); q.setBindGroup(0, bg); q.draw(3); q.end();
      const b = dev.createBuffer({ size: 4, usage: 9 }); c.copyBufferToBuffer(src, 0, b, 0, 4); const t = performance.now(); dev.queue.submit([c.finish()]);
      return b.mapAsync(1).then(() => { b.destroy(); return performance.now() - t; });
    };
    e.dynamicResolution = () => {}; e.resScale = 0.85; e.applyResolution(); sixty(); P.place(...ROUTE[0], 0); await wait(5000);
    const frame = game.frame, tell = (way, t0, late, lat) => {
      const N = Math.ceil(T / 2), by = Array.from({ length: N }, () => [0, []]);
      for (const t of late) if (by[t / 2 | 0]) by[t / 2 | 0][0]++;
      for (const [t, v] of lat) by[t / 2 | 0]?.[1].push(v);
      log(`probe ${way} · from ${Math.round(t0 / 1000)} s · per 2 s late: ${by.map((b) => b[0]).join(' ')} · ms: ${by.map((b) => Math.round(b[1].sort((p, q) => p - q)[b[1].length >> 1] || 0)).join(' ')}`);
    };
    let n = 20;
    game.frame = () => {}; game.frame.logged = true; await wait(300);
    for (let k = 0; k < 14; k++) { let a = []; for (let i = 0; i < 5; i++) { await new Promise(requestAnimationFrame); a.push(await draw(n)); } a = a.sort((p, q) => p - q)[2]; if (a > 11) break; n *= 1.35; }
    for (const way of ['plain triangle', 'game']) {
      note.textContent = way === 'game' ? 'Part 2 of 2: leave the phone alone' : 'Part 1 of 2: a blank picture is right, leave the phone alone';
      const late = [], lat = [], t0 = performance.now(); let last = 0, w = 0;
      const f = game.frame = (now) => {
        const t = performance.now(), dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
        if (last && t - last >= 28) late.push((t - t0) / 1000);
        last = t;
        if (way !== 'game') { draw(n).then((v) => lat.push([(t - t0) / 1000, v])); return; }
        w += dt; P.pos.x = -21 - 22 * Math.cos(w * 0.11); P.pos.z = -339; P.yaw = P.aimYaw = -Math.PI / 2 + Math.sin(w * 1.1) * 0.7;
        frame.call(game, now); lat.push([(t - t0) / 1000, performance.now() - t]);
      };
      f.logged = true;
      await wait(T * 1000); tell(way + (way === 'game' ? '' : ` (${Math.round(n)} steps)`), t0, late, lat);
    }
    game.frame = frame; log('done'); awake?.release(); note.textContent = 'Done. Keep this one tab open.';
  }
  // ?hitchtest=ahead: a walk by turns with each picture made in its own refresh's callback and in a task right after it
  // (on screen a refresh later, never late for its slot)
  async function ahead() {
    const T = +new URLSearchParams(location.search).get('secs') || 46;
    e.dynamicResolution = () => {}; e.resScale = 0.85; e.applyResolution(); sixty(); P.place(...ROUTE[0], 0); await wait(6000);
    const frame = game.frame, ch = new MessageChannel(); let last = 0, w = 0, due = null, way = '', late = [], t0 = 0, js = [];
    const go = (now) => {
      const t = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
      w += dt; P.pos.x = -21 - 22 * Math.cos(w * 0.11); P.pos.z = -339; P.yaw = P.aimYaw = -Math.PI / 2 + Math.sin(w * 1.1) * 0.7;
      frame.call(game, now); js.push(performance.now() - t);
    };
    ch.port1.onmessage = () => { const n = due; due = null; if (n != null) go(n); };
    const f = game.frame = (now) => { if (way === 'after') { due = now; ch.port2.postMessage(0); } else go(now); };
    f.logged = true;
    let was = 0, on = true; const gaps = (t) => { if (was && t - was >= 28) late.push((t - t0) / 1000); was = t; if (on) requestAnimationFrame(gaps); }; requestAnimationFrame(gaps);
    let n = 0;
    for (way of ['within', 'after', 'within', 'after']) {
      note.textContent = `Part ${++n} of 4: leave the phone alone`; await wait(500); t0 = performance.now(); late = []; js = [];
      await wait(T * 1000);
      const by = Array(Math.ceil(T / 2)).fill(0); for (const t of late) by[t / 2 | 0]++;
      js.sort((a, b) => a - b);
      log(`ahead ${way} · from ${Math.round(t0 / 1000)} s · late ${late.length} · per 2 s: ${by.join(' ')} · js ${js[js.length >> 1]} / ${js[js.length * 0.9 | 0]} · drawn ${(js.length / T).toFixed(1)}/s`);
    }
    on = false; game.frame = frame; log('done'); awake?.release(); note.textContent = 'Done. Keep this one tab open.';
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
    const MODES = { 'as played': null };
    // (first as in play until the pace has settled)
    note.textContent = 'Warming up'; P.place(...ROUTE[0], 0); await wait(12000);
    let n = 0;
    for (let k = 0; k < 6; k++) for (const name of Object.keys(MODES).map((j) => [Math.random(), j]).sort((a, b) => a[0] - b[0]).map((j) => j[1])) {
      note.textContent = `Walk ${++n} of 6: leave the phone alone`;
      const s = MODES[name]; Object.assign(e, kept[name]);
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
