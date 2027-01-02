//! The composer. Time is cut into chapters locked to the world clock; each chapter
//! has a key, a tempo, a cast of instruments and a shape. Phrases are written just
//! before they are heard. Given the same place, moment and data, it always writes the same music.

use crate::dsp::instruments::Inst;
use crate::rng::{hash, smooth_noise, Rng};
use crate::sky::PERIODS_YEARS;
use crate::theory::*;
use crate::world::{total, Drive, Sense, Terms};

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

/// Night is calm everywhere, but not in the same way everywhere.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Night { Not, Tide, City, Grove, Open, Frost, Vigil }

/// The kind of night a place has. A place mostly keeps to one, and now and then visits its second.
pub fn night_kind(s: &Sense, place: u64, idx: i64) -> (Night, Drive) {
    if s.night < 0.5 { return (Night::Not, Drive::Night); }
    let cold = 1.0 - s.warmth;
    let mut lean = Rng::at(place, 81, 0);
    let mut w = [
        (Night::Tide, s.sea * 1.3, Drive::Sea),
        (Night::City, s.human * s.human * 1.5, Drive::People),
        (Night::Grove, s.green * s.warmth * 1.5 + s.insects * 0.5, Drive::Green),
        (Night::Open, s.open * 0.7 + s.arid * 0.7, Drive::Open),
        (Night::Frost, (cold - 0.45).max(0.0) * 2.6 + s.snow * 0.8 + s.aurora * 0.6, Drive::Cold),
        (Night::Vigil, 0.45, Drive::Night),
    ];
    for k in w.iter_mut() { k.1 *= 0.65 + 0.7 * lean.f(); }
    w.sort_by(|a, b| b.1.total_cmp(&a.1));
    let visit = w[1].1 > w[0].1 * 0.35 && Rng::at(place, 82, idx).chance(0.3);
    let k = w[visit as usize];
    (k.0, k.2)
}

/// Days have characters too, worn more lightly.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Day { Not, Shore, Street, Canopy, Field, Plain, Ice }

pub fn day_kind(s: &Sense, place: u64, idx: i64) -> (Day, Drive) {
    if s.night >= 0.5 { return (Day::Not, Drive::Daylight); }
    let cold = 1.0 - s.warmth;
    let hot = ((s.warmth - 0.6) / 0.15).clamp(0.0, 1.0);
    let mut lean = Rng::at(place, 88, 0);
    let mut w = [
        (Day::Shore, s.sea * 1.2 * (1.0 - 0.45 * s.human * s.human), Drive::Sea),
        (Day::Street, s.human * s.human * 1.2, Drive::People),
        (Day::Canopy, s.green * hot * 1.4, Drive::Green),
        (Day::Field, s.green * (1.0 - hot) * 1.1 + 0.2, Drive::Green),
        (Day::Plain, s.open * 0.6 + s.arid * 0.8, Drive::Open),
        (Day::Ice, (cold - 0.5).max(0.0) * 2.4 + s.snow * 0.8, Drive::Cold),
    ];
    for k in w.iter_mut() { k.1 *= 0.65 + 0.7 * lean.f(); }
    w.sort_by(|a, b| b.1.total_cmp(&a.1));
    let visit = w[1].1 > w[0].1 * 0.35 && Rng::at(place, 89, idx).chance(0.3);
    let k = w[visit as usize];
    (k.0, k.2)
}

#[derive(Clone, Debug)]
pub struct Chapter {
    pub night: Night,
    pub day: Day,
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
    pub cyc: [[u8; 4]; 4],
    pub variants: Vec<Variant>,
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
    /// The place's own tonic, before wandering
    pub home: i32,
    pub why_mode: Terms,
    pub why_tempo: Terms,
    pub why_part: [Drive; ROLES],
}
#[derive(Clone, Copy, Debug)]
pub struct Tone { /// beats from the start of the theme
    pub at: f32, pub len: f32, pub step: i32 }
#[derive(Clone, Copy, Debug)]
pub struct Step { pub on: bool, pub rung: i32, pub acc: f32 }

fn cell(lat: f64, lon: f64, deg: f64) -> [i64; 2] { let lon = if lat.abs() > 89.9 { 0.0 } else { lon }; [(lat / deg).floor() as i64, (lon / deg).floor() as i64] }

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
    let leap = 0.16 + 0.16 * s.tone;
    // A figure short enough to remember, with one leap or turn to know it by
    let rhythm = loop { let c = cell_for(&mut head); if c.len() >= 3 { break c; } };
    let first: i32 = [0, 2, 4][head.int(3)];
    let mut dirn = if first == 4 || head.chance(0.4) { -1 } else { 1 };
    let mark = 1 + head.int(rhythm.len() - 1);
    let mut figure = vec![first];
    for k in 1..rhythm.len() {
        let j = if k == mark { if head.chance(0.35 + leap) { 3 + head.int(2) as i32 } else { 2 } } else { 1 };
        let q = figure[k - 1] + dirn * j;
        if !(-3..=7).contains(&q) { dirn = -dirn; }
        figure.push(figure[k - 1] + dirn * j);
        if k == mark || head.chance(0.3) { dirn = -dirn; }
    }
    let span: f32 = rhythm.iter().sum::<f32>();
    let gap = (span + 0.5).ceil().max(3.0);
    let up = if head.chance(0.35) { 0.5 } else { 0.0 };
    let mut out: Vec<Tone> = vec![];
    let mut lay = |start: f32, steps: &[i32], last: Option<f32>| {
        let mut at = start + up;
        for (k, (len, st)) in rhythm.iter().zip(steps).enumerate() {
            let len = if k + 1 == steps.len() { last.unwrap_or(*len) } else { *len };
            out.push(Tone { at, len, step: *st }); at += len;
        }
    };
    // Said, said again from another step, then said once more and brought home
    lay(0.0, &figure, None);
    let mean = figure.iter().sum::<i32>() as f32 / figure.len() as f32;
    let shift = [1, 2, 3][mid.weighted(&[1.4, 1.0, 0.5])] * if mean > 2.5 || (mean > 1.0 && mid.chance(0.45)) { -1 } else { 1 };
    let mut again: Vec<i32> = figure.iter().map(|x| x + shift).collect();
    if mid.chance(0.5) { let n = again.len(); again[n - 1] = again[n - 2] - (again[n - 1] - again[n - 2]).signum(); }
    lay(gap, &again, Some(1.0f32.max(*rhythm.last().unwrap())));
    let mut home = figure.clone();
    let n = home.len();
    if n > 3 { home[n - 2] = home[n - 3] + if tail.chance(0.5) { 1 } else { -1 }; }
    let near = home[n - 2];
    let mut rests: Vec<i32> = [-3, 0, 2, 4, 7].into_iter().filter(|x| *x != near && (x - near).abs() <= 3).collect();
    if rests.is_empty() { rests.push(near - 1); }
    home[n - 1] = *tail.pick(&rests);
    lay(gap * 2.0, &home, Some(2.5));
    out
}

/// Fit a contour to moving harmony. The whole line is chosen at once, so it can bend
/// a note here to keep its shape there.
pub fn realise(tones: &[Tone], start: f32, stretch: f32, anchor: f32, lo: i32, hi: i32, chord_at: &dyn Fn(f32) -> Chord) -> Vec<(f32, f32, i32)> {
    if tones.is_empty() { return vec![]; }
    let mut layers: Vec<Vec<(i32, f32)>> = vec![];
    let mean = tones.iter().map(|t| t.step as f32).sum::<f32>() / tones.len() as f32;
    for t in tones {
        let bp = start + t.at * stretch;
        let ch = chord_at(bp);
        let want = anchor + (t.step as f32 - mean) * 12.0 / 7.0;
        let long = t.len * stretch >= 1.0;
        let strong = (bp - bp.floor()).abs() < 0.02;
        let mut c: Vec<(i32, f32)> = ch.scale_ladder(lo, hi).into_iter().filter(|m| (*m as f32 - want).abs() < 5.5).map(|m| {
            let mut cost = (m as f32 - want).abs() * 0.55;
            if !ch.has(m) {
                cost += if long { 3.2 } else if strong { 1.3 } else { 0.25 };
                if ch.has(m - 1) && (long || strong) { cost += 4.0; }
            } else if m.rem_euclid(12) == ch.root { cost += 0.35; } // thirds and fifths sing more than roots
            (m, cost)
        }).collect();
        if c.is_empty() { c.push((ch.nearest(want.clamp(lo as f32, hi as f32)), 0.0)); }
        layers.push(c);
    }
    let mut score: Vec<Vec<f32>> = vec![layers[0].iter().map(|x| x.1).collect()];
    let mut from: Vec<Vec<usize>> = vec![vec![0; layers[0].len()]];
    for k in 1..layers.len() {
        let wanted = tones[k].step - tones[k - 1].step;
        let (mut sc, mut fr) = (vec![], vec![]);
        for (m, c) in &layers[k] {
            let (mut best, mut bi) = (f32::MAX, 0);
            for (i, (q, _)) in layers[k - 1].iter().enumerate() {
                let iv = m - q;
                let mut t = (iv as f32 - wanted as f32 * 1.71).abs() * 0.75;
                if wanted != 0 && iv == 0 { t += 3.5; }
                if wanted != 0 && iv.signum() != wanted.signum() { t += 4.5; }
                if iv.abs() == 6 || iv.abs() == 11 || iv.abs() > 12 { t += 3.0; }
                let v = score[k - 1][i] + t;
                if v < best { best = v; bi = i; }
            }
            sc.push(best + c); fr.push(bi);
        }
        score.push(sc); from.push(fr);
    }
    let last = layers.len() - 1;
    let mut i = (0..layers[last].len()).min_by(|a, b| score[last][*a].total_cmp(&score[last][*b])).unwrap();
    let mut out = vec![(0.0, 0.0, 0); layers.len()];
    for k in (0..=last).rev() { out[k] = (start + tones[k].at * stretch, tones[k].len * stretch, layers[k][i].0); i = from[k][i]; }
    out
}

#[derive(Clone, Copy, Debug)]
pub struct Variant { pub cut: u8, pub invert: bool, pub stretch: f32, pub lift: f32 }

/// In compound time the halves and quarters of a beat become thirds.
fn lilt(b: f32) -> f32 { let f = b.fract(); b.floor() + if f < 0.15 { 0.0 } else if f < 0.4 { 1.0 / 3.0 } else if f < 0.9 { 2.0 / 3.0 } else { 1.0 } }

fn shape_theme(th: &[Tone], v: Variant) -> Vec<Tone> {
    let n = th.len() / 3; // the tune is one figure told three times
    let mut t: Vec<Tone> = match v.cut { 1 => th[n..].to_vec(), 2 => th[2 * n..].to_vec(), 3 => th[..n].to_vec(), _ => th.to_vec() };
    let a0 = t[0].at.floor();
    for x in t.iter_mut() { x.at -= a0; }
    if v.invert { let s0 = t[0].step; for x in t.iter_mut() { x.step = 2 * s0 - x.step; } }
    if let Some(l) = t.last_mut() { l.len = l.len.max(2.0); }
    t
}

/// Fill leaps with a note between, where there is time for one.
fn passing(t: &[Tone], stretch: f32) -> Vec<Tone> {
    let mut out = vec![];
    for (k, x) in t.iter().enumerate() {
        let jump = t.get(k + 1).map_or(0, |n| n.step - x.step);
        if jump.abs() >= 2 && x.len * stretch >= 1.0 {
            out.push(Tone { len: x.len * 0.5, ..*x });
            out.push(Tone { at: x.at + x.len * 0.5, len: x.len * 0.5, step: x.step + jump / 2 });
        } else { out.push(*x); }
    }
    out
}

fn arc(kind: usize, x: f32) -> f32 {
    let bump = |c: f32, w: f32| (-((x - c) / w).powi(2)).exp();
    match kind {
        0 => 0.22 + 0.78 * bump(0.60, 0.29),               // arch
        1 => 0.22 + 0.52 * bump(0.26, 0.14) + 0.78 * bump(0.74, 0.16), // two waves
        2 => 0.20 + 0.8 * (x / 0.82).min(1.0).powf(1.3) * (1.0 - ((x - 0.86) / 0.14).max(0.0)), // long climb
        3 => 0.26 + 0.64 * bump(0.45, 0.40),                // plateau
        _ => 0.16 + 0.34 * bump(0.5, 0.35),                // stillness
    }
}

/// `tune`, when a host sets one (see `Engine::set_tune`), is told in place of the place's own theme in every chapter planned from then on.
pub struct Composer { pub sense: Sense, pub ch: Chapter, place: u64, last_bed: Vec<i32>, pub tune: Option<Vec<Tone>> }

impl Composer {
    pub fn new(sense: Sense, idx: i64) -> Composer {
        let [a, b] = cell(sense.lat, sense.lon, 0.1);
        let place = hash(&[7, a, b]);
        let ch = Self::plan(&sense, place, idx);
        Composer { sense, ch, place, last_bed: vec![], tune: None }
    }
    pub fn next_chapter(&mut self, sense: Sense) { self.sense = sense; self.ch = Self::plan(&self.sense, self.place, self.ch.idx + 1); self.last_bed.clear(); if let Some(t) = &self.tune { self.ch.theme = t.clone(); } }
    /// A phrase written again, as `phrase` would, leaving the voicing of what follows as it was
    pub fn retell(&mut self, p: usize) -> Vec<Ev> { let bed = self.last_bed.clone(); let ev = self.phrase(p); self.last_bed = bed; ev }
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
        // Nights draw from their own stream, so days are untouched by anything decided here.
        let (night, night_why) = night_kind(s, place, idx);
        let mut nr = Rng::at(seed, 80, 0);
        let (beats, sub) = if night == Night::Not || nr.chance(0.2) { (beats, sub) } else { match night {
            Night::Tide => (4, 3), Night::City => (4, 4), Night::Grove => *nr.pick(&[(4, 4), (3, 4), (4, 3)]),
            Night::Frost => *nr.pick(&[(3, 4), (4, 4)]), Night::Vigil => *nr.pick(&[(4, 4), (3, 4), (5, 4)]), _ => (beats, sub) } };
        let (day, day_why) = day_kind(s, place, idx);
        let mut dr = Rng::at(seed, 90, 0);
        let (beats, sub) = if day == Day::Not || dr.chance(0.35) { (beats, sub) } else { match day {
            Day::Shore => (4, 3), Day::Street => (4, 4), Day::Canopy => *dr.pick(&[(4, 4), (3, 4), (4, 3)]),
            Day::Field => *dr.pick(&[(3, 4), (4, 3), (3, 4), (4, 4)]), Day::Plain => *dr.pick(&[(4, 4), (5, 4), (7, 4)]), _ => (beats, sub) } };
        let night_bpm = match night { Night::City => 8.0, Night::Grove => 7.0, Night::Tide => 2.0, Night::Frost => 3.0, Night::Open => -2.0, _ => 0.0 };
        // Every place leans a little one way for good: brighter or darker, quicker or slower.
        let mut lean = Rng::at(place, 85, 0);
        let (lean_bpm, lean_mode) = (lean.bi() * 5.0, lean.bi() * 0.17);
        let luck = r.bi();
        let target = 54.0 + 36.0 * s.energy as f64 + luck as f64 * 6.0 + night_bpm as f64 + lean_bpm as f64;
        let mut why_tempo: Terms = s.why_energy.iter().map(|(d, v)| (*d, v * 36.0)).collect();
        why_tempo.push((Drive::Chance, luck * 6.0));
        why_tempo.push((Drive::Place, lean_bpm));
        if night_bpm != 0.0 { why_tempo.push((night_why, night_bpm)); }
        let phrase_beats = beats * bars;
        let phrases = ((target * CHAPTER / 60.0) / phrase_beats as f64).round().max(6.0) as usize;
        let beat = CHAPTER / (phrases * phrase_beats) as f64;
        // Key wanders around the place's own tonic by fifths
        let home = (place % 12) as i32;
        let wander = (smooth_noise(place, idx as f64 * 0.43) * 3.4).round() as i32;
        let key = (home + wander * 7).rem_euclid(12);
        // Harmonic light
        use Drive as D;
        let mut why_mode = vec![(D::Base, 0.10), (D::Daylight, 0.30 * s.light), (D::Comfort, 0.26 * s.ease), (D::LowSun, 0.12 * s.golden), (D::Season, 0.12 * (s.season * 0.5 + 0.5)), (D::Warmth, 0.10 * s.warmth),
            (D::Storm, -0.14 * s.storm), (D::Falling, -0.10 * s.falling), (D::Night, -0.12 * s.night), (D::Haze, -0.08 * s.haze), (D::Rain, -0.05 * s.rain)];
        let glow = match night { Night::City => 0.18, Night::Tide => 0.13, Night::Grove => 0.07, Night::Open => 0.08, Night::Frost => 0.10, Night::Vigil => 0.06, Night::Not => 0.0 };
        why_mode.push((D::Place, lean_mode));
        if glow > 0.0 { why_mode.push((night_why, glow)); }
        let lightness = total(&why_mode);
        let luck = r.bi();
        let mut x = (1.0 - lightness.clamp(0.0, 1.0)) * 5.0 + luck * 0.9;
        why_mode.push((D::Chance, -luck * 0.18));
        // The darkest mode is kept for heat, haze and strangeness.
        if x > 4.3 && s.rarity + s.haze * 0.6 + s.arid * 0.4 < 0.5 { x = 4.0; }
        let mode = MODES[(x.round().clamp(0.0, 5.0)) as usize];
        let c0 = pick_cycle(&mut r, mode, None);
        let c1 = pick_cycle(&mut r, mode, Some(c0));
        let c2 = loop { let c = pick_cycle(&mut r, mode, Some(c0)); if c != c1 || mode.cycles().len() < 3 { break c; } };
        // The first cycle returns with one chord exchanged for a close relative
        let mut c3 = c0;
        for _ in 0..12 { let i = 1 + r.int(3); let d = (c0[i] as i32 - 1 + [2, -2, 5][r.int(3)]).rem_euclid(7) as u8 + 1; if mode.stable(d) && d != c0[i - 1] && d != c0[(i + 1) % 4] { c3[i] = d; break; } }
        let colour = (0.22 + 0.4 * s.wet + 0.25 * s.human + 0.2 * s.golden - 0.35 * s.open + r.bi() * 0.18).clamp(0.05, 1.0);
        // Shape
        let kind = r.weighted(&[2.0, 1.4, 1.0 + s.golden + s.falling, 1.2 + s.human, 0.3 + s.night * 1.6 + s.snow + (1.0 - s.energy) * 0.8]);
        let kind = match night { Night::City | Night::Grove => 3, Night::Tide => 1, Night::Frost => [0, 3][nr.int(2)], _ => kind };
        let peak = (0.72 + 0.28 * s.energy).max(if night == Night::Not { 0.0 } else { 0.86 });
        let shape: Vec<f32> = (0..phrases).map(|p| arc(kind, (p as f32 + 0.5) / phrases as f32) * peak).collect();
        let sections: Vec<u8> = {
            // Two phrases to a period: long enough to settle into, short enough to stay curious
            let forms: [&[u8]; 5] = [&[0, 3, 1, 0, 2, 3, 0], &[0, 1, 3, 2, 1, 0], &[0, 1, 0, 2, 3, 1, 0], &[0, 3, 2, 1, 3, 0], &[0, 1, 2, 0, 3, 1, 3]];
            let f = *r.pick(&forms);
            (0..phrases).map(|i| f[(i * f.len() / phrases).min(f.len() - 1)]).collect()
        };
        let strange = if r.f() < s.rarity * 1.3 - 0.1 { Some((r.int(3) + 1, r.int(4))) } else { None };
        let bright = (0.30 + 0.40 * s.light + 0.15 * s.ease + 0.1 * s.open - 0.25 * s.haze - 0.18 * s.cloud - 0.1 * s.night - 0.1 * s.snow).clamp(0.08, 1.0);

        // How the theme will be told this time: stated, answered, developed
        let calm = s.energy < 0.38;
        let variants = vec![
            Variant { cut: 0, invert: false, stretch: if calm { 2.0 } else { 1.0 }, lift: 0.0 },
            Variant { cut: 2, invert: false, stretch: 1.0, lift: -2.0 },
            Variant { cut: 1, invert: r.chance(0.5), stretch: if calm || r.chance(0.4) { 2.0 } else { 1.0 }, lift: 3.0 },
            Variant { cut: 3, invert: false, stretch: 2.0, lift: 0.0 },
        ];

        // Cast
        use Inst::*;
        let cold = 1.0 - s.warmth;
        // Pick from weighted options and remember what tipped the choice.
        let choose = |r: &mut Rng, avoid: Option<Inst>, sharp: bool, opts: &[(Inst, f32, &[(Drive, f32)])]| -> (Inst, Drive) {
            let w: Vec<f32> = opts.iter().map(|(i, base, t)| { let mut x = *base; for v in t.iter() { x += v.1; } if Some(*i) == avoid { x = 0.0; } if sharp { x * x } else { x } }).collect();
            let (i, base, t) = opts[r.weighted(&w)];
            let top = t.iter().copied().fold((D::Chance, 0.0), |a, b| if b.1 > a.1 { b } else { a });
            (i, if top.1 > 0.18 && top.1 > base * 0.35 { top.0 } else { D::Chance })
        };
        let struck = |r: &mut Rng, avoid: Option<Inst>| choose(r, avoid, true, &[
            (Felt, 1.3, &[(D::People, s.human * 1.2), (D::Night, s.night * 0.5), (D::Rain, s.rain * 0.8)]),
            (Harp, 0.9, &[(D::Green, s.green * 0.6), (D::LowSun, s.golden * 0.8)]),
            (Steel, 0.35, &[(D::Open, s.open * 0.7), (D::Comfort, s.ease * 0.3)]),
            (Marimba, 0.3, &[(D::Green, s.green * 1.3 * s.warmth), (D::Humid, s.wet * 0.5)]),
            (Kalimba, 0.4, &[(D::Dry, s.arid * 1.5), (D::Warmth, s.warmth * 0.7)]),
            (Vibes, 0.6, &[(D::Rain, s.rain * 0.9), (D::Night, s.night * 0.5), (D::People, s.human * 0.4)]),
            (Glass, 0.15, &[(D::Cold, (cold - 0.45).max(0.0) * 3.2), (D::Snow, s.snow * 1.5), (D::Aurora, s.aurora * 2.0)]),
            (Tine, 0.3, &[(D::People, s.human * 1.0), (D::Night, s.night * 0.4), (D::Haze, s.haze * 0.4)]),
        ]);
        let held = |r: &mut Rng, avoid: Option<Inst>| choose(r, avoid, true, &[
            (Strings, 1.1, &[(D::LowSun, s.golden * 0.8), (D::Storm, s.storm * 0.6)]),
            (Choir, 0.3, &[(D::People, s.human * 0.9), (D::Night, s.night * 0.5), (D::Snow, s.snow * 0.4)]),
            (BowedGlass, 0.2, &[(D::Cold, (cold - 0.4).max(0.0) * 2.5), (D::Aurora, s.aurora * 1.5), (D::High, s.high * 0.6)]),
            (Reed, 0.25, &[(D::Dry, s.arid * 0.7), (D::Haze, s.haze * 0.7), (D::Warmth, s.warmth * 0.2)]),
            (Warm, 1.0, &[(D::Night, s.night * 0.5), (D::Humid, s.wet * 0.4), (D::Sea, s.sea * 0.4)]),
        ]);
        let mut why_part = [D::Chance; ROLES];
        let side = if r.chance(0.5) { 1.0 } else { -1.0 };
        let mut note = |role: Role, x: (Inst, Drive)| { why_part[role as usize] = x.1; x.0 };
        let bed = note(Role::Bed, held(&mut r, None));
        let pulse = note(Role::Pulse, struck(&mut r, None));
        let counter = note(Role::Counter, struck(&mut r, Some(pulse)));
        let lead = if r.chance(0.42) { choose(&mut r, None, false, &[(Breath, 1.2, &[(D::Open, s.open), (D::Wind, s.wind)]), (Strings, 0.8, &[]), (BowedGlass, 0.0, &[(D::Cold, cold * 1.2)]), (Choir, 0.0, &[(D::People, 0.3 * s.human)])]) } else { struck(&mut r, Some(pulse)) };
        // Each place has a usual voice for its tune, so it can be recognised from one hour to the next.
        let voice_of_place = *Rng::at(place, 83, 0).pick(&[Felt, Harp, Steel, Vibes, Breath, Tine, Kalimba, Strings]);
        let usual = Rng::at(place, 84, idx).chance(0.6);
        let lead = if usual && voice_of_place != pulse { (voice_of_place, D::Chance) } else { lead };
        let lead = note(Role::Lead, lead);
        let answer = note(Role::Answer, struck(&mut r, Some(lead)));
        let ground = note(Role::Ground, held(&mut r, Some(bed)));
        note(Role::Rain, (Felt, D::Rain));
        note(Role::Sky, (Felt, if cold > 0.55 { D::Cold } else { D::Night }));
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

        // The tune and the figure under it are always heard, however still the chapter.
        let most = shape.iter().copied().fold(0.0, f32::max);
        for role in [Role::Bed, Role::Pulse, Role::Lead] { if let Some(p) = parts[role as usize].as_mut() { p.enter = p.enter.min(most * 0.62); } }

        // Recast for the kind of day
        {
            let mut cast = |role: Role, p: Option<Part>| { if p.is_some() { why_part[role as usize] = day_why; } parts[role as usize] = p; };
            match day {
                Day::Shore => { cast(Role::Pulse, mk(*dr.pick(&[Harp, Felt, Steel, Vibes]), 0.0, side * 0.7, 0.95)); if dr.chance(0.6) { cast(Role::Beat, None); } }
                Day::Street => {
                    cast(Role::Pulse, mk(*dr.pick(&[Tine, Felt, Vibes, Marimba]), order[1].min(most * 0.62), side * 0.8, 1.0));
                    cast(Role::Bass, mk(Upright, 0.26, 0.0, 1.0));
                    if s.energy > 0.3 { cast(Role::Beat, mk(Skin, 0.42, 0.0, 0.9)); }
                }
                Day::Canopy => {
                    let a = *dr.pick(&[Marimba, Kalimba, Harp]);
                    cast(Role::Pulse, mk(a, 0.0, side * 0.9, 0.95));
                    cast(Role::Counter, mk(if a == Kalimba { Marimba } else { Kalimba }, 0.3, -side * 1.1, 0.75));
                }
                Day::Field => {
                    cast(Role::Pulse, mk(*dr.pick(&[Harp, Steel, Felt]), 0.0, side * 0.6, 0.95));
                    cast(Role::Bed, mk(*dr.pick(&[Strings, Reed, Warm]), order[0].min(most * 0.62), 0.0, 1.0));
                    if dr.chance(0.5) { cast(Role::Beat, None); }
                }
                Day::Plain => {
                    cast(Role::Pulse, mk(*dr.pick(&[Steel, Kalimba, Harp]), 0.12, side * 1.0, 0.9));
                    cast(Role::Counter, None);
                    if dr.chance(0.65) { cast(Role::Beat, None); }
                }
                Day::Ice => {
                    cast(Role::Pulse, mk(*dr.pick(&[Glass, Vibes, Harp]), 0.0, side * 0.9, 0.75));
                    cast(Role::Counter, mk(*dr.pick(&[Harp, Felt]), 0.26, -side * 0.9, 0.7));
                    cast(Role::Beat, None);
                }
                Day::Not => {}
            }
        }

        // Recast for the kind of night
        let mut recast = |parts: &mut [Option<Part>; ROLES], role: Role, p: Option<Part>| { if p.is_some() { why_part[role as usize] = night_why; } parts[role as usize] = p; };
        match night {
            Night::City => {
                recast(&mut parts, Role::Bed, mk(*nr.pick(&[Tine, Felt, Vibes]), 0.0, 0.0, 0.9));
                recast(&mut parts, Role::Bass, mk(Upright, 0.24, 0.0, 0.95));
                recast(&mut parts, Role::Beat, mk(Skin, 0.32, 0.0, 0.55));
                recast(&mut parts, Role::Lead, mk(if usual { voice_of_place } else { *nr.pick(&[Breath, Vibes, Felt, Steel]) }, 0.3, -side * 0.3, 1.0));
            }
            Night::Tide => {
                recast(&mut parts, Role::Pulse, mk(*nr.pick(&[Harp, Felt, Steel]), 0.0, side * 0.6, 0.95));
                parts[Role::Beat as usize] = None;
            }
            Night::Grove => {
                let a = *nr.pick(&[Marimba, Kalimba]);
                recast(&mut parts, Role::Pulse, mk(a, 0.0, side * 0.9, 0.9));
                recast(&mut parts, Role::Counter, mk(if a == Marimba { Kalimba } else { Marimba }, 0.28, -side * 1.0, 0.75));
                recast(&mut parts, Role::Lead, mk(if usual { voice_of_place } else { *nr.pick(&[Breath, Choir, Harp]) }, 0.34, -side * 0.3, 1.0));
                parts[Role::Beat as usize] = None;
            }
            Night::Open => {
                parts[Role::Pulse as usize] = None; parts[Role::Counter as usize] = None; parts[Role::Beat as usize] = None;
                recast(&mut parts, Role::Lead, mk(if usual { voice_of_place } else { *nr.pick(&[Breath, Steel, Bowl, Strings]) }, 0.0, -side * 0.35, 1.1));
                recast(&mut parts, Role::Answer, mk(*nr.pick(&[Steel, Harp, Kalimba]), 0.2, side * 1.2, 0.85));
            }
            Night::Frost => {
                recast(&mut parts, Role::Pulse, mk(Glass, 0.0, side * 0.9, 0.6));
                recast(&mut parts, Role::Counter, mk(*nr.pick(&[Vibes, Harp, Glass]), 0.22, -side * 0.9, 0.6));
                recast(&mut parts, Role::Bed, mk(*nr.pick(&[BowedGlass, Strings, Choir]), 0.12, 0.0, 1.0));
                parts[Role::Beat as usize] = None;
            }
            Night::Vigil => {
                recast(&mut parts, Role::Bed, mk(*nr.pick(&[Felt, Harp, Choir]), 0.0, 0.0, 1.0));
                recast(&mut parts, Role::Lead, mk(if usual { voice_of_place } else { *nr.pick(&[Strings, Choir, Felt]) }, 0.26, -side * 0.3, 1.0));
                parts[Role::Pulse as usize] = None; parts[Role::Beat as usize] = None;
            }
            Night::Not => {}
        }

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
        let (pulse_pat, counter_pat) = match night {
            Night::Tide => { // a wave: up and back once a bar
                let top = bar as i32 / 2;
                ((0..bar as i32).map(|i| Step { on: i % sub as i32 == 0 || nr.chance(0.8), rung: if i <= top { i } else { bar as i32 - i }, acc: nr.range(0.7, 1.0) }).collect(), counter_pat)
            }
            Night::Grove => { let l = *nr.pick(&[bar, 10, 14]); (pat(&mut nr, bar, 0.42), pat(&mut nr, l, 0.36)) }
            Night::City => (pat(&mut nr, bar, 0.22), pat(&mut nr, bar, 0.18)),
            Night::Frost => { // the second follows the first, one beat behind
                let a = pat(&mut nr, bar, 0.36);
                let b = (0..bar).map(|i| a[(i + bar - sub) % bar]).collect(); (a, b)
            }
            _ => (pulse_pat, counter_pat),
        };
        let (pulse_pat, counter_pat) = match day {
            Day::Shore => {
                let top = bar as i32 / 2;
                ((0..bar as i32).map(|i| Step { on: i % sub as i32 == 0 || dr.chance(0.65), rung: if i <= top { i } else { bar as i32 - i }, acc: dr.range(0.7, 1.0) }).collect(), counter_pat)
            }
            Day::Street => { let l = if sub == 4 { 12 } else { bar }; (pat(&mut dr, bar, 0.40), pat(&mut dr, l, 0.24)) }
            Day::Canopy => { let l = *dr.pick(&[bar, 10, 14]); (pat(&mut dr, bar, 0.44), pat(&mut dr, l, 0.34)) }
            Day::Field => { // a low note on the beat, the rest of the chord after it
                let turn = *dr.pick(&[[0, 2, 1, 3], [0, 3, 2, 3], [0, 2, 4, 2]]);
                let mut n = 0;
                ((0..bar).map(|i| { let k = i % sub; let on = k == 0 || k == 2 || dr.chance(0.12); let rung = if i == 0 { n = 0; 0 } else { if on { n += 1; } turn[n % 4] }; Step { on, rung, acc: dr.range(0.75, 1.0) } }).collect(), counter_pat)
            }
            Day::Plain => (pat(&mut dr, bar * 2, 0.17), counter_pat),
            Day::Ice => { let a = pat(&mut dr, bar, 0.32); let b = (0..bar).map(|i| a[(i + bar - sub) % bar]).collect(); (a, b) }
            Day::Not => (pulse_pat, counter_pat),
        };
        Chapter {
            night, day, idx, seed, beats, sub, bars, phrases, beat, key, mode, cyc: [c0, c1, c2, c3], variants, colour, sections, shape, strange,
            ped: r.f() < 0.25 + s.open * 0.35,
            parts, theme: theme(s), swing: if sub == 4 { (s.stress * 0.10 + r.f() * 0.06) * s.energy.max(0.3) } else { 0.0 },
            pulse_pat, counter_pat, bright, home, why_mode, why_tempo, why_part,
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
                let struck = !part.inst.sustained();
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
                if struck {
                    // Chords played by hand: rolled at each change, touched again more softly between
                    for (b, e, v) in &segs {
                        for bar in (*b..*e).step_by(if c.night == Night::City { 1 } else { 2 }) {
                            let first = bar == *b;
                            let late = if c.night == Night::City && !first { [0.0, 1.5, 2.5][r.int(3)] } else { 0.0 };
                            if !first && !r.chance(0.45 + 0.4 * x) { continue; }
                            let roll = if part.inst == Inst::Harp { 0.075 } else if first { 0.035 } else { 0.012 };
                            let from = if first { 0 } else { 1 };
                            for (k, &m) in v.iter().enumerate().skip(from) {
                                let st = bar as f64 * bar_len + late * c.beat + k as f64 * roll + r.gauss() as f64 * 0.006;
                                out.push(Ev { t: t0 + st.max(0.0), role: Role::Bed, inst: part.inst, midi: chords[*b].tune(m, blend * 0.7), vel: (0.24 + 0.3 * lev(st as f32 / plen as f32)) * if first { 1.0 } else { 0.72 } * r.range(0.9, 1.05),
                                    dur: ((*e - bar) as f64 * bar_len) as f32, bright: c.bright, az: (k as f32 / n as f32 - 0.4) * 1.4, el: 0.05, size: 0.15, gain: g * 0.7, verb: 0.25 + 0.3 * space, echo: 0.06, ..base.clone() });
                            }
                        }
                    }
                }
                for i in 0..if struck { 0 } else { segs.len() } {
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
                let first = role == Role::Pulse;
                let (mut push, mut climb) = (1.0, 1.0);
                let keep = keep * match c.night {
                    Night::Tide if first => { // swells two bars long, no two the same size, with slack water between
                        let wave = Rng::at(c.seed, 86, (p * c.bars / 2 + bar / 2) as i64).range(0.35, 1.0);
                        let at = (i % (2 * bar_steps)) as f32 / (2 * bar_steps) as f32;
                        let h = (std::f32::consts::PI * at.powf(0.8)).sin().powi(2) * wave;
                        push = 0.55 + 0.6 * h; climb = 0.45 + 0.55 * wave;
                        if i % (2 * bar_steps) == 0 { 1.0 } else { 0.08 + 1.05 * h }
                    }
                    Night::Grove => if (bar / 2 % 2 == 0) == first || inten > 0.82 { 1.0 } else { push = 0.7; 0.22 }, // one calls, the other replies
                    Night::City => if p % 2 == 1 && bar >= c.bars - 2 { 0.2 } else { 1.0 },
                    Night::Frost => if (bar + p) % 4 == 3 { push = 0.7; 0.12 } else { 1.0 }, // stop and let it ring
                    _ => match c.day {
                        Day::Shore if first => {
                            let wave = Rng::at(c.seed, 86, (p * c.bars / 2 + bar / 2) as i64).range(0.45, 1.0);
                            let at = (i % (2 * bar_steps)) as f32 / (2 * bar_steps) as f32;
                            let h = (std::f32::consts::PI * at.powf(0.8)).sin().powi(2) * wave;
                            push = 0.65 + 0.45 * h; climb = 0.55 + 0.45 * wave;
                            if strong { 1.0 } else { 0.25 + 0.9 * h }
                        }
                        Day::Canopy => if (bar / 2 % 2 == 0) == first || inten > 0.6 { 1.0 } else { push = 0.75; 0.4 },
                        Day::Field => if bar % 4 == 3 && !strong { 0.35 } else { 1.0 },
                        Day::Ice => if (bar + p) % 4 == 3 { push = 0.7; 0.2 } else { 1.0 },
                        _ => 1.0,
                    },
                };
                if !r.chance(keep) { continue; }
                let ch = &chords[bar];
                let lad = ch.ladder(part.lo, part.hi);
                if lad.is_empty() { continue; }
                let off = if role == Role::Counter { 2 } else { 0 };
                let m = lad[(((st.rung as f32 * climb).round() as i32 + off) as usize).min(lad.len() - 1)];
                let acc = st.acc * if i % bar_steps == 0 { 1.0 } else if strong { 0.85 } else { 0.66 };
                let swell = 0.82 + 0.18 * (std::f32::consts::TAU * (pos * 2.0 + tag as f32 * 0.25)).sin();
                let sw = if c.sub == 4 && i % 2 == 1 { c.swing as f64 * stp * 2.0 } else { 0.0 };
                let sus = !matches!(part.inst, Inst::Marimba | Inst::Kalimba);
                out.push(Ev { t: t0 + i as f64 * stp + sw + r.gauss() as f64 * 0.005, role, inst: part.inst, midi: ch.tune(m, blend * 0.7), vel: ((0.22 + 0.42 * inten) * acc * swell * push).clamp(0.05, 0.95),
                    dur: if sus { ((c.bars.min(bar / 2 * 2 + 2) * bar_steps - i) as f64 * stp) as f32 } else { 4.0 }, bright: c.bright, az: part.az + r.bi() * 0.12, el: 0.05 + 0.02 * (m - part.lo) as f32 * 0.5, size: 0.1,
                    gain: g * 0.75, verb: 0.22 + space * 0.35, echo: if role == Role::Counter { 0.30 } else { 0.16 }, ..base.clone() });
            }
        }
        // Lead tells the place's theme; Answer listens, then replies with its last few notes
        {
            let phrase_beats = (c.bars * c.beats) as f32;
            let half = (4 * c.beats) as f32;
            let chord_at = |b: f32| chords[((b / c.beats as f32 + 0.001) as usize).min(c.bars - 1)].clone();
            let mut said: Option<(f32, Vec<Tone>)> = None;
            let mut r = Rng::at(c.seed, 14, p as i64);
            let say = |out: &mut Vec<Ev>, r: &mut Rng, role: Role, part: &Part, g: f32, line: &[(f32, f32, i32)], room: f32, quiet: f32| {
                let n = line.len();
                let top = line.iter().map(|x| x.2).max().unwrap_or(60);
                let mut prev: Option<i32> = None;
                for (k, (bp, len, m)) in line.iter().enumerate() {
                    let bp = &if c.sub == 3 { lilt(*bp) } else { *bp };
                    if *bp >= room { break; }
                    let ch = chord_at(*bp);
                    let sus = part.inst.sustained();
                    let len_s = (len.min(room + 1.0 - bp) as f64 * c.beat) as f32;
                    // Lean into the top of the line, ease out of the end
                    let peak = if *m == top { 1.12 } else { 1.0 };
                    let taper = 1.0 - 0.22 * (k as f32 / n as f32);
                    let glide = match prev { Some(q) if sus && (q - m).abs() <= 5 && r.f() < 0.25 + 0.6 * s.tone => (q - m) as f32 * 60.0, _ => 0.0 };
                    prev = Some(*m);
                    out.push(Ev { t: t0 + *bp as f64 * c.beat + r.gauss() as f64 * 0.011 + 0.008, role, inst: part.inst, midi: ch.tune(*m, blend * 0.7), vel: ((0.36 + 0.32 * x) * peak * taper * quiet).clamp(0.1, 0.9),
                        dur: if sus { len_s * 0.97 } else { (len_s * 2.2).max(1.8) }, atk: if sus { (len_s * 0.22).clamp(0.07, 0.4) } else { 0.0 }, rel: if sus { 0.6 } else { 0.5 }, bright: (c.bright + 0.1).min(1.0), glide,
                        az: part.az, el: 0.12, size: 0.05, gain: g * 0.95, verb: 0.3 + space * 0.4, echo: 0.22, players: if matches!(part.inst, Inst::Strings | Inst::Choir) { 2 } else { 1 }, ..base.clone() });
                }
            };
            if let Some((part, g)) = on(Role::Lead, &mut r) {
                // A repeating plan of statements and silences, so the ear learns to expect the tune
                let plan: [[Option<usize>; 2]; 4] = [[Some(0), None], [Some(3), Some(0)], [Some(2), None], [Some(0), Some(1)]];
                let span = (part.hi - part.lo) as f32;
                let turn = (p + (c.seed % 4) as usize) % 4;
                // Every so often the other voice sings this verse and the usual one listens.
                let hand = turn == 2 && c.parts[Role::Answer as usize].is_some() && Rng::at(c.seed, 91, p as i64).chance(0.6);
                let (role, part, g) = if hand { let q = c.parts[Role::Answer as usize].clone().unwrap(); (Role::Answer, q, g * 0.95) } else { (Role::Lead, part, g) };
                let span = if hand { (part.hi - part.lo) as f32 } else { span };
                for (slot, v) in plan[turn].iter().enumerate() {
                    let Some(v) = v else { continue };
                    if !r.chance(if *v == 0 { 0.85 + 0.3 * x } else { 0.5 + 0.4 * x }) { continue; }
                    let v = c.variants[*v];
                    let mut th = shape_theme(&c.theme, v);
                    // Once it is familiar, a leap or two may be filled in on the way past.
                    if p * 5 > c.phrases * 2 && r.chance(0.45) { th = passing(&th, v.stretch); }
                    let end = th.last().map_or(0.0, |l| l.at) * v.stretch;
                    // Slow statements may use the whole phrase
                    let room = if slot == 0 && end > half - 1.0 { phrase_beats } else { half * (slot + 1) as f32 };
                    let st = slot as f32 * half;
                    if said.as_ref().map_or(false, |(e, _)| *e > st) { continue; }
                    let anchor = part.lo as f32 + span * (0.38 + 0.22 * x) + v.lift;
                    let line = realise(&th, st, v.stretch, anchor, part.lo - 3, part.hi + 3, &chord_at);
                    say(&mut out, &mut r, role, &part, g, &line, room - 0.25, 1.0);
                    if c.night == Night::Vigil { // sung in two parts, the lower keeping to the chord
                        let mut under: Vec<(f32, f32, i32)> = vec![];
                        for (bp, len, m) in &line {
                            let ch = chord_at(*bp);
                            let Some(q) = (m - 9..=m - 3).rev().find(|q| ch.has(*q)) else { continue };
                            match under.last_mut() { Some(l) if l.2 == q => l.1 = bp + len - l.0, _ => under.push((*bp, *len, q)) }
                        }
                        let low = Part { az: -part.az * 1.4, ..part.clone() };
                        say(&mut out, &mut Rng::at(c.seed, 87, p as i64), Role::Lead, &low, g * 0.6, &under, room - 0.25, 0.8);
                    }
                    let k = th.len().saturating_sub(4);
                    let mut echo = th[k..].to_vec();
                    let a0 = echo[0].at; for t in echo.iter_mut() { t.at -= a0; }
                    said = Some(((st + end + 1.5).min(room), echo));
                }
            }
            let mut r = Rng::at(c.seed, 15, p as i64);
            if let Some((part, g)) = on(Role::Answer, &mut r) {
                let (from, th) = said.unwrap_or_else(|| (c.beats as f32, shape_theme(&c.theme, Variant { cut: 3, invert: false, stretch: 1.0, lift: 0.0 })));
                let st = (from / c.beats as f32).ceil() * c.beats as f32;
                if st + 3.0 < phrase_beats && r.chance(0.45 + 0.35 * x) {
                    let anchor = part.lo as f32 + (part.hi - part.lo) as f32 * 0.42;
                    let line = realise(&th, st, 1.0, anchor, part.lo - 3, part.hi, &chord_at);
                    let k = out.len();
                    say(&mut out, &mut r, Role::Answer, &part, g, &line, phrase_beats - 0.25, 0.8);
                    if c.night == Night::Open { for e in out[k..].iter_mut() { e.gain *= 0.75; e.verb = 0.9; e.echo = 0.4; e.bright *= 0.6; e.size = 0.3; } } // from far away
                }
            }
        }
        // Bass
        {
            let mut r = Rng::at(c.seed, 16, p as i64);
            if let Some((part, g)) = on(Role::Bass, &mut r) {
                let style = Rng::at(c.seed, 56, 0).int(3);
                // Choose the lowest note of each chord so the bass walks rather than jumps
                let mut line: Vec<i32> = vec![];
                for b in 0..c.bars {
                    if b > 0 && chords[b].root == chords[b - 1].root { let l = *line.last().unwrap(); line.push(l); continue; }
                    let ch = &chords[b];
                    let third = if ch.pcs.len() > 1 { ch.pcs[1] } else { ch.root };
                    let prev = line.last().copied().unwrap_or(ch.root_in(30));
                    let cand = [(ch.root, 0.0), (third, 3.4), ((ch.root + 7) % 12, 6.5)];
                    line.push((30..=43).flat_map(|m| cand.iter().filter(move |k| k.0 == m % 12).map(move |k| (m, k.1))).min_by(|a, b| { let f = |z: &(i32, f32)| z.1 + (z.0 - prev).abs() as f32 * 0.6 + if b == a { 0.0 } else { 0.0 }; f(a).total_cmp(&f(b)) }).map_or(ch.root_in(30), |z| z.0));
                }
                for bar in 0..c.bars {
                    let ch = &chords[bar];
                    let root = line[bar];
                    let fifth = if ch.has(root + 7) { root + 7 } else { root + 12 };
                    let changed = bar == 0 || chords[bar - 1].root != ch.root;
                    let hits: Vec<(f64, f64, i32)> = if part.inst == Inst::Sub || x < 0.4 { if changed { let mut e = bar + 1; while e < c.bars && chords[e].root == ch.root { e += 1; } vec![(0.0, ((e - bar) * c.beats) as f64 * 0.97, root)] } else { vec![] } }
                    else { match style {
                        0 => vec![(0.0, c.beats as f64 * 0.6, root), (c.beats as f64 - 1.5, 1.4, if r.chance(0.6) { fifth } else { root + 12 })],
                        1 => vec![(0.0, 1.4, root), (1.5, 1.3, root), (c.beats as f64 - 1.0, 0.9, fifth)],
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
                let busy = matches!(c.day, Day::Street | Day::Canopy) && s.energy > 0.45 && c.beat > 0.7;
                let every = if q.chance(0.5) && busy { 1 } else if c.sub == 4 { 2 } else { 3 };
                let has_wood = q.f() < 0.4 + s.green * 0.3;
                let wood = euclid(3 + q.int(3), bar_steps * 2, q.int(9));
                let late = c.night == Night::City; // after dark only a heartbeat and brushes on the beat
                let brush = q.chance(0.5) || late;
                let every = if late { c.sub } else { every };
                let has_wood = has_wood && !late;
                for i in 0..c.bars * bar_steps {
                    let inten = lev(i as f32 / (c.bars * bar_steps) as f32);
                    let k = i % bar_steps;
                    let sw = if c.sub == 4 && i % 2 == 1 { c.swing as f64 * stp * 2.0 } else { 0.0 };
                    let t = t0 + i as f64 * stp + sw + r.gauss() as f64 * 0.004;
                    let mut hit = |inst: Inst, midi: f32, vel: f32, az: f32, verb: f32| out.push(Ev { t, role: Role::Beat, inst, midi, vel: vel * r.range(0.8, 1.05), az, el: 0.0, size: 0.1, gain: g * 0.68, verb, ..base.clone() });
                    if kick[k] { hit(Inst::Kick, 26.0 + (c.key + 10).rem_euclid(12) as f32, 0.55 + 0.35 * inten, 0.0, 0.08); }
                    if skin[k] && inten > 0.45 && !late { hit(Inst::Skin, 45.0 + c.key as f32 + if k % 3 == 0 { 7.0 } else { 0.0 }, 0.25 + 0.4 * inten, 0.7, 0.3); }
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

#[cfg(test)]
mod night_tests {
    use super::*;
    use crate::world::World;
    fn chapter(f: &[(&str, f64)], unix: f64) -> Composer {
        let mut w = World::default();
        for (k, v) in f { assert!(w.set(k, *v)); }
        Composer::new(Sense::new(&w, unix), (unix / CHAPTER) as i64)
    }
    const DESERT: &[(&str, f64)] = &[("lat", 23.0), ("lon", 10.0), ("temp_month", 13.0), ("temp_year", 23.0), ("rain_year", 20.0), ("rain_month", 1.0), ("pop_density", 0.1), ("coast_km", 1100.0)];
    const FROZEN: &[(&str, f64)] = &[("lat", 62.0), ("lon", 129.7), ("temp_month", -38.0), ("temp_year", -9.0), ("rain_year", 240.0), ("rain_month", 10.0), ("pop_density", 20.0), ("coast_km", 700.0)];
    const MIDNIGHT: f64 = 1798329600.0;
    #[test]
    fn tunes_repeat_and_differ() {
        let tune = |lat: f64, lon: f64| { let mut w = World::default(); w.lat = lat; w.lon = lon; theme(&Sense::new(&w, MIDNIGHT)) };
        let mut seen = std::collections::HashSet::new();
        for i in 0..200 {
            let t = tune(-60.0 + (i % 20) as f64 * 6.1, -170.0 + (i / 20) as f64 * 33.7);
            let n = t.len() / 3;
            assert!(t.len() % 3 == 0 && n >= 3, "{t:?}");
            for k in 0..n - 1 { assert_eq!(t[k].len, t[k + n].len); assert_eq!(t[k].len, t[k + 2 * n].len); }
            assert!(t.iter().all(|x| (-7..=11).contains(&x.step)), "{t:?}");
            assert!(t.windows(2).all(|w| w[1].at >= w[0].at + w[0].len - 0.01), "{t:?}");
            seen.insert(t.iter().map(|x| format!("{}:{} ", x.step, x.len)).collect::<String>());
        }
        assert!(seen.len() > 185, "{}", seen.len());
    }
    #[test]
    fn the_tune_is_always_heard() {
        for f in [DESERT, FROZEN] { for h in 0..48 {
            let mut c = chapter(f, MIDNIGHT + h as f64 * 1800.0);
            let n: usize = (0..c.ch.phrases).map(|p| c.phrase(p).iter().filter(|e| e.role == Role::Lead).count()).sum();
            assert!(n >= 6, "hour {h}: {n} {:?} {:?}", c.ch.day, c.ch.night);
        } }
    }
    #[test]
    fn day_has_no_kind_of_night() { assert_eq!(chapter(DESERT, MIDNIGHT + 11.5 * 3600.0).ch.night, Night::Not); }
    #[test]
    fn places_have_their_own_nights() {
        let most = |f: &[(&str, f64)], h: f64| { let c = chapter(f, MIDNIGHT + h * 3600.0); (0..40).filter(|i| night_kind(&c.sense, c.place, *i).0 == c.ch.night).count() };
        assert_ne!(chapter(DESERT, MIDNIGHT + 23.3 * 3600.0).ch.night, chapter(FROZEN, MIDNIGHT + 15.4 * 3600.0).ch.night);
        assert!(most(DESERT, 23.3) >= 8);
    }
    #[test]
    fn reasons_still_add_up() { // the tempo shown is the tempo aimed for, whatever the night
        for f in [DESERT, FROZEN] { for h in 0..24 {
            let c = chapter(f, MIDNIGHT + h as f64 * 3600.0);
            let shown = 54.0 + total(&c.ch.why_tempo) as f64;
            let grid = 60.0 / (CHAPTER / (6 * c.ch.beats * c.ch.bars) as f64);
            assert!((60.0 / c.ch.beat - shown).abs() < grid, "{shown} {}", 60.0 / c.ch.beat);
        } }
    }
}
