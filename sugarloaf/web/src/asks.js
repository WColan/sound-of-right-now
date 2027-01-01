// What Amos would like, three things a day. Chosen from the day, the weather and what has been ridden, and the same all day. None of them can be failed, and tomorrow there are three more.
import { shuffle } from './people.js';
const cold = c => c.temp !== null && c.temp < -5, m = n => `${n.toLocaleString()} m`;
/**
 * most: how many it takes. can: whether it could be done today. plain: on the menu, `p` being what was picked. say: how Amos asks. on: what counts towards it.
 * c: temp, wind, night, clear, planets, fresh (metres of new snow), gate (whether this lift is running)
 */
export const ASKS = {
  trail: { kind: 0, most: 1, plain: p => `Ride ${p}`, say: p => `Could you ride ${p} for me? I’d like to know how it is today.`, thanks: 'So that’s how it is up there. I’ll tell the others. There are others.' },
  drop: { kind: 1, most: 1500, unit: m, plain: () => 'Ride 1,500 m of vertical', say: () => 'I’d like fifteen hundred metres of downhill today. Not from me. From you.', thanks: 'Fifteen hundred metres. I felt every one of them, standing here.' },
  trails: { kind: 1, most: 4, plain: () => 'Ride 4 different trails', say: () => 'Ride four different trails. I can never choose, and you’ve got the feet for it.', thanks: 'Four! And they all end down here with me. Very well laid out.' },
  moguls: { kind: 1, most: 8, whole: true, plain: () => 'Link 8 turns in moguls', say: () => 'Somebody made a lot of lumps up on Ripsaw. See if you can join up eight turns in them.', thanks: 'Eight in a row. I did one once. It took the afternoon.' },
  powder: { kind: 1, most: 400, unit: m, can: c => c.fresh > .05, plain: () => 'Ride 400 m of powder', say: () => 'There’s new snow in the woods and nobody’s been in it. Four hundred metres. Mind the trees. Some are friends.', thanks: 'You’ve still got some of it on you. Good.' },
  glade: { kind: 1, most: 1, plain: () => 'Ride a glade', say: () => 'Ride one of the glades for me. That’s my kind of trail. Mostly trees.', thanks: 'Did you see anybody I know?' },
  summit: { kind: 1, most: 1, can: c => c.wind < 60, plain: () => 'Stand on the summit', say: () => 'Go and stand on the very top for me. It’s a walk from the Timberline chair. I don’t do ladders or summits.', thanks: 'Was it still there? Good. That’s all I wanted to know.' },
  lift: { kind: 1, most: 1, plain: p => `Ride the ${p} lift`, say: p => `Would you take the ${p} lift? It gets lonely.`, thanks: 'I saw it going round. It looked happier.' },
  fives: { kind: 2, most: 5, plain: () => '5 high fives', say: () => 'Five high fives, please. People put their hands out. I can’t, I’d have somebody over.', thanks: 'Five! I could hear them from here. Well, one of them.' },
  talk: { kind: 2, most: 4, plain: () => 'Talk to 4 people', say: () => 'Say hello to four people for me. I start conversations, but they mostly take photographs.', thanks: 'What did they say? No, don’t tell me. I’ll ask them.' },
  down: { kind: 2, most: 1, plain: () => 'Ride a run with someone', say: () => 'Ask somebody to ride down with you. It’s the same hill. It’s shorter, though.', thanks: 'Two of you came down. I counted twice.' },
  fire: { kind: 2, most: 1, can: c => cold(c) || c.night, plain: () => 'Sit at a fire', say: () => 'Go and sit by a fire for a bit. I’m not allowed. It’s the scarf.', thanks: 'You smell of smoke. That’s a compliment, from a moose.' },
  sky: { kind: 2, most: 1, can: c => c.clear, plain: () => 'Look through a telescope', say: () => 'Have a look through one of the telescopes and tell me what’s out there. My eyes are on the sides.', thanks: 'That far away? And it still comes out every night. Good for it.' },
  snowman: { kind: 2, most: 1, plain: () => 'Throw a snowball at a snowman', say: () => 'There’s a snowman up there who’s been looking at me. One snowball. He’ll understand.', thanks: 'He’ll be back tomorrow. He always is. But thank you.' },
};
/** One about a place, one about riding, one about everything else. `trails` are those that could be asked for, with those not ridden yet first. */
export function choose(day, c, trails, lifts) {
  const of = kind => shuffle(Object.keys(ASKS).filter(k => ASKS[k].kind === kind && (ASKS[k].can?.(c) ?? true)), day * 3 + kind)[0], ridden = trails.filter(t => !t.fresh), fresh = trails.filter(t => t.fresh), pool = shuffle(fresh.length ? fresh : ridden, day), easy = pool.filter(t => t.rate < 2), pick = (trails.length - fresh.length < 12 && easy.length ? easy : pool)[0];
  return [0, 1, 2].map(of).map(k => k === 'trail' ? { k, p: pick.i } : k === 'lift' ? { k, p: shuffle(lifts, day)[0] } : { k });
}

/** Today's three, and how far along they are */
export class Asks {
  /** `log`: see log.js. `names`: what a trail and a lift are called, by number. */
  constructor(log, names, done = () => {}) { Object.assign(this, { log, names, done }); }
  get today() { return this.log.save.get('log')?.d; }
  /** Settles what is asked today, once a day */
  set(day, c, trails, lifts) { if (this.today?.day === day) return; this.log.change(o => { o.d = { day, a: choose(day, c, trails, lifts), n: {} }; }); }
  what(q) { return q.p === undefined ? '' : this.names[q.k](q.p); }
  get list() { const d = this.today; return (d?.a ?? []).filter(q => Object.hasOwn(ASKS, q.k)).map(q => { const o = ASKS[q.k], n = Math.min(o.most, d.n[q.k] || 0); return { ...q, n, done: n >= o.most, plain: o.plain(this.what(q)), say: o.say(this.what(q)), thanks: o.thanks, so: o.most > 1 && n && n < o.most ? `${o.unit ? o.unit(Math.floor(n)) : n} of ${o.unit ? o.unit(o.most) : o.most}` : '' }; }); }
  /** Something that may count. `p`: which trail or lift. `whole`: this many at once, not added up. */
  add(k, n = 1, p) {
    const d = this.today, q = d?.a.find(q => q.k === k); if (!q || n <= 0 || q.p !== undefined && this.what(q) !== p) return; const o = ASKS[k], was = d.n[k] || 0; if (was >= o.most) return; const now = Math.min(o.most, o.whole ? Math.max(was, n) : was + n); if (now === was) return; this.log.change(x => { x.d.n[k] = now; }); if (now < o.most) return;
    const all = this.list.every(q => q.done); if (all) this.log.find(String(d.day), d.day, 'k'); this.done(this.list.find(x => x.k === k), all);
  }
  /** How many days he has had all three */
  get days() { return Object.keys(this.log.all.k).length; }
}
