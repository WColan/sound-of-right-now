//! Riding: gravity, edges, air, rails and falling over, in fixed steps so the same input always gives the same run.
use crate::math::*;
use crate::mountain::*;
use std::f32::consts::{FRAC_PI_2, PI, TAU};

pub const DT: f32 = 1.0 / 120.0;
const G: f32 = 9.81;

/// `beat`: seconds from the nearest beat; far off if there is no music
#[derive(Clone, Copy, Debug)]
pub struct Input { pub steer: f32, pub pitch: f32, pub jump: f32, pub brake: f32, pub boost: f32, pub grab: u8, pub beat: f32 }
impl Default for Input { fn default() -> Input { Input { steer: 0.0, pitch: 0.0, jump: 0.0, brake: 0.0, boost: 0.0, grab: 0, beat: 9.0 } } }

/// Things worth hearing, seeing or counting. The numbers mean different things for each.
#[derive(Clone, Copy, Debug, PartialEq)]
#[repr(u8)]
pub enum Kind { Jump, Land, Trick, Crash, Up, RailOn, RailOff, Near, Note, Phrase, Finish, Split, Missed, Smash }
pub type Event = (Kind, [f32; 8]);

#[derive(Clone, Debug)]
pub struct Rider {
    pub p: V3, pub v: V3,
    /// Heading; zero is straight down
    pub yaw: f32,
    pub up: V3, pub fwd: V3, pub lean: f32, pub crouch: f32,
    pub air: bool, pub air_time: f32, pub eta: f32, look: f32, pub spin: f32, pub turned: f32, pub flip: f32, flipv: f32,
    pub grab: u8, grabbed: u8, pub grab_time: f32,
    pub rail: i32, pub rail_time: f32, rail_way: f32, off_rail: f32,
    /// After a fall: 1 until back up, seconds since it began, and how far through getting up
    pub down: f32, pub fell: f32, pub rise: f32, roll: (f32, f32, f32), safe: f32, still: f32,
    /// In a place to stop, and on water or ice
    pub calm: f32, pub wet: f32, pub smashed: Vec<u16>, far: f32,
    pub slip: f32, pub load: f32, pub landed: f32, pub finished: bool, held: bool,
    pub meter: f32, pub boosting: bool, pub score: f32, pub chain: u32, pub chain_left: f32, pub best: f32, pub falls: u32, near: f32,
    /// 0 snowboard, 1 skis
    pub kit: u8, pub t: f32, pub top: f32,
}

fn wrap(a: f32, full: f32) -> f32 { (a + full * 0.5).rem_euclid(full) - full * 0.5 }

impl Rider {
    pub fn start(m: &Mountain, lane: f32, kit: u8) -> Rider {
        let x = m.centre(0.0) + lane;
        Rider { p: v3(x, m.height(x, 0.0), 0.0), v: v3(0.0, 0.0, -5.0), yaw: 0.0, up: UP, fwd: v3(0.0, 0.0, -1.0), lean: 0.0, crouch: 0.0, air: false, air_time: 0.0, eta: 0.0, look: 0.0, spin: 0.0, turned: 0.0, flip: 0.0, flipv: 0.0, grab: 0, grabbed: 0, grab_time: 0.0,
            rail: -1, rail_time: 0.0, rail_way: 0.0, off_rail: 0.0, down: 0.0, fell: 0.0, rise: 0.0, roll: (0.0, 0.0, 0.5), calm: 0.0, wet: 0.0, smashed: vec![], far: 0.0, safe: 1.0, still: 0.0, slip: 0.0, load: 1.0, landed: 0.0, finished: false, held: false, meter: 0.25, boosting: false, score: 0.0, chain: 0, chain_left: 0.0, best: 0.0, falls: 0, near: 0.0, kit, t: 0.0, top: 0.0 }
    }
    pub fn d(&self) -> f32 { -self.p.z }
    fn heading(&self) -> V3 { v3(self.yaw.sin(), 0.0, -self.yaw.cos()) }
    fn going(&self) -> f32 { self.v.x.atan2(-self.v.z) }
    /// Seconds until the ground, if nothing changes
    fn flight(&self, m: &Mountain) -> f32 { let (mut p, mut v, mut t) = (self.p, self.v, 0.0); while t < 6.0 { v.y -= G * 0.86 * 0.06; p += v * 0.06; t += 0.06; if p.y < m.floor_height(p) { break; } } t }
    fn take_off(&mut self, spin: f32, ev: &mut Vec<Event>) { self.air = true; self.air_time = 0.0; self.turned = 0.0; self.flip = 0.0; self.flipv = 0.0; self.spin = spin; self.grabbed = 0; self.grab_time = 0.0; self.look = 0.0; self.eta = 1.0; ev.push((Kind::Jump, [self.crouch, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    /// One roll at most, and none at all when slow
    fn fall_over(&mut self, how: f32, ev: &mut Vec<Event>) { let from = wrap(self.flip, TAU); let over = self.v.len() > 11.0; self.down = 1.0; self.fell = 0.0; self.rise = 0.0; self.roll = (from, if over { -TAU } else { 0.0 }, if over { 1.0 } else { 0.55 }); self.air = false; self.rail = -1; self.flip = from; self.flipv = 0.0; self.spin = 0.0; self.chain = 0; self.chain_left = 0.0; self.falls += 1; self.meter = (self.meter - 0.15).max(0.0); self.grab = 0; self.boosting = false; ev.push((Kind::Crash, [self.v.len(), how, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    /// Back on the nearest way down, upright and moving
    pub fn recover(&mut self, m: &Mountain, ev: &mut Vec<Event>) {
        let d = self.d().clamp(0.0, m.len + 40.0); let (lane, _) = m.nearest(self.p.x, d); let x = m.path(d, lane); let go = m.toward(d, lane);
        self.p = v3(x, m.height(x, -d), -d); self.v = go * 7.0; self.yaw = go.x.atan2(-go.z); self.down = 0.0; self.rise = 0.0; self.safe = 1.5; self.air = false; self.rail = -1; self.flip = 0.0; self.flipv = 0.0; self.spin = 0.0; self.still = 0.0; ev.push((Kind::Up, [0.0; 8]));
    }
    /// Points for what has just been done. Each new trick in a row counts for more.
    fn award(&mut self, spins: f32, flips: f32, grab: u8, grab_time: f32, rail: f32, clean: f32, beat: f32, ev: &mut Vec<Event>) {
        let kinds = (spins != 0.0) as u8 + (flips != 0.0) as u8 + (grab > 0) as u8 + (rail > 0.0) as u8;
        let mut pts = 260.0 * spins.abs().powf(1.25) + 950.0 * flips.abs().powf(1.3) + if grab > 0 { 320.0 + 420.0 * grab_time } else { 0.0 } + 38.0 * rail;
        if kinds == 0 { if self.air_time > 1.1 { pts = 110.0 * self.air_time; } else { return; } }
        pts *= 1.0 + 0.3 * (kinds.max(1) - 1) as f32; let on = beat.abs() < 0.11; if on { pts *= 1.25; } if clean < 0.5 { pts *= 0.55; }
        self.chain += 1; self.chain_left = 3.4; let k = self.chain.min(8) as f32; pts = (pts / 10.0).round() * 10.0; self.score += pts * k; self.best = self.best.max(pts * k); self.meter = (self.meter + pts / 5200.0).min(1.0);
        ev.push((Kind::Trick, [spins, flips, grab as f32, rail, clean, on as u8 as f32, pts, k]));
    }

    pub fn step(&mut self, m: &Mountain, i: Input, ev: &mut Vec<Event>) {
        let dt = DT; let steer = i.steer.clamp(-1.0, 1.0); let ski = self.kit == 1; self.t += dt; self.top = self.top.max(self.v.len()); self.safe -= dt; self.off_rail -= dt; self.near -= dt;
        self.landed *= (-dt / 0.35f32).exp(); if !self.air && self.rail < 0 && self.chain_left > 0.0 { self.chain_left -= dt; if self.chain_left <= 0.0 { self.chain = 0; } }
        self.calm = m.rest(self.p.x, self.d()); self.wet = if self.air { 0.0 } else { m.wet(self.p.x, self.p.z) }; if self.down > 0.0 { return self.tumble(m, dt, ev); }
        self.crouch = ease(self.crouch, if i.jump > 0.5 { 1.0 } else { 0.0 }, 0.12, dt); self.lean = ease(self.lean, steer, if self.air { 0.25 } else if ski { 0.095 } else { 0.11 }, dt);
        let released = self.held && i.jump < 0.5; self.held = i.jump > 0.5; self.boosting = i.boost > 0.5 && self.meter > 0.0 && !self.finished; if self.boosting { self.meter = (self.meter - 0.27 * dt).max(0.0); }
        if self.rail >= 0 { self.slide(m, steer, released, i.beat, dt, ev); } else if !self.air { self.carve(m, i, steer, released, ski, dt, ev); } else { self.fly(m, i, steer, ski, dt, ev); }
        if self.rail < 0 && self.off_rail <= 0.0 { self.catch_rail(m, i.beat, ev); }
        self.bump_into(m, ev);
        if let Some(d) = m.fallen(self.p) { self.p.z = -d; self.p.y = m.height(self.p.x, self.p.z); self.v = self.v * 0.35; if self.down <= 0.0 { self.fall_over(2.0, ev); } }
        if !self.finished && self.d() > m.len { self.finished = true; ev.push((Kind::Finish, [self.t, self.score, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
        let lost = m.nearest(self.p.x, self.d()).1 > 165.0 || self.d() < -60.0; self.still = if self.v.len() < 0.9 && !self.finished && self.calm < 0.3 && i.brake < 0.1 { self.still + dt } else { 0.0 };
        if (lost || self.still > 3.0) && self.down <= 0.0 { self.recover(m, ev); }
    }

    fn carve(&mut self, m: &Mountain, i: Input, steer: f32, released: bool, ski: bool, dt: f32, ev: &mut Vec<Event>) {
        let (_, n) = m.floor(self.p); let (grip, roll) = m.feel(self.p.x, self.p.z); let speed = self.v.len();
        // Carving: a tighter arc when slow, a longer one at speed. The arc turns the board; the edge turns the rider.
        // Holding a turn ends in a traverse across the slope, never a circle.
        self.yaw = wrap(self.yaw, TAU); let across = 1.0 - smooth(1.02, 1.42, self.yaw * self.lean.signum());
        self.yaw += across * self.lean * (2.5 - 1.35 * smooth(6.0, 34.0, speed)) * if ski { 1.06 } else { 1.0 } * (0.35 + 0.65 * smooth(0.5, 6.0, speed)) * (1.0 + 0.35 * i.brake) * dt;
        let f = self.heading().flat(n).unit(); let s = f.cross(n);
        let v = self.v.flat(n) + v3(0.0, -G, 0.0).flat(n) * dt; let (vf, vs) = (v.dot(f), v.dot(s));
        // The edge resists sliding sideways up to a limit; beyond it the board skids and sheds speed.
        let hold = G * grip * (1.9 + 1.3 * self.lean.abs()) * dt; let give = (vs * (9.0 * dt)).clamp(-hold, hold); let vs2 = vs - give;
        self.slip = ease(self.slip, vs.abs(), 0.05, dt); self.load = ease(self.load, 1.0 + (give / dt).abs() / G, 0.06, dt);
        let idle = self.calm > 0.4 && steer.abs() < 0.15 && i.jump < 0.5 && i.boost < 0.5 && speed < 4.5; let end = if self.finished { 5.0 } else if idle { 3.2 } else { 0.0 };
        let drag = (0.0046 - 0.0016 * self.crouch - if ski { 0.0002 } else { 0.0 }) * vf * vf + roll * G + vs.abs() * 0.32 + i.brake * 6.5 + end;
        let vf2 = vf - vf.signum() * (drag * dt).min(vf.abs()) + if self.boosting { 5.2 * dt } else { 0.0 } + give.abs() * 0.30 * if vf > 0.0 { 1.0 } else { 0.0 };
        self.v = f * vf2 + s * vs2; self.fwd = f; self.up = self.up.lerp(n, 1.0 - (-dt / 0.07f32).exp()).unit();
        if speed < 3.0 && !self.finished && !idle && i.brake < 0.1 { self.v += f * (1.8 * dt); }
        if released { self.v += (UP * 0.75 + n * 0.25) * (2.4 + if ski { 3.2 } else { 3.7 } * self.crouch); self.take_off(steer * 3.2, ev); }
        self.p += self.v * dt; let (h, n2) = m.floor(self.p); let gap = self.p.y - h;
        // Stay down over small bumps; leave the ground when it truly drops away.
        if !self.air && !m.gaps.is_empty() && m.gaping(self.p.x, self.d()) { self.p.y = self.p.y.max(h); self.v.y = self.v.y.max(-0.24 * self.v.len()); self.take_off(self.lean * 0.6, ev); }
        if !self.air { if gap > 0.0 && (gap > 0.09 || self.v.dot(n2) > 1.7) { self.take_off(self.lean * 0.6, ev); } else { self.p.y = h; } }
        if !self.air && self.v.dot(self.fwd) < -1.0 { self.yaw += PI; self.fwd = -self.fwd; } // riding backwards is riding: call the leading end the front
    }

    fn fly(&mut self, m: &Mountain, i: Input, steer: f32, ski: bool, dt: f32, ev: &mut Vec<Event>) {
        self.air_time += dt; self.v.y -= G * 0.86 * dt; self.v = self.v * (1.0 - 0.0018 * self.v.len() * dt); if self.boosting { self.v += v3(self.v.x, 0.0, self.v.z).unit() * (2.6 * dt); }
        self.look -= dt; self.eta -= dt; if self.look <= 0.0 { self.look = 0.12; self.eta = self.flight(m); }
        // Turning: held, it spins; let go, it settles on the nearest way to land.
        let left = self.eta.max(0.14); let quick = if ski { 5.9 } else { 6.5 };
        let spin = if steer.abs() > 0.18 { steer * quick } else { (-wrap(self.yaw - self.going(), PI) / left).clamp(-5.5, 5.5) }; self.spin = ease(self.spin, spin, if steer.abs() > 0.18 { 0.2 } else { 0.09 }, dt);
        let flip = if i.pitch.abs() > 0.5 && self.air_time > 0.06 && (self.eta > 0.45 || self.flip.abs() > 0.5) { i.pitch.signum() * 6.4 * i.pitch.abs() } else if self.flip != 0.0 { (-wrap(self.flip, TAU) / left).clamp(-7.0, 7.0) } else { 0.0 }; self.flipv = ease(self.flipv, flip, 0.12, dt); self.flip += self.flipv * dt;
        let a = self.spin * dt; self.yaw += a; self.turned += a; self.v += v3(steer * 1.6 * dt, 0.0, 0.0);
        self.grab = if self.air_time > 0.1 { i.grab } else { 0 }; if self.grab > 0 { self.grabbed = self.grab; self.grab_time += dt; }
        self.p += self.v * dt; self.fwd = self.heading().flat(self.up).unit(); let (h, n) = m.floor(self.p); self.up = self.up.lerp(n.lerp(UP, 0.4).unit(), 1.0 - (-dt / 0.35f32).exp()).unit();
        if self.p.y > h { return; }
        let hit = -self.v.dot(n); self.p.y = h; self.landed = (hit / 9.0).clamp(0.0, 1.0); self.air = false; let before = self.v; self.v = self.v.flat(n); self.grab = 0;
        let go = self.going(); let off = wrap(self.yaw - go, PI); let tip = wrap(self.flip, TAU); let long = self.air_time > 0.35;
        if self.air_time > 0.5 && (off.abs() > 1.22 || tip.abs() > 1.05) { self.v = before.flat(n); return self.fall_over(1.0, ev); }
        let clean = if off.abs() < 0.5 && tip.abs() < 0.55 { 1.0 } else { 0.0 }; let (spins, flips) = self.done(); self.flip = 0.0; self.flipv = 0.0; if long { self.yaw = go + off * 0.35; self.v = self.v * (1.0 - 0.22 * (off.abs() - 0.5).max(0.0) - 0.10 * (tip.abs() - 0.5).max(0.0)); }
        ev.push((Kind::Land, [self.landed, self.air_time, clean, i.beat, 0.0, 0.0, 0.0, 0.0]));
        if long { self.award(spins, flips, self.grabbed_long(), self.grab_time, 0.0, clean, i.beat, ev); }
    }
    /// Half turns and somersaults completed, to the nearest whole one
    fn done(&self) -> (f32, f32) { ((self.turned / PI).round(), (self.flip / TAU).round()) }
    fn grabbed_long(&self) -> u8 { if self.grab_time > 0.16 { self.grabbed } else { 0 } }

    fn catch_rail(&mut self, m: &Mountain, beat: f32, ev: &mut Vec<Event>) {
        if self.air && self.v.y > 2.5 { return; }
        for k in m.rails_near(self.p.z) {
            let r = &m.rails[k]; let ab = r.b - r.a; let t = (self.p - r.a).dot(ab) / ab.dot(ab); if !(0.0..0.93).contains(&t) { continue; }
            let q = r.a + ab * t; let side = v3(self.p.x - q.x, 0.0, self.p.z - q.z).len(); let over = self.p.y - q.y; let dir = ab.unit(); let along = self.v.dot(dir);
            if side > 0.85 || !(-0.35..0.65).contains(&over) || along.abs() < 3.0 { continue; }
            if self.air && self.air_time > 0.35 { let (s, f) = self.done(); let tip = wrap(self.flip, TAU); if tip.abs() > 1.0 { return self.fall_over(1.0, ev); } self.award(s, f, self.grabbed_long(), self.grab_time, 0.0, 1.0, beat, ev); }
            self.rail = k as i32; self.rail_time = 0.0; self.far = 0.0; self.rail_way = along.signum(); self.air = false; self.air_time = 0.0; self.flip = 0.0; self.flipv = 0.0; self.grab = 0; self.v = dir * along; self.turned = 0.0; ev.push((Kind::RailOn, [r.log as u8 as f32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); return;
        }
    }
    fn slide(&mut self, m: &Mountain, steer: f32, released: bool, beat: f32, dt: f32, ev: &mut Vec<Event>) {
        let r = &m.rails[self.rail as usize]; let ab = r.b - r.a; let len = ab.len(); let dir = ab * (self.rail_way / len); self.rail_time += dt;
        let v = (self.v.dot(dir) + (-G * dir.y - 0.015 * G + 0.5 + if self.boosting { 5.0 } else { 0.0 }) * dt).max(4.0); self.v = dir * v; self.far += v * dt; let t0 = (self.p - r.a).dot(ab) / (len * len); let t = (t0 + self.rail_way * v * dt / len).clamp(-0.1, 1.1);
        // All of the way forward, while whatever is left of being off to one side fades
        let off = self.p - (r.a + ab * t0); let on = r.a + ab * t; self.p = on + off * (-dt / 0.045f32).exp(); self.up = self.up.lerp(UP, 1.0 - (-dt / 0.08f32).exp()).unit();
        // Steering turns the board across the rail
        let want = dir.x.atan2(-dir.z) + steer * FRAC_PI_2; self.yaw += wrap(want - self.yaw, TAU) * (1.0 - (-dt / 0.09f32).exp()); self.fwd = self.heading().flat(self.up).unit();
        if released || !(0.0..=1.0).contains(&t) {
            let time = self.rail_time; self.rail = -1; self.off_rail = 0.5; self.air_time = 0.0; if time > 0.12 { self.award(0.0, 0.0, 0, 0.0, self.far.max(1.0), 1.0, 9.0_f32.min(beat), ev); } ev.push((Kind::RailOff, [time, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]));
            if released { self.v += UP * (2.6 + 2.6 * self.crouch) + v3(steer * 1.8, 0.0, 0.0); } else { self.v.y += 0.6; } self.take_off(steer * 2.0, ev);
        }
    }
    fn bump_into(&mut self, m: &Mountain, ev: &mut Vec<Event>) {
        if self.safe > 0.0 || self.rail >= 0 { return; }
        for (k, t) in m.things_near(self.p.z) { if t.kind == Kit::Dummy && !self.smashed.contains(&(k as u16)) && (t.x - self.p.x).powi(2) + (t.z - self.p.z).powi(2) < 1.1 && (self.p.y - t.y).abs() < 1.8 { self.smashed.push(k as u16); self.meter = (self.meter + 0.05).min(1.0); self.score += 100.0; ev.push((Kind::Smash, [k as f32, 100.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } }
        if let Some((gap, to)) = m.wall(self.p) { let into = self.v.dot(to); if gap < 0.35 && into > 0.0 { self.p = self.p - to * (0.35 - gap).min(0.6); if into > 6.5 { self.v = self.v - to * (into * 1.25); return self.fall_over(0.0, ev); } self.v = self.v - to * into; } }
        let Some((gap, to, t)) = m.obstacle(self.p) else { return }; let base = m.height(t.x, t.z); let tall = if t.kind >= 2 { t.h * 0.8 } else { t.h * 0.55 }; if self.p.y > base + tall { return; }
        let into = self.v.dot(to); let speed = self.v.len();
        if gap < 0.22 && into > 0.0 { if into > 5.5 { self.v = self.v - to * (into * 1.25); self.fall_over(0.0, ev); } else { self.v = self.v - to * into; } }
        else if gap < 1.5 && speed > 14.0 && self.near <= 0.0 && into.abs() < speed * 0.35 { self.near = 0.7; self.meter = (self.meter + 0.035).min(1.0); self.score += 50.0; ev.push((Kind::Near, [50.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    }
    /// Over once, slide to a stop, sit up, stand, and set off again
    fn tumble(&mut self, m: &Mountain, dt: f32, ev: &mut Vec<Event>) {
        self.fell += dt; self.crouch = ease(self.crouch, 0.0, 0.3, dt); self.lean = ease(self.lean, 0.0, 0.2, dt); let (from, to, long) = self.roll; let k = (self.fell / long).min(1.0); self.flip = from + (to - from) * (1.0 - (1.0 - k) * (1.0 - k)); if k >= 1.0 { self.flip = 0.0; }
        let lane = m.nearest(self.p.x, self.d()).0; let go = m.toward(self.d(), lane); let down = go.x.atan2(-go.z);
        if self.rise <= 0.0 {
            self.v.y -= G * dt; self.p += self.v * dt; let (h, n) = m.floor(self.p);
            if self.p.y <= h + 0.05 { self.p.y = self.p.y.max(h); let vn = self.v.dot(n); let l = self.v.flat(n); self.v = l * ((-1.25 * dt).exp() * (1.0 - (5.0 * dt / l.len().max(0.4)).min(1.0))) + n * (-vn * 0.18).max(0.0); if vn > -1.0 { self.v = self.v.flat(n); } } self.up = self.up.lerp(n, 0.08).unit();
            // Whatever is in the way turns you aside
            for (gap, to) in [m.obstacle(self.p).map(|o| (o.0, o.1)), m.wall(self.p)].into_iter().flatten() { if gap < 0.7 { self.p = self.p - to * (0.7 - gap).min(0.08); let into = self.v.dot(to); if into > 0.0 { self.v = self.v - to * into; } } }
            // Come to rest with the board across the slope, sitting on the uphill side
            self.yaw += wrap(down - FRAC_PI_2 - self.yaw, TAU) * (1.0 - (-dt / 0.35f32).exp()); if self.fell > long + 0.1 && (self.v.len() < 1.3 || self.fell > 2.6) { self.rise = 1e-3; }
        } else {
            self.v = self.v * (-dt / 0.07f32).exp(); self.p += self.v * dt; let (h, n) = m.floor(self.p); self.p.y = h; self.up = self.up.lerp(n, 0.1).unit(); self.rise += dt / 1.6; let t = smooth(0.72, 1.0, self.rise); self.yaw = wrap(down - FRAC_PI_2 * (1.0 - t * 0.72), TAU);
            if self.rise >= 1.0 { self.down = 0.0; self.rise = 0.0; self.safe = 1.6; self.still = 0.0; self.v = self.heading().flat(n).unit() * 3.2; ev.push((Kind::Up, [0.0; 8])); }
        }
        self.fwd = self.heading().flat(self.up).unit();
        if m.nearest(self.p.x, self.d()).1 > 165.0 { self.recover(m, ev); }
    }
}

/// How a computer rider goes about it
#[derive(Clone, Copy, Debug)]
pub struct Style { pub lane: f32, pub push: f32, pub flair: f32, pub seed: u32, /// Which ways to take, one bit for each lane
    pub pick: u32 }
impl Style { pub fn plain() -> Style { Style { lane: 0.0, push: 0.0, flair: 0.0, seed: 1, pick: 0 } } }

/// Follows the day's line, taking the jumps on it.
pub fn follow(m: &Mountain, r: &Rider, s: &Style) -> Input {
    let d = r.d(); let look = 9.0 + r.v.len() * 0.72; let on = m.chosen(d + look, s.pick); let room = m.lane_at(on, d + look)[1]; let calm = if m.near_feature(r.p.x, d, 46.0) { 0.0 } else { s.lane.clamp(-room * 0.45, room * 0.45) }; let want = (m.path(d + look, on) + calm - r.p.x).atan2(look); let off = wrap(want - r.yaw, TAU);
    let mut i = Input { steer: (off * 2.4).clamp(-1.0, 1.0), ..Default::default() };
    if !r.air && r.v.len() < 6.0 { i.boost = 1.0; }
    if r.air {
        // Decide once per jump, from where it began
        let k = cell((r.p.x - r.v.x * r.air_time) as i32 / 3, (r.p.z - r.v.z * r.air_time) as i32 / 6, s.seed); let whole = r.eta + r.air_time; let brave = whole - 0.35 - (1.0 - s.flair) * 1.2; i.steer = 0.0;
        if s.flair > 0.0 && brave > 0.3 { let turns = ((brave * (0.5 + 0.5 * k) * 6.0) / PI).floor().min(6.0); let way = if k > 0.5 { 1.0 } else { -1.0 }; if k * 7.0 % 1.0 > 0.35 { if r.turned.abs() < turns * PI - 0.9 { i.steer = way; } } else if brave > 0.75 && r.flip.abs() < TAU * 0.62 { i.pitch = way; } if r.air_time > 0.25 && r.eta > 0.3 { i.grab = 1 + (k * 40.0) as u8 % 5; } }
    }
    i
}
impl Mountain { pub fn near_feature(&self, x: f32, d: f32, ahead: f32) -> bool { self.kickers.iter().any(|k| { let a = -k.z - d; a > -k.len && a < ahead && (k.x - x).abs() < 30.0 }) } }

#[cfg(test)]
mod tests {
    use super::*; use crate::mountain::tests::facts;
    fn ride(steer: f32, secs: f32, before: impl Fn(&Rider) -> Input) -> (Rider, Vec<Event>) { let mut m = Mountain::at(&facts(40.8, -74.2), Face::Summit); m.clear(); let mut r = Rider::start(&m, 0.0, 0); let mut ev = vec![]; for _ in 0..(8.0 / DT) as usize { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } ev.clear(); let t0 = r.t; while r.t - t0 < secs { let mut i = before(&r); i.steer += steer; r.step(&m, i, &mut ev); } (r, ev) }
    #[test]
    fn holding_a_turn_never_goes_in_circles() { for s in [-1.0, 1.0] { let (r, _) = ride(s, 6.0, |_| Input::default()); assert!(r.yaw.abs() < 1.6 && r.yaw * s > 0.6, "{}", r.yaw); } }
    #[test]
    fn a_held_spin_lands_clean_when_let_go() {
        for (spin, pitch, want) in [(1.0, 0.0, "spin"), (0.0, 1.0, "flip")] {
            let (r, ev) = ride(0.0, 6.0, |r| { let mut i = Input { jump: if r.air || r.air_time > 0.0 { 0.0 } else { 1.0 }, ..Default::default() }; if r.t % 6.0 > 0.0 && !r.air && r.crouch > 0.95 { i.jump = 0.0; } if r.air && r.eta > 0.45 { i.steer = spin; i.pitch = pitch; } i });
            println!("{want}: falls {}, {:?}", r.falls, ev.iter().filter(|e| e.0 == Kind::Trick).map(|e| (e.1[0], e.1[1], e.1[4])).collect::<Vec<_>>()); assert_eq!(r.falls, 0);
        }
    }
    #[test]
    fn hitting_a_tree_hurts() { let m = Mountain::at(&facts(40.8, -74.2), Face::Forest); let mut hit = 0; for k in 0..20 { let mut r = Rider::start(&m, 0.0, 0); let mut ev = vec![]; while r.t < 40.0 { let mut i = follow(&m, &r, &Style::plain()); if r.t > 14.0 { i.steer = if (r.t * 0.4 + k as f32) % 2.0 < 1.0 { 0.35 } else { -0.35 }; } r.step(&m, i, &mut ev); } hit += r.falls; } println!("{hit} falls in 20 careless runs"); assert!(hit > 5); }
    #[test]
    fn a_rail_keeps_your_speed() {
        let mut n = 0; for day in 0..6 { let c = crate::course::Course::new(&facts(40.8, -74.2), Face::Park, day, &[]); let mut r = Rider::start(&c.m, 0.0, 0); let mut ev = vec![]; let mut on: Option<(V3, f32, f32)> = None;
            while !r.finished { let i = follow(&c.m, &r, &Style { pick: 4, ..Style::plain() }); let before = r.v.len(); r.step(&c.m, i, &mut ev); if r.rail >= 0 && on.is_none() { on = Some((r.p, r.t, before)); } if r.rail < 0 { if let Some((p, t, v)) = on.take() { let far = (r.p - p).len(); let secs = r.t - t; if secs > 0.3 { n += 1; assert!(far / secs > v * 0.88, "entered at {v} m/s, covered {far} m in {secs} s"); if day == 0 { println!("rail: in at {v:.1} m/s, {far:.0} m in {secs:.2} s = {:.1} m/s, out at {:.1}", far / secs, r.v.len()); } } } } } } assert!(n > 10, "{n}");
    }
    #[test]
    fn a_fall_ends_standing_where_it_stopped() {
        for (from, secs) in [(3.0, "slow"), (14.0, "fast")] { let mut m = Mountain::at(&facts(40.8, -74.2), Face::Summit); m.clear(); let mut r = Rider::start(&m, 0.0, 0); let mut ev = vec![]; while r.t < from { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } let v = r.v.len(); r.fall_over(0.0, &mut ev); let (t0, p0) = (r.t, r.p); let mut slid = 0.0; let mut worst = 0f32;
            while r.down > 0.0 { let p = r.p; r.step(&m, Input::default(), &mut ev); worst = worst.max((r.p - p).len()); if r.rise > 0.0 && slid == 0.0 { slid = r.t - t0; } } println!("{secs}: {:.0} km/h, slides {:.0} m in {slid:.1} s, up after {:.1} s, turned over {} times", v * 3.6, (r.p - p0).len(), r.t - t0, r.roll.1 / -TAU); assert!(worst < v * DT * 1.6 + 0.05, "jumped {worst} m"); assert!((2.0..4.6).contains(&(r.t - t0))); }
    }
}
