// Ten people, and the one thing each would like you to try. Whoever asks comes along.
// There is no way to fail one. Each has an ending, seen once you have both stopped, and whoever you have had one with can come along any time after that.

/**
 * ask: the first time, and on a later day. yes, no: what they say to each answer. now: said again while it is still to do. bye: when you go on alone.
 * here: as it begins, where it takes a while. stop: it has happened, and there is only stopping left to do. miss: over the line without it. done: the ending, then ends: two things to say back, each with their last word on it.
 * plain: the same thing in the corner and on the menu. kept: the Moment. kit: 0 snowboard, 1 skis. pace: the fastest they go, in metres a second.
 * view: what you both look at in the ending (line, sun, planet, down or up the mountain). front: the picture is of your faces. band: the ending has drums. flag: their colour, and what is drawn on it, in a square of 24.
 */
export const INVITES = {
  Ines: { kit: 1, view: 'down', front: true, flag: ['#c8872a', 'M4 19h5v-5h5V9h5V4'], stop: 'That’ll do. Stop here a second and turn round.', plain: 'walk uphill', kept: 'Walk with Ines', ask: ['Walk up a bit with me. I’ve only ever seen it from the lift.', 'Fancy walking up again? The lift can manage without me.'], replies: ['Let’s walk.', 'I’ll take the lift.'],
    yes: 'Good. No chairs. If I stop to look at a bolt, say something.', no: 'Good. Somebody has to, or I’m out of a job.', now: 'Uphill. The other way from the usual way.', done: 'That was about forty metres. The lift does that in no time, and it’s never once mentioned the view.', ends: ['It’s a good view.', 'It is. Twenty years I’ve hung above it. You have to stand in it.', 'My legs hurt.', 'Good. That’s them joining in.'], bye: 'Go on. There’s a bolt up there wants squaring away.' },
  Otto: { kit: 1, looks: true, view: 'sun', flag: ['#d8a916', 'M12 7.5a4.5 4.5 0 1 0 .01 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19'], here: 'Right. That’s it started. Two minutes.', stop: 'There. That’s two minutes. Stop here a second.', plain: 'watch the Sun for two minutes', kept: 'Watching the Sun with Otto', ask: ['Stand still with me and watch the Sun move. It goes its own width in two minutes. I’ve checked.', 'Shall we check on the Sun again? It’s probably fine.'], replies: ['Let’s watch it.', 'Not right now.'],
    yes: 'Stop somewhere and keep it in view. I’ll count. Not out loud.', no: 'It’ll still be moving later. That’s sort of my point.', now: 'We stop, and we keep the Sun in view. That’s all the equipment there is.', done: 'There. One Sun along. And that was us moving, not it.', ends: ['I felt that.', 'Everybody says that. I’ve started believing them.', 'Same time tomorrow?', 'Near enough. It’s never late. We are.'], bye: 'I’ll carry on counting. Somebody should know.' },
  Pip: { kit: 0, view: 'down', front: true, band: true, flag: ['#d2483a', 'M3 18c5 0 9-2 9-8a4 4 0 1 0-4 4c4 0 8 2 13 4'], stop: 'YOU DID A FLIP! Nobody even asked! Stop! Stop somewhere!', plain: 'do a flip later', kept: 'Flip with Pip', ask: ['Will you do a flip? But not because I asked. It has to be when nobody’s asked.', 'I’m not asking for another flip. I’m just saying I’m not asking.'], replies: ['Later, then.', 'No flips today.'],
    yes: 'Not now! When I’ve forgotten. I’m coming too. My dad can see the whole hill from his chair.', no: 'That’s okay. That’s what my dad says.', now: 'I’ve nearly forgotten what I asked you.', soon: 'That one doesn’t count. I’d only just asked.', done: 'I saw all of it. So did my dad. He did a thumbs up. It’s a big one, I can tell from here.', ends: ['It was for you.', 'I KNEW it. I’m telling everyone. I’m telling Gary.', 'What flip?', 'That’s exactly what I’d say, if I’d done one.'], bye: 'Bye! I’m going to tell Gary.' },
  Marguerite: { kit: 1, view: 'line', flag: ['#7a4fa3', 'M4 19h16M12 4v9M8.5 9.5L12 13l3.5-3.5'], miss: 'Well. We finished. It happens to the best of us. Shall we go back up?', stop: 'Here. Just here.', plain: 'stop just before the finish', kept: 'Short of the line with Marguerite', ask: ['Come down with me. We’ll stop just before the finish, and not finish.', 'Shall we not finish again?'], replies: ['I’d like that.', 'I want to finish.'],
    yes: 'Lovely. Everybody knows what the end looks like. It’s a line.', no: 'Of course. It’ll be there. It’s always there. That’s what I’ve got against it.', now: 'We stop just short of the line. Near enough to be rude.', done: 'There. Nobody times this bit. It’s my favourite part of the whole hill.', ends: ['It’s quiet here.', 'It is. Everyone’s either still coming down or already talking about it.', 'So we just leave it?', 'We just leave it. It’ll keep. It’s the one thing lines are good at.'], bye: 'Off you go. I’ll be along. I couldn’t tell you when.' },
  Dev: { kit: 0, view: 'down', front: true, band: true, flag: ['#2f6fb0', 'M4 9v6M8 11v2M16 11v2M20 9v6'], stop: 'That’s plenty. Pull up anywhere, and I’ll let it back in.', plain: 'ride without music', kept: 'Quiet run with Dev', ask: ['Want to ride one with no music? I can make it stop. I’ve never told anyone how.', 'Quiet one again? I’ve been looking forward to not hearing it.'], replies: ['Turn it off.', 'I like the music.'],
    yes: 'Okay. Now listen to the ground. It’s been playing along this whole time.', no: 'So do I. It’s a terrible thing to offer, really.', now: 'We just ride. The quiet does most of it.', done: 'Here it comes again. Hear that? It kept your place.', ends: ['I missed it.', 'Me too. You only find that out by turning it off.', 'I liked the quiet.', 'It’s still in there. It’s the bit between the notes.'], bye: 'I’ll stay and listen to this for a bit.' },
  Carol: { kit: 0, view: 'down', front: true, flag: ['#2f8f6b', 'M4 20c0-5 7-3 7-8S5 8 8 5s8 0 7 4-1 6 2 7 3 2 3 4'], here: 'Here? Here. Perfect. Don’t fix it.', stop: 'This’ll do. Stop here a second.', plain: 'stay where you fall or go off the trail', kept: 'Wrong turn with Carol', ask: ['Next time you end up somewhere by mistake, can we just stay there a minute?', 'Are we getting lost again? I’ve brought soup.'], replies: ['All right.', 'I don’t make mistakes.'],
    yes: 'Great. Don’t do it on purpose. I’ll know. I won’t, actually.', no: 'No, me neither. I’ve been here on purpose since nine.', now: 'When you fall over, or go off the side, we stay put. I’m good at this one.', done: 'See? This is nice. I don’t think anybody’s ever picked this spot.', ends: ['We did.', 'We did, didn’t we? I’m putting it on my map. My map’s mostly this.', 'Where are we?', 'No idea. Isn’t it good?'], bye: 'Bye! Which way did we come? No, don’t tell me.' },
  Anselm: { kit: 1, looks: true, view: 'planet', flag: ['#3a4a8c', 'M12 8a4 4 0 1 0 .01 0M3 15c-1.5 2 4 1.5 10-1.5s9.5-7 8-8.500c-.8-.8-3 0-5 1'], stop: 'There. That one. Come and stand back a bit.', plain: 'find a planet', kept: '{planet} with Anselm', ask: ['Help me find a planet. There’s one up right now. It isn’t hiding, it’s just quiet.', 'The planets have moved since last time. Not much. Shall we look?'], replies: ['Let’s look.', 'Another night.'],
    yes: 'Use a telescope, or stop anywhere and look up. It’s the one that doesn’t twinkle.', no: 'It’ll keep. That’s the nice thing about planets.', now: '{planet} is up. A telescope, or just stop and look. I’ve no preference. I’ve a slight preference.', done: 'That’s {planet}. The first person to spot it had nobody to tell. I think about that.', ends: ['It just told us.', 'So it did. Took its time getting here.', 'It’s very small.', 'So are we, from there. It’s never once brought it up.'], bye: 'I’ll stay out a while. It’s a good one tonight.' },
  Juno: { kit: 0, view: 'up', front: true, band: true, flag: ['#c2447c', 'M6 21c0-6 12-5 12-10S6 8 6 3'], stop: 'That’s it. That’s the one. Let it run out, and stop wherever it stops.', plain: 'ride without braking', kept: 'One long turn with Juno', ask: ['Ride down with me. No brakes. Let every turn finish.', 'Another one without brakes? I waxed for it.'], replies: ['I’ll try.', 'I need my brakes.'],
    yes: 'Good. If it gets quick, turn for longer. The hill does the rest.', no: 'That’s honest. Everybody does. That’s why the top’s so scraped.', now: 'No brakes. If it goes wrong we start again from wherever we are. There’s no form to fill in.', done: 'There. That was all one turn, really.', ends: ['It felt like it.', 'It is, if you don’t interrupt it. Most people interrupt it.', 'I nearly braked.', 'I know. I heard you not do it.'], bye: 'Go easy on the edges. They’re doing their best.' },
  Bo: { kit: 0, pace: 8, view: 'up', front: true, flag: ['#6f7f2c', 'M3 14c3-4 6-4 9 0s6 4 9 0'], miss: 'We were a bit quick for me there. I’ll get my breath back and we’ll go again.', stop: 'That’s the line. Let it roll to a stop. No rush. Obviously.', plain: 'ride slowly to the finish', kept: 'Slow run with Bo', ask: ['Come down with me, at my speed. All the way.', 'I’m setting off again. Should be down by four. Coming?'], replies: ['Let’s go slowly.', 'I’m in a hurry.'],
    yes: 'Lovely. If you can see me, you’re going the right speed.', no: 'You go on. I’ll wave once you’ve gone.', now: 'To the finish, slowly. We’re already doing it.', done: 'That’s us. Joint last. I’ve never had company before.', ends: ['Good race.', 'Closest one I’ve ever been in.', 'What did we miss?', 'Nothing. That’s what the speed’s for.'], bye: 'You go on ahead. I’ll see you there. Not soon.' },
  Wren: { kit: 1, view: 'down', flag: ['#6b5a4a', 'M5 20h14M7 16h10M9 12h6M11 8h2'], stop: 'There. It’s forgotten us. Stay as long as you like.', plain: 'meditate until an animal comes', kept: 'Sitting with Wren', ask: ['Sit with me until the mountain forgets we’re here. It only takes a few minutes. Short memory.', 'Shall we go and be forgotten again?'], replies: ['Let’s sit.', 'I can’t sit still.'],
    yes: 'Find one of the flat stones. Then nothing. You’ll be surprised how good you are at it.', no: 'I know. I could hear you thinking about it.', now: 'One of the flat stones, next to the piled-up ones. Then we sit, and that’s it.', done: 'That’s what it’s like when we’re not here. I’ve put you on my list, near the top.', ends: ['What’s on the list?', 'Two owls. A weasel. You. One of the owls again.', 'I could hear my heart.', 'So could I. It’s all right. It’s on the list too.'], bye: 'I’ll wait here. Something’s watching us. Don’t look.' },
};
/** What you can say to someone who is with you */
export const PARTING = ['Let’s carry on.', 'I’ll go on alone.'];

/** Whether it could be done as things are. c: lift (asked on it), sun (up and not covered), planets (up, dark and clear), seats, jumps, music (playing) */
export const can = (name, c) => ({ Ines: !c.lift, Otto: c.sun, Anselm: c.planets, Wren: c.seats, Pip: c.jumps, Dev: c.music }[name] ?? true);

/** Everyone there has been an ending with. `had`: the last day of each. */
export const friends = had => Object.keys(INVITES).filter(n => had?.[n]);
export const ALL = Object.keys(INVITES).length;

const about = x => `${x < 95 ? Math.max(0, Math.round(x / 5) * 5) : (Math.round(x / 10) * 10).toLocaleString()} m`, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, left = (a, b) => clock(Math.max(0, Math.ceil(b - a)));
/** How far before the line still counts as just before it */
const SHORT = 250;
/** How each one comes about. m: what has added up so far. c: near (they are with you), on (riding), foot, speed, gain (metres down the trail), up (metres climbed), left (metres to the line), over (across it), brake, down, still (meditating), animal, sun, planet (in view), off (metres outside the trail), x, z */
const GOAL = {
  Ines: (m, c) => c.foot && c.near && (m.up += c.up) >= 40,
  Otto: (m, c, dt) => c.speed < .3 && c.sun && (m.look += dt) >= 120,
  Marguerite: (m, c, dt) => { if (c.speed < .4 && c.near && !c.over && c.left > 3 && c.left < SHORT) return (m.wait += dt) >= 1.5; m.wait = 0; },
  Dev: (m, c) => { if (c.on && c.speed > 3) m.far += c.gain; return m.far >= 800 || c.over && m.far >= 300; },
  Carol(m, c, dt) { if (c.down) m.at = [c.x, c.z]; if (m.at && Math.hypot(c.x - m.at[0], c.z - m.at[1]) > 25) m.at = null; if (c.speed < .4 && !c.down && !c.over && (m.at || c.off > 6)) return (m.wait += dt) >= 20; m.wait = 0; },
  Anselm(m, c, dt) { if (!c.planet) { m.look = 0; return false; } m.planet = c.planet; return (m.look += dt) >= 4; },
  Juno: (m, c) => { if (c.down || c.foot || c.brake > .35) m.far = 0; else if (c.on && c.speed > 3 && c.near) m.far += c.gain; return m.far >= 700; },
  Bo: (m, c) => { if (c.on && c.near && c.speed > 1 && c.speed < 11) m.far += c.gain; return c.over && c.near && m.far >= 500; },
  Wren: (m, c, dt) => { if (!c.still) { m.look = 0; return false; } return (m.look += dt) >= 180 || c.animal && m.look > 5; },
  Pip: m => m.flip && m.t >= 20,
};
/** Where each one stands, as a figure. `up`: the planet to look for. */
const FIGURE = {
  Ines: m => `${Math.floor(m.up)} of 40 m up`, Otto: (m, c) => m.look && !(c.sun && c.speed < .3) ? `${left(m.look, 120)}, Sun not in view` : left(m.look, 120), Marguerite: (m, c) => c.over ? 'Past the finish' : `${about(c.left)} to the finish`, Dev: m => `${Math.floor(m.far / 10) * 10} of 800 m`,
  Carol: m => m.wait ? left(m.wait, 20) : '', Anselm: (m, c) => c.up || '', Juno: m => `${Math.floor(m.far / 10) * 10} of 700 m`, Wren: m => m.look ? clock(m.look) : '', Pip: m => m.t < 20 ? 'Not yet' : 'Any time',
  Bo: (m, c) => c.over ? 'Past the finish' : c.speed >= 11 ? 'Under 40 km/h' : m.far + c.left < 500 ? 'From higher up' : `${about(c.left)} to the finish`,
};

/** What has been agreed with whoever is with you. done: it has happened. ended: and so has the ending. A friend is someone along for the ride, with nothing agreed. */
export class Pact {
  constructor(name, friend = false) { this.name = name; this.of = INVITES[name]; this.done = this.ended = this.friend = friend; this.says = ''; this.m = { t: 0, far: 0, up: 0, wait: 0, look: 0 }; }
  /** From the top again: what belongs to one run starts over */
  fresh() { Object.assign(this.m, { far: 0, wait: 0, at: null, over: undefined }); }
  /** True once, when it has happened. `says` is anything there is to say on the way. */
  step(dt, c) {
    const m = this.m, { here, miss } = this.of; m.t += dt; if (this.done) return false; this.done = !!GOAL[this.name](m, c, dt); m.flip = false; if (this.done) return true;
    if (here && !m.here && m.wait + m.look > .6) { m.here = true; this.says = here; } if (miss && c.over && m.over === false) this.says = miss; m.over = !!c.over; return false;
  }
  /** Landed a flip. Gives back anything there is to say about it. */
  flip() { if (this.done) return ''; this.m.flip = true; if (this.of.soon && this.m.t < 20 && !this.m.told) { this.m.told = true; return this.of.soon; } return ''; }
  /** For the corner of the screen */
  figure(c) { return this.done ? 'Stop anywhere' : FIGURE[this.name](this.m, c); }
  get silent() { return this.name === 'Dev' && !this.ended; }
  get looks() { return !!this.of.looks && !this.done; }
  words(text, planet = this.m.planet) { return text.replace('{planet}', planet || 'A planet'); }
}
