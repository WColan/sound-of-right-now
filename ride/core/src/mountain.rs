//! The mountain: one height for every point, used by both the physics and the picture.
//! A place has four faces, always the same. What is built on them changes each day.
use crate::math::*;
use now_core::rng::hash;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Face { Summit, Steep, Trees, Park }
pub const FACES: [Face; 4] = [Face::Summit, Face::Steep, Face::Trees, Face::Park];

/// What lies under the snow, or instead of it
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Earth { Green, Sand, Ash }

/// What a mountain is made from: only things that hold for the whole month
#[derive(Clone, Copy, Debug)]
pub struct Facts { pub lat: f64, pub lon: f64, pub temp: f32, pub arid: f32, pub green: f32, pub human: f32, pub ocean: bool }

/// Places built by volcanoes: latitude, longitude, reach in degrees
const VOLCANIC: [(f64, f64, f64); 26] = [(64.9, -18.5, 4.0), (19.8, -155.6, 1.6), (20.8, -156.3, 0.8), (37.75, 15.0, 0.5), (40.82, 14.4, 0.3), (28.3, -16.5, 2.4), (38.3, -27.5, 3.5), (56.0, 160.0, 3.0), (-0.6, -91.0, 1.4), (-7.7, 110.4, 0.8),
    (-8.2, 115.4, 0.5), (36.4, 25.4, 0.3), (-21.2, 55.7, 0.4), (-39.2, 175.7, 0.7), (-3.07, 37.35, 0.4), (35.36, 138.73, 0.4), (12.5, -86.7, 0.4), (-19.5, 169.4, 0.6), (-37.1, -12.3, 0.6), (71.0, -8.3, 0.7), (19.0, -98.6, 0.3), (-0.68, -78.4, 0.3), (-1.5, 29.3, 0.4), (13.6, 40.7, 0.8), (14.9, -24.4, 0.7), (46.2, -122.2, 0.3)];

#[derive(Clone, Copy, Debug)]
pub struct Kicker { pub x: f32, pub z: f32, pub dx: f32, pub dz: f32, pub len: f32, pub h: f32, pub w: f32 }
#[derive(Clone, Copy, Debug)]
pub struct Rail { pub a: V3, pub b: V3, pub log: bool }

#[derive(Clone, Debug)]
pub struct Mountain {
    pub seed: u32, a: f32, b: f32, pub slope: f32, pub face: Face, pub len: f32, wide: f32, vary: f32, plants: f32,
    pub earth: Earth, /// Metres down at which snow gives out
    pub line: f32,
    pub kickers: Vec<Kicker>, pub rails: Vec<Rail>, near: Vec<Vec<(bool, u16)>>, bend: [f32; 5],
}

/// What one corner of the picture needs to know
#[derive(Clone, Copy, Default)]
#[repr(C)]
pub struct Point { pub y: f32, pub coarse: f32, pub nx: f32, pub nz: f32, pub sun: f32, pub piste: f32, pub snow: f32 }
#[derive(Clone, Copy, Debug)]
pub struct Tree { pub x: f32, pub z: f32, pub h: f32, /// 0 fir, 1 broadleaf, 2 boulder
    pub kind: u8 }
const STRETCH: f32 = 40.0;

impl Mountain {
    /// Belongs to a place, to a tenth of a degree, for good.
    pub fn at(f: &Facts, face: Face) -> Mountain {
        let h = hash(&[(f.lat * 10.0).round() as i64, (f.lon * 10.0).round() as i64, 7001, face as i64]);
        let r = |k: u32| ((h >> k) & 0xFFFF) as f32 / 65535.0;
        let (len, slope, wide, vary) = match face { Face::Summit => (3600.0, 0.33 + 0.07 * r(40), 36.0, 13.0), Face::Steep => (2700.0, 0.45 + 0.06 * r(40), 30.0, 9.0), Face::Trees => (2800.0, 0.35 + 0.04 * r(40), 30.0, 8.0), Face::Park => (2300.0, 0.285 + 0.03 * r(40), 31.0, 5.0) };
        let far = |lat: f64, lon: f64| ((f.lat - lat).powi(2) + (((f.lon - lon + 540.0).rem_euclid(360.0) - 180.0) * lat.to_radians().cos()).powi(2)).sqrt();
        let earth = if f.ocean || VOLCANIC.iter().any(|v| far(v.0, v.1) < v.2) { Earth::Ash } else if f.arid > 0.5 && f.green < 0.35 { Earth::Sand } else { Earth::Green };
        // Cold months are white to the valley. Otherwise the warmer it is, the sooner the snow ends.
        let part = match earth { Earth::Sand => if f.temp < 2.0 { 2.0 } else { -1.0 }, Earth::Ash => if f.temp < 3.0 { 2.0 } else if f.temp < 24.0 { 0.55 - 0.018 * f.temp } else { -1.0 }, _ => if f.temp < 3.0 { 2.0 } else { 0.64 - 0.014 * f.temp } };
        let plants = match earth { Earth::Green => 0.35 + 0.65 * f.green.max(if f.temp < 3.0 && f.temp > -26.0 { 0.55 } else { 0.0 }), Earth::Sand => 0.30, Earth::Ash => 0.36 };
        Mountain { seed: h as u32, a: r(8) * 6.283, b: r(24) * 6.283, slope, face, len, wide, vary, plants, earth, line: part * len, kickers: vec![], rails: vec![], near: vec![vec![]; (len / STRETCH) as usize + 4], bend: [0.0, 70.0, 0.0, 41.0, 0.0] }
    }
    /// Middle of the natural line down, at `d` metres from the top
    pub fn centre(&self, d: f32) -> f32 {
        let open = smooth(0.0, 260.0, d);
        open * (95.0 * (d / 430.0 + self.a).sin() + 42.0 * (d / 171.0 + self.b).sin()) - open * (95.0 * self.a.sin() + 42.0 * self.b.sin()) * (-d / 300.0).exp()
    }
    pub fn width(&self, d: f32) -> f32 { self.wide + self.vary * noise(d / 260.0, 3.3, self.seed ^ 11) }
    pub fn set_bends(&mut self, amount: f32, l1: f32, p1: f32, l2: f32, p2: f32) { self.bend = [amount, l1, p1, l2, p2]; }
    /// The day's line down, winding within the natural one
    pub fn route(&self, d: f32) -> f32 {
        let [k, l1, p1, l2, p2] = self.bend;
        self.centre(d) + k * self.width(d) * smooth(40.0, 170.0, d) * (1.0 - smooth(self.len - 220.0, self.len - 40.0, d)) * (0.72 * (d / l1 + p1).sin() + 0.28 * (d / l2 + p2).sin())
    }
    pub fn along(&self, d: f32) -> V3 { v3((self.route(d + 3.0) - self.route(d - 3.0)) / 6.0, 0.0, -1.0).unit() }
    pub fn clear(&mut self) { self.kickers.clear(); self.rails.clear(); for n in self.near.iter_mut() { n.clear(); } }
    pub fn add_kicker(&mut self, k: Kicker) { let i = self.kickers.len() as u16; self.note_near(-k.z, -k.z + k.len, false, i); self.kickers.push(k); }
    pub fn add_rail(&mut self, r: Rail) { let i = self.rails.len() as u16; self.note_near(-r.a.z, -r.b.z, true, i); self.rails.push(r); }
    fn note_near(&mut self, d0: f32, d1: f32, rail: bool, i: u16) { let n = self.near.len(); for k in ((d0 - 8.0).max(0.0) / STRETCH) as usize..=((d1 + 8.0).max(0.0) / STRETCH) as usize { if k < n { self.near[k].push((rail, i)); } } }
    fn close(&self, z: f32) -> &[(bool, u16)] { if z > 0.0 { &[] } else { self.near.get((-z / STRETCH) as usize).map_or(&[], |v| v) } }
    pub fn rails_near(&self, z: f32) -> impl Iterator<Item = usize> + '_ { self.close(z).iter().filter(|x| x.0).map(|x| x.1 as usize) }

    fn fall(&self, d: f32) -> f32 {
        // A rounded summit behind the start, a steady face with rolls in it, then a valley floor
        let k = 120.0; let soft = |x: f32| if x > 12.0 * k { x } else { k * (1.0 + (x / k).exp()).ln() };
        let run = soft(d) - soft(d - self.len);
        let face = smooth(0.0, 200.0, d) * (1.0 - smooth(self.len - 300.0, self.len, d));
        let back = if d < 0.0 { d * d / (900.0 - d) * 0.5 } else { 0.0 };
        self.slope * (self.len - run) - back + face * (15.0 * noise(d / 330.0, 0.5, self.seed ^ 21) + 4.5 * noise(d / 118.0, 7.5, self.seed ^ 22))
    }
    /// `fine` 0 leaves out everything smaller than about 40 m, for distant shadows.
    fn shape(&self, x: f32, z: f32, fine: bool) -> f32 {
        let d = -z; let s = self.seed; let u = x - self.centre(d); let wide = self.width(d); let e = (u.abs() - wide).max(0.0);
        let far = smooth(20.0, 340.0, e); let side = e * e / (e + 150.0) * 0.62 * (1.0 - 0.75 * smooth(500.0, 1900.0, e));
        // Sand and ash lie in long smooth shapes; rock and ice stand up in ridges.
        let sharp = if self.earth == Earth::Sand { let q = 1.0 - (noise(x / 520.0, z / 760.0, s ^ 1) * 0.9).abs(); 128.0 * q * q - 60.0 + 20.0 * ridge(x / 260.0, z / 400.0, s ^ 2) } else { 150.0 * ridge(x / 640.0, z / 640.0, s ^ 1) - 60.0 + 46.0 * ridge(x / 210.0, z / 210.0, s ^ 2) };
        let mut h = self.fall(d) + side + far * sharp;
        // banks of the natural gully
        h += 2.4 * smooth(0.55, 1.0, (u / wide).abs()) * (1.0 - far);
        h += (1.0 + 4.0 * far) * 2.0 * noise(x / 64.0, z / 64.0, s ^ 3);
        if fine { let k = if self.earth == Earth::Sand { 0.45 } else { 1.0 }; h += (0.5 + 1.6 * far * k) * noise(x / 19.0, z / 19.0, s ^ 4) + (0.10 + 0.5 * far * k) * noise(x / 6.3, z / 6.3, s ^ 5); }
        h
    }
    pub fn height(&self, x: f32, z: f32) -> f32 { self.shape(x, z, true) + self.bump(x, z).0 }
    /// What has been built here: height, and its slope along x and z
    fn bump(&self, x: f32, z: f32) -> (f32, f32, f32) {
        let mut out = (0.0, 0.0, 0.0);
        for &(rail, i) in self.close(z) { if rail { continue; } let k = &self.kickers[i as usize]; let (px, pz) = (x - k.x, z - k.z); let s = px * k.dx + pz * k.dz; if s < 0.0 || s > k.len { continue; }
            let l = (-px * k.dz + pz * k.dx).abs(); let side = 1.0 - smooth(k.w, k.w + 0.8, l); let q = s / k.len; let h = k.h * q * q * side; if h > out.0 { let g = 2.0 * k.h * q / k.len * side; out = (h, g * k.dx, g * k.dz); } }
        out
    }
    /// Height and the direction straight out of the ground
    pub fn ground(&self, x: f32, z: f32) -> (f32, V3) {
        let r = 0.45; let f = |a: f32, b: f32| self.shape(a, b, true); let (h, gx, gz) = self.bump(x, z);
        (f(x, z) + h, v3(f(x - r, z) - f(x + r, z) - 2.0 * r * gx, 2.0 * r, f(x, z - r) - f(x, z + r) - 2.0 * r * gz).unit())
    }
    /// 1 on snow, 0 on bare ground, blending over the last of it
    pub fn snow(&self, x: f32, z: f32) -> f32 {
        if self.line > self.len { return 1.0; } if self.line < 0.0 { return 0.0; }
        let off = (x - self.centre(-z)).abs(); 1.0 - smooth(-70.0, 70.0, -z - self.line + 90.0 * noise(x / 75.0, z / 75.0, self.seed ^ 31) + 30.0 * noise(x / 17.0, z / 17.0, self.seed ^ 32) - (off - 60.0).clamp(0.0, 400.0) * 0.35)
    }
    /// Grip and rolling resistance, as a share of weight
    pub fn feel(&self, x: f32, z: f32) -> (f32, f32) {
        let (g, d) = match self.earth { Earth::Green => (1.04, 0.045), Earth::Sand => (0.92, 0.066), Earth::Ash => (0.95, 0.058) };
        let w = self.snow(x, z); let off = smooth(1.0, 1.5, ((x - self.centre(-z)) / self.width(-z)).abs());
        (g + (1.0 - g) * w, d + (0.035 + 0.02 * off - d) * w)
    }
    /// How much of the sun a point sees past the surrounding ground
    fn lit(&self, x: f32, y: f32, z: f32, sun: V3) -> f32 {
        if sun.y <= 0.005 { return 0.0; }
        let (mut t, mut open) = (14.0f32, 1.0f32);
        for _ in 0..12 { let gap = y + 3.0 + sun.y * t - self.shape(x + sun.x * t, z + sun.z * t, false); open = open.min(0.5 + gap / (0.045 * t)); if open <= 0.0 { return 0.0; } t *= 1.55; }
        open.clamp(0.0, 1.0)
    }
    /// A square of `N`+1 by `N`+1 points for drawing. Ramps are left out; they are drawn on their own.
    pub fn tile(&self, x0: f32, z0: f32, size: f32, sun: V3, out: &mut [Point]) {
        const M: usize = N + 3; let step = size / N as f32; let mut h = [0f32; M * M];
        for j in 0..M { for i in 0..M { h[j * M + i] = self.shape(x0 + (i as f32 - 1.0) * step, z0 + (j as f32 - 1.0) * step, true); } }
        const Q: usize = N / 4 + 1; let mut l = [0f32; Q * Q];
        for j in 0..Q { for i in 0..Q { l[j * Q + i] = self.lit(x0 + (i * 4) as f32 * step, h[(j * 4 + 1) * M + i * 4 + 1], z0 + (j * 4) as f32 * step, sun); } }
        for j in 0..=N { for i in 0..=N {
            let g = |a: usize, b: usize| h[(b + 1) * M + a + 1]; let y = g(i, j);
            let coarse = match (i & 1, j & 1) { (0, 0) => y, (1, 0) => 0.5 * (g(i - 1, j) + g(i + 1, j)), (0, _) => 0.5 * (g(i, j - 1) + g(i, j + 1)), _ => 0.5 * (g(i - 1, j + 1) + g(i + 1, j - 1)) };
            let c = (j + 1) * M + i + 1; let n = v3(h[c - 1] - h[c + 1], 2.0 * step, h[c - M] - h[c + M]).unit();
            let (a, b) = ((i / 4).min(Q - 2), (j / 4).min(Q - 2)); let (fx, fy) = (i as f32 / 4.0 - a as f32, j as f32 / 4.0 - b as f32);
            let s = (l[b * Q + a] * (1.0 - fx) + l[b * Q + a + 1] * fx) * (1.0 - fy) + (l[(b + 1) * Q + a] * (1.0 - fx) + l[(b + 1) * Q + a + 1] * fx) * fy;
            let (x, z) = (x0 + i as f32 * step, z0 + j as f32 * step); let piste = 1.0 - smooth(0.75, 1.25, ((x - self.centre(-z)) / self.width(-z)).abs());
            out[j * (N + 1) + i] = Point { y, coarse, nx: n.x, nz: n.z, sun: s, piste, snow: self.snow(x, z) };
        } }
    }
    /// What stands in this 9 m cell, if anything
    pub fn tree(&self, i: i32, j: i32) -> Option<Tree> {
        let s = self.seed ^ 0x7EE5; let (x, z) = ((i as f32 + 0.15 + 0.7 * cell(i, j, s)) * TREE, (j as f32 + 0.15 + 0.7 * cell(i, j, s ^ 9)) * TREE); let d = -z;
        if d < 90.0 { return None; }
        let off = ((x - self.centre(d)) / self.width(d)).abs(); let clump = noise(x / 88.0, z / 88.0, s ^ 5) * 0.8 + 0.12;
        let mut odds = smooth(1.05, 1.9, off) * (clump + 0.35).clamp(0.0, 0.92) * self.plants;
        if self.face == Face::Trees && off < 1.6 { odds = odds.max(0.62 * self.plants.max(0.55) * smooth(6.5, 13.0, (x - self.route(d)).abs()) * smooth(150.0, 260.0, d) * (1.0 - smooth(self.len - 260.0, self.len - 120.0, d))); }
        if cell(i, j, s ^ 3) > odds { return None; }
        if off < 1.5 { for k in &self.kickers { let (px, pz) = (x - k.x, z - k.z); let a = px * k.dx + pz * k.dz; if a > -25.0 && a < 95.0 && (-px * k.dz + pz * k.dx).abs() < k.w + 7.0 + a.max(0.0) * 0.06 { return None; } } }
        let v = cell(i, j, s ^ 4);
        if self.earth != Earth::Green { return Some(Tree { x, z, h: 0.9 + 2.6 * v * v, kind: 2 }); }
        let kind = if self.line < self.len && self.snow(x, z) < 0.35 + 0.3 * v { 1 } else { 0 };
        Some(Tree { x, z, h: 5.5 + 9.0 * v * (0.6 + 0.4 * smooth(200.0, 1500.0, d)), kind })
    }
    /// The nearest thing to run into: how far, and which way it lies
    pub fn obstacle(&self, p: V3) -> Option<(f32, V3, Tree)> {
        let (a, b) = ((p.x / TREE).floor() as i32, (p.z / TREE).floor() as i32); let mut best: Option<(f32, V3, Tree)> = None;
        for j in b - 1..=b + 1 { for i in a - 1..=a + 1 { if let Some(t) = self.tree(i, j) { let to = v3(t.x - p.x, 0.0, t.z - p.z); let r = to.len() - if t.kind == 2 { t.h * 0.42 } else { 0.26 }; if best.as_ref().map_or(true, |x| r < x.0) { best = Some((r, to.unit(), t)); } } } }
        best
    }
}
pub const N: usize = 32;
pub const TREE: f32 = 9.0;

#[cfg(test)]
pub mod tests {
    use super::*;
    pub fn facts(lat: f64, lon: f64) -> Facts { let a = lat.abs() as f32; Facts { lat, lon, temp: 27.0 - 0.0085 * a * a, arid: if (15.0..32.0).contains(&a) { 0.8 } else { 0.0 }, green: if (15.0..32.0).contains(&a) { 0.1 } else { 0.6 }, human: 0.5, ocean: false } }
    fn places() -> Vec<(f64, f64)> { vec![(40.8, -74.2), (0.0, 0.0), (90.0, 0.0), (-90.0, 180.0), (64.1, -21.9), (-3.1, -60.0), (23.4, 5.0), (12.0, 180.0), (-77.8, 166.7)] }
    #[test]
    fn the_same_place_is_the_same_mountain() {
        let at = |la, lo, f| Mountain::at(&facts(la, lo), f).height(13.0, -900.0);
        assert_eq!(at(40.81, -74.2, Face::Summit), at(40.83, -74.21, Face::Summit)); assert_ne!(at(40.81, -74.2, Face::Summit), at(40.9, -74.2, Face::Summit)); assert_ne!(at(40.81, -74.2, Face::Summit), at(40.81, -74.2, Face::Steep));
    }
    #[test]
    fn the_way_down_goes_down() {
        for (la, lo) in places() { for f in FACES {
            let m = Mountain::at(&facts(la, lo), f); let mut d = 40.0; let (mut worst, mut flat) = (0f32, 0);
            while d < m.len - 350.0 { let g = (m.height(m.centre(d), -d) - m.height(m.centre(d + 20.0), -d - 20.0)) / 20.0; worst = worst.max(g); if g < 0.04 { flat += 1; } d += 20.0; }
            assert!(worst < 1.1 && flat < 6, "{la},{lo} {f:?}: {worst} {flat}");
        } }
    }
    #[test]
    fn every_height_is_a_number() { for (la, lo) in places() { for f in FACES { let m = Mountain::at(&facts(la, lo), f); for i in -30..30 { for j in -50..20 { let (x, z) = (i as f32 * 137.0, j as f32 * 97.0); assert!(m.height(x, z).is_finite() && m.snow(x, z).is_finite()); } } } } }
}
