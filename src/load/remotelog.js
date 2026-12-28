// ?remotelog: a phone has no console here, so this posts console errors/warnings/info, page errors and a 2 s
// heartbeat (rAF frames, worlds `drawn`, one `every` so many refreshes, the quality `knobs` down, longest frame gap, resolution, texture sharpening, audio, visibility; cpu =
// mean ms of JS per game frame, gpu = median ms from a frame's submit until a WebGL2 fence after it signals, sampled
// every 8th frame: iOS has no GPU timer queries; high gpu with low cpu = GPU-bound)
// to /__log on the same origin; tools/phonelog.mjs prints them. A hang shows as the heartbeat stopping (main
// thread) or frames still ticking with `rendered` stuck (the GPU side).
import { TIER, lastRestart } from '../engine/tier.js';

const LOG = '/__log';
const q = [];
const push = (kind, msg) => q.push({ t: Math.round(performance.now()), kind, msg: String(msg).slice(0, 4000) });
const text = (x) => (x instanceof Error ? `${x.name}: ${x.message} | ${x.stack}` : typeof x === 'object' ? (() => { try { return JSON.stringify(x); } catch { return String(x); } })() : x);
for (const k of ['error', 'warn', 'info']) {
  const f = console[k].bind(console);
  console[k] = (...a) => { push(k, a.map(text).join(' ')); f(...a); };
}
addEventListener('error', (e) => push('pageerror', e.error?.stack || e.message));
addEventListener('unhandledrejection', (e) => push('rejection', text(e.reason)));
document.addEventListener('visibilitychange', () => push('visibility', document.visibilityState));
// what the game holds on the GPU, MB: [buffers, textures] and the most since the last beat
const gpuMem = { b: 0, t: 0, top: 0 };
if (typeof GPUDevice !== 'undefined') {
  const bytes = (f) => (/astc-8x8/.test(f) ? 0.25 : /astc-6x6/.test(f) ? 0.445 : /astc-4x4/.test(f) ? 1 : /rgba32/.test(f) ? 16 : /rgba16|rg32/.test(f) ? 8 : /^r8/.test(f) ? 1 : /^(rg8|r16|depth16)/.test(f) ? 2 : 4);
  const count = (name, k, size) => {
    const P = GPUDevice.prototype, make = P[name];
    P[name] = function (d) {
      const o = make.call(this, d), n = size(d) / 1048576, kill = o.destroy.bind(o);
      let live = true;
      gpuMem[k] += n; gpuMem.top = Math.max(gpuMem.top, gpuMem.b + gpuMem.t);
      o.destroy = () => { if (live) { live = false; gpuMem[k] -= n; } kill(); };
      return o;
    };
  };
  count('createBuffer', 'b', (d) => d.size);
  count('createTexture', 't', ({ size: s, format, mipLevelCount: m = 1, sampleCount = 1 }) => (s.width ?? s[0]) * (s.height ?? s[1] ?? 1) * (s.depthOrArrayLayers ?? s[2] ?? 1) * bytes(format) * sampleCount * (m > 1 ? 4 / 3 : 1));
}
// `gc`: the browser swept the whole heap (an object kept past the small sweeps, then dropped, is gone)
if (typeof FinalizationRegistry !== 'undefined') {
  let kept = null;
  const lay = () => { kept = { a: [] }; reg.register(kept, performance.now()); setTimeout(() => { kept = null; }, 6000); };
  const reg = new FinalizationRegistry((t) => { push('gc', `the whole heap swept, ${((performance.now() - t) / 1000).toFixed(1)} s since the last mark`); lay(); });
  lay(); window.__swept = reg; // (else swept itself)
}
let frames = 0, worst = 0, last = performance.now(), js = 0;
// a gap over 45 ms in play: how much of it was the game's own JS, what the player was doing and what the last two
// frames did besides the view (`did`: Engine.did)
const slow = (gap) => { const g = window.game; if (gap < 45 || gap > 2000 || !g?.sharp) return; push('slow', JSON.stringify({ gap: Math.round(gap), js: Math.round(js), at: [Math.round(g.player.pos.x), Math.round(g.player.pos.z)], look: g.focus?.entry, act: g.acting?.id, ride: g.interact?.ways?.riding || undefined, held: g.interact?.hands?.held?.kind, open: g.ui.open, did: [...(g.engine.did2 || []), ...(g.engine.doing || [])].join(' '), yaw: +g.player.yaw.toFixed(2), res: g.engine.resScale })); };
// every frame in play, for a `frames` line per beat: gap/JS ms/ms the callback came after its refresh (a busy main
// thread; JS 0: no world drawn on it), then the jobs of that frame by letter
// `phase` per beat: the refresh's own stamp against an exact 60 Hz (does it drift?), and how long after it the frame began
const phase = [], lag = [];
const line = [], LETTER = { shadow0: 'n', shadow1: 'f', shadows: 'S', sky: 'k', clouds: 'p', cloudmap: 'c', trees: 't', res: 'R', travel: 'T' };
const raf = (at) => {
  if (window.game?.sharp) phase.push(at % (1000 / 60));
  const t = performance.now(), e = window.game?.engine;
  worst = Math.max(worst, t - last); slow(t - last);
  if (window.game?.sharp) line.push(`${Math.round(t - last)}/${Math.round(js)}/${Math.round(t - at)}${(e?.doing || []).map((d) => LETTER[d] || '?').join('')}`);
  js = 0; if (e) { e.did2 = e.doing; e.doing = []; }
  last = t; frames++; requestAnimationFrame(raf);
};
requestAnimationFrame(raf);
let cpu = 0, ticks = 0, gpus = [];
const fence = (gl) => {
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now();
  if (!s) return;
  gl.flush();
  const poll = () => { if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) { gpus.push(performance.now() - t0); gl.deleteSync(s); } else setTimeout(poll, 1); };
  setTimeout(poll, 1);
};
const hook = (g) => {
  if (!g?.frame || g.frame.logged) return;
  const f = g.frame.bind(g), gl = g.engine?.renderer?.backend?.gl;
  g.frame = (...a) => { const t = performance.now(); if (g.sharp) lag.push(t - a[0]); f(...a); js += performance.now() - t; cpu += performance.now() - t; if (++ticks % 8 === 0 && gl?.fenceSync) fence(gl); };
  g.frame.logged = true;
};
const send = () => {
  const g = window.game, e = g?.engine, r = e?.renderer;
  hook(g);
  const gs = gpus.sort((a, b) => a - b), gpu = gs.length ? Math.round(gs[gs.length >> 1]) : null;
  push('beat', JSON.stringify({ frames, worst: Math.round(worst), cpu: ticks ? +(cpu / ticks).toFixed(1) : null, gpu, drawn: ticks, every: e?.paceR && +e.paceR.toFixed(2), knobs: e?.knobs?.map((k) => k.name).join(), rendered: r?.info?.frame, mem: [gpuMem.b, gpuMem.t, gpuMem.top].map(Math.round), ready: !!g?.ready, playing: !!g && !g.title && !g.paused,
    sharp: !!g?.sharp, tier: e?.tier, lite: !!TIER.lite, why: TIER.reason, pr: r?.getPixelRatio?.(), res: e?.resScale, audio: g?.audio?.ctx?.state, pos: g?.player && [Math.round(g.player.pos.x), Math.round(g.player.pos.z)] }));
  if (line.length) push('frames', line.splice(0).join(' '));
  if (phase.length) { const p = phase.splice(0), l = lag.splice(0).sort((a, b) => a - b), at = (k) => +(l[l.length * k | 0] ?? 0).toFixed(1); push('phase', `${p[0].toFixed(2)} → ${p[p.length - 1].toFixed(2)} · began after ${at(0.1)} / ${at(0.5)} / ${at(0.9)} ms`); }
  gpuMem.top = 0; frames = 0; worst = 0; cpu = 0; ticks = 0; gpus = [];
  fetch(LOG, { method: 'POST', body: JSON.stringify({ ua: navigator.userAgent, entries: q.splice(0) }), keepalive: true })
    .then(async (r) => { const to = r.status === 200 ? await r.text() : ''; if (/^\?[\w&=.,-]*$/.test(to)) location.replace(location.pathname + to); }).catch(() => {}); // (tools/phonelog.mjs: the next test, in this tab)
};
setInterval(() => { if (!window.game?.sharp || ++beat % 4 === 0) send(); }, 500); // every 0.5 s while loading, then every 2 s
let beat = 0;
addEventListener('pagehide', send);
push('info', `remotelog on · ${innerWidth}×${innerHeight} @${devicePixelRatio} · ${location.search} · ${sessionStorage.length ? JSON.stringify({ ...sessionStorage }) : 'new tab'} · ${localStorage.getItem('alaas-boot5')} · ${lastRestart()}`);
