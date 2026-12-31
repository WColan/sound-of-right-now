//! Sixteen-line feedback delay network. Its lines are mutually uncorrelated, so
//! sending each to its own ambisonic channel gives a truly surrounding tail for free.
use super::ambi::CH;
use super::{OnePole, BLOCK};
use crate::rng::Rng;

struct Line { buf: Vec<f32>, w: usize, len: f32, mod_ph: f32, mod_w: f32, depth: f32, lp: OnePole, hp: OnePole, g: f32, base: f32 }
struct Ap { buf: Vec<f32>, w: usize, g: f32 }
impl Ap {
    fn new(n: usize) -> Ap { Ap { buf: vec![0.0; n], w: 0, g: 0.62 } }
    #[inline]
    fn tick(&mut self, x: f32) -> f32 {
        let d = self.buf[self.w];
        let v = x + d * self.g;
        self.buf[self.w] = v;
        self.w += 1; if self.w == self.buf.len() { self.w = 0; }
        d - v * self.g
    }
}

pub struct Reverb { lines: Vec<Line>, aps: Vec<Ap>, pre: Vec<[f32; 4]>, pw: usize, pre_len: usize, inm: [[f32; 4]; 16], sr: f32, out_g: [f32; CH], anti: f32 }

const LENS: [f32; 16] = [31.3, 34.9, 38.7, 41.9, 45.7, 49.3, 53.9, 58.1, 62.3, 67.1, 71.9, 76.7, 81.1, 86.9, 92.3, 98.9];

impl Reverb {
    pub fn new(sr: f32) -> Reverb {
        let mut r = Rng::new(9);
        let lines = LENS.iter().map(|ms| {
            let n = (ms * 1.55 * 0.001 * sr) as usize + 200;
            Line { buf: vec![0.0; n], w: 0, len: 0.0, mod_ph: r.f() * 6.28, mod_w: r.range(0.12, 0.6), depth: r.range(4.0, 11.0), lp: OnePole::default(), hp: OnePole::default(), g: 0.0, base: *ms }
        }).collect();
        let aps = (0..16).map(|i| Ap::new(((3.1 + 1.37 * i as f32) * 0.001 * sr) as usize)).collect();
        let mut inm = [[0.0; 4]; 16];
        for (i, row) in inm.iter_mut().enumerate() {
            row[0] = if i % 2 == 0 { 1.0 } else { -1.0 };
            for v in row[1..].iter_mut() { *v = r.bi() * 0.7; }
        }
        let mut rv = Reverb { lines, aps, pre: vec![[0.0; 4]; (0.12 * sr) as usize], pw: 0, pre_len: 1, inm, sr, out_g: [0.0; CH], anti: 1e-18 };
        for (i, g) in rv.out_g.iter_mut().enumerate() { *g = [1.0, 0.9, 0.65, 0.4][super::ambi::order(i)]; }
        rv.set(4.0, 1.0, 5000.0, 0.02);
        rv
    }
    /// Decay in seconds, size 0.7..1.5, damping frequency, pre-delay in seconds
    pub fn set(&mut self, t60: f32, size: f32, damp: f32, pre: f32) {
        self.pre_len = ((pre * self.sr) as usize).clamp(1, self.pre.len() - 1);
        for l in self.lines.iter_mut() {
            l.len = (l.base * size.clamp(0.6, 1.5) * 0.001 * self.sr).min(l.buf.len() as f32 - 40.0);
            l.g = 10f32.powf(-3.0 * l.len / (t60 * self.sr));
            l.lp.set(damp, self.sr);
            l.hp.set(90.0, self.sr);
        }
    }
    pub fn process(&mut self, input: &[[f32; BLOCK]; 4], out: &mut [[f32; BLOCK]; CH], level: f32) {
        let mut del = [0f32; 16];
        let mut steps = [(0f32, 0f32); 16];
        for (i, l) in self.lines.iter_mut().enumerate() {
            let a = l.len - 12.0 + l.mod_ph.sin() * l.depth;
            l.mod_ph += l.mod_w * 6.2832 * BLOCK as f32 / self.sr;
            let b = l.len - 12.0 + l.mod_ph.sin() * l.depth;
            steps[i] = (a, (b - a) / BLOCK as f32);
        }
        for s in 0..BLOCK {
            let np = self.pre.len();
            self.pre[self.pw] = [input[0][s], input[1][s], input[2][s], input[3][s]];
            let x = self.pre[(self.pw + np - self.pre_len) % np];
            self.pw = (self.pw + 1) % np;
            self.anti = -self.anti;
            for (i, l) in self.lines.iter_mut().enumerate() {
                let d = steps[i].0 + steps[i].1 * s as f32;
                let n = l.buf.len();
                let p = l.w as f32 + n as f32 - d;
                let ip = p as usize;
                let fr = p - ip as f32;
                let a = l.buf[ip % n];
                let b = l.buf[(ip + 1) % n];
                let y = l.lp.lp(a + (b - a) * fr);
                // Gently shorten the low end so the tail never turns to mud.
                let lo = l.hp.lp(y);
                del[i] = (y - lo * 0.12) * l.g;
            }
            for i in 0..16 { out[i][s] += del[i] * self.out_g[i] * level; }
            // Fast Hadamard: every line feeds every other, energy preserved
            let mut h = 8;
            while h > 0 {
                let mut i = 0;
                while i < 16 { for j in i..i + h { let (a, b) = (del[j], del[j + h]); del[j] = a + b; del[j + h] = a - b; } i += 2 * h; }
                h /= 2;
            }
            for i in 0..16 {
                let m = &self.inm[i];
                let inp = m[0] * x[0] + m[1] * x[1] + m[2] * x[2] + m[3] * x[3];
                let v = del[i] * 0.25 + self.aps[i].tick(inp * 0.25 + self.anti);
                let l = &mut self.lines[i];
                l.buf[l.w] = v;
                l.w += 1; if l.w == l.buf.len() { l.w = 0; }
            }
        }
    }
}

/// First reflections from six surfaces of an uneven room. Each is the scene mirrored in
/// that surface, a little later and duller. They are what puts sound outside the head.
pub struct Early { buf: Vec<[f32; 4]>, w: usize, lp: [[OnePole; 4]; 6], taps: [usize; 6], pub level: f32, now: f32 }
/// Mirrored axis (ambisonic order Y Z X), side of the wall, milliseconds, strength
const WALLS: [(usize, f32, f32, f32); 6] = [(2, -1.0, 6.7, 0.62), (1, 1.0, 11.3, 0.60), (1, -1.0, 15.9, 0.56), (3, 1.0, 20.3, 0.48), (2, 1.0, 25.1, 0.40), (3, -1.0, 31.7, 0.42)];
impl Early {
    pub fn new(sr: f32) -> Early {
        let mut lp: [[OnePole; 4]; 6] = Default::default();
        for (k, w) in lp.iter_mut().enumerate() { for p in w.iter_mut() { p.set(6200.0 - 550.0 * k as f32, sr); } }
        Early { buf: vec![[0.0; 4]; (0.05 * sr) as usize], w: 0, lp, taps: std::array::from_fn(|k| (WALLS[k].2 * 0.001 * sr) as usize), level: 0.4, now: 0.0 }
    }
    pub fn process(&mut self, x: &[[f32; BLOCK]; 4], out: &mut [[f32; BLOCK]; CH]) {
        let n = self.buf.len();
        for s in 0..BLOCK {
            self.now += (self.level - self.now) * 0.0002;
            self.buf[self.w] = [x[0][s], x[1][s], x[2][s], x[3][s]];
            for (k, (axis, side, _, g)) in WALLS.iter().enumerate() {
                let v = self.buf[(self.w + n - self.taps[k]) % n];
                let g = g * self.now;
                for c in 0..4 {
                    let mut y = if c == *axis { -v[c] } else { v[c] };
                    if c == *axis { y = y * 0.6 + side * v[0] * 0.7; } // and it comes from the wall
                    out[c][s] += self.lp[k][c].lp(y) * g;
                }
            }
            self.w = (self.w + 1) % n;
        }
    }
}

/// Tempo-synced echo that bounces between two directions.
pub struct Echo { buf: Vec<f32>, w: usize, lp: OnePole, hp: OnePole, d: f32, sr: f32 }
impl Echo {
    pub fn new(sr: f32) -> Echo { let mut e = Echo { buf: vec![0.0; (4.0 * sr) as usize], w: 0, lp: OnePole::default(), hp: OnePole::default(), d: 0.4 * sr, sr }; e.lp.set(2600.0, sr); e.hp.set(240.0, sr); e }
    pub fn process(&mut self, input: &[f32; BLOCK], a: &mut [f32; BLOCK], b: &mut [f32; BLOCK], time: f32, fb: f32) {
        self.d += (time * self.sr - self.d) * 0.02;
        let n = self.buf.len();
        for s in 0..BLOCK {
            let rd = |d: f32| { let p = self.w as f32 + n as f32 - d; let i = p as usize; let f = p - i as f32; self.buf[i % n] * (1.0 - f) + self.buf[(i + 1) % n] * f };
            let (t1, t2) = (rd(self.d), rd((self.d * 2.0).min(n as f32 - 4.0)));
            a[s] = t1; b[s] = t2 * 0.8;
            let y = self.lp.lp(t2 * fb + input[s]);
            self.buf[self.w] = y - self.hp.lp(y);
            self.w = (self.w + 1) % n;
        }
    }
}
