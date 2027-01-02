// Three saves on this device. Each has names of its own in the browser's storage, so changing over only changes which names are read: nothing is copied, and nothing can be lost on the way.
// The first has the names there were before there were slots. Only the first also goes to the player's other devices; the rest stay here.
// The same file in SNOW and Sugarloaf: change both. What differs is in `PLACE`, in store.js.
export const SLOTS = 3;
const which = app => `${app}-slot`, read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
/** Read once, as the page opens. Another page open on another slot goes on writing to its own. */
export function inUse(app) { try { const n = Number(localStorage.getItem(which(app))); return Number.isInteger(n) && n >= 1 && n <= SLOTS ? n : 1; } catch { return 1; } }
export const named = (box, n) => n === 1 ? box : `${box}@${n}`;
const time = (at, now = Date.now()) => new Date(at).toLocaleString([], { ...(new Date(at).toDateString() === new Date(now).toDateString() ? {} : { day: 'numeric', month: 'short' }), hour: 'numeric', minute: '2-digit' }), many = n => `${n} ${n === 1 ? 'Moment' : 'Moments'}`;
export class Slots {
  constructor(save, place, shared = !!globalThis.claude?.use) { Object.assign(this, { save, place, shared }); }
  /** In words: whether it is being kept, when it last was, and where */
  state(now = Date.now()) {
    const { disk, far, synced, set } = this.save, at = Math.max(disk.at, ...Object.values(set).map(s => s?.at || 0)); if (!disk.ok) return { ok: false, text: 'Not saving. This browser is out of space, or blocks saving.' };
    return { ok: true, text: `Saves by itself, ${far && synced ? 'on this device and in Claude' : 'on this device'}.${at ? ` Last saved ${time(at, now)}.` : ''}` };
  }
  list() {
    return Array.from({ length: SLOTS }, (_, i) => {
      const n = i + 1, box = named(this.place.boxes[0], n); if (n === this.place.n) return { n, used: true, empty: false, drop: false, text: `In use, ${many(this.save.moments.length)}` };
      const set = read(`${box}:set`), all = Object.values(read(`${box}:moments`) ?? {}).filter(m => m && !m.gone), at = Math.max(0, ...Object.values(set ?? {}).map(s => s?.at || 0), ...all.map(m => m.at || 0)), empty = !set && !all.length;
      return { n, used: false, empty, drop: !empty && this.may(n), text: empty ? 'Empty' : `${many(all.length)}${at ? `, ${time(at)}` : ''}` };
    });
  }
  /** Not the one in use. Nor the first where it is kept in Claude too, since it would only come back from there. */
  may(n) { return Number.isInteger(n) && n >= 1 && n <= SLOTS && n !== this.place.n && !(n === 1 && this.shared); }
  /** The slot to open next time. The page has to be loaded again after this. False if the browser wouldn't keep it. */
  use(n) { if (!Number.isInteger(n) || n < 1 || n > SLOTS || n === this.place.n) return false; try { localStorage.setItem(which(this.place.app), n); return inUse(this.place.app) === n; } catch { return false; } }
  async drop(n) {
    if (!this.may(n)) throw new Error(`Slot ${n} can't be deleted`); const { boxes, spare = [], old = [] } = this.place;
    for (const k of Object.keys(localStorage)) if (boxes.some(b => k.startsWith(`${named(b, n)}:`)) && !spare.includes(k) || n === 1 && old.includes(k)) localStorage.removeItem(k);
    await new Promise(ok => { try { const r = indexedDB.deleteDatabase(named(boxes[0], n)); r.onsuccess = r.onerror = r.onblocked = ok; } catch { ok(); } });
  }
  /** The list on the Save page. `riding` says if a ride would be ended, `go` changes over, `done` is told after one is deleted. */
  draw(box, { riding, go, done }) {
    const button = (words, sure, f) => { const b = document.createElement('button'); b.textContent = words; b.onclick = () => { if (!sure || b.dataset.sure) return f(); b.dataset.sure = 1; b.textContent = sure; }; return b; };
    box.replaceChildren(...this.list().map(({ n, used, empty, drop, text }) => {
      const d = document.createElement('div'), t = document.createElement('b'), s = document.createElement('small'); t.textContent = `Slot ${n}`; s.textContent = text; d.append(t, s);
      if (!used) d.append(button(empty ? 'New game' : 'Play', riding ? 'End this ride' : '', () => go(n))); if (drop) d.append(button('Delete', `Delete slot ${n} for good`, async () => { await this.drop(n); done(); })); return d;
    }));
  }
}
