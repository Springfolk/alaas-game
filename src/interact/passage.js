// Waiting, seen: the view leaves the body (indoors up with the hearth's smoke and out over the roof, outdoors straight
// up), goes round over the land while the sun moves on, the clouds run and the shadows swing, and settles back. Each
// waking has a flight of its own: over the mist towards the sunrise, high above the running cloud shadows at noon,
// into the low sun at evening, low round the smokes in the white night; the same time again is a whole day and night.
// It is the game's own camera and light (src/ui/stage.js `fly`, src/world/daytime.js `lightAt`): nothing new is drawn.
import * as THREE from 'three/webgpu';
import { TIMES, lightAt, setHour, hoursTo } from '../world/daytime.js';
import { ALAAS } from '../world/terrain.js';
import { clamp, ease, smooth } from '../util.js';

const D2R = Math.PI / 180;
// h, r: over the ground and out from the place (m) at the start and the end of the round; fov; tilt: how far the view
// looks down (°; the place in the lower third, the sky over it); arc: how far round it goes (°); off: the end's angle
// from the sun's line (°), the place between the eye and the sun
const FLIGHTS = {
  morning: { h: [26, 9], r: [44, 34], fov: 64, tilt: [14, 3], arc: 150, off: 20 },
  day: { h: [12, 46], r: [38, 62], fov: 66, tilt: [4, 24], arc: 170, off: 140 },
  evening: { h: [24, 10], r: [46, 36], fov: 62, tilt: [12, 2], arc: 160, off: -20 },
  night: { h: [30, 11], r: [44, 36], fov: 64, tilt: [15, 4], arc: 140, off: 24 },
  round: { h: [16, 26], r: [40, 48], fov: 66, tilt: [7, 11], arc: 330, off: 20 },
};
const RISE = 3.6, FALL = 3.4, ROOM = 1.1; // s: up, back down, the look up at the smoke indoors
const mix = (a, b, k) => a + (b - a) * k;
const _o = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Passage {
  constructor(game) { this.game = game; this.on = false; }
  get dip() { return document.getElementById('dip'); }

  // Away and back, from the hour `from` to the time `to` (TIMES); resolves once the eye is the body's again.
  go(from, to) {
    const g = this.game, eng = g.engine, w = g.world, P = g.player.pos, cam = eng.camera;
    const house = g.audio?.houseAt?.(P.x, P.z) || w.placed.find((p) => (p.model === 'urasa' || p.model === 'balagan') && Math.hypot(P.x - p.x, P.z - p.z) < 6) || null;
    const hours = hoursTo(from, TIMES[to].h), F = FLIGHTS[hours > 23 ? 'round' : to], turn = hours * 15, span = 6.5 + 7.5 * turn / 360;
    const body = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov };
    // where it starts over: the roof's smoke, or the body
    const mid = new THREE.Vector3(house ? house.x : P.x, 0, house ? house.z : P.z), box = house && new THREE.Box3().setFromObject(house.object);
    mid.y = w.groundAt(mid.x, mid.z);
    const out = house ? new THREE.Vector3(mid.x, box.max.y + 1.2, mid.z) : body.p;
    // the round: it ends with the place between the eye and the sun (or as the flight says), and turns with the sun
    const a1 = (TIMES[to].sun[1] + 180 + F.off) * D2R, a0 = a1 - F.arc * (0.6 + 0.4 * Math.min(1, turn / 240)) * D2R;
    const total = RISE + span + FALL;
    const wooded = (x, z) => 20 * smooth(ALAAS.r - 45, ALAAS.r + 10, Math.hypot(x - ALAAS.x, z - ALAAS.z)); // over the trees there
    let t = house ? -ROOM : 0, speed = 1, dipped = false, baked = 0, landed = false, done;
    this.on = true;
    document.body.classList.add('aloft');
    w.optimized?.hold(box ? box.expandByScalar(2) : null);
    const step = Math.max(0.35, eng.leanEnv ? 0.9 : 0.35); // s between new skylights on things
    const skip = () => { speed = 5; };
    const keys = ['keydown', 'pointerdown', 'touchstart'];
    const arm = setTimeout(() => keys.forEach((k) => addEventListener(k, skip, { once: true })), 900); // any key or tap hurries it
    const end = () => {
      clearTimeout(arm); keys.forEach((k) => removeEventListener(k, skip));
      eng.pass = 1; if (g.audio) g.audio.aloft = 0;
      w.optimized?.hold(null);
      this.on = false; document.body.classList.remove('aloft');
      done();
    };
    const round = (k, p, q) => { // the round's eye, `k` of the way
      const e = ease(k), a = mix(a0, a1, mix(k, e, 0.35)), r = mix(F.r[0], F.r[1], e), x = mid.x + Math.sin(a) * r, z = mid.z - Math.cos(a) * r, far = wooded(x, z);
      p.set(x, Math.max(w.groundAt(x, z), mid.y - 2) + mix(F.h[0], F.h[1], e) + far, z);
      return q.setFromEuler(_e.set(-(mix(F.tilt[0], F.tilt[1], e) + far) * D2R, Math.atan2(p.x - mid.x, p.z - mid.z), 0, 'YXZ'));
    };
    g.stage.fly((dt, pos, quat) => {
      const d = Math.min(dt, 0.1) * speed;
      t += d;
      // the time itself: from the climb on, done as the way down begins
      const k = clamp((t - RISE * 0.45) / (total - FALL * 0.75 - RISE * 0.45), 0, 1), day = ease(k), run = Math.sin(Math.PI * clamp(k, 0, 1));
      eng.pass = landed ? 1 : 1 + 55 * run;
      if (g.audio) g.audio.aloft = clamp(Math.min(t / 1.6, (total - t) / 1.6), 0, 1);
      if (!landed) {
        if (k >= 1) { landed = true; lightAt(eng, TIMES[to].h); eng.bakeSkySoon(); } else if (k > 0) {
          lightAt(eng, from + hours * day);
          if ((baked += Math.min(dt, 0.1)) > step) { baked = 0; eng.bakeSkySoon(); }
        }
      }
      // indoors the eye looks up after the smoke, the view goes dark a moment, and it is over the roof
      if (house && (t < 0 || t > total)) {
        const u = t < 0 ? ease(clamp((t + ROOM) / ROOM, 0, 1)) : 1 - ease(clamp((t - total) / ROOM, 0, 1));
        if (t > -0.22 && t < 0 && !dipped) { dipped = true; this.dip.classList.add('on'); }
        if (t > total && dipped) { dipped = false; eng.adaptFast = 0.5; setTimeout(() => this.dip.classList.remove('on'), eng.phone ? 340 : 160) /* (a phone: the room's first frames stay in the dark) */; }
        pos.copy(body.p); pos.y += u * 0.35;
        _e.setFromQuaternion(body.q, 'YXZ'); _e.x = mix(_e.x, 0.95, u); _e.z = 0;
        quat.setFromEuler(_e);
        if (t > total + ROOM) { end(); return null; }
        return body.fov;
      }
      if (house && t >= 0 && dipped && t < 1) { dipped = false; eng.adaptFast = 0.6; setTimeout(() => this.dip.classList.remove('on'), 120); }
      if (house && t > total - 0.24 && !dipped) { dipped = true; this.dip.classList.add('on'); }
      if (!house && t >= total) { end(); return null; }
      const s = clamp(t / total, 0, 1), away = ease(clamp(t / RISE, 0, 1)) * ease(clamp((total - t) / FALL, 0, 1)); // 0 at the start's place, 1 on the round
      round(s, _o, _q);
      // up first, then out; down the same way
      pos.set(mix(out.x, _o.x, away * away), mix(out.y, _o.y, 1 - (1 - away) ** 1.6), mix(out.z, _o.z, away * away));
      const floor = w.groundAt(pos.x, pos.z) + 1.2; // (never into a slope)
      if (away > 0.15 && pos.y < floor) pos.y = floor;
      if (house) quat.setFromEuler(_e.set(-0.05, Math.atan2(_o.x - mid.x, _o.z - mid.z), 0, 'YXZ')).slerp(_q, ease(clamp(away * 1.3, 0, 1))); // over the roof: already turned the round's way
      else quat.slerpQuaternions(body.q, _q, ease(clamp(away * 1.15, 0, 1)));
      return mix(body.fov, F.fov, away);
    }, () => { if (!landed) setHour(eng, TIMES[to].h); this.dip.classList.remove('on'); end(); }); // (cut short: src/ui/stage.js `close`)
    return new Promise((ok) => { done = ok; });
  }
}
