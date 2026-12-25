// The four times of the midsummer day at 62° N (the sun hardly sets): each a place of the sun, how far the eye opens
// to it and the mist lying on the lake. Chosen by resting on a bench (src/interact/rest-until.js); kept in the save.
const L = (sah, en, ru) => ({ sah, en, ru });
export const TIMES = {
  morning: { sun: [11, 72], open: 0.95, tint: [0.98, 1, 1.05], mist: 1, icon: 'rise', name: L('Сарсыарда', 'Morning', 'Утро') },
  day: { sun: [40, 215], open: 1, tint: [1, 1, 1], mist: 0, icon: 'day', name: L('Күнүс', 'Midday', 'День') },
  evening: { sun: [8, 296], open: 0.9, tint: [1.03, 1, 0.97], mist: 0.12, icon: 'dusk', name: L('Киэһэ', 'Evening', 'Вечер') },
  night: { sun: [1.6, 344], open: 0.66, tint: [0.76, 0.95, 1.3], mist: 0.75, icon: 'night', name: L('Үрүҥ түүн', 'White night', 'Белая ночь') },
};
export const timeOf = (save) => (TIMES[save?.time] ? save.time : 'day');
export function setTime(engine, id, sun = true) {
  const t = TIMES[id] || TIMES.day;
  engine.open = t.open; engine.grade?.tint.value.set(...t.tint); engine.mist.value = t.mist;
  if (sun) engine.setSun(...t.sun);
}
