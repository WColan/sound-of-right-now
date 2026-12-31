//! Small vectors and smooth noise. y is up, downhill is -z, right is +x.
use std::ops::{Add, AddAssign, Mul, Neg, Sub};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct V3 { pub x: f32, pub y: f32, pub z: f32 }
pub const fn v3(x: f32, y: f32, z: f32) -> V3 { V3 { x, y, z } }
pub const UP: V3 = v3(0.0, 1.0, 0.0);
impl Add for V3 { type Output = V3; fn add(self, o: V3) -> V3 { v3(self.x + o.x, self.y + o.y, self.z + o.z) } }
impl Sub for V3 { type Output = V3; fn sub(self, o: V3) -> V3 { v3(self.x - o.x, self.y - o.y, self.z - o.z) } }
impl Mul<f32> for V3 { type Output = V3; fn mul(self, k: f32) -> V3 { v3(self.x * k, self.y * k, self.z * k) } }
impl Neg for V3 { type Output = V3; fn neg(self) -> V3 { self * -1.0 } }
impl AddAssign for V3 { fn add_assign(&mut self, o: V3) { *self = *self + o; } }
impl V3 {
    pub fn dot(self, o: V3) -> f32 { self.x * o.x + self.y * o.y + self.z * o.z }
    pub fn cross(self, o: V3) -> V3 { v3(self.y * o.z - self.z * o.y, self.z * o.x - self.x * o.z, self.x * o.y - self.y * o.x) }
    pub fn len(self) -> f32 { self.dot(self).sqrt() }
    pub fn unit(self) -> V3 { let l = self.len(); if l > 1e-6 { self * (1.0 / l) } else { UP } }
    /// The part of this vector lying in the plane with normal `n`
    pub fn flat(self, n: V3) -> V3 { self - n * self.dot(n) }
    pub fn lerp(self, o: V3, t: f32) -> V3 { self + (o - self) * t }
    /// Turned about a unit axis
    pub fn turn(self, axis: V3, a: f32) -> V3 { let (s, c) = a.sin_cos(); self * c + axis.cross(self) * s + axis * (axis.dot(self) * (1.0 - c)) }
}

pub fn smooth(a: f32, b: f32, x: f32) -> f32 { let t = ((x - a) / (b - a)).clamp(0.0, 1.0); t * t * (3.0 - 2.0 * t) }
/// Approach `to` with time constant `tau`
pub fn ease(x: f32, to: f32, tau: f32, dt: f32) -> f32 { to + (x - to) * (-dt / tau).exp() }

#[inline] fn scramble(x: i32, y: i32, s: u32) -> u32 {
    let mut h = (x as u32).wrapping_mul(0x9E37_79B1) ^ (y as u32).wrapping_mul(0x85EB_CA77) ^ s;
    h = (h ^ (h >> 15)).wrapping_mul(0x2C1B_3C6D); h = (h ^ (h >> 12)).wrapping_mul(0x297A_2D39); h ^ (h >> 15)
}
/// 0..1 for a grid cell
#[inline] pub fn cell(x: i32, y: i32, s: u32) -> f32 { (scramble(x, y, s) >> 8) as f32 / (1u32 << 24) as f32 }
#[inline] fn grad(h: u32, x: f32, y: f32) -> f32 {
    const D: f32 = std::f32::consts::FRAC_1_SQRT_2;
    const G: [(f32, f32); 8] = [(1.0, 0.0), (-1.0, 0.0), (0.0, 1.0), (0.0, -1.0), (D, D), (-D, D), (D, -D), (-D, -D)];
    let g = G[(h & 7) as usize]; g.0 * x + g.1 * y
}
/// Gradient noise, about -1..1
pub fn noise(x: f32, y: f32, s: u32) -> f32 {
    let (ix, iy) = (x.floor(), y.floor()); let (fx, fy) = (x - ix, y - iy); let (i, j) = (ix as i32, iy as i32);
    let f = |t: f32| t * t * t * (t * (t * 6.0 - 15.0) + 10.0); let (u, v) = (f(fx), f(fy));
    let a = grad(scramble(i, j, s), fx, fy); let b = grad(scramble(i + 1, j, s), fx - 1.0, fy);
    let c = grad(scramble(i, j + 1, s), fx, fy - 1.0); let d = grad(scramble(i + 1, j + 1, s), fx - 1.0, fy - 1.0);
    let (p, q) = (a + (b - a) * u, c + (d - c) * u); (p + (q - p) * v) * 1.5
}
/// Sharp crests, 0..1
pub fn ridge(x: f32, y: f32, s: u32) -> f32 { let n = 1.0 - noise(x, y, s).abs(); n * n }
