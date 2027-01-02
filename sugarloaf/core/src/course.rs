//! What is on the mountain today: the winding line, ramps and rails in the terrain parks, people and what they have put down,
//! and the tune laid out in lights on every trail.
use crate::math::*;
use crate::mountain::*;
use crate::ride::*;
use now_core::rng::{hash, Rng};
use now_core::score::Tone;
use std::collections::HashMap;
use std::f32::consts::FRAC_PI_2;

/// One note of the tune. `tone` counts from the first of the theme, `id` from the first note of all. `d` and `off`: metres along its trail, and right of the day's line.
#[derive(Clone, Copy, Debug)]
pub struct Note { pub p: V3, pub tone: u8, pub id: u16, pub lane: u16, pub d: f32, pub off: f32 }
pub struct Course { pub m: Mountain, /// Those of the run chosen come first
    pub notes: Vec<Note>, pub count: usize, /// Seconds and points a steady rider needs
    pub par: f32, pub points: f32, pub tries: u32 }
pub const BEAT: f32 = 0.78;

/// Ramps and rails, in the terrain parks and nowhere else. What is in one park is the same size wherever a run comes into it.
fn park(m: &mut Mountain, r: &mut Rng, lane: usize) {
    let (gap, share, size) = match m.lanes[lane].park { 1 => ((52.0, 74.0), 0.55, (0.0, 0.22)), 2 => ((66.0, 92.0), 0.35, (0.15, 0.50)), 3 => ((62.0, 90.0), 0.42, (0.30, 0.75)), _ => ((78.0, 104.0), 0.30, (0.55, 1.0)) };
    let to = m.lanes[lane].len() - 40.0; let mut d = r.range(26.0, 40.0); let mut last = false;
    while d < to {
        let go = m.toward(d + 6.0, lane); let q = m.path(d, lane); let straight = go.dot(m.toward(d + 40.0, lane)) > 0.94 && go.dot(m.toward(d - 10.0, lane)) > 0.96;
        let clear = [0.0f32, 10.0, 24.0, 40.0].iter().all(|a| m.wall(v3(q.x + go.x * a, 0.0, q.z + go.z * a)).map_or(true, |w| w.0 > 3.5)); if !straight || !clear { d += 8.0; continue; }
        let rail = !last && r.f() < share; last = rail; let room = m.width(d, lane);
        if rail {
            let mut len = r.range(9.0, 14.0) + 5.0 * m.lanes[lane].park as f32; let lead = 6.0; let a = v3(q.x + go.x * lead, 0.0, q.z + go.z * lead); let base = |p: V3| m.height(p.x, p.z); let ya = base(a); let (mut b, mut yb, mut lift);
            loop { b = a + go * len; yb = base(b); lift = 0.5; for k in 1..10 { let t = k as f32 / 10.0; let p = a.lerp(b, t); lift = f32::max(lift, base(p) - (ya + (yb - ya) * t) + 0.3); } if lift < 1.25 || len < 8.0 { break; } len *= 0.8; }
            m.add_kicker(Kicker { x: q.x, z: q.z, dx: go.x, dz: go.z, len: lead, h: lift + 0.06, w: 1.5, rail: m.rails.len() as i16 }); let log = r.f() < 0.2; m.add_rail(Rail { a: v3(a.x, ya + lift, a.z), b: v3(b.x, yb + lift, b.z), log });
        } else { let k = size.0 + (size.1 - size.0) * r.f(); m.add_kicker(Kicker { x: q.x, z: q.z, dx: go.x, dz: go.z, len: 8.0 + 6.5 * k, h: 1.1 + 2.1 * k, w: (2.6 + 1.6 * k).min(room * 0.42), rail: -1 }); }
        d += r.range(gap.0, gap.1);
    }
}

/// The radio towers on the summit and the huts beside them, as the aerial photograph has them: where, half their size, height. The first is WTOS, 105.1 FM, whose aerials the FCC has at 1,324 m.
const MASTS: [(f32, f32, f32, f32); 4] = [(-3.7, 14.6, 1.5, 38.0), (-68.7, 27.6, 1.1, 24.0), (-39.3, 74.5, 1.1, 27.0), (18.2, -0.5, 0.7, 7.0)];
const HUTS: [(f32, f32, f32, f32, f32); 3] = [(5.6, 11.6, 6.2, 2.4, 0.12), (-76.4, 25.2, 1.7, 1.5, 0.35), (-33.6, 67.4, 4.4, 1.8, 0.62)];
fn towers(m: &mut Mountain) {
    for (i, (x, z, w, h)) in MASTS.into_iter().enumerate() { let y = m.w.land(x, z); m.add_thing(Thing { kind: Kit::Mast, x, y, z, dx: 0.0, dz: -1.0, w, l: w, h, tilt: 0.0, v: i as f32, top: false }); }
    for (x, z, w, l, a) in HUTS { let y = m.w.land(x, z); m.add_thing(Thing { kind: Kit::Block, x, y, z, dx: a.sin(), dz: -a.cos(), w, l, h: 3.0, tilt: 0.0, v: 0.7, top: false }); }
}

/// The Cheese Grater: the slatted timber wall that keeps the west wind off the top of Skyline, as photographs have it. Its boards start above head height, so only the poles are in anyone's way.
/// Each part runs from and to so many metres past the top. Sluice Headwall comes under the lift between them. The same is in grater.js, which draws it.
const SKYLINE: usize = 1;
const GRATER: [(f32, f32); 2] = [(-158.0, -141.2), (-96.0, 4.8)];
fn grater(m: &mut Mountain) {
    let (a, b) = { let l = &m.w.lifts[SKYLINE]; (l.a, l.b) }; let f = v3(b.x - a.x, 0.0, b.z - a.z).unit();
    for (from, to) in GRATER { for i in 0..=((to - from) / 2.4 + 0.5) as i32 { let s = from + 2.4 * i as f32; let u = ((s + 26.0) / 14.0).clamp(0.0, 1.0); let out = 6.3 + 3.5 * u * u * (3.0 - 2.0 * u); let (x, z) = (b.x + f.x * s - f.z * out, b.z + f.z * s + f.x * out); let y = m.w.land(x, z); m.add_thing(Thing { kind: Kit::Pylon, x, y, z, dx: f.x, dz: f.z, w: 0.16, l: 0.16, h: 7.0, tilt: 0.0, v: 0.0, top: false }); } }
}

fn build(m: &mut Mountain, r: &mut Rng) {
    m.clear(); m.set_bends(0.26 * r.range(0.85, 1.15), r.range(68.0, 92.0), r.range(0.0, 6.28), r.range(38.0, 52.0), r.range(0.0, 6.28));
    for l in &m.w.lifts { let k = m.w; for t in &l.towers { m.add_thing(Thing { kind: Kit::Pylon, x: t[0], y: k.land(t[0], t[1]), z: t[1], dx: 0.0, dz: -1.0, w: 0.42, l: 0.42, h: 9.0, tilt: 0.0, v: 0.0, top: false }); } }
    towers(m); grater(m); for lane in 1..m.lanes.len() { if m.lanes[lane].park > 0 { park(m, r, lane); } }
    dress(m, r); quiet(m);
}

/// Puts things down, if there is room
struct Hand<'a> { m: &'a mut Mountain, r: &'a mut Rng }
impl Hand<'_> {
    /// `u`: metres to the right of the middle of a trail. `turn`: from facing along it.
    fn put(&mut self, lane: usize, d: f32, u: f32, kind: Kit, w: f32, l: f32, h: f32, turn: f32) -> bool { let q = self.m.lanes[lane].side(d, u); let f = self.m.lanes[lane].way(d).turn(UP, -turn); self.set(q.x, q.z, f, kind, w, l, h) }
    fn set(&mut self, x: f32, z: f32, f: V3, kind: Kit, w: f32, l: f32, h: f32) -> bool {
        let m = &*self.m; let big = w.max(l); if m.wood(x, z) > 0.45 || m.built(x, z) > 0.02 || m.wet(x, z) > 0.0 || m.fall(x, z).1 > if big > 1.0 { 0.30 } else { 0.75 } { return false; }
        if kind.solid() || matches!(kind, Kit::Fire | Kit::Table | Kit::Rack) { let line = m.along(x, z, None); if line.d > -4.0 && line.d < m.len + 4.0 && (m.path(line.d, 0) - v3(x, 0.0, z)).len() < big + 5.0 { return false; } }
        if m.things.iter().any(|t| (t.kind.solid() || t.kind == Kit::Fire) && (t.x - x).powi(2) + (t.z - z).powi(2) < (big + t.w.max(t.l) + 0.5).powi(2)) || m.kickers.iter().any(|k| { let (px, pz) = (x - k.x, z - k.z); let a = px * k.dx + pz * k.dz; a > -20.0 && a < 60.0 && (-px * k.dz + pz * k.dx).abs() < k.w + big + 2.0 }) { return false; }
        let y = m.height(x, z); let v = self.r.f(); self.m.add_thing(Thing { kind, x, y, z, dx: f.x, dz: f.z, w, l, h, tilt: 0.0, v, top: matches!(kind, Kit::Logs | Kit::Crate | Kit::Block) }); true
    }
    /// People who have stopped on the slope, a little to one side of the line
    fn pause(&mut self, lane: usize, d: f32, s: f32) {
        let l = &self.m.lanes[lane]; let w = l.at(d)[2]; let u = (s * (w - 2.2)).clamp(-24.0, 24.0); let line = l.spot(d); let q = l.side(d, u); if (line - q).len() < 4.5 { return; } let n = 2 + (self.r.f() * 3.0) as usize;
        for k in 0..n { let (a, b, c) = (self.r.range(-2.6, 2.6), self.r.range(-1.2, 1.2), self.r.range(-1.2, 1.2)); let kind = if k % 2 == 0 { Kit::Person } else { Kit::Sitter }; self.put(lane, d + a, u + b, kind, 0.3, 0.3, 1.75, if kind == Kit::Sitter { 0.4 * c } else { s * FRAC_PI_2 + c }); }
    }
    fn crowd(&mut self, x: f32, z: f32, f: V3, n: usize, wide: f32) { for _ in 0..n { let (a, b, c) = (self.r.range(-wide, wide), self.r.range(-wide, wide), self.r.range(-1.6, 1.6)); self.set(x + a, z + b, f.turn(UP, c), Kit::Person, 0.3, 0.3, 1.75); } }
    /// People sitting round a fire, with a place left free
    fn ring(&mut self, x: f32, z: f32) -> bool { let f = v3(0.0, 0.0, -1.0); if !self.set(x, z, f, Kit::Fire, 0.8, 0.8, 0.6) { return false; } for k in 0..5 { let a = k as f32 * 1.05 + 0.5; let to = v3(a.cos(), 0.0, a.sin()); self.set(x + to.x * 2.5, z + to.z * 2.5, -to, if k == 2 { Kit::Person } else { Kit::Sitter }, 0.3, 0.3, 1.75); } true }
}

/// Places to sit and be still, off the trails. They are where the land has a level spot with a wide view, so they stay put from day to day.
fn quiet(m: &mut Mountain) {
    let mut r = Rng::new(hash(&[m.run as i64, 7011])); let len = m.len; let mut had: Vec<(f32, f32)> = vec![];
    for (a, b, near, far, n) in [(-15.0, 120.0, 7.0, 40.0, 5), (0.34 * len, 0.56 * len, 5.0, 30.0, 4), (0.08 * len, 0.30 * len, 14.0, 60.0, 0), (0.56 * len, 0.90 * len, 14.0, 60.0, 0)] {
        let mut best: Option<(f32, V3, V3)> = None;
        for k in 0..150 {
            let (d, s, q) = (r.range(a, b), if r.f() < 0.5 { 1.0 } else { -1.0 }, r.f()); let ease = if k < 90 { 1.0 } else { 0.5 }; let w = m.lanes[0].at(d)[2]; let c = m.lanes[0].side(d, s * (w + (near + (far - near) * q) * ease)); let (x, z) = (c.x, c.z);
            if m.nearest(x, z).out < 3.5 || m.built(x, z) > 0.0 || m.wet(x, z) > 0.0 || m.snow(x, z) < 0.9 { continue; } let h = |x: f32, z: f32| m.w.land(x, z); let y = h(x, z); let room = if n > 0 { 3.0 } else { 1.8 }; let grade = v3(h(x + room, z) - h(x - room, z), 0.0, h(x, z + room) - h(x, z - room)).len() / (2.0 * room); if grade > if n > 0 { 0.32 } else { 0.46 } { continue; }
            if had.iter().any(|p| (p.0 - x).hypot(p.1 - z) < 90.0) || m.things.iter().any(|t| (t.x - x).hypot(t.z - z) < t.w.max(t.l) + 6.0) { continue; }
            for t in 0..16 { let go = v3(0.0, 0.0, -1.0).turn(UP, t as f32 * 0.3927); let rise = [9.0f32, 14.0, 22.0, 35.0, 55.0, 90.0, 140.0, 220.0, 340.0, 700.0].iter().map(|f| (h(x + go.x * f, z + go.z * f) + 9.0 * m.wood(x + go.x * f, z + go.z * f) * (*f < 60.0) as u8 as f32 - y - 0.9) / f).fold(-1.0, f32::max); let score = -rise - 0.7 * grade; if best.map_or(true, |b| score > b.0) { best = Some((score, v3(x, y, z), go)); } }
        }
        let Some((_, p, go)) = best else { continue }; had.push((p.x, p.z)); let side = v3(-go.z, 0.0, go.x);
        let mut put = |kind, at: V3, f: V3, w: f32, h: f32| { let y = m.height(at.x, at.z); let v = r.f(); m.add_thing(Thing { kind, x: at.x, y, z: at.z, dx: f.x, dz: f.z, w, l: w, h, tilt: 0.0, v, top: false }); };
        put(Kit::Seat, p, go, 1.6, (n > 0) as u8 as f32); if n == 0 { put(Kit::Cairn, p + side * 1.35 + go * 0.5, go, 0.3, 0.6); }
        // The others in a shallow curve to either side, so the place left is the one in the middle
        for k in 0..n { let u = (k / 2 + 1) as f32 * if k % 2 == 0 { 1.0 } else { -1.0 }; let a = u * 0.42; put(Kit::Calm, p + side * (3.9 * a.sin()) + go * (3.9 * (1.0 - a.cos())), go.turn(UP, 0.20 * u), 0.3, 1.0); }
    }
}

/// People, and what they have put down: thickest where the lifts begin and end
fn dress(m: &mut Mountain, r: &mut Rng) {
    let len = m.len; let mut h = Hand { m, r };
    for i in 0..h.m.w.lifts.len() { let l = &h.m.w.lifts[i]; let (a, b) = (l.a, l.b); let go = v3(b.x - a.x, 0.0, b.z - a.z).unit(); let side = v3(-go.z, 0.0, go.x); if l.kind == 2 { let p = a - go * 7.0; h.crowd(p.x, p.z, go, 4, 4.0); continue; }
        // Waiting for somebody at the bottom, to the left of the line
        for k in 0..4 { let p = a - go * (7.0 + 2.6 * k as f32) + side * (-7.0 - 1.7 * (k % 3) as f32); h.crowd(p.x, p.z, go, 2, 1.0); } for s in [-1.0, 1.0] { let p = a - go * 14.0 + side * (s * 13.0); h.set(p.x, p.z, side * -s, Kit::Rack, 1.6, 0.3, 1.5); h.crowd(p.x - side.x * s * 3.0, p.z - side.z * s * 3.0, side * s, 2, 1.8); }
        // Getting ready at the top
        for s in [-1.0, 1.0] { let p = b + go * 9.0 + side * (s * 8.0); h.crowd(p.x, p.z, -go, 2, 3.0); } }
    // The run chosen: its top and its finish
    for s in [-1.0, 1.0] { h.put(0, 2.0, s * 6.2, Kit::Flag, 0.1, 0.1, 4.2, 0.0); let w = h.m.width(len, 0).min(13.0); for k in 0..3 { h.put(0, len - 8.0 + 8.0 * k as f32, s * w, Kit::Flag, 0.1, 0.1, 4.2, 0.0); let q = h.m.lanes[0].side(len + 3.0 + 7.0 * k as f32, s * (w + 1.5)); h.crowd(q.x, q.z, v3(0.0, 0.0, 1.0), 2, 1.6); } }
    for (d0, step) in [(-14.0, -3.0), (len + 16.0, 4.0)] { let mut fire = false; let mut scope = false; let mut rack = false; for k in 0..9 { for s in [-1.0, 1.0] { let q = h.m.lanes[0].side(d0 + step * k as f32, s * (9.0 + 1.5 * k as f32)); if !fire { fire = h.ring(q.x, q.z); continue; } let f = h.m.lanes[0].way(0.0); if !scope { scope = h.set(q.x, q.z, f, Kit::Scope, 0.4, 0.4, 1.5); continue; } if !rack { rack = h.set(q.x, q.z, f, Kit::Rack, 1.6, 0.3, 1.5); } } } }
    for lane in 0..h.m.lanes.len() {
        let l = &h.m.lanes[lane]; if l.back || l.glade { continue; } let end = l.len() - 30.0; let (park, green) = (l.park, l.rate == 0); let mut d = h.r.range(40.0, 260.0); let mut s = if h.r.f() < 0.5 { 1.0 } else { -1.0 };
        while d < end { let q = h.m.lanes[lane].at(d); if lane == 0 || h.m.along(q[0], q[1], None).out > 12.0 { h.pause(lane, d, s); } s = -s; d += h.r.range(170.0, 420.0) * if green { 0.8 } else { 1.2 }; }
        if park > 0 { let mut d = 20.0; while d < end { let w = h.m.width(d, lane); for s in [-1.0, 1.0] { h.put(lane, d, s * (w - 0.8), Kit::Flag, 0.1, 0.1, 3.0, 0.0); } d += 34.0; } }
        // Something to knock over
        if lane == 0 { let mut d = h.r.range(120.0, 220.0); while d < end - 60.0 { let p = h.m.path(d, 0); if !h.m.near_feature(p, 60.0) { let u = h.m.along(p.x, p.z, Some(d)).u; for k in 0..3 { let t = h.r.f() * 0.8 - 0.4; h.put(0, d + 6.0 * k as f32, u + s * 3.6, Kit::Dummy, 0.4, 0.4, 1.3, t); } } s = -s; d += h.r.range(260.0, 460.0); } }
    }
}

/// Send a rider down from the top as far as `end`. Returns them, and where they were at each step.
pub fn send(m: &Mountain, s: &Style, end: f32, mut trace: Option<&mut Vec<(V3, f32, bool)>>) -> Rider { let mut r = Rider::start(m, 0.0, 0); let mut ev = vec![]; while !r.finished && r.d() < end && r.t < 700.0 { let i = follow(m, &r, s); r.step(m, i, &mut ev); if let Some(k) = trace.as_mut() { k.push((r.p, r.d(), r.air)); } ev.clear(); } r }

impl Course {
    pub fn new(w: &'static World, run: usize, day: i64, theme: &[Tone]) -> Course {
        let mut m = Mountain::at(w, run); let mut path = vec![]; let mut n = 0;
        let run = loop { let mut r = Rng::new(hash(&[run as i64, day, n, 7002])); build(&mut m, &mut r); path.clear(); let q = send(&m, &Style::plain(), 1e9, Some(&mut path)); if q.falls == 0 && q.finished || n >= 5 { break q; } n += 1; };
        let show = send(&m, &Style { flair: 0.8, seed: 5, ..Style::plain() }, 1e9, None);
        // The tune, over and over with a breath between, where a rider at a natural pace would be on each note
        let mut notes: Vec<Note> = vec![]; let mut t0 = 5.0; let mut id = 0u16; let long = theme.last().map_or(8.0, |x| x.at + x.len); let gap = (long + 3.0).max(12.0) * BEAT;
        while t0 + long * BEAT < run.t - 4.0 && !theme.is_empty() {
            for (k, tone) in theme.iter().enumerate() {
                let at = t0 + tone.at * BEAT; let Some(&(p, d, air)) = path.get((at / DT) as usize) else { continue }; let line = m.path(d, 0); let go = m.toward(d, 0); let side = v3(-go.z, 0.0, go.x); let mut q = p;
                // Off to one side here and there, but never near a jump
                if !air && !m.near_feature(p, 60.0) && !m.near_feature(p - go * 45.0, 45.0) { q += side * ((m.width(d, 0) * 0.3).min(4.6) * noise(at / 3.1, 0.5, m.seed ^ 77) * smooth(120.0, 240.0, d)); q.y = m.height(q.x, q.z); if m.obstacle(q).map_or(false, |o| o.0 < 2.4) || m.wall(q).map_or(false, |o| o.0 < 2.4) { q = p; } }
                notes.push(Note { p: q + UP * 0.95, tone: k as u8, id, lane: 0, d, off: (q - line).dot(side) }); id += 1;
            }
            t0 += gap;
        }
        let count = id as usize; others(&m, theme, gap, &mut notes, &mut id);
        Course { m, notes, count, par: run.t, points: show.score.max(3000.0), tries: n as u32 }
    }
}
/// The same tune on every other trail, at the pace the slope would give. Only whole ones, and nowhere twice.
fn others(m: &Mountain, theme: &[Tone], gap: f32, notes: &mut Vec<Note>, id: &mut u16) {
    if theme.is_empty() { return; } let mut taken: HashMap<(i32, i32), Vec<V3>> = HashMap::new(); let cell = |p: V3| ((p.x / 14.0).floor() as i32, (p.z / 14.0).floor() as i32);
    for lane in 1..m.lanes.len() {
        let l = &m.lanes[lane]; let len = l.len(); let (mut d, mut v, mut t) = (0.0f32, 9.0f32, 0.0f32); let mut at: Vec<(f32, f32)> = vec![(0.0, 0.0)]; let y = |d: f32| { let p = l.spot(d); m.w.land(p.x, p.z) };
        while d < len { let g = ((y(d) - y(d + 6.0)) / 6.0).clamp(-0.2, 1.2); let most = if l.glade { 8.5 } else { 24.0 }; v = (v + (9.81 * (g / (1.0 + g * g).sqrt() - 0.045) - 0.0062 * v * v) * 0.1).clamp(5.0, most); d += v * 0.1; t += 0.1; at.push((t, d)); }
        let when = |s: f32| at[((s / 0.1) as usize).min(at.len() - 1)].1; let mut t0 = 1.5; let long = theme.last().unwrap(); let long = (long.at + long.len) * BEAT;
        while t0 + long < t - 0.5 {
            let set: Vec<(V3, f32)> = theme.iter().map(|k| { let d = when(t0 + k.at * BEAT); (l.spot(d), d) }).collect();
            if set.iter().all(|(p, _)| { let a = m.along(p.x, p.z, None); let c = cell(*p); (a.out > 5.0 || a.d < -4.0 || a.d > m.len + 4.0) && m.wall(*p).map_or(true, |w| w.0 > 2.0) && (-1..=1).all(|j| (-1..=1).all(|i| taken.get(&(c.0 + i, c.1 + j)).map_or(true, |v| v.iter().all(|q| (*q - *p).len() > 13.0)))) }) {
                for (k, (p, d)) in set.iter().enumerate() { notes.push(Note { p: v3(p.x, m.height(p.x, p.z) + 0.95, p.z), tone: k as u8, id: *id, lane: lane as u16, d: *d, off: 0.0 }); *id += 1; } for (p, _) in set { taken.entry(cell(p)).or_default().push(p); } t0 += gap;
            } else { t0 += 2.0; }
        }
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*; use crate::mountain::tests::world;
    pub fn tune() -> Vec<Tone> { (0..9).map(|k| Tone { at: k as f32 * 1.0 + (k / 3) as f32, len: 1.0, step: [0, 2, 4][k % 3] }).collect() }
    #[test]
    fn every_run_can_be_ridden() {
        let w = world(); let only = std::env::var("RUN").ok().and_then(|x| x.parse::<usize>().ok()); let mut bad = 0; let mut slow = 0f32;
        for i in 0..w.runs.len() { if only.map_or(false, |o| o != i) { continue; } let t = std::time::Instant::now(); let c = Course::new(w, i, 20818, &tune()); slow = slow.max(t.elapsed().as_secs_f32()); let r = send(&c.m, &Style::plain(), 1e9, None); let l = &w.trails[i];
            if only.is_some() || !r.finished || r.falls > 0 || i % 12 == 0 { println!("{i} rate {} glade {}: {:.0} m in {:.0} s, top {:.0} km/h, falls {}, tries {}, finished {}, at {:.0}; {} + {} notes, {} things, {} ramps", l.rate, l.glade, c.m.len, r.t, r.top * 3.6, r.falls, c.tries, r.finished, r.d(), c.count, c.notes.len() - c.count, c.m.things.len(), c.m.kickers.len()); } if !r.finished || r.falls > 1 { bad += 1; } }
        println!("{bad} bad, slowest to make {slow:.2} s"); assert!(bad == 0);
    }
}
