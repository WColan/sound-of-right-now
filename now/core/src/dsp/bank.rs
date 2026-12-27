//! A bank of up to 32 complex oscillators, the heart of every pitched sound.
//! With radius < 1 it is a struck object; at 1 with moving gains it is a bowed one.
//! No aliasing, perfectly in tune, and it vectorises.

pub const L: usize = 8;
pub const G: usize = 4;
pub const N: usize = L * G;

#[derive(Clone)]
pub struct Bank {
    re: [[f32; L]; G], im: [[f32; L]; G],
    c: [[f32; L]; G], s: [[f32; L]; G],
    amp: [[f32; L]; G], inc: [[f32; L]; G],
    pub used: usize,
}

impl Bank {
    pub fn new() -> Self {
        let z = [[0.0; L]; G];
        Bank { re: z, im: z, c: z, s: z, amp: z, inc: z, used: 0 }
    }
    /// Start partial `i` with unit magnitude at `phase`.
    pub fn start(&mut self, i: usize, phase: f32) {
        let (g, l) = (i / L, i % L);
        self.re[g][l] = phase.cos();
        self.im[g][l] = phase.sin();
        self.used = self.used.max(g + 1);
    }
    #[inline]
    pub fn freq(&mut self, i: usize, w: f32, r: f32) {
        let (g, l) = (i / L, i % L);
        self.c[g][l] = w.cos() * r;
        self.s[g][l] = w.sin() * r;
    }
    pub fn amp_now(&mut self, i: usize, a: f32) { self.amp[i / L][i % L] = a; self.inc[i / L][i % L] = 0.0; }
    #[inline]
    pub fn amp_to(&mut self, i: usize, a: f32, n: usize) {
        let (g, l) = (i / L, i % L);
        self.inc[g][l] = (a - self.amp[g][l]) / n as f32;
    }
    /// Keep free-running oscillators at unit magnitude.
    pub fn renorm(&mut self) {
        for g in 0..self.used { for l in 0..L {
            let m = self.re[g][l] * self.re[g][l] + self.im[g][l] * self.im[g][l];
            if m > 0.0 { let k = 1.5 - 0.5 * m; self.re[g][l] *= k; self.im[g][l] *= k; }
        }}
    }
    pub fn energy(&self) -> f32 {
        let mut e = 0.0;
        for g in 0..self.used { for l in 0..L {
            e += (self.re[g][l] * self.re[g][l] + self.im[g][l] * self.im[g][l]) * self.amp[g][l] * self.amp[g][l];
        }}
        e
    }
    pub fn add(&mut self, out: &mut [f32]) {
        for g in 0..self.used {
            let (mut re, mut im, c, s) = (self.re[g], self.im[g], self.c[g], self.s[g]);
            let (mut amp, inc) = (self.amp[g], self.inc[g]);
            for o in out.iter_mut() {
                let mut acc = [0f32; L];
                for l in 0..L {
                    acc[l] = im[l] * amp[l];
                    amp[l] += inc[l];
                    let r = re[l] * c[l] - im[l] * s[l];
                    im[l] = re[l] * s[l] + im[l] * c[l];
                    re[l] = r;
                }
                *o += acc[0] + acc[1] + acc[2] + acc[3] + acc[4] + acc[5] + acc[6] + acc[7];
            }
            self.re[g] = re; self.im[g] = im; self.amp[g] = amp;
        }
    }
}
