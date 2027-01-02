//! Ties composer, instruments, air and room together and mixes to a sphere.

use crate::dsp::ambi::*;
use crate::dsp::atmos::Atmos;
use crate::dsp::binaural::Binaural;
use crate::dsp::instruments::{Inst, Struck, Sustain};
use crate::dsp::master::Master;
use crate::dsp::perc::Perc;
use crate::dsp::reverb::{Early, Echo, Reverb};
use crate::dsp::BLOCK;
use crate::rng::Rng;
use crate::score::*;
use crate::world::{Sense, World};
use std::collections::VecDeque;

enum Kind { S(Box<Struck>), U(Box<Sustain>), P(Box<Perc>) }
struct Voice { kind: Kind, enc: [f32; CH], gain: f32, verb: f32, echo: f32, wait: usize, role: Role }

pub struct Engine {
    pub sr: f32,
    /// Unix time of the next sample
    pub now: f64,
    pub world: World,
    pub comp: Composer,
    pub sense: Sense,
    queue: VecDeque<Ev>,
    next_phrase: usize,
    voices: Vec<Voice>,
    pub bus: Box<[[f32; BLOCK]; CH]>,
    verb_in: Box<[[f32; BLOCK]; 4]>,
    rev: Reverb, early: Early, echo: Echo, echo_enc: [[f32; CH]; 2],
    pub air: Atmos, master: Master,
    rng: Rng,
    dec: [[f32; CH]; 2],
    fade: f32, pub fade_to: f32,
    pub heard: VecDeque<Ev>,
    pub mute: [bool; ROLES + 1],
    /// Loudness of each part, for hosts that mix as they go. 1 leaves it alone.
    pub level: [f32; ROLES],
    tones: Vec<i32>,
    sense_at: f64,
    room: (f32, f32),
    pub phones: bool,
    ears: Binaural,
}

impl Engine {
    pub fn new(sr: f32, world: World, now: f64) -> Engine {
        let sense = Sense::new(&world, now);
        let idx = (now / CHAPTER).floor() as i64;
        let comp = Composer::new(sense.clone(), idx);
        let into = now - idx as f64 * CHAPTER;
        let p = (into / comp.phrase_len()) as usize;
        let mut e = Engine {
            sr, now, world, comp, sense, queue: VecDeque::new(), next_phrase: p, voices: Vec::with_capacity(160),
            bus: Box::new([[0.0; BLOCK]; CH]), verb_in: Box::new([[0.0; BLOCK]; 4]), rev: Reverb::new(sr), early: Early::new(sr), echo: Echo::new(sr),
            echo_enc: [encode_wide(1.35, 0.1, 0.2), encode_wide(-1.35, 0.1, 0.2)],
            air: Atmos::new(sr, 5), master: Master::new(sr), rng: Rng::new(idx as u64), dec: stereo(), fade: 0.0, fade_to: 1.0,
            heard: VecDeque::new(), mute: [false; ROLES + 1], level: [1.0; ROLES], tones: vec![0], sense_at: now, room: (0.0, 0.0), phones: false, ears: Binaural::new(sr),
        };
        e.refill(into);
        // Joining mid-chapter: pick up what is already sounding.
        while let Some(ev) = e.queue.front() {
            if ev.t >= into { break; }
            let mut ev = e.queue.pop_front().unwrap();
            let left = ev.t + ev.dur as f64 - into;
            if ev.inst.sustained() && left > 1.0 { ev.dur = left as f32; ev.t = into; ev.atk = ev.atk.max(2.0); e.start(ev, 0); }
        }
        e
    }
    /// Tell `tune` in place of the place's own theme, or the place's own again with `None`: in the notes still to come of the
    /// phrases already written, and in every chapter after. Only the parts that tell the theme are written again.
    pub fn set_tune(&mut self, tune: Option<Vec<Tone>>) {
        let told = |r: Role| matches!(r, Role::Lead | Role::Answer);
        self.comp.ch.theme = tune.clone().unwrap_or_else(|| theme(&self.comp.sense)); self.comp.tune = tune;
        let into = self.now - self.comp.ch.idx as f64 * CHAPTER; let pl = self.comp.phrase_len();
        let from = ((into / pl).max(0.0) as usize).min(self.next_phrase);
        let mut again: Vec<Ev> = (from..self.next_phrase).flat_map(|p| self.comp.retell(p)).filter(|e| told(e.role) && e.t >= into).collect();
        self.queue.retain(|e| !told(e.role)); again.extend(self.queue.drain(..)); again.sort_by(|a, b| a.t.total_cmp(&b.t)); self.queue = again.into();
    }
    pub fn set_output(&mut self, mode: i32) { self.phones = mode == 1; }
    pub fn set_world(&mut self, w: World) { self.world = w; self.sense_at = 0.0; }

    fn refill(&mut self, into: f64) {
        while self.next_phrase < self.comp.ch.phrases && self.next_phrase as f64 * self.comp.phrase_len() < into + 1.0 {
            let ev = self.comp.phrase(self.next_phrase);
            self.next_phrase += 1;
            self.queue.extend(ev);
        }
    }

    /// Sound a note of the host's own, `wait` samples into the next block.
    pub fn play(&mut self, ev: Ev, wait: usize) { self.start(ev, wait.min(BLOCK - 1)); }

    fn start(&mut self, mut ev: Ev, wait: usize) {
        // The second pattern wanders slowly around the listener.
        if ev.role == Role::Counter { ev.az += 0.55 * (self.now * std::f64::consts::TAU / 47.0).sin() as f32; }
        if self.mute[ev.role as usize] { return; }
        // After dark the tune and the bass sit further back in the room.
        let hush = if matches!(ev.role, Role::Lead | Role::Bass) { 1.0 - 0.2 * self.sense.night } else { 1.0 };
        let gain = ev.gain * ev.inst.trim() * hush;
        let mk = |kind, enc| Voice { kind, enc, gain, verb: ev.verb, echo: ev.echo, wait, role: ev.role };
        let r = &mut self.rng;
        if ev.inst.perc() {
            let v = mk(Kind::P(Box::new(Perc::new(ev.inst, ev.midi, ev.vel, ev.bright, r, self.sr))), encode_wide(ev.az, ev.el, ev.size));
            self.voices.push(v);
        } else if ev.inst.sustained() {
            let n = ev.players.max(1);
            for k in 0..n {
                let spread = if n > 1 { (k as f32 / (n - 1) as f32 - 0.5) * 1.1 } else { 0.0 };
                let mut v = mk(Kind::U(Box::new(Sustain::new(ev.inst, ev.midi, ev.vel, ev.dur, ev.atk * r.range(0.9, 1.25), ev.rel, ev.bright, ev.glide, r, self.sr))), encode_wide(ev.az + spread, ev.el, ev.size));
                v.gain /= (n as f32).sqrt();
                self.voices.push(v);
            }
        } else {
            let v = mk(Kind::S(Box::new(Struck::new(ev.inst, ev.midi, ev.vel, ev.dur, ev.bright, r, self.sr))), encode_wide(ev.az, ev.el, ev.size));
            self.voices.push(v);
        }
        if self.heard.len() < 256 { self.heard.push_back(ev); }
    }

    /// Render one block into the ambisonic bus.
    pub fn block(&mut self) {
        let dt = BLOCK as f64 / self.sr as f64;
        let mut into = self.now - self.comp.ch.idx as f64 * CHAPTER;
        if into >= CHAPTER {
            self.sense = Sense::new(&self.world, self.now);
            self.comp.next_chapter(self.sense.clone());
            self.next_phrase = 0;
            self.queue.clear();
            into = self.now - self.comp.ch.idx as f64 * CHAPTER;
        }
        if self.now - self.sense_at > 10.0 { self.sense_at = self.now; self.sense = Sense::new(&self.world, self.now); }
        self.refill(into);
        while let Some(ev) = self.queue.front() {
            if ev.t >= into + dt { break; }
            let ev = self.queue.pop_front().unwrap();
            let w = ((ev.t - into).max(0.0) * self.sr as f64) as usize;
            self.start(ev, w.min(BLOCK - 1));
        }
        let pl = self.comp.phrase_len();
        let p = ((into / pl) as usize).min(self.comp.ch.phrases - 1);
        let bar = (((into - p as f64 * pl) / pl * self.comp.ch.bars as f64) as usize).min(self.comp.ch.bars - 1);
        self.tones = self.comp.chord(p, bar).pcs;

        for c in self.bus.iter_mut() { c.fill(0.0); }
        for c in self.verb_in.iter_mut() { c.fill(0.0); }
        let mut echo_in = [0f32; BLOCK];
        let (bus, verb, level) = (&mut self.bus, &mut self.verb_in, &self.level);
        self.voices.retain_mut(|v| {
            let mut m = [0f32; BLOCK];
            let out = &mut m[v.wait..];
            v.wait = 0;
            let alive = match &mut v.kind { Kind::S(x) => x.render(out), Kind::U(x) => x.render(out), Kind::P(x) => x.render(out) };
            let g = v.gain * level[v.role as usize];
            for x in m.iter_mut() { *x *= g; }
            for c in 0..CH { let g = v.enc[c]; for k in 0..BLOCK { bus[c][k] += m[k] * g; } }
            for c in 0..4 { let g = v.enc[c] * v.verb; for k in 0..BLOCK { verb[c][k] += m[k] * g; } }
            if v.echo > 0.0 { for k in 0..BLOCK { echo_in[k] += m[k] * v.echo; } }
            alive
        });
        let _ = self.voices.first().map(|v| v.role);
        if !self.mute[ROLES] { self.air.process(&self.sense, &self.tones, bus, verb); }
        let (mut a, mut b) = ([0f32; BLOCK], [0f32; BLOCK]);
        let et = self.comp.ch.beat as f32 * if self.comp.ch.sub == 3 { 2.0 / 3.0 } else { 0.75 };
        self.echo.process(&echo_in, &mut a, &mut b, et.min(1.6), 0.38);
        for c in 0..CH { for k in 0..BLOCK { bus[c][k] += a[k] * self.echo_enc[0][c] + b[k] * self.echo_enc[1][c]; } }
        for c in 0..4 { for k in 0..BLOCK { verb[c][k] += (a[k] * self.echo_enc[0][c] + b[k] * self.echo_enc[1][c]) * 0.4; } }
        let s = &self.sense;
        let t60 = 2.4 + 2.6 * s.open + 1.4 * s.night + 0.8 * s.wet - 0.9 * s.snow;
        let damp = 2600.0 + 4200.0 * (1.0 - s.haze) * (1.0 - 0.5 * s.wet) - 900.0 * s.snow;
        if (t60 - self.room.0).abs() > 0.05 || (damp - self.room.1).abs() > 80.0 { self.room = (t60, damp); self.rev.set(t60, 0.85 + 0.5 * s.open, damp, 0.012 + 0.03 * s.open); }
        // Rooms and streets answer quickly; open country hardly answers at all.
        self.early.level = 1.55 - 0.75 * s.open - 0.30 * s.snow;
        self.early.process(verb, bus);
        self.rev.process(verb, bus, 0.55);
        self.now += dt;
    }

    /// Next block as finished stereo.
    pub fn stereo(&mut self, l: &mut [f32; BLOCK], r: &mut [f32; BLOCK]) {
        self.block();
        self.finish(l, r);
    }
    /// Turn the bus into finished stereo. Between `block` and this, a host may add to the bus.
    pub fn finish(&mut self, l: &mut [f32; BLOCK], r: &mut [f32; BLOCK]) {
        l.fill(0.0); r.fill(0.0);
        if self.phones {
            self.ears.process(&self.bus, l, r);
            for k in 0..BLOCK { l[k] *= PHONES; r[k] *= PHONES; }
        } else { for c in 0..CH {
            let (a, b) = (self.dec[0][c], self.dec[1][c]);
            if a == 0.0 && b == 0.0 { continue; }
            for k in 0..BLOCK { l[k] += self.bus[c][k] * a; r[k] += self.bus[c][k] * b; }
        } }
        let step = 1.0 / (4.0 * self.sr);
        for k in 0..BLOCK {
            self.fade += (self.fade_to - self.fade).clamp(-step * 2.0, step);
            let g = self.fade * self.fade * OUT;
            l[k] *= g; r[k] *= g;
        }
        self.master.target = -18.0 - 2.5 * self.sense.night;
        let mut out = [*l, *r];
        self.master.process(&mut out);
        [*l, *r] = out;
    }

    /// Next block for a level ring of `out.len()` speakers (3 to 8), evenly spaced.
    /// The first is just left of straight ahead; the rest follow clockwise.
    pub fn ring(&mut self, out: &mut [[f32; BLOCK]]) {
        self.block();
        let n = out.len();
        let step = 1.0 / (4.0 * self.sr);
        let mut env = [0f32; BLOCK];
        for g in env.iter_mut() { self.fade += (self.fade_to - self.fade).clamp(-step * 2.0, step); *g = self.fade * self.fade * OUT; }
        for (i, o) in out.iter_mut().enumerate() {
            let d = ring_decode(i, n);
            o.fill(0.0);
            for c in 0..CH { if d[c] != 0.0 { for k in 0..BLOCK { o[k] += self.bus[c][k] * d[c]; } } }
            for k in 0..BLOCK { o[k] *= env[k]; }
        }
        self.master.target = -18.0 - 2.5 * self.sense.night;
        self.master.process(out);
    }
    pub fn voices(&self) -> usize { self.voices.len() }
    pub fn sounding(&self, r: Role) -> bool { self.voices.iter().any(|v| v.role == r) }
    /// The chord now, the next different one, and seconds until it arrives.
    pub fn harmony(&self) -> (crate::theory::Chord, crate::theory::Chord, f32) {
        let c = &self.comp.ch;
        let bar_len = c.beat * c.beats as f64;
        let last = c.phrases * c.bars - 1;
        let into = (self.now - c.idx as f64 * CHAPTER).max(0.0);
        let at = ((into / bar_len) as usize).min(last);
        let get = |i: usize| self.comp.chord(i / c.bars, i % c.bars);
        let a = get(at);
        for i in at + 1..=last { let b = get(i); if b.root != a.root || b.pcs != a.pcs { return (a, b, (i as f64 * bar_len - into) as f32); } }
        (a.clone(), a, (CHAPTER - into) as f32)
    }
}

const OUT: f32 = 1.12;
/// Matches headphone loudness to the loudspeaker decode
const PHONES: f32 = 0.65;

/// Matches a ring's loudness to the loudspeaker decode
const RING: f32 = 1.0;

/// Two virtual microphones for plain loudspeakers
fn stereo() -> [[f32; CH]; 2] {
    let mut out = [[0.0; CH]; 2];
    for (i, az) in [1.25f32, -1.25].into_iter().enumerate() {
        let e = encode(dir(az, 0.0));
        for c in 0..9 { out[i][c] = e[c] * [0.5, 0.155, 0.018][order(c)]; }
    }
    out
}

/// One speaker of a ring: as sharp as the number of speakers allows, with no strong lobe behind.
pub fn ring_decode(i: usize, n: usize) -> [f32; CH] {
    let step = std::f32::consts::TAU / n as f32;
    let e = encode(dir(step * 0.5 - i as f32 * step, 0.0));
    let top = ((n - 1) / 2).min(3);
    let mut out = [0.0; CH];
    for c in 0..CH {
        let m = order(c);
        // Spherical weights that make a level source decode as a circular one
        if m <= top { out[c] = e[c] * [1.0, 0.667, 0.533, 0.457][m] * (m as f32 * std::f32::consts::FRAC_PI_2 / (top + 1) as f32).cos() / (n as f32).sqrt() * [0.707, 0.707, 0.514, 0.404][top] * RING; }
    }
    out
}

#[cfg(test)]
mod ring_tests {
    use super::*;
    #[test]
    fn sound_comes_from_where_it_is() {
        for n in [4, 5, 6, 8] {
            let step = std::f32::consts::TAU / n as f32;
            let mut power = vec![];
            for k in 0..48 {
                let az = k as f32 * std::f32::consts::TAU / 48.0;
                let e = encode(dir(az, 0.0));
                let g: Vec<f32> = (0..n).map(|i| ring_decode(i, n).iter().zip(&e).map(|(a, b)| a * b).sum()).collect();
                let p: f32 = g.iter().map(|x| x * x).sum();
                let (x, y) = g.iter().enumerate().fold((0.0, 0.0), |s, (i, v)| { let a = step * 0.5 - i as f32 * step; (s.0 + v * v * a.cos(), s.1 + v * v * a.sin()) });
                let off = (y.atan2(x) - az + std::f32::consts::PI).rem_euclid(std::f32::consts::TAU) - std::f32::consts::PI;
                assert!(off.abs() < 0.12, "{n} speakers, {az:.2}: off by {off:.2}");
                power.push(p);
            }
            let (a, b) = power.iter().fold((f32::MAX, 0f32), |(a, b), x| (a.min(*x), b.max(*x)));
            println!("{n} speakers: power {a:.3}..{b:.3}");
            assert!(b / a < 1.12, "{n}: {a}..{b}");
        }
    }
}

#[allow(dead_code)]
fn _i(_: Inst) {}

#[cfg(test)]
mod tune_tests {
    use super::*;
    use crate::scenes::SCENES;
    fn notes(e: &Engine, role: bool) -> Vec<(i64, i32)> { e.queue.iter().filter(|v| matches!(v.role, Role::Lead | Role::Answer) == role).map(|v| ((v.t * 1000.0) as i64, v.midi as i32)).collect() }
    #[test]
    fn a_host_tune_is_told_at_once_and_in_every_chapter_after() {
        let mut e = Engine::new(48000.0, SCENES[0].world(), 1798380060.0); for _ in 0..40 { e.block(); }
        let (lead, rest) = (notes(&e, true), notes(&e, false));
        let own = e.comp.ch.theme.clone(); e.set_tune(Some(own.clone()));
        assert_eq!(notes(&e, true), lead, "the same tune again changes nothing"); assert_eq!(notes(&e, false), rest);
        let mut other = own.clone(); let n = other.len(); other[n - 1].step += 3; other[n - 4].step -= 2;
        e.set_tune(Some(other.clone()));
        assert_eq!(notes(&e, false), rest, "only the parts that tell the theme are written again");
        println!("{} theme notes queued", lead.len()); if lead.len() > 3 { assert_ne!(notes(&e, true), lead, "the new tune is heard"); }
        assert!(e.queue.iter().zip(e.queue.iter().skip(1)).all(|(a, b)| a.t <= b.t), "still in order");
        let into = e.now - e.comp.ch.idx as f64 * CHAPTER; assert!(e.queue.iter().all(|v| v.t >= into - 0.05));
        // On to the next chapter: it is planned with the host's tune, first phrase and all
        let left = CHAPTER - into; for _ in 0..((left * 48000.0 / BLOCK as f64) as usize + 4) { e.block(); }
        assert_eq!(e.comp.ch.theme.iter().map(|t| t.step).collect::<Vec<_>>(), other.iter().map(|t| t.step).collect::<Vec<_>>());
        e.set_tune(None); assert_eq!(e.comp.ch.theme.iter().map(|t| t.step).collect::<Vec<_>>(), theme(&e.comp.sense).iter().map(|t| t.step).collect::<Vec<_>>());
    }
}
