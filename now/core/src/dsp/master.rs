//! Final loudness shaping: slow glue, then a look-ahead limiter.
use super::{OnePole, BLOCK};

pub struct Master { env: f32, look: Vec<[f32; 2]>, w: usize, gr: f32, hold: Vec<f32>, dc: [OnePole; 2], air: [OnePole; 2], sr: f32 }
const LOOK: usize = 128;

impl Master {
    pub fn new(sr: f32) -> Master { let mut d = OnePole::default(); d.set(18.0, sr); let mut h = OnePole::default(); h.set(2800.0, sr); Master { env: 0.0, look: vec![[0.0; 2]; LOOK], w: 0, gr: 1.0, hold: vec![1.0; LOOK], dc: [d; 2], air: [h; 2], sr } }
    pub fn process(&mut self, l: &mut [f32; BLOCK], r: &mut [f32; BLOCK]) {
        let (att, rel) = (1.0 - (-1.0 / (0.03 * self.sr)).exp(), 1.0 - (-1.0 / (0.35 * self.sr)).exp());
        for i in 0..BLOCK {
            let (mut a, mut b) = (l[i], r[i]);
            a -= self.dc[0].lp(a); b -= self.dc[1].lp(b);
            // A gentle lift above 3 kHz: air without edge
            a += (a - self.air[0].lp(a)) * 0.7; b += (b - self.air[1].lp(b)) * 0.7;
            let p = (a * a + b * b) * 0.5;
            self.env += (p - self.env) * if p > self.env { att } else { rel };
            // 1.5:1 above -15 dBFS RMS, soft
            let over = (10.0 * (self.env + 1e-9).log10() + 15.0).max(0.0);
            let g = 10f32.powf(-over * 0.33 / 20.0);
            a *= g; b *= g;
            let pk = a.abs().max(b.abs());
            let need = if pk > 0.84 { 0.84 / pk } else { 1.0 };
            let out = self.look[self.w];
            self.look[self.w] = [a, b];
            self.hold[self.w] = need;
            self.w = (self.w + 1) % LOOK;
            let min = self.hold.iter().copied().fold(1.0, f32::min);
            self.gr += (min - self.gr) * if min < self.gr { 0.06 } else { 0.00025 };
            l[i] = (out[0] * self.gr).clamp(-0.94, 0.94);
            r[i] = (out[1] * self.gr).clamp(-0.94, 0.94);
        }
    }
}
