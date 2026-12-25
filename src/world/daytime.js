// The four times of the midsummer day at 62° N (the sun hardly sets): each a place of the sun, how far the eye opens
// to it and the mist lying on the lake. Chosen by resting on a bench (src/interact/rest-until.js); kept in the save.
const L = (sah, en, ru) => ({ sah, en, ru });
export const TIMES = {
  morning: { sun: [11, 72], open: 0.95, tint: [0.98, 1, 1.05], mist: 1, icon: 'rise', name: L('Сарсыарда', 'Morning', 'Утро') },
  day: { sun: [40, 215], open: 1, tint: [1, 1, 1], mist: 0, icon: 'day', name: L('Күнүс', 'Midday', 'День') },
  evening: { sun: [8, 296], open: 0.9, tint: [0.97, 1, 1.05], mist: 0.12, icon: 'dusk', name: L('Киэһэ', 'Evening', 'Вечер') },
  night: { sun: [1.6, 344], open: 0.66, tint: [0.76, 0.95, 1.3], mist: 0.75, icon: 'night', name: L('Үрүҥ түүн', 'White night', 'Белая ночь') },
};
export const timeOf = (save) => (TIMES[save?.time] ? save.time : 'day');
export function setTime(engine, id, sun = true) {
  const t = TIMES[id] || TIMES.day;
  engine.open = t.open; engine.grade?.tint.value.set(...t.tint); engine.mist.value = t.mist;
  if (sun) engine.setSun(...t.sun);
}
// The midsummer sun's height over its round, by azimuth (°): low in the north at midnight, never quite down.
const ROUND = [[0, 1.2], [30, 3], [72, 11], [110, 27], [150, 40], [182, 44], [215, 40], [260, 23], [296, 8], [322, 3.6], [344, 1.6]];
export function sunAt(az) {
  const n = ROUND.length, a = ((az % 360) + 360) % 360, at = (i) => { const j = ((i % n) + n) % n; return [ROUND[j][0] + 360 * Math.floor(i / n), ROUND[j][1]]; };
  let i = n - 1; while (ROUND[i][0] > a) i--;
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = p2[0] - p1[0], t = (a - p1[0]) / h;
  const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h;
  return [Math.max(1, (2 * t ** 3 - 3 * t * t + 1) * p1[1] + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * p2[1] + (t ** 3 - t * t) * m2), a];
}
// The light `k` of the way from one time to the next, going forward (the same one again: a whole day and night)
export function passTime(engine, from, to, k) {
  const A = TIMES[from], B = TIMES[to], turn = turnOf(from, to), e = Math.min(1, Math.max(0, k)), mix = (a, b) => a + (b - a) * e;
  const noon = from === to ? Math.sin(Math.PI * e) * 0.5 : 0; // round the clock: half way through it is another time
  const M = TIMES[from === 'night' ? 'day' : 'night'], via = (a, b, m) => mix(a, b) * (1 - noon) + m * noon;
  engine.open = via(A.open, B.open, M.open); engine.mist.value = via(A.mist, B.mist, M.mist);
  engine.grade?.tint.value.set(...A.tint.map((a, i) => via(a, B.tint[i], M.tint[i])));
  engine.moveSun(...sunAt(A.sun[1] + turn * e));
}
export const turnOf = (from, to) => (((TIMES[to].sun[1] - TIMES[from].sun[1]) % 360) + 360) % 360 || 360;
