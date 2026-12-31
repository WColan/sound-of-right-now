//! Struck and sustained instruments built on the oscillator bank.

use super::bank::{Bank, N};
use super::{hz, Noise, OnePole, Svf, BLOCK};
use crate::rng::Rng;
use std::f32::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
#[repr(u8)]
pub enum Inst {
    // struck
    Felt, Harp, Steel, Marimba, Kalimba, Vibes, Glass, Bowl, Tine,
    // sustained
    Strings, Choir, Breath, BowedGlass, Reed, Warm,
    // low end
    Sub, Upright,
    // unpitched
    Kick, Skin, Shaker, Wood, Brush,
}
pub const ALL: [Inst; 22] = [
    Inst::Felt, Inst::Harp, Inst::Steel, Inst::Marimba, Inst::Kalimba, Inst::Vibes, Inst::Glass, Inst::Bowl, Inst::Tine,
    Inst::Strings, Inst::Choir, Inst::Breath, Inst::BowedGlass, Inst::Reed, Inst::Warm, Inst::Sub, Inst::Upright,
    Inst::Kick, Inst::Skin, Inst::Shaker, Inst::Wood, Inst::Brush,
];
impl Inst {
    pub fn sustained(self) -> bool { matches!(self, Inst::Strings | Inst::Choir | Inst::Breath | Inst::BowedGlass | Inst::Reed | Inst::Warm | Inst::Sub) }
    pub fn perc(self) -> bool { matches!(self, Inst::Kick | Inst::Skin | Inst::Shaker | Inst::Wood | Inst::Brush) }
    /// Level trims, set from measured K-weighted loudness so parts balance by default.
    pub fn trim(self) -> f32 { super::db(TRIM_DB[self as usize]) }
}
pub static TRIM_DB: [f32; 22] = [1.3, -2.6, -2.5, -0.8, -5.9, -5.1, -12.1, -10.4, -7.1, -13.1, -11.6, -10.3, -14.7, -13.8, -11.0, -9.7, 1.8, -1.3, -8.0, -6.0, -8.9, -11.3];

/// How the wooden body of an instrument colours what the string gives it.
fn body(inst: Inst, f: f32) -> f32 {
    match inst {
        // air in the soundbox, then the first plates of the top
        Inst::Steel => 0.62 + 0.75 * peak(f, 104.0, 22.0) + 0.85 * peak(f, 205.0, 40.0) + 0.45 * peak(f, 410.0, 80.0) + 0.35 * peak(f, 2300.0, 900.0),
        Inst::Harp => 0.70 + 0.45 * peak(f, 170.0, 45.0) + 0.55 * peak(f, 330.0, 90.0) + 0.30 * peak(f, 1150.0, 450.0),
        Inst::Felt => 0.78 + 0.30 * peak(f, 118.0, 40.0) + 0.35 * peak(f, 270.0, 100.0) + 0.22 * peak(f, 900.0, 400.0),
        Inst::Upright => 0.66 + 0.55 * peak(f, 62.0, 14.0) + 0.75 * peak(f, 108.0, 28.0) + 0.45 * peak(f, 215.0, 60.0) + 0.40 * peak(f, 640.0, 220.0),
        _ => 1.0,
    }
}

/// Struck or plucked: a bank of decaying modes, plus the noise of contact.
pub struct Struck {
    bank: Bank,
    t: f32, atk: f32, rel: f32, relk: f32, hold: i64,
    noise: Noise, nlp: OnePole, nhp: OnePole, namp: f32, ndec: f32,
    trem: f32, trem_ph: f32, trem_w: f32,
    gain: f32, sr: f32,
}

impl Struck {
    pub fn new(inst: Inst, midi: f32, vel: f32, dur: f32, bright: f32, r: &mut Rng, sr: f32) -> Struck {
        let f0 = hz(midi);
        let mut b = Bank::new();
        let mut k = 0;
        let mut last = (1.0f32, 0.0f32);
        let mut put = |b: &mut Bank, f: f32, a: f32, t60: f32, r: &mut Rng| {
            if k >= N || f > sr * 0.42 || a.abs() < 1e-5 { return; }
            // Fade modes near the top of hearing so nothing sounds brittle.
            let a = a / (1.0 + (f / 9000.0).powi(4));
            // Overtones set off out of step, or together they would crack like a whip.
            // Near twins start together, or they would cancel.
            let phase = if (f / last.0 - 1.0).abs() < 0.03 { last.1 + r.bi() * 0.4 } else { r.bi() * 2.4 };
            last = (f, phase);
            b.start(k, phase);
            b.freq(k, 2.0 * PI * f / sr, (-6.91 / (t60.max(0.02) * sr)).exp());
            b.amp_now(k, a);
            k += 1;
        };
        let v = vel.clamp(0.02, 1.0);
        let br = 0.6 + bright * 0.8;
        // No two strikes land in quite the same spot or with quite the same hand.
        let spot = r.gauss().clamp(-2.0, 2.0);
        let br = br * (1.0 + 0.09 * r.gauss().clamp(-2.0, 2.0));
        let (mut atk, mut rel, mut nf, mut na, mut nd) = (0.0008, 0.5, 2000.0, 0.0, 0.006);
        let mut trem = 0.0;
        match inst {
            Inst::Felt => {
                let inh = (0.00032 * (f0 / 261.0).powf(1.1)).clamp(0.00012, 0.004);
                let fc = (380.0 + 1700.0 * v.powf(1.4)) * br + f0 * 0.9;
                let t1 = (10.0 * (130.0 / f0).powf(0.62)).clamp(0.5, 16.0);
                let det = 1.0 + r.range(0.00012, 0.0004);
                // The soundboard knocks as the hammer lands
                for (f, a, t) in [(92.0, 0.10, 0.16), (178.0, 0.07, 0.11), (287.0, 0.045, 0.08)] { put(&mut b, f * (1.0 + 0.02 * spot), a * (0.25 + v), t, r); }
                for n in 1..=14 {
                    let nn = n as f32;
                    let f = nn * f0 * (1.0 + inh * nn * nn).sqrt();
                    let a = ((PI * nn / (8.3 + 0.25 * spot)).sin().abs() + 0.04) * body(inst, f) / nn.powf(0.35) * (-f / fc).exp();
                    let t = t1 / (1.0 + 0.10 * nn.powf(1.25)) * r.range(0.85, 1.15);
                    put(&mut b, f, a * 0.72, t * 0.34, r);
                    put(&mut b, f * det, a * 0.30, t * 1.15, r);
                }
                atk = 0.0022 - 0.0012 * v; rel = 0.32;
                nf = 340.0; na = 0.055 * (0.4 + v); nd = 0.028;
            }
            Inst::Harp | Inst::Steel => {
                let steel = inst == Inst::Steel;
                let pos = if steel { 0.17 } else { 0.31 } + spot * 0.022;
                let fc = (if steel { 2600.0 } else { 1300.0 } + 3000.0 * v) * br;
                let t1 = if steel { 7.0 } else { 4.4 } * (196.0 / f0).powf(0.55);
                let damp = if steel { 0.035 } else { 0.075 };
                let inh = if steel { 0.00006 } else { 0.00002 };
                if steel { for (f, a, t) in [(104.0, 0.05, 0.14), (205.0, 0.045, 0.10)] { put(&mut b, f, a * v, t, r); } }
                for n in 1..=N {
                    let nn = n as f32;
                    let f = nn * f0 * (1.0 + inh * nn * nn).sqrt();
                    let a = (PI * nn * pos).sin() / nn.powf(1.15) * (-f / fc).exp() * body(inst, f);
                    put(&mut b, f, a, (t1 / (1.0 + damp * nn.powf(1.7))).min(9.0) * r.range(0.88, 1.12), r);
                }
                atk = if steel { 0.0005 } else { 0.0011 }; rel = 0.45;
                nf = 1500.0; na = 0.04 * v; nd = 0.005;
            }
            Inst::Marimba => {
                let t1 = (1.9 * (196.0 / f0).powf(0.72)).clamp(0.25, 3.2);
                for (q, a, t) in [(1.0, 1.0, 1.0), (3.98, (0.30 + 0.05 * spot) * v * br, 0.24), (9.55, (0.10 - 0.025 * spot) * v * v * br, 0.10), (16.4, 0.03 * v * v * br, 0.05)] {
                    put(&mut b, f0 * q, a, t1 * t, r);
                }
                atk = 0.0012; nf = 900.0; na = 0.10 * v; nd = 0.007;
            }
            Inst::Kalimba => {
                let t1 = (3.1 * (262.0 / f0).powf(0.6)).clamp(0.4, 5.0);
                for (q, a, t) in [(1.0, 1.0, 1.0), (1.003, 0.25, 1.1), (2.0, 0.05, 0.5), (3.02, 0.035, 0.3), (5.95, (0.17 + 0.03 * spot) * br * v, 0.16), (6.31, (0.10 - 0.02 * spot) * br * v, 0.13), (16.2, 0.04 * v * br, 0.05)] {
                    put(&mut b, f0 * q, a, t1 * t, r);
                }
                atk = 0.0014; nf = 1300.0; na = 0.07 * v; nd = 0.009;
            }
            Inst::Vibes => {
                let t1 = (7.5 * (262.0 / f0).powf(0.5)).clamp(1.5, 11.0);
                for (q, a, t) in [(1.0, 1.0, 1.0), (4.0, (0.20 + 0.03 * spot) * br * (0.4 + v), 0.30), (10.1, 0.05 * v * br, 0.10), (17.0, 0.015 * v, 0.05)] {
                    put(&mut b, f0 * q, a, t1 * t, r);
                }
                atk = 0.0018; rel = 1.0; trem = 0.16; nf = 700.0; na = 0.03 * v; nd = 0.008;
            }
            Inst::Glass => {
                let t1 = (4.6 * (523.0 / f0).powf(0.45)).clamp(0.8, 8.0);
                for (q, a, t) in [(1.0, 1.0, 1.0), (1.0016, 0.4, 1.0), (2.32, 0.30 * br, 0.6), (4.25, 0.16 * br * v, 0.4), (6.63, 0.07 * br * v, 0.25), (9.38, 0.03 * v, 0.15)] {
                    put(&mut b, f0 * q, a, t1 * t, r);
                }
                atk = 0.0016; rel = 1.5;
            }
            Inst::Bowl => {
                let t1 = (15.0 * (196.0 / f0).powf(0.45)).clamp(4.0, 24.0);
                let d = 0.35 / f0; // beating around a third of a hertz
                for (q, a, t) in [(1.0 - d, 0.6, 1.0), (1.0 + d, 0.5, 1.0), (2.71, 0.26 * br, 0.55), (2.71 + 2.2 * d, 0.2 * br, 0.5), (5.08, 0.10 * br * v, 0.3), (8.1, 0.04 * v, 0.18)] {
                    put(&mut b, f0 * q, a, t1 * t, r);
                }
                atk = 0.012; rel = 3.0;
            }
            Inst::Tine => {
                let t1 = (5.5 * (262.0 / f0).powf(0.45)).clamp(0.8, 9.0);
                for (q, a, t) in [(1.0, 1.0, 1.0), (1.0012, 0.25, 1.1), (2.0, 0.30 * v, 0.7), (3.0, 0.16 * v * v, 0.5), (4.0, 0.06 * v * v, 0.4), (6.93, 0.09 * br, 0.07), (13.1, 0.02 * v * br, 0.04)] {
                    put(&mut b, f0 * q, a, t1 * t, r);
                }
                atk = 0.0012; rel = 0.35; trem = 0.08; nf = 500.0; na = 0.03; nd = 0.01;
            }
            Inst::Upright => {
                let t1 = 2.6 * (55.0 / f0).powf(0.4);
                let fc = (240.0 + 420.0 * v) * br;
                for n in 1..=20 {
                    let nn = n as f32;
                    let a = ((PI * nn * (0.24 + 0.012 * spot)).sin() / nn.powf(0.8)) * (-(nn * f0) / fc).exp() * body(inst, nn * f0);
                    put(&mut b, nn * f0, a, t1 / (1.0 + 0.16 * nn.powf(1.3)), r);
                }
                atk = 0.004; rel = 0.18; nf = 500.0; na = 0.05 * v; nd = 0.012;
            }
            _ => {}
        }
        let mut nlp = OnePole::default(); nlp.set(nf, sr);
        let mut nhp = OnePole::default(); nhp.set(nf * 0.25, sr);
        Struck {
            bank: b, t: 0.0, atk: 1.0 / (atk * sr), rel: 1.0, relk: (-1.0 / (rel * sr)).exp(), hold: (dur * sr) as i64,
            noise: Noise::new(r.next() as u32), nlp, nhp, namp: na * 3.0, ndec: (-1.0 / (nd * sr)).exp(),
            trem, trem_ph: r.f() * 6.28, trem_w: 2.0 * PI * 3.6 / sr,
            gain: v.powf(1.15) * (f0 / 262.0).powf(if inst == Inst::Felt || inst == Inst::Upright { 0.34 } else { 0.12 }), sr,
        }
    }
    /// Returns false once silent.
    pub fn render(&mut self, out: &mut [f32]) -> bool {
        let _ = self.sr;
        let mut tmp = [0f32; BLOCK];
        let n = out.len();
        self.bank.add(&mut tmp[..n]);
        let tr = self.trem * (self.trem_ph).sin();
        self.trem_ph += self.trem_w * n as f32;
        let tr2 = self.trem * (self.trem_ph).sin();
        for i in 0..n {
            let env = 1.0 - (-self.t * self.atk).exp();
            self.t += 1.0;
            let mut nz = 0.0;
            if self.namp > 1e-5 {
                let x = self.nlp.lp(self.noise.next());
                nz = (x - self.nhp.lp(x)) * self.namp;
                self.namp *= self.ndec;
            }
            self.hold -= 1;
            if self.hold < 0 { self.rel *= self.relk; }
            let trm = 1.0 - (tr + (tr2 - tr) * i as f32 / n as f32) - self.trem;
            out[i] = (tmp[i] * trm + nz) * env * self.rel * self.gain;
        }
        self.rel > 1e-4 && (self.bank.energy() > 1e-9 || self.namp > 1e-4)
    }
}

/// One player holding one note. Several players per note make an ensemble.
pub struct Sustain {
    inst: Inst,
    bank: Bank,
    n: usize,
    f0: f32,
    t: f32, atk: f32, rel: f32, dur: f32,
    drift_seed: u64, vib_ph: f32, vib_hz: f32,
    wob: [f32; N], wob_to: [f32; N],
    bright: f32, vel: f32,
    noise: Noise, nz1: Svf, nz2: Svf, nlev: f32,
    glide_from: f32, glide_t: f32,
    r: Rng, sr: f32, vowel: f32,
}

fn peak(f: f32, c: f32, bw: f32) -> f32 { let d = (f - c) / bw; 1.0 / (1.0 + d * d) }

impl Sustain {
    #[allow(clippy::too_many_arguments)]
    pub fn new(inst: Inst, midi: f32, vel: f32, dur: f32, atk: f32, rel: f32, bright: f32, glide_from: f32, r: &mut Rng, sr: f32) -> Sustain {
        let mut r = Rng::new(r.next());
        let cents = match inst { Inst::Strings => 7.0, Inst::Choir => 8.0, Inst::Warm => 5.0, Inst::Reed => 3.0, Inst::BowedGlass => 2.0, _ => 1.0 };
        let f0 = hz(midi + r.gauss() * cents * 0.01);
        let max = match inst { Inst::Sub => 4, Inst::Breath => 10, Inst::BowedGlass => 8, _ => N };
        let n = ((9500.0 / f0) as usize).clamp(1, max);
        let mut bank = Bank::new();
        for i in 0..n { bank.start(i, r.f() * 2.0 * PI); }
        Sustain {
            inst, bank, n, f0, t: 0.0, atk, rel, dur: dur.max(0.05), drift_seed: r.next(), vib_ph: r.f() * 6.28, vib_hz: r.range(4.4, 5.6),
            wob: [1.0; N], wob_to: [1.0; N], bright, vel: vel.clamp(0.0, 1.0),
            noise: Noise::new(r.next() as u32), nz1: Svf::default(), nz2: Svf::default(), nlev: 0.0,
            glide_from, glide_t: if glide_from > 0.0 { 0.09 } else { 0.0 }, vowel: r.f(), r, sr,
        }
    }
    fn env(&self, t: f32) -> f32 {
        let a = (t / self.atk).clamp(0.0, 1.0);
        let a = a * a * (3.0 - 2.0 * a);
        let r = ((t - self.dur) / self.rel).clamp(0.0, 1.0);
        a * (1.0 - r) * (1.0 - r)
    }
    fn spectrum(&self, i: usize, f: f32, e: f32) -> f32 {
        let n = (i + 1) as f32;
        let b = self.bright;
        let roll = |fc: f32, p: f32| 1.0 / (1.0 + (f / fc).powf(p));
        match self.inst {
            Inst::Strings => {
                let body = 0.55 + 0.7 * peak(f, 290.0, 90.0) + 0.6 * peak(f, 520.0, 160.0) + 0.5 * peak(f, 1100.0, 350.0) + 0.35 * peak(f, 2500.0, 700.0);
                n.powf(-1.05) * body * roll(650.0 + 2600.0 * b * (0.35 + 0.65 * e) + self.f0, 2.2)
            }
            Inst::Choir => {
                // Drift between oo, oh and ah
                let v = self.vowel;
                let (f1, f2) = if v < 0.5 { let k = v * 2.0; (330.0 + 170.0 * k, 750.0 + 130.0 * k) } else { let k = v * 2.0 - 1.0; (500.0 + 230.0 * k, 880.0 + 270.0 * k) };
                let form = peak(f, f1, 90.0) + 0.55 * peak(f, f2, 110.0) + 0.16 * peak(f, 2700.0, 220.0) * b + 0.05 * peak(f, 3500.0, 300.0) * b;
                n.powf(-0.55) * (form + 0.05) * roll(2400.0 + 2000.0 * b, 2.0) + if i == 0 { 0.16 } else { 0.0 }
            }
            Inst::Breath => [1.0, 0.34, 0.20, 0.07, 0.05, 0.025, 0.015, 0.01, 0.006, 0.004][i.min(9)] * (0.4 + 0.6 * e * (0.5 + b)).powf(if i == 0 { 0.2 } else { 1.2 }),
            Inst::BowedGlass => [1.0, 0.10, 0.16, 0.03, 0.04, 0.012, 0.01, 0.004][i.min(7)] * if i == 0 { 1.0 } else { 0.4 + b },
            Inst::Reed => {
                let odd = if i % 2 == 0 { 1.0 } else { 0.55 };
                odd * n.powf(-0.85) * (0.5 + peak(f, 600.0, 300.0)) * roll(900.0 + 2200.0 * b, 2.6)
            }
            Inst::Warm => n.powf(-1.25) * roll(260.0 + 1700.0 * b * (0.4 + 0.6 * e) + self.f0 * 0.8, 2.4),
            Inst::Sub => [1.0, 0.22, 0.07, 0.02][i.min(3)],
            _ => 0.0,
        }
    }
    pub fn render(&mut self, out: &mut [f32]) -> bool {
        let n = out.len();
        let dt = n as f32 / self.sr;
        let t1 = self.t + dt;
        let e = self.env(t1);
        let (vib_c, vib_a, wob, nlev) = match self.inst {
            Inst::Strings => (9.0, 0.03, 0.35, 0.010), Inst::Choir => (12.0, 0.05, 0.35, 0.007), Inst::Breath => (7.0, 0.10, 0.15, 0.05),
            Inst::BowedGlass => (1.5, 0.05, 0.5, 0.004), Inst::Reed => (0.0, 0.03, 0.2, 0.004), Inst::Warm => (3.0, 0.02, 0.4, 0.0), _ => (0.0, 0.0, 0.05, 0.0),
        };
        // Vibrato arrives after the note has settled, as a player's would.
        let late = 0.35 + 0.5 * ((self.drift_seed >> 7) & 255) as f32 / 255.0;
        let vd = ((t1 - late) / 1.2).clamp(0.0, 1.0) * (0.75 + 0.5 * ((self.drift_seed >> 19) & 255) as f32 / 255.0);
        self.vib_ph += 2.0 * PI * self.vib_hz * dt;
        let vs = self.vib_ph.sin();
        let drift = crate::rng::smooth_noise(self.drift_seed, t1 as f64 * 0.7) * 4.0;
        let mut cents = vs * vib_c * vd + drift;
        match self.inst { // players find the note rather than starting on it
            Inst::Breath => cents -= 26.0 * (-t1 / 0.055).exp(),
            Inst::Choir => cents -= 18.0 * (-t1 / 0.11).exp(),
            Inst::Strings => cents -= 7.0 * (-t1 / 0.06).exp(),
            _ => {}
        }
        if self.glide_t > 0.0 { cents += (self.glide_from - 0.0) * (-t1 / self.glide_t).exp(); }
        let f0 = self.f0 * 2f32.powf(cents / 1200.0);
        self.vowel = (self.vowel + self.r.bi() * dt * 0.6).clamp(0.0, 1.0);
        let level = e * (1.0 + vs * vib_a * vd) * (0.35 + 0.65 * self.vel);
        let mut amps = [0f32; N];
        let mut pow = 0.0;
        for i in 0..self.n {
            amps[i] = self.spectrum(i, f0 * (i + 1) as f32, e);
            pow += amps[i] * amps[i];
        }
        let norm = 0.7 * (pow + 1e-9).powf(-0.40);
        for i in 0..self.n {
            if self.r.f() < dt * 1.4 { self.wob_to[i] = 1.0 + self.r.bi() * wob; }
            self.wob[i] += (self.wob_to[i] - self.wob[i]) * (dt * 1.6).min(1.0);
            let mut f = f0 * (i + 1) as f32;
            if self.inst == Inst::BowedGlass { f *= [1.0, 1.0, 1.0012, 1.002, 1.003, 1.004, 1.005, 1.006][i.min(7)]; }
            self.bank.freq(i, 2.0 * PI * f / self.sr, 1.0);
            let a = amps[i] * norm * self.wob[i] * level;
            self.bank.amp_to(i, a, n);
        }
        self.bank.renorm();
        out.fill(0.0);
        self.bank.add(out);
        if nlev > 0.0 {
            self.nz1.set(f0.min(6000.0), if self.inst == Inst::Breath { 7.0 } else { 2.5 }, self.sr);
            self.nz2.set((f0 * 2.6).clamp(900.0, 5200.0), 1.1, self.sr);
            // A breath of air at the start of each note
            let chiff = match self.inst {
                Inst::Breath => (1.0 + 2.2 * (-t1 * 14.0).exp()) * (1.0 + 0.45 * crate::rng::smooth_noise(self.drift_seed ^ 77, t1 as f64 * 5.5)),
                Inst::Strings => 1.0 + 1.8 * (-t1 * 9.0).exp(), // the bow biting
                _ => 1.0,
            };
            let target = nlev * level * chiff * 4.0;
            let step = (target - self.nlev) / n as f32;
            for o in out.iter_mut() {
                self.nlev += step;
                let w = self.noise.next();
                *o += (self.nz1.tick(w).1 * 1.3 + self.nz2.tick(w).1 * 0.35) * self.nlev;
            }
        }
        self.t = t1;
        t1 < self.dur + self.rel
    }
}
