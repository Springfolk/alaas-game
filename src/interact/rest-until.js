// Resting: sat on a bench, the player may wait for another time of the day (src/world/daytime.js). A second tap while
// sitting opens the choice (index.html #rest); the view closes its eyes and opens on the new light.
import { TIMES, setTime, timeOf } from '../world/daytime.js';
import { icon } from '../ui/icons.js';
import { T } from '../ui/i18n.js';

export class RestUntil {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('rest');
    this.act = { id: 'rest', icon: 'dusk', label: { sah: 'сынньан', en: 'rest a while', ru: 'отдохнуть' }, run: async () => this.show() };
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-time]');
      if (b) this.until(b.dataset.time); else if (!e.target.closest('.rest-in') || e.target.closest('[data-act=close]')) game.closeUI();
    });
  }
  show() {
    const g = this.game, now = timeOf(g.save);
    this.el.querySelector('h2').textContent = g.tt(T.restUntil);
    this.el.querySelector('.rest-row').innerHTML = Object.entries(TIMES).map(([id, t]) => `<button data-time="${id}" class="rt-${id}${id === now ? ' on' : ''}"><i>${icon(t.icon)}</i><span>${g.tt(t.name)}</span></button>`).join('');
    g.ui.openRest();
  }
  async until(id) {
    const g = this.game, dip = document.getElementById('dip');
    if (this.busy) return;
    this.busy = true;
    g.closeUI();
    dip.classList.add('ride', 'on');
    await new Promise((ok) => setTimeout(ok, 700));
    g.save.time = id;
    setTime(g.engine, id);
    g.engine.adaptFast = 2;
    g.persist();
    await new Promise((ok) => setTimeout(ok, 900));
    dip.classList.remove('on');
    setTimeout(() => dip.classList.remove('ride'), 900);
    this.busy = false;
  }
}
