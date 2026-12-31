// What people on the mountain say, and the bubbles they say it in.
// A line is text, or [when it may be said, text]. {words} are filled in from how things are right now.
import { AMOS } from './amos.js';
import { enrol, lines, person } from './people.js';
const KEYS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], MODES = ['Lydian', 'major', 'Mixolydian', 'Dorian', 'minor', 'Phrygian'];
const cold = c => c.temp < 2, hot = c => c.temp > 24, weekday = c => !/^S/.test(c.day), moon = c => c.moonUp && c.clear, stars = c => c.night && c.clear;

/** The first ten people. Everyone else is in people.js. */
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

/** What anyone might say here and nowhere else */
export const LOCAL = lines(`
That’s the Bigelow Range over there. I’ve been calling it “those ones” for years.
On a clear day you can see Katahdin from the top. On the other days you can see your gloves.
I came for a weekend in 1986. I still haven’t unpacked properly.
You can ski off the back from the summit. You can’t ski back on.
[windy] {wind} km/h down here. So don’t ask what it’s doing at the summit.
[windy] They might put the top lift on hold. Sugarloaf keeps its hat on when it wants to.
[cold] {temp}. That’s what we call “firm” around here.
[cold] {temp}, and there’s a man over there in shorts. There’s always a man in shorts.
They say it’s the only place in the East you can ski above the trees. I went up. No trees. I checked.
The trees at the top are about up to my knee, and older than my grandmother.
Half these trails are named after logging. The other half feel like it.
Tote Road goes on for miles. I set off this morning. I’ve had lunch since.
You can take Tote Road from the top all the way to the bottom. It’s the long way. It’s the right way.
Hayburner’s where I found out I’m not as good as I thought. It was very fair about it.
Narrow Gauge isn’t narrow. I don’t know why nobody’s said anything.
I did Bubblecuffer once. I don’t know what it cuffs. I think it was me.
There’s a moose about. Big, blue, very polite. He held a door for me.
Amos shook my hand this morning. I’ve not washed the mitten.
It’s two and a half hours from the nearest anything. That’s why it’s good.
If you drive here at night, mind the moose. The other sort. They don’t hold doors.
You drive round that last bend and there it is, all at once. I say “oh” every time. Every time.
King Pine side’s quiet. I shouldn’t have told you that.
I like it over on West Mountain. It’s the slowest lift. You get to finish your sentences.
[clear] You could count every tree on Bigelow today. I got to nine.
[snowing] It’s coming in from the north-west. That’s the good direction. I read it on a mug.
[mild] {temp}. That’s spring. Somebody’ll be cooking something in the car park.
The river down there’s the Carrabassett. You can spell it however you like. Everybody does.
I asked for directions and he said “up”. I asked again and he said “upper”.
Everyone here’s got a sticker of this place on their car. I saw one in Portugal.
I’ve been up every lift today except one. I’m saving it. It’s good to have something.
My uncle cut some of these trails. He says that one’s crooked because of a sandwich.
There’s radio masts on the summit. If you stand still up there you feel like you’re about to be on.
[stars] No towns out here. That’s why there’s so many stars. They’ve got nowhere else to go.
[night] The groomers go out about now. From the village they look like slow stars.
[weekday] {day}. The mountain’s ours. I’d wave at somebody, but there’s only you.
[weekend] {day}’s the busy one. I had to wait for nearly a whole minute.
[fast] {top} km/h! I hope that was on something wide.
The snowfields hold it late. I’ve skied up there in May, in a T-shirt, on my own two sunburnt arms.
I don’t trust a forecast from anyone who can’t see the summit from their window.
`);

/** Shouted at someone going past. Short enough to read on the move. */
export const SHOUTS = [
  'Nice line!', 'Knees! Knees!', 'Left! Other left!', 'That was my sandwich spot!', 'Loud jacket!', 'Don’t tell my chiropractor!', 'I felt that from here!', 'You’re doing amazing. Whatever it is.', 'Go on then!', 'Lovely stuff!', 'Is it always this steep?', 'Wrong way! No, wait. Right way.', 'I could do that! I won’t.', 'Tell the bottom I said hi!', 'You’re in my photo now!', 'Someone’s late!',
  'Yes! That!', 'Looking good!', 'Save some for me!', 'Room for one more?', 'Mind the ice! It moves!', 'Wave if you’re all right!', 'I’ll have what they’re having!', 'You dropped your— no you didn’t!', 'Beautiful!', 'Send it! Gently!', 'Oh, that’s how you do it!', 'Say hello to Gerald!', 'Have you seen a red pole?', 'Was that the dog?', 'Lunch is at one!', 'Keep going!', 'Bend something!', 'That way’s nicer!', 'Good morning! Or whatever it is!', 'I was just about to do that!', 'Elbows!', 'Show-off! Do it again!', 'Don’t look at me, look at that!', 'Wheeeee!', 'Hiya!', 'You’ve got a fan!', 'It’s all downhill from here!', 'Lovely turn! Have you got another?',
  [c => c.kmh > 85, 'Somebody’s got a dinner booking!'], [c => c.kmh > 85, 'I’ve lost my eyebrows!'], [c => c.kmh > 95, '{kmh}! My car doesn’t do {kmh}!'], [c => c.kmh > 95, 'Hello-goodbye!'],
  [c => c.kmh < 25, 'That’s the right speed!'], [c => c.kmh < 25, 'You’ll see more that way!'], [c => c.trick, 'Who taught you that?'], [c => c.trick, 'I felt sick and proud!'], [c => c.trick, 'Encore!'],
  [c => c.crash, 'Nobody saw! I saw!'], [c => c.crash, 'You found the soft bit!'], [c => c.crash, 'Up you get!'], [c => c.crash, 'I do that one too!'], [c => c.night, 'Follow the shiny bit!'], [c => c.snowing, 'Free refills!'], [c => c.wind > 35, 'What? I can’t hear you!'],
  [c => c.kmh > 85, '{kmh} km/h! I saw that!'], [c => c.kmh > 85, 'Slow d— never mind!'], [c => c.kmh > 95, 'What was that?'], [c => c.kmh > 85, 'Your hat’s still at the top!'],
  [c => c.kmh < 25, 'No rush!'], [c => c.kmh < 25, 'I’ve seen glaciers with more hurry.'], [c => c.kmh < 25, 'Lovely day for a walk!'],
  [c => c.trick, '{trick}! Again!'], [c => c.trick, 'Do that again, I blinked!'], [c => c.trick, 'Ten out of eight!'], [c => c.trick, 'My turn next!'],
  [c => c.crash, 'You’ve got snow in your everything!'], [c => c.crash, 'The ground says hi!'], [c => c.crash, 'Best fall of the day!'], [c => c.crash, 'Still counts!'],
  [c => c.night, 'Nice headlamp, lighthouse!'], [c => c.night, 'It’s {time}! Go to bed!'], [c => c.night && c.moonUp, 'Mind the Moon!'], [c => c.aurora, 'Look UP!'],
  [cold, '{temp} and no scarf?'], [hot, '{temp}! In a helmet!'], [c => c.rain > .05, 'You’re wet! We’re all wet!'], [c => c.snowing, 'It’s going down your neck!'], [c => c.wind > 35, 'Hold on to your face!'],
  [c => c.kit === 1, 'Two planks! Greedy!'], [c => c.boost, 'Is that legal?'],
];
export const RIVALS = ['Sorry! Not sorry! Bit sorry!', 'Nice jacket. Bye.', 'I’ve got a sandwich riding on this.', 'Is this the finish? Is that?', 'You first. Then me, slightly before you.', 'My legs have gone. I’m doing this on principle.', 'Don’t look now, I’m catching you.', 'I can hear you smiling.', 'We should do this again. After I win.', 'Watch this bit. I fall over here.', 'Same time tomorrow?', 'I told everyone I was good at this.','On your left.', 'You again.', 'See you at the bottom.', 'That’s my line. You can borrow it.', 'I’m not racing. I’m winning.', 'Don’t mind me.', 'I had soup before this. Pray for us both.', 'After you. No, after me.', 'Is that your top speed or your polite one?', 'Tell my mum I was in front.'];
export const HIT = ['Oh, it’s like THAT, is it?', 'That went down my neck. All of it.', 'I was having such a nice day.', 'Ten points. Minus nine for the face.', 'My mother’s going to hear about this. She’ll be delighted.', 'You throw like someone with a brother.', 'Lucky shot. Do it again. No, don’t.', 'I felt that in my sandwich.', 'I’d started to trust you.', 'Fresh. Very fresh. Thank you.', 'I’ll get you at the bottom.', 'Is that your best one?','Hey! …Good arm.', 'I’ve got no gloves and a long memory.', 'You’ll never prove it was you. I will.', 'Right in the biscuit.', 'That’s how friendships start.', 'Do it again and I’m telling the mountain.', 'You were aiming at the tree. We’ll say you were aiming at the tree.'];
export const GARY = ['Not Gary!', 'He was just standing there!', 'I gave him that hat!', 'We’ll build him again. We always do.', 'He never hurt anybody.', 'That’s three Garys this week.', 'He looked so calm.', 'He’s everywhere now. That’s nice, in a way.','GARY! NO!', 'He had a family!', 'That took all morning!', 'Gary would’ve wanted this.'];

/** Everything a line may mention, from the state of the world */
export function context({ s = {}, w = {}, info, S, hill, tz, sky, kit, trick, crash, aurora }) {
  let time = '', day = ''; try { const o = { timeZone: tz }; time = new Date().toLocaleTimeString([], { ...o, hour: 'numeric', minute: '2-digit' }); day = new Date().toLocaleDateString('en', { ...o, weekday: 'long' }); } catch { time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); day = new Date().toLocaleDateString('en', { weekday: 'long' }); }
  const t = isFinite(w.temp) ? w.temp : isFinite(w.temp_month) ? w.temp_month : null, clear = (s.cloud ?? 0) < .6 && (s.haze ?? 0) < .6, up = clear && s.alt < -5 ? (sky?.planets ?? []).filter(p => p.alt > 8) : [];
  return { temp: t === null ? null : t, night: s.alt < -4, alt: s.alt, fists: (n => n < 2 ? 'one fist' : `${n} fists`)(Math.round(s.alt / 10)), wind: isFinite(w.wind) ? Math.round(w.wind * 3.6) : 0, rain: s.rain || 0, snowing: s.snow > .1, clear, moonUp: s.moonalt > 4, lit: Math.round((s.lit || 0) * 100), planets: up.length > 0, planet: up[0]?.name, aurora: aurora > .12,
    key: s.key === undefined ? 'tune' : `${KEYS[((s.key % 12) + 12) % 12]} ${MODES[s.mode] ?? 'major'}`, bpm: s.beat ? Math.round(60 / s.beat) : 60, hill, time, day, drop: Math.round(info.drop).toLocaleString(), notes: info.notes, falls: S.falls, top: Math.round(S.top * 3.6), kmh: Math.round(S.speed * 3.6), kit, trick, crash, boost: S.boost > 0, stopped: S.parked > .5 || S.foot > .5,
    snowy: S.snow > .5 };
}
const degrees = t => `${t < -.5 ? '−' : ''}${Math.abs(Math.round(t))} °C`;
export const fill = (text, c) => text.replace(/\{(\w+)\}/g, (_, k) => k === 'temp' ? degrees(c.temp) : c[k] ?? '');
const may = (l, c) => typeof l === 'string' || (l[0](c) && !/\{temp\}/.test(l[1]) || (c.temp !== null && l[0](c))), text = l => typeof l === 'string' ? l : l[1];
/** Deals lines without repeating one until all that fit have been used. Lines about right now come up more often. */
export class Deck {
  constructor(list) { this.list = list; this.used = new Set(); }
  draw(c, r = Math.random()) { let fit = this.list.filter(l => may(l, c) && !this.used.has(l)); if (!fit.length) { this.list.forEach(l => this.used.delete(l)); fit = this.list.filter(l => may(l, c)); } if (!fit.length) return ''; const live = fit.filter(l => typeof l !== 'string'), from = live.length && r < .62 ? live : fit, l = from[Math.floor(Math.random() * from.length)]; this.used.add(l); return fill(text(l), c); }
}

/** Speech bubbles, kept over whoever is speaking */
export class Talk {
  constructor(box) { this.box = box; this.now = []; this.decks = new Map(); }
  deck(list) { if (!this.decks.has(list)) this.decks.set(list, new Deck(list)); return this.decks.get(list); }
  who(v) { return v === 'amos' ? AMOS : person(v); }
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
