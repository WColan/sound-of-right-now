//! The mountain: one height for every point, used by both the physics and the picture.
use crate::math::*;
use now_core::rng::hash;

/// Metres from the start gate to the valley
pub const LENGTH: f32 = 3600.0;

#[derive(Clone, Debug)]
pub struct Mountain { pub seed: u32, a: f32, b: f32, pub slope: f32 }

/// What one corner of the picture needs to know
#[derive(Clone, Copy, Default)]
pub struct Point { pub y: f32, pub coarse: f32, pub nx: f32, pub nz: f32, pub sun: f32, pub piste: f32 }

impl Mountain {
    /// Belongs to a place, to a tenth of a degree, for good.
    pub fn at(lat: f64, lon: f64) -> Mountain {
        let h = hash(&[(lat * 10.0).round() as i64, (lon * 10.0).round() as i64, 7001]);
        let f = |k: u32| ((h >> k) & 0xFFFF) as f32 / 65535.0;
        Mountain { seed: h as u32, a: f(8) * 6.283, b: f(24) * 6.283, slope: 0.33 + 0.07 * f(40) }
    }
    /// Middle of the natural line down, at `d` metres from the top
    pub fn centre(&self, d: f32) -> f32 {
        let open = smooth(0.0, 260.0, d);
        open * (95.0 * (d / 430.0 + self.a).sin() + 42.0 * (d / 171.0 + self.b).sin()) - open * (95.0 * self.a.sin() + 42.0 * self.b.sin()) * (-d / 300.0).exp()
    }
    pub fn width(&self, d: f32) -> f32 { 36.0 + 13.0 * noise(d / 260.0, 3.3, self.seed ^ 11) }
    fn fall(&self, d: f32) -> f32 {
        // A rounded summit behind the start, a steady face with rolls in it, then a valley floor
        let k = 120.0; let soft = |x: f32| if x > 12.0 * k { x } else { k * (1.0 + (x / k).exp()).ln() };
        let run = soft(d) - soft(d - LENGTH);
        let face = smooth(0.0, 200.0, d) * (1.0 - smooth(LENGTH - 300.0, LENGTH, d));
        let back = if d < 0.0 { d * d / (900.0 - d) * 0.5 } else { 0.0 };
        self.slope * (LENGTH - run) - back + face * (15.0 * noise(d / 330.0, 0.5, self.seed ^ 21) + 4.5 * noise(d / 118.0, 7.5, self.seed ^ 22))
    }
    /// `fine` 0 leaves out everything smaller than about 40 m, for distant shadows.
    fn shape(&self, x: f32, z: f32, fine: bool) -> f32 {
        let d = -z; let s = self.seed; let u = x - self.centre(d); let e = (u.abs() - self.width(d)).max(0.0);
        let far = smooth(20.0, 340.0, e); let side = e * e / (e + 150.0) * 0.62 * (1.0 - 0.75 * smooth(500.0, 1900.0, e));
        let mut h = self.fall(d) + side + far * (150.0 * ridge(x / 640.0, z / 640.0, s ^ 1) - 60.0 + 46.0 * ridge(x / 210.0, z / 210.0, s ^ 2));
        // banks of the natural gully
        h += 2.4 * smooth(0.55, 1.0, (u / self.width(d)).abs()) * (1.0 - far);
        h += (1.0 + 4.0 * far) * 2.0 * noise(x / 64.0, z / 64.0, s ^ 3);
        if fine { h += (0.5 + 1.6 * far) * noise(x / 19.0, z / 19.0, s ^ 4) + (0.10 + 0.5 * far) * noise(x / 6.3, z / 6.3, s ^ 5); }
        h
    }
    pub fn height(&self, x: f32, z: f32) -> f32 { self.shape(x, z, true) }
    pub fn normal(&self, x: f32, z: f32) -> V3 {
        let r = 0.45; v3(self.height(x - r, z) - self.height(x + r, z), 2.0 * r, self.height(x, z - r) - self.height(x, z + r)).unit()
    }
    /// How much of the sun a point sees past the surrounding ground
    fn lit(&self, x: f32, y: f32, z: f32, sun: V3) -> f32 {
        if sun.y <= 0.005 { return 0.0; }
        let (mut t, mut open) = (14.0f32, 1.0f32);
        for _ in 0..12 { let gap = y + 3.0 + sun.y * t - self.shape(x + sun.x * t, z + sun.z * t, false); open = open.min(0.5 + gap / (0.045 * t)); if open <= 0.0 { return 0.0; } t *= 1.55; }
        open.clamp(0.0, 1.0)
    }
    /// A square of `N`+1 by `N`+1 points for drawing.
    pub fn tile(&self, x0: f32, z0: f32, size: f32, sun: V3, out: &mut [Point]) {
        const M: usize = N + 3; let step = size / N as f32; let mut h = [0f32; M * M];
        for j in 0..M { for i in 0..M { h[j * M + i] = self.height(x0 + (i as f32 - 1.0) * step, z0 + (j as f32 - 1.0) * step); } }
        const Q: usize = N / 4 + 1; let mut l = [0f32; Q * Q];
        for j in 0..Q { for i in 0..Q { l[j * Q + i] = self.lit(x0 + (i * 4) as f32 * step, h[(j * 4 + 1) * M + i * 4 + 1], z0 + (j * 4) as f32 * step, sun); } }
        for j in 0..=N { for i in 0..=N {
            let g = |a: usize, b: usize| h[(b + 1) * M + a + 1]; let y = g(i, j);
            let coarse = match (i & 1, j & 1) { (0, 0) => y, (1, 0) => 0.5 * (g(i - 1, j) + g(i + 1, j)), (0, _) => 0.5 * (g(i, j - 1) + g(i, j + 1)), _ => 0.5 * (g(i - 1, j + 1) + g(i + 1, j - 1)) };
            let c = (j + 1) * M + i + 1; let n = v3(h[c - 1] - h[c + 1], 2.0 * step, h[c - M] - h[c + M]).unit();
            let (a, b) = ((i / 4).min(Q - 2), (j / 4).min(Q - 2)); let (fx, fy) = (i as f32 / 4.0 - a as f32, j as f32 / 4.0 - b as f32);
            let s = (l[b * Q + a] * (1.0 - fx) + l[b * Q + a + 1] * fx) * (1.0 - fy) + (l[(b + 1) * Q + a] * (1.0 - fx) + l[(b + 1) * Q + a + 1] * fx) * fy;
            let (x, d) = (x0 + i as f32 * step, -(z0 + j as f32 * step)); let piste = 1.0 - smooth(0.75, 1.25, ((x - self.centre(d)) / self.width(d)).abs());
            out[j * (N + 1) + i] = Point { y, coarse, nx: n.x, nz: n.z, sun: s, piste };
        } }
    }
    /// A tree in this 9 m cell, if there is one: x, z, height
    pub fn tree(&self, i: i32, j: i32) -> Option<(f32, f32, f32)> {
        let s = self.seed ^ 0x7EE5; let (x, z) = ((i as f32 + 0.15 + 0.7 * cell(i, j, s)) * TREE, (j as f32 + 0.15 + 0.7 * cell(i, j, s ^ 9)) * TREE); let d = -z;
        if d < 90.0 { return None; }
        let off = ((x - self.centre(d)) / self.width(d)).abs(); let clump = noise(x / 88.0, z / 88.0, s ^ 5) * 0.8 + 0.12;
        if cell(i, j, s ^ 3) > smooth(1.05, 1.9, off) * (clump + 0.35).clamp(0.0, 0.92) { return None; }
        Some((x, z, 5.5 + 9.0 * cell(i, j, s ^ 4) * (0.6 + 0.4 * smooth(200.0, 1500.0, d))))
    }
}
pub const N: usize = 32;
pub const TREE: f32 = 9.0;

#[cfg(test)]
mod tests {
    use super::*;
    fn places() -> Vec<(f64, f64)> { vec![(40.8, -74.2), (0.0, 0.0), (90.0, 0.0), (-90.0, 180.0), (64.1, -21.9), (-3.1, -60.0), (23.4, 5.0), (12.0, 180.0), (-77.8, 166.7)] }
    #[test]
    fn the_same_place_is_the_same_mountain() {
        let (a, b, c) = (Mountain::at(40.81, -74.2), Mountain::at(40.83, -74.21), Mountain::at(40.9, -74.2));
        assert_eq!(a.height(13.0, -900.0), b.height(13.0, -900.0)); assert_ne!(a.height(13.0, -900.0), c.height(13.0, -900.0));
    }
    #[test]
    fn the_way_down_goes_down() {
        for (la, lo) in places() {
            let m = Mountain::at(la, lo); let mut d = 40.0; let (mut worst, mut flat) = (0f32, 0);
            while d < LENGTH - 350.0 { let g = (m.height(m.centre(d), -d) - m.height(m.centre(d + 20.0), -d - 20.0)) / 20.0; worst = worst.max(g); if g < 0.04 { flat += 1; } d += 20.0; }
            println!("{la},{lo}: steepest {worst:.2}, flat stretches {flat}, drop {:.0} m", m.height(0.0, 0.0) - m.height(m.centre(LENGTH), -LENGTH));
            assert!(worst < 1.0 && flat < 6, "{la},{lo}: {worst} {flat}");
        }
    }
    #[test]
    fn every_height_is_a_number() { for (la, lo) in places() { let m = Mountain::at(la, lo); for i in -40..40 { for j in -60..20 { assert!(m.height(i as f32 * 110.0, j as f32 * 97.0).is_finite()); } } } }
}
