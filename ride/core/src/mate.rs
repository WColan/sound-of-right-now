//! Someone who has come along: they ride beside you, stop when you stop, get off and walk when you do, and never count for anything in a race.
use crate::math::*;
use crate::mountain::*;
use crate::ride::*;
use std::f32::consts::{PI, TAU};

/// How someone goes down. See `WAYS` in web/src/people.js.
#[derive(Clone, Copy, Debug)]
pub struct Way { /// Metres to the right of your line, or left below nothing, and ahead of you
    pub side: f32, pub ahead: f32, /// Metres from side to side, and seconds for there and back
    pub swing: f32, pub beat: f32, /// The fastest they like to go, in metres a second; 0 for as fast as you
    pub most: f32, /// How likely a trick in the air is, a jump from nothing, and a tuck
    pub flair: f32, pub hop: f32, pub tuck: f32, pub seed: u32 }
/// Someone to keep clear of: where, and how fast they are going
pub type Other = (V3, V3);

pub struct Mate { pub r: Rider, pub was: Rider, pub seat: Option<(V3, f32)>, way: Way, /// Their place in a group, or 0 for someone you have agreed to do something with
    k: usize, /// The fastest they will go, whatever you do; 0 for as fast as you
    pub pace: f32, /// Said goodbye: down the mountain by themself
    pub away: bool, stuck: f32, walking: bool, tap: u8, /// Crouched for a jump, which way it will turn, and when the next may be
    dip: f32, twist: f32, rest: f32 }
fn wrap(a: f32) -> f32 { (a + TAU * 0.5).rem_euclid(TAU) - TAU * 0.5 }
fn flat(v: V3) -> V3 { v3(v.x, 0.0, v.z) }

impl Mate {
    pub fn new(m: &Mountain, kit: u8, x: f32, z: f32, yaw: f32, foot: bool, pace: f32, me: &Rider) -> Mate {
        let mut r = Rider::start(m, 0.0, kit); r.open = true; r.p = v3(x, m.floor_height(v3(x, 1e4, z)), z); r.v = V3::default(); r.yaw = yaw; r.fwd = v3(yaw.sin(), 0.0, -yaw.cos()); r.foot = foot; let side = if x < me.p.x { -1.0 } else { 1.0 };
        Mate { was: r.clone(), r, seat: None, way: Way { side: side * 2.7, ahead: 3.5, swing: 0.0, beat: 5.0, most: 0.0, flair: 0.0, hop: 0.0, tuck: 0.0, seed: 0 }, k: 0, pace, away: false, stuck: 0.0, walking: false, tap: 0, dip: 0.0, twist: 0.0, rest: 4.0 }
    }
    /// One of a group, riding in a way of their own
    pub fn join(mut self, k: usize, way: Way) -> Mate { self.k = k; self.way = way; self.r.t = way.seed as f32 * 0.37 % 20.0; self.was = self.r.clone(); self }
    fn dice(&self, k: i32) -> f32 { cell(k, (self.r.t * 3.0) as i32, self.way.seed) }
    /// Up from where they were sitting
    pub fn stand(&mut self, m: &Mountain, x: f32, z: f32) { if self.seat.take().is_some() { let r = &mut self.r; r.p = v3(x, m.height(x, z), z); r.v = V3::default(); r.foot = true; r.parked = false; self.was = self.r.clone(); } }
    /// Somewhere else at once, where nobody is looking
    fn put(&mut self, m: &Mountain, p: V3, v: V3, foot: bool) { let r = &mut self.r; r.p = v3(p.x, m.floor_height(v3(p.x, p.y + 30.0, p.z)), p.z); r.v = v; r.yaw = if v.len() > 1.0 { v.x.atan2(-v.z) } else { r.yaw }; r.foot = foot; r.parked = false; r.air = false; r.rail = -1; r.down = 0.0; r.rise = 0.0; r.flip = 0.0; r.spin = 0.0; r.skid = 0.0; self.stuck = 0.0; self.was = self.r.clone(); }
    /// Behind you on the way you are taking
    fn catch_up(&mut self, m: &Mountain, me: &Rider) { let d = (me.d() - 30.0 - 6.0 * self.k as f32).max(-20.0); let lane = m.nearest(me.p.x, me.d()).0; let x = m.path(d, lane); let go = m.toward(d, lane); self.put(m, v3(x, me.p.y + 30.0, -d), go * me.v.len().clamp(5.0, 26.0), false); }

    /// `seated`: you are sitting, or being carried. `view`: the way your camera faces.
    pub fn tick(&mut self, m: &Mountain, me: &Rider, others: &[Other], seated: bool, view: f32) {
        self.was = self.r.clone(); if let Some((p, yaw)) = self.seat { let r = &mut self.r; r.p = p; r.v = V3::default(); r.yaw = yaw; r.fwd = v3(yaw.sin(), 0.0, -yaw.cos()); r.up = UP; r.t += DT; return; }
        if self.away { let i = if self.r.foot { self.tap = (self.tap + 1) % 24; Input { jump: (self.tap < 12) as u8 as f32, ..Default::default() } } else if self.r.parked && !self.r.finished { Input { pitch: -1.0, ..Default::default() } } else { follow(m, &self.r, &Style::plain()) }; self.r.step(m, i, &mut vec![]); return; }
        let to = flat(me.p - self.r.p); let far = to.len(); let gap = me.d() - self.r.d(); let afoot = me.foot || seated; let halt = afoot || me.parked || me.down > 0.0;
        if !halt && self.pace == 0.0 && (gap > 85.0 || gap < -110.0 || to.x.abs() > 55.0) { self.catch_up(m, me); return; }
        if halt && far > 110.0 && gap > 0.0 { self.catch_up(m, me); return; }
        // Standing where they can get no nearer: next seen just behind you
        let want = far > 5.0 && (halt || self.r.foot); self.stuck = if want && flat(self.r.v).len() < 0.5 { self.stuck + DT } else { (self.stuck - DT).max(0.0) }; if self.stuck > 5.0 { let a = view + if self.k > 0 { (self.k as f32 - 2.5) * 0.3 } else { 0.0 }; let p = me.p - v3(a.sin(), 0.0, -a.cos()) * (6.5 + 0.4 * self.k as f32); if halt && !m.gaping(p.x, -p.z) && m.obstacle(p).map_or(true, |o| o.0 > 0.4) && m.wall(p).map_or(true, |o| o.0 > 0.4) { self.put(m, p, V3::default(), afoot); return; } self.stuck = 0.0; if !halt { self.catch_up(m, me); return; } }
        let mut ev = vec![]; let i = if self.r.foot { self.on_foot(me, others, to, far, gap, halt) } else { self.on_board(m, me, others, to, far, gap, halt, afoot) }; self.r.step(m, i, &mut ev);
        // They give way, never you
        for (p, v) in std::iter::once(&(me.p, me.v)).chain(others) { let g = flat(self.r.p - *p); let l = g.len(); if l < 0.95 && l > 0.01 && (self.r.p.y - p.y).abs() < 1.3 && self.r.down <= 0.0 { let n = g * (1.0 / l); self.r.p += n * (0.95 - l).min(0.06); let into = self.r.v.dot(n) - v.dot(n); if into < 0.0 { self.r.v = self.r.v - n * (into * 0.8); } } }
    }
    fn on_foot(&mut self, me: &Rider, others: &[Other], to: V3, far: f32, gap: f32, halt: bool) -> Input {
        // Back on the board once you are, or if you are a long way below
        if !halt || !me.foot && gap > 14.0 { self.tap = (self.tap + 1) % 24; return Input { jump: (self.tap < 12) as u8 as f32, ..Default::default() }; } self.tap = 12;
        if self.k > 0 { // In a group they stand round you, not on top of one another
            let near = 1.9 + 0.33 * self.k as f32; self.walking = if self.walking { far > near } else { far > near + 1.3 }; let mut w = if self.walking { to * ((0.35 + (far - near) * 0.5).min(1.0) / far) } else if far < 1.3 { to * (-0.5 / far.max(0.1)) } else { V3::default() };
            for (p, _) in others { let g = flat(self.r.p - *p); let l = g.len(); if l < 1.5 && l > 0.01 { w += g * ((1.5 - l) * 0.8 / l); } } let l = w.len().min(1.0);
            return Input { view: if l > 0.01 { w.x.atan2(-w.z) } else { 0.0 }, pitch: -l, boost: (self.walking && (far > 7.0 || flat(me.v).len() > 3.9)) as u8 as f32, ..Default::default() }; }
        self.walking = if self.walking { far > 2.0 } else { far > 3.1 }; let mut i = Input { view: to.x.atan2(-to.z), ..Default::default() };
        if far < 1.15 { i.pitch = 0.45; } else if self.walking { i.pitch = -(0.25 + (far - 1.6) * 0.5).min(1.0); if far > 7.0 || flat(me.v).len() > 3.9 { i.boost = 1.0; } } i
    }
    fn on_board(&mut self, m: &Mountain, me: &Rider, others: &[Other], to: V3, far: f32, gap: f32, halt: bool, afoot: bool) -> Input {
        let r = &self.r; let v = r.v.len(); let d = r.d(); let mut i = Input::default(); let (k, way) = (self.k as f32, self.way); if r.down > 0.0 { return i; } if k > 0.0 && r.air { return self.in_the_air(); }
        // Close enough to someone who has stopped, or gone past them
        if halt && (gap < 3.0 + v * 0.25 + 0.6 * k || far < 4.0) { if !r.parked { i.brake = 1.0; } else if afoot || gap < -7.0 { i.brake = 1.0; } return i; } if r.parked { if !halt && v3(me.v.x, 0.0, me.v.z).len() > 1.2 || gap > 9.0 { i.pitch = -1.0; } else if afoot { i.brake = 1.0; } return i; }
        // Which line: yours, a little to one side of it, or straight over a ramp behind you
        let lane = m.nearest(me.p.x, me.d()).0; let look = 8.0 + v * 0.72; let near = m.near_feature(r.p.x, d, 50.0); let room = m.lane_at(lane, d + look)[1]; let mine = (me.p.x - m.path(me.d(), lane)) * (1.0 - smooth(25.0, 60.0, gap.abs()));
        let line = m.path(d + look, lane); let mut off = if near { 0.0 } else { (mine + way.side).clamp(-room * 0.75, room * 0.75) }; let mut clear = true; if (1..4).any(|k| { let t = k as f32 / 3.0; let p = v3(r.p.x + (line + off - r.p.x) * t, 0.0, -(d + look * t)); m.obstacle(p).map_or(false, |o| o.0 < 1.3) || m.wall(v3(p.x, m.height(p.x, p.z), p.z)).map_or(false, |o| o.0 < 1.2) }) { off = 0.0; clear = false; }
        // From side to side in their own time, as a turn away from that line
        let free = clear && !near && !halt && k > 0.0; let u = r.p.x - m.path(d, lane); let sway = if free { let a = TAU / way.beat; let s = (way.swing * a * (r.t * a).cos() / v.max(5.0)).clamp(-0.85, 0.85); if u.abs() > room * 0.8 && s * u > 0.0 { 0.0 } else { s } } else { 0.0 };
        i.steer = (wrap((line + off - r.p.x).atan2(look) + sway - r.yaw) * 2.4).clamp(-1.0, 1.0); if r.air { i.steer = 0.0; return i; }
        if far < 2.4 && gap.abs() < 3.0 { i.steer = (i.steer - to.x.signum() * 0.5 * (1.0 - far / 2.4)).clamp(-1.0, 1.0); }
        for (p, u) in others { let ahead = p.z - r.p.z + (u.z - r.v.z) * 0.5; let off = p.x - r.p.x + (u.x - r.v.x) * 0.5; if ahead.abs() < 4.0 && off.abs() < 2.2 { i.steer = (i.steer - if off.abs() < 0.05 { 0.4 } else { off.signum() * 0.5 * (1.0 - off.abs() / 2.2) }).clamp(-1.0, 1.0); } }
        // How fast: enough to stay just ahead, where you can see them, or in a place of their own, and well apart where only one can go at a time
        let slot = if near { if k > 0.0 { 6.0 + 4.5 * k } else if gap < 1.0 { -7.0 } else { 10.0 } } else { -way.ahead }; let mut go = if halt { ((gap - 2.0) * 0.55).clamp(2.5, 16.0) } else { (me.v.len() + (gap - slot) * 0.45).max(2.0) }; if self.pace > 0.0 { go = go.min(self.pace); } if way.most > 0.0 { go = go.min(way.most + ((gap - 14.0).max(0.0) * 0.45).min(10.0)); }
        if v < go - 0.8 { i.pitch = -(0.6 + 0.4 * way.tuck) * (1.0 - i.steer.abs()); if v < go - 2.5 && self.pace == 0.0 && (way.most == 0.0 || gap > 10.0 || v < 4.0) { i.boost = 1.0; self.r.meter = self.r.meter.max(0.3); } } else if v > go + 0.6 { i.brake = ((v - go) / 5.0).clamp(0.12, 0.85); } else if way.tuck > 0.5 && i.steer.abs() < 0.3 { i.pitch = -1.0; }
        // A jump because they feel like it, where there is room for one
        if k > 0.0 { self.rest -= DT; if self.dip > 0.0 { self.dip -= DT; i.jump = 1.0; i.brake = 0.0; i.pitch = 0.0; i.steer = if self.dip < 0.24 { self.twist } else { 0.0 }; } else if self.rest < 0.0 { self.rest = 2.2 + 5.0 * self.dice(1); if free && self.dice(2) < way.hop && v > 7.0 && u.abs() < room * 0.7 { self.dip = 0.38; self.twist = if self.dice(3) < way.flair * 0.8 { if self.dice(4) < 0.5 { 1.0 } else { -1.0 } } else { 0.0 }; } } } i
    }
    /// What there is time for, decided once a jump
    fn in_the_air(&self) -> Input {
        let r = &self.r; let mut i = Input::default(); let f = self.way.flair; let k = cell((r.p.x - r.v.x * r.air_time) as i32 / 3, (r.p.z - r.v.z * r.air_time) as i32 / 6, self.way.seed); let whole = r.eta + r.air_time; if self.twist != 0.0 && whole > 0.4 && whole < 1.0 { if r.turned.abs() < PI - 1.0 { i.steer = self.twist; } return i; }
        let brave = whole - 0.35 - (1.0 - f) * 1.2; if f > 0.0 && brave > 0.3 { let turns = ((brave * (0.5 + 0.5 * k) * 6.0) / PI).floor().min(6.0); let way = if k > 0.5 { 1.0 } else { -1.0 }; if k * 7.0 % 1.0 > 0.35 { if r.turned.abs() < turns * PI - 0.9 { i.steer = way; } } else if brave > 0.75 && r.flip.abs() < TAU * 0.62 { i.pitch = way; } if r.air_time > 0.25 && r.eta > 0.3 { i.grab = 1 + (k * 40.0) as u8 % 5; } } i
    }
}

#[cfg(test)]
mod tests {
    use super::*; use crate::course::*; use crate::mountain::tests::facts;
    fn hill(face: Face) -> Course { Course::new(&facts(40.8, -74.2), face, 20814, &crate::course::tests::tune()) }
    fn beside(m: &Mountain, me: &Rider, pace: f32) -> Mate { Mate::new(m, 0, me.p.x + 2.5, me.p.z + 1.0, 0.0, false, pace, me) }
    #[test]
    fn they_stay_with_you() {
        let (mut all, mut near, mut falls, mut jumps, mut touch) = (0, 0, 0, 0, 0); for (n, face) in FACES.into_iter().enumerate() { let c = hill(face); let m = &c.m; for k in 0..4u32 { let mut me = Rider::start(m, 0.0, 0); let mut q = beside(m, &me, 0.0); let mut ev = vec![]; let s = Style { pick: if k == 0 { 0 } else { 1 << k }, lane: [0.0, 4.0, -4.0, 2.0][k as usize], ..Style::plain() }; let mut last = q.r.p; let (mut a, mut b) = (0, 0);
            while !me.finished && me.t < 260.0 { let mut i = follow(m, &me, &s); i.steer = (i.steer + 0.35 * (me.t * 1.3).sin()).clamp(-1.0, 1.0); if (me.t * 0.21).sin() > 0.7 && me.v.len() > 9.0 { i.brake = 0.5; } if (me.t * 0.17).cos() > 0.8 { i.boost = 1.0; me.meter = 1.0; } me.step(m, i, &mut ev); q.tick(m, &me, &[], false, 0.0); let far = (q.r.p - me.p).len(); assert!(far.is_finite() && q.r.v.len() < 70.0); a += 1; b += (far < 25.0) as i32; touch += (far < 0.6) as i32; jumps += ((q.r.p - last).len() > 2.0) as i32; last = q.r.p; }
            all += a; near += b; falls += q.r.falls; if (b as f32) < 0.75 * a as f32 { println!("location {n} way {k}: near {:.0}% of the time, {} falls", 100.0 * b as f32 / a as f32, q.r.falls); } } }
        println!("near for {:.1}% of the time, {falls} falls and {jumps} catches up in 48 runs, touching for {:.2}%", 100.0 * near as f32 / all as f32, 100.0 * touch as f32 / all as f32); assert!(near as f32 > 0.88 * all as f32 && falls < 40 && touch * 200 < all);
    }
    #[test]
    fn they_stop_walk_and_ride_when_you_do() {
        let mut worst = [0.0f32; 4]; for face in FACES { let c = hill(face); let m = &c.m; for stop in [0.3, 0.6] { let mut me = Rider::start(m, 0.0, 0); let mut q = beside(m, &me, 0.0); let mut ev = vec![];
            let mut run = |me: &mut Rider, q: &mut Mate, secs: f32, f: &mut dyn FnMut(&Rider) -> Input| { let t = me.t; while me.t - t < secs { let i = f(me); me.step(m, i, &mut ev); q.tick(m, me, &[], false, i.view); } (q.r.p - me.p).len() };
            while me.d() < m.len * stop { run(&mut me, &mut q, 0.1, &mut |r| follow(m, r, &Style::plain())); }
            let a = run(&mut me, &mut q, 12.0, &mut |r| Input { brake: if r.parked { 0.0 } else { 1.0 }, ..Default::default() }); assert!(me.parked && (a < 14.0 || q.r.foot && a < 40.0), "{face:?}: {a} m off, moving at {}", q.r.v.len()); // already there, or walking back up
            let b = run(&mut me, &mut q, 14.0, &mut |r| Input { pitch: if r.foot { 0.0 } else { 1.0 }, ..Default::default() }); assert!(me.foot && q.r.foot, "{face:?}: should both be on foot, {b} m apart");
            let up = me.p; let e = run(&mut me, &mut q, 25.0, &mut |_| Input { pitch: -1.0, view: std::f32::consts::PI, ..Default::default() }); let _ = up; assert!(q.r.foot);
            let g = { run(&mut me, &mut q, 0.3, &mut |_| Input { jump: 1.0, ..Default::default() }); run(&mut me, &mut q, 12.0, &mut |r| follow(m, r, &Style::plain())) }; assert!(!q.r.foot && !me.foot); for (w, x) in worst.iter_mut().zip([a, b, e, g]) { *w = w.max(x); } } }
        println!("furthest apart, metres: stopped {:.1}, on foot {:.1}, after a walk {:.1}, riding again {:.1}", worst[0], worst[1], worst[2], worst[3]); assert!(worst[1] < 6.0 && worst[2] < 9.0 && worst[3] < 45.0);
    }
    #[test]
    fn after_a_goodbye_they_ride_off() { for face in FACES { let c = hill(face); let m = &c.m; for foot in [false, true] { let me = Rider::start(m, 0.0, 0); let mut q = Mate::new(m, 0, me.p.x + 2.5, me.p.z + 1.0, 0.0, foot, 0.0, &me); q.away = true; for _ in 0..120 * 40 { q.tick(m, &me, &[], false, 0.0); } assert!(q.r.d() > 150.0 && !q.r.foot, "{face:?} {foot}: only {:.0} m", q.r.d()); } } }
    fn ways() -> [Way; 5] { let w = |side, ahead, swing, beat, most, flair, hop, tuck, seed| Way { side, ahead, swing, beat, most, flair, hop, tuck, seed }; [w(-4.2, -1.0, 3.2, 5.4, 17.0, 0.0, 0.0, 0.0, 3), w(4.6, 4.0, 4.6, 4.4, 0.0, 0.1, 0.0, 0.0, 14), w(-3.0, 12.0, 0.2, 6.0, 0.0, 0.1, 0.0, 1.0, 159), w(3.8, 6.0, 1.8, 3.8, 0.0, 0.95, 0.55, 0.0, 26), w(2.8, -7.0, 2.4, 4.8, 12.0, 0.0, 0.0, 0.0, 53)] }
    /// Carving, straight and fast, tricks and careful, all at once, on every mountain
    #[test]
    fn four_of_them_stay_with_you() {
        let (mut all, mut near, mut falls, mut touch, mut jumps) = (0, [0; 4], [0; 4], 0, 0); let mut feet = 0f32; for face in FACES { let c = hill(face); let m = &c.m; let mut me = Rider::start(m, 0.0, 0); me.open = true; let mut ev = vec![]; let mut q: Vec<Mate> = (0..4).map(|k| Mate::new(m, (k % 2) as u8, me.p.x + [2.4, -2.4, 4.2, -4.2][k], me.p.z + 1.0, 0.0, false, 0.0, &me).join(k + 1, ways()[k + 1])).collect();
            let mut step = |me: &mut Rider, q: &mut Vec<Mate>, i: Input| { me.step(m, i, &mut ev); for k in 0..4 { let o: Vec<Other> = q.iter().enumerate().filter(|(j, _)| *j != k).map(|(_, q)| (q.r.p, q.r.v)).collect(); let was = q[k].r.p; q[k].tick(m, me, &o, false, i.view); jumps += ((q[k].r.p - was).len() > 2.0) as i32; assert!(q[k].r.p.len().is_finite() && q[k].r.v.len() < 70.0); touch += o.iter().any(|(p, _)| (*p - q[k].r.p).len() < 0.6) as i32; } };
            while me.d() < m.len * 0.7 && me.t < 200.0 { let mut i = follow(m, &me, &Style::plain()); i.steer = (i.steer + 0.35 * (me.t * 1.3).sin()).clamp(-1.0, 1.0); if (me.t * 0.21).sin() > 0.7 && me.v.len() > 9.0 { i.brake = 0.5; } step(&mut me, &mut q, i); all += 1; for k in 0..4 { near[k] += ((q[k].r.p - me.p).len() < 32.0) as i32; } }
            for k in 0..4 { falls[k] += q[k].r.falls; } let t = me.t; while me.t - t < 34.0 { let i = if me.t - t < 12.0 { Input { brake: if me.parked { 0.0 } else { 1.0 }, ..Default::default() } } else { Input { pitch: if me.foot { 0.0 } else { 1.0 }, ..Default::default() } }; step(&mut me, &mut q, i); } assert!(me.foot && q.iter().all(|q| q.r.foot), "{face:?}: all on foot"); feet = feet.max(q.iter().map(|q| (q.r.p - me.p).len()).fold(0.0, f32::max)); }
        let pc: Vec<i32> = near.iter().map(|n| n * 100 / all).collect(); println!("four at once: near for {pc:?}%, falls {falls:?}, {jumps} catches up, touching {:.2}%, furthest off on foot {feet:.1} m", 25.0 * touch as f32 / all as f32); assert!(pc[..3].iter().all(|p| *p > 75) && pc[3] > 20 && falls.iter().sum::<u32>() < 60 && touch * 40 < all && feet < 9.0);
    }
    #[test]
    fn everyone_rides_their_own_way() {
        let c = hill(Face::Summit); let m = &c.m; let mut seen = vec![]; for (k, w) in ways().into_iter().enumerate() { let mut me = Rider::start(m, 0.0, 0); let mut q = beside(m, &me, 0.0).join(1, w); let mut ev = vec![]; let (mut top, mut air, mut turns, mut last, mut ahead, mut n) = (0f32, 0, 0, 0f32, 0f32, 0); while me.d() < m.len - 40.0 && me.t < 90.0 { let i = follow(m, &me, &Style::plain()); me.step(m, i, &mut ev); q.tick(m, &me, &[], false, 0.0); let r = &q.r; top = top.max(r.v.len()); air += r.air as u32; if r.lean.abs() > 0.15 && r.lean.signum() != last { turns += 1; last = r.lean.signum(); } ahead += r.d() - me.d(); n += 1; }
            println!("way {k}: top {:.0} km/h, {:.0} turns a minute, {:.0}% in the air, {:.0} m ahead", top * 3.6, turns as f32 * 60.0 / me.t, air as f32 * 100.0 / n as f32, ahead / n as f32); seen.push((top, turns, air, ahead / n as f32)); } assert!(seen[4].0 < seen[2].0 && seen[2].3 > seen[4].3 + 4.0 && seen[3].2 > seen[0].2, "{seen:?}");
    }
    #[test]
    fn someone_slow_stays_slow() { let c = hill(Face::Summit); let m = &c.m; let mut me = Rider::start(m, 0.0, 0); let mut q = beside(m, &me, 7.0); let mut ev = vec![]; let mut top = 0f32; while me.t < 60.0 { let mut i = follow(m, &me, &Style::plain()); i.pitch = 0.0; if me.v.len() > 7.0 { i.brake = 0.5; } me.step(m, i, &mut ev); q.tick(m, &me, &[], false, 0.0); if me.t > 5.0 && q.r.air_time < 0.1 { top = top.max(q.r.v.len()); } } println!("top {:.0} km/h, {:.0} m apart after a minute at {:.0} km/h", top * 3.6, (q.r.p - me.p).len(), me.v.len() * 3.6); assert!(top < 13.0 && (q.r.p - me.p).len() < 30.0); }
}
