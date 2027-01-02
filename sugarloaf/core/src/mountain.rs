//! Sugarloaf: one height for every point, used by both the physics and the picture. The ground, forest, trails and lifts are
//! measured (see data/bake.py). Ramps, rails, notes and people on it change each day.
use crate::math::*;
use std::cell::{Cell, RefCell};
use std::collections::HashMap;

#[derive(Clone, Copy, Debug)]
pub struct Kicker { pub x: f32, pub z: f32, pub dx: f32, pub dz: f32, pub len: f32, pub h: f32, pub w: f32, /// The rail it leads onto, or -1
    pub rail: i16 }
#[derive(Clone, Copy, Debug)]
pub struct Rail { pub a: V3, pub b: V3, pub log: bool }
/// Something standing on the mountain. `w` and `l` are half its size across and along `dx, dz`; `top` is whether it can be ridden over.
#[derive(Clone, Copy, Debug)]
pub struct Thing { pub kind: Kit, pub x: f32, pub y: f32, pub z: f32, pub dx: f32, pub dz: f32, pub w: f32, pub l: f32, pub h: f32, pub tilt: f32, pub v: f32, pub top: bool }
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Kit { House, Cabin, Logs, Person, Sitter, Fire, Table, Lamp, Flag, Dummy, Machine, Tent, Crate, Fence, Arch, Boat, Tower, Stall, Rack, Lights, Block, Hut, Scope,
    /// Someone sitting still, a flat stone to sit on (`h` 1 among others, 0 alone), and stones piled beside it
    Calm, Seat, Cairn,
    /// What holds up a lift, and a radio tower
    Pylon, Mast }
impl Kit { pub fn solid(self) -> bool { use Kit::*; matches!(self, House | Cabin | Logs | Machine | Tent | Crate | Boat | Tower | Stall | Block | Hut | Pylon | Mast) } }

/// Metres between the points of a trail
pub const STEP: f32 = 4.0;
/// A trail or a run: its middle and half width every four metres. `off`: how far to the right of the middle the day's line is.
#[derive(Clone, Debug, Default)]
pub struct Lane { pub t: Vec<[f32; 3]>, pub off: Vec<f32>, /// 0 green, 1 blue, 2 black, 3 double black
    pub rate: u8, /// Terrain park, by the size of what is in it
    pub park: u8, pub bumps: bool, pub glade: bool, pub back: bool }
impl Lane {
    pub fn len(&self) -> f32 { (self.t.len() - 1) as f32 * STEP }
    /// Smoothly between the points, and straight on past either end
    pub fn at(&self, d: f32) -> [f32; 3] {
        let n = self.t.len(); let end = self.len(); if d < 0.0 || d > end { let (a, b, over) = if d < 0.0 { (self.t[2.min(n - 1)], self.t[0], -d) } else { (self.t[n.saturating_sub(3)], self.t[n - 1], d - end) }; let g = v3(b[0] - a[0], 0.0, b[1] - a[1]).unit(); return [b[0] + g.x * over, b[1] + g.z * over, b[2]]; }
        let q = (d / STEP).min(n as f32 - 1.001); let i = q as usize; let f = q - i as f32; let (f2, f3) = (f * f, f * f * f); let k = [-0.5 * f + f2 - 0.5 * f3, 1.0 - 2.5 * f2 + 1.5 * f3, 0.5 * f + 2.0 * f2 - 1.5 * f3, -0.5 * f2 + 0.5 * f3];
        let p = |j: usize| self.t[j.min(n - 1)]; let c = [p(i.saturating_sub(1)), p(i), p(i + 1), p(i + 2)]; let mut o = [0.0; 3]; for (m, o) in o.iter_mut().enumerate() { *o = (0..4).map(|j| k[j] * c[j][m]).sum(); } o
    }
    /// The way the trail itself goes
    pub fn way(&self, d: f32) -> V3 { let (a, b) = (self.at(d - 3.0), self.at(d + 3.0)); v3(b[0] - a[0], 0.0, b[1] - a[1]).unit() }
    fn aside(&self, d: f32) -> f32 { if self.off.is_empty() { return 0.0; } let q = (d / STEP).clamp(0.0, self.off.len() as f32 - 1.001); let i = q as usize; self.off[i] + (self.off[i + 1] - self.off[i]) * (q - i as f32) }
    /// A point `u` metres to the right of the middle
    pub fn side(&self, d: f32, u: f32) -> V3 { let (q, w) = (self.at(d), self.way(d)); v3(q[0] - w.z * u, 0.0, q[1] + w.x * u) }
    /// The day's line
    pub fn spot(&self, d: f32) -> V3 { self.side(d, self.aside(d)) }
    pub fn toward(&self, d: f32) -> V3 { let g = self.spot(d + 3.0) - self.spot(d - 3.0); v3(g.x, 0.0, g.z).unit() }
    /// Nearest place on it, looking only at pieces `a..b`: distance squared, metres along, metres to the right. Goes on past the ends.
    pub fn project(&self, x: f32, z: f32, a: usize, b: usize) -> (f32, f32, f32) {
        let n = self.t.len() - 1; let mut best = (f32::MAX, 0.0, 0.0);
        for i in a..b.min(n) { let (p, q) = (self.t[i], self.t[i + 1]); let (dx, dz) = (q[0] - p[0], q[1] - p[1]); let l2 = (dx * dx + dz * dz).max(1e-6); let (px, pz) = (x - p[0], z - p[1]); let lo = if i == 0 { -30.0 } else { 0.0 }; let hi = if i + 1 == n { 31.0 } else { 1.0 }; let t = ((px * dx + pz * dz) / l2).clamp(lo, hi); let (ex, ez) = (px - dx * t, pz - dz * t); let e = ex * ex + ez * ez; if e < best.0 { best = (e, (i as f32 + t) * STEP, (-px * dz + pz * dx) / l2.sqrt()); } }
        best
    }
}
/// Where a point is among the trails: which one, metres along it, metres right of its middle, and metres outside it
#[derive(Clone, Copy, Debug)]
pub struct Near { pub lane: usize, pub d: f32, pub u: f32, pub out: f32 }

pub struct Lift { pub a: V3, pub b: V3, pub kind: u8, pub towers: Vec<[f32; 2]> }
/// A square grid of numbers: the first point, how far apart, how many a side
struct Grid<T> { x0: f32, z0: f32, step: f32, n: usize, v: Vec<T> }
impl<T: Copy> Grid<T> {
    fn cell(&self, x: f32, z: f32) -> (usize, usize, f32, f32) { let m = self.n as f32 - 1.001; let (u, w) = (((x - self.x0) / self.step).clamp(0.0, m), ((z - self.z0) / self.step).clamp(0.0, m)); (u as usize, w as usize, u.fract(), w.fract()) }
    /// Metres inside the edge
    fn within(&self, x: f32, z: f32) -> f32 { let s = (self.n - 1) as f32 * self.step; (x - self.x0).min(self.x0 + s - x).min(z - self.z0).min(self.z0 + s - z) }
}
impl Grid<f32> {
    /// Curved between the points, with no corners anywhere
    fn at(&self, x: f32, z: f32) -> f32 {
        let (i, j, u, w) = self.cell(x, z); let b = |t: f32| { let (r, t2, t3) = (1.0 - t, t * t, t * t * t); [r * r * r / 6.0, (3.0 * t3 - 6.0 * t2 + 4.0) / 6.0, (-3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0) / 6.0, t3 / 6.0] }; let (bx, bz) = (b(u), b(w)); let n = self.n - 1; let mut s = 0.0;
        for (q, bz) in bz.iter().enumerate() { let r = (j + q).saturating_sub(1).min(n) * self.n; let mut a = 0.0; for (p, bx) in bx.iter().enumerate() { a += bx * self.v[r + (i + p).saturating_sub(1).min(n)]; } s += bz * a; } s
    }
}
impl Grid<u8> {
    fn mix(&self, x: f32, z: f32, f: impl Fn(u8) -> f32) -> f32 { let (i, j, u, w) = self.cell(x, z); let k = j * self.n + i; let v = &self.v; let a = f(v[k]) * (1.0 - u) + f(v[k + 1]) * u; let b = f(v[k + self.n]) * (1.0 - u) + f(v[k + self.n + 1]) * u; a + (b - a) * w }
    fn nib(&self, x: f32, z: f32) -> (f32, f32) { (self.mix(x, z, |b| (b >> 4) as f32 / 15.0), self.mix(x, z, |b| (b & 15) as f32 / 15.0)) }
    /// Whether any corner here is this kind
    fn any(&self, x: f32, z: f32, c: u8) -> bool { let (i, j, ..) = self.cell(x, z); let k = j * self.n + i; [k, k + 1, k + self.n, k + self.n + 1].iter().any(|k| self.v[*k] == c) }
}
const PAVED: u8 = 1; const WATER: u8 = 2; const ROCK: u8 = 3; const BUILT: u8 = 4;
const CELL: f32 = 32.0;

/// Everything measured
pub struct World { h: [Grid<f32>; 3], wood: [Grid<u8>; 3], worn: Grid<u8>, class: Grid<u8>, pub trails: Vec<Lane>, pub runs: Vec<Vec<[f32; 3]>>, pub lifts: Vec<Lift>, across: usize, near: Vec<Vec<(u16, u16)>> }
impl World {
    /// From mountain.bin, whose layout is at the end of data/bake.py
    pub fn read(b: &[u8]) -> World {
        let mut at = 0; let mut next = || { let n = u32::from_le_bytes(b[at..at + 4].try_into().unwrap()) as usize; let s = &b[at + 4..at + 4 + n]; at += 4 + n + (4 - n % 4) % 4; s };
        let heights = |b: &[u8], n: usize| { let m = n * n; let mut q = vec![0u16; m]; for k in 0..m { let z = b[k] as u32 | (b[m + k] as u32) << 8; let r = (z >> 1) as i32 ^ -((z & 1) as i32); let (i, j) = (k % n, k / n); let g = match (i, j) { (0, 0) => 0, (_, 0) => q[k - 1] as i32, (0, _) => q[k - n] as i32, _ => q[k - 1] as i32 + q[k - n] as i32 - q[k - n - 1] as i32 }; q[k] = (g + r) as u16; } q.into_iter().map(|q| q as f32 * 0.05).collect::<Vec<f32>>() };
        const S: [(f32, f32, f32, usize); 3] = [(-2304.0, -5856.0, 3.0, 2208), (-9216.0, -9216.0, 16.0, 1153), (-34560.0, -34560.0, 64.0, 1081)]; fn grid<T>(k: usize, v: Vec<T>) -> Grid<T> { let s = S[k]; assert_eq!(v.len(), s.3 * s.3); Grid { x0: s.0, z0: s.1, step: s.2, n: s.3, v } }
        let core = grid(0, heights(next(), S[0].3)); let cw = grid(0, next().to_vec()); let worn = grid(0, next().to_vec()); let class = grid(0, next().to_vec()); let mid = grid(1, heights(next(), S[1].3)); let mw = grid(1, next().to_vec()); next(); let far = grid(2, heights(next(), S[2].3)); let fw = grid(2, next().to_vec()); next();
        struct Take<'a>(&'a [u8]); impl Take<'_> { fn four(&mut self) -> [u8; 4] { let (a, b) = self.0.split_at(4); self.0 = b; a.try_into().unwrap() } fn u(&mut self) -> usize { u32::from_le_bytes(self.four()) as usize } fn f(&mut self) -> f32 { f32::from_le_bytes(self.four()) } fn line(&mut self, n: usize) -> Vec<[f32; 3]> { (0..n).map(|_| [self.f(), self.f(), self.f()]).collect() } }
        let mut q = Take(next()); let count = q.u(); let trails: Vec<Lane> = (0..count).map(|_| { let n = q.u(); let r = q.u(); let (b, g, k) = (q.u(), q.u(), q.u()); Lane { t: q.line(n), off: vec![], rate: (r & 255) as u8, park: (r >> 8) as u8, bumps: b > 0, glade: g > 0, back: k > 0 } }).collect();
        let mut q = Take(next()); let count = q.u(); let runs = (0..count).map(|_| { let n = q.u(); q.line(n) }).collect();
        let mut w = World { h: [core, mid, far], wood: [cw, mw, fw], worn, class, trails, runs, lifts: vec![], across: (S[0].3 as f32 * S[0].2 / CELL) as usize + 1, near: vec![] };
        let mut q = Take(next()); for _ in 0..q.u() { let (ax, az, bx, bz) = (q.f(), q.f(), q.f(), q.f()); let kind = q.u() as u8; let n = q.u(); let towers = (0..n).map(|_| [q.f(), q.f()]).collect(); let p = |x, z| v3(x, w.land(x, z), z); let l = Lift { a: p(ax, az), b: p(bx, bz), kind, towers }; w.lifts.push(l); }
        w.near = vec![vec![]; w.across * w.across]; for (l, t) in w.trails.iter().enumerate() { for (i, p) in t.t[..t.t.len() - 1].iter().enumerate() { if let Some(k) = w.cell(p[0], p[1]) { w.near[k].push((l as u16, i as u16)); } } } w
    }
    fn cell(&self, x: f32, z: f32) -> Option<usize> { let (i, j) = ((x - self.h[0].x0) / CELL, (z - self.h[0].z0) / CELL); if i < 0.0 || j < 0.0 || i as usize >= self.across || j as usize >= self.across { None } else { Some(j as usize * self.across + i as usize) } }
    /// Height as measured
    pub fn land(&self, x: f32, z: f32) -> f32 {
        let (a, b) = (smooth(6.0, 110.0, self.h[0].within(x, z)), smooth(32.0, 500.0, self.h[1].within(x, z))); if a >= 1.0 { return self.h[0].at(x, z); }
        let mut h = if b < 1.0 { self.h[2].at(x, z) } else { 0.0 }; if b > 0.0 { h += (self.h[1].at(x, z) - h) * b; } if a > 0.0 { h += (self.h[0].at(x, z) - h) * a; } h
    }
    /// How wooded, and how much of that is evergreen
    pub fn wood(&self, x: f32, z: f32) -> (f32, f32) { let k = if self.h[0].within(x, z) > 3.0 { 0 } else if self.h[1].within(x, z) > 16.0 { 1 } else { 2 }; self.wood[k].nib(x, z) }
    pub fn grid(&self, k: usize) -> &[u8] { if k < 3 { &self.wood[k].v } else { &self.class.v } }
    fn is(&self, x: f32, z: f32, c: u8) -> f32 { if self.h[0].within(x, z) < 3.0 || !self.class.any(x, z, c) { 0.0 } else { self.class.mix(x, z, |b| (b == c) as u8 as f32) } }
    /// How groomed, and how bumped up into moguls
    fn worn(&self, x: f32, z: f32) -> (f32, f32) { if self.h[0].within(x, z) < 3.0 { (0.0, 0.0) } else { self.worn.nib(x, z) } }
    /// Trail nearest to a point
    pub fn nearest(&self, x: f32, z: f32) -> Near {
        let mut best = Near { lane: 0, d: 0.0, u: 0.0, out: 1e9 }; let (ci, cj) = (((x - self.h[0].x0) / CELL).floor() as i32, ((z - self.h[0].z0) / CELL).floor() as i32); let n = self.across as i32;
        let look = |i: i32, j: i32, best: &mut Near| { if i < 0 || j < 0 || i >= n || j >= n { return; } for &(l, k) in &self.near[(j * n + i) as usize] { let t = &self.trails[l as usize]; let (e, d, u) = t.project(x, z, k as usize, k as usize + 1); let out = e.sqrt() - t.t[k as usize][2]; if out < best.out { *best = Near { lane: l as usize + 1, d, u, out }; } } };
        for r in 0..=9i32 { for j in -r..=r { for i in -r..=r { if i.abs().max(j.abs()) == r { look(ci + i, cj + j, &mut best); } } } if r >= 1 && best.out < CELL * (r - 1) as f32 + 4.0 { break; } }
        if best.lane == 0 { for (l, t) in self.trails.iter().enumerate() { for i in (0..t.t.len()).step_by(4) { let p = t.t[i]; let out = (p[0] - x).hypot(p[1] - z) - p[2]; if out < best.out { best = Near { lane: l + 1, d: i as f32 * STEP, u: 0.0, out }; } } } } best
    }
}

/// What one corner of the picture needs to know. `ice` below nothing is bare rock.
#[derive(Clone, Copy, Default)]
#[repr(C)]
pub struct Point { pub y: f32, pub coarse: f32, pub nx: f32, pub nz: f32, pub sun: f32, pub piste: f32, pub snow: f32, pub ice: f32, /// Metres right of the middle of the nearest trail, and along it; a million where that isn't worked out.
    pub u: f32, pub d: f32 }
#[derive(Clone, Copy, Debug)]
pub struct Tree { pub x: f32, pub z: f32, pub h: f32, /// 0 spruce or fir, 1 birch or maple, 2 boulder
    pub kind: u8 }

/// The snow as it is today. Metres of new snow, and of what has come since the groomers were out; how hard and how wet it is, 0 to 1;
/// how much of it the wind has taken off open ground; and the wind itself, in metres a second. Nothing at all is an ordinary packed day.
#[derive(Clone, Copy, Debug, Default)]
pub struct Pack { pub fresh: f32, pub since: f32, pub hard: f32, pub wet: f32, pub blown: f32, pub wind: (f32, f32) }

/// Lane 0 is the run chosen, from the top of a lift to the bottom of one. The rest are the trails, in their own order.
pub struct Mountain { pub w: &'static World, pub seed: u32, pub run: usize, pub len: f32, pub lanes: Vec<Lane>, pub kickers: Vec<Kicker>, pub rails: Vec<Rail>, pub things: Vec<Thing>, near: Vec<Vec<(u8, u16)>>, wide: f32, pub pack: Cell<Pack>, trees: RefCell<HashMap<(i32, i32), Box<[Option<Tree>; 64]>>> }

impl Mountain {
    pub fn at(w: &'static World, run: usize) -> Mountain {
        let from = &w.trails[run]; let first = Lane { t: w.runs[run].clone(), rate: from.rate, park: from.park, bumps: from.bumps, glade: from.glade, back: from.back, off: vec![] }; let lanes: Vec<Lane> = std::iter::once(first).chain(w.trails.iter().cloned()).collect(); let wide = lanes[0].t.iter().map(|p| p[2]).fold(0.0, f32::max);
        Mountain { w, seed: 0x5106, run, len: lanes[0].len(), lanes, kickers: vec![], rails: vec![], things: vec![], near: vec![vec![]; w.across * w.across], wide, pack: Cell::default(), trees: RefCell::default() }
    }
    /// The day's line winds within each trail, and round whatever stands on it
    pub fn set_bends(&mut self, k: f32, l1: f32, p1: f32, l2: f32, p2: f32) {
        for i in 0..self.lanes.len() {
            let l = &self.lanes[i]; let (len, n) = (l.len(), l.t.len()); let mut off: Vec<f32> = (0..n).map(|j| { let d = j as f32 * STEP; let q = i as f32 * 1.7; l.t[j][2].min(34.0) * k * smooth(20.0, 110.0, d) * (1.0 - smooth(len - 110.0, len - 20.0, d)) * (0.72 * (d / l1 + p1 + q).sin() + 0.28 * (d / l2 + p2 + q).sin()) }).collect();
            // Lift towers and buildings: past them on the side there is more room
            if i == 0 { for _ in 0..6 { let mut push = vec![0f32; n]; for j in 0..n { let d = j as f32 * STEP; let p = l.side(d, off[j]); let half = l.t[j][2]; let mut away = |x: f32, z: f32, r: f32| { let u = l.project(x, z, j.saturating_sub(2), j + 3).2; let gap = off[j] - u; if (x - p.x).hypot(z - p.z) < r { let s = if u.abs() > 0.4 * half { -u.signum() } else if gap == 0.0 { 1.0 } else { gap.signum() }; push[j] += (u + s * r - off[j]) * 0.6; } };
                    for t in self.w.lifts.iter().flat_map(|q| q.towers.iter()) { away(t[0], t[1], 4.6); } for a in 0..8 { let (s, c) = (a as f32 * 0.785).sin_cos(); let (x, z) = (p.x + 4.0 * s, p.z + 4.0 * c); if self.w.is(x, z, BUILT) > 0.4 { away(x, z, 6.5); } } }
                for j in 0..n { off[j] += (0..7).map(|q| push[(j + q).saturating_sub(3).min(n - 1)] * [0.25, 0.6, 0.9, 1.0, 0.9, 0.6, 0.25][q]).fold(0.0, |a: f32, b| if b.abs() > a.abs() { b } else { a }); } } }
            self.lanes[i].off = off;
        }
    }
    pub fn path(&self, d: f32, lane: usize) -> V3 { self.lanes[lane].spot(d) }
    pub fn toward(&self, d: f32, lane: usize) -> V3 { self.lanes[lane].toward(d) }
    pub fn width(&self, d: f32, lane: usize) -> f32 { self.lanes[lane].at(d)[2] }
    /// Where a point is along the run chosen. `hint`: about how far along it was last known to be.
    pub fn along(&self, x: f32, z: f32, hint: Option<f32>) -> Near {
        let l = &self.lanes[0]; let n = l.t.len(); let (mut e, mut d, mut u) = match hint { Some(h) => { let i = (h / STEP).max(0.0) as usize; l.project(x, z, i.saturating_sub(12).min(n - 2), i + 14) } None => l.project(x, z, 0, n) };
        if hint.is_some() && e > (self.wide + 25.0).powi(2) { let q = l.project(x, z, 0, n); if q.0 < l.at(q.1)[2].powi(2) { (e, d, u) = q; } } Near { lane: 0, d, u, out: e.sqrt() - l.at(d)[2] }
    }
    /// The trail nearest to a point, preferring the run chosen
    pub fn nearest(&self, x: f32, z: f32) -> Near { let a = self.along(x, z, None); if a.out < 1.0 && a.d > -20.0 && a.d < self.len + 20.0 { a } else { let b = self.w.nearest(x, z); if a.out < b.out { a } else { b } } }
    /// Metres left before the closely measured ground ends
    pub fn edge(&self, x: f32, z: f32) -> f32 { self.w.h[0].within(x, z) }
    pub fn clear(&mut self) { self.kickers.clear(); self.rails.clear(); self.things.clear(); for n in self.near.iter_mut() { n.clear(); } self.trees.borrow_mut().clear(); }
    pub fn add_kicker(&mut self, k: Kicker) { let i = self.kickers.len() as u16; self.note_near(k.x + k.dx * k.len * 0.5, k.z + k.dz * k.len * 0.5, k.len * 0.5 + k.w + 1.0, 0, i); self.kickers.push(k); }
    pub fn add_rail(&mut self, r: Rail) { let i = self.rails.len() as u16; self.note_near((r.a.x + r.b.x) * 0.5, (r.a.z + r.b.z) * 0.5, (r.a - r.b).len() * 0.5, 1, i); self.rails.push(r); }
    pub fn add_thing(&mut self, t: Thing) { let i = self.things.len() as u16; self.note_near(t.x, t.z, t.w.max(t.l) + 1.0, 2, i); self.things.push(t); }
    fn note_near(&mut self, x: f32, z: f32, r: f32, what: u8, i: u16) { let r = r + 4.0; let (n, x0, z0) = (self.w.across as i32, self.w.h[0].x0, self.w.h[0].z0); let c = |v: f32| (v / CELL).floor() as i32; for b in c(z - r - z0)..=c(z + r - z0) { for a in c(x - r - x0)..=c(x + r - x0) { if a >= 0 && b >= 0 && a < n && b < n { self.near[(b * n + a) as usize].push((what, i)); } } } }
    fn close(&self, x: f32, z: f32) -> &[(u8, u16)] { self.w.cell(x, z).map_or(&[], |k| &self.near[k]) }
    pub fn rails_near(&self, p: V3) -> impl Iterator<Item = usize> + '_ { self.close(p.x, p.z).iter().filter(|x| x.0 == 1).map(|x| x.1 as usize) }
    pub fn things_near(&self, p: V3) -> impl Iterator<Item = (usize, &Thing)> + '_ { self.close(p.x, p.z).iter().filter(|x| x.0 == 2).map(|x| (x.1 as usize, &self.things[x.1 as usize])) }

    /// `step`: metres between the points wanted, so nothing finer than that is worked out
    fn shape(&self, x: f32, z: f32, step: f32) -> f32 {
        let w = self.w; let mut h = w.land(x, z); if step > 7.0 { return h; } let (groom, bumps) = w.worn(x, z); let s = self.seed; let rough = 1.0 - groom;
        h += 0.05 * noise(x / 23.0, z / 23.0, s ^ 4); if rough > 0.02 { h += rough * (0.16 * noise(x / 13.0, z / 13.0, s ^ 5) + 0.05 * noise(x / 4.7, z / 4.7, s ^ 6)); } if bumps > 0.03 { h += bumps * mogul(x, z, s); } h
    }
    pub fn height(&self, x: f32, z: f32) -> f32 { self.shape(x, z, 0.0) + self.bump(x, z).0 }
    /// What has been built here: height, and its slope along x and z
    fn bump(&self, x: f32, z: f32) -> (f32, f32, f32) {
        let mut out = (0.0, 0.0, 0.0);
        for &(what, i) in self.close(x, z) { if what != 0 { continue; } let k = &self.kickers[i as usize]; let (px, pz) = (x - k.x, z - k.z); let s = px * k.dx + pz * k.dz; if s < 0.0 || s > k.len { continue; }
            let l = (-px * k.dz + pz * k.dx).abs(); let side = 1.0 - smooth(k.w, k.w + 0.8, l); let q = s / k.len; let h = k.h * q * q * side; if h > out.0 { let g = 2.0 * k.h * q / k.len * side; out = (h, g * k.dx, g * k.dz); } }
        out
    }
    /// The ramp under a point
    pub fn ramp(&self, x: f32, z: f32) -> Option<usize> { self.close(x, z).iter().filter(|q| q.0 == 0).map(|q| q.1 as usize).find(|&i| { let k = &self.kickers[i]; let (px, pz) = (x - k.x, z - k.z); let s = px * k.dx + pz * k.dz; s > 0.0 && s < k.len + 0.6 && (-px * k.dz + pz * k.dx).abs() < k.w + 0.8 }) }
    /// Height and the direction straight out of the ground
    pub fn ground(&self, x: f32, z: f32) -> (f32, V3) {
        let r = 0.45; let (h, gx, gz) = self.bump(x, z); let s = |x: f32, z: f32| self.shape(x, z, 0.0);
        (s(x, z) + h, v3(s(x - r, z) - s(x + r, z) - 2.0 * r * gx, 2.0 * r, s(x, z - r) - s(x, z + r) - 2.0 * r * gz).unit())
    }
    /// The way straight down, over the length of a turn rather than a bump, and how steep it is
    pub fn fall(&self, x: f32, z: f32) -> (V3, f32) { let r = 6.0; let l = |x, z| self.w.land(x, z); let g = v3(l(x - r, z) - l(x + r, z), 0.0, l(x, z - r) - l(x, z + r)) * (0.5 / r); let k = g.len(); (if k > 1e-4 { g * (1.0 / k) } else { v3(0.0, 0.0, -1.0) }, k) }
    /// The ground, or a roof or anything else that can be ridden over, if `p` is on or above it
    pub fn floor(&self, p: V3) -> (f32, V3) { if let Some((_, h, n)) = self.over(p) { return (h, n); } self.ground(p.x, p.z) }
    pub fn floor_height(&self, p: V3) -> f32 { self.over(p).map_or_else(|| self.height(p.x, p.z), |o| o.1) }
    fn over(&self, p: V3) -> Option<(usize, f32, V3)> { let mut best: Option<(usize, f32, V3)> = None; for (i, t) in self.things_near(p) { if !t.top { continue; } let (a, b) = t.local(p.x, p.z); if a.abs() > t.w || b.abs() > t.l { continue; } let y = t.y + t.h + t.tilt * b; if p.y > y - 0.75 && best.map_or(true, |o| y > o.1) { best = Some((i, y, v3(-t.tilt * t.dx, 1.0, -t.tilt * t.dz).unit())); } } best.filter(|o| o.1 > self.height(p.x, p.z)) }
    /// A solid thing to run into: how far, and which way it lies
    pub fn wall(&self, p: V3) -> Option<(f32, V3)> {
        let mut best: Option<(f32, V3)> = None;
        for (_, t) in self.things_near(p) { if !t.kind.solid() || p.y > t.y + t.h + if t.top { t.tilt * t.local(p.x, p.z).1 - 0.7 } else { 0.0 } { continue; } let (a, b) = t.local(p.x, p.z); let (u, v) = (a.abs() - t.w, b.abs() - t.l); let side = v3(-t.dz, 0.0, t.dx) * -a.signum(); let end = v3(t.dx, 0.0, t.dz) * -b.signum();
            let (r, to) = if u > 0.0 && v > 0.0 { ((u * u + v * v).sqrt(), (side * u + end * v).unit()) } else if u > v { (u, side) } else { (v, end) }; if best.map_or(true, |o| r < o.0) { best = Some((r, to)); } }
        // The real buildings, from where the ground is covered by one
        let b = self.w.is(p.x, p.z, BUILT); if b > 0.05 && p.y < self.w.land(p.x, p.z) + 7.0 { let f = |x, z| self.w.is(x, z, BUILT); let r = 2.2; let g = v3(f(p.x + r, p.z) - f(p.x - r, p.z), 0.0, f(p.x, p.z + r) - f(p.x, p.z - r)); if g.len() > 0.02 { let gap = (0.5 - b) * 3.0; if best.map_or(true, |o| gap < o.0) { best = Some((gap, g.unit())); } } }
        best
    }
    /// A place to stop: 1 at the bottom of a lift
    pub fn rest(&self, x: f32, z: f32) -> f32 { self.w.lifts.iter().map(|l| 1.0 - smooth(22.0, 48.0, (l.a.x - x).hypot(l.a.z - z))).fold(0.0, f32::max) }
    /// 1 on snow, 0 on a cleared road
    pub fn snow(&self, x: f32, z: f32) -> f32 { 1.0 - self.w.is(x, z, PAVED) * (1.0 - self.w.worn(x, z).0) }
    /// On a pond, always frozen
    pub fn wet(&self, x: f32, z: f32) -> f32 { self.w.is(x, z, WATER) }
    /// How wooded
    pub fn wood(&self, x: f32, z: f32) -> f32 { self.w.wood(x, z).0 }
    pub fn built(&self, x: f32, z: f32) -> f32 { self.w.is(x, z, BUILT) }
    /// Grip and rolling resistance, as a share of weight. `out`: metres outside every trail.
    pub fn feel(&self, x: f32, z: f32, out: f32) -> (f32, f32) { let ice = self.wet(x, z); let w = self.snow(x, z); let off = smooth(2.0, 14.0, out); let d = 0.035 + 0.02 * off + 0.16 * (1.0 - w); (1.0 - 0.35 * ice, d + (0.008 - d) * ice) }
    /// How open to the wind: 0 among trees and low down, 1 on the snowfields
    pub fn bare(&self, x: f32, z: f32) -> f32 { smooth(900.0, 1150.0, self.w.land(x, z)) * (1.0 - smooth(0.05, 0.5, self.wood(x, z))) }
    /// Metres of loose snow to sink into. There is always some in the woods; on a groomed trail only what has fallen since.
    pub fn deep(&self, x: f32, z: f32, out: f32) -> f32 {
        let s = self.pack.get(); let groom = self.w.worn(x, z).0; let off = smooth(0.5, 8.0, out); let old = 0.15 * (1.0 - s.hard) * (1.0 - 0.8 * s.wet);
        let d = (s.fresh + old) * off + (1.0 - off) * (s.fresh * (1.0 - groom) + s.since * groom); (d * (1.0 - 0.75 * s.blown * self.bare(x, z)) * self.snow(x, z) * (1.0 - self.wet(x, z))).clamp(0.0, 0.6)
    }
    /// How bumped up into moguls, and how near the top of one this is, 0 to 1
    pub fn bumps(&self, x: f32, z: f32) -> (f32, f32) { let b = self.w.worn(x, z).1; if b < 0.03 { (0.0, 0.0) } else { (b, ((mogul(x, z, self.seed) + 0.12) / 0.34).clamp(0.0, 1.0)) } }
    /// How much of the sun a point sees past the surrounding ground
    fn lit(&self, x: f32, y: f32, z: f32, sun: V3) -> f32 {
        if sun.y <= 0.005 { return 0.0; }
        let (mut t, mut open) = (14.0f32, 1.0f32);
        for _ in 0..13 { let gap = y + 3.0 + sun.y * t - self.w.land(x + sun.x * t, z + sun.z * t); open = open.min(0.5 + gap / (0.045 * t)); if open <= 0.0 { return 0.0; } t *= 1.55; }
        open.clamp(0.0, 1.0)
    }
    /// A square of `N`+1 by `N`+1 points for drawing. Ramps are left out; they are drawn on their own.
    pub fn tile(&self, x0: f32, z0: f32, size: f32, sun: V3, out: &mut [Point]) {
        const M: usize = N + 3; let step = size / N as f32; let mut h = [0f32; M * M];
        for j in 0..M { for i in 0..M { h[j * M + i] = self.shape(x0 + (i as f32 - 1.0) * step, z0 + (j as f32 - 1.0) * step, step); } }
        const Q: usize = N / 4 + 1; let mut l = [0f32; Q * Q];
        for j in 0..Q { for i in 0..Q { l[j * Q + i] = self.lit(x0 + (i * 4) as f32 * step, h[(j * 4 + 1) * M + i * 4 + 1], z0 + (j * 4) as f32 * step, sun); } }
        for j in 0..=N { for i in 0..=N {
            let g = |a: usize, b: usize| h[(b + 1) * M + a + 1]; let y = g(i, j);
            let coarse = match (i & 1, j & 1) { (0, 0) => y, (1, 0) => 0.5 * (g(i - 1, j) + g(i + 1, j)), (0, _) => 0.5 * (g(i, j - 1) + g(i, j + 1)), _ => 0.5 * (g(i - 1, j + 1) + g(i + 1, j - 1)) };
            let c = (j + 1) * M + i + 1; let n = v3(h[c - 1] - h[c + 1], 2.0 * step, h[c - M] - h[c + M]).unit();
            let (a, b) = ((i / 4).min(Q - 2), (j / 4).min(Q - 2)); let (fx, fy) = (i as f32 / 4.0 - a as f32, j as f32 / 4.0 - b as f32);
            let s = (l[b * Q + a] * (1.0 - fx) + l[b * Q + a + 1] * fx) * (1.0 - fy) + (l[(b + 1) * Q + a] * (1.0 - fx) + l[(b + 1) * Q + a + 1] * fx) * fy;
            let (x, z) = (x0 + i as f32 * step, z0 + j as f32 * step); out[j * (N + 1) + i] = Point { y, coarse, nx: n.x, nz: n.z, sun: s, piste: self.w.worn(x, z).0, snow: self.snow(x, z), ice: self.wet(x, z) - self.w.is(x, z, ROCK), u: 1e6, d: 0.0 };
        } }
        if step < 2.5 && out.iter().any(|p| p.piste > 0.05) { for (k, p) in out.iter_mut().enumerate() { let q = self.w.nearest(x0 + (k % (N + 1)) as f32 * step, z0 + (k / (N + 1)) as f32 * step); (p.u, p.d) = (q.u, q.d); } }
    }
    /// What stands in this cell, if anything
    /// Grows up to `most` of the blocks of trees still missing within `r`, and says how many it grew
    pub fn sow(&self, x: f32, z: f32, r: f32, most: i32) -> i32 { let (a, b, k) = ((x / TREE) as i32, (z / TREE) as i32, (r / TREE) as i32); let mut n = 0; for j in (b - k) >> 3..=(b + k) >> 3 { for i in (a - k) >> 3..=(a + k) >> 3 { if n >= most { return n; } if !self.trees.borrow().contains_key(&(i, j)) { self.tree(i * 8, j * 8); n += 1; } } } n }
    pub fn tree(&self, i: i32, j: i32) -> Option<Tree> { let k = (i >> 3, j >> 3); let at = ((j & 7) * 8 + (i & 7)) as usize; if let Some(c) = self.trees.borrow().get(&k) { return c[at]; } let mut c = Box::new([None; 64]); for q in 0..64 { c[q as usize] = self.grow(k.0 * 8 + (q & 7), k.1 * 8 + (q >> 3)); } let t = c[at]; let mut all = self.trees.borrow_mut(); if all.len() > 2500 { all.clear(); } all.insert(k, c); t }
    fn grow(&self, i: i32, j: i32) -> Option<Tree> {
        let s = self.seed ^ 0x7EE5; let luck = cell(i, j, s ^ 3); if luck > 0.93 { return None; } let (x, z) = ((i as f32 + 0.12 + 0.76 * cell(i, j, s)) * TREE, (j as f32 + 0.12 + 0.76 * cell(i, j, s ^ 9)) * TREE); let w = self.w; let (wood, fir) = w.wood(x, z); let v = cell(i, j, s ^ 4);
        let rock = w.is(x, z, ROCK) * (luck < 0.10) as u8 as f32; if wood < 0.12 && rock < 0.3 { return None; } if rock < 0.3 && luck > smooth(0.12, 0.62, wood) { return None; }
        // Not where someone rides, lands or lives
        let q = w.nearest(x, z); if q.out < 1.2 { let l = &self.lanes[q.lane]; if !l.glade || (q.u - l.aside(q.d)).abs() < 3.9 || luck > 0.62 { return None; } } if w.is(x, z, WATER) + w.is(x, z, PAVED) + w.is(x, z, BUILT) > 0.05 { return None; }
        // Nor where people get on and off the lifts
        for l in &w.lifts { for (p, q) in [(l.a, l.b), (l.b, l.a)] { let (px, pz) = (x - p.x, z - p.z); if px.abs() > 24.0 || pz.abs() > 24.0 { continue; } let (fx, fz) = (q.x - p.x, q.z - p.z); let n = fx.hypot(fz).max(1.0); let up = (px * fx + pz * fz) / n; if up > -14.0 && up < 14.0 && ((pz * fx - px * fz) / n).abs() < 7.0 { return None; } } }
        let a = self.along(x, z, None); let line = self.lanes[0].aside(a.d); if (a.u - line).abs() < if self.lanes[0].glade { 3.9 } else { 5.0 } && a.d > -8.0 && a.d < self.len + 30.0 && a.out < 12.0 { return None; }
        for k in &self.kickers { let (px, pz) = (x - k.x, z - k.z); let a = px * k.dx + pz * k.dz; if a > -25.0 && a < 70.0 && (-px * k.dz + pz * k.dx).abs() < k.w + 5.0 + a.max(0.0) * 0.06 { return None; } }
        for (_, t) in self.things_near(v3(x, 0.0, z)) { let (a, b) = t.local(x, z); if a.abs() < t.w + 3.0 && b.abs() < t.l + 3.0 { return None; } }
        if rock >= 0.3 { return Some(Tree { x, z, h: 0.7 + 1.6 * v * v, kind: 2 }); }
        // Near the top the spruce is bent low under its snow
        let y = w.land(x, z); let high = smooth(1010.0, 1230.0, y); if cell(i, j, s ^ 7) < fir.max(high) { Some(Tree { x, z, h: (7.5 + 8.5 * v) * (1.0 - 0.80 * high), kind: 0 }) } else { Some(Tree { x, z, h: (9.0 + 7.0 * v) * (1.0 - 0.5 * smooth(700.0, 1000.0, y)), kind: 1 }) }
    }
    /// The nearest thing to run into: how far, and which way it lies
    pub fn obstacle(&self, p: V3) -> Option<(f32, V3, Tree)> {
        let (a, b) = ((p.x / TREE).floor() as i32, (p.z / TREE).floor() as i32); let mut best: Option<(f32, V3, Tree)> = None;
        for j in b - 1..=b + 1 { for i in a - 1..=a + 1 { if let Some(t) = self.tree(i, j) { let to = v3(t.x - p.x, 0.0, t.z - p.z); let r = to.len() - if t.kind >= 2 { t.h * 0.42 } else { 0.26 }; if best.as_ref().map_or(true, |x| r < x.0) { best = Some((r, to.unit(), t)); } } } }
        best
    }
}
/// Bumps skied into a steep trail: heaps in rows, each row set between the last, none quite where it should be
fn mogul(x: f32, z: f32, s: u32) -> f32 { let (a, b) = (x + 1.5 * noise(x / 11.0, z / 11.0, s ^ 7), z + 1.5 * noise(x / 11.0, z / 11.0, s ^ 8)); let q = (a * 1.02).cos() * (b * 0.86).cos(); 0.17 * q + 0.05 * q * q }
impl Thing {
    /// Across and along
    #[inline] pub fn local(&self, x: f32, z: f32) -> (f32, f32) { let (px, pz) = (x - self.x, z - self.z); (-px * self.dz + pz * self.dx, px * self.dx + pz * self.dz) }
}
pub const N: usize = 32;
pub const TREE: f32 = 6.0;

#[cfg(test)]
pub mod tests {
    use super::*;
    pub fn bytes() -> Vec<u8> { let o = std::process::Command::new("gunzip").arg("-c").arg(concat!(env!("CARGO_MANIFEST_DIR"), "/../web/public/mountain.bin.gz")).output().unwrap(); assert!(o.status.success()); o.stdout }
    pub fn world() -> &'static World { static W: std::sync::OnceLock<&'static World> = std::sync::OnceLock::new(); W.get_or_init(|| Box::leak(Box::new(World::read(&bytes())))) }
    #[test]
    fn it_is_the_height_it_should_be() { let w = world(); let mut top = 0f32; for i in -20..20 { for j in -20..20 { top = top.max(w.land(i as f32 * 3.0, j as f32 * 3.0)); } } println!("summit {top:.1} m, {} trails, {} lifts", w.trails.len(), w.lifts.len()); assert!((top - 1291.5).abs() < 1.5); for l in &w.lifts { println!("{:.0} m up", l.b.y - l.a.y); assert!(l.b.y > l.a.y + 5.0); } }
    #[test]
    fn the_ground_joins_up() { let w = world(); let mut worst = 0f32; for k in 0..4000 { let x = -3000.0 + 1.7 * k as f32; for z in [-4400.0, -2000.0, 600.0, 760.0] { worst = worst.max((w.land(x, z) - w.land(x + 1.7, z)).abs() / 1.7); } } println!("steepest step {worst:.2}"); assert!(worst < 3.0); }
    #[test]
    fn every_run_goes_down() { let w = world(); for i in 0..w.runs.len() { let m = Mountain::at(w, i); let l = &m.lanes[0]; let y = |d: f32| { let p = l.at(d); w.land(p[0], p[1]) }; let drop = y(0.0) - y(m.len); let mut climb = 0f32; let mut low = 1e9f32; let mut d = 0.0; while d < m.len { low = low.min(y(d)); climb = climb.max(y(d) - low); d += STEP; } if climb > 6.0 || drop < 20.0 { println!("run {i}: down {drop:.0} m over {:.0}, climbs {climb:.0} m", m.len); } assert!(drop > 5.0); } }
}
