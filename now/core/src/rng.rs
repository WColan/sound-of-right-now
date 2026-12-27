//! Deterministic randomness. Everything musical is drawn from hashes of place
//! and clock, so two listeners in the same spot hear the same piece.

#[inline]
pub fn mix(mut z: u64) -> u64 {
    z = z.wrapping_add(0x9E3779B97F4A7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D049BB133111EB);
    z ^ (z >> 31)
}

pub fn hash(parts: &[i64]) -> u64 {
    let mut h = 0x243F6A8885A308D3u64;
    for &p in parts {
        h = mix(h ^ mix(p as u64));
    }
    h
}

#[derive(Clone, Debug)]
pub struct Rng(u64);

impl Rng {
    pub fn new(seed: u64) -> Self {
        Rng(mix(seed) | 1)
    }
    pub fn at(seed: u64, tag: i64, i: i64) -> Self {
        Rng::new(hash(&[seed as i64, tag, i]))
    }
    #[inline]
    pub fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E3779B97F4A7C15);
        mix(self.0)
    }
    /// 0..1
    #[inline]
    pub fn f(&mut self) -> f32 {
        (self.next() >> 40) as f32 / (1u64 << 24) as f32
    }
    /// -1..1
    #[inline]
    pub fn bi(&mut self) -> f32 {
        self.f() * 2.0 - 1.0
    }
    pub fn range(&mut self, a: f32, b: f32) -> f32 {
        a + (b - a) * self.f()
    }
    pub fn int(&mut self, n: usize) -> usize {
        if n == 0 { 0 } else { (self.next() % n as u64) as usize }
    }
    pub fn chance(&mut self, p: f32) -> bool {
        self.f() < p
    }
    pub fn pick<'a, T>(&mut self, xs: &'a [T]) -> &'a T {
        &xs[self.int(xs.len())]
    }
    /// Index drawn in proportion to weights.
    pub fn weighted(&mut self, w: &[f32]) -> usize {
        let total: f32 = w.iter().map(|x| x.max(0.0)).sum();
        if total <= 0.0 {
            return self.int(w.len());
        }
        let mut r = self.f() * total;
        for (i, x) in w.iter().enumerate() {
            r -= x.max(0.0);
            if r <= 0.0 {
                return i;
            }
        }
        w.len() - 1
    }
    pub fn gauss(&mut self) -> f32 {
        (self.f() + self.f() + self.f() + self.f() - 2.0) * 1.73
    }
}

/// Smooth 1-D noise in -1..1, a pure function of position.
pub fn smooth_noise(seed: u64, x: f64) -> f32 {
    let i = x.floor();
    let t = (x - i) as f32;
    let a = Rng::at(seed, 77, i as i64).bi();
    let b = Rng::at(seed, 77, i as i64 + 1).bi();
    let s = t * t * (3.0 - 2.0 * t);
    a + (b - a) * s
}
