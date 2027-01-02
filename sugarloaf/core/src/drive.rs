//! What riding adds to the music: drums and bass that build, the tune under your board, and the
//! sound of snow and air. Everything is played by Sound of Now's own instruments, in its own room.
use crate::math::ease;
use now_core::dsp::ambi::{encode_wide, CH};
use now_core::dsp::instruments::Inst;
use now_core::dsp::{hz, Noise, OnePole, Svf, BLOCK};
use now_core::engine::Engine;
use now_core::rng::Rng;
use now_core::score::{Ev, Role, Tone, CHAPTER};

/// Told to the sound about thirty times a second
#[derive(Clone, Copy, Default, Debug)]
#[repr(C)]
pub struct Ride { /// 0 still, 1 very fast
    pub speed: f32, /// How much of the band to bring in, 0..1
    pub flow: f32, pub air: f32, pub slip: f32, pub rail: f32, pub boost: f32, pub down: f32, /// 0 snow, 1 bare ground
    pub ground: f32, pub lean: f32, pub on: f32, /// 1 while there is to be music, 0 for only the snow and the weather
    pub music: f32, /// 1 while sitting in meditation: the band all but stops, and the air comes forward
    pub still: f32 }

struct Soon { wait: usize, ev: Ev }
pub struct Drive {
    sr: f32, pub want: Ride, is: Ride, band: f32, step: i64, soon: Vec<Soon>, r: Rng, hp: [Svf; 2], lp: [Svf; 2], cut: f32, close: f32, /// How far the music has faded in, or -1 before the first block
    music: f32,
    nz: [Noise; 3], wind: [Svf; 2], edge: [Svf; 2], ring: Svf, thump: (f32, f32), hiss: OnePole, enc: [[f32; CH]; 4], tone: f32,
    /// A short burst of noise: how long ago, how loud, where, how quickly it dies
    tap: (f32, f32, f32, f32), tapped: Svf,
    /// A struck bowl: how long ago, how loud, how high. And a slow clock for the air.
    bowl: Vec<(f32, f32, f32)>, slow: f32, /// Seconds left of a tune the rest makes way for, and how far it has
    song: f32, way: f32,
    /// The area whose tune is played and the rating (0 green to 3 double black) that colours it, each area's tune, and what the
    /// engine has been given: the area, the rating, and the place the tunes are for
    pub area: u8, pub rate: u8, tunes: Vec<Vec<Tone>>, given: (u8, u8, f64, f64),
}

fn ev(role: Role, inst: Inst, midi: f32, vel: f32, dur: f32, az: f32, el: f32, gain: f32, verb: f32) -> Ev { Ev { t: 0.0, role, inst, midi, vel, dur, atk: 0.02, rel: 0.25, bright: 0.6, glide: 0.0, az, el, size: 0.15, gain, verb, echo: 0.0, players: 1 } }

impl Drive {
    pub fn new(sr: f32) -> Drive {
        Drive { sr, want: Ride::default(), is: Ride::default(), band: 0.0, step: i64::MIN, soon: vec![], r: Rng::new(11), hp: [Svf::default(); 2], lp: [Svf::default(); 2], cut: 14.0, close: 19000.0, music: -1.0, nz: [Noise::new(77), Noise::new(1234567), Noise::new(991)],
            wind: [Svf::default(); 2], edge: [Svf::default(); 2], ring: Svf::default(), thump: (0.0, 0.0), hiss: OnePole::default(), enc: [encode_wide(1.1, 0.1, 0.4), encode_wide(-1.1, 0.1, 0.4), encode_wide(0.0, -0.5, 0.3), encode_wide(0.0, -0.3, 0.6)], tone: 0.0, tap: (0.0, 0.0, 900.0, 30.0), tapped: Svf::default(), bowl: vec![], slow: 0.0, song: 0.0, way: 0.0, area: 0, rate: 1, tunes: vec![], given: (0, 1, f64::NAN, f64::NAN) }
    }
    fn later(&mut self, secs: f32, ev: Ev) { if self.soon.len() < 96 { self.soon.push(Soon { wait: (secs.max(0.0) * self.sr) as usize, ev }); } }
    /// Seconds from now to the next sixteenth, or none if one has only just gone by
    fn snap(&self, e: &Engine) -> f32 { let c = &e.comp.ch; let st = c.beat / c.sub as f64; let into = e.now - c.idx as f64 * CHAPTER; let f = (into / st).fract(); if f < 0.3 { 0.0 } else { ((1.0 - f) * st) as f32 } }

    /// Something happened. 0 note (which, streak, side) 1 jump 2 landing (how hard, clean, on the beat) 3 trick (points, chain, on the beat) 4 crash 5 rail 6 near miss 7 finish 8 count 9 whole phrase 10 boost
    /// 11 hands meeting 12 tower bell 13 horn 14 knocking 15 snow falling or bursting (how much) 16 a footstep (how hard, how snowy) 17 something warm to drink 18 someone speaking (whose voice, how many words, side) 19 a bowl struck (how many times)
    /// 20 the end of something done together: the place's own tune, plainly (0) or with some life in it (1), and the chord it comes home to (2)
    pub fn event(&mut self, e: &Engine, kind: i32, a: f32, b: f32, c: f32) {
        let ch = &e.comp.ch; let (now, _, _) = e.harmony(); let beat = ch.beat as f32; let voice = ch.parts[Role::Lead as usize].as_ref().map_or(Inst::Glass, |p| p.inst);
        let bell = match voice { Inst::Felt | Inst::Steel | Inst::Harp => Inst::Vibes, Inst::Vibes | Inst::Glass | Inst::Bowl => Inst::Harp, _ => Inst::Kalimba };
        match kind {
            0 => {
                let th = &ch.theme; if th.is_empty() { return; } let t = th[(a.max(0.0) as usize) % th.len()]; let mean = th.iter().map(|t| t.step as f32).sum::<f32>() / th.len() as f32;
                let aim = 74.0 + (t.step as f32 - mean) * 12.0 / 7.0; let long = t.len >= 1.0;
                let m = now.scale_ladder(60, 91).into_iter().min_by(|p, q| { let k = |m: i32| (m as f32 - aim).abs() + if now.has(m) { 0.0 } else if long { 2.6 } else { 0.7 }; k(*p).total_cmp(&k(*q)) }).unwrap_or(74);
                let w = self.snap(e); let v = 0.62 + 0.03 * b.min(10.0); let f = now.tune(m, 0.5);
                let mut n = ev(Role::Lead, bell, f, v, 1.6, -c * 0.5, 0.15, 0.62, 0.32); n.echo = 0.22; n.bright = 0.7; self.later(w, n);
                if b >= 6.0 { let h = now.nearest(m as f32 - 4.5) as f32; self.later(w, ev(Role::Lead, bell, h, v * 0.8, 1.4, -c * 0.5 + 0.4, 0.2, 0.40, 0.4)); }
                if b >= 14.0 { let mut o = ev(Role::Lead, Inst::Glass, f + 12.0, 0.5, 1.8, -c * 0.5 - 0.4, 0.5, 0.34, 0.55); o.echo = 0.3; self.later(w, o); }
            }
            1 => { let up = now.ladder(60, 84); for (k, m) in up.iter().rev().take(2).rev().enumerate() { self.later(k as f32 * beat / 8.0, ev(Role::Answer, Inst::Tine, *m as f32, 0.35 + 0.2 * a, 0.8, 0.3 - 0.6 * k as f32, 0.4, 0.3, 0.6)); } }
            2 => { self.thump = (0.0, 0.25 + 0.75 * a); if a > 0.22 { self.later(0.0, ev(Role::Beat, Inst::Kick, 30.0, 0.6 + 0.4 * a, 0.5, 0.0, -0.2, 0.85, 0.12)); } if c > 0.5 { self.later(0.0, ev(Role::Beat, Inst::Wood, 84.0, 0.7, 0.2, 0.5, 0.2, 0.4, 0.4)); } }
            3 => {
                // A run up the chord, longer for a better trick
                let size = (a / 700.0).clamp(1.0, 6.0) as usize + 1; let up = now.ladder(62 + (b as i32).min(5) * 2, 100); let w = self.snap(e); let gap = beat / if ch.sub == 3 { 6.0 } else { 8.0 };
                for (k, m) in up.iter().take(size + 1).enumerate() { let mut n = ev(Role::Lead, if k % 2 == 0 { bell } else { Inst::Glass }, *m as f32, 0.5 + 0.06 * k as f32, 1.2, 0.7 - 1.4 * k as f32 / size as f32, 0.3 + 0.08 * k as f32, 0.46, 0.5); n.echo = 0.25; self.later(w + k as f32 * gap, n); }
                if c > 0.5 { let root = now.root_in(48) as f32; self.later(w, ev(Role::Bed, Inst::Bowl, root + 12.0, 0.6, 3.0, 0.0, 0.6, 0.5, 0.7)); }
            }
            4 => { self.thump = (0.0, 1.3); self.close = 700.0; self.band = 0.0; for k in 0..3 { self.later(0.09 * k as f32 * (k as f32 + 1.0), ev(Role::Beat, Inst::Skin, 40.0 - k as f32 * 3.0, 0.8 - 0.2 * k as f32, 0.6, 0.4 - 0.4 * k as f32, 0.0, 0.7, 0.4)); } }
            5 => { let m = now.root_in(72) as f32; self.later(0.0, ev(Role::Beat, if a > 0.5 { Inst::Wood } else { Inst::Tine }, m, 0.8, 0.5, 0.0, -0.2, 0.55, 0.35)); }
            6 => { let m = now.root_in(84) as f32 + 7.0; self.later(0.0, ev(Role::Sky, Inst::Glass, m, 0.4, 0.8, b * 1.4, 0.1, 0.35, 0.6)); }
            7 => { let up = now.ladder(48, 96); for (k, m) in up.iter().step_by(2).take(9).enumerate() { let mut n = ev(Role::Lead, [bell, Inst::Glass, Inst::Harp][k % 3], *m as f32, 0.7, 3.0, 1.0 - 0.25 * k as f32, 0.1 * k as f32, 0.5, 0.6); n.echo = 0.3; self.later(k as f32 * beat / 6.0, n); } self.later(0.0, ev(Role::Bed, Inst::Bowl, now.root_in(48) as f32, 0.8, 5.0, 0.0, 0.7, 0.7, 0.8)); }
            8 => { let m = now.root_in(if a > 0.5 { 84 } else { 72 }) as f32; let w = self.snap(e); self.later(w, ev(Role::Beat, Inst::Tine, m, 0.8, 0.5, 0.0, 0.1, 0.7, 0.3)); self.later(w, ev(Role::Beat, Inst::Kick, 30.0, 0.7, 0.4, 0.0, 0.0, 0.7, 0.1)); }
            9 => { let up = now.ladder(72, 100); let w = self.snap(e); for (k, m) in up.iter().take(5).enumerate() { self.later(w + k as f32 * beat / 8.0, ev(Role::Sky, Inst::Glass, *m as f32, 0.55, 2.0, 1.2 - 0.6 * k as f32, 0.7, 0.42, 0.7)); } }
            10 => { let m = now.root_in(36) as f32; self.later(0.0, ev(Role::Bass, Inst::Sub, m, 0.8, 1.2, 0.0, -0.2, 0.6, 0.1)); }
            11 => { self.tap = (0.0, 0.9, 1500.0, 48.0); self.later(0.0, ev(Role::Beat, Inst::Wood, 79.0, 0.8, 0.2, a * 0.8, 0.1, 0.5, 0.4)); self.later(0.02, ev(Role::Lead, bell, now.root_in(84) as f32, 0.6, 1.0, a * 0.8, 0.3, 0.4, 0.5)); }
            12 => { let m = now.root_in(41) as f32; for k in 0..3 { let w = k as f32 * beat * 1.5; for (d, v, g) in [(0.0, 0.9, 0.9), (12.0, 0.7, 0.5), (19.0, 0.5, 0.3), (28.0, 0.4, 0.2)] { let mut n = ev(Role::Bed, Inst::Bowl, m + d, v * (1.0 - 0.12 * k as f32), 5.0, a, 0.5, g, 0.8); n.atk = 0.002; n.echo = 0.2; self.later(w, n); } self.later(w, ev(Role::Beat, Inst::Tine, m + 24.0, 0.7, 0.8, a, 0.5, 0.4, 0.7)); } }
            13 => { let m = now.root_in(50) as f32; for (w, d) in [(0.0, 0.22), (0.30, 0.55)] { for (up, g) in [(0.0, 0.55), (7.0, 0.42), (12.0, 0.25)] { let mut n = ev(Role::Lead, Inst::Reed, m + up, 0.85, d, a, 0.0, g, 0.45); n.rel = 0.06; n.echo = 0.25; self.later(w, n); } } }
            14 => { for (k, w) in [0.0, 0.16, 0.32].into_iter().enumerate() { self.later(w, ev(Role::Beat, Inst::Wood, 55.0 + k as f32, 0.8, 0.2, a, 0.0, 0.75, 0.2)); } }
            15 => { self.tap = (0.0, 0.25 + 0.5 * a, 620.0, 9.0 - 3.0 * a); }
            16 => { self.tap = (0.0, (0.10 + 0.16 * a) * (0.6 + 0.4 * b), if b > 0.5 { 2100.0 } else { 850.0 }, if b > 0.5 { 21.0 } else { 38.0 }); }
            17 => { for (k, m) in now.ladder(64, 92).iter().take(4).enumerate() { let mut n = ev(Role::Lead, Inst::Kalimba, *m as f32, 0.6, 1.2, 0.3 - 0.2 * k as f32, 0.2, 0.5, 0.4); n.echo = 0.2; self.later(k as f32 * beat / 8.0, n); } }
            // Nobody speaks aloud: a few low notes from the chord, in time with the words
            18 => { let low = 50 + (a * 22.0) as i32; let l = now.ladder(low, low + 15); if l.is_empty() { return; } let inst = [Inst::Marimba, Inst::Reed, Inst::Kalimba, Inst::Upright, Inst::Tine][(a * 4.99) as usize % 5]; let mut at = self.r.f() * l.len() as f32; let mut w = 0.0; for _ in 0..(b as usize).clamp(2, 9) { at = (at + (self.r.f() - 0.5) * 3.4).clamp(0.0, l.len() as f32 - 1.0); let mut n = ev(Role::Answer, inst, l[at as usize] as f32, 0.40 + 0.2 * self.r.f(), 0.10, c, 0.1, 0.30, 0.22); n.rel = 0.05; self.later(w, n); w += 0.085 + 0.05 * self.r.f(); } }
            // Its own voice, since everything else is held down while you sit
            19 => { let f = hz(now.root_in(50) as f32); for k in 0..(a as usize).clamp(1, 3) { self.bowl.push((-4.5 * k as f32, 1.0 - 0.15 * k as f32, f)); } }
            20 if a > 1.5 => {
                let w = self.snap(e); let up = now.ladder(48, 90); for (k, m) in up.iter().step_by(2).take(7).enumerate() { let mut n = ev(Role::Lead, if k % 2 == 0 { bell } else { Inst::Harp }, *m as f32, 0.70, 4.0, 0.9 - 0.3 * k as f32, 0.1 + 0.08 * k as f32, 1.05, 0.6); n.echo = 0.2; self.later(w + k as f32 * beat / 10.0, n); }
                self.later(w, ev(Role::Bed, Inst::Bowl, now.root_in(48) as f32, 0.8, 6.0, 0.0, 0.6, 0.7, 0.8));
            }
            20 => {
                // All three times it is said, no longer than a dozen seconds, an octave of glass over the last
                let th = ch.theme.clone(); let Some(end) = th.last().map(|t| t.at + t.len) else { return }; let mean = th.iter().map(|t| t.step as f32).sum::<f32>() / th.len() as f32; let k = if end * beat > 12.0 { 0.5 } else { 1.0 }; let w = self.snap(e) + beat * 0.5; let mut was = 0; self.song = w + end * beat * k + 0.6;
                for t in th.iter() {
                    let aim = 72.0 + (t.step as f32 - mean) * 12.0 / 7.0; let long = t.len >= 1.0; let m = now.scale_ladder(57, 88).into_iter().min_by(|p, q| { let c = |m: i32| (m as f32 - aim).abs() + if now.has(m) { 0.0 } else if long { 2.2 } else { 0.6 }; c(*p).total_cmp(&c(*q)) }).unwrap_or(72); let at = w + t.at * beat * k; let f = now.tune(m, 0.4);
                    let mut n = ev(Role::Answer, bell, f, 0.74 + 0.08 * a, (t.len * beat * k * 1.6).max(1.2), 0.2, 0.2, 1.7, 0.42); n.echo = 0.18; n.bright = 0.6 + 0.15 * a; self.later(at, n);
                    if t.at * 3.0 > end * 1.9 { self.later(at, ev(Role::Answer, Inst::Glass, f + 12.0, 0.45, 1.8, -0.4, 0.5, 0.55, 0.6)); }
                    let bar = (t.at / 4.0) as i32 + 1; if bar != was { was = bar; let r = now.root_in(43) as f32; self.later(at, ev(Role::Answer, Inst::Bowl, r, 0.6, 4.0, 0.0, 0.5, 0.6, 0.7)); if let Some(h) = now.ladder(55, 70).get(1) { self.later(at + beat * 0.5 * k, ev(Role::Answer, Inst::Harp, *h as f32, 0.5, 2.4, -0.6, 0.1, 0.55, 0.5)); } }
                }
            }
            _ => {}
        }
    }

    /// One sixteenth of the band
    /// Give the engine the area's tune, coloured by the rating, when either changes, or the place does. The engine tells it from the next note on,
    /// and plans every chapter after with it.
    pub fn give(&mut self, e: &mut Engine) {
        let s = &e.comp.sense; if e.comp.tune.is_some() && (self.area, self.rate, s.lat, s.lon) == self.given { return; } // a new engine has none
        if self.tunes.is_empty() || (s.lat, s.lon) != (self.given.2, self.given.3) { self.tunes = crate::tunes::tunes(s); }
        self.given = (self.area, self.rate, s.lat, s.lon); let t = self.tunes.get(self.area as usize).map(|t| crate::tunes::colour(t, self.rate)); e.set_tune(t);
    }
    fn sixteenth(&mut self, e: &Engine, k: i64, w: f32) {
        let c = &e.comp.ch; let sub = c.sub as i64; let b = self.band; let pos = k.rem_euclid(sub * c.beats as i64); let (on, beat) = (pos % sub, pos / sub); let half = if sub == 4 { 2 } else { -1 };
        let (now, _, _) = e.harmony(); let st = (c.beat / c.sub as f64) as f32; let w = w + if sub == 4 && on % 2 == 1 { c.swing * st * 2.0 } else { 0.0 }; let j = 0.88 + 0.2 * self.r.f(); let tuned = 26.0 + (c.key + 10).rem_euclid(12) as f32;
        let gain = 1.2 * (b * 1.6).min(1.0); let mut out: Vec<(f32, Ev)> = vec![]; let mut hit = |inst, midi, vel: f32, az, g: f32, verb| out.push((w, ev(Role::Beat, inst, midi, vel * j, 0.4, az, 0.0, g * gain, verb)));
        let wild = b > 0.72;
        // Kick: on the strong beats, then every beat, then twice as often with a push
        if on == 0 && (b > 0.38 || (b > 0.12 && beat % 2 == 0)) || wild && on == half && beat % 2 == 1 || wild && on == sub - 1 && beat as usize == c.beats - 1 { hit(Inst::Kick, tuned, 0.62 + 0.3 * b, 0.0, 0.92, 0.05); }
        // Backbeat, moving to the off-beats when the pace doubles
        if b > 0.30 && !wild && on == 0 && beat % 2 == 1 || wild && on == half.max(1) { hit(Inst::Skin, 58.0, 0.55 + 0.35 * b, 0.12, 0.70, 0.22); hit(Inst::Brush, 60.0, 0.6 + 0.4 * b, -0.12, 0.62, 0.28); }
        if b > 0.18 && (on == 0 || on == half || b > 0.5) { let acc = if on == half { 1.0 } else if on == 0 { 0.7 } else { 0.45 }; hit(Inst::Shaker, 60.0, acc * (0.45 + 0.4 * b), if k % 2 == 0 { 0.8 } else { -0.8 }, 0.55, 0.12); }
        if b > 0.55 && [3, 6, 10, 13].contains(&(k.rem_euclid(16))) { hit(Inst::Wood, 74.0 + (k.rem_euclid(3) * 5) as f32, 0.5, -0.9, 0.34, 0.3); }
        // Bass: roots, walking up in octaves and fifths as it fills
        let root = now.root_in(28) as f32; if b > 0.22 {
            let play = if wild { on % 2 == 0 || sub == 3 } else if b > 0.45 { on == 0 || on == half } else { on == 0 && beat % 2 == 0 || on == half && beat as usize == c.beats - 1 };
            if play { let up = if wild && on == half { 12.0 } else if b > 0.45 && on == half && beat % 2 == 1 { 7.0 } else { 0.0 }; let fifth = now.has((root + 7.0) as i32); let m = root + if up == 7.0 && !fifth { 12.0 } else { up }; let mut n = ev(Role::Bass, Inst::Upright, m, (0.55 + 0.3 * b) * j, st * 1.8, 0.0, -0.1, 0.62 * gain, 0.06); n.rel = 0.08; out.push((w, n)); }
        }
        // A bright pattern over the top at speed
        if b > 0.5 && (on % 2 == 0 || wild) { let l = now.ladder(64, 88); if !l.is_empty() { let n = l.len() as i64; let q = k.rem_euclid(2 * n - 2); let m = l[(if q < n { q } else { 2 * n - 2 - q }) as usize]; let mut x = ev(Role::Pulse, if e.sense.night > 0.5 { Inst::Kalimba } else { Inst::Marimba }, m as f32, 0.35 + 0.25 * b * if on == 0 { 1.2 } else { 0.9 }, 0.4, if k % 2 == 0 { 0.9 } else { -0.9 }, 0.2, 0.34 * ((b - 0.5) * 3.0).min(1.0), 0.25); x.echo = 0.12; out.push((w, x)); } }
        for (w, n) in out { self.later(w, n); }
    }

    /// Render the next block of everything.
    pub fn render(&mut self, e: &mut Engine, l: &mut [f32; BLOCK], r: &mut [f32; BLOCK]) {
        let dt = BLOCK as f32 / self.sr; let w = self.want; let q = &mut self.is;
        for (a, b, up, down) in [(&mut q.speed, w.speed, 0.4, 0.4), (&mut q.flow, w.flow, 1.0, 2.5), (&mut q.air, w.air, 0.10, 0.05), (&mut q.slip, w.slip, 0.03, 0.06), (&mut q.rail, w.rail, 0.02, 0.05), (&mut q.boost, w.boost, 0.15, 0.4), (&mut q.down, w.down, 0.03, 0.8), (&mut q.ground, w.ground, 0.3, 0.3), (&mut q.on, w.on, 0.5, 0.5), (&mut q.still, w.still, 3.5, 1.6)] { *a = ease(*a, b, if b > *a { up } else { down }, dt); }
        let is = self.is; let c = &e.comp.ch; let st = c.beat / c.sub as f64; let into = e.now - c.idx as f64 * CHAPTER; let id = c.idx * 1_000_000 + (into / st) as i64;
        if id != self.step {
            self.step = id; let k = (into / st) as i64;             if k % (c.sub * c.beats) as i64 == 0 || self.band < 0.05 || is.flow < self.band - 0.25 { self.band = is.flow; } else if k % c.sub as i64 == 0 { self.band += (is.flow - self.band).clamp(-0.12, 0.10); }
            if is.on > 0.5 && self.want.down < 0.5 { self.sixteenth(e, k, 0.0); }
        }
        // The place's own band makes room, and its tune steps forward when you are flying
        let b = self.band * is.on; if self.music < 0.0 { self.music = 0.0; e.level.fill(0.0); } self.music = (self.music + if w.music > 0.5 { dt / 7.0 } else { -dt / 2.5 }).clamp(0.0, 1.0); let mu = self.music * self.music * (3.0 - 2.0 * self.music) * (1.0 - 0.955 * is.still);
        e.air.level = 1.7 * (1.0 + 1.1 * is.still);
        let lv = &mut e.level; let to = |x: &mut f32, y: f32| *x = ease(*x, y * mu, 0.4, dt); self.song = (self.song - dt).max(0.0); self.way = ease(self.way, if self.song > 0.0 { 1.0 } else { 0.0 }, 0.7, dt); let aside = 1.0 - 0.72 * self.way; for (k, v) in [(Role::Counter, aside), (Role::Answer, 1.0), (Role::Sky, aside), (Role::Rain, 1.0)] { to(&mut lv[k as usize], v); }
        to(&mut lv[Role::Beat as usize], 1.0); to(&mut lv[Role::Bass as usize], 1.0); let under = 1.0 - 0.45 * self.way; to(&mut lv[Role::Bed as usize], (1.0 - 0.22 * b) * under); to(&mut lv[Role::Ground as usize], (1.0 - 0.45 * b) * under); to(&mut lv[Role::Lead as usize], (1.0 + 0.35 * b + 0.25 * is.boost) * aside); to(&mut lv[Role::Pulse as usize], (1.0 + 0.25 * b) * aside);
        let mut k = 0; while k < self.soon.len() { if self.soon[k].wait < BLOCK { let s = self.soon.swap_remove(k); e.play(s.ev, s.wait); } else { self.soon[k].wait -= BLOCK; k += 1; } }
        self.give(e); e.block(); self.foley(e, &is);
        e.finish(l, r);
        // In the air the low end falls away; after a fall everything closes in, then opens again.
        let sr = self.sr; let calm = 0.80 + 0.20 * b; self.cut = ease(self.cut, if is.air > 0.02 { 14.0 * 26f32.powf(is.air) } else { 14.0 }, 0.03, dt); self.close = ease(self.close, 19000.0, 1.3, dt);
        for (ch, x) in [&mut *l, &mut *r].into_iter().enumerate() {
            self.hp[ch].set(self.cut, 0.6, sr); self.lp[ch].set(self.close.min(19000.0), 0.6, sr); let open = self.close > 17500.0;
            for v in x.iter_mut() { let h = self.hp[ch].tick(*v).2; let y = self.lp[ch].tick(h).0; *v = if open { h } else { y } * calm; }
        }
    }

    /// Wind past the ears, the edge in the ground, and the weight of a landing
    fn foley(&mut self, e: &mut Engine, s: &Ride) {
        let sr = self.sr; let v = s.speed * s.on; let bare = 1.0 - self.music; self.slow = (self.slow + BLOCK as f32 / sr) % 3600.0; let t = self.slow; let swell = (0.5 + 0.5 * (t * 0.43).sin()) * (0.55 + 0.45 * (t * 0.171 + 1.0).sin()); let breath = s.still * (0.010 + 0.034 * swell);
        let wind = (0.085 * v * v + 0.030 * bare * v) * (1.0 + 0.5 * s.air) + breath; let grit = s.ground; let chord = e.harmony().0;
        let aim = hz(chord.root_in(if grit > 0.5 { 72 } else { 84 }) as f32 + 7.0); self.tone = if self.tone < 1.0 { aim } else { ease(self.tone, aim, 0.2, BLOCK as f32 / sr) };
        for (i, w) in self.wind.iter_mut().enumerate() { w.set(260.0 + 1150.0 * v + 90.0 * i as f32 + 160.0 * s.air + s.still * (60.0 + 260.0 * swell), 0.75, sr); }
        self.edge[0].set((2300.0 + 2100.0 * s.slip) * (1.0 - 0.6 * grit), 0.7, sr); self.edge[1].set(700.0 - 250.0 * grit, 0.6, sr); self.ring.set(self.tone, 7.0, sr); self.hiss.set(3800.0, sr);
        let touch = (1.0 - s.air).max(0.0) * (1.0 - s.rail); let glide = 0.020 * (1.0 + bare) * v * touch; let cut = 0.20 * s.slip * (0.25 + 0.75 * v) * touch; let scrape = 0.10 * s.rail * (0.4 + 0.6 * v); let (mut t, a) = self.thump; let body = 0.10 * s.down; let (mut u, loud, at, dies) = self.tap; self.tapped.set(at, 0.8, sr);
        let near = 1.0 + 3.4 * bare; // closer while there is no music over it
        for k in 0..BLOCK {
            let (n0, n1, n2) = (self.nz[0].next(), self.nz[1].next(), self.nz[2].next()); let (a0, a1) = (self.wind[0].tick(n0).1 * wind, self.wind[1].tick(n1).1 * wind);
            let hi = self.edge[0].tick(n2).1; let lo = self.edge[1].tick(n2).1; let ring = self.ring.tick(n2).1; let mut x = hi * (cut + glide * 0.6) + lo * (glide + cut * 0.45 + body) + ring * (cut * 0.30 + scrape);
            if a > 0.0 { let env = (-t * 17.0).exp(); x += a * 0.34 * (env * (std::f32::consts::TAU * (62.0 * t + 0.9 * (1.0 - (-t * 30.0).exp()))).sin() + (-t * 26.0).exp() * self.hiss.lp(n1) * 0.55); t += 1.0 / sr; }
            if loud > 0.0 { let env = (-u * dies).exp() * (u * 400.0).min(1.0); x += self.tapped.tick(n0 * (0.55 + 0.45 * n1.abs() * 2.0)).1 * loud * env * 0.6; u += 1.0 / sr; }
            for c in 0..CH { e.bus[c][k] += near * (a0 * self.enc[0][c] + a1 * self.enc[1][c] + x * self.enc[if s.rail > 0.5 { 2 } else { 3 }][c]); }
        }
        // Pairs of tones a little apart, so it wavers as it fades. The high ones go first.
        for q in self.bowl.iter_mut() { for k in 0..BLOCK { let t = q.0 + k as f32 / sr; if t < 0.0 { continue; } let on = (t * 260.0).min(1.0); for (c, (m, loud, dies, apart)) in [(1.0f32, 0.50f32, 7.0f32, 0.55f32), (2.74, 0.26, 4.2, 0.9), (5.21, 0.11, 2.1, 1.7), (8.35, 0.05, 0.9, 2.6)].into_iter().enumerate() { let f = q.2 * m; if f > 9000.0 { continue; } let g = 0.21 * q.1 * loud * on * (-t / dies).exp(); let w = std::f32::consts::TAU; let (x, y) = ((w * f * t).sin() * g, (w * (f + apart) * t).sin() * g * 0.8); for i in 0..CH { e.bus[i][k] += x * self.enc[c % 2][i] + y * self.enc[1 - c % 2][i]; } } } q.0 += BLOCK as f32 / sr; }
        self.bowl.retain(|q| q.0 < 26.0);
        self.thump = if t > 0.6 { (0.0, 0.0) } else { (t, a) }; self.tap = if u > 0.9 { (0.0, 0.0, at, dies) } else { (u, loud, at, dies) };
    }
}

#[cfg(test)]
mod tests {
    use super::*; use now_core::scenes::SCENES;
    /// How loud each second is, in dB, riding along with the music as `music(t)` says
    fn levels(secs: usize, want: impl Fn(f32) -> Ride) -> Vec<f32> {
        const SR: f32 = 48000.0; let mut e = Engine::new(SR, SCENES[0].world(), 1798380060.0); e.set_output(1); let mut d = Drive::new(SR); let mut v = vec![(0.0f32, 0); secs];
        for b in 0..(secs as f32 * SR) as usize / BLOCK { let t = (b * BLOCK) as f32 / SR; d.want = want(t); let (mut l, mut r) = ([0f32; BLOCK], [0f32; BLOCK]); d.render(&mut e, &mut l, &mut r); let q = &mut v[(t as usize).min(secs - 1)]; for x in l.iter().chain(&r) { assert!(x.is_finite()); q.0 += x * x; q.1 += 1; } }
        v.iter().map(|(s, n)| 10.0 * (s / (*n).max(1) as f32 + 1e-12).log10()).collect()
    }
    #[test]
    fn sitting_still_leaves_the_air_and_then_the_music_comes_back() {
        let v = levels(110, |t| Ride { on: 1.0, music: 1.0, still: if (20.0..80.0).contains(&t) { 1.0 } else { 0.0 }, ..Default::default() }); let mean = |a: usize, b: usize| v[a..b].iter().sum::<f32>() / (b - a) as f32; println!("before {:.1}, still {:.1}, after {:.1}\n{:.0?}", mean(10, 20), mean(45, 80), mean(100, 110), v);
        assert!(mean(45, 80) < mean(10, 20) - 8.0 && mean(45, 80) > -55.0); assert!(mean(100, 110) > mean(45, 80) + 7.0);
    }
    #[test]
    fn a_bowl_is_heard_over_stillness_and_fades() {
        const SR: f32 = 48000.0; let mut e = Engine::new(SR, SCENES[0].world(), 1798380060.0); e.set_output(1); let mut d = Drive::new(SR); d.want = Ride { on: 1.0, music: 1.0, still: 1.0, ..Default::default() }; let mut v = vec![0.0f32; 60]; let mut pk = 0f32;
        for b in 0..(60.0 * SR) as usize / BLOCK { if b == (30.0 * SR) as usize / BLOCK { d.event(&e, 19, 1.0, 0.0, 0.0); } let (mut l, mut r) = ([0f32; BLOCK], [0f32; BLOCK]); d.render(&mut e, &mut l, &mut r); for x in l.iter().chain(&r) { pk = pk.max(x.abs()); v[((b * BLOCK) as f32 / SR) as usize] += x * x / (2.0 * SR); } }
        let db: Vec<f32> = v.iter().map(|x| 10.0 * (x + 1e-12).log10()).collect(); println!("{db:.0?} peak {pk:.2}"); assert!(db[30] > db[29] + 8.0 && db[31] > db[50] + 6.0 && pk < 0.95);
    }
    #[test]
    fn an_ending_plays_the_tune_and_comes_home() {
        // Three times over: as it would have been, with the rest only making way, and with the tune in the room that makes
        const SR: f32 = 48000.0; for (i, sc) in SCENES.iter().enumerate().take(4) { let run = |how: u8| { let mut e = Engine::new(SR, sc.world(), 1798380060.0); e.set_output(1); let mut d = Drive::new(SR); d.want = Ride { on: 1.0, music: 1.0, ..Default::default() }; let mut v = vec![0.0f32; 60]; let mut pk = 0f32; let mut long = 0.0;
            for b in 0..(60.0 * SR) as usize / BLOCK { let t = (b * BLOCK) as f32 / SR; if how > 0 && b == (20.0 * SR) as usize / BLOCK { d.event(&e, 20, 0.0, 0.0, 0.0); long = d.song; if how == 1 { d.soon.clear(); } } if how > 1 && b == (38.0 * SR) as usize / BLOCK { d.event(&e, 20, 2.0, 0.0, 0.0); } let (mut l, mut r) = ([0f32; BLOCK], [0f32; BLOCK]); d.render(&mut e, &mut l, &mut r); for x in l.iter().chain(&r) { assert!(x.is_finite()); pk = pk.max(x.abs()); v[(t as usize).min(59)] += x * x / (2.0 * SR); } } (v, pk, long) };
            let ((a, _, _), (c, _, _), (b, pk, long)) = (run(0), run(1), run(2)); let over = |x: &[f32], y: &[f32], from: usize, to: usize| 10.0 * (x[from..to].iter().sum::<f32>() / y[from..to].iter().sum::<f32>()).log10(); let end = 20 + long as usize;
            println!("scene {i}: {long:.1} s, the rest {:+.1} dB, the tune over it {:+.1}, all of it {:+.1}, the chord {:+.1}, peak {pk:.2}", over(&c, &a, 22, end), over(&b, &c, 22, end), over(&b, &a, 22, end), over(&b, &a, 38, 41)); assert!(over(&b, &c, 22, end) > 3.0 && over(&b, &a, 38, 41) > 2.0 && long < 14.5 && pk < 0.97); }
    }
    #[test]
    fn music_waits_for_the_ride_and_then_fades_in() {
        let on = |t: f32, music: f32| Ride { speed: 0.35, on: 1.0, music: if t < 10.0 { 0.0 } else { music }, slip: 0.1, ..Default::default() };
        let (quiet, both) = (levels(24, |t| on(t, 0.0)), levels(24, |t| on(t, 1.0))); println!("title {:.0?}\nride  {:.0?}", quiet, both);
        assert!(quiet[4..].iter().all(|x| *x > -60.0 && *x < -24.0) && quiet[8..].iter().sum::<f32>() / 16.0 > -36.0, "ski sounds alone, but heard"); assert!((both[9] - quiet[9]).abs() < 0.1); assert!(both[11] - both[9] < 6.0, "no jump"); assert!(both[20..].iter().sum::<f32>() / 4.0 > quiet[20..].iter().sum::<f32>() / 4.0 + 6.0, "music arrives");
    }
}
