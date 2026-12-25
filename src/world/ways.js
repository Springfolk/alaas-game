// The hitching posts (сэргэ) round the alaas: found by touch, then ridden to from the journal's map
// (src/interact/ways.js). Each holds a birch-bark slip with a riddle (src/data/riddles.json `way`).
const L = (sah, en, ru) => ({ sah, en, ru });

// (x, z) of the post; `face`: what the rider looks at on arriving
export const WAYS = [
  { id: 'home', x: 16.5, z: -204.2, face: [-2, -205], name: L('Сайылык', 'Summer homestead', 'Сайылык') },
  { id: 'lake', x: 0, z: -72, face: [15, 40], name: L('Күөл кытыла', 'Lake shore', 'Берег озера') },
  { id: 'birch', x: -232, z: -114, face: [-248, -128], name: L('Ытык хатыҥ', 'The sacred birch', 'Священная берёза') },
  { id: 'winter', x: 246, z: -110, face: [268, -96], name: L('Кыстык', 'Winter place', 'Зимник') },
  { id: 'north', x: -72, z: -322, face: [-20, -230], name: L('Хоту тыа', 'North forest', 'Северный лес') },
  { id: 'west', x: -118, z: 48, face: [15, 40], name: L('Арҕаа кытыл', 'West shore', 'Западный берег') },
  { id: 'south', x: 24, z: 172, face: [0, -205], name: L('Соҕуруу хонуу', 'South meadow', 'Южный луг') },
  { id: 'east', x: 306, z: 64, face: [120, 20], name: L('Илин тыа саҕата', 'East forest edge', 'Восточная опушка') },
  { id: 'edge', x: -212, z: 186, face: [-60, 60], name: L('Арҕаа тыа саҕата', 'West forest edge', 'Западная опушка') },
];
