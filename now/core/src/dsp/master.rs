//! Final loudness shaping: a very slow leveller, slow glue, then a look-ahead limiter.
use super::{OnePole, BLOCK};

/// Most speakers one ring can drive
pub const OUTS: usize = 8;

pub struct Master { env: f32, look: Vec<[f32; OUTS]>, w: usize, gr: f32, hold: Vec<f32>, dc: [OnePole; OUTS], air: [OnePole; OUTS], sr: f32,
    /// Loudness aimed for, in LUFS
    pub target: f32, kw: [[OnePole; 2]; OUTS], mean: f32, heard: f32, lift: f32 }
const LOOK: usize = 128;

impl Master {
    pub fn new(sr: f32) -> Master { let mut d = OnePole::default(); d.set(18.0, sr); let mut h = OnePole::default(); h.set(2800.0, sr); let mut k = [OnePole::default(); 2]; k[0].set(38.0, sr); k[1].set(1500.0, sr); Master { target: -18.5, kw: [k; OUTS], mean: 0.0, heard: 0.0, lift: 0.0, env: 0.0, look: vec![[0.0; OUTS]; LOOK], w: 0, gr: 1.0, hold: vec![1.0; LOOK], dc: [d; OUTS], air: [h; OUTS], sr } }
    /// All channels share one gain, so nothing shifts sideways when it works.
    pub fn process(&mut self, ch: &mut [[f32; BLOCK]]) {
        let n = ch.len().min(OUTS);
        let (att, rel) = (1.0 - (-1.0 / (0.03 * self.sr)).exp(), 1.0 - (-1.0 / (0.35 * self.sr)).exp());
        // Evens out places and hours over a minute or two; far too slow to flatten a phrase.
        let mut e = 0.0;
        for i in 0..BLOCK { for c in 0..n {
            let x = ch[c][i];
            let y = x - self.kw[c][0].lp(x);
            let y = y + (y - self.kw[c][1].lp(y)) * 0.585;
            e += y * y;
        } }
        let dt = BLOCK as f32 / self.sr;
        self.heard = (self.heard + dt).min(75.0);
        self.mean += (e / BLOCK as f32 - self.mean) * (dt / self.heard).min(1.0);
        let sure = ((self.heard - 5.0) / 25.0).clamp(0.0, 1.0);
        let want = ((self.target + 0.7 - 10.0 * (self.mean + 1e-9).log10()) * 0.7).clamp(-4.5, 4.0) * sure;
        self.lift += (want - self.lift).clamp(-0.25 * dt, 0.15 * dt);
        let level = 10f32.powf(self.lift / 20.0);
        for i in 0..BLOCK {
            let mut v = [0f32; OUTS];
            let (mut p, mut pk) = (0.0, 0f32);
            for c in 0..n {
                let mut a = ch[c][i] * level;
                a -= self.dc[c].lp(a);
                // A gentle lift above 3 kHz: air without edge
                a += (a - self.air[c].lp(a)) * 0.7;
                p += a * a; v[c] = a;
            }
            let p = p * 0.5;
            self.env += (p - self.env) * if p > self.env { att } else { rel };
            // 1.5:1 above -15 dBFS RMS, soft
            let over = (10.0 * (self.env + 1e-9).log10() + 15.0).max(0.0);
            let g = 10f32.powf(-over * 0.33 / 20.0);
            for a in v[..n].iter_mut() { *a *= g; pk = pk.max(a.abs()); }
            let need = if pk > 0.84 { 0.84 / pk } else { 1.0 };
            let out = self.look[self.w];
            self.look[self.w] = v;
            self.hold[self.w] = need;
            self.w = (self.w + 1) % LOOK;
            let min = self.hold.iter().copied().fold(1.0, f32::min);
            self.gr += (min - self.gr) * if min < self.gr { 0.06 } else { 0.00025 };
            for c in 0..n { ch[c][i] = (out[c] * self.gr).clamp(-0.94, 0.94); }
        }
    }
}
