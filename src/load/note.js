// What the load is doing right now, for the loading screen (src/ui/loading.js): any load step says `note(kind, name)`.
export const notes = { last: null, stage: '', on: null };
export function note(kind, name = '') { if (notes.on) notes.on(kind, String(name)); else notes.last = [kind, String(name)]; }
