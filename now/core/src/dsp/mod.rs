pub mod ambi;
pub mod atmos;
pub mod bank;
pub mod binaural;
pub mod instruments;
pub mod master;
pub mod perc;
pub mod reverb;

pub const BLOCK: usize = 128;

/// Cheap white noise
#[derive(Clone)]
pub struct Noise(u32);
impl Noise {
    pub fn new(seed: u32) -> Self { Noise(seed | 1) }
    #[inline]
    pub fn next(&mut self) -> f32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        self.0 as i32 as f32 / 2147483648.0
    }
}

/// Zero-delay state variable filter
#[derive(Clone, Copy, Default)]
pub struct Svf { a: f32, b: f32, g: f32, k: f32, d: f32 }
impl Svf {
    pub fn set(&mut self, f: f32, q: f32, sr: f32) {
        self.g = (std::f32::consts::PI * (f / sr).min(0.49)).tan();
        self.k = 1.0 / q;
        self.d = 1.0 / (1.0 + self.g * (self.g + self.k));
    }
    /// (low, band, high); band is normalised to unity gain at the centre
    #[inline]
    pub fn tick(&mut self, x: f32) -> (f32, f32, f32) {
        let v1 = self.d * (self.a + self.g * (x - self.b));
        let v2 = self.b + self.g * v1;
        self.a = 2.0 * v1 - self.a;
        self.b = 2.0 * v2 - self.b;
        (v2, v1 * self.k, x - self.k * v1 - v2)
    }
}

#[derive(Clone, Copy, Default)]
pub struct OnePole { pub z: f32, pub a: f32 }
impl OnePole {
    pub fn set(&mut self, f: f32, sr: f32) { self.a = 1.0 - (-2.0 * std::f32::consts::PI * f / sr).exp(); }
    #[inline]
    pub fn lp(&mut self, x: f32) -> f32 { self.z += self.a * (x - self.z); self.z }
}

pub fn db(x: f32) -> f32 { 10f32.powf(x / 20.0) }
pub fn hz(m: f32) -> f32 { 440.0 * 2f32.powf((m - 69.0) / 12.0) }
