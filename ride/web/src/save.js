// One save, which writes itself. It is kept on this device and, where the page runs inside Claude, in the artifact's own database too, under the player's own private part of it.
// Everything in it can be put together with another copy in any order: settings by which is newer, Moments by their ids. What is deleted leaves a mark, so another device can't bring it back. Each deletion and each return from a copy adds one to `n`, and the higher number is right everywhere.
import { PLACE, best, better, keep, old } from './store.js';
import { named } from './slots.js';
const BOX = named(PLACE.boxes[0], PLACE.n), AT = { set: `${BOX}:set`, moments: `${BOX}:moments`, pics: BOX };
const ID = /^[\w.~:@+-]{1,150}$/, JPG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, TEXT = ['kind', 'name', 'hill', 'spot', 'from', 'tz', 'weather', 'moon', 'music', 'doing'], NUMS = ['at', 'lat', 'lon', 'face'], thing = v => typeof v === 'object' && !Array.isArray(v);
/** What is remembered between visits, and what each may look like */
const SETS = { kit: v => v === 0 || v === 1, face: v => Number.isInteger(v) && v >= 0 && v < 12, view: v => typeof v === 'string', seen: thing, heard: thing, with: thing, looks: thing, home: v => thing(v) && Number.isFinite(v.lat) && Number.isFinite(v.lon) };
const get = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } }, /** Whether the last write was kept, and when */
  disk = { ok: true, at: 0 }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); disk.at = Date.now(); return disk.ok = true; } catch { return disk.ok = false; } }, /** What only ever grows, so two copies are put together rather than one taken over the other: who there has been an ending with, and what they had on */
  both = (a, b) => { const o = {}; for (const k of [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].sort()) { const v = Math.max(...[a?.[k], b?.[k]].filter(Number.isFinite)); if (Number.isFinite(v)) o[k] = v; } return o; }, GROWS = new Set(['with', 'looks']), wait = ms => new Promise(r => setTimeout(r, ms)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Pictures are too big for the small store, so they have one of their own. Memory stands in where a browser won't allow it. */
export function shelf() {
  let db; const spare = new Map(), open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open(AT.pics, 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
  const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const q = f(d.transaction('pics', mode).objectStore('pics')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  return { get: async k => { try { return await run('readonly', s => s.get(k)) ?? spare.get(k); } catch { return spare.get(k); } }, set: async (k, v) => { try { await run('readwrite', s => s.put(v, k)); } catch { spare.set(k, v); } }, del: async k => { spare.delete(k); try { await run('readwrite', s => s.delete(k)); } catch {} } };
}
/** Takes in a Moment from elsewhere, and only the parts of it that belong */
export function tidy(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !ID.test(m.id)) return null; const n = Number.isInteger(m.n) && m.n > 0 ? m.n : m.gone ? 1 : 0; if (m.gone) return { id: m.id, gone: 1, n }; const o = { id: m.id }; if (n) o.n = n;
  for (const k of NUMS) if (Number.isFinite(m[k])) o[k] = m[k]; for (const k of TEXT) if (typeof m[k] === 'string') o[k] = m[k].slice(0, 120); if (m.pic) o.pic = 1; return o.at && o.name ? o : null;
}

export class Save {
  constructor(pics = shelf()) {
    this.pics = pics; this.on = () => {}; this.set = get(AT.set, {}); this.list = {}; for (const m of Object.values(get(AT.moments, {}))) { const t = tidy(m); if (t) this.list[t.id] = m.up ? { ...t, up: 1 } : t; } this.far = null; this.synced = 0;
    // What was kept before there was one save
    if (PLACE.n !== 1) return; const pick = get('ride-pick'), seen = get('ride:seen'); let view = null; try { view = localStorage.getItem('ride:view'); } catch {} for (const [k, v] of [['kit', pick?.kit], ['face', pick?.face], ['seen', seen], ['view', view]]) if (v !== undefined && v !== null && SETS[k](v) && !this.set[k]) this.set[k] = { v, at: 1 };
  }
  /** Tried each time it is asked for: a browser may be full or blocked before anything here has failed to be written */
  get disk() { const k = `${BOX}:try`; let room = true; try { localStorage.setItem(k, '.'.repeat(1024)); } catch { room = false; } try { localStorage.removeItem(k); } catch {} return { ...disk, ok: disk.ok && room }; }
  get(k, or) { return this.set[k]?.v ?? or; }
  put(k, v) { if (same(this.set[k]?.v, v)) return; this.set[k] = { v: JSON.parse(JSON.stringify(v)), at: Date.now() }; put(AT.set, this.set); this.soon(); }
  /** Newest first */
  get moments() { return Object.values(this.list).filter(m => !m.gone).sort((a, b) => b.at - a.at); }
  /** Already met, or met and deleted */
  has(id) { return id in this.list; }
  write() { for (const m of Object.values(get(AT.moments, {}))) this.take(m); put(AT.moments, this.list); } // another tab may have added some
  take(m) { const t = tidy(m); if (!t) return false; const mine = this.list[t.id]; if (!mine) { this.list[t.id] = t; return true; } if ((t.n || 0) > (mine.n || 0)) { this.list[t.id] = t; if (t.gone) this.pics.del(t.id); return true; } if (t.pic && !mine.gone && !mine.pic) mine.pic = 1; return false; }
  async add(m, jpg) { const t = tidy(m); if (!t || this.has(t.id)) return null; if (jpg && JPG.test(jpg)) { t.pic = 1; this.list[t.id] = t; await this.pics.set(t.id, jpg); } this.list[t.id] = t; this.write(); this.on(); this.soon(); navigator.storage?.persist?.().catch(() => {}); return t; }
  drop(id) { this.list[id] = { id, gone: 1, n: (this.list[id]?.n || 0) + 1 }; this.pics.del(id); this.write(); this.on(); this.soon(); }
  async picture(id) { if (!this.list[id]?.pic) return null; let jpg = await this.pics.get(id); if (!jpg && this.far) { try { jpg = (await this.at('pics', id).get()).data()?.jpg; } catch {} if (jpg && JPG.test(jpg)) this.pics.set(id, jpg); } return jpg && JPG.test(jpg) ? jpg : null; }
  best(key) { return best(key); }
  keep(key, day, r) { keep(key, day, r); (this.runs ??= new Set()).add(key); this.soon(); }

  // ---- A copy to keep
  async copy() { const pics = {}; for (const m of this.moments) { const jpg = await this.picture(m.id); if (jpg) pics[m.id] = jpg; } return JSON.stringify({ snow: 1, at: Date.now(), set: this.set, moments: this.moments.map(({ up, ...m }) => m), pics }); }
  /** Adds what a copy has that this doesn't, deleted Moments too. Nothing here is replaced by something older. Gives back how many Moments were added. */
  async load(text) {
    const c = JSON.parse(text); if (c?.snow !== 1 || !Array.isArray(c.moments)) throw new Error('Not a SNOW copy'); let n = 0; this.settle(c.set);
    for (const m of c.moments) { const t = tidy(m); if (!t || t.gone) continue; const jpg = c.pics?.[t.id]; if (typeof jpg === 'string' && JPG.test(jpg)) await this.pics.set(t.id, jpg); else delete t.pic; const mine = this.list[t.id]; delete t.n; if (mine?.gone) t.n = mine.n + 1; if (this.take(t)) n++; } this.write(); put(AT.set, this.set); this.on(); this.soon(); return n;
  }
  /** Settings from another copy, each kept if it is newer. A clock running ahead can't win for ever. */
  settle(set) { let any = false; for (const k in set ?? {}) { const o = set[k]; if (!Object.hasOwn(SETS, k) || !o || !Number.isFinite(o.at) || o.v === undefined || o.v === null || !SETS[k](o.v)) continue; const at = Math.min(o.at, Date.now()), mine = this.set[k]; if (GROWS.has(k) && mine) { const v = both(mine.v, o.v), most = Math.max(at, mine.at); if (!same(v, mine.v) || most !== mine.at) { this.set[k] = { v, at: most }; any = true; } continue; } if (at > (this.set[k]?.at ?? 0)) { this.set[k] = { v: o.v, at }; any = true; } } if (any) put(AT.set, this.set); return any; }

  // ---- The other place it is kept
  at(box, id) { return this.far.collection(`${this.root}/${box}`).doc(id); }
  /** Resolves once everything saved elsewhere has been read, or straight away if there is nowhere else */
  async join(claude) {
    if (PLACE.n !== 1 || !claude?.use) return false; /* the other slots stay on this device */ try { const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && await user?.id(); if (!id) return false; this.far = db; this.root = `data/users/${id}/save`; } catch { return false; } await this.sync(); return this.synced > 0;
  }
  soon(ms = 2500) { if (!this.far) return; clearTimeout(this.later); this.later = setTimeout(() => this.sync(), ms); }
  sync() {
    if (!this.far) return Promise.resolve(); this.again = true; return this.going ??= (async () => {
      try { while (this.again) { this.again = false; await this.round(); } this.synced = Date.now(); } catch (e) { if (/revoked|not_granted|capability|invalid/.test(e?.code)) this.far = null; else this.soon(6e4); console.warn('Save:', e?.code || e); } finally { this.going = null; this.on(); }
    })();
  }
  /** An answer from the database itself, not from a copy it may have been too quick to give */
  async fresh(ref) { for (let i = 0; i < 6; i++) { const s = await ref.get(); if (!s.metadata?.fromCache) return s; await wait(700 * (i + 1)); } throw { code: 'unavailable' }; }
  async round() {
    const root = this.far.doc(this.root), box = b => this.far.collection(`${this.root}/${b}`), theirs = (await this.fresh(root)).data()?.set ?? {}; this.settle(theirs); if (!same(this.sorted(theirs), this.sorted(this.set))) await root.set({ v: 1, set: this.set });
    if (!this.listed) {
      const there = new Set(); for (const d of (await this.fresh(box('moments'))).docs) { const m = d.data(); if (tidy(m)) { this.take(m); if ((m.n || 0) === (this.list[m.id].n || 0)) there.add(m.id); } } for (const m of Object.values(this.list)) there.has(m.id) ? m.up = 1 : delete m.up; this.write();
      for (const d of (await this.fresh(box('bests'))).docs) { const { key, r } = d.data() ?? {}; if (typeof key !== 'string' || !r || !Number.isFinite(r.v)) continue; if (old(key)) { await box('bests').doc(d.id).delete(); continue; } if (better(key, r, best(key))) keep(key, 0, r); } this.listed = true; this.on();
    }
    for (const m of Object.values(this.list).filter(m => !m.up)) {
      const { up, ...plain } = m; if (m.gone) { await this.at('moments', m.id).set(plain); await this.at('pics', m.id).delete(); } else { const jpg = m.pic && await this.pics.get(m.id); if (jpg) try { await this.at('pics', m.id).set({ jpg }); } catch (e) { if (!/quota|invalid/.test(e?.code)) throw e; delete plain.pic; } await this.at('moments', m.id).set(plain); } if (this.list[m.id] === m) { m.up = 1; this.write(); }
    }
    for (const key of [...this.runs ?? []]) { const r = best(key), doc = box('bests').doc(key.replace(/[^\w.:-]/g, '_')); /* too long a run goes without its ghost */ if (r) try { await doc.set({ key, r }); } catch (e) { if (!/quota|invalid/.test(e?.code)) throw e; await doc.set({ key, r: { ...r, run: undefined } }).catch(() => {}); } this.runs.delete(key); }
  }
  sorted(set) { return Object.keys(set).sort().map(k => [k, set[k].v, set[k].at]); }
  /** Asked again after a while away, in case another device has been out */
  back() { if (this.far && Date.now() - this.synced > 6e4) { this.listed = false; this.sync(); } }
}
