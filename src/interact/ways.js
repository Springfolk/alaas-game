// The round of nine hitching posts (src/world/ways.js, src/models/waypost.js): touching one marks it on the journal's
// map, from where it can be ridden to, and gives its birch-bark slip: a riddle (таабырын), answered by going to the
// thing itself and looking at it closer. Each answer leaves its keepsake in the journal; all nine, and the white cranes
// come to dance on the meadow below home, for good (`save.cranes`). State: save.ways (found posts), save.riddles { id: 0 held | 1 solved }.
import * as THREE from 'three/webgpu';
import { WAYS } from '../world/ways.js';
import RIDDLES from '../data/riddles.json';
import { yawTo } from '../util.js';
import { T } from '../ui/i18n.js';
import { nameIn, sakha } from '../ui/names.js';
import { BY_ID } from '../ui/ui.js';
import { keep } from '../ui/keepsake.js';

export const RIDDLE = RIDDLES.riddles;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// The place drawn for the first time stalls a phone's GPU for a few frames: resolves after 8 even ones (≤ 1.6 s).
const even = () => new Promise((ok) => {
  let n = 0, last = performance.now();
  const t0 = last, step = () => { const t = performance.now(); n = t - last < 30 ? n + 1 : 0; last = t; if (n >= 8 || t - t0 > 1600) ok(); else requestAnimationFrame(step); };
  requestAnimationFrame(step);
});

export class Ways {
  constructor(game) {
    this.game = game;
    const s = game.save;
    this.found = new Set(s.ways || []);
    this.held = s.riddles ||= {};
    this.posts = new Map();
    for (const it of game.world.interactables) if (it.way) { this.posts.set(it.way.id, it); this.dress(it); }
    this.markAct = { id: 'mark-way', icon: 'post', label: { sah: 'бэлиэтээ', en: 'mark this post', ru: 'отметить сэргэ' }, run: (g, it) => this.mark(it) };
    this.rideAct = { id: 'ride', icon: 'horse', label: { sah: 'айаннаа', en: 'ride on', ru: 'ехать дальше' }, run: async (g, it) => { game.ui.showJournal('map', true); game.ui.j.ways(); } };
  }
  dress(it) { const f = this.found.has(it.way.id); it.way.paper.visible = !f; it.way.mane.visible = f; }
  actFor(it) { return !it.way ? undefined : this.found.has(it.way.id) ? this.rideAct : this.markAct; }

  async mark(it) {
    const g = this.game, id = it.way.id, r = RIDDLE.find((x) => x.way === id);
    this.found.add(id);
    g.save.ways = [...this.found];
    if (r && this.held[r.id] === undefined) this.held[r.id] = 0;
    g.audio?.play('ribbon', it.target.getWorldPosition(new THREE.Vector3()));
    // the slip comes off its thread to the eye, and the book opens on it
    const p = it.way.paper, from = p.position.clone(), to = p.parent.worldToLocal(g.engine.camera.getWorldPosition(new THREE.Vector3()).add(g.engine.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.35)));
    await g.interact.hands.anim(0.55, (k) => { p.position.lerpVectors(from, to, k * k * (3 - 2 * k)); p.scale.setScalar(1 + k * 0.4); });
    p.position.copy(from); p.scale.setScalar(1);
    this.dress(it);
    g.audio?.play('page');
    g.persist();
    if (r) g.ui.showJournal('riddles', false, r.id);
  }

  // Looking closer at a thing in the world: does it answer a riddle in hand?
  looked(id, it) {
    if (!it || it.way) return;
    const got = RIDDLE.filter((r) => this.held[r.id] === 0 && r.answers.includes(id));
    if (!got.length) return;
    const g = this.game;
    for (const r of got) this.held[r.id] = 1;
    const n = RIDDLE.filter((r) => this.held[r.id] === 1).length, all = n === RIDDLE.length;
    if (all) g.save.cranes = true;
    g.persist();
    setTimeout(() => {
      g.audio?.play(all ? 'khomus' : 'khomus-pluck');
      if (all) setTimeout(() => g.world.life.kytalyk?.come(), 2500);
      g.ui.toast(`${got.map((r) => keep(r.id)).join('')}<div><b>${g.tt(all ? T.allSolved : T.solved)}</b><small>${got.map((r) => { const L = g.state.lang, a = sakha(r.answer, L); return `${L === 'sah' ? r.sah : r[L]} — ${L === 'sah' ? a : `${nameIn(BY_ID[id], L)} (${a})`}`; }).join('<br>')}</small></div>`, all ? 9000 : 5200, 'say');
    }, 700);
  }

  // Riding to a found post: the view goes dark on the hooves and opens there.
  async ride(id) {
    const g = this.game, w = WAYS.find((x) => x.id === id), dip = document.getElementById('dip');
    if (!w || !this.found.has(id) || this.riding) return;
    this.riding = true;
    g.closeUI();
    g.interact.seat.up(); g.interact.seat.k = 0;
    g.player.frozen = true;
    dip.classList.add('ride', 'on');
    g.audio?.play('ride');
    await wait(620);
    const dx = w.face[0] - w.x, dz = w.face[1] - w.z, d = Math.hypot(dx, dz);
    // set down beside the post, looking where it looks
    const x = w.x - dx / d * 2.7 - dz / d * 0.75, z = w.z - dz / d * 2.7 + dx / d * 0.75;
    g.player.place(x, z, yawTo(w.face[0] - x, w.face[1] - z));
    g.engine.adaptFast = 1.6;
    g.engine.did?.('travel');
    g.guide.clear();
    await wait(1400);
    await even();
    dip.classList.remove('on');
    g.player.frozen = false;
    this.riding = false;
    setTimeout(() => dip.classList.remove('ride'), 900);
  }
}
