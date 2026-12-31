//! The mountain: one height for every point, used by both the physics and the picture.
//! A place has twelve locations, always the same. Jumps, rails and notes on them change each day.
use crate::math::*;
use now_core::rng::{hash, Rng};

/// Twelve different locations
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Face { Summit, Ridge, Chute, Cliffs, Glacier, Forest, Canyon, Quarry, Park, Village, Lake, Bay }
use Face::*;
pub const FACES: [Face; 12] = [Summit, Ridge, Chute, Cliffs, Glacier, Forest, Canyon, Quarry, Park, Village, Lake, Bay];

/// What a trail is like
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Way { Main, Glade, Cliff, Rest, Gully, Tunnel, Pipe, Bowl, Rails, Rim, Roofs, Alley }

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
pub struct Kicker { pub x: f32, pub z: f32, pub dx: f32, pub dz: f32, pub len: f32, pub h: f32, pub w: f32, /// The rail it leads onto, or -1
    pub rail: i16 }
#[derive(Clone, Copy, Debug)]
pub struct Rail { pub a: V3, pub b: V3, pub log: bool }

/// A narrow split in the ice, across the way down
#[derive(Clone, Copy, Debug)]
pub struct Gap { pub d: f32, pub half: f32, pub deep: f32, pub skew: f32, pub x: f32 }
/// Something standing on the mountain. `w` and `l` are half its size across and along `dx, dz`; `top` is whether it can be ridden over.
#[derive(Clone, Copy, Debug)]
pub struct Thing { pub kind: Kit, pub x: f32, pub y: f32, pub z: f32, pub dx: f32, pub dz: f32, pub w: f32, pub l: f32, pub h: f32, pub tilt: f32, pub v: f32, pub top: bool }
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Kit { House, Cabin, Logs, Person, Sitter, Fire, Table, Lamp, Flag, Dummy, Machine, Tent, Crate, Fence, Arch, Boat, Tower, Stall, Rack, Lights, Block, Hut, Scope,
    /// Someone sitting still, a flat stone to sit on (`h` 1 among others, 0 alone), and stones piled beside it
    Calm, Seat, Cairn }
impl Kit { pub fn solid(self) -> bool { use Kit::*; matches!(self, House | Cabin | Logs | Machine | Tent | Crate | Boat | Tower | Stall | Block | Hut) } }

/// One way down, or part of one, every two metres: middle, half width, height, and how high its sides stand
#[derive(Clone, Debug)]
pub struct Lane { pub way: Way, pub d0: f32, pub d1: f32, /// Where a cliff is, or the middle of a place to stop
    pub mark: f32, pub tall: f32, pub side: f32, i0: f32, t: Vec<[f32; 4]> }
const T0: f32 = -80.0; const STEP: f32 = 2.0;
impl Lane {
    /// Smoothly between the points of the table
    #[inline] fn at(&self, d: f32) -> [f32; 4] {
        let q = ((d - T0) / STEP - self.i0).clamp(1.0, self.t.len() as f32 - 2.01); let i = q as usize; let f = q - i as f32; let (f2, f3) = (f * f, f * f * f);
        let k = [-0.5 * f + f2 - 0.5 * f3, 1.0 - 2.5 * f2 + 1.5 * f3, 0.5 * f + 2.0 * f2 - 1.5 * f3, -0.5 * f2 + 0.5 * f3]; let t = &self.t[i - 1..i + 3]; let mut o = [0.0; 4];
        for (c, o) in o.iter_mut().enumerate() { *o = k[0] * t[0][c] + k[1] * t[1][c] + k[2] * t[2][c] + k[3] * t[3][c]; } o
    }
    /// How much of this lane there is here: none at its ends
    #[inline] fn much(&self, d: f32) -> f32 { smooth(self.d0, self.d0 + 50.0, d) * (1.0 - smooth(self.d1 - 50.0, self.d1, d)) }
    /// Under a roof of ice or rock
    pub fn covered(&self, d: f32) -> bool { self.way == Way::Tunnel && d > self.d0 + 175.0 && d < self.d1 - 175.0 }
    pub fn has(&self, d: f32) -> bool { d > self.d0 && d < self.d1 }
}
const MOST: usize = 4;
/// Everything about the lanes at one distance down
#[derive(Clone, Copy)]
struct Row { d: f32, z: f32, n: usize, l: [[f32; 4]; MOST], a: [f32; MOST], who: [u8; MOST], away: f32, floor: f32 }

/// Water or ice, level all over
#[derive(Clone, Copy, Debug)]
pub struct Pool { pub d: f32, pub x: f32, pub rd: f32, pub rx: f32, pub y: f32 }

#[derive(Clone, Debug)]
pub struct Mountain {
    pub seed: u32, pub face: Face, pub len: f32, plants: f32, land: Land, hand: f32, high: f32,
    pub earth: Earth, /// Metres down at which snow gives out
    pub line: f32,
    pub lanes: Vec<Lane>, pub steps: Vec<(f32, f32)>, pub gaps: Vec<Gap>, pub pool: Option<Pool>,
    pub kickers: Vec<Kicker>, pub rails: Vec<Rail>, pub things: Vec<Thing>, isles: Vec<[f32; 3]>, near: Vec<Vec<(u8, u16)>>, bend: [f32; 5],
}

/// What one corner of the picture needs to know
#[derive(Clone, Copy, Default)]
#[repr(C)]
pub struct Point { pub y: f32, pub coarse: f32, pub nx: f32, pub nz: f32, pub sun: f32, pub piste: f32, pub snow: f32, pub ice: f32 }
#[derive(Clone, Copy, Debug)]
pub struct Tree { pub x: f32, pub z: f32, pub h: f32, /// 0 fir, 1 broadleaf, 2 boulder, 3 ice
    pub kind: u8 }
const STRETCH: f32 = 40.0;

/// What makes one location unlike another. `x`: how the way winds, two waves of size and length. `roll`: long and short rises.
struct Spec { len: f32, slope: f32, wide: f32, vary: f32, bank: f32, x: [f32; 4], roll: [f32; 2] }
fn spec(f: Face) -> Spec {
    let s = |len, slope, wide, vary, bank, x, roll| Spec { len, slope, wide, vary, bank, x, roll };
    match f {
        Summit => s(3500.0, 0.36, 27.0, 8.0, 3.0, [95.0, 430.0, 42.0, 171.0], [16.0, 5.0]), Ridge => s(3000.0, 0.31, 9.5, 2.5, 0.0, [70.0, 310.0, 20.0, 118.0], [10.0, 3.6]),
        Chute => s(2300.0, 0.50, 9.5, 2.0, 46.0, [34.0, 230.0, 12.0, 104.0], [9.0, 3.0]), Cliffs => s(2500.0, 0.25, 23.0, 6.0, 4.0, [70.0, 350.0, 24.0, 140.0], [6.0, 2.0]),
        Glacier => s(3200.0, 0.24, 36.0, 9.0, 5.0, [130.0, 620.0, 30.0, 250.0], [15.0, 3.0]), Forest => s(2800.0, 0.34, 12.5, 3.5, 2.0, [80.0, 330.0, 30.0, 128.0], [10.0, 4.5]),
        Canyon => s(2900.0, 0.29, 12.0, 3.0, 36.0, [74.0, 235.0, 24.0, 98.0], [8.0, 3.0]), Quarry => s(2200.0, 0.175, 22.0, 4.0, 17.0, [52.0, 330.0, 16.0, 150.0], [2.0, 0.6]),
        Park => s(2200.0, 0.28, 17.0, 2.0, 2.0, [40.0, 420.0, 12.0, 190.0], [4.0, 1.0]), Village => s(2300.0, 0.25, 9.0, 1.2, 1.2, [44.0, 270.0, 15.0, 112.0], [6.0, 1.6]),
        Lake => s(3000.0, 0.36, 21.0, 5.5, 3.0, [84.0, 400.0, 30.0, 160.0], [10.0, 4.0]), Bay => s(3000.0, 0.34, 21.0, 5.5, 3.0, [105.0, 410.0, 34.0, 165.0], [12.0, 4.5]),
    }
}
#[derive(Clone, Copy, PartialEq, Debug)]
enum Peaks { Ridges, Mesas, Hills, Spires }
#[derive(Clone, Copy, PartialEq, Debug)]
enum Ahead { Valley, Plain, Peak, Wall, Sea }
/// What stands round a location, beyond its trails. `rise`: how fast the sides climb. `fall`: metres they drop away instead, on one side only if `one`.
/// `near`: metres out to the first heights. `high`, `size`: of those. `ahead`: what closes the view down the hill.
#[derive(Clone, Copy, Debug)]
struct Land { rise: f32, fall: f32, one: bool, near: f32, high: f32, size: f32, peaks: Peaks, ahead: Ahead }
fn land(f: Face) -> Land {
    let l = |rise, fall, one, near, high, size, peaks, ahead| Land { rise, fall, one, near, high, size, peaks, ahead };
    match f {
        Summit => l(0.50, 290.0, false, 90.0, 0.95, 1.15, Peaks::Ridges, Ahead::Plain), Ridge => l(0.62, 235.0, false, 20.0, 1.75, 0.80, Peaks::Ridges, Ahead::Valley),
        Chute => l(0.80, 0.0, false, 20.0, 1.25, 0.70, Peaks::Ridges, Ahead::Plain), Cliffs => l(0.62, 190.0, true, 45.0, 1.15, 1.0, Peaks::Mesas, Ahead::Plain),
        Glacier => l(0.26, 0.0, false, 60.0, 1.0, 1.0, Peaks::Spires, Ahead::Wall), Forest => l(0.42, 0.0, false, 10.0, 1.0, 1.0, Peaks::Hills, Ahead::Valley),
        Canyon => l(0.50, 0.0, false, 30.0, 1.1, 0.75, Peaks::Mesas, Ahead::Valley), Quarry => l(0.12, 0.0, false, 230.0, 0.45, 1.0, Peaks::Hills, Ahead::Plain),
        Park => l(0.22, 0.0, false, 70.0, 0.60, 1.3, Peaks::Hills, Ahead::Plain), Village => l(0.40, 0.0, false, 60.0, 0.85, 1.2, Peaks::Ridges, Ahead::Peak),
        Lake => l(0.95, 0.0, false, 30.0, 1.45, 0.9, Peaks::Ridges, Ahead::Wall), Bay => l(0.62, 0.0, false, 20.0, 1.0, 1.0, Peaks::Ridges, Ahead::Sea),
    }
}
/// The other ways down: from and to as a share of the length, how far aside, what it is, half width, and height of a cliff
fn forks(f: Face) -> &'static [(f32, f32, f32, Way, f32, f32)] {
    use Way::*;
    match f {
        Summit => &[(0.07, 0.31, 95.0, Cliff, 15.0, 12.0), (0.36, 0.60, -112.0, Bowl, 40.0, 0.0), (0.66, 0.90, 92.0, Rest, 24.0, 0.0), (0.66, 0.92, -84.0, Glade, 17.0, 0.0)],
        Ridge => &[(0.12, 0.50, -125.0, Bowl, 34.0, 0.0), (0.16, 0.40, 95.0, Cliff, 11.0, 13.0), (0.58, 0.86, 90.0, Rest, 20.0, 0.0)],
        Chute => &[(0.08, 0.34, 64.0, Gully, 6.0, 0.0), (0.10, 0.36, -62.0, Gully, 7.0, 0.0), (0.38, 0.62, 66.0, Cliff, 9.0, 13.0), (0.69, 0.94, -92.0, Rest, 24.0, 0.0)],
        Cliffs => &[(0.10, 0.38, 84.0, Cliff, 15.0, 19.0), (0.42, 0.70, -86.0, Gully, 9.0, 0.0), (0.46, 0.72, 86.0, Cliff, 14.0, 15.0), (0.75, 0.95, -84.0, Rest, 22.0, 0.0)],
        Glacier => &[(0.18, 0.42, 124.0, Tunnel, 6.5, 0.0), (0.46, 0.72, -126.0, Glade, 30.0, 0.0), (0.72, 0.93, 118.0, Rest, 26.0, 0.0)],
        Forest => &[(0.07, 0.32, 60.0, Glade, 17.0, 0.0), (0.09, 0.35, -66.0, Glade, 13.0, 0.0), (0.40, 0.63, -72.0, Cliff, 9.0, 10.0), (0.42, 0.66, 68.0, Glade, 19.0, 0.0), (0.70, 0.93, 78.0, Rest, 22.0, 0.0)],
        Canyon => &[(0.10, 0.34, 72.0, Gully, 5.5, 0.0), (0.40, 0.66, -80.0, Rim, 11.0, 21.0), (0.70, 0.94, 84.0, Rest, 23.0, 0.0)],
        Quarry => &[(0.12, 0.42, 84.0, Tunnel, 6.5, 0.0), (0.14, 0.42, -82.0, Rails, 13.0, 0.0), (0.50, 0.76, -88.0, Rest, 24.0, 0.0), (0.54, 0.84, 84.0, Cliff, 12.0, 14.0)],
        Park => &[(0.09, 0.44, 70.0, Pipe, 9.5, 0.0), (0.09, 0.42, -66.0, Rails, 13.0, 0.0), (0.50, 0.84, 68.0, Rails, 13.0, 0.0), (0.54, 0.84, -76.0, Rest, 22.0, 0.0)],
        Village => &[(0.09, 0.36, 50.0, Alley, 5.5, 0.0), (0.38, 0.66, -58.0, Roofs, 10.0, 0.0), (0.68, 0.93, 66.0, Rest, 24.0, 0.0)],
        Lake => &[(0.07, 0.32, 84.0, Glade, 16.0, 0.0), (0.36, 0.66, -150.0, Rest, 20.0, 0.0), (0.70, 0.94, 86.0, Cliff, 13.0, 12.0)],
        Bay => &[(0.08, 0.34, -98.0, Bowl, 34.0, 0.0), (0.38, 0.64, 88.0, Cliff, 13.0, 14.0), (0.40, 0.66, -78.0, Glade, 16.0, 0.0), (0.72, 0.95, -80.0, Rest, 24.0, 0.0)],
    }
}

impl Mountain {
    /// Belongs to a place, to a tenth of a degree, for good.
    pub fn at(f: &Facts, face: Face) -> Mountain {
        let h = hash(&[(f.lat * 10.0).round() as i64, (f.lon * 10.0).round() as i64, 7001, face as i64]); let mut r = Rng::new(h); let seed = h as u32;
        let far = |lat: f64, lon: f64| ((f.lat - lat).powi(2) + (((f.lon - lon + 540.0).rem_euclid(360.0) - 180.0) * lat.to_radians().cos()).powi(2)).sqrt();
        let earth = if f.ocean || VOLCANIC.iter().any(|v| far(v.0, v.1) < v.2) { Earth::Ash } else if f.arid > 0.5 && f.green < 0.35 { Earth::Sand } else { Earth::Green };
        // Cold months are white to the valley. Otherwise the warmer it is, the sooner the snow ends.
        let part = match earth { Earth::Sand => if f.temp < 2.0 { 2.0 } else { -1.0 }, Earth::Ash => if f.temp < 3.0 { 2.0 } else if f.temp < 24.0 { 0.55 - 0.018 * f.temp } else { -1.0 }, _ => if f.temp < 3.0 { 2.0 } else { 0.64 - 0.014 * f.temp } };
        // A glacier is ice whatever the season, wherever there could be one
        let part = if face == Glacier && part > -1.0 { 2.0 } else { part };
        let plants = match earth { Earth::Green => 0.35 + 0.65 * f.green.max(if f.temp < 3.0 && f.temp > -26.0 { 0.55 } else { 0.0 }), Earth::Sand => 0.30, Earth::Ash => 0.36 };
        let c = spec(face); let len = (c.len * r.range(0.94, 1.08) / 10.0).round() * 10.0; let slope = c.slope * r.range(0.93, 1.09); let flip = if r.f() < 0.5 { 1.0 } else { -1.0 }; let (pa, pb) = (r.range(0.0, 6.28), r.range(0.0, 6.28));
        let n = ((len + 400.0) / STEP) as usize; let dd = |i: usize| T0 + i as f32 * STEP;
        // Steps down across the whole width
        let mut steps = vec![]; let band = match face { Cliffs => (210.0, 285.0, 3.4, 6.4), Quarry => (135.0, 175.0, 4.2, 5.6), _ => (0.0, 0.0, 0.0, 0.0) };
        if band.0 > 0.0 { let mut d = r.range(190.0, 240.0); while d < len - 330.0 { steps.push((d, r.range(band.2, band.3))); d += r.range(band.0, band.1); } }
        // Level water partway down, or at the foot
        let pool = if face == Lake { Some((len * 0.51, 125.0, 118.0)) } else { None };
        let lean = |d: f32| { let mut s = slope * smooth(-60.0, 90.0, d) * (1.0 - smooth(len - 90.0, len + 130.0, d)); if let Some((p, rd, _)) = pool { s *= 1.0 - smooth(p - rd - 90.0, p - rd - 5.0, d) * (1.0 - smooth(p + rd + 5.0, p + rd + 90.0, d)); s *= 1.0 + 0.22 * (1.0 - smooth(p + rd, p + rd + 100.0, d)); } if face == Chute { s *= 1.0 - 0.42 * smooth(0.60, 0.74, d / len); } if face == Bay { s *= 1.0 - 0.45 * smooth(0.70, 0.80, d / len); } s };
        let mut ys = vec![0f32; n]; for i in (0..n - 1).rev() { ys[i] = ys[i + 1] + STEP * lean(dd(i) + STEP * 0.5); } let foot = ys[((len - T0) / STEP) as usize];
        let quiet = |d: f32| pool.map_or(1.0, |(p, rd, _)| smooth(rd + 10.0, rd + 130.0, (d - p).abs()));
        for (i, y) in ys.iter_mut().enumerate() { let d = dd(i); let mid = smooth(0.0, 200.0, d) * (1.0 - smooth(len - 300.0, len, d)) * quiet(d); *y += mid * (c.roll[0] * noise(d / 330.0, 0.5, seed ^ 21) + c.roll[1] * noise(d / 118.0, 7.5, seed ^ 22)) - foot; for s in &steps { *y += s.1 * (1.0 - smooth(s.0, s.0 + 5.0, d)); } if face == Bay { *y -= 7.0 * smooth(len + 60.0, len + 190.0, d); } }
        let [a1, l1, a2, l2] = c.x; let mid = |d: f32| { let open = smooth(0.0, 260.0, d); open * (a1 * (d / l1 + pa).sin() + a2 * (d / l2 + pb).sin()) - open * (a1 * pa.sin() + a2 * pb.sin()) * (-d / 300.0).exp() };
        let wide = |d: f32| { let mut w = c.wide + c.vary * noise(d / 260.0, 3.3, seed ^ 11); if face == Chute { w += 30.0 * smooth(0.60, 0.76, d / len); } if face == Ridge { w += 14.0 * smooth(0.80, 0.94, d / len); } w = w + (12.0 - w).max(0.0) * (1.0 - smooth(20.0, 140.0, d)) + (15.0 - w).max(0.0) * smooth(len - 160.0, len - 60.0, d); w };
        let bank = |d: f32| c.bank * smooth(10.0, 180.0, d) * (1.0 - smooth(len - 240.0, len - 60.0, d)) * if face == Chute { 1.0 - 0.92 * smooth(0.58, 0.72, d / len) } else { 1.0 };
        let mut main: Vec<[f32; 4]> = (0..n).map(|i| { let d = dd(i); [mid(d), wide(d), ys[i], bank(d)] }).collect(); let mut lanes = vec![];
        for &(f0, f1, off, way, w, tall) in forks(face) {
            let (d0, d1) = ((f0 + r.range(-0.012, 0.012)) * len, (f1 + r.range(-0.012, 0.012)) * len); let sep = off * flip * r.range(0.92, 1.12); let run = (sep.abs() * 2.5).clamp(150.0, (d1 - d0) * 0.42); let (i0, i1) = (((d0 - T0) / STEP) as usize - 2, ((d1 - T0) / STEP) as usize + 4); let tall = tall * r.range(0.9, 1.15);
            let part = |d: f32| smooth(d0, d0 + run, d) * (1.0 - smooth(d1 - run, d1, d)); let mark = match way { Way::Cliff => d0 + 0.60 * (d1 - d0), Way::Rim => d0 + 0.70 * (d1 - d0), Way::Rest => d0 + 0.47 * (d1 - d0), _ => 0.5 * (d0 + d1) };
            let rise = |d: f32| match way { Way::Cliff | Way::Rim => tall * smooth(d0 + 20.0, mark - 25.0, d) * (1.0 - smooth(mark, mark + if way == Way::Rim { 9.0 } else { 6.0 }, d)), Way::Rest if pool.is_none() => 62.0 * slope * smooth(mark - 95.0, mark + 75.0, d) * (1.0 - smooth(mark + 85.0, d1 - 5.0, d)), Way::Rest => 5.0 * part(d), Way::Tunnel => -3.0 * part(d), Way::Bowl if face == Ridge => -34.0 * part(d), Way::Roofs => 2.0 * part(d), _ => 0.0 };
            let side = match way { Way::Gully => if c.bank > 20.0 { c.bank } else { 24.0 }, Way::Tunnel => 10.0, Way::Rim => 3.0, Way::Cliff | Way::Rest => c.bank.min(22.0), Way::Pipe => 0.6, _ => c.bank.min(6.0) };
            let t: Vec<[f32; 4]> = (i0..i1).map(|i| { let d = dd(i); let p = part(d); let q = smooth(0.12, 0.8, p); let m = [mid(d), wide(d), ys[i], bank(d)]; [m[0] + sep * p, m[1] + (w - m[1]) * q, m[2] + rise(d), m[3] + (side - m[3]) * q] }).collect();
            for i in i0..i1 { main[i][0] -= 0.34 * sep * part(dd(i)); }
            lanes.push(Lane { way, d0, d1, mark, tall, side: sep.signum(), i0: i0 as f32, t });
        }
        // The main way leans away from each fork, so forks begin from where it now is
        for l in lanes.iter_mut() { for k in 0..l.t.len() { let i = l.i0 as usize + k; let d = dd(i); l.t[k][0] += (main[i][0] - mid(d)) * (1.0 - smooth(l.d0, l.d0 + 120.0, d)).max(smooth(l.d1 - 120.0, l.d1, d)); } }
        lanes.insert(0, Lane { way: Way::Main, d0: -1e9, d1: 1e9, mark: 0.0, tall: 0.0, side: 0.0, i0: 0.0, t: main });
        let high = lanes[0].at(0.0)[2]; let mut m = Mountain { seed, face, len, plants, land: land(face), hand: flip, high, earth, line: part * len, lanes, steps, gaps: vec![], pool: None, kickers: vec![], rails: vec![], things: vec![], isles: vec![], near: vec![vec![]; (len / STRETCH) as usize + 14], bend: [0.0, 70.0, 0.0, 41.0, 0.0] };
        if let Some((d, rd, rx)) = pool { let q = m.lanes[0].at(d); m.pool = Some(Pool { d, x: q[0], rd, rx, y: q[2] - 0.1 }); }
        if face == Glacier { let mut d = r.range(260.0, 340.0); while d < len - 320.0 { if m.lanes[1..].iter().any(|l| (d > l.d0 - 40.0 && d < l.d0 + 190.0) || (d > l.d1 - 230.0 && d < l.d1 + 50.0)) { d += 20.0; continue; } let x = m.centre(d); m.gaps.push(Gap { d, half: r.range(1.7, 2.7), deep: r.range(7.0, 12.0), skew: r.range(-0.12, 0.12), x }); d += r.range(150.0, 230.0); } }
        m
    }
    /// Middle of the main way down, at `d` metres from the top
    pub fn centre(&self, d: f32) -> f32 { self.lanes[0].at(d)[0] }
    pub fn width(&self, d: f32) -> f32 { self.lanes[0].at(d)[1] }
    pub fn set_bends(&mut self, amount: f32, l1: f32, p1: f32, l2: f32, p2: f32) { self.bend = [amount, l1, p1, l2, p2]; }
    fn wind(&self, d: f32) -> f32 { let [k, l1, p1, l2, p2] = self.bend; k * smooth(40.0, 170.0, d) * (1.0 - smooth(self.len - 220.0, self.len - 40.0, d)) * (0.72 * (d / l1 + p1).sin() + 0.28 * (d / l2 + p2).sin()) }
    /// The day's line down the main way, winding within it
    pub fn route(&self, d: f32) -> f32 { self.path(d, 0) }
    pub fn path(&self, d: f32, lane: usize) -> f32 { let l = &self.lanes[lane]; let q = if l.has(d) { l.at(d) } else { self.lanes[0].at(d) }; q[0] + q[1].min(38.0) * self.wind(d) * if l.way == Way::Roofs { 1.0 - smooth(0.0, 60.0, (d - l.d0).min(l.d1 - d)) } else { 1.0 } }
    /// The lane a rider with these choices is on: one bit for each
    pub fn chosen(&self, d: f32, pick: u32) -> usize { (1..self.lanes.len()).find(|&i| pick >> i & 1 == 1 && self.lanes[i].has(d)).unwrap_or(0) }
    /// The lane nearest to a point, and how far outside it
    pub fn nearest(&self, x: f32, d: f32) -> (usize, f32) { let mut best = (0, 1e9f32); for (i, l) in self.lanes.iter().enumerate() { if i > 0 && !l.has(d) { continue; } let q = l.at(d); let e = (x - q[0]).abs() - q[1]; if e < best.1 { best = (i, e); } } best }
    pub fn lane_at(&self, i: usize, d: f32) -> [f32; 4] { self.lanes[i].at(d) }
    pub fn toward(&self, d: f32, lane: usize) -> V3 { v3((self.path(d + 3.0, lane) - self.path(d - 3.0, lane)) / 6.0, 0.0, -1.0).unit() }
    pub fn along(&self, d: f32) -> V3 { v3((self.route(d + 3.0) - self.route(d - 3.0)) / 6.0, 0.0, -1.0).unit() }
    pub fn clear(&mut self) { self.kickers.clear(); self.rails.clear(); self.things.clear(); self.isles.clear(); for n in self.near.iter_mut() { n.clear(); } }
    pub fn add_kicker(&mut self, k: Kicker) { let i = self.kickers.len() as u16; self.note_near(-k.z, -k.z + k.len, 0, i); self.kickers.push(k); }
    pub fn add_rail(&mut self, r: Rail) { let i = self.rails.len() as u16; self.note_near(-r.a.z, -r.b.z, 1, i); self.rails.push(r); }
    pub fn add_thing(&mut self, t: Thing) { let i = self.things.len() as u16; let r = t.w.max(t.l) + 1.0; self.note_near(-t.z - r, -t.z + r, 2, i); self.things.push(t); }
    /// A stand of trees, or a heap of boulders, in the middle of a trail: go either side
    pub fn add_isle(&mut self, x: f32, d: f32, r: f32) { let i = self.isles.len() as u16; self.note_near(d - r, d + r, 3, i); self.isles.push([x, d, r]); }
    fn note_near(&mut self, d0: f32, d1: f32, what: u8, i: u16) { let n = self.near.len(); for k in ((d0 - 8.0).max(0.0) / STRETCH) as usize..=((d1 + 8.0).max(0.0) / STRETCH) as usize { if k < n { self.near[k].push((what, i)); } } }
    fn close(&self, z: f32) -> &[(u8, u16)] { if z > 0.0 { &[] } else { self.near.get((-z / STRETCH) as usize).map_or(&[], |v| v) } }
    pub fn rails_near(&self, z: f32) -> impl Iterator<Item = usize> + '_ { self.close(z).iter().filter(|x| x.0 == 1).map(|x| x.1 as usize) }
    pub fn things_near(&self, z: f32) -> impl Iterator<Item = (usize, &Thing)> + '_ { self.close(z).iter().filter(|x| x.0 == 2).map(|x| (x.1 as usize, &self.things[x.1 as usize])) }

    fn row(&self, z: f32) -> Row {
        let d = -z; let mut o = Row { d, z, n: 0, l: [[0.0; 4]; MOST], a: [0.0; MOST], who: [0; MOST], away: match self.face { Ridge => smooth(20.0, 160.0, d) * (1.0 - smooth(0.76, 0.92, d / self.len)), Summit => 1.0 - smooth(0.16, 0.40, d / self.len), Cliffs => smooth(0.0, 260.0, d) * (1.0 - smooth(0.90, 1.05, d / self.len)), _ => 0.0 }, floor: if d < 0.0 { d * d / (900.0 - d) * 0.5 } else { 0.0 } };
        for (i, l) in self.lanes.iter().enumerate() { if o.n == MOST { break; } let a = if i == 0 { 1.0 } else if l.has(d) { l.much(d) } else { 0.0 }; if a > 0.0 { o.l[o.n] = l.at(d); o.a[o.n] = a; o.who[o.n] = i as u8; o.n += 1; } } o
    }
    /// How far outside every lane a point is
    fn out(&self, r: &Row, x: f32) -> f32 { let mut s = 0.0; for k in 0..r.n { let e = ((x - r.l[k][0]).abs() - r.l[k][1]).max(0.0) + 1.0; s += r.a[k] / (e * e * e * e); } (1.0 / s.sqrt().sqrt() - 1.0).max(0.0) }
    /// `fine` 0 leaves out everything smaller than about 40 m, for distant shadows.
    fn shape(&self, r: &Row, x: f32, fine: bool) -> f32 {
        let (z, d, s) = (r.z, r.d, self.seed); let (mut sum, mut all, mut base, mut bank, mut pipe) = (0.0, 0.0, 0.0, 0.0, 0.0);
        for k in 0..r.n {
            let q = &r.l[k]; let u = (x - q[0]).abs(); let e = (u - q[1]).max(0.0); let g = e + 1.0; sum += r.a[k] / (g * g * g * g); let c = e * e + 9.0; let w = r.a[k] / (c * c); all += w; base += w * q[2]; bank += w * q[3];
            if self.lanes[r.who[k] as usize].way == Way::Pipe { let v = (u - 3.6).max(0.0) / 6.2; pipe = 5.4 * (1.0 - (1.0 - (v * v).min(0.94)).sqrt()) / 0.755 * smooth(0.45, 0.95, r.a[k]) * smooth(0.0, 90.0, (d - self.lanes[r.who[k] as usize].d0 - 100.0).min(self.lanes[r.who[k] as usize].d1 - 100.0 - d)) * (1.0 - smooth(4.0, 16.0, e)); }
        }
        let e = (1.0 / sum.sqrt().sqrt() - 1.0).max(0.0); let bank = bank / all; let l = self.land; let far = smooth(l.near, l.near + 320.0, e); let past = d - self.len;
        let calm = match l.ahead { Ahead::Sea => 1.0 - smooth(40.0, 260.0, past), Ahead::Plain => 1.0 - 0.97 * smooth(30.0, 900.0, past), _ => 1.0 };
        // On a shoulder, one side climbs and the other falls
        let (up, down) = if l.one { let s = self.hand * (x - r.l[0][0]) / 140.0; (1.7 * (1.0 - smooth(-0.5, 0.5, s)), smooth(-0.5, 0.5, s)) } else { (1.0, 1.0) }; let away = r.away * down;
        // Sand and ash lie in long smooth shapes; rock and ice stand up in ridges.
        let sharp = if far <= 0.0 { 0.0 } else if l.peaks == Peaks::Mesas { let q = noise(x / 560.0 / l.size, z / 560.0 / l.size, s ^ 1) + 0.10 * noise(x / 90.0, z / 90.0, s ^ 2); 120.0 * smooth(-0.12, 0.03, q) + 95.0 * smooth(0.22, 0.35, q) + 14.0 * q - 40.0 }
            else if self.earth == Earth::Sand { let q = 1.0 - (noise(x / 520.0, z / 760.0, s ^ 1) * 0.9).abs(); 128.0 * q * q - 60.0 + 20.0 * ridge(x / 260.0, z / 400.0, s ^ 2) } else { match l.peaks {
                Peaks::Hills => 78.0 * noise(x / 560.0, z / 560.0, s ^ 1) + 26.0 * noise(x / 190.0, z / 190.0, s ^ 2) + 12.0,
                Peaks::Spires => { let q = ridge(x / 420.0, z / 420.0, s ^ 1) * ridge(x / 300.0, z / 340.0, s ^ 2); 330.0 * smooth(0.50, 1.0, q) + 60.0 * q - 20.0 }
                _ => 150.0 * ridge(x / 640.0 / l.size, z / 640.0 / l.size, s ^ 1) - 60.0 + 46.0 * ridge(x / 210.0, z / 210.0, s ^ 2) } };
        let sharp = sharp * l.high;
        let valley = e * e / (e + 150.0) * l.rise * up * (1.0 - 0.75 * smooth(500.0, 1900.0, e)); let gone = e * e / (e + 16.0);
        let mut h = base / all - r.floor + (valley * (1.0 - away) - away * l.fall * (1.0 - (-gone / 190.0).exp())) * calm + far * sharp * calm * (1.0 + 0.5 * away) + pipe;
        // What stands ahead
        if past > 200.0 { match l.ahead {
            Ahead::Plain => { let q = smooth(1900.0, 3600.0, past); if q > 0.0 { h += q * (260.0 * ridge(x / 900.0, z / 900.0, s ^ 8) + 40.0); } }
            Ahead::Wall => { let q = smooth(450.0, 2500.0, past); if q > 0.0 { h += q * (self.high * 0.42 + 190.0) * (0.55 + 0.75 * ridge(x / 760.0, z / 760.0, s ^ 8)); } }
            Ahead::Peak => { let (a, b) = (x - r.l[0][0] - self.hand * 420.0, past - 2150.0); let q = 1.0 - (a * a + b * b).sqrt() / 1700.0; if q > 0.0 { h += (self.high * 0.80 + 640.0) * q * q.sqrt() * (0.88 + 0.12 * (3.0 * b.atan2(a) + 1.1).cos()) + 130.0 * q * (1.0 - q) * ridge(x / 300.0, z / 300.0, s ^ 8) * 2.0; } }
            _ => {} } }
        // Walls: curved at the foot, broken along the top
        if bank > 0.0 { let k = if bank > 12.0 { 11.0 + bank * 0.42 } else { 14.0 }; let q = smooth(-0.35, 1.0, e * e / (e + 3.0) / k); let lift = (q - 0.156).max(0.0) / 0.844; h += bank * lift * if fine && bank > 12.0 { 1.0 + 0.30 * noise(x / 37.0, z / 37.0, s ^ 6) } else { 1.0 }; }
        // Benches cut into the sides
        if self.face == Quarry && e > 4.0 { let t = (e - 4.0) / 17.0; h += 6.5 * (t.floor() + smooth(0.72, 1.0, t.fract())).min(12.0) - 0.3 * valley; }
        let low = if self.face == Quarry || pipe > 0.0 { 0.35 } else { 1.0 }; h += (1.0 + 4.0 * far * calm) * 2.0 * low * noise(x / 64.0, z / 64.0, s ^ 3);
        if fine { let k = if self.earth == Earth::Sand { 0.45 } else { 1.0 }; h += (0.5 * low + 1.6 * far * k * calm) * noise(x / 19.0, z / 19.0, s ^ 4) + (0.10 * low + 0.5 * far * k * calm) * noise(x / 6.3, z / 6.3, s ^ 5); }
        if let Some(p) = &self.pool { let q = self.pool_at(p, x, d); if q > 0.0 { h += (p.y - h) * q; } }
        for g in &self.gaps { let q = self.split(g, x, d); if q > 0.0 { h -= g.deep * q; } }
        h
    }
    /// 1 on the water or ice
    fn pool_at(&self, p: &Pool, x: f32, d: f32) -> f32 { let (a, b) = ((x - p.x) / p.rx, (d - p.d) / p.rd); let r = a * a + b * b; if r > 1.7 { 0.0 } else { 1.0 - smooth(0.92, 1.18, r.sqrt() + 0.05 * noise(x / 40.0, d / 40.0, self.seed ^ 41)) } }
    fn split(&self, g: &Gap, x: f32, d: f32) -> f32 { let c = (d - g.d - g.skew * (x - g.x)).abs(); if c > g.half + 6.0 { return 0.0; } let off = (x - g.x).abs(); let half = g.half * (1.0 - smooth(38.0, 74.0, off)); let c = c + 1.1 * noise(x / 9.0, g.d, self.seed ^ 43).abs(); if half < 0.2 { 0.0 } else { 1.0 - smooth(half * 0.80, half * 1.12, c) } }
    /// Over the open part of a crevasse
    pub fn gaping(&self, x: f32, d: f32) -> bool { self.gaps.iter().any(|g| self.split(g, x, d) > 0.02) }
    /// How far down in a crevasse a point is, and where it ends
    pub fn fallen(&self, p: V3) -> Option<f32> { for g in &self.gaps { let q = self.split(g, p.x, -p.z); if q > 0.3 && p.y < self.shape(&self.row(p.z), p.x, false) + g.deep * q - 3.0 { return Some(g.d + g.skew * (p.x - g.x) + g.half + 2.5); } } None }
    /// A place to stop: 1 at its heart
    pub fn rest(&self, x: f32, d: f32) -> f32 { let mut o = 0f32; for l in &self.lanes { if l.way == Way::Rest && l.has(d) { let q = l.at(d); o = o.max((1.0 - smooth(45.0, 85.0, (d - l.mark).abs())) * (1.0 - smooth(4.0, 16.0, (x - q[0]).abs() - q[1]))); } } o }
    pub fn height(&self, x: f32, z: f32) -> f32 { self.shape(&self.row(z), x, true) + self.bump(x, z).0 }
    /// What has been built here: height, and its slope along x and z
    fn bump(&self, x: f32, z: f32) -> (f32, f32, f32) {
        let mut out = (0.0, 0.0, 0.0);
        for &(what, i) in self.close(z) { if what != 0 { continue; } let k = &self.kickers[i as usize]; let (px, pz) = (x - k.x, z - k.z); let s = px * k.dx + pz * k.dz; if s < 0.0 || s > k.len { continue; }
            let l = (-px * k.dz + pz * k.dx).abs(); let side = 1.0 - smooth(k.w, k.w + 0.8, l); let q = s / k.len; let h = k.h * q * q * side; if h > out.0 { let g = 2.0 * k.h * q / k.len * side; out = (h, g * k.dx, g * k.dz); } }
        out
    }
    /// The ramp under a point
    pub fn ramp(&self, x: f32, z: f32) -> Option<usize> { self.close(z).iter().filter(|q| q.0 == 0).map(|q| q.1 as usize).find(|&i| { let k = &self.kickers[i]; let (px, pz) = (x - k.x, z - k.z); let s = px * k.dx + pz * k.dz; s > 0.0 && s < k.len + 0.6 && (-px * k.dz + pz * k.dx).abs() < k.w + 0.8 }) }
    /// Height and the direction straight out of the ground
    pub fn ground(&self, x: f32, z: f32) -> (f32, V3) {
        let r = 0.45; let (h, gx, gz) = self.bump(x, z); let (a, b, c) = (self.row(z), self.row(z - r), self.row(z + r));
        (self.shape(&a, x, true) + h, v3(self.shape(&a, x - r, true) - self.shape(&a, x + r, true) - 2.0 * r * gx, 2.0 * r, self.shape(&b, x, true) - self.shape(&c, x, true) - 2.0 * r * gz).unit())
    }
    /// The ground, or a roof or anything else that can be ridden over, if `p` is on or above it
    pub fn floor(&self, p: V3) -> (f32, V3) { if let Some((_, h, n)) = self.over(p) { return (h, n); } self.ground(p.x, p.z) }
    pub fn floor_height(&self, p: V3) -> f32 { self.over(p).map_or_else(|| self.height(p.x, p.z), |o| o.1) }
    fn over(&self, p: V3) -> Option<(usize, f32, V3)> { let mut best: Option<(usize, f32, V3)> = None; for (i, t) in self.things_near(p.z) { if !t.top { continue; } let (a, b) = t.local(p.x, p.z); if a.abs() > t.w || b.abs() > t.l { continue; } let y = t.y + t.h + t.tilt * b; if p.y > y - 0.75 && best.map_or(true, |o| y > o.1) { best = Some((i, y, v3(-t.tilt * t.dx, 1.0, -t.tilt * t.dz).unit())); } } best.filter(|o| o.1 > self.height(p.x, p.z)) }
    pub fn on_roof(&self, p: V3) -> bool { self.over(p).map_or(false, |o| p.y < o.1 + 0.3) }
    /// A solid thing to run into: how far, and which way it lies
    pub fn wall(&self, p: V3) -> Option<(f32, V3)> {
        let mut best: Option<(f32, V3)> = None;
        for (_, t) in self.things_near(p.z) { if !t.kind.solid() || p.y > t.y + t.h + if t.top { t.tilt * t.local(p.x, p.z).1 - 0.7 } else { 0.0 } { continue; } let (a, b) = t.local(p.x, p.z); let (u, v) = (a.abs() - t.w, b.abs() - t.l); let side = v3(-t.dz, 0.0, t.dx) * -a.signum(); let end = v3(t.dx, 0.0, t.dz) * -b.signum();
            let (r, to) = if u > 0.0 && v > 0.0 { ((u * u + v * v).sqrt(), (side * u + end * v).unit()) } else if u > v { (u, side) } else { (v, end) }; if best.map_or(true, |o| r < o.0) { best = Some((r, to)); } }
        best
    }
    /// 1 on snow, 0 on bare ground, blending over the last of it
    pub fn snow(&self, x: f32, z: f32) -> f32 {
        if self.line > self.len { return 1.0; } if self.line < 0.0 { return 0.0; }
        let off = (x - self.centre(-z)).abs(); 1.0 - smooth(-70.0, 70.0, -z - self.line + 90.0 * noise(x / 75.0, z / 75.0, self.seed ^ 31) + 30.0 * noise(x / 17.0, z / 17.0, self.seed ^ 32) - (off - 150.0).clamp(0.0, 400.0) * 0.35)
    }
    /// On the lake: 1. Frozen where there is snow, water where there is none.
    pub fn wet(&self, x: f32, z: f32) -> f32 { self.pool.as_ref().map_or(0.0, |p| self.pool_at(p, x, -z)) }
    /// Grip and rolling resistance, as a share of weight. Off the snow there are wheels.
    pub fn feel(&self, x: f32, z: f32) -> (f32, f32) {
        let (g, d) = match self.earth { Earth::Green => (1.04, 0.030), Earth::Sand => (0.94, 0.042), Earth::Ash => (0.97, 0.036) };
        let w = self.snow(x, z); let off = smooth(2.0, 14.0, self.nearest(x, -z).1); let ice = self.wet(x, z);
        let (g, d) = (g + (1.0 - g) * w, d + (0.035 + 0.02 * off - d) * w); (g * (1.0 - 0.35 * ice * w), d + (if w > 0.5 { 0.008 } else { 0.060 } - d) * ice)
    }
    /// How much of the sun a point sees past the surrounding ground
    fn lit(&self, x: f32, y: f32, z: f32, sun: V3) -> f32 {
        if sun.y <= 0.005 { return 0.0; }
        let (mut t, mut open) = (14.0f32, 1.0f32);
        for _ in 0..12 { let gap = y + 3.0 + sun.y * t - self.shape(&self.row(z + sun.z * t), x + sun.x * t, false); open = open.min(0.5 + gap / (0.045 * t)); if open <= 0.0 { return 0.0; } t *= 1.55; }
        open.clamp(0.0, 1.0)
    }
    /// A square of `N`+1 by `N`+1 points for drawing. Ramps are left out; they are drawn on their own.
    pub fn tile(&self, x0: f32, z0: f32, size: f32, sun: V3, out: &mut [Point]) {
        const M: usize = N + 3; let step = size / N as f32; let mut h = [0f32; M * M];
        for j in 0..M { let r = self.row(z0 + (j as f32 - 1.0) * step); for i in 0..M { h[j * M + i] = self.shape(&r, x0 + (i as f32 - 1.0) * step, true); } }
        const Q: usize = N / 4 + 1; let mut l = [0f32; Q * Q];
        for j in 0..Q { for i in 0..Q { l[j * Q + i] = self.lit(x0 + (i * 4) as f32 * step, h[(j * 4 + 1) * M + i * 4 + 1], z0 + (j * 4) as f32 * step, sun); } }
        for j in 0..=N { let row = self.row(z0 + j as f32 * step); for i in 0..=N {
            let g = |a: usize, b: usize| h[(b + 1) * M + a + 1]; let y = g(i, j);
            let coarse = match (i & 1, j & 1) { (0, 0) => y, (1, 0) => 0.5 * (g(i - 1, j) + g(i + 1, j)), (0, _) => 0.5 * (g(i, j - 1) + g(i, j + 1)), _ => 0.5 * (g(i - 1, j + 1) + g(i + 1, j - 1)) };
            let c = (j + 1) * M + i + 1; let n = v3(h[c - 1] - h[c + 1], 2.0 * step, h[c - M] - h[c + M]).unit();
            let (a, b) = ((i / 4).min(Q - 2), (j / 4).min(Q - 2)); let (fx, fy) = (i as f32 / 4.0 - a as f32, j as f32 / 4.0 - b as f32);
            let s = (l[b * Q + a] * (1.0 - fx) + l[b * Q + a + 1] * fx) * (1.0 - fy) + (l[(b + 1) * Q + a] * (1.0 - fx) + l[(b + 1) * Q + a + 1] * fx) * fy;
            let (x, z) = (x0 + i as f32 * step, z0 + j as f32 * step); let mut piste = 0f32; for k in 0..row.n { let q = &row.l[k]; piste = piste.max(row.a[k] * self.combed(row.who[k] as usize) * (1.0 - smooth(0.75, 1.25, ((x - q[0]) / q[1]).abs()))); }
            let s = if (0..row.n).any(|k| (x - row.l[k][0]).abs() < row.l[k][1] + 2.0 && self.lanes[row.who[k] as usize].covered(row.d)) { 0.0 } else { s };
            out[j * (N + 1) + i] = Point { y, coarse, nx: n.x, nz: n.z, sun: s, piste, snow: self.snow(x, z), ice: self.wet(x, z) };
        } }
    }
    /// How groomed a lane is
    fn combed(&self, i: usize) -> f32 { match self.lanes[i].way { Way::Main => match self.face { Ridge | Chute | Glacier | Canyon => 0.25, _ => 1.0 }, Way::Pipe | Way::Rails | Way::Rest | Way::Alley | Way::Roofs => 1.0, _ => 0.15 } }
    /// What stands in this 9 m cell, if anything
    pub fn tree(&self, i: i32, j: i32) -> Option<Tree> {
        let s = self.seed ^ 0x7EE5; let luck = cell(i, j, s ^ 3); if luck > 0.92 { return None; } let (x, z) = ((i as f32 + 0.15 + 0.7 * cell(i, j, s)) * TREE, (j as f32 + 0.15 + 0.7 * cell(i, j, s ^ 9)) * TREE); let d = -z;
        if d < 90.0 { return None; } let t = d / self.len; if self.face == Bay && d > self.len + 40.0 { return None; }
        // How high up things grow differs from place to place
        let (much, clear) = match self.face { Summit => (smooth(0.34, 0.56, t), 1.5), Ridge => (smooth(0.72, 0.88, t), 3.0), Chute => (smooth(0.60, 0.70, t), 2.0), Cliffs => (0.75, 2.0), Glacier => (0.10, 6.0), Forest => (1.25, 0.8), Canyon => (0.45, 40.0), Quarry => (0.9, 75.0), Park => (0.7, 5.0), Village => (0.6, 24.0), Lake | Bay => (1.0, 1.5) };
        let row = self.row(z); let e = self.out(&row, x); let clump = noise(x / 88.0, z / 88.0, s ^ 5) * 0.8 + 0.12; let mut odds = smooth(clear, clear + 16.0, e) * (clump + 0.35 + if self.face == Forest { 0.25 } else { 0.0 }).clamp(0.0, 0.92) * self.plants * much; let mut glade = false;
        for k in 0..row.n { let l = &self.lanes[row.who[k] as usize]; if l.way != Way::Glade { continue; } let q = &row.l[k]; if (x - q[0]).abs() < q[1] + 6.0 { glade = true; odds = odds.max(if self.face == Glacier { 0.34 } else { 0.86 * self.plants.max(0.75) } * smooth(4.2, 7.5, (x - self.path(d, row.who[k] as usize)).abs()) * smooth(60.0, 140.0, (d - l.d0).min(l.d1 - d))); } }
        let mut heap = false; for &(what, k) in self.close(z) { if what != 3 { continue; } let q = self.isles[k as usize]; let a = 1.0 - smooth(q[2] * 0.6, q[2], ((x - q[0]).powi(2) + (d - q[1]).powi(2)).sqrt()); if a > 0.0 { odds = odds.max(0.90 * a); glade = true; heap = much < 0.3; } }
        if luck > odds { return None; }
        // Not where someone rides, lands or lives
        if e < 14.0 || glade { for l in 0..row.n { let i = row.who[l] as usize; if (x - self.path(d, i)).abs() < if self.lanes[i].way == Way::Glade { 3.9 } else { 5.0 } { return None; } } for k in &self.kickers { let (px, pz) = (x - k.x, z - k.z); let a = px * k.dx + pz * k.dz; if a > -25.0 && a < 95.0 && (-px * k.dz + pz * k.dx).abs() < k.w + 7.0 + a.max(0.0) * 0.06 { return None; } } }
        if self.wet(x, z) > 0.0 { return None; } for (_, t) in self.things_near(z) { let (a, b) = t.local(x, z); if a.abs() < t.w + 3.0 && b.abs() < t.l + 3.0 { return None; } }
        let v = cell(i, j, s ^ 4);
        if self.face == Glacier { return Some(Tree { x, z, h: 2.0 + 5.5 * v * v, kind: if self.line > 0.0 { 3 } else { 2 } }); }
        if self.earth != Earth::Green || heap { return Some(Tree { x, z, h: if heap { 1.3 } else { 0.9 } + 2.6 * v * v, kind: 2 }); }
        let kind = if self.line < self.len && self.snow(x, z) < 0.35 + 0.3 * v { 1 } else { 0 };
        Some(Tree { x, z, h: (5.5 + 9.0 * v * (0.6 + 0.4 * smooth(200.0, 1500.0, d))) * if self.face == Forest { 1.45 } else { 1.0 }, kind })
    }
    /// The nearest thing to run into: how far, and which way it lies
    pub fn obstacle(&self, p: V3) -> Option<(f32, V3, Tree)> {
        let (a, b) = ((p.x / TREE).floor() as i32, (p.z / TREE).floor() as i32); let mut best: Option<(f32, V3, Tree)> = None;
        for j in b - 1..=b + 1 { for i in a - 1..=a + 1 { if let Some(t) = self.tree(i, j) { let to = v3(t.x - p.x, 0.0, t.z - p.z); let r = to.len() - if t.kind >= 2 { t.h * 0.42 } else { 0.26 }; if best.as_ref().map_or(true, |x| r < x.0) { best = Some((r, to.unit(), t)); } } } }
        best
    }
}
impl Thing {
    /// Across and along
    #[inline] pub fn local(&self, x: f32, z: f32) -> (f32, f32) { let (px, pz) = (x - self.x, z - self.z); (-px * self.dz + pz * self.dx, px * self.dx + pz * self.dz) }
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
        assert_eq!(at(40.81, -74.2, Face::Summit), at(40.83, -74.21, Face::Summit)); assert_ne!(at(40.81, -74.2, Face::Summit), at(40.9, -74.2, Face::Summit)); assert_ne!(at(40.81, -74.2, Face::Summit), at(40.81, -74.2, Face::Cliffs));
    }
    #[test]
    fn the_way_down_goes_down() {
        for (la, lo) in places() { for f in FACES {
            let m = Mountain::at(&facts(la, lo), f); let mut d = 40.0; let (mut worst, mut flat) = (0f32, 0);
            while d < m.len - 350.0 { let g = (m.height(m.centre(d), -d) - m.height(m.centre(d + 20.0), -d - 20.0)) / 20.0; worst = worst.max(g); if g < 0.04 && m.pool.map_or(true, |p| (d - p.d).abs() > p.rd + 60.0) { flat += 1; } d += 20.0; }
            assert!(worst < 1.1 && flat < 6, "{la},{lo} {f:?}: {worst} {flat}");
        } }
    }
    #[test]
    fn every_height_is_a_number() { for (la, lo) in places() { for f in FACES { let m = Mountain::at(&facts(la, lo), f); for i in -30..30 { for j in -50..20 { let (x, z) = (i as f32 * 137.0, j as f32 * 97.0); assert!(m.height(x, z).is_finite() && m.snow(x, z).is_finite()); } } } } }
}
