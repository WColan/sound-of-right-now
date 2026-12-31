//! The air itself: wind, rain, surf, insects, birds, distant thunder.
//! Kept low and tuned to the harmony so it reads as part of the music.
use super::ambi::{dir, encode, CH};
use super::{hz, Noise, OnePole, Svf, BLOCK};
use crate::rng::Rng;
use crate::world::Sense;
use std::f32::consts::PI;

#[derive(Clone, Copy, Default)]
struct Drop { re: f32, im: f32, c: f32, s: f32, g: f32, slot: usize, on: bool }

struct Gust { bp: [Svf; 2], nz: Noise, lp: OnePole, g: [f32; CH], lev: f32, seed: u64, az_off: f32 }
struct Chirp { t: f32, len: f32, f0: f32, f1: f32, trill: f32, ph: f32, slot: usize, lev: f32, wait: f32 }

pub struct Atmos {
    sr: f32, t: f64, r: Rng,
    gusts: Vec<Gust>, drops: Vec<Drop>, slots: Vec<[f32; CH]>,
    bed: [(Noise, Svf, OnePole); 4], bed_lev: f32,
    surf: [(Noise, OnePole, Svf); 3],
    crick: [(f32, f32, usize); 5], crick_lev: f32,
    birds: Vec<Chirp>, thunder: f32, th_n: Noise, th_lp: [OnePole; 3], th_wait: f32, th_slot: usize, th_env: f32,
    pub level: f32,
}

impl Atmos {
    pub fn new(sr: f32, seed: u64) -> Atmos {
        let mut r = Rng::new(seed);
        let slots = (0..24).map(|i| {
            let el = [0.15, 0.6, 1.1][i % 3];
            encode(dir(i as f32 * 2.399, el))
        }).collect();
        Atmos {
            sr, t: 0.0,
            gusts: (0..5).map(|i| Gust { bp: [Svf::default(); 2], nz: Noise::new(r.next() as u32), lp: OnePole::default(), g: [0.0; CH], lev: 0.0, seed: r.next(), az_off: (i as f32 - 2.0) * 0.75 }).collect(),
            drops: vec![Drop::default(); 48], slots,
            bed: std::array::from_fn(|_| (Noise::new(r.next() as u32), Svf::default(), OnePole::default())), bed_lev: 0.0,
            surf: std::array::from_fn(|_| (Noise::new(r.next() as u32), OnePole::default(), Svf::default())),
            crick: std::array::from_fn(|i| (r.f(), r.range(0.92, 1.08), i * 5 % 24)), crick_lev: 0.0,
            birds: (0..4).map(|i| Chirp { t: 1.0, len: 0.0, f0: 3000.0, f1: 3000.0, trill: 0.0, ph: 0.0, slot: i * 7 % 24, lev: 0.0, wait: 2.0 + i as f32 * 3.0 }).collect(),
            thunder: 0.0, th_n: Noise::new(77), th_lp: [OnePole::default(); 3], th_wait: 9.0, th_slot: 0, th_env: 0.0, level: 1.7, r,
        }
    }
    /// `tones`: pitch classes of the current chord, used to tune wind, drops and calls.
    pub fn process(&mut self, s: &Sense, tones: &[i32], bus: &mut [[f32; BLOCK]; CH], verb: &mut [[f32; BLOCK]; 4]) {
        let dt = BLOCK as f32 / self.sr;
        self.t += dt as f64;
        let t = self.t;
        let mut mono = [0f32; BLOCK];
        let tone = |r: &mut Rng, lo: i32, hi: i32| -> f32 {
            let c: Vec<i32> = (lo..hi).filter(|m| tones.contains(&m.rem_euclid(12))).collect();
            if c.is_empty() { hz(lo as f32) } else { hz(c[r.int(c.len())] as f32) }
        };
        // Wind: resonant air whose pitch hovers near chord tones
        let muffled = 1.0 - s.snow * 0.5;
        for (i, g) in self.gusts.iter_mut().enumerate() {
            let sw = crate::rng::smooth_noise(g.seed, t * (0.07 + 0.10 * s.wind as f64 + 0.05 * s.gust as f64)) * 0.5 + 0.5;
            let target = (0.012 + 0.16 * s.wind.powf(1.4)) * (0.25 + 0.75 * sw * sw) * muffled;
            let l0 = g.lev;
            g.lev += (target - g.lev) * (dt * 0.9).min(1.0);
            let pc = tones.get(i % tones.len().max(1)).copied().unwrap_or(0);
            let base = hz((55 + (pc - 55).rem_euclid(12)) as f32) * if i % 2 == 0 { 1.0 } else { 2.0 };
            let f = base * (1.0 + 0.5 * sw * s.wind);
            g.bp[0].set(f, 1.6 + 3.5 * (1.0 - s.wind) + 1.5 * sw, self.sr);
            g.bp[1].set(f * 2.9, 1.2, self.sr);
            g.lp.set(500.0 + 2600.0 * s.wind * sw, self.sr);
            let e = encode(dir(s.az(s.wind_dir as f64) + g.az_off + (t as f32 * 0.03 + i as f32).sin() * 0.4, 0.15));
            for (k, o) in mono.iter_mut().enumerate() {
                let w = g.nz.next();
                let x = g.lp.lp(g.bp[0].tick(w).1 + g.bp[1].tick(w).1 * 0.3);
                *o = x * (l0 + (g.lev - l0) * k as f32 / BLOCK as f32) * self.level;
            }
            for c in 0..CH { let (a, b) = (g.g[c], e[c]); for k in 0..BLOCK { bus[c][k] += mono[k] * (a + (b - a) * k as f32 / BLOCK as f32); } }
            g.g = e;
        }
        // Rain: a soft bed plus individual drops, each a tiny tuned resonance
        let bl0 = self.bed_lev;
        self.bed_lev += (s.rain.powf(1.3) * 0.055 - self.bed_lev) * (dt * 0.3).min(1.0);
        if self.bed_lev > 1e-5 {
            for (i, (nz, bp, lp)) in self.bed.iter_mut().enumerate() {
                bp.set(1500.0 + 900.0 * i as f32, 0.6, self.sr); lp.set(5200.0, self.sr);
                let e = self.slots[i * 6 + 1];
                for (k, o) in mono.iter_mut().enumerate() { *o = lp.lp(bp.tick(nz.next()).1) * (bl0 + (self.bed_lev - bl0) * k as f32 / BLOCK as f32) * self.level; }
                for c in 0..CH { for k in 0..BLOCK { bus[c][k] += mono[k] * e[c]; } }
            }
        }
        if s.rain > 0.0 {
            let rate = 5.0 + 110.0 * s.rain * s.rain;
            let mut p = rate * dt;
            while p > 0.0 {
                if self.r.f() < p {
                    if let Some(i) = self.drops.iter().position(|d| !d.on) {
                        let big = self.r.chance(0.12);
                        let f = if self.r.chance(0.55) { tone(&mut self.r, 84, 108) } else { self.r.range(1400.0, 5200.0) };
                        let t60 = if big { 0.09 } else { self.r.range(0.012, 0.05) };
                        let rr = (-6.91 / (t60 * self.sr)).exp();
                        let w = 2.0 * PI * f / self.sr;
                        self.drops[i] = Drop { re: 1.0, im: 0.0, c: w.cos() * rr, s: w.sin() * rr, g: self.r.f().powi(3) * if big { 0.05 } else { 0.035 } + 0.002, slot: self.r.int(24), on: true };
                    }
                }
                p -= 1.0;
            }
        }
        for d in self.drops.iter_mut().filter(|d| d.on) {
            for o in mono.iter_mut() { *o = d.im * d.g * self.level; let r = d.re * d.c - d.im * d.s; d.im = d.re * d.s + d.im * d.c; d.re = r; }
            let e = &self.slots[d.slot];
            for c in 0..CH { for k in 0..BLOCK { bus[c][k] += mono[k] * e[c]; } }
            for c in 0..4 { for k in 0..BLOCK { verb[c][k] += mono[k] * e[c] * 0.35; } }
            if d.re * d.re + d.im * d.im < 1e-7 { d.on = false; }
        }
        // Surf at the measured swell period
        if s.sea > 0.02 {
            for (i, (nz, lp, bp)) in self.surf.iter_mut().enumerate() {
                let per = s.wave_period as f64 * (1.6 + 0.17 * i as f64);
                let ph = ((t / per + i as f64 * 0.37).fract()) as f32;
                let env = if ph < 0.35 { (ph / 0.35).powi(2) } else { (-(ph - 0.35) * 4.2).exp() };
                let lev = s.sea * (0.018 + 0.045 * s.wave) * (0.15 + env);
                lp.set(320.0 + 2600.0 * env * (0.5 + 0.5 * s.wave), self.sr);
                bp.set(420.0, 0.5, self.sr);
                for o in mono.iter_mut() { let w = nz.next(); *o = (lp.lp(w) * 0.8 + bp.tick(w).1 * 0.25) * lev * self.level; }
                let e = encode(dir((i as f32 - 1.0) * 0.9 + 0.3, -0.1));
                for c in 0..CH { for k in 0..BLOCK { bus[c][k] += mono[k] * e[c]; } }
            }
        }
        // Crickets keep Dolbear's law: their chirp rate really is a thermometer.
        self.crick_lev += (s.insects - self.crick_lev) * (dt * 0.2).min(1.0);
        if self.crick_lev > 0.01 {
            let rate = ((s.temp_c - 4.0) * 7.0 / 60.0).clamp(0.4, 3.4);
            let f = tone(&mut Rng::new(tones.first().copied().unwrap_or(0) as u64), 97, 109);
            for (i, (ph, det, slot)) in self.crick.iter_mut().enumerate() {
                let e = self.slots[*slot];
                let far = 0.3 + 0.7 * ((i * 37 % 10) as f32 / 10.0);
                for (k, o) in mono.iter_mut().enumerate() {
                    let tt = t as f32 % 1000.0 + k as f32 / self.sr;
                    let c = (tt * rate * *det + i as f32 * 0.31).fract();
                    let pulse = if c < 0.34 { let q = (c / 0.34 * 3.0).fract(); (PI * q).sin().powi(2) } else { 0.0 };
                    *ph = (*ph + f * *det / self.sr).fract();
                    *o = (2.0 * PI * *ph).sin() * pulse * 0.0055 * far * self.crick_lev * self.level;
                }
                for c in 0..CH { for k in 0..BLOCK { bus[c][k] += mono[k] * e[c]; } }
            }
        }
        // Birds: short glides that begin or end on chord tones
        for i in 0..self.birds.len() {
            let mut b = std::mem::replace(&mut self.birds[i], Chirp { t: 0.0, len: 0.0, f0: 1.0, f1: 1.0, trill: 0.0, ph: 0.0, slot: 0, lev: 0.0, wait: 0.0 });
            b.wait -= dt;
            if b.wait <= 0.0 && s.birds > 0.03 {
                b.len = self.r.range(0.06, 0.24); b.t = 0.0;
                b.f1 = tone(&mut self.r, 90, 105); b.f0 = b.f1 * self.r.range(0.75, 1.4);
                b.trill = if self.r.chance(0.3) { self.r.range(18.0, 34.0) } else { 0.0 };
                b.lev = self.r.range(0.3, 1.0) * 0.016 * s.birds.sqrt();
                b.wait = if self.r.chance(0.66) { b.len + self.r.range(0.05, 0.22) } else { self.r.range(2.0, 11.0) / (0.3 + s.birds) };
                if b.wait > 2.0 { b.slot = self.r.int(24); }
            }
            if b.t < b.len {
                let e = self.slots[b.slot];
                for o in mono.iter_mut() {
                    let u = b.t / b.len;
                    let env = if u < 1.0 { (PI * u).sin().powi(2) } else { 0.0 };
                    let f = b.f0 + (b.f1 - b.f0) * u * u * (3.0 - 2.0 * u) + if b.trill > 0.0 { (b.t * b.trill * 6.28).sin() * 160.0 } else { 0.0 };
                    b.ph = (b.ph + f / self.sr).fract();
                    *o = (2.0 * PI * b.ph).sin() * env * b.lev * self.level;
                    b.t += 1.0 / self.sr;
                }
                for c in 0..CH { for k in 0..BLOCK { bus[c][k] += mono[k] * e[c] * 0.6; } }
                for c in 0..4 { for k in 0..BLOCK { verb[c][k] += mono[k] * e[c] * 1.4; } }
            }
            self.birds[i] = b;
        }
        // Thunder: far away, felt more than heard
        if s.storm > 0.3 {
            self.th_wait -= dt;
            if self.th_wait <= 0.0 { self.thunder = 0.4 + 0.6 * self.r.f(); self.th_wait = self.r.range(14.0, 50.0) / s.storm; self.th_slot = self.r.int(24); }
        }
        if self.thunder > 0.001 || self.th_env > 1e-5 {
            let e = encode(dir(self.th_slot as f32 * 2.4, 0.2));
            let rumble = 0.55 + 0.45 * crate::rng::smooth_noise(5, t * 2.6);
            for l in self.th_lp.iter_mut() { l.set(85.0 + 110.0 * self.thunder, self.sr); }
            for o in mono.iter_mut() {
                self.th_env += (self.thunder * rumble - self.th_env) * 0.00012;
                let w = self.th_n.next();
                let x = self.th_lp[0].lp(w); let x = self.th_lp[1].lp(x); let x = self.th_lp[2].lp(x);
                *o = x * self.th_env * 1.3 * self.level;
            }
            self.thunder *= (-dt * 0.42).exp();
            for c in 0..CH { for k in 0..BLOCK { bus[c][k] += mono[k] * e[c]; } }
            for c in 0..4 { for k in 0..BLOCK { verb[c][k] += mono[k] * e[c] * 0.4; } }
        }
    }
}
