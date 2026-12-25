// What the journal holds that has not been looked at yet, a number for each of its leaves: things found, jobs done,
// riddles got or solved. The small journal of the play view shows their sum, each tab its own (docs/ui.md).
import { WORKS } from '../interact/work/list.js';

const done = (g) => WORKS.filter((j) => j.done(g.state.work || {})).map((j) => j.id);
const seen = (g) => (g.save.read ||= { finds: g.save.seen ?? 0, work: done(g), riddles: { ...g.save.riddles } }); // (a save from before: all but its finds counts as read)

export function news(g) {
  const s = seen(g), r = g.save.riddles || {};
  return { finds: Math.max(0, g.state.found.size - s.finds), work: done(g).filter((id) => !s.work.includes(id)).length, riddles: Object.keys(r).filter((id) => r[id] !== s.riddles[id]).length };
}
// a leaf has been looked at
export function read(g, tab) {
  const s = seen(g);
  if (tab === 'finds') s.finds = g.state.found.size; else if (tab === 'work') s.work = done(g); else if (tab === 'riddles') s.riddles = { ...g.save.riddles };
}
