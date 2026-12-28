// Ten people, and the one thing each would like you to try. Whoever asks comes along.
// There is no way to fail one, nothing counts them, and nothing says how far along one is.

/**
 * ask: the first time, and on a later day. yes, no: what you can answer, and what they say to each. now: said again while it is still to do. done, bye: once it has happened, and when you go on alone.
 * plain: the same thing on the pause menu. kept: the Moment. kit: 0 snowboard, 1 skis. pace: the fastest they go, in metres a second.
 */
export const INVITES = {
  Ines: { kit: 1, plain: 'walk uphill', kept: 'Walk with Ines', ask: ['Walk up a bit with me. I’ve only ever seen it from the lift.', 'Fancy walking up again? The lift can manage without me.'], replies: ['Let’s walk.', 'I’ll take the lift.'],
    yes: 'Good. No chairs. If I stop to look at a bolt, say something.', no: 'Good. Somebody has to, or I’m out of a job.', now: 'Uphill. The other way from the usual way.', done: 'That was about forty metres. The lift does that in no time, and it’s never once mentioned the view.', bye: 'Go on. There’s a bolt up there wants squaring away.' },
  Otto: { kit: 1, looks: true, plain: 'watch the Sun for two minutes', kept: 'Watching the Sun with Otto', ask: ['Stand still with me and watch the Sun move. It goes its own width in two minutes. I’ve checked.', 'Shall we check on the Sun again? It’s probably fine.'], replies: ['Let’s watch it.', 'Not right now.'],
    yes: 'Stop somewhere and keep it in view. I’ll count. Not out loud.', no: 'It’ll still be moving later. That’s sort of my point.', now: 'We stop, and we keep the Sun in view. That’s all the equipment there is.', done: 'There. One Sun along. And that was us moving, not it.', bye: 'I’ll carry on counting. Somebody should know.' },
  Pip: { kit: 0, plain: 'do a flip later', kept: 'Flip with Pip', ask: ['Will you do a flip? But not because I asked. It has to be when nobody’s asked.', 'I’m not asking for another flip. I’m just saying I’m not asking.'], replies: ['Later, then.', 'No flips today.'],
    yes: 'Not now! When I’ve forgotten. I’m coming too. My dad can see the whole hill from his chair.', no: 'That’s okay. That’s what my dad says.', now: 'I’ve nearly forgotten what I asked you.', soon: 'That one doesn’t count. I’d only just asked.', done: 'YOU DID A FLIP! Nobody even asked!', bye: 'Bye! I’m going to tell Gary.' },
  Marguerite: { kit: 1, plain: 'stop just before the finish', kept: 'Short of the line with Marguerite', ask: ['Come down with me. We’ll stop just before the finish, and not finish.', 'Shall we not finish again?'], replies: ['I’d like that.', 'I want to finish.'],
    yes: 'Lovely. Everybody knows what the end looks like. It’s a line.', no: 'Of course. It’ll be there. It’s always there. That’s what I’ve got against it.', now: 'We stop just short of the line. Near enough to be rude.', done: 'There. Nobody times this bit. It’s my favourite part of the whole hill.', bye: 'Off you go. I’ll be along. I couldn’t tell you when.' },
  Dev: { kit: 0, plain: 'ride without music', kept: 'Quiet run with Dev', ask: ['Want to ride one with no music? I can make it stop. I’ve never told anyone how.', 'Quiet one again? I’ve been looking forward to not hearing it.'], replies: ['Turn it off.', 'I like the music.'],
    yes: 'Okay. Now listen to the ground. It’s been playing along this whole time.', no: 'So do I. It’s a terrible thing to offer, really.', now: 'We just ride. The quiet does most of it.', done: 'Here it comes again. Hear that? It kept your place.', bye: 'I’ll stay and listen to this for a bit.' },
  Carol: { kit: 0, plain: 'stay where you fall or go off the trail', kept: 'Wrong turn with Carol', ask: ['Next time you end up somewhere by mistake, can we just stay there a minute?', 'Are we getting lost again? I’ve brought soup.'], replies: ['All right.', 'I don’t make mistakes.'],
    yes: 'Great. Don’t do it on purpose. I’ll know. I won’t, actually.', no: 'No, me neither. I’ve been here on purpose since nine.', now: 'When you fall over, or go off the side, we stay put. I’m good at this one.', done: 'See? This is nice. I don’t think anybody’s ever picked this spot.', bye: 'Bye! Which way did we come? No, don’t tell me.' },
  Anselm: { kit: 1, looks: true, plain: 'find a planet', kept: '{planet} with Anselm', ask: ['Help me find a planet. There’s one up right now. It isn’t hiding, it’s just quiet.', 'The planets have moved since last time. Not much. Shall we look?'], replies: ['Let’s look.', 'Another night.'],
    yes: 'Use a telescope, or stop anywhere and look up. It’s the one that doesn’t twinkle.', no: 'It’ll keep. That’s the nice thing about planets.', now: '{planet} is up. A telescope, or just stop and look. I’ve no preference. I’ve a slight preference.', done: 'That’s {planet}. The first person to spot it had nobody to tell. I think about that.', bye: 'I’ll stay out a while. It’s a good one tonight.' },
  Juno: { kit: 0, plain: 'ride without braking', kept: 'One long turn with Juno', ask: ['Ride down with me. No brakes. Let every turn finish.', 'Another one without brakes? I waxed for it.'], replies: ['I’ll try.', 'I need my brakes.'],
    yes: 'Good. If it gets quick, turn for longer. The hill does the rest.', no: 'That’s honest. Everybody does. That’s why the top’s so scraped.', now: 'No brakes. If it goes wrong we start again from wherever we are. There’s no form to fill in.', done: 'There. That was all one turn, really.', bye: 'Go easy on the edges. They’re doing their best.' },
  Bo: { kit: 0, pace: 8, plain: 'ride slowly to the finish', kept: 'Slow run with Bo', ask: ['Come down with me, at my speed. All the way.', 'I’m setting off again. Should be down by four. Coming?'], replies: ['Let’s go slowly.', 'I’m in a hurry.'],
    yes: 'Lovely. If you can see me, you’re going the right speed.', no: 'You go on. I’ll wave once you’ve gone.', now: 'To the finish, slowly. We’re already doing it.', done: 'That’s us. Joint last. I’ve never had company before.', bye: 'You go on ahead. I’ll see you there. Not soon.' },
  Wren: { kit: 1, plain: 'meditate until an animal comes', kept: 'Sitting with Wren', ask: ['Sit with me until the mountain forgets we’re here. It only takes a few minutes. Short memory.', 'Shall we go and be forgotten again?'], replies: ['Let’s sit.', 'I can’t sit still.'],
    yes: 'Find one of the flat stones. Then nothing. You’ll be surprised how good you are at it.', no: 'I know. I could hear you thinking about it.', now: 'One of the flat stones, next to the piled-up ones. Then we sit, and that’s it.', done: 'That’s what it’s like when we’re not here. I’ve put you on my list, near the top.', bye: 'I’ll wait here. Something’s watching us. Don’t look.' },
};
/** What you can say to someone who is with you */
export const PARTING = ['Let’s carry on.', 'I’ll go on alone.'];

/** Whether it could be done as things are. c: lift (asked on it), sun (up and not covered), planets (up, dark and clear), seats, jumps, music (playing) */
export const can = (name, c) => ({ Ines: !c.lift, Otto: c.sun, Anselm: c.planets, Wren: c.seats, Pip: c.jumps, Dev: c.music }[name] ?? true);

/** How each one comes about. m: what has added up so far. c: near (they are with you), on (riding), foot, speed, gain (metres down the trail), up (metres climbed), left (metres to the line), over (across it), brake, down, still (meditating), animal, sun, planet (in view), off (metres outside the trail), x, z */
const GOAL = {
  Ines: (m, c) => c.foot && c.near && (m.up += c.up) >= 40,
  Otto: (m, c, dt) => c.speed < .3 && c.sun && (m.look += dt) >= 120,
  Marguerite: (m, c, dt) => { if (c.speed < .4 && c.near && !c.over && c.left > 3 && c.left < 250) return (m.wait += dt) >= 8; m.wait = 0; },
  Dev: (m, c) => { if (c.on && c.speed > 3) m.far += c.gain; return m.far >= 800 || c.over && m.far >= 300; },
  Carol(m, c, dt) { if (c.down) m.at = [c.x, c.z]; if (m.at && Math.hypot(c.x - m.at[0], c.z - m.at[1]) > 25) m.at = null; if (c.speed < .4 && !c.down && !c.over && (m.at || c.off > 6)) return (m.wait += dt) >= 20; m.wait = 0; },
  Anselm(m, c, dt) { if (!c.planet) { m.look = 0; return false; } m.planet = c.planet; return (m.look += dt) >= 4; },
  Juno: (m, c) => { if (c.down || c.foot || c.brake > .35) m.far = 0; else if (c.on && c.speed > 3 && c.near) m.far += c.gain; return m.far >= 700; },
  Bo: (m, c) => { if (c.on && c.near && c.speed > 1 && c.speed < 11) m.far += c.gain; return c.over && c.near && m.far >= 500; },
  Wren: (m, c, dt) => { if (!c.still) { m.look = 0; return false; } return (m.look += dt) >= 180 || c.animal && m.look > 5; },
  Pip: m => m.flip && m.t >= 20,
};

/** What has been agreed with whoever is with you */
export class Pact {
  constructor(name) { this.name = name; this.of = INVITES[name]; this.done = false; this.m = { t: 0, far: 0, up: 0, wait: 0, look: 0 }; }
  /** From the top again: what belongs to one run starts over */
  fresh() { Object.assign(this.m, { far: 0, wait: 0, at: null }); }
  /** True once, when it has happened */
  step(dt, c) { const m = this.m; m.t += dt; if (this.done) return false; this.done = !!GOAL[this.name](m, c, dt); m.flip = false; return this.done; }
  /** Landed a flip. Gives back anything there is to say about it. */
  flip() { if (this.done) return ''; this.m.flip = true; if (this.of.soon && this.m.t < 20 && !this.m.told) { this.m.told = true; return this.of.soon; } return ''; }
  get silent() { return this.name === 'Dev' && !this.done; }
  get looks() { return !!this.of.looks && !this.done; }
  words(text, planet = this.m.planet) { return text.replace('{planet}', planet || 'A planet'); }
}
