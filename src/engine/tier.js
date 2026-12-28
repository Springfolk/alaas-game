// Device tiers: presets per tier and the auto-detection that picks one (Settings → Quality "Auto").
// `TIER` is filled by Engine.init before the world loads; ground, forest and texture loading read it.
//   quality      the preset name the post chain / life layers key on (mobile → 'low')
//   ao           GTAO pre-pass (a second scene pass)
//   shadows      sun shadow map size per cascade (2 cascades side by side), shadowFar = cascade range (m)
//   reflection   lake mirror resolution scale (0: no mirror, the sky map) · texMax = largest texture edge · aniso = anisotropy cap · leanEnv = sky light from two small panoramas (leanenv.js)
//   dpr          max pixel ratio (capped by the display's) · resStart = the scale of it to start at (1) · resMin = pixel ratio dynamic resolution never
//                goes under (none: 55% of the start ratio); high keeps at least CSS-pixel resolution
//   grassDensity 1 = full blades (grass.js), forest = scale of the full/coarse tree ring radii (forest.js)
//   ground       ground grid vertices per side
//   atlasMax     largest impostor atlas edge · pipelines = GPU pipeline compiles in flight while loading
//   lazyShadows  sun shadow maps re-render on a move/turn only; 'watch': also when a caster moves (Engine.lazyShadows)
//   release      drop each texture image's CPU/IOSurface copy once it is on the GPU (materials.js)
const NATIVE = typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1;
export const PRESETS = {
  high: { quality: 'high', ao: true, shadows: 2048, shadowFar: 150, reflection: 0.35, dpr: 2, resMin: 1, texMax: 4096, grassDensity: 1, forest: 1, ground: 640 },
  medium: { quality: 'medium', ao: false, shadows: 2048, shadowFar: 110, lazyShadows: 'watch', reflection: 0.25, dpr: 1.5, resMin: 0.7, texMax: 2048, grassDensity: 1, forest: 1, ground: 640 },
  low: { quality: 'low', ao: false, shadows: 1024, shadowFar: 70, lazyShadows: 'watch', reflection: 0, leanEnv: true, dpr: 0.75, resMin: 0.5, texMax: 1024, grassDensity: 0.6, forest: 0.8, ground: 512 },
  // phones (lite too): 67–100% of the screen's own resolution — starts at 67% and climbs while frames keep pace
  // (dynamic resolution); below 67% read as mush (dpr = resMin: no dynamic resolution, only the knobs)
  mobile: { quality: 'low', ao: false, shadows: 1024, shadowFar: 55, reflection: 0, leanEnv: true, dpr: NATIVE, resMin: NATIVE * 0.67, resStart: 0.67, lazyShadows: true, texMax: 512, aniso: 4, atlasMax: 1024, pipelines: 4, release: true, grassDensity: 0.45, forest: 0.7, ground: 320 },
};
// A weak phone (≤3 GB, <4 cores, no WebGPU, under-default GPU limits) or one whose last load was killed:
// mobile with these on top (TIER.lite). Memory can't be handed back at run time, so it is decided here.
export const LITE = { lite: true, shadows: 512, shadowFar: 45, texMax: 256, atlasMax: 512, pipelines: 2, grassDensity: 0.3, forest: 0.55, dpr: NATIVE * 0.85, resStart: 0.79 }; // ground as mobile: its baked terrain pack

export const TIER = { name: 'medium', auto: false, reason: '', ...PRESETS.medium };

export function setTier(name, extra = {}) {
  Object.assign(TIER, PRESETS[name] || PRESETS.medium, { name: PRESETS[name] ? name : 'medium' }, extra);
  return TIER;
}

// Phones/tablets → mobile; on desktop no WebGPU (WebGL2 fallback), few cores, little memory or an older
// integrated GPU → low; everything else → medium. `high` (GTAO) is never picked automatically.
// Phones and tablets: the UA, iPadOS (which reports a Mac), or a coarse pointer on a small screen.
// Fractal-noise octaves for model materials: phones drop the two finest (keeping ≥1) and scale the sum
// back to the full one's range (gain 0.5): a building filling the screen cost a warm iPhone ~74 ms a frame in noise (urasa cover).
export function octaves(o) {
  const n = TIER.name === 'mobile' ? Math.max(1, o - 2) : o;
  return { n, k: (1 - 0.5 ** o) / (1 - 0.5 ** n) };
}

export function isPhone() {
  const n = typeof navigator !== 'undefined' ? navigator : {}, ua = n.userAgent || '';
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const small = typeof screen !== 'undefined' && Math.min(screen.width, screen.height) < 820;
  return /Android|iPhone|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1) || (coarse && small);
}

// A WebGPU adapter, if the browser gives one (asked once).
let adapterAsk = null;
export const webgpuAdapter = () => (adapterAsk ||= (typeof navigator !== 'undefined' && navigator.gpu
  ? navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null) : Promise.resolve(null)));

export async function detectTier({ webgl = false } = {}) {
  const n = typeof navigator !== 'undefined' ? navigator : {};
  const cores = n.hardwareConcurrency || 4, mem = n.deviceMemory || 8; // Safari reports no deviceMemory
  // phones: only memory and cores make one weak (LITE), not missing WebGPU (WebGL2 then draws)
  if (isPhone()) {
    const weak = mem <= 3 ? `${mem} GB` : cores < 4 ? `${cores} cores` : '';
    return weak ? { name: 'mobile', reason: `touch device, ${weak}`, extra: LITE } : { name: 'mobile', reason: 'touch device' };
  }
  let adapter = null;
  if (!webgl) adapter = await webgpuAdapter();
  if (!adapter) return { name: 'low', reason: 'no WebGPU' };
  const info = adapter.info || {};
  const vendor = (info.vendor || '').toLowerCase(), arch = (info.architecture || '').toLowerCase();
  if (cores < 6 || mem < 4) return { name: 'low', reason: `${cores} cores, ${mem} GB` };
  // Intel before Xe (gen-9…gen-11) struggles; Apple, Xe/Arc, NVIDIA, AMD manage medium
  if (vendor === 'intel' && /gen-(?:[0-9]|1[01])$/.test(arch)) return { name: 'low', reason: `intel ${arch}` };
  if (adapter.limits && adapter.limits.maxTextureDimension2D < 8192) return { name: 'low', reason: 'small GPU limits' };
  return { name: 'medium', reason: `${vendor || 'gpu'} ${arch}`.trim() };
}

// Boot guard: a load the OS kills (iOS jetsam on memory: Safari reloads the page, then gives up with "A problem
// repeatedly occurred") leaves no JS error to react to, so each load marks itself in localStorage until ready
// (bootDone) or a normal leave (pagehide); while hidden (locked, another app or tab) it is unmarked: the OS freezing
// a background page is not the load failing. Finding an unfinished mark under 10 min old, the next load steps down:
// 1 = auto picks mobile + LITE / low (never WebGL2: that only where WebGPU is missing). A load that finished at a step tries one step up next time,
// on a phone at most once a day (a failed try blocks the next for a day: no jetsam crash loop), on a desktop at once —
// so interrupted loads never demote a device for good. A chosen quality resets it.
// A phone that doesn't report its memory (Safari: an iPhone 11 has 4 GB, a 16 Pro 8) starts at step 1 and steps up
// after it finished there; a start that fails with an error (main.js "failed to start") steps down like a killed one.
const GUARD = 'alaas-boot5'; // 5: unknown phones start at step 1 (4: drops the old step 2, WebGL2)
const DAY = 86400000;
let guard = { step: 0 }, loading = true;
const keep = (g) => { guard = g; try { localStorage.setItem(GUARD, JSON.stringify(g)); } catch { /* storage blocked */ } };
export function bootStep(auto) {
  let g = {};
  try { g = JSON.parse(localStorage.getItem(GUARD)) || {}; localStorage.removeItem('alaas-boot4'); } catch { /* none */ }
  const now = Date.now();
  const unknown = !('step' in g) && isPhone() && !(typeof navigator !== 'undefined' && navigator.deviceMemory);
  let step = auto ? g.step ?? (unknown ? 1 : 0) : 0;
  if (killed()) { told('closed by the browser (memory)'); if (auto && isPhone()) { step = 1; g.tryAt = now; } }
  if (auto && g.pending && now - g.pending < 600000) { step = 1; g.tryAt = now; }
  else if (auto && step > 0 && g.ok && (!isPhone() || !(now - (g.tryAt || 0) < DAY))) { step--; g.tryAt = now; }
  keep({ ...g, step, ok: false, pending: now });
  addEventListener('pagehide', () => { if (guard.pending && !failed) keep({ ...guard, pending: 0 }); });
  document.addEventListener('visibilitychange', () => { if (loading && !failed) keep({ ...guard, pending: document.hidden ? 0 : Date.now() }); });
  return step;
}
let failed = false, shownAt = -5000; // (when the page last came back into view: a device lost while hidden says nothing of its size)
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) shownAt = performance.now(); });
export const bootDone = () => { loading = false; keep({ ...guard, pending: 0, ok: true }); };
// a start that threw: the next load steps down (a phone tries back up a day later, bootStep)
export const bootFailed = () => { if (failed) return; failed = true; keep({ ...guard, step: Math.max(1, guard.step || 0), pending: 0, ok: false, tryAt: Date.now() }); };
// The GPU device lost (iOS takes it back under memory pressure or a GPU timeout, or hands it back broken after the
// page was hidden: the canvas freezes on its last frame while the page still answers). three cannot rebuild a
// renderer's GPU state in place, so it is restored by a reload where the player stood (main.js resumes there, title
// screen), on the same backend; a phone's comes back stepped down unless the page had just been hidden.
// A hidden page waits until it is shown again (a background reload would only be frozen or lost again).
// A device that breaks twice within 2 min (this tab) would reload forever, until Safari shows its own error page: that tab
// then draws with WebGL2, and if that is lost too it stops with a message (`alaas-lost`, main.js) instead of reloading.
const RESUME = 'alaas-resume', LOSSES = 'alaas-losses';
const losses = () => { try { const now = Date.now(); return (JSON.parse(sessionStorage.getItem(LOSSES)) || []).filter((t) => now - t < 120000); } catch { return []; } };
export const gpuBroken = () => losses().length >= 2;
export function restoreLost(at = null, why = 'device lost') {
  if (failed) return;
  failed = true; told(why);
  try {
    if (at) sessionStorage.setItem(RESUME, JSON.stringify({ at, t: Date.now() }));
    sessionStorage.setItem(LOSSES, JSON.stringify([...losses(), Date.now()]));
  } catch { /* storage blocked */ }
  if (losses().length >= 4) { try { sessionStorage.removeItem(LOSSES); } catch { /* storage blocked */ } keep({ ...guard, pending: 0 }); dispatchEvent(new Event('alaas-lost')); return; }
  // a phone's page in view: iOS closed Safari's GPU process over its memory (~300 MB), and the same load would lose it again: a lighter one
  const heavy = isPhone() && !document.hidden && performance.now() - shownAt > 5000;
  keep({ ...guard, pending: 0, ...(heavy && { step: Math.max(1, guard.step || 0), tryAt: Date.now() }) });
  const go = () => { if (document.hidden) return; removeEventListener('pageshow', go); document.removeEventListener('visibilitychange', go); location.reload(); };
  document.addEventListener('visibilitychange', go); addEventListener('pageshow', go);
  go();
}
// the spot to resume at after playLost's reload (once, within a minute), else null
export function resumeSpot() {
  try {
    const r = JSON.parse(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME);
    if (r && Date.now() - r.t < 60000) return r.at;
    const l = JSON.parse(sessionStorage.getItem(LIVE)); // the tab was closed by the browser, or reloaded: back to where the player stood
    return l && Date.now() - l.t < 1800000 ? l.at : null;
  } catch { return null; }
}
// Where the player stands, noted every few seconds of play (main.js). A phone's browser that runs out of memory closes the page
// under the player and loads it again without a word: the note then still says `up`, and the next load is a lighter one.
const LIVE = 'alaas-live', LAST = 'alaas-last';
let live = null;
const note = () => { try { sessionStorage.setItem(LIVE, JSON.stringify(live)); } catch { /* storage blocked */ } };
export function noteLive(at) {
  if (!live) {
    live = { up: true };
    addEventListener('pagehide', () => { live.up = false; note(); });
    addEventListener('pageshow', () => { live.up = true; });
    document.addEventListener('visibilitychange', () => { live.up = !document.hidden; note(); });
  }
  live.at = at; live.t = Date.now(); note();
}
function killed() { try { const l = JSON.parse(sessionStorage.getItem(LIVE)); return !!l?.up && Date.now() - l.t < 60000; } catch { return false; } }
// why the game last started over (F3 shows it)
const told = (why) => { try { localStorage.setItem(LAST, JSON.stringify({ why, t: Date.now(), tier: TIER.name, lite: !!TIER.lite })); } catch { /* storage blocked */ } };
export const lastRestart = () => { try { const l = JSON.parse(localStorage.getItem(LAST)); return l ? `last restart: ${l.why}, ${l.tier}${l.lite ? ' lite' : ''}, ${new Date(l.t).toLocaleString()}` : ''; } catch { return ''; } };
