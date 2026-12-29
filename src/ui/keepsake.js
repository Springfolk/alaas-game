// The riddles' keepsakes (docs/ui.md "Riddles"): a wood carving of each answer, a strip of views round it
// (tools/blend/keepsakes.py), turned by a drag (a finger, a mouse, the drawn cursor); let go, it turns on and slows.
import { versioned } from '../load/assetv.js';

const N = 36, PX = 7; // views round; px of a drag for one of them
const url = (id) => versioned(`${import.meta.env.BASE_URL}assets/ui/keep/${id}.webp`);
export const keep = (id) => `<i class="keep" data-keep="${id}" style="background-image:url(${url(id)})"></i>`;
export const foot = () => `<i class="keep foot" style="background-image:url(${url('foot')})"></i>`;

let cur = null, x0 = 0, moved = 0, v = 0, f = 0, raf = 0, last = 0;
const show = () => { cur.dataset.f = f; cur.style.backgroundPositionX = `${(((Math.round(f) % N) + N) % N) / (N - 1) * 100}%`; };
export function grab(el) { cancelAnimationFrame(raf); cur = el; f = +el.dataset.f || 0; moved = v = 0; last = performance.now(); el.classList.add('held'); }
export function pull(dx) {
  if (!cur) return;
  const t = performance.now(), dt = Math.max(8, t - last);
  last = t; moved += Math.abs(dx); f -= dx / PX; v = v * 0.6 - dx / PX / dt * 0.4; show();
}
export function drop() {
  if (!cur) return false;
  const el = cur, was = moved > 6;
  if (performance.now() - last > 80) v = 0;
  let t0 = performance.now();
  const spin = () => {
    const t = performance.now(), dt = t - t0; t0 = t;
    if (cur !== el || Math.abs(v) < 0.002 || !el.isConnected) { el.classList.remove('held'); return; }
    f += v * dt; v *= Math.exp(-dt / 420); show(); raf = requestAnimationFrame(spin);
  };
  raf = requestAnimationFrame(spin);
  return was;
}
let down = false, ate = false;
addEventListener('pointerdown', (e) => {
  ate = false;
  const el = !document.pointerLockElement && e.target.closest?.('button')?.querySelector('[data-keep]');
  if (el && el.contains(e.target)) { grab(el); down = true; x0 = e.clientX; }
});
addEventListener('pointermove', (e) => { if (down) { pull(e.clientX - x0); x0 = e.clientX; } });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (down) { down = false; ate = drop(); } });
addEventListener('click', (e) => { if (ate && e.isTrusted) { ate = false; e.stopPropagation(); e.preventDefault(); } }, true); // a turn is not a tap
