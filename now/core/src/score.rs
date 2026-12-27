//! The composer. Time is cut into chapters locked to the world clock; each chapter
//! has a key, a tempo, a cast of instruments and a shape. Phrases are written just
//! before they are heard. Given the same place, moment and data, it always writes the same music.

use crate::dsp::instruments::Inst;
use crate::rng::{hash, smooth_noise, Rng};
use crate::sky::PERIODS_YEARS;
use crate::theory::*;
use crate::world::Sense;

pub const CHAPTER: f64 = 432.0;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Role { Ground, Bed, Pulse, Counter, Lead, Answer, Bass, Beat, Sky, Rain }
pub const ROLES: usize = 10;

#[derive(Clone, Debug)]
pub struct Ev {
    /// Seconds from chapter start
    pub t: f64,
    pub role: Role, pub inst: Inst,
    pub midi: f32, pub vel: f32, pub dur: f32, pub atk: f32, pub rel: f32,
    pub bright: f32, pub glide: f32,
    pub az: f32, pub el: f32, pub size: f32,
    pub gain: f32, pub verb: f32, pub echo: f32, pub players: u8,
}

#[derive(Clone, Debug)]
pub struct Part { pub inst: Inst, pub enter: f32, pub az: f32, pub lo: i32, pub hi: i32, pub gain: f32 }

#[derive(Clone, Debug)]
pub struct Chapter {
    pub idx: i64,
    pub seed: u64,
    pub beats: usize,
    /// Grid steps per beat: 4 straight, 3 compound
    pub sub: usize,
    pub bars: usize,
    pub phrases: usize,
    pub beat: f64,
    pub key: i32,
    pub mode: Mode,
    pub cyc: [[u8; 4]; 2],
    pub colour: f32,
    pub sections: Vec<u8>,
    pub shape: Vec<f32>,
    pub strange: Option<(usize, usize)>,
    pub ped: bool,
    pub parts: [Option<Part>; ROLES],
    pub theme: Vec<Tone>,
    pub swing: f32,
    pub pulse_pat: Vec<Step>, pub counter_pat: Vec<Step>,
    pub bright: f32,
}
#[derive(Clone, Copy, Debug)]
pub struct Tone { /// beats from the start of the theme
    pub at: f32, pub len: f32, pub step: i32 }
#[derive(Clone, Copy, Debug)]
pub struct Step { pub on: bool, pub rung: i32, pub acc: f32 }

fn cell(lat: f64, lon: f64, deg: f64) -> [i64; 2] { [(lat / deg).floor() as i64, (lon / deg).floor() as i64] }

/// The tune that belongs to a place. Its opening is shared across a region, its
/// ending only with the immediate neighbourhood.
pub fn theme(s: &Sense) -> Vec<Tone> {
    let [a, b] = cell(s.lat, s.lon, 9.0);
    let mut head = Rng::new(hash(&[1, a, b]));
    let [a, b] = cell(s.lat, s.lon, 1.5);
    let mut mid = Rng::new(hash(&[2, a, b]));
    let [a, b] = cell(s.lat, s.lon, 0.1);
    let mut tail = Rng::new(hash(&[3, a, b]));
    // Rhythm leans on how the local language keeps time.
    let even: &[&[f32]] = &[&[1.0, 1.0, 1.0], &[0.5, 0.5, 1.0], &[1.0, 0.5, 0.5], &[0.5, 0.5, 0.5, 0.5]];
    let uneven: &[&[f32]] = &[&[1.5, 0.5, 1.0], &[0.75, 0.25, 1.0], &[0.5, 1.5], &[1.5, 0.5]];
    let morae: &[&[f32]] = &[&[0.5, 0.5, 1.5], &[1.0, 1.5, 0.5], &[0.5, 1.0, 0.5, 1.0], &[2.0, 0.5, 0.5]];
    let cell_for = |r: &mut Rng| -> Vec<f32> {
        let k = r.weighted(&[(1.0 - s.stress) * 0.9 + 0.2, s.stress + 0.1, s.mora * 1.6]);
        let set = [even, uneven, morae][k];
        r.pick(set).to_vec()
    };
    let leap = 0.25 + 0.35 * s.tone;
    let mut out = vec![];
    let mut at = if head.chance(0.4) { 0.5 } else { 0.0 };
    let mut step = [0, 2, 4, 4][head.int(4)];
    let mut dirn = if head.chance(0.5) { 1 } else { -1 };
    for (k, r) in [&mut head, &mut mid, &mut tail].into_iter().enumerate() {
        for len in cell_for(r) {
            out.push(Tone { at, len, step });
            at += len;
            if r.chance(0.36) { dirn = -dirn; }
            if step > 6 { dirn = -1; } else if step < -2 { dirn = 1; }
            let j = if r.chance(leap) { [2, 3, 4][r.weighted(&[3.0, 2.0, 1.0])] } else { 1 };
            step += dirn * j;
            if j > 2 { dirn = -dirn; }
        }
        if k < 2 && r.chance(0.3) { at += 0.5; }
    }
    if let Some(l) = out.last_mut() { l.len = 2.5; }
    out
}

fn arc(kind: usize, x: f32) -> f32 {
    let bump = |c: f32, w: f32| (-((x - c) / w).powi(2)).exp();
    match kind {
        0 => 0.12 + 0.88 * bump(0.62, 0.30),               // arch
        1 => 0.14 + 0.62 * bump(0.28, 0.15) + 0.86 * bump(0.74, 0.17), // two waves
        2 => 0.10 + 0.9 * (x / 0.82).min(1.0).powf(1.3) * (1.0 - ((x - 0.86) / 0.14).max(0.0)), // long climb
        3 => 0.20 + 0.7 * bump(0.45, 0.42),                // plateau
        _ => 0.16 + 0.34 * bump(0.5, 0.35),                // stillness
    }
}

pub struct Composer { pub sense: Sense, pub ch: Chapter, place: u64, last_bed: Vec<i32> }

impl Composer {
    pub fn new(sense: Sense, idx: i64) -> Composer {
        let [a, b] = cell(sense.lat, sense.lon, 0.1);
        let place = hash(&[7, a, b]);
        let ch = Self::plan(&sense, place, idx);
        Composer { sense, ch, place, last_bed: vec![] }
    }
    pub fn next_chapter(&mut self, sense: Sense) { self.sense = sense; self.ch = Self::plan(&self.sense, self.place, self.ch.idx + 1); self.last_bed.clear(); }
    pub fn phrase_len(&self) -> f64 { self.ch.beat * (self.ch.beats * self.ch.bars) as f64 }

    fn plan(s: &Sense, place: u64, idx: i64) -> Chapter {
        let seed = hash(&[place as i64, idx]);
        let mut r = Rng::at(seed, 1, 0);
        // Metre
        let (beats, sub) = {
            let w = [3.0 + s.energy * 2.0, 1.5 + s.sea + s.ease * 0.5, 1.2 + s.night * 0.6, 0.25 + s.rarity * 1.6, 0.1 + s.rarity * 0.8];
            [(4, 4), (4, 3), (3, 4), (5, 4), (7, 4)][r.weighted(&w)]
        };
        let bars = 8;
        let target = 54.0 + 36.0 * s.energy as f64 + r.bi() as f64 * 6.0;
        let phrase_beats = beats * bars;
        let phrases = ((target * CHAPTER / 60.0) / phrase_beats as f64).round().max(6.0) as usize;
        let beat = CHAPTER / (phrases * phrase_beats) as f64;
        // Key wanders around the place's own tonic by fifths
        let home = (place % 12) as i32;
        let wander = (smooth_noise(place, idx as f64 * 0.43) * 3.4).round() as i32;
        let key = (home + wander * 7).rem_euclid(12);
        // Harmonic light
        let lightness = 0.10 + 0.30 * s.light + 0.26 * s.ease + 0.12 * s.golden + 0.12 * (s.season * 0.5 + 0.5) + 0.10 * s.warmth
            - 0.14 * s.storm - 0.10 * s.falling - 0.12 * s.night - 0.08 * s.haze - 0.05 * s.rain;
        let mut x = (1.0 - lightness.clamp(0.0, 1.0)) * 5.0 + r.bi() * 0.9;
        // The darkest mode is kept for heat, haze and strangeness.
        if x > 4.3 && s.rarity + s.haze * 0.6 + s.arid * 0.4 < 0.5 { x = 4.0; }
        let mode = MODES[(x.round().clamp(0.0, 5.0)) as usize];
        let c0 = pick_cycle(&mut r, mode, None);
        let c1 = pick_cycle(&mut r, mode, Some(c0));
        let colour = (0.22 + 0.4 * s.wet + 0.25 * s.human + 0.2 * s.golden - 0.35 * s.open + r.bi() * 0.18).clamp(0.05, 1.0);
        // Shape
        let kind = r.weighted(&[2.0, 1.4, 1.0 + s.golden + s.falling, 1.2 + s.human, 0.3 + s.night * 1.6 + s.snow + (1.0 - s.energy) * 0.8]);
        let peak = 0.72 + 0.28 * s.energy;
        let shape: Vec<f32> = (0..phrases).map(|p| arc(kind, (p as f32 + 0.5) / phrases as f32) * peak).collect();
        let sections: Vec<u8> = {
            let pats: [&[u8]; 4] = [&[0, 0, 1, 0], &[0, 0, 0, 1], &[0, 1, 0, 1], &[0, 0, 1, 1]];
            let p = *r.pick(&pats);
            (0..phrases).map(|i| p[i % 4]).collect()
        };
        let strange = if r.f() < s.rarity * 1.3 - 0.1 { Some((r.int(3) + 1, r.int(4))) } else { None };
        let bright = (0.30 + 0.40 * s.light + 0.15 * s.ease + 0.1 * s.open - 0.25 * s.haze - 0.18 * s.cloud - 0.1 * s.night - 0.1 * s.snow).clamp(0.08, 1.0);

        // Cast
        use Inst::*;
        let cold = 1.0 - s.warmth;
        let struck = |r: &mut Rng, avoid: Option<Inst>| {
            let mut w = [
                (Felt, 1.3 + s.human * 1.2 + s.night * 0.5 + s.rain * 0.8),
                (Harp, 0.9 + s.green * 0.6 + s.golden * 0.8),
                (Steel, 0.35 + s.open * 0.7 + s.ease * 0.3),
                (Marimba, 0.3 + s.green * 1.3 * s.warmth + s.wet * 0.5),
                (Kalimba, 0.4 + s.arid * 1.5 + s.warmth * 0.7),
                (Vibes, 0.6 + s.rain * 0.9 + s.night * 0.5 + s.human * 0.4),
                (Glass, 0.15 + (cold - 0.45).max(0.0) * 3.2 + s.snow * 1.5 + s.aurora * 2.0),
                (Tine, 0.3 + s.human * 1.0 + s.night * 0.4 + s.haze * 0.4),
            ];
            for x in w.iter_mut() { if Some(x.0) == avoid { x.1 = 0.0; } }
            w[r.weighted(&w.map(|x| x.1 * x.1))].0
        };
        let held = |r: &mut Rng, avoid: Option<Inst>| {
            let mut w = [
                (Strings, 1.1 + s.golden * 0.8 + s.storm * 0.6),
                (Choir, 0.3 + s.human * 0.9 + s.night * 0.5 + s.snow * 0.4),
                (BowedGlass, 0.2 + (cold - 0.4).max(0.0) * 2.5 + s.aurora * 1.5 + s.high * 0.6),
                (Reed, 0.25 + s.arid * 0.7 + s.haze * 0.7 + s.warmth * 0.2),
                (Warm, 1.0 + s.night * 0.5 + s.wet * 0.4 + s.sea * 0.4),
            ];
            for x in w.iter_mut() { if Some(x.0) == avoid { x.1 = 0.0; } }
            w[r.weighted(&w.map(|x| x.1 * x.1))].0
        };
        let side = if r.chance(0.5) { 1.0 } else { -1.0 };
        let bed = held(&mut r, None);
        let pulse = struck(&mut r, None);
        let counter = struck(&mut r, Some(pulse));
        let lead = if r.chance(0.42) { [Breath, Strings, BowedGlass, Choir][r.weighted(&[1.2 + s.open + s.wind, 0.8, cold * 1.2, 0.3 * s.human])] } else { struck(&mut r, Some(pulse)) };
        let answer = struck(&mut r, Some(lead));
        let ground = held(&mut r, Some(bed));
        let mut order: Vec<f32> = vec![0.0, 0.18, 0.34, 0.52];
        // Which voice speaks first differs every chapter.
        for i in (1..4).rev() { let j = r.int(i + 1); order.swap(i, j); }
        let reg = |i: Inst| match i { Felt => (55, 79), Harp => (52, 79), Steel => (52, 76), Marimba => (52, 79), Kalimba => (60, 84), Vibes => (57, 81), Glass => (67, 91), Tine => (52, 76), Bowl => (55, 80), Breath => (62, 84), Strings => (57, 81), BowedGlass => (64, 86), Choir => (57, 76), _ => (55, 76) };
        let mk = |i: Inst, enter: f32, az: f32, gain: f32| { let (lo, hi) = reg(i); Some(Part { inst: i, enter, az, lo, hi, gain }) };
        let mut parts: [Option<Part>; ROLES] = Default::default();
        parts[Role::Ground as usize] = mk(ground, 0.0, 0.0, 0.8);
        parts[Role::Bed as usize] = mk(bed, order[0], 0.0, 1.0);
        parts[Role::Pulse as usize] = mk(pulse, order[1], side * r.range(0.5, 1.1), 1.0);
        parts[Role::Lead as usize] = mk(lead, order[2], -side * r.range(0.1, 0.45), 1.0);
        parts[Role::Bass as usize] = mk(if s.energy > 0.35 && r.chance(0.55) { Upright } else { Sub }, order[3].max(0.2), 0.0, 1.0);
        if r.f() < 0.35 + s.energy * 0.6 + s.human * 0.3 { parts[Role::Counter as usize] = mk(counter, 0.5, -side * r.range(0.8, 1.6), 0.8); }
        if r.chance(0.6) { parts[Role::Answer as usize] = mk(answer, 0.42, side * r.range(0.5, 1.2), 0.8); }
        if r.f() < s.energy * 1.5 - 0.35 - s.night * 0.15 - s.snow * 0.3 { parts[Role::Beat as usize] = mk(Skin, 0.55 - 0.15 * s.energy, 0.0, 1.0); }
        parts[Role::Sky as usize] = mk(if cold > 0.55 { Glass } else { Bowl }, 0.0, 0.0, 0.5 + 0.5 * s.night);
        if s.rain > 0.0 { parts[Role::Rain as usize] = mk(if s.warmth > 0.5 { Kalimba } else { Glass }, 0.0, 0.0, 0.6); }

        // Ostinatos: one lies in the bar, the other may drift across it
        let bar = beats * sub;
        let pat = |r: &mut Rng, len: usize, dens: f32| -> Vec<Step> {
            let k = ((len as f32 * dens).round() as usize).clamp(2, len);
            let on = euclid(k, len, r.int(len));
            let shape = r.int(4);
            let span = 3 + r.int(4) as i32;
            let mut rung = r.int(3) as i32;
            (0..len).map(|i| {
                rung = match shape {
                    0 => (i as i32) % span,
                    1 => { let m = (i as i32) % (2 * span - 2).max(1); if m < span { m } else { 2 * span - 2 - m } }
                    2 => span - 1 - (i as i32) % span,
                    _ => (rung + [-2, -1, 1, 2, 3][r.int(5)]).rem_euclid(span + 1),
                };
                Step { on: on[i], rung, acc: r.range(0.75, 1.0) }
            }).collect()
        };
        let dens = 0.24 + 0.34 * s.energy + r.bi() * 0.06;
        let pulse_pat = pat(&mut r, bar, dens);
        let cl = if sub == 4 { *r.pick(&[bar, 12, 10, 14]) } else { *r.pick(&[bar, 9, 8]) };
        let counter_pat = pat(&mut r, cl, (dens * 0.75).max(0.16));
        Chapter {
            idx, seed, beats, sub, bars, phrases, beat, key, mode, cyc: [c0, c1], colour, sections, shape, strange,
            ped: r.f() < 0.25 + s.open * 0.35,
            parts, theme: theme(s), swing: if sub == 4 { (s.stress * 0.10 + r.f() * 0.06) * s.energy.max(0.3) } else { 0.0 },
            pulse_pat, counter_pat, bright,
        }
    }

    pub fn chord(&self, p: usize, bar: usize) -> Chord {
        let c = &self.ch;
        // Slow chapters hold each chord twice as long
        let slow = c.beat * c.beats as f64 > 3.6 || c.shape.iter().copied().fold(0.0, f32::max) < 0.5;
        let (sec, i) = if slow { (c.sections[p / 2 * 2], (p % 2) * 2 + bar / 4) } else { (c.sections[p], bar / 2) };
        let cyc = c.cyc[sec as usize];
        if let Some((at, which)) = c.strange { if i == at && p % 2 == 1 { return Chord::borrowed(c.key, c.mode, which); } }
        Chord::diatonic(c.key, c.mode, cyc[i], c.colour)
    }

    /// Write phrase `p`. Events come back in time order.
    pub fn phrase(&mut self, p: usize) -> Vec<Ev> {
        let c = self.ch.clone();
        let s = self.sense.clone();
        let mut out: Vec<Ev> = vec![];
        let plen = self.phrase_len();
        let t0 = p as f64 * plen;
        let bar_len = c.beat * c.beats as f64;
        let stp = c.beat / c.sub as f64;
        let bar_steps = c.beats * c.sub;
        let x = c.shape[p];
        let nx = *c.shape.get(p + 1).unwrap_or(&0.1);
        let lev = |beat_pos: f32| x + (nx - x) * beat_pos;
        let chords: Vec<Chord> = (0..c.bars).map(|b| self.chord(p, b)).collect();
        // Parts leave a little later than they arrive, and sometimes rest to let air in.
        let on = |role: Role, r: &mut Rng| -> Option<(Part, f32)> {
            let part = c.parts[role as usize].clone()?;
            let rising = nx >= x;
            let th = if rising { part.enter } else { part.enter - 0.08 };
            if x < th { return None; }
            if x < 0.8 && r.chance(0.08) && role != Role::Ground { return None; }
            let fade = ((x - th) / 0.22).clamp(0.0, 1.0);
            let g = part.gain;
            Some((part, g * (0.45 + 0.55 * fade)))
        };
        let blend = 0.65;
        let base = Ev { t: 0.0, role: Role::Bed, inst: Inst::Felt, midi: 60.0, vel: 0.5, dur: 1.0, atk: 0.0, rel: 0.5, bright: c.bright, glide: 0.0, az: 0.0, el: 0.0, size: 0.2, gain: 1.0, verb: 0.35, echo: 0.0, players: 1 };
        let space = 0.25 + 0.35 * s.open + 0.15 * s.night;

        // Ground: the tonic, always underneath, breathing with the tide
        {
            let mut r = Rng::at(c.seed, 10, p as i64);
            if let Some((part, g)) = on(Role::Ground, &mut r) {
                let root = 36 + (c.key - 36).rem_euclid(12);
                let tide = 0.75 + 0.25 * s.sky.tide as f32;
                for (k, (m, v)) in [(root, 0.8), (root + 7, 0.42), (root + 12, 0.5)].into_iter().enumerate() {
                    if k == 1 && !c.ped { continue; }
                    let inst = if k == 0 { Inst::Sub } else { part.inst };
                    out.push(Ev { t: t0, role: Role::Ground, inst, midi: m as f32 + if k == 1 { 0.02 } else { 0.0 }, vel: 0.5, dur: plen as f32, atk: 3.5, rel: 4.5, bright: c.bright * 0.5, az: r.bi() * 2.5, size: 0.6, gain: g * v * tide * 0.95, verb: 0.25, players: if k == 0 { 1 } else { 2 }, ..base.clone() });
                }
            }
        }
        // Bed: voiced chords; notes shared between chords are simply held
        {
            let mut r = Rng::at(c.seed, 11, p as i64);
            if let Some((part, g)) = on(Role::Bed, &mut r) {
                let n = if x > 0.6 { 5 } else { 4 };
                let mut segs: Vec<(usize, usize, Vec<i32>)> = vec![];
                let mut b = 0;
                while b < c.bars {
                    let mut e = b + 1;
                    while e < c.bars && chords[e].root == chords[b].root && chords[e].pcs == chords[b].pcs { e += 1; }
                    let v = voice(&chords[b], &self.last_bed, n, 48, 76, 60.0 + 4.0 * c.bright);
                    self.last_bed = v.clone();
                    segs.push((b, e, v));
                    b = e;
                }
                for i in 0..segs.len() {
                    for (k, &m) in segs[i].2.clone().iter().enumerate() {
                        if i > 0 && segs[i - 1].2.contains(&m) { continue; }
                        let mut j = i;
                        while j + 1 < segs.len() && segs[j + 1].2.contains(&m) { j += 1; }
                        let st = segs[i].0 as f64 * bar_len;
                        let len = (segs[j].1 - segs[i].0) as f64 * bar_len;
                        out.push(Ev { t: t0 + st + r.f() as f64 * 0.25, role: Role::Bed, inst: part.inst, midi: chords[segs[i].0].tune(m, blend), vel: 0.35 + 0.4 * lev(st as f32 / plen as f32),
                            dur: len as f32, atk: r.range(1.2, 2.6) * if part.inst == Inst::Reed { 0.6 } else { 1.0 }, rel: 3.2, bright: c.bright * (0.55 + 0.45 * x), az: (k as f32 / n as f32 - 0.4) * 3.6 + r.bi() * 0.3, el: 0.15 + 0.1 * k as f32, size: 0.35,
                            gain: g * [1.0, 0.85, 0.8, 0.75, 0.6][k.min(4)] * 0.55, verb: 0.3 + 0.2 * space, players: 3, ..base.clone() });
                    }
                }
            }
        }
        // Pulse and Counter: patterns that change one note at a time
        for (role, pat0, tag) in [(Role::Pulse, &c.pulse_pat, 12), (Role::Counter, &c.counter_pat, 13)] {
            let mut r = Rng::at(c.seed, tag, p as i64);
            let Some((part, g)) = on(role, &mut r) else { continue };
            let mut pat = pat0.clone();
            let mut mr = Rng::at(c.seed, tag + 40, 0);
            for _ in 0..p {
                let i = mr.int(pat.len());
                if mr.chance(0.6) { pat[i].rung = (pat[i].rung + [-1, 1, 2][mr.int(3)]).clamp(0, 6); } else { let j = mr.int(pat.len()); let a = pat[i].on; pat[i].on = pat[j].on; pat[j].on = a; }
            }
            let total = c.bars * bar_steps;
            let ph0 = p * total;
            for i in 0..total {
                let st = pat[(ph0 + i) % pat.len()];
                if !st.on { continue; }
                let bar = i / bar_steps;
                let pos = i as f32 / total as f32;
                let inten = lev(pos);
                // Thin out off-beats when the music is quiet
                let strong = i % c.sub == 0;
                let keep = if strong { 0.97 } else { 0.35 + 0.75 * inten };
                if !r.chance(keep) { continue; }
                let ch = &chords[bar];
                let lad = ch.ladder(part.lo, part.hi);
                if lad.is_empty() { continue; }
                let off = if role == Role::Counter { 2 } else { 0 };
                let m = lad[((st.rung + off) as usize).min(lad.len() - 1)];
                let acc = st.acc * if i % bar_steps == 0 { 1.0 } else if strong { 0.85 } else { 0.66 };
                let swell = 0.82 + 0.18 * (std::f32::consts::TAU * (pos * 2.0 + tag as f32 * 0.25)).sin();
                let sw = if c.sub == 4 && i % 2 == 1 { c.swing as f64 * stp * 2.0 } else { 0.0 };
                let sus = !matches!(part.inst, Inst::Marimba | Inst::Kalimba);
                out.push(Ev { t: t0 + i as f64 * stp + sw + r.gauss() as f64 * 0.005, role, inst: part.inst, midi: ch.tune(m, blend * 0.7), vel: ((0.22 + 0.42 * inten) * acc * swell).clamp(0.05, 0.95),
                    dur: if sus { ((c.bars.min(bar / 2 * 2 + 2) * bar_steps - i) as f64 * stp) as f32 } else { 4.0 }, bright: c.bright, az: part.az + r.bi() * 0.12, el: 0.05 + 0.02 * (m - part.lo) as f32 * 0.5, size: 0.1,
                    gain: g * 0.75, verb: 0.22 + space * 0.35, echo: if role == Role::Counter { 0.30 } else { 0.16 }, ..base.clone() });
            }
        }
        // Lead and Answer: the place's theme, varied
        for (role, tag) in [(Role::Lead, 14), (Role::Answer, 15)] {
            let mut r = Rng::at(c.seed, tag, p as i64);
            let Some((part, g)) = on(role, &mut r) else { continue };
            // Two slots per phrase, call in the first half, answer in the second; silence is part of it
            for slot in 0..2 {
                let is_ans = role == Role::Answer;
                let p_speak = if is_ans { 0.22 + 0.38 * x } else if slot == 0 { 0.5 + 0.45 * x } else { 0.25 + 0.45 * x };
                if !r.chance(p_speak) { continue; }
                let start_beat = (slot * 4 * c.beats) as f32 + if is_ans { (2 * c.beats) as f32 } else { 0.0 };
                let mut th = c.theme.clone();
                let full = !is_ans && slot == 0 && x > 0.35;
                if !full { let keep = if r.chance(0.5) { th.len() / 2 } else { (th.len() * 2 / 3).max(3) }; if r.chance(0.4) { let cut = th.len() - keep; th.drain(..cut); let a0 = th[0].at; for n in th.iter_mut() { n.at -= a0; } } else { th.truncate(keep); } if let Some(l) = th.last_mut() { l.len = 2.0; } }
                if r.chance(0.18) { let s0 = th[0].step; for n in th.iter_mut() { n.step = 2 * s0 - n.step; } }
                let stretch = if s.energy < 0.38 || r.chance(0.2) { 2.0 } else { 1.0 };
                let room = (4 * c.beats) as f32 - if is_ans { 0.5 } else { 0.0 };
                let shift = *r.pick(&[0, 0, 0, 1, 2, -1]);
                let span = (part.hi - part.lo) as f32;
                let anchor = part.lo as f32 + span * (0.35 + 0.35 * x + 0.1 * r.bi());
                let mut prev: Option<f32> = None;
                let nth = th.len();
                for (k, n) in th.iter().enumerate() {
                    let at = n.at * stretch;
                    if at >= room { break; }
                    let bp = start_beat + at;
                    if bp >= (c.bars * c.beats) as f32 { break; }
                    let bar = (bp / c.beats as f32) as usize;
                    let ch = &chords[bar.min(c.bars - 1)];
                    let lad = ch.scale_ladder(part.lo - 5, part.hi + 5);
                    let a = ch.nearest(anchor);
                    let ai = lad.iter().position(|m| *m == a).unwrap_or(lad.len() / 2) as i32;
                    let mut m = lad[(ai + n.step - 2 + shift).clamp(0, lad.len() as i32 - 1) as usize];
                    let long = n.len * stretch >= 1.0;
                    let on_beat = (bp.fract()).abs() < 0.01;
                    // Notes that linger must belong to the chord
                    if (long || on_beat && k == 0 || k == nth - 1) && !ch.has(m) { m = ch.nearest(m as f32); }
                    let len = (n.len * stretch).min(room - at) as f64 * c.beat;
                    let contour = 0.8 + 0.2 * (std::f32::consts::PI * (k as f32 + 0.5) / nth as f32).sin();
                    let sus = part.inst.sustained();
                    let midi = ch.tune(m, blend * 0.7);
                    let glide = match prev { Some(q) if sus && (q - midi).abs() < 8.0 && r.f() < 0.3 + 0.6 * s.tone => (q - midi) * 100.0 * 0.6, _ => 0.0 };
                    prev = Some(midi);
                    out.push(Ev { t: t0 + bp as f64 * c.beat + r.gauss() as f64 * 0.011 + 0.008, role, inst: part.inst, midi, vel: ((0.36 + 0.34 * x) * contour * if is_ans { 0.8 } else { 1.0 }).clamp(0.1, 0.9),
                        dur: if sus { (len * 0.96) as f32 } else { (len as f32 * 2.2).max(1.8) }, atk: if sus { (len as f32 * 0.22).clamp(0.07, 0.4) } else { 0.0 }, rel: if sus { 0.55 } else { 0.5 }, bright: (c.bright + 0.1).min(1.0), glide,
                        az: part.az, el: 0.12, size: 0.05, gain: g * 0.95, verb: 0.3 + space * 0.4, echo: 0.22, players: if part.inst == Inst::Strings || part.inst == Inst::Choir { 2 } else { 1 }, ..base.clone() });
                }
            }
        }
        // Bass
        {
            let mut r = Rng::at(c.seed, 16, p as i64);
            if let Some((part, g)) = on(Role::Bass, &mut r) {
                let style = Rng::at(c.seed, 56, 0).int(3);
                for bar in 0..c.bars {
                    let ch = &chords[bar];
                    let root = ch.root_in(31);
                    let root = if root > 40 { root - 12 } else { root };
                    let root = if root < 28 { root + 12 } else { root };
                    let changed = bar == 0 || chords[bar - 1].root != ch.root;
                    let hits: Vec<(f64, f64, i32)> = if part.inst == Inst::Sub || x < 0.4 { if changed { let mut e = bar + 1; while e < c.bars && chords[e].root == ch.root { e += 1; } vec![(0.0, ((e - bar) * c.beats) as f64 * 0.97, root)] } else { vec![] } }
                    else { match style {
                        0 => vec![(0.0, c.beats as f64 * 0.6, root), (c.beats as f64 - 1.5, 1.4, if r.chance(0.6) { root + 7 } else { root + 12 })],
                        1 => vec![(0.0, 1.4, root), (1.5, 1.3, root), (c.beats as f64 - 1.0, 0.9, root + 7)],
                        _ => vec![(0.0, c.beats as f64 * 0.9, root)],
                    }};
                    for (b, d, m) in hits {
                        out.push(Ev { t: t0 + bar as f64 * bar_len + b * c.beat + 0.004, role: Role::Bass, inst: part.inst, midi: m as f32 + if part.inst == Inst::Sub { 0.0 } else { 0.0 }, vel: 0.4 + 0.35 * x, dur: (d * c.beat) as f32, atk: 0.12, rel: 0.5, bright: c.bright, size: 0.0, gain: g * 0.8, verb: 0.05, ..base.clone() });
                    }
                }
            }
        }
        // Beat: felt before it is noticed
        {
            let mut r = Rng::at(c.seed, 17, p as i64);
            if let Some((_, g)) = on(Role::Beat, &mut r) {
                let mut q = Rng::at(c.seed, 57, 0);
                let kick = euclid(1 + q.int(2) + (s.energy > 0.55) as usize, bar_steps, 0);
                let skin = euclid(2 + q.int(3), bar_steps, 1 + q.int(bar_steps - 1));
                let every = if q.chance(0.5) { 2 } else { 1 };
                let has_wood = q.f() < 0.4 + s.green * 0.3;
                let wood = euclid(3 + q.int(3), bar_steps * 2, q.int(9));
                let brush = q.chance(0.5);
                for i in 0..c.bars * bar_steps {
                    let inten = lev(i as f32 / (c.bars * bar_steps) as f32);
                    let k = i % bar_steps;
                    let sw = if c.sub == 4 && i % 2 == 1 { c.swing as f64 * stp * 2.0 } else { 0.0 };
                    let t = t0 + i as f64 * stp + sw + r.gauss() as f64 * 0.004;
                    let mut hit = |inst: Inst, midi: f32, vel: f32, az: f32, verb: f32| out.push(Ev { t, role: Role::Beat, inst, midi, vel: vel * r.range(0.8, 1.05), az, el: 0.0, size: 0.1, gain: g * 0.68, verb, ..base.clone() });
                    if kick[k] { hit(Inst::Kick, 26.0 + (c.key + 10).rem_euclid(12) as f32, 0.55 + 0.35 * inten, 0.0, 0.08); }
                    if skin[k] && inten > 0.45 { hit(Inst::Skin, 45.0 + c.key as f32 + if k % 3 == 0 { 7.0 } else { 0.0 }, 0.25 + 0.4 * inten, 0.7, 0.3); }
                    if i % every == 0 && inten > 0.4 { let a = if k % c.sub == 0 { 0.55 } else { 0.85 }; hit(if brush { Inst::Brush } else { Inst::Shaker }, 60.0, (0.12 + 0.3 * inten) * a, -0.8, 0.2); }
                    if has_wood && wood[i % (bar_steps * 2)] && inten > 0.6 { hit(Inst::Wood, 79.0 + (c.key - 7).rem_euclid(12) as f32, 0.2 + 0.25 * inten, 1.3, 0.45); }
                }
            }
        }
        // Sky: Moon and planets sound from where they really are, on slow cycles in
        // proportion to their orbits. Alignments fall together.
        if let Some(part) = &c.parts[Role::Sky as usize] {
            let bodies = s.sky.planets[..5].iter().zip(PERIODS_YEARS).map(|(b, y)| (*b, y)).chain([(s.sky.moon, 0.0748)]);
            for (k, (b, years)) in bodies.enumerate() {
                if b.alt < 2.0 { continue; }
                let seen = if k == 5 { s.sky.moon_lit as f32 } else { [0.5, 1.0, 0.75, 0.9, 0.7][k] };
                let every = 9.0 * (years as f64 / 0.0748).powf(0.36);
                let phase = b.lon / 360.0;
                let w0 = c.idx as f64 * CHAPTER + t0;
                let mut n = ((w0 / every) - phase).ceil();
                while (n + phase) * every < w0 + plen {
                    let at = (n + phase) * every - w0;
                    let bar = ((at / bar_len) as usize).min(c.bars - 1);
                    let q = (at / stp).round() * stp;
                    let lad = chords[bar].ladder(part.lo + 5, part.hi + 7);
                    if !lad.is_empty() && q < plen {
                        let m = lad[(k * 2 + 1) % lad.len()];
                        out.push(Ev { t: t0 + q, role: Role::Sky, inst: part.inst, midi: chords[bar].tune(m, blend), vel: 0.22 + 0.2 * seen, dur: 9.0, bright: 0.4 + 0.3 * c.bright, az: s.az(b.az), el: b.alt.to_radians() as f32, size: 0.0, gain: part.gain * seen * 1.1, verb: 0.75, echo: 0.1, ..base.clone() });
                    }
                    n += 1.0;
                }
            }
        }
        // Rain picks out notes of the chord
        if let Some(part) = &c.parts[Role::Rain as usize] {
            let mut r = Rng::at(c.seed, 19, p as i64);
            let steps = c.bars * bar_steps;
            for i in 0..steps {
                if r.f() > (0.05 + 0.22 * s.rain) * (0.5 + 0.6 * x) { continue; }
                let ch = &chords[i / bar_steps];
                let lad = ch.ladder(74, 96);
                let m = *r.pick(&lad);
                out.push(Ev { t: t0 + i as f64 * stp + r.f() as f64 * 0.05, role: Role::Rain, inst: part.inst, midi: ch.tune(m, blend), vel: r.range(0.08, 0.4), dur: 3.0, bright: c.bright, az: r.bi() * 3.14, el: r.range(0.2, 1.2), size: 0.0, gain: part.gain * 0.6, verb: 0.55, echo: 0.2, ..base.clone() });
            }
        }
        out.sort_by(|a, b| a.t.total_cmp(&b.t));
        out
    }
}
