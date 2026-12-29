// The journal's work log: each job, the thing it is done at (`find`, among the interactables), its glyph and what
// the save has counted of it (`made`: [glyph, count, unit]; `save.work`, written by Work.count). `steps`: the three
// things a job leads to, each [count, how many of it], with its picture (assets/ui/level/<job>-<1…3>.webp). Plain data: the
// journal (src/ui/journal.js) draws it.
const L = (sah, en, ru) => ({ sah, en, ru });

export const WORKS = [
  {
    id: 'split', name: L('Мас хайытыы', 'Splitting firewood', 'Колка дров'), entry: 'ottuk-mas',
    find: (i) => i.rounds, icon: 'axe',
    done: (w) => w.rounds > 0,
    steps: [['rounds', 1], ['billets', 24], ['stacked', 20]],
    made: (w) => [['round', w.rounds || 0], ['log', w.billets || 0], ['stack', w.stacked || 0]],
  },
  {
    id: 'fish', name: L('Туу', 'The fish trap', 'Верша'), entry: 'tuu',
    find: (i) => i.gap, icon: 'trap',
    done: (w) => w.mundu > 0,
    steps: [['mundu', 1], ['mundu', 25], ['mundu', 75]],
    made: (w) => [['fish', w.mundu || 0]],
  },
  {
    id: 'hay', name: L('От охсуу', 'Mowing', 'Покос'), entry: 'hay-making',
    find: (i) => i.thing?.kind === 'scythe' || /scythe post/.test(i.label?.en || ''), icon: 'scythe',
    done: (w) => w.mown > 0,
    steps: [['mown', 1], ['raked', 60], ['haystacks', 1]],
    made: (w) => [['scythe', Math.round(w.mown || 0), ' m²']],
  },
  {
    id: 'tuos', name: L('Туос үлэтэ: тордуйа', 'Birch-bark work: a torduya', 'Работа с берестой: тордуйа'), entry: 'birch-bark',
    find: (i) => i.bark, icon: 'fold',
    done: (w) => w.torduya > 0,
    steps: [['torduya', 1], ['berries', 30], ['torduya', 3]],
    made: (w) => [['fold', w.torduya || 0], ['berry', w.berries || 0]],
  },
  {
    id: 'gather', name: L('Хаппыт мас хомуйуу', 'Gathering dry wood', 'Сбор сушняка'), entry: 'ottuk-mas',
    find: (i) => i.drywood !== undefined, icon: 'log',
    done: (w) => w.drywood > 0,
    steps: [['drywood', 1], ['drywood', 10], ['drywood', 30]],
    made: (w) => [['log', w.drywood || 0]],
  },
  {
    id: 'forge', name: L('Уус кыһата', 'At the forge', 'У горна'), entry: 'blacksmith',
    find: (i) => i.act?.id === 'forge', icon: 'hammer',
    done: (w) => w.hammer > 0,
    steps: [['hammer', 1], ['blades', 1], ['blades', 5]],
    made: (w) => [['hammer', w.hammer || 0], ['check', w.blades || 0]],
  },
  {
    id: 'kymys', name: L('Кымыһы хамнатыы', 'Churning kymys', 'Взбивание кумыса'), entry: 'kymys',
    find: (i) => i.act?.id === 'churn', icon: 'churn',
    done: (w) => w.churn > 0,
    steps: [['churn', 1], ['kymys', 1], ['kymys', 5]],
    made: (w) => [['churn', w.churn || 0], ['cup', w.kymys || 0]],
  },
];
// the steps reached, by name: a job's own id for the first, then `<id>2`, `<id>3`
export const reached = (w) => WORKS.flatMap((j) => j.steps.map(([k, n], i) => ((w[k] || 0) >= n || (!i && j.done(w)) ? j.id + (i ? i + 1 : '') : null)).filter(Boolean));
