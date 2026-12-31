//! Soft percussion: skins, shakers, brushes and wood.
use super::instruments::Inst;
use super::{Noise, Svf};
use crate::rng::Rng;
use std::f32::consts::PI;

pub struct Perc { inst: Inst, t: f32, sr: f32, ph: [f32; 5], fs: [f32; 5], amps: [f32; 5], ds: [f32; 5], nz: Noise, f1: Svf, f2: Svf, vel: f32, len: f32 }

impl Perc {
    pub fn new(inst: Inst, tune: f32, vel: f32, bright: f32, r: &mut Rng, sr: f32) -> Perc {
        let mut p = Perc { inst, t: 0.0, sr, ph: [0.0; 5], fs: [0.0; 5], amps: [0.0; 5], ds: [1.0; 5], nz: Noise::new(r.next() as u32), f1: Svf::default(), f2: Svf::default(), vel: vel.clamp(0.0, 1.0), len: 0.5 };
        let j = 1.0 + r.bi() * 0.012;
        match inst {
            Inst::Kick => { p.fs[0] = super::hz(tune).clamp(38.0, 62.0); p.len = 0.9; p.f1.set(220.0, 0.7, sr); }
            Inst::Skin => {
                let f = super::hz(tune).clamp(85.0, 260.0) * j;
                for (i, (q, a, d)) in [(1.0, 1.0, 0.26), (1.59, 0.45 * (0.4 + vel), 0.15), (2.14, 0.28 * vel, 0.10), (2.65, 0.16 * vel, 0.08), (3.6, 0.08 * vel, 0.05)].into_iter().enumerate() { p.fs[i] = f * q; p.amps[i] = a; p.ds[i] = d; }
                p.f1.set(700.0 + 900.0 * bright, 0.8, sr); p.len = 0.8;
            }
            Inst::Wood => {
                let f = super::hz(tune).clamp(420.0, 1400.0) * j;
                for (i, (q, a, d)) in [(1.0, 1.0, 0.045), (2.57, 0.4, 0.022), (4.95, 0.15, 0.012)].into_iter().enumerate() { p.fs[i] = f * q; p.amps[i] = a; p.ds[i] = d; }
                p.f1.set(1800.0, 1.0, sr); p.len = 0.25;
            }
            Inst::Shaker => { p.f1.set(5200.0 + 1800.0 * bright * j, 1.2, sr); p.f2.set(2600.0, 0.8, sr); p.len = 0.22; }
            _ => { p.f1.set(2100.0 + 900.0 * bright, 0.6, sr); p.f2.set(600.0, 0.7, sr); p.len = 0.7; }
        }
        p
    }
    pub fn render(&mut self, out: &mut [f32]) -> bool {
        let dt = 1.0 / self.sr;
        for o in out.iter_mut() {
            let t = self.t;
            let mut x = 0.0;
            match self.inst {
                Inst::Kick => {
                    let f = self.fs[0] * (1.0 + 1.7 * (-t * 42.0).exp());
                    self.ph[0] += f * dt;
                    let env = (1.0 - (-t * 900.0).exp()) * (-t * 7.5).exp();
                    x = (2.0 * PI * self.ph[0]).sin() * env + self.f1.tick(self.nz.next()).0 * (-t * 160.0).exp() * 0.5;
                }
                Inst::Skin | Inst::Wood => {
                    let bend = 1.0 + if self.inst == Inst::Skin { 0.10 * (-t * 30.0).exp() } else { 0.0 };
                    for i in 0..5 { if self.amps[i] > 0.0 { self.ph[i] += self.fs[i] * bend * dt; x += (2.0 * PI * self.ph[i]).sin() * self.amps[i] * (-t / self.ds[i]).exp(); } }
                    x *= 1.0 - (-t * 1600.0).exp();
                    x += self.f1.tick(self.nz.next()).1 * (-t * 190.0).exp() * 0.5;
                }
                Inst::Shaker => {
                    let env = (t * 55.0).min(1.0).powi(2) * (-(t - 0.018).max(0.0) * 34.0).exp();
                    let n = self.nz.next();
                    x = (self.f1.tick(n).1 + self.f2.tick(n).1 * 0.25) * env;
                }
                _ => {
                    let env = (t * 16.0).min(1.0) * (-(t - 0.06).max(0.0) * 9.0).exp();
                    let n = self.nz.next();
                    x = (self.f1.tick(n).1 + self.f2.tick(n).1 * 0.4) * env;
                }
            }
            *o = x * self.vel;
            self.t += dt;
        }
        self.t < self.len
    }
}
