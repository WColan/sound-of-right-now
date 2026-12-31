// What people on the mountain say, and the bubbles they say it in.
// A line is text, or [when it may be said, text]. {words} are filled in from how things are right now.
const KEYS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], MODES = ['Lydian', 'major', 'Mixolydian', 'Dorian', 'minor', 'Phrygian'];
const cold = c => c.temp < 2, hot = c => c.temp > 24, weekday = c => !/^S/.test(c.day), moon = c => c.moonUp && c.clear, stars = c => c.night && c.clear;

import { enrol, lines, person } from './people.js';
/** The first ten people, each with something they would like to do (invite.js). Everyone else is in people.js. */
export const FOLK = [
  { name: 'Ines', lines: [ // keeps the lift going
    'I fix the lift. It fixes me. We take turns.',
    'Everybody thanks the mountain. Nobody thanks the cable.',
    'Lift takes a while. That’s the part people remember, funnily enough.',
    'New ramps every morning. I’ve never once seen who builds them. I’ve stopped asking.',
    [c => c.wind > 25, '{wind} km/h of wind. The chairs swing. That’s them being happy.'],
    [weekday, 'It’s {day}. You’d be amazed how many people are ill today and also up here.'],
    'I still use a plumb line on the towers. It doesn’t mind who’s holding it.',
    'If the rail’s cold, don’t lick it. Ask me how I know. Actually, don’t.',
    'Down is a two-minute decision. Up is where you get to think about it.'] },
  { name: 'Otto', lines: [ // measures things
    [c => c.temp !== null, '{temp}. I’ve got four thermometers. That’s the one I like.'],
    'It’s {drop} metres from top to bottom. Your knees count each one separately.',
    [c => !c.night && c.alt > 3, 'Hold your fist out at arm’s length. That’s ten degrees of sky. The Sun’s about {fists} up.'],
    [c => c.wind > 0, 'Wind’s {wind} km/h. I wrote it down. Then it changed. That’s my whole job.'],
    [c => c.top > 60, 'You touched {top} km/h earlier. I touched six. We both had a nice time.'],
    'A snowflake can take an hour to grow. You just ran over a few million hours.',
    'I split the day in three. Work, sleep, and being some use to somebody. The last one overruns.',
    'I counted the notes on this run. {notes}. I didn’t have to. Nobody has to do anything.',
    [cold, 'Sound’s slower in the cold. That’s why my jokes land late.']] },
  { name: 'Pip', lines: [ // eight years old
    'Do a flip.', 'My dad says you can’t do a flip here. My dad can’t do a flip anywhere.',
    'I named all the snowmen. They’re all called Gary. It’s easier.',
    'I’ve had three hot chocolates and I can hear colours.',
    'When I grow up I’m going to be this tall.',
    'My dad fixed a stranger’s car and told me not to tell anyone. So.',
    'If you fall over and nobody sees, do you still have to be brave?',
    [c => c.falls > 1, 'You’ve fallen over {falls} times. I counted. I wasn’t being mean, I was being accurate.'],
    [c => c.moonUp, 'The Moon’s been following me all day.'],
    'I asked the mountain how old it is and it didn’t say anything. So, old.'] },
  { name: 'Marguerite', lines: [ // retired, cold feet, no hurry
    'Everybody’s racing to the bottom. The bottom’s where the car park is.',
    'You either stopped because you fell or because you wanted to. From up here it looks the same.',
    'The mountain has done nothing all day. Look how many people came.',
    'I used to be fast. Then I used to be early. Now I’m here, which is better than both.',
    'You get your corners knocked off eventually. That’s what other people are for.',
    'My knees forecast better than the satellite. The satellite has no knees.',
    [c => c.temp !== null, 'They say {temp}. My feet have asked for a second opinion.'],
    [c => c.temp < 0, 'Ice is only slippery because its surface never quite makes up its mind to freeze. I find that comforting.'],
    'You can’t ride the same slope twice. I’ve tried. It had moved.'] },
  { name: 'Dev', lines: [ // hears everything
    'It’s in {key} at the moment. I don’t pick, I just stand in it.',
    'Hear the drums? That’s you. Slow down and they leave. Bit clingy, if you ask me.',
    '{bpm} beats a minute. Try landing on one. It sounds better than it looks.',
    'Same tune as yesterday, different weather. That’s most of music, honestly.',
    'Those lights in the air are notes. Take them in order and you owe someone a royalty.',
    'You do hear the music, right? Good. Good, good, good.',
    'Every mountain’s got its own tune. {hill}’s is the only one I can hum.',
    'The best bit of a jump is the gap. Ask any drummer.'] },
  { name: 'Carol', lines: [ // came for something else
    'I was told there’d be a gift shop.',
    'Nobody invited me. I just asked, and they let me in. Apparently that’s how it works.',
    'It’s called {hill}. I asked why. Nobody knows. Nobody’s even embarrassed about it.',
    'I’ve taken four hundred photos today. One’s of my thumb. It’s the best one.',
    'Is this the queue for the toilet? I’ve been in it since nine.',
    'I asked for a beach. The app said “close enough”.',
    'Which way’s down? Don’t laugh. It’s a real question if you’ve just had soup.',
    [c => c.sand, 'So this is a beach. It’s just that the sea’s running very late.'],
    [weekday, 'It’s {day}. I’m in a meeting right now, technically.'],
    'It’s {time}. Nobody’s looking for me yet. That’s the dream, isn’t it?'] },
  { name: 'Anselm', lines: [ // looks up
    [moon, 'The Moon’s {lit}% lit. The rest’s still there. It’s just not performing.'],
    [moon, 'That moonlight left a second and a third ago. Practically live.'],
    [stars, 'Some of that light set off before lifts were invented, and it still got here first.'],
    [c => stars(c) && c.planets, 'See the one that isn’t twinkling? That’ll be {planet}. Planets don’t fidget.'],
    [c => c.aurora, 'Green is oxygen, a hundred kilometres up. It’s the only neon sign I respect.'],
    [c => c.night && !c.clear, 'It’s all still up there behind the cloud. Clouds are just the sky’s curtains.'],
    [c => !c.night, 'The stars are out right now, you know. You just can’t see them for the one.'],
    [c => !c.night, 'Sunlight’s eight minutes old when it gets here. Everything you’re looking at is slightly late.'],
    [c => c.night, 'First time I came up here it was pitch dark. All I asked for was a bit more light.'],
    'We only ever get one side of the Moon. I think that’s a healthy boundary.',
    'There’s a telescope at the top and one at the bottom. The sky’s about the same from both. The company isn’t.'] },
  { name: 'Juno', lines: [ // has opinions on surfaces
    [c => c.snowy, 'Snow’s got no colour of its own. It just can’t choose which one to keep.'],
    [c => c.snowy && c.temp < -6, 'Hear it squeak? That’s how you know it’s properly cold. Below about minus ten it sings.'],
    [c => c.snowy && c.temp > 3, 'This is spring snow. It’s soup with ambition.'],
    [c => c.sand, 'Sand’s just mountain that finished.'],
    [c => c.ash, 'The ground here used to be a liquid. I try not to bring it up.'],
    [c => c.green, 'Wheels on grass. Somewhere a groundskeeper just sat up in bed.'],
    [c => c.kit === 0, 'Boards go sideways to go straight. I respect that in a person, too.'],
    [c => c.kit === 1, 'Two skis is just a board with trust issues.'],
    'I wax this board every night. It’s never finished. It’s only smoother than it was.',
    'I’ve owned nine helmets and one head. I look after the head.',
    'Don’t fight the turn. The turn was there first.'] },
  { name: 'Bo', lines: [ // slow, on purpose
    'I’m the slowest one here. Undefeated.',
    'Slow is also a speed. It’s one of the main ones.',
    'You’re missing the good bit. It’s all good bit. That’s the problem with fast.',
    'I left the top this morning. I’m expecting me around four.',
    'I like to leave things square with people before I set off. Then there’s no rush.',
    'I once overtook someone. They were having lunch. I still tell people.',
    [c => c.stopped, 'You stopped! On purpose! Do you know how rare that is?'],
    'An echo’s just the mountain agreeing with you.',
    'Everything looks closer when you’re not trying to get there.'] },
  { name: 'Wren', lines: [ // came for the birds
    'I came for the birds. The birds left when you started whooping.',
    'Shh. No, it’s gone. It was you. You were the noise.',
    'Firs hold their branches low so the snow slides off. I’ve tried it. It doesn’t work with shoulders.',
    'A raven watched you come down just now. It’s told the others.',
    [c => c.night, 'An owl can hear a mouse under the snow. It could definitely hear you.'],
    [c => c.rain > .05, 'Ducks call this “fine”.'],
    'Sit still for ten minutes and the mountain starts up again like you’re not here. Best show on {hill}.',
    'I keep a list of everything I’ve seen. You’re between a finch and a different finch.'] },
];

enrol(FOLK);

/** What anyone might say on these mountains and nowhere else */
export const LOCAL = lines(`
They change the mountain every time you look at the map. I’ve stopped looking at the map.
There’s twelve places to go down here. I’ve been to eleven. I’m saving one for a bad day.
Listen. No, properly. You can hear the weather in it. That’s what the tune is.
[night] When the lights change with the music, don’t fight it. Just turn when it says.
Every note you ride through is one somebody left there for you. That’s what I’ve decided.
Do you ever ring the bell up in the village? You should. It’s in tune.
There’s a telescope up here somewhere. I looked at Saturn. It looked busy.
The man on the stall won’t take money. I’ve tried. He looked hurt.
I sat on one of those flat stones for ten minutes. A hare came. We didn’t discuss it.
There’s ten people up here everybody seems to know. One of them asked me to go slowly. I’d nothing else on.
If you see a flag at the finish, somebody did something kind. That’s how I read it.
[windy] {wind} km/h. That’s why the tune’s in such a hurry.
[rain] It’s raining a bit. Hear the plinky bits? That’s us.
[clear] On a day like this the whole thing goes up a key. Or I do.
[snowing] Every flake’s landing on the beat. I’ve been checking. It’s most of them.
[night] It’s {time}. The mountain sounds different at {time}. Lower. Like it’s whispering.
I went through the tunnel and sang one note. It’s still in there.
Somebody rode over the roof of my house this morning. I waved. It’s that kind of village.
[weekday] {day}. I’m meant to be somewhere. This is somewhere.
They say it’s {hill} from here. I say it’s {hill} from everywhere, if you wait.
`);

/** Shouted at someone going past. Short enough to read on the move. */
export const SHOUTS = [
  'Yes! That!', 'Looking good!', 'Save some for me!', 'Room for one more?', 'Wave if you’re all right!', 'I’ll have what they’re having!', 'You dropped your— no you didn’t!', 'Beautiful!', 'Send it! Gently!', 'Oh, that’s how you do it!', 'Say hello to Gerald!', 'Have you seen a red pole?',
  [c => c.kmh > 85, 'Somebody’s got a dinner booking!'], [c => c.kmh > 85, 'I’ve lost my eyebrows!'], [c => c.kmh > 95, '{kmh}! My car doesn’t do {kmh}!'], [c => c.kmh > 95, 'Hello-goodbye!'],
  [c => c.kmh < 25, 'That’s the right speed!'], [c => c.kmh < 25, 'You’ll see more that way!'], [c => c.trick, 'Who taught you that?'], [c => c.trick, 'I felt sick and proud!'], [c => c.trick, 'Encore!'],
  [c => c.crash, 'Nobody saw! I saw!'], [c => c.crash, 'You found the soft bit!'], [c => c.crash, 'Up you get!'], [c => c.crash, 'I do that one too!'], [c => c.night, 'Follow the shiny bit!'], [c => c.snowing, 'Free refills!'], [c => c.wind > 35, 'What? I can’t hear you!'],
  'Nice line!', 'Knees! Knees!', 'Left! Other left!', 'That was my sandwich spot!', 'Loud jacket!', 'Don’t tell my chiropractor!', 'I felt that from here!', 'You’re doing amazing. Whatever it is.', 'Go on then!', 'Lovely stuff!', 'Is it always this steep?', 'Wrong way! No, wait. Right way.', 'I could do that! I won’t.', 'Tell the bottom I said hi!', 'You’re in my photo now!', 'Someone’s late!',
  [c => c.kmh > 85, '{kmh} km/h! I saw that!'], [c => c.kmh > 85, 'Slow d— never mind!'], [c => c.kmh > 95, 'What was that?'], [c => c.kmh > 85, 'Your hat’s still at the top!'],
  [c => c.kmh < 25, 'No rush!'], [c => c.kmh < 25, 'I’ve seen glaciers with more hurry.'], [c => c.kmh < 25, 'Lovely day for a walk!'],
  [c => c.trick, '{trick}! Again!'], [c => c.trick, 'Do that again, I blinked!'], [c => c.trick, 'Ten out of eight!'], [c => c.trick, 'My turn next!'],
  [c => c.crash, 'You’ve got snow in your everything!'], [c => c.crash, 'The ground says hi!'], [c => c.crash, 'Best fall of the day!'], [c => c.crash, 'Still counts!'],
  [c => c.night, 'Nice headlamp, lighthouse!'], [c => c.night, 'It’s {time}! Go to bed!'], [c => c.night && c.moonUp, 'Mind the Moon!'], [c => c.aurora, 'Look UP!'],
  [cold, '{temp} and no scarf?'], [hot, '{temp}! In a helmet!'], [c => c.rain > .05, 'You’re wet! We’re all wet!'], [c => c.snowing, 'It’s going down your neck!'], [c => c.wind > 35, 'Hold on to your face!'],
  [c => c.sand, 'Bring a bucket!'], [c => c.ash, 'Technically lava!'], [c => c.green, 'Mind the daisies!'], [c => c.kit === 1, 'Two planks! Greedy!'], [c => c.boost, 'Is that legal?'],
];
export const RIVALS = ['On your left.', 'You again.', 'See you at the bottom.', 'That’s my line. You can borrow it.', 'I’m not racing. I’m winning.', 'Don’t mind me.', 'I had soup before this. Pray for us both.', 'After you. No, after me.', 'Is that your top speed or your polite one?', 'Tell my mum I was in front.'];
export const HIT = ['Hey! …Good arm.', 'I’ve got no gloves and a long memory.', 'You’ll never prove it was you. I will.', 'Right in the biscuit.', 'That’s how friendships start.', 'Do it again and I’m telling the mountain.', 'You were aiming at the tree. We’ll say you were aiming at the tree.'];
export const SELLER = ['On the house. The house is a tent.', 'It’s mostly sugar. So’s courage.', 'Somebody’s already paid for yours. No, I’m not going to say who.', 'That’s the last one. I say that every time.', 'Careful, it’s hotter than you are fast.', 'Drink it here. The view’s included.', 'No charge. You looked like you were about to do something silly.'];
export const DOORS = ['Three knocks. Now that’s how you do a door. Still no.', 'Somebody has to stay by the door. Today it’s me.', 'We’re not a shop. People keep asking.', 'Is it about the music? It’s not us.', 'Nobody’s home!', 'Come back when you’ve got biscuits.', 'If you’re the wind again, very funny.', 'You’ve got the wrong house. They’re all the wrong house.', 'One minute! …No, I’ve decided against it.', 'Did you walk here? Uphill? Voluntarily?'];
export const TENT = ['You can’t knock on a tent.', 'I heard “knock knock”. Out loud. You said it out loud.', 'I’m asleep. This is me talking in my sleep.'];
export const GARY = ['GARY! NO!', 'He had a family!', 'That took all morning!', 'Gary would’ve wanted this.'];
export const BELL = ['Every time. Every single time.', 'Is it lunch? It had better be lunch.', 'That’s in tune with everything else. Did you notice?', 'Do it again. The birds had only just settled.', 'Somebody’s getting married. Or there’s soup.'];
export const HORN = ['I nearly dropped my soup!', 'He’ll come back for that, you know. He loves that machine.', 'That’s an A if you’re generous.', 'Loud! I liked it.', 'Every goat for a mile just looked up.'];

/** Everything a line may mention, from the state of the world */
export function context({ s = {}, w = {}, info, S, hill, tz, sky, kit, trick, crash, aurora }) {
  let time = '', day = ''; try { const o = { timeZone: tz }; time = new Date().toLocaleTimeString([], { ...o, hour: 'numeric', minute: '2-digit' }); day = new Date().toLocaleDateString('en', { ...o, weekday: 'long' }); } catch { time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); day = new Date().toLocaleDateString('en', { weekday: 'long' }); }
  const t = isFinite(w.temp) ? w.temp : isFinite(w.temp_month) ? w.temp_month : null, clear = (s.cloud ?? 0) < .6 && (s.haze ?? 0) < .6, up = clear && s.alt < -5 ? (sky?.planets ?? []).filter(p => p.alt > 8) : [];
  return { temp: t === null ? null : t, night: s.alt < -4, alt: s.alt, fists: (n => n < 2 ? 'one fist' : `${n} fists`)(Math.round(s.alt / 10)), wind: isFinite(w.wind) ? Math.round(w.wind * 3.6) : 0, rain: s.rain || 0, snowing: s.snow > .1, clear, moonUp: s.moonalt > 4, lit: Math.round((s.lit || 0) * 100), planets: up.length > 0, planet: up[0]?.name, aurora: aurora > .12,
    key: s.key === undefined ? 'tune' : `${KEYS[((s.key % 12) + 12) % 12]} ${MODES[s.mode] ?? 'major'}`, bpm: s.beat ? Math.round(60 / s.beat) : 60, hill, time, day, drop: Math.round(info.drop).toLocaleString(), notes: info.notes, falls: S.falls, top: Math.round(S.top * 3.6), kmh: Math.round(S.speed * 3.6), kit, trick, crash, boost: S.boost > 0, stopped: S.parked > .5 || S.foot > .5,
    snowy: S.snow > .5, sand: S.snow < .5 && info.earth === 1, ash: S.snow < .5 && info.earth === 2, green: S.snow < .5 && info.earth === 0 };
}
const degrees = t => `${t < -.5 ? '−' : ''}${Math.abs(Math.round(t))} °C`;
export const fill = (text, c) => text.replace(/\{(\w+)\}/g, (_, k) => k === 'temp' ? degrees(c.temp) : c[k] ?? '');
// Nobody talks about snow where there isn't any
const bare = (l, c) => c.snowy === false && /\b(snow|powder|ice|icy|slush)/i.test(typeof l === 'string' ? l : typeof l[1] === 'string' ? l[1] : ''), may = (l, c) => typeof l === 'string' ? !bare(l, c) : !bare(l, c) && (l[0](c) && !/\{temp\}/.test(l[1]) || (c.temp !== null && l[0](c))), text = l => typeof l === 'string' ? l : l[1];
/** Deals lines without repeating one until all that fit have been used. Lines about right now come up more often. */
export class Deck {
  constructor(list) { this.list = list; this.used = new Set(); }
  draw(c, r = Math.random()) { let fit = this.list.filter(l => may(l, c) && !this.used.has(l)); if (!fit.length) { this.list.forEach(l => this.used.delete(l)); fit = this.list.filter(l => may(l, c)); } if (!fit.length) return ''; const live = fit.filter(l => typeof l !== 'string'), from = live.length && r < .62 ? live : fit, l = from[Math.floor(Math.random() * from.length)]; this.used.add(l); return fill(text(l), c); }
}

/** Speech bubbles, kept over whoever is speaking */
export class Talk {
  constructor(box) { this.box = box; this.now = []; this.decks = new Map(); }
  deck(list) { if (!this.decks.has(list)) this.decks.set(list, new Deck(list)); return this.decks.get(list); }
  who(v) { return person(v); }
  /** `at` gives the place in the world to speak from. A speaker's new line replaces their last. */
  /** `aside`: a line of small text at the edge of the sky, for when the slope has to stay in sight. Only ever one thing at a time. */
  say(id, at, words, { name = '', stay = 0, aside = false } = {}) {
    if (!words) return; for (const b of [...this.now]) this.drop(b);
    const e = document.createElement('div'); e.className = 'say' + (aside ? ' aside' : ''); if (name) { const n = document.createElement('small'); n.textContent = name; e.append(n); } e.append(words); this.box.append(e);
    // Balanced lines are shorter than the box they were given
    const r = document.createRange(), wide = n => { r.selectNodeContents(n); return r.getBoundingClientRect().width; }, k = Math.max(wide(e.lastChild), name ? wide(e.firstChild.firstChild) : 0) / (e.getBoundingClientRect().width || 1); if (k > 0) { const w = Math.ceil(k * e.offsetWidth) + 1; e.style.boxSizing = 'content-box'; e.style.width = w + 'px'; }
    const b = { id, at, e, aside, left: stay || 1.6 + words.length * .052, x: 0, y: 0, seen: false }; this.now.push(b); return b;
  }
  drop(b) { this.now = this.now.filter(x => x !== b); b.e.classList.add('gone'); setTimeout(() => b.e.remove(), 260); }
  /** Riding off: nothing stays over the slope */
  hush() { for (const b of this.now) if (!b.aside) this.drop(b); }
  clear() { this.now.forEach(b => b.e.remove()); this.now = []; }
  speaking(id) { return this.now.some(b => b.id === id); }
  update(dt, cam, v, W, H) {
    for (const b of [...this.now]) {
      if ((b.left -= dt) < 0) { this.drop(b); continue; } if (b.aside) continue; const p = b.at(); v.set(p.x, p.y, p.z).project(cam); const seen = v.z < 1 && Math.abs(v.x) < 1.3 && Math.abs(v.y) < 1.6; if (seen) { b.x = (v.x + 1) / 2 * W; b.y = (1 - v.y) / 2 * H; b.seen = true; } else if (!b.seen) { b.e.style.visibility = 'hidden'; continue; }
      // Gone by already: finish the sentence at the edge of the picture
      if (!seen) b.left = Math.min(b.left, 1.1); b.w ??= b.e.offsetWidth; b.h ??= b.e.offsetHeight; const x = Math.min(W - b.w / 2 - 10, Math.max(b.w / 2 + 10, b.x)), y = Math.min(H - 20, Math.max(b.h + 64, b.y)); b.e.style.visibility = ''; b.e.style.transform = `translate(${(x - b.w / 2).toFixed(1)}px,${(y - b.h).toFixed(1)}px)`; b.e.style.setProperty('--tail', `${Math.min(b.w - 20, Math.max(20, b.x - x + b.w / 2)).toFixed(0)}px`); b.e.classList.toggle('past', !seen);
    }
  }
}
