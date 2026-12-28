//! What is on a location today: its winding line, jumps and rails, everything standing beside it, and the tune laid out in lights.
use crate::math::*;
use crate::mountain::{Face::*, *};
use crate::ride::*;
use now_core::rng::{hash, Rng};
use now_core::score::Tone;

/// One note of the tune. `tone` counts from the first of the theme. Where the way splits, the same note `id` waits on each side.
#[derive(Clone, Copy, Debug)]
pub struct Note { pub p: V3, pub tone: u8, pub phrase: u8, pub id: u16, pub lane: u8 }
pub struct Course { pub m: Mountain, pub notes: Vec<Note>, pub count: usize, /// Seconds and points a steady rider needs
    pub par: f32, pub points: f32, pub tries: u32 }

/// Metres between features, share of rails, and smallest and largest jump
fn mix(m: &Mountain, lane: usize) -> ((f32, f32), f32, (f32, f32)) {
    match m.lanes[lane].way {
        Way::Main => match m.face { Summit => ((200.0, 320.0), 0.10, (0.2, 0.95)), Ridge => ((190.0, 300.0), 0.0, (0.1, 0.5)), Chute => ((170.0, 260.0), 0.0, (0.1, 0.5)), Cliffs => ((120.0, 190.0), 0.0, (0.1, 0.4)), Glacier => ((230.0, 340.0), 0.0, (0.3, 0.9)), Forest => ((140.0, 230.0), 0.40, (0.1, 0.5)),
            Canyon => ((150.0, 240.0), 0.12, (0.1, 0.6)), Quarry => ((90.0, 140.0), 0.45, (0.0, 0.5)), Park => ((92.0, 128.0), 0.22, (0.45, 1.0)), Village => ((85.0, 135.0), 0.55, (0.0, 0.45)), Lake => ((180.0, 290.0), 0.20, (0.2, 0.8)), Bay => ((165.0, 270.0), 0.22, (0.2, 0.8)) },
        Way::Glade => ((105.0, 170.0), if m.face == Glacier { 0.0 } else { 0.5 }, (0.0, 0.35)), Way::Bowl => ((170.0, 250.0), 0.0, (0.5, 1.0)), Way::Gully => ((130.0, 200.0), 0.15, (0.0, 0.3)), Way::Tunnel => ((110.0, 160.0), 0.75, (0.0, 0.2)),
        Way::Rails => ((62.0, 88.0), 0.86, (0.1, 0.5)), Way::Alley => ((80.0, 120.0), 0.7, (0.0, 0.2)), Way::Cliff | Way::Rim => ((130.0, 200.0), 0.1, (0.0, 0.4)), Way::Rest => ((160.0, 240.0), 0.3, (0.0, 0.3)), Way::Pipe | Way::Roofs => ((1e6, 1e6), 0.0, (0.0, 0.0)),
    }
}
/// Whether two ways have parted here, with room for something to stand on one alone
fn alone(m: &Mountain, lane: usize, d: f32, room: f32) -> bool { let x = m.path(d, lane); (0..m.lanes.len()).all(|i| i == lane || i > 0 && !m.lanes[i].has(d) || { let o = (m.path(d, i) - x).abs(); o < 1.0 || o > room }) }

fn build(m: &mut Mountain, r: &mut Rng, human: f32) {
    m.clear(); let bend = match m.face { Summit | Lake | Bay => 0.42, Cliffs | Forest => 0.40, Glacier => 0.34, _ => 0.28 };
    m.set_bends(bend * r.range(0.85, 1.15), r.range(68.0, 92.0), r.range(0.0, 6.28), r.range(38.0, 52.0), r.range(0.0, 6.28));
    let metal = matches!(m.face, Park | Quarry | Village | Bay) && human > 0.12;
    for g in m.gaps.clone() { let d = g.d - g.half - 10.5; let go = m.toward(d, 0); let x = m.path(d, 0); m.add_kicker(Kicker { x, z: -d, dx: go.x, dz: go.z, len: 8.0, h: 1.15, w: 5.5, rail: -1 }); }
    for lane in 0..m.lanes.len() {
        let l = m.lanes[lane].clone(); let (gap, share, size) = mix(m, lane); let (from, to) = if lane == 0 { (r.range(150.0, 210.0), m.len - 200.0) } else { (l.d0 + 60.0, l.d1 - 90.0) }; let mut d = from; let mut last = 1;
        while d < to {
            // Where the line is straightest nearby
            let bendy = |d: f32| (m.path(d + 24.0, lane) - 2.0 * m.path(d, lane) + m.path(d - 24.0, lane)).abs() + (m.path(d + 48.0, lane) - 2.0 * m.path(d + 24.0, lane) + m.path(d, lane)).abs() * 0.7;
            let at = (0..13).map(|k| d - 18.0 + 3.0 * k as f32).min_by(|a, b| bendy(*a).total_cmp(&bendy(*b))).unwrap(); let go = m.toward(at, lane); let x = m.path(at, lane);
            let near = |mark: f32, before: f32, after: f32| at > mark - before && at < mark + after;
            let bad = m.steps.iter().any(|s| near(s.0, 34.0, 38.0)) || matches!(l.way, Way::Cliff | Way::Rim) && near(l.mark, 80.0, 95.0) || l.way == Way::Rest && near(l.mark, 105.0, 95.0) || m.gaps.iter().any(|g| near(g.d, 95.0, 70.0)) && lane == 0 || m.pool.map_or(false, |p| near(p.d, p.rd + 50.0, p.rd + 20.0) && l.way != Way::Rest) || !alone(m, lane, at, 13.0) || !alone(m, lane, at + 40.0, 9.0);
            if bad { d += 14.0; continue; }
            let rail = last != 0 && r.f() < share; last = rail as i32 ^ 1; if share > 0.6 { last = 1; } let room = l_width(m, lane, at);
            if rail {
                let mut len = match l.way { Way::Rails => r.range(20.0, 40.0), _ if m.face == Quarry => r.range(20.0, 38.0), _ => r.range(13.0, 28.0) }; let lead = 6.0; let a = v3(x + go.x * lead, 0.0, -at + go.z * lead); let base = |p: V3| m.height(p.x, p.z); let ya = base(a); let (mut b, mut yb, mut lift);
                loop { b = a + go * len; yb = base(b); lift = 0.55; for k in 1..10 { let t = k as f32 / 10.0; let p = a.lerp(b, t); lift = f32::max(lift, base(p) - (ya + (yb - ya) * t) + 0.3); } if lift < 1.25 || len < 11.0 { break; } len *= 0.8; }
                m.add_kicker(Kicker { x, z: -at, dx: go.x, dz: go.z, len: lead, h: lift + 0.06, w: 1.5, rail: m.rails.len() as i16 }); m.add_rail(Rail { a: v3(a.x, ya + lift, a.z), b: v3(b.x, yb + lift, b.z), log: !metal });
            } else {
                let size = size.0 + (size.1 - size.0) * r.f(); m.add_kicker(Kicker { x, z: -at, dx: go.x, dz: go.z, len: 8.0 + 6.5 * size, h: 1.2 + 2.1 * size, w: (2.9 + 1.5 * size).min(room * 0.42), rail: -1 });
            }
            d = at + r.range(gap.0, gap.1);
        }
    }
    dress(m, r, human); quiet(m);
}
fn l_width(m: &Mountain, lane: usize, d: f32) -> f32 { m.lane_at(lane, d)[1] }

/// Puts things down, if there is room
struct Hand<'a> { m: &'a mut Mountain, r: &'a mut Rng }
impl Hand<'_> {
    /// `u`: metres to the right of the middle of a lane. `turn`: from facing down it.
    fn put(&mut self, lane: usize, d: f32, u: f32, kind: Kit, w: f32, l: f32, h: f32, turn: f32) -> bool {
        let m = &*self.m; let q = m.lane_at(lane, d); let x = q[0] + u; let go = v3((m.lane_at(lane, d + 4.0)[0] - m.lane_at(lane, d - 4.0)[0]) / 8.0, 0.0, -1.0).unit(); let f = go.turn(UP, -turn); let big = w.max(l);
        if kind.solid() { let (_, e) = m.nearest(x, d); let inside = matches!(kind, Kit::Logs | Kit::Block | Kit::Crate | Kit::Hut); if e < if inside { -99.0 } else { big * 0.8 + 1.0 } { return false; } if inside && (0..m.lanes.len()).any(|i| (i == 0 || m.lanes[i].has(d)) && (m.path(d, i) - x).abs() < big + 5.0) { return false; } if kind != Kit::Hut && m.wet(x, -d) > 0.0 { return false; } }
        if kind.solid() || kind == Kit::Fire || kind == Kit::Table { if m.things.iter().any(|t| (t.kind.solid() || t.kind == Kit::Fire) && (t.x - x).powi(2) + (t.z + d).powi(2) < (big + t.w.max(t.l) + 0.6).powi(2)) { return false; } if m.kickers.iter().any(|k| { let (px, pz) = (x - k.x, -d - k.z); let a = px * k.dx + pz * k.dz; a > -20.0 && a < 70.0 && (-px * k.dz + pz * k.dx).abs() < k.w + big + 2.0 }) { return false; } }
        let y = m.height(x, -d); let v = self.r.f(); self.m.add_thing(Thing { kind, x, y, z: -d, dx: f.x, dz: f.z, w, l, h, tilt: 0.0, v, top: matches!(kind, Kit::Logs | Kit::Crate | Kit::Block) }); true
    }
    /// A house dug into the slope, so its roof can be ridden onto and off the far end
    fn roof(&mut self, lane: usize, d: f32, u: f32, w: f32, l: f32) {
        let m = &*self.m; let go = m.toward(d, lane); let x = m.path(d, lane) + u; let y = m.height(x, -d); let up = m.height(x - go.x * l, -d - go.z * l); let tilt = -0.11; let h = up + 0.10 + tilt * l - y; if h < 0.5 || m.things.iter().any(|t| t.kind.solid() && (t.x - x).powi(2) + (t.z + d).powi(2) < (l + t.l + 2.0).powi(2)) { return; } let v = self.r.f(); self.m.add_thing(Thing { kind: Kit::House, x, y, z: -d, dx: go.x, dz: go.z, w, l, h, tilt, v, top: true });
    }
    /// People who have stopped on the slope, a little to one side of the line
    fn pause(&mut self, lane: usize, d: f32, s: f32) {
        let w = l_width(self.m, lane, d); let u = (self.m.path(d, lane) - self.m.lane_at(lane, d)[0] + s * self.r.range(6.5, 11.0)).clamp(-w - 1.0, w + 1.0); let n = 2 + (self.r.f() * 4.0) as usize;
        for k in 0..n { let (a, b, c) = (self.r.range(-2.6, 2.6), self.r.range(-1.8, 1.8), self.r.range(-1.2, 1.2)); let kind = if k % 2 == 0 { Kit::Person } else { Kit::Sitter }; self.put(lane, d + a, u + b, kind, 0.3, 0.3, 1.75, if kind == Kit::Sitter { 0.4 * c } else { s * std::f32::consts::FRAC_PI_2 + c }); }
    }
    /// Trees or boulders to go either side of
    fn isle(&mut self, lane: usize, d: f32, s: f32) { let w = l_width(self.m, lane, d); let r = self.r.range(0.34, 0.60) * w; let x = self.m.path(d, lane) + s * (r + 4.0 + self.r.range(0.0, 4.0)); if self.m.things.iter().any(|t| (t.x - x).powi(2) + (t.z + d).powi(2) < (r + 6.0).powi(2)) { return; } self.m.add_isle(x, d, r); }
    fn crowd(&mut self, lane: usize, d: f32, u: f32, n: usize) { let face = if u > 0.0 { std::f32::consts::FRAC_PI_2 } else { -std::f32::consts::FRAC_PI_2 }; for _ in 0..n { let (a, b, c) = (self.r.range(-3.6, 3.6), self.r.range(-1.6, 1.6), self.r.range(-0.6, 0.6)); self.put(lane, d + a, u + b, Kit::Person, 0.3, 0.3, 1.75, face + c); } }
    /// People sitting around a fire, with a place left free
    fn ring(&mut self, lane: usize, d: f32, u: f32) { if !self.put(lane, d, u, Kit::Fire, 0.8, 0.8, 0.6, 0.0) { return; } for k in 0..5 { let a = k as f32 * 1.05 + 0.5; let kind = if k == 2 { Kit::Person } else { Kit::Sitter }; self.put(lane, d + a.sin() * 2.5, u + a.cos() * 2.5, kind, 0.3, 0.3, 1.75, a - std::f32::consts::FRAC_PI_2); } }
    /// A lodge, a fire, somewhere to sit, lights overhead
    fn camp(&mut self, lane: usize) {
        let l = self.m.lanes[lane].clone(); let d = l.mark; let w = l_width(self.m, lane, d); let s = l.side; let inward = s * std::f32::consts::FRAC_PI_2; let off = self.m.path(d, lane) - self.m.lane_at(lane, d)[0]; let fire = if off * s > 0.0 { off - s * 9.5 } else { off + s * 9.5 }; let cold = matches!(self.m.face, Glacier | Canyon | Ridge);
        if cold { for k in 0..5 { self.put(lane, d - 26.0 + 12.0 * k as f32, s * (w + 4.5), Kit::Tent, 1.9, 2.4, 2.1, inward); } self.put(lane, d + 6.0, s * (w + 12.0), Kit::Cabin, 3.2, 4.0, 3.0, inward); } else { self.put(lane, d - 4.0, s * (w + 9.0), Kit::House, 8.5, 6.0, 6.2, inward); self.put(lane, d + 24.0, s * (w + 7.5), Kit::Cabin, 3.4, 4.2, 3.2, inward); self.put(lane, d - 32.0, s * (w + 7.0), Kit::Stall, 2.0, 1.3, 2.6, inward); self.put(lane, d + 40.0, s * (w + 5.0), Kit::Stall, 2.0, 1.3, 2.6, inward); }
        self.put(lane, d, fire, Kit::Fire, 0.8, 0.8, 0.6, 0.0); for k in 0..8 { let a = k as f32 * 0.785 + 0.2; if self.r.f() < 0.22 { continue; } let kind = if k % 4 == 3 { Kit::Person } else { Kit::Sitter }; self.put(lane, d + a.sin() * 2.5, fire + a.cos() * 2.5, kind, 0.3, 0.3, 1.75, a - std::f32::consts::FRAC_PI_2); }
        for k in 0..5 { let dd = d - 20.0 + 9.0 * k as f32; self.put(lane, dd, s * (w * 0.72), Kit::Table, 0.9, 0.8, 0.8, 0.3 * k as f32); if k % 2 == 0 { self.put(lane, dd + 0.2, s * (w * 0.72) + 0.95, Kit::Sitter, 0.3, 0.3, 1.75, std::f32::consts::FRAC_PI_2); self.put(lane, dd - 0.2, s * (w * 0.72) - 0.95, Kit::Sitter, 0.3, 0.3, 1.75, -std::f32::consts::FRAC_PI_2); } }
        self.put(lane, d - 9.0, -s * (w - 2.5), Kit::Scope, 0.4, 0.4, 1.5, -inward); for k in [-1.0, 0.0, 1.0] { self.put(lane, d + 21.0 * k, 0.0, Kit::Lights, w * 0.9, 0.2, 5.4, 0.0); } self.put(lane, d + 13.0, s * (w - 2.0), Kit::Rack, 1.6, 0.3, 1.5, inward); self.put(lane, d - 14.0, s * (w - 1.0), Kit::Rack, 1.6, 0.3, 1.5, inward); self.crowd(lane, d + 17.0, s * (w - 4.0), 5); self.crowd(lane, d - 24.0, s * (w - 1.0), 4); self.crowd(lane, d + 8.0, -s * (w - 1.0), 3);
    }
}

/// Places to sit and be still, off the trails. They are where the land has a level spot with a wide view, so they stay put from day to day.
fn quiet(m: &mut Mountain) {
    let mut r = Rng::new(hash(&[m.seed as i64, m.face as i64, 7011])); let len = m.len; let mut had: Vec<(f32, f32)> = vec![];
    // Between which distances down, how far from the nearest trail, and how many are there already
    for (a, b, near, far, n) in [(-25.0, 90.0, 11.0, 40.0, 5), (0.34 * len, 0.52 * len, 7.0, 30.0, 4), (0.10 * len, 0.30 * len, 24.0, 80.0, 0), (0.52 * len, 0.70 * len, 24.0, 80.0, 0), (0.70 * len, 0.93 * len, 24.0, 80.0, 0)] {
        let mut best: Option<(f32, V3, V3)> = None;
        for k in 0..140 {
            let (d, s, q) = (r.range(a, b), if r.f() < 0.5 { 1.0 } else { -1.0 }, r.f()); let ease = if k < 80 { 1.0 } else { 0.45 }; // closer in, if nowhere further out will do
            let edge = (0..m.lanes.len()).filter(|&i| i == 0 || m.lanes[i].has(d)).map(|i| { let l = m.lane_at(i, d); s * l[0] + l[1] }).fold(-1e9, f32::max); let out = (near + (far - near) * q) * ease; let x = s * (edge + out); let h = |x: f32, d: f32| m.height(x, -d); let y = h(x, d);
            let room = if n > 0 { 3.0 } else { 1.6 }; let grade = v3(h(x + room, d) - h(x - room, d), 0.0, h(x, d - room) - h(x, d + room)).len() / (2.0 * room); if grade > if n > 0 { 0.34 } else { 0.48 } || m.wet(x, -d) > 0.0 || m.gaping(x, d) { continue; }
            if had.iter().any(|p| (p.0 - x).hypot(p.1 - d) < 90.0) || m.things.iter().any(|t| (t.x - x).hypot(t.z + d) < t.w.max(t.l) + 7.0) { continue; }
            // On foot from the trail
            let steps = (out / 1.5) as usize + 4; let walk = |i: usize| x - s * 1.5 * i as f32; if (0..steps).any(|i| (h(walk(i), d) - h(walk(i + 1), d)) / 1.5 > 0.85 || m.gaping(walk(i), d) || m.wet(walk(i), -d) > 0.3) { continue; }
            // Facing wherever there is least in the way
            for t in -4..=4 { let go = v3(0.0, 0.0, -1.0).turn(UP, t as f32 * 0.3); let rise = [9.0f32, 14.0, 22.0, 35.0, 55.0, 90.0, 140.0, 220.0, 340.0].iter().map(|f| (h(x + go.x * f, d - go.z * f) - y - 0.9) / f).fold(-1.0, f32::max); let score = -rise - 0.7 * grade - 0.02 * (t as f32).abs(); if best.map_or(true, |b| score > b.0) { best = Some((score, v3(x, y, -d), go)); } }
        }
        let Some((_, p, go)) = best else { continue }; had.push((p.x, -p.z)); let side = v3(-go.z, 0.0, go.x);
        let mut put = |kind, at: V3, f: V3, w: f32, h: f32| { let y = m.height(at.x, at.z); let v = r.f(); m.add_thing(Thing { kind, x: at.x, y, z: at.z, dx: f.x, dz: f.z, w, l: w, h, tilt: 0.0, v, top: false }); };
        put(Kit::Seat, p, go, 1.6, (n > 0) as u8 as f32);
        if n == 0 { put(Kit::Cairn, p + side * 1.35 + go * 0.5, go, 0.3, 0.6); }
        // The others in a shallow curve to either side, so the place left is the one in the middle
        for k in 0..n { let u = (k / 2 + 1) as f32 * if k % 2 == 0 { 1.0 } else { -1.0 }; let a = u * 0.42; put(Kit::Calm, p + side * (3.9 * a.sin()) + go * (3.9 * (1.0 - a.cos())), go.turn(UP, 0.20 * u), 0.3, 1.0); }
    }
}

/// Everything that is not ridden for points: buildings, people, wood, lamps
fn dress(m: &mut Mountain, r: &mut Rng, human: f32) {
    let (len, face, n) = (m.len, m.face, m.lanes.len()); let mut h = Hand { m, r }; let busy = 0.55 + 0.65 * human; let quarter = std::f32::consts::FRAC_PI_2;
    // The top and the finish
    for s in [-1.0, 1.0] { h.crowd(0, -5.0, s * 7.5, 4); h.crowd(0, 5.0, s * 8.5, 2); h.put(0, 2.0, s * 6.2, Kit::Flag, 0.1, 0.1, 4.2, 0.0); for k in 0..3 { h.crowd(0, len + 5.0 + 9.0 * k as f32, s * 15.5, 5); h.put(0, len - 8.0 + 14.0 * k as f32, s * 13.4, Kit::Flag, 0.1, 0.1, 4.2, 0.0); } for k in 0..9 { h.put(0, len - 6.0 + 4.0 * k as f32, s * 13.0, Kit::Fence, 0.1, 2.0, 1.1, 0.0); } }
    h.put(0, len + 46.0, 24.0, Kit::Tent, 2.6, 3.2, 3.0, quarter); h.put(0, len + 30.0, -25.0, Kit::House, 7.0, 5.5, 5.4, -quarter); h.put(0, len + 58.0, -4.0, Kit::Lights, 14.0, 0.2, 6.0, 0.0); if matches!(face, Summit | Park | Forest | Lake | Cliffs) { h.put(0, -26.0, -13.0, Kit::House, 5.0, 4.0, 4.4, 0.0); } else { h.put(0, -22.0, 14.0, Kit::Cabin, 3.0, 3.6, 2.9, 0.0); }
    // Somewhere to stand about: a fire, a drink, spare boards and a telescope, at both ends
    h.put(0, -13.0, 8.5, Kit::Scope, 0.4, 0.4, 1.5, 0.0); h.put(0, -11.0, -8.5, Kit::Rack, 1.6, 0.3, 1.5, -quarter); h.ring(0, -17.0, 1.5); h.put(0, len + 52.0, 9.0, Kit::Scope, 0.4, 0.4, 1.5, 0.0); h.put(0, len + 36.0, 17.5, Kit::Stall, 2.0, 1.3, 2.6, quarter); h.put(0, len + 45.0, -15.0, Kit::Rack, 1.6, 0.3, 1.5, -quarter); h.ring(0, len + 41.0, -8.0); for k in 0..2 { h.put(0, len + 30.0 + 7.0 * k as f32, 11.0, Kit::Table, 0.9, 0.8, 0.8, 0.3 * k as f32); }
    for lane in 0..n {
        let l = h.m.lanes[lane].clone(); if l.way == Way::Rest { h.camp(lane); } if l.way == Way::Roofs { let mut d = l.d0 + 95.0; while d < l.d1 - 90.0 { if alone(h.m, lane, d, 19.0) { h.roof(lane, d, 0.0, 5.2, 8.0); } d += h.r.range(33.0, 44.0); } }
        // Watching the cliff, and at each fork
        if matches!(l.way, Way::Cliff | Way::Rim) { let w = l_width(h.m, lane, l.mark + 45.0); h.crowd(lane, l.mark + 45.0, l.side * (w + 2.5), 4); h.crowd(lane, l.mark - 6.0, -l.side * (l_width(h.m, lane, l.mark) - 1.0), 2); }
        let (a, b) = if lane == 0 { (120.0, len - 60.0) } else { (l.d0 + 110.0, l.d1 - 110.0) };
        let mut go = |step: f32, f: &mut dyn FnMut(&mut Hand, f32, f32, f32)| { let mut d = a + h.r.range(0.0, step); let mut s = if h.r.f() < 0.5 { 1.0 } else { -1.0 }; while d < b { if !(l.way == Way::Rest && (d - l.mark).abs() < 70.0) && l.way != Way::Tunnel { let w = l_width(h.m, lane, d); f(&mut h, d, s, w); } s = -s; d += step * h.r.range(0.7, 1.3); } };
        if lane == 0 && matches!(face, Summit | Cliffs | Glacier | Lake | Bay | Park) || matches!(l.way, Way::Bowl) { go(if face == Park { 260.0 } else { 125.0 }, &mut |h, d, s, _| { if h.m.pool.map_or(true, |p| (d - p.d).abs() > p.rd + 45.0) { h.isle(lane, d, s); } }); }
        if face == Chute && lane == 0 { go(105.0, &mut |h, d, s, _| if d > len * 0.70 && d < len - 180.0 { h.isle(0, d, s) }); }
        if !matches!(l.way, Way::Pipe | Way::Roofs | Way::Rest) { go(match face { Ridge | Chute | Canyon => 260.0, Glacier => 210.0, _ => 120.0 } / busy, &mut |h, d, s, _| h.pause(lane, d, s)); }
        match face {
            Forest => { go(62.0, &mut |h, d, s, w| { let u = s * h.r.range(0.5, 1.15) * w; let t = h.r.range(-0.5, 0.5) + quarter; h.put(lane, d, u, Kit::Logs, 1.2, 2.6, 1.25, t); }); go(260.0 / busy, &mut |h, d, s, w| { h.put(lane, d, s * (w + 7.0), Kit::Cabin, 3.2, 4.0, 3.1, s * quarter); h.crowd(lane, d + 7.0, s * (w + 1.5), 2); }); }
            Village => { go(17.0 / busy.min(1.0), &mut |h, d, s, w| { let (a, b, c) = (h.r.range(4.2, 6.4), h.r.range(4.0, 5.6), h.r.range(4.6, 8.8)); h.put(lane, d, s * (w + b + 2.4), Kit::House, a, b, c, s * quarter); }); go(34.0, &mut |h, d, s, w| { h.put(lane, d, s * (w - 0.6), Kit::Lamp, 0.1, 0.1, 4.4, 0.0); }); go(46.0, &mut |h, d, s, w| h.crowd(lane, d, s * (w - 0.4), 3)); go(85.0, &mut |h, d, _, w| { h.put(lane, d, 0.0, Kit::Lights, w + 1.5, 0.2, 6.6, 0.0); }); go(120.0, &mut |h, d, s, w| { h.put(lane, d, s * (w + 1.9), Kit::Stall, 1.9, 1.2, 2.6, s * quarter); }); if lane == 0 { for f in [0.22, 0.52] { let s = if h.r.f() < 0.5 { 1.0 } else { -1.0 }; for k in 0..6 { let d = len * f + 13.0 * k as f32; let w = l_width(h.m, 0, d); if h.put(0, d, s * (w + 9.0), Kit::Tower, 3.4, 3.4, 19.0, s * quarter) { break; } } } } }
            Park => { go(150.0, &mut |h, d, _, w| { h.put(lane, d, 0.0, Kit::Lights, w + 1.0, 0.2, 7.0, 0.0); }); go(88.0, &mut |h, d, s, w| { let u = s * h.r.range(0.6, 0.95) * w; let t = h.r.range(-0.12, 0.12); h.put(lane, d, u, Kit::Crate, 1.25, 3.05, 1.5, t); }); go(30.0, &mut |h, d, s, w| { h.put(lane, d, s * (w + 0.5), Kit::Flag, 0.1, 0.1, 4.0, 0.0); }); go(50.0 / busy, &mut |h, d, s, w| { h.crowd(lane, d, s * (w + 2.5), 5); for k in 0..4 { h.put(lane, d - 6.0 + 4.0 * k as f32, s * (w + 0.6), Kit::Fence, 0.1, 2.0, 1.1, 0.0); } }); go(330.0, &mut |h, d, s, w| { h.put(lane, d, s * (w + 7.0), Kit::Machine, 2.1, 3.4, 2.9, 0.4 * s); }); go(150.0, &mut |h, d, s, w| { h.put(lane, d, s * (w + 7.0), Kit::Tent, 2.2, 2.6, 2.6, s * quarter); }); }
            Quarry => { go(30.0, &mut |h, d, s, w| { let u = s * h.r.range(0.45, 1.0) * w; let t = h.r.range(-0.7, 0.7); let k = h.r.range(0.9, 2.1); h.put(lane, d, u, Kit::Block, k, k * 1.3, k * 1.1, t); }); go(62.0, &mut |h, d, s, w| { let u = s * h.r.range(0.6, 1.0) * w; let t = h.r.f() * 0.6; h.put(lane, d, u, Kit::Crate, 1.25, 3.05, 2.6, t); }); go(135.0, &mut |h, d, s, w| { h.put(lane, d, s * (w + 5.0), Kit::Machine, 2.3, 4.0, 3.4, 0.7 * s); h.crowd(lane, d + 9.0, s * (w - 1.0), 2); }); go(120.0, &mut |h, d, s, w| { h.put(lane, d, s * (w - 1.0), Kit::Lamp, 0.1, 0.1, 7.5, 0.0); }); }
            Canyon => { go(380.0, &mut |h, d, s, w| { if h.put(lane, d, s * (w - 1.5), Kit::Fire, 0.8, 0.8, 0.6, 0.0) { for k in 0..4 { let a = k as f32 * 1.4; h.put(lane, d + a.sin() * 2.4, s * (w - 1.5) + a.cos() * 2.4, Kit::Sitter, 0.3, 0.3, 1.75, a - quarter); } } }); if lane == 0 { go(240.0, &mut |h, d, _, w| { if alone(h.m, 0, d, 60.0) { h.put(0, d, 0.0, Kit::Arch, w + 12.0, 3.0, 15.0, 0.0); } }); } go(300.0, &mut |h, d, s, w| h.crowd(lane, d, s * (w - 0.5), 2)); }
            Glacier => { go(430.0, &mut |h, d, s, w| { for k in 0..3 { h.put(lane, d + 7.0 * k as f32, s * (w * 0.7 + 1.5 * (k % 2) as f32), Kit::Tent, 1.8, 2.3, 2.0, s * quarter); } h.crowd(lane, d + 6.0, s * (w * 0.7 - 5.0), 3); }); go(48.0, &mut |h, d, s, w| { h.put(lane, d, s * (w * 0.55).min(24.0), Kit::Flag, 0.1, 0.1, 2.6, 0.0); }); }
            Lake => { go(230.0 / busy, &mut |h, d, s, w| { h.put(lane, d, s * (w + 8.0), Kit::Cabin, 3.2, 4.0, 3.1, s * quarter); h.crowd(lane, d + 8.0, s * (w + 1.5), 2); }); }
            Bay => { go(170.0, &mut |h, d, s, w| { h.put(lane, d, s * (w + 8.0), Kit::Cabin, 3.2, 4.0, 3.1, s * quarter); }); }
            Summit | Ridge | Chute | Cliffs => { if face == Cliffs && lane == 0 { go(520.0, &mut |h, d, _, w| { if alone(h.m, 0, d, 60.0) && !h.m.steps.iter().any(|q| (q.0 - d).abs() < 30.0) { h.put(0, d, 0.0, Kit::Arch, w + 11.0, 3.0, 17.0, 0.0); } }); } go(if face == Summit { 240.0 } else { 380.0 } / busy, &mut |h, d, s, w| { if h.put(lane, d, s * (w + 7.0), Kit::Cabin, 2.8, 3.5, 2.9, s * quarter) { h.crowd(lane, d + 7.0, s * (w + 1.0), 3); } }); go(80.0, &mut |h, d, s, w| { h.put(lane, d, s * (w - 0.5), Kit::Flag, 0.1, 0.1, 2.6, 0.0); }); }
        }
        // Wood stacked by the way, where there is any
        if h.m.earth == Earth::Green && matches!(face, Summit | Lake | Bay | Cliffs) { let mut d = a + 0.35 * len * (lane == 0) as u8 as f32; while d < b { let s = if h.r.f() < 0.5 { 1.0 } else { -1.0 }; let u = s * h.r.range(0.7, 1.1) * l_width(h.m, lane, d); let t = quarter + h.r.range(-0.4, 0.4); if l.way != Way::Rest { h.put(lane, d, u, Kit::Logs, 1.2, 2.6, 1.25, t); } d += h.r.range(150.0, 260.0); } }
        // Something to knock over
        if !matches!(l.way, Way::Pipe | Way::Rest | Way::Roofs) { let mut d = a + h.r.range(20.0, 120.0); while d < b - 30.0 { let w = l_width(h.m, lane, d); let s = if h.r.f() < 0.5 { 1.0 } else { -1.0 }; let x0 = h.m.lane_at(lane, d)[0]; if !h.m.near_feature(h.m.path(d, lane), d, 50.0) && !h.m.near_feature(h.m.path(d, lane), d - 50.0, 50.0) { for k in 0..3 { let dd = d + 6.0 * k as f32; let u = h.m.path(dd, lane) - x0 + s * (w * 0.4).min(4.2); let t = h.r.f() * 0.8 - 0.4; h.put(lane, dd, u, Kit::Dummy, 0.4, 0.4, 1.3, t); } } d += h.r.range(170.0, 330.0); } }
    }
    if let Some(p) = h.m.pool { for k in 0..7 { let a = k as f32 * 0.9 + 0.4; let (d, u) = (p.d + p.rd * 0.62 * a.sin(), p.rx * 0.62 * a.cos()); let cold = h.m.snow(p.x, -p.d) > 0.5; if cold { if h.put(0, d, u, Kit::Hut, 1.3, 1.5, 2.3, a) { h.crowd(0, d + 2.0, u + 2.6, 2); } } else { h.put(0, d, u, Kit::Boat, 0.9, 2.6, 0.7, a); } } for k in 0..5 { let a = k as f32 * 1.25; h.crowd(0, p.d + p.rd * 0.35 * a.sin(), 20.0 + p.rx * 0.25 * a.cos(), 2); } }
    if face == Bay { for k in 0..27 { let d = len * 0.77 + 24.0 * k as f32; if d > len + 34.0 { break; } for s in [-1.0, 1.0] { if h.r.f() > busy { continue; } let w = l_width(h.m, 0, d); let (a, b, c) = (h.r.range(4.0, 5.8), h.r.range(3.8, 5.0), h.r.range(4.4, 6.8)); let set = h.r.range(2.0, 13.0); h.put(0, d, s * (w + b + set), Kit::House, a, b, c, s * quarter); if k % 3 == 0 { h.put(0, d, s * (w + 0.5), Kit::Lamp, 0.1, 0.1, 4.6, 0.0); } } } h.put(0, len + 52.0, 40.0, Kit::Tower, 2.6, 2.6, 21.0, 0.0); for k in 0..6 { let a = h.r.f(); h.put(0, len + 58.0 + 5.0 * a, -26.0 + 9.0 * k as f32 + if k > 2 { 12.0 } else { 0.0 }, Kit::Boat, 1.1, 3.2, 0.9, quarter * 0.4 * a); } }
    for i in 0..h.m.kickers.len() { let k = h.m.kickers[i]; if k.h > 2.3 && h.r.f() < 0.55 * busy { let d = -k.z + k.len + 16.0; let (lane, _) = h.m.nearest(k.x, d); let x = h.m.lane_at(lane, d)[0]; let s = if h.r.f() < 0.5 { 1.0 } else { -1.0 }; h.crowd(lane, d, k.x - x + s * (k.w + 6.5), 3); } }
}

/// Send a rider down from the top, or from `start`, as far as `end`. Returns them and how they were just before each of `marks`.
pub fn send(m: &Mountain, s: &Style, start: Option<Rider>, end: f32, mut trace: Option<&mut Vec<(V3, bool)>>, marks: &[f32]) -> (Rider, Vec<Rider>) {
    let mut r = start.unwrap_or_else(|| Rider::start(m, 0.0, 0)); let mut ev = vec![]; let t0 = r.t; let mut seen: Vec<Option<Rider>> = vec![None; marks.len()];
    while !r.finished && r.d() < end && r.t - t0 < 420.0 { let i = follow(m, &r, s); r.step(m, i, &mut ev); if let Some(k) = trace.as_mut() { k.push((r.p, r.air)); } for (k, d) in marks.iter().enumerate() { if seen[k].is_none() && r.d() > *d { seen[k] = Some(r.clone()); } } ev.clear(); }
    (r, seen.into_iter().flatten().collect())
}

impl Course {
    pub fn new(f: &Facts, face: Face, day: i64, theme: &[Tone]) -> Course {
        let mut m = Mountain::at(f, face); let mut path = vec![]; let mut n = 0; let marks: Vec<f32> = m.lanes[1..].iter().map(|l| l.d0 - 20.0).collect(); let mut sides: Vec<Vec<(V3, bool)>> = vec![];
        let run = loop {
            let mut r = Rng::new(hash(&[(f.lat * 10.0).round() as i64, (f.lon * 10.0).round() as i64, day, face as i64, n, 7002])); build(&mut m, &mut r, f.human); path.clear(); sides.clear();
            let (run, from) = send(&m, &Style::plain(), None, 1e9, Some(&mut path), &marks); let mut good = run.falls == 0 && run.finished;
            if good { for (k, q) in from.into_iter().enumerate() { let mut t = vec![]; let end = m.lanes[k + 1].d1 + 40.0; let before = q.falls; let (e, _) = send(&m, &Style { pick: 2 << k, ..Style::plain() }, Some(q), end, Some(&mut t), &[]); if e.falls > before || e.d() < end && !e.finished { if std::env::var("WHY").is_ok() { println!("{face:?} {:?}: fell {} at {:.0} of {:.0}..{:.0}, wall {:?} obstacle {:?}", m.lanes[k + 1].way, e.falls - before, e.d(), m.lanes[k + 1].d0, m.lanes[k + 1].d1, m.wall(e.p), m.obstacle(e.p).map(|o| (o.0, o.2.h))); } good = false; break; } sides.push(t); } }
            if good || n >= 15 { break run; } n += 1;
        };
        let (show, _) = send(&m, &Style { flair: 0.8, seed: 5, ..Style::plain() }, None, 1e9, None, &[]);
        // The tune, over and over with a breath between, where a rider at a natural pace would be on each note
        const BEAT: f32 = 0.78; let mut notes: Vec<Note> = vec![]; let mut t0 = 5.0; let mut phrase = 0u8; let mut id = 0u16; let long = theme.last().map_or(8.0, |x| x.at + x.len);
        while t0 + long * BEAT < run.t - 6.0 {
            for (k, tone) in theme.iter().enumerate() {
                let at = t0 + tone.at * BEAT; let Some(&(p, air)) = path.get((at / DT) as usize) else { continue }; let d = -p.z; let mut q = p;
                // Off to one side here and there, but never near a jump
                if !air && !m.near_feature(p.x, d, 60.0) && !m.near_feature(p.x, d - 45.0, 45.0) { q.x += (l_width(&m, 0, d) * 0.3).min(4.6) * noise(at / 3.1, 0.5, m.seed ^ 77) * smooth(200.0, 320.0, d); q.y = m.height(q.x, q.z); if m.obstacle(q).map_or(false, |o| o.0 < 2.4) || m.wall(q).map_or(false, |o| o.0 < 2.4) { q = p; } }
                notes.push(Note { p: q + UP * 0.95, tone: k as u8, phrase, id, lane: 0 });
                for (i, l) in m.lanes.iter().enumerate().skip(1) { if d < l.d0 || d > l.d1 || sides.len() < i { continue; } let s = &sides[i - 1]; let j = s.partition_point(|x| -x.0.z < d); if let Some(&(b, _)) = s.get(j) { if (b.x - p.x).abs() > 9.0 { notes.push(Note { p: b + UP * 0.95, tone: k as u8, phrase, id, lane: i as u8 }); } } }
                id += 1;
            }
            t0 += (long + 3.0).max(12.0) * BEAT; phrase = phrase.wrapping_add(1);
        }
        Course { m, notes, count: id as usize, par: run.t, points: show.score.max(3000.0), tries: n as u32 }
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*; use crate::mountain::tests::facts;
    pub fn tune() -> Vec<Tone> { (0..9).map(|k| Tone { at: k as f32 * 1.0 + (k / 3) as f32, len: 1.0, step: [0, 2, 4][k % 3] }).collect() }
    #[test]
    fn every_course_can_be_finished() {
        let many = std::env::var("PLACES").ok().and_then(|x| x.parse().ok()).unwrap_or(20); let mut bad = 0;
        for face in FACES {
            let (mut worst, mut redo) = (0, 0); let mut time = [1e9f32, 0.0]; let mut pts = [1e9f32, 0.0]; let (mut top, mut airs, mut jumps, mut rails, mut things, mut drop) = (0f32, 0.0, 0, 0, 0, 0.0);
            for k in 0..many { let f = facts(-82.0 + (k as f64 * 29.3) % 165.0, (k as f64 * 77.7) % 360.0 - 180.0);
                let c = Course::new(&f, face, 20000 + k, &tune()); worst = worst.max(c.tries); redo += (c.tries > 0) as u32; let mut path = vec![]; let (r, _) = send(&c.m, &Style::plain(), None, 1e9, Some(&mut path), &[]); airs += path.iter().filter(|p| p.1).count() as f32 * DT / r.t / many as f32;
                if !r.finished || c.tries >= 15 { bad += 1; println!("  {face:?} {k}: finished {} falls {}, tries {}, at {:?}", r.finished, r.falls, c.tries, r.p); } time = [time[0].min(r.t), time[1].max(r.t)]; top = top.max(r.top); pts = [pts[0].min(c.points), pts[1].max(c.points)]; jumps += c.m.kickers.len() - c.m.rails.len(); rails += c.m.rails.len(); things += c.m.things.len(); drop += c.m.height(0.0, 0.0) / many as f32;
                assert!(c.count > 25, "{face:?} {k}: {} notes", c.count);
            }
            println!("{face:?}: {redo} rebuilt, most tries {worst}; {time:.0?} s; top {top:.0} m/s; points {pts:.0?}; in the air {airs:.2}; {} jumps {} rails {} things; down {drop:.0} m", jumps / many as usize, rails / many as usize, things / many as usize);
        }
        assert_eq!(bad, 0);
    }
    /// Every location has somewhere to sit, most have several, and they are in the same place tomorrow
    #[test]
    fn there_is_somewhere_to_be_still() {
        let (mut none, mut kept, mut all) = (0, 0, 0);
        for face in FACES { let (mut groups, mut lone, mut out) = (0, 0, 0.0f32); for k in 0..12 { let f = facts(-70.0 + (k as f64 * 29.3) % 140.0, (k as f64 * 77.7) % 360.0 - 180.0); let mut seats = |day| { let c = Course::new(&f, face, day, &tune()); let v: Vec<Thing> = c.m.things.iter().filter(|t| t.kind == Kit::Seat).cloned().collect(); for t in &v { out += c.m.nearest(t.x, -t.z).1; assert!(c.m.nearest(t.x, -t.z).1 > 2.0 && c.m.nearest(t.x, -t.z).1 < 140.0); } v };
                let (a, b) = (seats(20000), seats(20001)); groups += a.iter().filter(|t| t.h > 0.5).count(); lone += a.iter().filter(|t| t.h < 0.5).count(); none += a.is_empty() as u32; all += a.len(); kept += a.iter().filter(|t| b.iter().any(|u| (u.x - t.x).hypot(u.z - t.z) < 0.5)).count(); }
            println!("{face:?}: groups {:.1}, alone {:.1}, {:.0} m out", groups as f32 / 12.0, lone as f32 / 12.0, out / (2 * (groups + lone)).max(1) as f32); }
        println!("nowhere: {none} of 144; same tomorrow: {kept} of {all}"); assert!(none == 0);
    }
    #[test]
    fn a_day_changes_the_course_but_not_the_mountain() {
        let f = facts(40.8, -74.2); let (a, b, c) = (Course::new(&f, Summit, 1, &tune()), Course::new(&f, Summit, 1, &tune()), Course::new(&f, Summit, 2, &tune()));
        assert_eq!(a.m.kickers.len(), b.m.kickers.len()); assert_eq!(a.m.kickers[0].x, b.m.kickers[0].x); assert_ne!(a.m.kickers[0].x, c.m.kickers[0].x); assert_eq!(a.m.height(200.0, -30.0), c.m.height(200.0, -30.0));
    }
    #[test]
    fn every_fork_leads_somewhere() { for face in FACES { let m = Mountain::at(&facts(40.8, -74.2), face); assert!(m.lanes.len() >= 4, "{face:?}"); for l in &m.lanes[1..] { let d = 0.5 * (l.d0 + l.d1); let i = m.lanes.iter().position(|x| std::ptr::eq(x, l)).unwrap(); let (a, b) = (m.lane_at(i, d), m.lane_at(0, d)); assert!((a[0] - b[0]).abs() > a[1] + b[1], "{face:?} {:?}: {a:?} {b:?}", l.way); let e = m.lane_at(i, l.d1 - 2.0); let g = m.lane_at(0, l.d1 - 2.0); assert!((e[0] - g[0]).abs() < 2.5 && (e[2] - g[2]).abs() < 3.0, "{face:?} {:?} does not rejoin: {e:?} {g:?}", l.way); } } }
}
