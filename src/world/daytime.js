// The midsummer day at 62° N (the sun hardly sets): where the sun stands, how far the eye opens to it, the tint of the
// light and the mist on the lake, at any hour. The clock runs in play, a minute a second; resting (src/interact/
// rest-until.js) takes it on to one of four hours (`TIMES`). Kept in the save (`clock`, hours).
const L = (sah, en, ru) => ({ sah, en, ru });
export const TIMES = {
  morning: { h: 6, sun: [11, 72], open: 0.95, tint: [0.98, 1, 1.05], mist: 1, icon: 'rise', name: L('Сарсыарда', 'Morning', 'Утро') },
  day: { h: 13.5, sun: [40, 215], open: 1, tint: [1, 1, 1], mist: 0, icon: 'day', name: L('Күнүс', 'Midday', 'День') },
  evening: { h: 20, sun: [8, 296], open: 0.9, tint: [0.97, 1, 1.05], mist: 0.12, icon: 'dusk', name: L('Киэһэ', 'Evening', 'Вечер') },
  night: { h: 23.5, sun: [1.6, 344], open: 0.66, tint: [0.76, 0.95, 1.3], mist: 0.75, icon: 'night', name: L('Үрүҥ түүн', 'White night', 'Белая ночь') },
};
const wrap = (x, n) => ((x % n) + n) % n;
export const hourOf = (save) => (save && Number.isFinite(save.clock) ? wrap(save.clock, 24) : (TIMES[save?.time] || TIMES.day).h);
// the part of the day an hour belongs to
export const partOf = (h) => (h < 3.5 || h >= 22 ? 'night' : h < 10 ? 'morning' : h < 18 ? 'day' : 'evening');
export const clockText = (h) => { const m = Math.floor(wrap(h, 24) * 12 + 1e-6) * 5; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }; // by five minutes

// The sun's azimuth (°) by the hour, and its height by the azimuth: low in the north at midnight, never quite down.
const AZ = [[-0.5, -16], [0.5, 0], [3, 36], [6, 72], [9.5, 122], [12.4, 182], [13.5, 215], [17, 260], [20, 296], [22, 324], [23.5, 344], [24.5, 360]];
const ROUND = [[0, 1.2], [30, 3], [72, 11], [110, 27], [150, 40], [182, 44], [215, 40], [260, 23], [296, 8], [322, 3.6], [344, 1.6]];
export function sunAt(az) {
  const n = ROUND.length, a = wrap(az, 360), at = (i) => { const j = wrap(i, n); return [ROUND[j][0] + 360 * Math.floor(i / n), ROUND[j][1]]; };
  let i = n - 1; while (ROUND[i][0] > a) i--;
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = p2[0] - p1[0], t = (a - p1[0]) / h;
  const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h;
  return [Math.max(1, (2 * t ** 3 - 3 * t * t + 1) * p1[1] + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * p2[1] + (t ** 3 - t * t) * m2), a];
}
function azimuthAt(h) {
  h = wrap(h, 24);
  let i = AZ.length - 2; while (AZ[i][0] > h) i--;
  const [a, b] = [AZ[i], AZ[i + 1]];
  return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]);
}
export const sunOf = (h) => sunAt(azimuthAt(h));
// the eye, the tint and the mist: held through the middle of the day and of the night, eased between
const KEYS = [[-0.5, 'night'], [2, 'night'], [6, 'morning'], [9.5, 'day'], [17, 'day'], [20, 'evening'], [23.5, 'night'], [26, 'night']];
function airAt(engine, h) {
  h = wrap(h, 24);
  let i = KEYS.length - 2; while (KEYS[i][0] > h) i--;
  const A = TIMES[KEYS[i][1]], B = TIMES[KEYS[i + 1][1]], t = (h - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]), k = t * t * (3 - 2 * t), mix = (a, b) => a + (b - a) * k;
  engine.open = mix(A.open, B.open); engine.mist.value = mix(A.mist, B.mist);
  engine.grade?.tint.value.set(...A.tint.map((a, n) => mix(a, B.tint[n])));
}
// the light of an hour, cheap enough for every frame (the sky's light on things follows at the next `engine.bakeSky`)
export function lightAt(engine, h) { airAt(engine, h); engine.moveSun(...sunOf(h)); }
// … and at once, everything drawn anew (loading, a cut)
export function setHour(engine, h) { airAt(engine, h); engine.setSun(...sunOf(h)); }
// hours from one to the other, going forward (within half an hour: a whole day and night)
export const hoursTo = (from, to) => { const d = wrap(to - from, 24); return d < 0.5 ? d + 24 : d; };

const DAY = 24 * 60; // s of play a day takes
const STEP = 0.5, SKY = 7; // s between the sun's steps (its shadows are drawn anew with it), and between new sky light on things
// The running clock. `h` = the hour; `held`: it stands (tests, a pinned sun).
export class Clock {
  constructor(engine, h, held = false) { this.engine = engine; this.h = h; this.held = held; this.t = 0; this.s = 0; }
  get part() { return partOf(this.h); }
  set(h) { this.h = wrap(h, 24); this.t = this.s = 0; }
  run(dt) {
    if (this.held) return;
    this.h = wrap(this.h + dt * 24 / DAY, 24);
    this.t += dt; this.s += dt;
    if (this.t < STEP) return;
    this.t = 0;
    const e = this.engine;
    lightAt(e, this.h);
    e.sunStep();
    if (this.s > SKY) { this.s = 0; e.bakeSky(); }
  }
}
