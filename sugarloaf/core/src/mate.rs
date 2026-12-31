//! Those who have come along. Each rides in a way of their own beside you, wherever on the mountain you go: they stop when you stop, walk or climb when you do, and never count for anything in a race.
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
fn wrap(a: f32) -> f32 { (a + TAU * 0.5).rem_euclid(TAU) - TAU * 0.5 }
fn flat(v: V3) -> V3 { v3(v.x, 0.0, v.z) }
fn right(v: V3) -> V3 { v3(-v.z, 0.0, v.x) }
fn unit(v: V3) -> V3 { let l = v.len(); if l > 1e-4 { v * (1.0 / l) } else { v3(0.0, 0.0, -1.0) } }

/// Where you have been: a way through that is known to be clear
#[derive(Default)]
pub struct Crumbs(Vec<V3>);
impl Crumbs {
    const GAP: f32 = 3.0;
    pub fn clear(&mut self) { self.0.clear(); }
    pub fn note(&mut self, r: &Rider) { if r.air || r.down > 0.0 { return; } let far = self.0.last().map_or(99.0, |l| flat(r.p - *l).len()); if far > 40.0 { self.0.clear(); } if far > Self::GAP { if self.0.len() > 60 { self.0.remove(0); } self.0.push(r.p); } }
    /// So many metres back along it, and the way it was being taken there
    fn back(&self, far: f32) -> Option<(V3, V3)> { let k = (far / Self::GAP) as usize; let n = self.0.len(); if n < 6 { return None; } let i = (n - 1).saturating_sub(k); Some((self.0[i], unit(flat(self.0[(i + 2).min(n - 1)] - self.0[i.saturating_sub(1)])))) }
    /// From wherever is nearest, so many metres further on
    fn on(&self, p: V3, far: f32) -> Option<V3> { let (i, l) = self.0.iter().enumerate().map(|(i, q)| (i, flat(*q - p).len())).min_by(|a, b| a.1.total_cmp(&b.1))?; if l > 22.0 || self.0.len() < 4 { return None; } Some(self.0[(i + 1 + (far / Self::GAP) as usize).min(self.0.len() - 1)]) }
}
/// Someone to keep clear of: where, and how fast they are going
pub type Other = (V3, V3);

pub struct Mate { pub r: Rider, pub was: Rider, pub seat: Option<(V3, f32)>, way: Way, /// Said goodbye: off by themself
    pub away: bool, k: usize, /// Which way the group is going, evened out; the heading they have picked, how good it is and when to look again
    go: V3, aim: f32, bad: f32, look: u8, stuck: f32, walking: bool, tap: u8, /// Crouched for a jump, which way it will turn, and when the next may be
    dip: f32, twist: f32, rest: f32 }

impl Mate {
    pub fn new(m: &Mountain, k: usize, kit: u8, x: f32, z: f32, yaw: f32, foot: bool, way: Way) -> Mate {
        let mut r = Rider::start(m, 0.0, kit); r.open = true; r.place(m, x, z); r.v = V3::default(); r.yaw = yaw; r.fwd = v3(yaw.sin(), 0.0, -yaw.cos()); r.foot = foot; r.t = way.seed as f32 * 0.37 % 20.0;
        Mate { was: r.clone(), go: r.fwd, r, seat: None, way, away: false, k, aim: yaw, bad: 0.0, look: k as u8, stuck: 0.0, walking: false, tap: 0, dip: 0.0, twist: 0.0, rest: 4.0 }
    }
    pub fn stand(&mut self, m: &Mountain, x: f32, z: f32) { let Some((_, yaw)) = self.seat.take() else { return }; let v = v3(yaw.sin(), 0.0, -yaw.cos()); self.put(m, v3(x, 0.0, z), v, 0.0, true); }
    /// Somewhere else at once, where nobody is looking
    fn put(&mut self, m: &Mountain, p: V3, way: V3, speed: f32, foot: bool) { let old = &self.r; let (kit, t) = (old.kit, old.t); let mut r = Rider::start(m, 0.0, kit); r.open = true; r.t = t; r.place(m, p.x, p.z); r.p.y = m.floor_height(v3(p.x, p.y.max(r.p.y) + 0.5, p.z)); r.yaw = way.x.atan2(-way.z); r.fwd = way; r.v = way * speed; r.foot = foot; self.r = r; self.was = self.r.clone(); self.stuck = 0.0; self.aim = self.r.yaw; self.go = way; self.bad = 0.0; self.dip = 0.0; }
    fn dice(&self, k: i32) -> f32 { cell(k, (self.r.t * 3.0) as i32, self.way.seed) }

    /// `seated`: you are sitting, or being carried. `view`: the way your camera faces.
    pub fn tick(&mut self, m: &Mountain, me: &Rider, others: &[Other], crumbs: &Crumbs, seated: bool, view: f32) {
        self.was = self.r.clone(); if let Some((p, yaw)) = self.seat { let r = &mut self.r; r.p = p; r.v = V3::default(); r.yaw = yaw; r.fwd = v3(yaw.sin(), 0.0, -yaw.cos()); r.up = UP; r.skins = false; r.t += DT; return; }
        let mut ev = vec![]; if self.away { let i = self.alone(m, others); self.r.step(m, i, &mut ev); return; }
        let mv = flat(me.v); let sp = mv.len(); if sp > 2.0 && !me.foot { self.go = unit(self.go.lerp(unit(mv), 1.0 - (-DT / 0.9f32).exp())); }
        let to = flat(me.p - self.r.p); let far = to.len(); let afoot = me.foot || seated; let halt = afoot || me.parked || me.down > 0.0;
        // Left behind, and not in the picture: next seen a little way back
        let eyes = v3(view.sin(), 0.0, -view.cos()); let seen = |p: V3| { let q = flat(p - (me.p - eyes * 7.0)); q.len() < 70.0 && unit(q).dot(eyes) > 0.45 };
        if !me.air && !seen(self.r.p) && far > if halt { 38.0 } else { 74.0 } { if let Some((p, w)) = crumbs.back(if halt { 14.0 + 3.0 * self.k as f32 } else { 24.0 + 5.0 * self.k as f32 }) { if !seen(p) { let side = right(w) * if self.k % 2 == 0 { 1.2 } else { -1.2 }; let p = if m.obstacle(p + side).map_or(true, |o| o.0 > 0.8) { p + side } else { p }; self.put(m, p, w, if halt { 4.0 } else { sp.clamp(5.0, 28.0) }, false); return; } } }
        // Standing where they can get no nearer: next seen just behind you
        let want = far > 6.0 && (halt || self.r.foot); self.stuck = if want && flat(self.r.v).len() < 0.25 { self.stuck + DT } else { (self.stuck - DT).max(0.0) };
        if self.stuck > 5.0 { self.stuck = 0.0; for s in [0.0, 0.5, -0.5, 1.0, -1.0] { let a = view + PI + s + (self.k as f32 - 2.0) * 0.25; let p = me.p + v3(a.sin(), 0.0, -a.cos()) * 8.5; if m.obstacle(p).map_or(true, |o| o.0 > 0.6) && m.wall(v3(p.x, m.height(p.x, p.z), p.z)).map_or(true, |o| o.0 > 0.6) && m.edge(p.x, p.z) > 45.0 && !seen(p) { let w = unit(flat(me.p - p)); self.put(m, p, w, 0.0, afoot); return; } } }
        if self.r.foot && halt && afoot && self.r.fit <= 0.0 && me.skins != self.r.skins && me.fit <= 0.4 && self.stuck < 0.1 { self.r.skin(me.skins); }
        let i = if self.r.foot { self.on_foot(me, others, crumbs, to, far, halt) } else { self.on_board(m, me, others, crumbs, to, far, halt, afoot) }; self.r.step(m, i, &mut ev);
        // They give way, never you
        for (k, (p, v)) in others.iter().enumerate() { let g = flat(self.r.p - *p); let l = g.len(); let room = if k == 0 { 0.95 } else { 0.85 }; if l < room && l > 0.01 && (self.r.p.y - p.y).abs() < 1.3 && self.r.down <= 0.0 { let n = g * (1.0 / l); self.r.p += n * (room - l).min(0.05); let into = self.r.v.dot(n) - v.dot(n); if into < 0.0 { self.r.v = self.r.v - n * (into * 0.8); } } }
    }
    /// Let go of the ground and set off
    fn mount(&mut self) -> Input { self.tap = (self.tap + 1) % 24; Input { jump: (self.tap < 12) as u8 as f32, ..Default::default() } }
    fn on_foot(&mut self, me: &Rider, others: &[Other], crumbs: &Crumbs, to: V3, far: f32, halt: bool) -> Input {
        // Back on the board once you are, or if you are a long way below
        if !halt || !me.foot && self.r.p.y - me.p.y > 4.0 && far > 14.0 { return self.mount(); } self.tap = 12;
        let near = 2.1 + 0.55 * (self.k % 5) as f32 * 0.6; self.walking = if self.walking { far > near } else { far > near + 1.3 }; let mut w = V3::default(); if self.walking { let p = if far > 9.0 { crumbs.on(self.r.p, 5.0).map(|p| flat(p - self.r.p)).filter(|p| p.len() > 1.0) } else { None }; w = unit(p.unwrap_or(to)) * (0.35 + (far - near) * 0.5).min(1.0); } else if far < 1.3 { w = unit(to) * -0.5; }
        for (p, _) in &others[1..] { let g = flat(self.r.p - *p); let l = g.len(); if l < 1.5 && l > 0.01 { w += g * ((1.5 - l) * 0.8 / l); } }
        let l = w.len().min(1.0); Input { view: if l > 0.01 { w.x.atan2(-w.z) } else { 0.0 }, pitch: -l, boost: (self.walking && (far > 7.0 || flat(me.v).len() > if me.skins { 2.2 } else { 3.9 })) as u8 as f32, ..Default::default() }
    }
    /// The best heading near the one wanted: clear of trees, walls, edges and people
    fn pick(&mut self, m: &Mountain, want: f32, others: &[Other]) {
        if self.look > 0 { self.look -= 1; return; } self.look = 3; let r = &self.r; let v = flat(r.v).len(); let reach = 7.0 + v * 1.35; let mut best = (f32::MAX, want, 0.0);
        for c in [0.0, 0.14, -0.14, 0.32, -0.32, 0.55, -0.55, 0.85, -0.85, 1.2, -1.2] { let a = want + c; let w = v3(a.sin(), 0.0, -a.cos()); let mut cost = c.abs() * 0.9 + wrap(a - self.aim).abs() * 0.35; let mut worst = 0f32; let mut d = 2.0;
            while d < reach { let p = r.p + w * d; let k = 1.25 - d / reach; if let Some((gap, to, t)) = m.obstacle(p) { let q = v3(t.x - r.p.x, 0.0, t.z - r.p.z); let thick = v3(t.x - p.x, 0.0, t.z - p.z).len() - gap; let off = (q.x * w.z - q.z * w.x).abs() - thick; let _ = to; if q.dot(w) > 0.0 && off < 1.25 { worst = worst.max((1.25 - off) * 4.0 * k); } }
                if let Some((gap, _)) = m.wall(v3(p.x, m.height(p.x, p.z), p.z)) { if gap < 1.6 { worst = worst.max((1.6 - gap) * 4.0 * k); } } if m.edge(p.x, p.z) < 55.0 { worst = worst.max(6.0 * k); }
                let t = d / v.max(4.0); for (q, u) in others { let g = flat(*q + *u * t - p); if g.len() < 2.0 { worst = worst.max((2.0 - g.len()) * 1.5 * k); } } d += 2.6 + v * 0.12; }
            cost += worst; if v < 7.0 { let (down, steep) = m.fall(r.p.x, r.p.z); cost += (-w.dot(down)).max(0.0) * steep * 12.0; } if cost < best.0 { best = (cost, a, worst); } }
        self.aim = wrap(best.1); self.bad = best.2;
    }
    fn steer(&self) -> f32 { (wrap(self.aim - self.r.yaw) * 2.6).clamp(-1.0, 1.0) }
    /// From side to side in their own time, as a turn away from the line
    fn sway(&self) -> f32 { let w = self.way; let a = TAU / w.beat; (w.swing * a * (self.r.t * a).cos() / self.r.v.len().max(5.0)).clamp(-0.85, 0.85) }
    fn on_board(&mut self, m: &Mountain, me: &Rider, others: &[Other], crumbs: &Crumbs, to: V3, far: f32, halt: bool, afoot: bool) -> Input {
        let v = self.r.v.len(); let mut i = Input::default(); if self.r.down > 0.0 { return i; } if self.r.air { return self.in_the_air(); }
        let sp = flat(me.v).len(); let gap = to.dot(self.go); let mine = to.dot(right(self.go)); let above = self.r.p.y - me.p.y; let way = self.way;
        // Close enough to someone who has stopped, or gone past them
        if halt && (gap < 2.0 + v * 0.3 + 0.6 * self.k as f32 || far < 4.5) { if !self.r.parked { i.brake = 1.0; i.steer = self.steer() * 0.6; } else if afoot && far < 30.0 || above < -2.0 && far > 7.0 { i.brake = 1.0; } else if above > 1.5 && far > 9.0 { i.pitch = -1.0; } return i; }
        if self.r.parked { if !halt && sp > 1.2 || above > 1.5 && far > 9.0 { i.pitch = -1.0; i.view = if halt { to } else { self.go }.x.atan2(-if halt { to } else { self.go }.z); } else if afoot || above < -2.0 && far > 7.0 { i.brake = 1.0; } return i; }
        // Which line: to one side of yours, or in single file over a ramp, or the way you came if they have dropped behind
        let near = m.near_feature(self.r.p, 45.0); let look = 9.0 + v * 0.75; let mut off = if near { 0.0 } else if halt { way.side.signum() * (1.4 + 0.5 * self.k as f32) } else { way.side };
        if !near && me.at.out < 1.0 { let w = m.toward(me.at.d, me.at.lane); let k = w.dot(self.go); if k.abs() > 0.4 { let half = (m.width(me.at.d, me.at.lane) - 1.8).max(0.5); let u = me.at.u * k.signum(); off = (u + off).clamp(-half, half) - u; } }
        let behind = gap > 20.0 || far > 34.0; let line = if behind { crumbs.on(self.r.p, look).map(|p| flat(p - self.r.p)).filter(|p| p.len() > 2.0) } else { None }; let on = line.unwrap_or(if far > 40.0 { to + flat(me.v) } else { self.go * look + right(self.go) * (mine + off) });
        let want = on.x.atan2(-on.z) + if near || halt { 0.0 } else { self.sway() * if behind { 0.4 } else { 1.0 } }; self.pick(m, want, others); i.steer = self.steer();
        // How fast: enough to keep their own place, ahead of you or behind
        let slot = if near { -6.0 - 4.5 * self.k as f32 } else { way.ahead }; let mut go = if halt { ((gap - 2.0) * 0.5).clamp(2.5, 14.0) } else { (sp + (gap + slot) * 0.42).max(2.5) }; if way.most > 0.0 { go = go.min(way.most + ((gap - 14.0).max(0.0) * 0.45).min(10.0)); } if self.r.at.out > 2.0 && m.wood(self.r.p.x, self.r.p.z) > 0.25 { go = go.min(9.5 + (sp - 8.0).max(0.0) * 0.6); } if self.bad > 1.2 { go = go.min(8.0 + 4.0 / self.bad); }
        if v < go - 0.8 { i.pitch = (-0.6 - 0.4 * way.tuck) * (1.0 - 0.8 * i.steer.abs()); if v < go - 2.5 && (way.most == 0.0 || gap > 10.0 || v < 4.0) { i.boost = 1.0; self.r.meter = self.r.meter.max(0.3); } } else if v > go + 0.6 { i.brake = ((v - go) / 5.5).clamp(0.1, 0.8); } else if way.tuck > 0.5 && i.steer.abs() < 0.3 { i.pitch = -1.0; }
        // A jump because they feel like it, where there is room for one
        self.rest -= DT; if self.dip > 0.0 { self.dip -= DT; i.jump = 1.0; i.brake = 0.0; i.pitch = 0.0; i.steer = if self.dip < 0.24 { self.twist } else { 0.0 }; } else if self.rest < 0.0 { self.rest = 2.2 + 5.0 * self.dice(1); if self.dice(2) < way.hop && v > 7.0 && self.bad < 0.1 && !halt && !near { self.dip = 0.38; self.twist = if self.dice(3) < way.flair * 0.8 { if self.dice(4) < 0.5 { 1.0 } else { -1.0 } } else { 0.0 }; } } i
    }
    /// What there is time for, decided once a jump
    fn in_the_air(&self) -> Input {
        let r = &self.r; let mut i = Input::default(); let f = self.way.flair; let k = cell((r.p.x - r.v.x * r.air_time) as i32 / 3, (r.p.z - r.v.z * r.air_time) as i32 / 6, self.way.seed); let whole = r.eta + r.air_time; if self.twist != 0.0 && whole > 0.4 && whole < 1.0 { if r.turned.abs() < PI - 1.0 { i.steer = self.twist; } return i; }
        let brave = whole - 0.35 - (1.0 - f) * 1.2; if f > 0.0 && brave > 0.3 { let turns = ((brave * (0.5 + 0.5 * k) * 6.0) / PI).floor().min(6.0); let way = if k > 0.5 { 1.0 } else { -1.0 }; if k * 7.0 % 1.0 > 0.35 { if r.turned.abs() < turns * PI - 0.9 { i.steer = way; } } else if brave > 0.75 && r.flip.abs() < TAU * 0.62 { i.pitch = way; } if r.air_time > 0.25 && r.eta > 0.3 { i.grab = 1 + (k * 40.0) as u8 % 5; } } i
    }
    /// Down the mountain by whichever trail is nearest
    fn alone(&mut self, m: &Mountain, others: &[Other]) -> Input {
        if self.r.foot { return self.mount(); } let mut i = Input::default(); if self.r.down > 0.0 { return i; } if self.r.air { return self.in_the_air(); } if self.r.parked { i.pitch = -1.0; return i; } let v = self.r.v.len(); let at = self.r.at; let look = 10.0 + v; let left = m.lanes[at.lane].len() - at.d; let on = if left > look && at.out < 60.0 { flat(m.path(at.d + look, at.lane) - self.r.p) } else { m.fall(self.r.p.x, self.r.p.z).0 };
        self.pick(m, on.x.atan2(-on.z) + self.sway(), others); i.steer = self.steer(); let go = if self.way.most > 0.0 { self.way.most } else { 19.0 }; if v < go { i.pitch = -0.6; if v < 5.0 { i.boost = 1.0; self.r.meter = 0.3; } } else { i.brake = ((v - go) / 6.0).clamp(0.0, 0.7); } if self.bad > 1.5 { i.brake = i.brake.max(0.35); } i
    }
}

#[cfg(test)]
mod tests {
    use super::*; use crate::course::*; use crate::mountain::tests::world;
    const RUNS: [usize; 6] = [24, 32, 72, 75, 104, 132];
    fn hill(run: usize) -> Course { Course::new(world(), run, 20814, &crate::course::tests::tune()) }
    /// Easy, carving, straight and fast, tricks, careful
    fn ways() -> [Way; 5] { let w = |side, ahead, swing, beat, most, flair, hop, tuck, seed| Way { side, ahead, swing, beat, most, flair, hop, tuck, seed }; [w(-4.2, -1.0, 3.2, 5.4, 17.0, 0.0, 0.0, 0.0, 3), w(4.6, 4.0, 4.6, 4.4, 0.0, 0.1, 0.0, 0.0, 14), w(-3.0, 12.0, 0.2, 6.0, 0.0, 0.1, 0.0, 1.0, 159), w(3.8, 6.0, 1.8, 3.8, 0.0, 0.95, 0.55, 0.0, 26), w(2.8, -7.0, 2.4, 4.8, 12.0, 0.0, 0.0, 0.0, 53)] }
    struct Pack { me: Rider, q: Vec<Mate>, crumbs: Crumbs, ev: Vec<Event>, last: Vec<V3>, jumps: u32, view: f32 }
    impl Pack {
        fn new(m: &Mountain, me: Rider, n: usize, foot: bool) -> Pack { let f = me.fwd; let s = right(f); let q: Vec<Mate> = (0..n).map(|k| { let p = me.p + s * [2.4, -2.4, 4.2, -4.2][k] - f * 1.0; Mate::new(m, k + 1, (k % 2) as u8, p.x, p.z, f.x.atan2(-f.z), foot, ways()[k + 1]) }).collect(); let last = q.iter().map(|q| q.r.p).collect(); Pack { me, q, crumbs: Crumbs::default(), ev: vec![], last, jumps: 0, view: 0.0 } }
        fn tick(&mut self, m: &Mountain, i: Input) { self.me.step(m, i, &mut self.ev); self.crumbs.note(&self.me); if self.me.foot && i.pitch.abs() > 0.1 { self.view = i.view; } else if self.me.v.len() > 1.0 { self.view = self.me.v.x.atan2(-self.me.v.z); } let view = self.view; for k in 0..self.q.len() { let mut o = vec![(self.me.p, self.me.v)]; o.extend(self.q.iter().enumerate().filter(|(j, _)| *j != k).map(|(_, q)| (q.r.p, q.r.v))); self.q[k].tick(m, &self.me, &o, &self.crumbs, false, view); let p = self.q[k].r.p; if (p - self.last[k]).len() > 2.0 { self.jumps += 1; } self.last[k] = p; } }
        fn run(&mut self, m: &Mountain, secs: f32, f: &mut dyn FnMut(&Rider) -> Input) -> f32 { let t = self.me.t; while self.me.t - t < secs { let i = f(&self.me); self.tick(m, i); } self.q.iter().map(|q| flat(q.r.p - self.me.p).len()).fold(0.0, f32::max) }
    }
    #[test]
    fn four_of_them_stay_with_you() {
        let (mut all, mut near, mut falls, mut jumps, mut touch) = (0, [0; 4], [0; 4], 0, 0); let t0 = std::time::Instant::now(); let mut secs = 0.0; for run in RUNS { let c = hill(run); let m = &c.m; for k in 0..2 { let mut me = Rider::start(m, 0.0, 0); me.open = true; let mut g = Pack::new(m, me, 4, false); let s = Style { lane: [0.0, 4.0][k], ..Style::plain() };
            while g.me.d() < m.len - 30.0 && g.me.t < 200.0 { let mut i = follow(m, &g.me, &s); i.steer = (i.steer + 0.35 * (g.me.t * 1.3).sin()).clamp(-1.0, 1.0); if (g.me.t * 0.21).sin() > 0.7 && g.me.v.len() > 9.0 { i.brake = 0.5; } if (g.me.t * 0.17).cos() > 0.8 { i.boost = 1.0; g.me.meter = 1.0; } g.tick(m, i); all += 1; for j in 0..4 { let d = (g.q[j].r.p - g.me.p).len(); assert!(d.is_finite() && g.q[j].r.v.len() < 70.0); near[j] += (d < 32.0) as i32; touch += (d < 0.6) as i32; } }
            secs += g.me.t; jumps += g.jumps; for j in 0..4 { falls[j] += g.q[j].r.falls; } } }
        let pc: Vec<i32> = near.iter().map(|n| n * 100 / all).collect(); println!("{secs:.0} s of riding, {:.2} ms a second for all: near for {pc:?}%, falls {falls:?}, {jumps} catches up, touching for {:.2}%", t0.elapsed().as_secs_f32() * 1e3 / secs, 25.0 * touch as f32 / all as f32); assert!(pc[..3].iter().all(|p| *p > 78) && pc[3] > 25 && falls.iter().sum::<u32>() < 60 && touch * 100 < all);
    }
    #[test]
    fn they_stop_walk_climb_and_ride_when_you_do() {
        let mut worst = [0f32; 5]; for run in RUNS { let c = hill(run); let m = &c.m; let mut me = Rider::start(m, 0.0, 0); me.open = true; let mut g = Pack::new(m, me, 4, false); let line = &mut |r: &Rider| follow(m, r, &Style::plain()); while g.me.d() < m.len * 0.4 { g.run(m, 0.1, line); }
            let a = g.run(m, 14.0, &mut |r| Input { brake: if r.parked { 0.0 } else { 1.0 }, ..Default::default() }); assert!(g.me.parked, "{run}");
            let b = g.run(m, 16.0, &mut |r| Input { pitch: if r.foot { 0.0 } else { 1.0 }, ..Default::default() }); assert!(g.me.foot && g.q.iter().all(|q| q.r.foot), "{run}: all on foot, {:?}", g.q.iter().map(|q| (q.r.foot, q.r.parked, q.r.down, q.r.v.len(), (q.r.p - g.me.p).len(), q.r.p.y - g.me.p.y, (q.r.p - g.me.p).dot(q.go), q.bad)).collect::<Vec<_>>());
            let up = g.me.fwd; let _ = up; let hill = |r: &Rider| { let u = m.fall(r.p.x, r.p.z).0; u.x.atan2(-u.z) + PI }; let e = g.run(m, 20.0, &mut |r| Input { pitch: -1.0, view: hill(r), ..Default::default() });
            g.me.skin(true); let s = g.run(m, 25.0, &mut |r| Input { pitch: -1.0, view: hill(r) + 0.7, ..Default::default() }); assert!(g.me.skins && g.q.iter().all(|q| q.r.skins), "{run}: all on skins");
            g.run(m, 0.3, &mut |_| Input { jump: 1.0, ..Default::default() }); let r = g.run(m, 14.0, line); assert!(!g.me.foot && g.q.iter().all(|q| !q.r.foot), "{run}: all riding"); println!("run {run}: stopped {a:.1}, on foot {b:.1}, walked {e:.1}, climbed {s:.1}, riding {r:.1}"); for (w, x) in worst.iter_mut().zip([a, b, e, s, r]) { *w = w.max(x); } }
        println!("furthest of four: {worst:?}"); assert!(worst[0] < 32.0 && worst[1] < 12.0 && worst[2] < 14.0 && worst[3] < 14.0 && worst[4] < 75.0);
    }
    #[test]
    fn they_come_through_the_woods() { let c = hill(24); let m = &c.m; let (mut ok, mut all, mut falls) = (0, 0, 0); for k in 0..10 { let (x, z) = (-700.0 + k as f32 * 170.0, -1300.0); let w = m.fall(x, z).0; let mut me = Rider::start(m, 0.0, 0); me.open = true; me.place(m, x, z); me.yaw = w.x.atan2(-w.z); me.fwd = w; me.v = w * 4.0; let mut own = Mate::new(m, 0, 0, x, z, me.yaw, false, ways()[0]); let mut g = Pack::new(m, me, 4, false);
        for _ in 0..120 * 40 { let down = m.fall(g.me.p.x, g.me.p.z).0; own.r = g.me.clone(); own.pick(m, down.x.atan2(-down.z), &[]); let v = g.me.v.len(); let i = Input { steer: own.steer(), brake: if v > 9.0 { 0.4 } else { 0.0 }, pitch: if v < 5.0 { -0.6 } else { 0.0 }, ..Default::default() }; g.tick(m, i); all += 4; ok += g.q.iter().filter(|q| (q.r.p - g.me.p).len() < 32.0).count(); } falls += g.q.iter().map(|q| q.r.falls).sum::<u32>(); }
        println!("through the woods: near for {}%, {falls} falls between forty in 40 s", ok * 100 / all); assert!(ok * 100 / all > 75 && falls < 60); }
    #[test]
    fn after_a_goodbye_they_ride_off() { for run in RUNS { let c = hill(run); let m = &c.m; for (k, w) in ways().into_iter().enumerate() { let me = Rider::start(m, 0.0, 0); let mut q = Mate::new(m, 1, 0, me.p.x + 2.5, me.p.z + 1.0, 0.0, k % 2 == 0, w); q.away = true; let o = [(me.p, V3::default())]; for _ in 0..120 * 40 { q.tick(m, &me, &o, &Crumbs::default(), false, 0.0); } let far = (q.r.p - me.p).len(); assert!(far > 120.0 && !q.r.foot, "run {run}, {k}: only {far:.0} m"); } } }
    /// The ways really are different: how far each goes from side to side, how fast at most, how often off the ground
    #[test]
    fn everyone_rides_their_own_way() {
        let c = hill(24); let m = &c.m; let mut seen = vec![]; for (k, w) in ways().into_iter().enumerate() { let mut me = Rider::start(m, 0.0, 0); me.open = true; let mut g = Pack::new(m, me, 1, false); g.q[0].way = w; let (mut top, mut air, mut turns, mut last, mut ahead, mut n) = (0f32, 0, 0, 0f32, 0f32, 0); while g.me.d() < m.len - 40.0 && g.me.t < 90.0 { let i = follow(m, &g.me, &Style::plain()); g.tick(m, i); let q = &g.q[0].r; top = top.max(q.v.len()); air += q.air as u32; if q.lean.abs() > 0.15 && q.lean.signum() != last { turns += 1; last = q.lean.signum(); } ahead -= flat(g.me.p - q.p).dot(g.q[0].go); n += 1; } let t = g.me.t; println!("way {k}: top {:.0} km/h, {:.0} turns a minute, {:.0}% in the air, {:.0} m ahead", top * 3.6, turns as f32 * 60.0 / t, air as f32 * 100.0 / n as f32, ahead / n as f32); seen.push((top, turns as f32 / t, air, ahead / n as f32)); }
        assert!(seen[4].0 < seen[2].0 && seen[2].3 > seen[4].3 + 4.0 && seen[3].2 > seen[0].2, "{seen:?}");
    }
}
