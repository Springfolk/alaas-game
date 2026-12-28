// What the journal holds that has not been looked at yet, for each of its leaves: things found (their ids, in order:
// one read is no longer new), jobs done, riddles got or solved. The small journal of the play view shows their sum,
// each tab its own (docs/ui.md).
import { WORKS } from '../interact/work/list.js';

const done = (g) => WORKS.filter((j) => j.done(g.state.work || {})).map((j) => j.id);
function seen(g) {
  const s = (g.save.read ||= { finds: g.save.seen ?? 0, work: done(g), riddles: { ...g.save.riddles } }); // (a save from before: all but its finds counts as read)
  s.unread ||= [...g.state.found].slice(s.finds);
  return s;
}

export function news(g) {
  const s = seen(g), r = g.save.riddles || {};
  return { finds: s.unread.length, work: done(g).filter((id) => !s.work.includes(id)).length, riddles: Object.keys(r).filter((id) => r[id] !== s.riddles[id]).length };
}
export const unread = (g) => seen(g).unread;
export function found(g, id) { const s = seen(g); if (!s.unread.includes(id)) s.unread.push(id); }
// its text has been opened
export function looked(g, id) { const s = seen(g); s.unread = s.unread.filter((x) => x !== id); s.finds = g.state.found.size - s.unread.length; }
// a leaf has been looked at
export function read(g, tab) {
  const s = seen(g);
  if (tab === 'finds') { s.unread = []; s.finds = g.state.found.size; } else if (tab === 'work') s.work = done(g); else if (tab === 'riddles') s.riddles = { ...g.save.riddles };
}
