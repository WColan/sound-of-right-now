//! Riding: gravity, edges, air, rails and falling over, in fixed steps so the same input always gives the same run.
use crate::math::*;
use crate::mountain::*;
use std::f32::consts::{FRAC_PI_2, PI, TAU};

pub const DT: f32 = 1.0 / 120.0;
const G: f32 = 9.81;
/// Pull of the ground on anyone in the air: heavier than life, so a hop is a hop and only a ramp throws you
const GA: f32 = 12.8;

/// `beat`: seconds from the nearest beat; far off if there is no music
#[derive(Clone, Copy, Debug)]
pub struct Input { pub steer: f32, pub pitch: f32, pub jump: f32, pub brake: f32, pub boost: f32, pub grab: u8, pub beat: f32, /// The way the camera faces, for walking
    pub view: f32, /// Which edge to brake on: left below nothing, right above, and 0 for whichever suits the turn
    pub edge: f32 }
impl Default for Input { fn default() -> Input { Input { steer: 0.0, pitch: 0.0, jump: 0.0, brake: 0.0, boost: 0.0, grab: 0, beat: 9.0, view: 0.0, edge: 0.0 } } }

/// Things worth hearing, seeing or counting. The numbers mean different things for each.
#[derive(Clone, Copy, Debug, PartialEq)]
#[repr(u8)]
pub enum Kind { Jump, Land, Trick, Crash, Up, RailOn, RailOff, Near, Note, Phrase, Finish, Split, Missed, Smash, Stop, Foot, Brush }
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
    pub slip: f32, pub load: f32, pub landed: f32, pub finished: bool, /// When they crossed the line. The clock itself runs on.
    pub ended: f32, held: bool,
    pub meter: f32, pub boosting: bool, pub score: f32, pub chain: u32, pub chain_left: f32, pub best: f32, pub falls: u32, near: f32,
    /// 0 snowboard, 1 skis
    pub kit: u8, pub t: f32, pub top: f32,
    /// How fast the lean is changing; low for speed; wound up for a spin and a flip
    leanv: f32, pub tuck: f32, pub wind: (f32, f32), wound: (f32, f32), free: (bool, bool), popped: bool,
    /// Board turned across the way to stop; stopped; how long down has been held since; on foot, and metres walked
    pub skid: f32, pub parked: bool, pub hold: f32, pub foot: bool, pub gait: f32,
    /// How far across the way the board is turned to stop, and to which side: left below nothing
    pub cross: f32,
    /// The rail being gone for
    pub aim: i32, brushed: f32,
    /// No finish: the ride goes on past the line for as long as there is room
    pub open: bool, over: bool,
}

/// How fast a wound-up spin and flip go, in radians a second
fn quick(ski: bool) -> [f32; 2] { if ski { [9.2, 8.6] } else { [9.9, 8.2] } }
fn wrap(a: f32, full: f32) -> f32 { (a + full * 0.5).rem_euclid(full) - full * 0.5 }

impl Rider {
    pub fn start(m: &Mountain, lane: f32, kit: u8) -> Rider {
        let x = m.centre(0.0) + lane;
        Rider { p: v3(x, m.height(x, 0.0), 0.0), v: v3(0.0, 0.0, -5.0), yaw: 0.0, up: UP, fwd: v3(0.0, 0.0, -1.0), lean: 0.0, crouch: 0.0, air: false, air_time: 0.0, eta: 0.0, look: 0.0, spin: 0.0, turned: 0.0, flip: 0.0, flipv: 0.0, grab: 0, grabbed: 0, grab_time: 0.0,
            rail: -1, rail_time: 0.0, rail_way: 0.0, off_rail: 0.0, down: 0.0, fell: 0.0, rise: 0.0, roll: (0.0, 0.0, 0.5), calm: 0.0, wet: 0.0, smashed: vec![], far: 0.0, safe: 1.0, still: 0.0, slip: 0.0, load: 1.0, landed: 0.0, finished: false, ended: f32::INFINITY, held: false, meter: 0.25, boosting: false, score: 0.0, chain: 0, chain_left: 0.0, best: 0.0, falls: 0, near: 0.0, kit, t: 0.0, top: 0.0,
            leanv: 0.0, tuck: 0.0, wind: (0.0, 0.0), wound: (0.0, 0.0), free: (false, false), popped: false, skid: 0.0, parked: false, hold: 0.0, foot: false, gait: 0.0, aim: -1, brushed: 0.0, open: false, over: false, cross: -1.45 }
    }
    pub fn d(&self) -> f32 { -self.p.z }
    fn heading(&self) -> V3 { v3(self.yaw.sin(), 0.0, -self.yaw.cos()) }
    fn going(&self) -> f32 { self.v.x.atan2(-self.v.z) }
    /// Seconds until the ground, if nothing changes
    fn flight(&self, m: &Mountain) -> f32 { let (mut p, mut v, mut t) = (self.p, self.v, 0.0); while t < 6.0 { v.y -= GA * 0.06; p += v * 0.06; t += 0.06; if p.y < m.floor_height(p) { break; } } t }
    fn take_off(&mut self, spin: f32, ev: &mut Vec<Event>) { self.air = true; self.air_time = 0.0; self.turned = 0.0; self.flip = 0.0; self.flipv = 0.0; self.spin = spin; self.grabbed = 0; self.grab_time = 0.0; self.look = 0.0; self.eta = 1.0; self.aim = -1; self.parked = false; self.wound = (0.0, 0.0); self.free = (false, false); self.popped = false; ev.push((Kind::Jump, [self.crouch, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    /// One roll at most, and none at all when slow
    fn fall_over(&mut self, how: f32, ev: &mut Vec<Event>) { let from = wrap(self.flip, TAU); let over = self.v.len() > 11.0; self.down = 1.0; self.fell = 0.0; self.rise = 0.0; self.roll = (from, if over { -TAU } else { 0.0 }, if over { 1.0 } else { 0.55 }); self.air = false; self.rail = -1; self.flip = from; self.flipv = 0.0; self.spin = 0.0; self.chain = 0; self.chain_left = 0.0; self.falls += 1; self.meter = (self.meter - 0.15).max(0.0); self.grab = 0; self.boosting = false; self.parked = false; self.skid = 0.0; self.wind = (0.0, 0.0); self.aim = -1; ev.push((Kind::Crash, [self.v.len(), how, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    /// Back on the nearest way down, upright and moving
    pub fn recover(&mut self, m: &Mountain, ev: &mut Vec<Event>) {
        let d = self.d().clamp(0.0, m.len + 40.0); let (lane, _) = m.nearest(self.p.x, d); let x = m.path(d, lane); let go = m.toward(d, lane);
        self.p = v3(x, m.height(x, -d), -d); self.v = go * 7.0; self.yaw = go.x.atan2(-go.z); self.down = 0.0; self.rise = 0.0; self.safe = 1.5; self.air = false; self.rail = -1; self.flip = 0.0; self.flipv = 0.0; self.spin = 0.0; self.still = 0.0; self.parked = false; self.skid = 0.0; self.foot = false; ev.push((Kind::Up, [0.0; 8]));
    }
    /// Points for what has just been done. Each new trick in a row counts for more.
    fn award(&mut self, spins: f32, flips: f32, grab: u8, grab_time: f32, rail: f32, clean: f32, beat: f32, ev: &mut Vec<Event>) {
        let kinds = (spins != 0.0) as u8 + (flips != 0.0) as u8 + (grab > 0) as u8 + (rail > 0.0) as u8;
        let mut pts = 260.0 * spins.abs().powf(1.25) + 950.0 * flips.abs().powf(1.3) + if grab > 0 { 320.0 + 420.0 * grab_time } else { 0.0 } + 38.0 * rail;
        if kinds == 0 { if self.air_time > 0.9 { pts = 130.0 * self.air_time; } else { return; } }
        pts *= 1.0 + 0.3 * (kinds.max(1) - 1) as f32; let on = beat.abs() < 0.11; if on { pts *= 1.25; } if clean < 0.5 { pts *= 0.55; }
        self.chain += 1; self.chain_left = 3.4; let k = self.chain.min(8) as f32; pts = (pts / 10.0).round() * 10.0; self.score += pts * k; self.best = self.best.max(pts * k); self.meter = (self.meter + pts / 5200.0).min(1.0);
        ev.push((Kind::Trick, [spins, flips, grab as f32, rail, clean, on as u8 as f32, pts, k]));
    }

    /// The way the board points, turned across when stopping
    fn face(&self) -> V3 { let a = self.yaw + self.cross * self.skid; v3(a.sin(), 0.0, -a.cos()) }
    /// Which side a stop goes: the one asked for, or the way the rider is turning, or already heading. Then square to the slope on that side.
    fn side(&mut self, m: &Mountain, steer: f32, edge: f32) {
        let off = wrap(self.yaw - self.downhill(m), TAU); if edge != 0.0 { // Asked for. From the other edge the board swings through straight and over, and either way it comes round a little toward that side, until it is well across the hill.
            let s = edge.signum(); if self.skid < 0.12 { self.cross = 1.45 * s; } else if self.cross * s <= 0.0 { self.cross = ease(self.cross, s, 0.12, DT); if self.cross * s <= 0.0 { return; } self.cross = s * self.cross.abs().max(0.05); } self.yaw = wrap(self.yaw + s * 0.45 * self.skid * (1.0 - smooth(0.7, 1.25, off * s)) * DT, TAU); }
        else if self.skid < 0.12 { let turn = self.lean + 0.7 * steer; let way = if off.abs() > 1.0 { off } else if turn.abs() > 0.12 { turn } else if off.abs() > 0.10 { off } else { self.cross }; self.cross = 1.45 * way.signum(); }
        let s = self.cross.signum(); self.cross = ease(self.cross, s * (1.5 - off * s).clamp(0.15, 1.6), 0.14, DT);
    }
    fn downhill(&self, m: &Mountain) -> f32 { let n = m.ground(self.p.x, self.p.z).1; if n.x * n.x + n.z * n.z > 0.004 { n.x.atan2(-n.z) } else { let l = m.nearest(self.p.x, self.d()).0; let g = m.toward(self.d(), l); g.x.atan2(-g.z) } }

    pub fn step(&mut self, m: &Mountain, i: Input, ev: &mut Vec<Event>) {
        let dt = DT; let steer = i.steer.clamp(-1.0, 1.0); let ski = self.kit == 1; self.t += dt; let speed = self.v.len(); self.top = self.top.max(speed); self.safe -= dt; self.off_rail -= dt; self.near -= dt; self.brushed -= dt;
        self.landed *= (-dt / 0.35f32).exp(); if !self.air && self.rail < 0 && self.chain_left > 0.0 { self.chain_left -= dt; if self.chain_left <= 0.0 { self.chain = 0; } }
        self.calm = m.rest(self.p.x, self.d()); self.wet = if self.air { 0.0 } else { m.wet(self.p.x, self.p.z) }; if self.down > 0.0 { self.foot = false; return self.tumble(m, dt, ev); }
        let ground = !self.air && self.rail < 0; let released = self.held && i.jump < 0.5; self.held = i.jump > 0.5;
        if self.foot { return self.walk(m, i, released, dt, ev); }
        // Crouched for a jump, the line is locked, and the stick winds up the trick instead of steering
        let ready = i.jump > 0.5; self.crouch = ease(self.crouch, if ready && !self.air { 1.0 } else { 0.0 }, if ready { 0.24 } else { 0.12 }, dt);
        if ready && !self.air { self.wind = (ease(self.wind.0, steer, 0.12, dt), ease(self.wind.1, i.pitch.clamp(-1.0, 1.0), 0.12, dt)); } else if !ready && !released { self.wind = (ease(self.wind.0, 0.0, 0.10, dt), ease(self.wind.1, 0.0, 0.10, dt)); }
        self.tuck = ease(self.tuck, if ground && !ready { smooth(0.3, 0.85, -i.pitch) } else { 0.0 }, 0.16, dt);
        // The body rolls into a lean and out of it again; it never jumps from one to another
        let to = if ready && ground { 0.0 } else { steer }; let w = if self.air { 9.0 } else { (if ski { 18.5 } else { 17.5 }) - 4.0 * smooth(8.0, 32.0, speed) }; self.leanv += ((to - self.lean) * w * w - 2.0 * w * self.leanv) * dt; self.lean += self.leanv * dt;
        self.boosting = i.boost > 0.5 && self.meter > 0.0 && !self.finished; if self.boosting { self.meter = (self.meter - 0.27 * dt).max(0.0); }
        if self.rail >= 0 { self.slide(m, steer, released, i.beat, dt, ev); } else if !self.air { self.carve(m, i, steer, released, ski, dt, ev); } else { self.fly(m, i, steer, released, ski, dt, ev); }
        if self.foot { return; }
        if self.rail < 0 && self.off_rail <= 0.0 { self.catch_rail(m, i.beat, ev); }
        self.bump_into(m, ev);
        if let Some(d) = m.fallen(self.p) { self.p.z = -d; self.p.y = m.height(self.p.x, self.p.z); self.v = self.v * 0.35; if self.down <= 0.0 { self.fall_over(2.0, ev); } }
        self.line(m, ev);
        let lost = m.nearest(self.p.x, self.d()).1 > 165.0 || self.d() < -60.0; self.still = if self.v.len() < 0.9 && !self.finished && self.calm < 0.3 && i.brake < 0.1 && !self.parked && !(self.open && self.over) { self.still + dt } else { 0.0 };
        if (lost || self.still > 3.0) && self.down <= 0.0 { self.recover(m, ev); }
    }
    /// Over the finish
    fn line(&mut self, m: &Mountain, ev: &mut Vec<Event>) { if !self.over && self.d() > m.len { self.over = true; self.finished = !self.open; self.ended = self.t - ((self.d() - m.len) / (-self.v.z).max(1.0)).min(DT); ev.push((Kind::Finish, [self.t, self.score, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } let end = m.len + 78.0; if self.d() > end { self.p.z = -end; self.v.z = self.v.z.max(0.0); } }

    fn carve(&mut self, m: &Mountain, i: Input, steer: f32, released: bool, ski: bool, dt: f32, ev: &mut Vec<Event>) {
        let (_, n) = m.floor(self.p); let (grip, roll) = m.feel(self.p.x, self.p.z); let speed = self.v.len(); let ready = i.jump > 0.5;
        let brake = i.brake.max(if ready { 0.0 } else { smooth(0.35, 0.85, i.pitch) }); if brake > 0.1 && !self.parked { self.side(m, steer, i.edge); } self.skid = ease(self.skid, if self.parked { 1.0 } else { smooth(0.1, 0.8, brake) }, if brake > 0.1 { 0.20 } else { 0.28 }, dt);
        if self.parked {
            // Standing still, board across the slope, until asked to go. Keep holding down to step off it.
            self.v = V3::default(); self.slip = 0.0; self.load = 1.0; self.p.y = m.floor_height(self.p); self.up = self.up.lerp(n, 0.08).unit(); self.fwd = self.face().flat(n).unit(); self.hold = if brake > 0.5 { self.hold + dt } else { 0.0 };
            if self.hold > 0.8 { self.foot = true; self.parked = false; self.skid = 0.0; self.yaw = self.fwd.x.atan2(-self.fwd.z); self.gait = 0.0; ev.push((Kind::Foot, [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); return; }
            if i.pitch < -0.3 || i.boost > 0.5 || steer.abs() > 0.5 && !ready || released { self.parked = false; self.yaw = self.downhill(m) + if ready || released { 0.0 } else { steer * 0.9 }; self.v = self.heading().flat(n).unit() * 2.2; self.still = 0.0; if !released { return; } } else { return; }
        }
        // Carving: a tighter arc when slow, a longer one at speed. The arc turns the board; the edge turns the rider.
        // Holding a turn ends in a traverse across the slope, never a circle.
        self.yaw = wrap(self.yaw, TAU); let across = 1.0 - smooth(1.02, 1.42, self.yaw * self.lean.signum());
        self.yaw += across * self.lean * (2.45 - 1.32 * smooth(5.0, 32.0, speed)) * if ski { 1.06 } else { 1.0 } * (0.35 + 0.65 * smooth(0.5, 6.0, speed)) * (1.0 + 0.45 * brake) * (1.0 - 0.30 * self.tuck) * dt;
        if let Some((want, pull)) = self.drawn(m, steer, ready) { self.yaw += wrap(want - self.yaw, TAU) * (1.0 - (-dt * 5.5 * pull).exp()); }
        let f = self.heading().flat(n).unit(); let s = f.cross(n);
        let v = self.v.flat(n) + v3(0.0, -G, 0.0).flat(n) * dt; let (vf, vs) = (v.dot(f), v.dot(s));
        // The edge resists sliding sideways up to a limit; beyond it the board skids and sheds speed.
        let hold = G * grip * (1.9 + 1.3 * self.lean.abs()) * dt; let give = (vs * (9.0 * dt)).clamp(-hold, hold); let vs2 = vs - give;
        self.slip = ease(self.slip, vs.abs().max(speed * 0.45 * self.skid), 0.05, dt); self.load = ease(self.load, 1.0 + (give / dt).abs() / G, 0.06, dt);
        let idle = self.calm > 0.4 && steer.abs() < 0.15 && !ready && i.boost < 0.5 && speed < 4.5 && self.tuck < 0.1; let past = self.d() - m.len; let end = if self.finished { 5.0 } else if self.open && past > 25.0 { 2.0 + 0.25 * (past - 25.0) } else if idle { 3.2 } else { 0.0 };
        let low = self.tuck.max(self.crouch * 0.6); let drag = (0.0051 - 0.0020 * low - if ski { 0.0002 } else { 0.0 }) * vf * vf + roll * G + vs.abs() * 0.32 + brake * (3.0 + 11.0 * self.skid) + end;
        let vf2 = vf - vf.signum() * (drag * dt).min(vf.abs()) + if self.boosting { 5.2 * dt } else { 0.0 } + if self.tuck > 0.2 && speed < 8.0 { 2.6 * self.tuck * dt } else { 0.0 } + give.abs() * 0.30 * if vf > 0.0 { 1.0 } else { 0.0 };
        self.v = f * vf2 + s * vs2; self.fwd = self.face().flat(n).unit(); self.up = self.up.lerp(n, 1.0 - (-dt / 0.07f32).exp()).unit();
        if brake > 0.4 && speed < 0.8 && !self.finished { self.parked = true; self.hold = 0.0; self.v = V3::default(); ev.push((Kind::Stop, [0.0; 8])); return; }
        if speed < 3.0 && !self.finished && !idle && brake < 0.1 && !(self.over && past > 20.0) { self.v += f * (1.8 * dt); }
        let ramp = m.ramp(self.p.x, self.p.z); if released { self.pop(m, n, ramp, ski, ev); }
        self.p += self.v * dt; let (h, n2) = m.floor(self.p); let gap = self.p.y - h;
        // The end of a rail's own ramp is the start of the rail
        if !self.air { if let Some(k) = ramp { let r = m.kickers[k].rail; if r >= 0 && self.reach(m, r as usize, 1.9) { return self.mount(m, r as usize, i.beat, ev); } } }
        // Stay down over small bumps; leave the ground when it truly drops away.
        if !self.air && !m.gaps.is_empty() && m.gaping(self.p.x, self.d()) { self.p.y = self.p.y.max(h); self.v.y = self.v.y.max(-0.24 * self.v.len()); self.take_off(self.lean * 0.4, ev); }
        if !self.air { if gap > 0.0 && (gap > 0.12 || self.v.dot(n2) > 2.1) { self.take_off(self.lean * 0.4, ev); self.free.0 = ramp.is_some(); self.lure(m, 1.6); } else { self.p.y = h; } }
        if !self.air && self.v.dot(f) < -1.0 { self.yaw += PI; self.fwd = -self.fwd; } // riding backwards is riding: call the leading end the front
    }
    /// Let go of the crouch. A ramp gives far more than flat ground does, and what was wound up is let loose.
    fn pop(&mut self, m: &Mountain, n: V3, ramp: Option<usize>, ski: bool, ev: &mut Vec<Event>) {
        let k = self.crouch; let up = if ramp.is_some() { 1.8 + 3.6 * k } else { 1.5 + 2.7 * k }; self.v += (UP * 0.75 + n * 0.25) * (up * if ski { 0.95 } else { 1.0 }); let w = self.wind; self.take_off(0.0, ev); self.loose(w, ski); self.free = (true, true); self.popped = true;
        // From a rail's ramp, onto the rail; from beside one, across to it
        if let Some(r) = ramp.map(|k| m.kickers[k].rail).filter(|r| *r >= 0) { self.go_for(m, r as usize, 0.30 + 0.22 * k); } else { self.lure(m, 3.4); }
    }
    fn loose(&mut self, w: (f32, f32), ski: bool) { let [a, b] = quick(ski); if w.0.abs() > 0.25 { self.wound.0 = w.0.signum(); self.spin = w.0 * a; } if w.1.abs() > 0.3 { self.wound.1 = w.1.signum(); self.flipv = w.1 * b; } self.wind = (0.0, 0.0); }

    /// A rail just ahead draws in anyone nearly in line with it, unless they are steering away
    fn drawn(&self, m: &Mountain, steer: f32, ready: bool) -> Option<(f32, f32)> {
        let mut best: Option<(f32, f32, f32)> = None;
        for r in &m.rails { let ab = v3(r.b.x - r.a.x, 0.0, r.b.z - r.a.z); let ahead = self.p.z - r.a.z; if !(-3.0..34.0).contains(&ahead) { continue; } let dir = ab.unit(); let q = v3(self.p.x - r.a.x, 0.0, self.p.z - r.a.z); let left = -q.dot(dir); let side = v3(-dir.z, 0.0, dir.x); let off = q.dot(side);
            let room = (1.5 + 0.13 * left.max(0.0)) * if ready { 1.45 } else { 1.0 }; if left < 0.3 || off.abs() > room || self.heading().dot(dir) < 0.80 || !ready && steer * off > 0.45 * off.abs() { continue; }
            let look = (left * 0.55).max(3.0); let to = dir * look - side * off; let pull = (1.0 - smooth(18.0, 34.0, left)) * (1.0 - 0.6 * (off / room).powi(2)) * (1.0 - 0.5 * steer.abs() * !ready as u8 as f32); if best.map_or(true, |b| left < b.2) { best = Some((to.x.atan2(-to.z), pull, left)); } }
        best.map(|b| (b.0, b.1))
    }
    /// Whether this rail has been reached
    fn reach(&self, m: &Mountain, k: usize, side: f32) -> bool { let r = &m.rails[k]; let ab = r.b - r.a; let t = (self.p - r.a).dot(ab) / ab.dot(ab); let q = r.a + ab * t; (-0.012..0.9).contains(&t) && v3(self.p.x - q.x, 0.0, self.p.z - q.z).len() < side && self.v.dot(ab.unit()).abs() > 2.0 }
    /// Change the start of a flight so that it comes down on a rail `secs` from now
    fn go_for(&mut self, m: &Mountain, k: usize, secs: f32) -> bool {
        let r = &m.rails[k]; let ab = r.b - r.a; let len = ab.len(); let dir = ab * (1.0 / len); let flat = v3(dir.x, 0.0, dir.z).unit(); let way = if self.v.dot(flat) >= 0.0 { 1.0 } else { -1.0 }; let along = self.v.dot(flat).abs().max(4.0); let at = (self.p - r.a).dot(dir); let from = if way > 0.0 { at } else { len - at };
        let secs = if from + along * secs > len * 0.45 { ((len * 0.45 - from) / along).max(0.16) } else { secs }; let secs = secs.max((1.0 - from).max(0.0) / along).min(0.9);
        let q = r.a + dir * (at + way * along * secs).clamp(len * 0.02, len * 0.98); let to = q + UP * 0.04 - self.p; let h = v3(to.x, 0.0, to.z) * (1.0 / secs); let up = to.y / secs + 0.5 * GA * secs; if up > 8.5 { return false; } self.v = v3(h.x, up, h.z); self.aim = k as i32; true
    }
    /// If this flight will pass close by a rail, bring it down on it
    fn lure(&mut self, m: &Mountain, reach: f32) {
        let mut best: Option<(f32, usize, f32)> = None;
        for (k, r) in m.rails.iter().enumerate() {
            let (a, b) = (-r.a.z.max(r.b.z), -r.a.z.min(r.b.z)); if self.d() < a - 30.0 || self.d() > b { continue; } let ab = r.b - r.a; let len = ab.len(); let dir = ab * (1.0 / len); let h = v3(self.v.x, 0.0, self.v.z); if h.unit().dot(v3(dir.x, 0.0, dir.z).unit()).abs() < 0.55 { continue; }
            for j in 3..30 { let t = j as f32 * 0.04; let p = self.p + self.v * t - UP * (0.5 * GA * t * t); let s = (p - r.a).dot(dir); if s < len * 0.01 || s > len * 0.88 { continue; } let q = r.a + dir * s; let side = v3(p.x - q.x, 0.0, p.z - q.z).len(); let falling = self.v.y - GA * t < 1.0; let over = p.y - q.y;
                if falling && over < 0.35 && over > -0.8 && side < reach.min(1.0 + 5.0 * t) { if best.map_or(true, |x| side < x.0) { best = Some((side, k, t)); } break; } if falling && over < -0.8 { break; } }
        }
        if let Some((_, k, t)) = best { self.go_for(m, k, t); }
    }

    fn fly(&mut self, m: &Mountain, i: Input, steer: f32, released: bool, ski: bool, dt: f32, ev: &mut Vec<Event>) {
        self.air_time += dt; self.v.y -= GA * dt; self.v = self.v * (1.0 - 0.0018 * self.v.len() * dt); if self.boosting { self.v += v3(self.v.x, 0.0, self.v.z).unit() * (2.6 * dt); } self.skid = ease(self.skid, 0.0, 0.10, dt);
        // Let go a moment late and it still counts
        if released && !self.popped { self.popped = true; if self.air_time < 0.22 { self.v.y += 3.2; let w = self.wind; self.loose(w, ski); self.free = (true, true); self.look = 0.0; } }
        if self.aim < 0 { self.look -= dt; } self.eta -= dt; if self.look <= 0.0 && self.aim < 0 { self.look = 0.12; self.eta = self.flight(m); if self.off_rail <= 0.0 && self.v.y < 4.0 { self.lure(m, 1.5); } } else if self.aim >= 0 { self.eta = self.eta.min(0.5); }
        // Pressing a way that was held before leaving the ground does nothing until it is let go: a bump is not a trick
        if steer.abs() < 0.2 { self.free.0 = true; } if i.pitch.abs() < 0.3 { self.free.1 = true; }
        // Turning: held, it spins, and faster if it was wound up; let go, it settles on the nearest way to land.
        let left = self.eta.max(0.12); let [fast, over] = quick(ski); let hs = steer.abs() > 0.2 && self.free.0; let keep = self.air_time < 0.22;
        let spin = if hs { steer * if self.wound.0 * steer > 0.0 { fast } else { fast * 0.60 } } else if self.wound.0 != 0.0 && keep { self.spin } else { (-wrap(self.yaw - self.going(), PI) / left).clamp(-8.0, 8.0) }; self.spin = ease(self.spin, spin, if hs { 0.15 } else { 0.08 }, dt);
        // Somersaults: one that has begun is finished if there is room for it. A second is at the rider's own risk.
        if self.air_time < 0.02 { if self.eta < 0.50 { self.wound.1 = 0.0; self.flipv = 0.0; self.free.1 = false; } else if self.flipv != 0.0 { self.flipv = self.flipv.signum() * self.flipv.abs().max(TAU / self.eta); } }
        let hf = i.pitch.abs() > 0.5 && self.free.1 && self.air_time > 0.03 && (self.eta > 0.42 || self.flip.abs() > 0.5); let way = if self.flip.abs() > 0.3 { self.flip.signum() } else if self.flipv != 0.0 { self.flipv.signum() } else { i.pitch.signum() };
        let rest = TAU - self.flip.abs().rem_euclid(TAU); let need = rest / left; let first = self.flip.abs() < TAU - 0.2; let round = first && self.flip.abs() > 0.9 && need < 14.0; let rate = if self.wound.1 * i.pitch > 0.0 { over.max(self.flipv.abs().min(12.0)) } else { over * 0.68 };
        let flip = if hf && !(round && need > rate) { i.pitch * rate } else if round { way * need.max(5.0) } else if self.wound.1 != 0.0 && self.air_time < 0.30 { self.wound.1 * over } else if self.flip != 0.0 { (-wrap(self.flip, TAU) / left).clamp(-9.0, 9.0) } else { 0.0 };
        self.flipv = ease(self.flipv, flip, 0.07, dt); self.flip += self.flipv * dt; if round && !hf && self.flip.abs() >= TAU { self.flip = TAU * way; self.flipv = 0.0; self.wound.1 = 0.0; }
        let a = self.spin * dt; self.yaw += a; self.turned += a; if self.aim < 0 { self.v += v3(steer * 2.0 * dt, 0.0, 0.0); }
        self.grab = if self.air_time > 0.05 { i.grab } else { 0 }; if self.grab > 0 { self.grabbed = self.grab; self.grab_time += dt; }
        self.p += self.v * dt; self.fwd = self.face().flat(self.up).unit(); let (h, n) = m.floor(self.p); self.up = self.up.lerp(n.lerp(UP, 0.4).unit(), 1.0 - (-dt / 0.30f32).exp()).unit();
        if self.p.y > h { return; }
        let hit = -self.v.dot(n); self.p.y = h; self.landed = (hit / 11.0).clamp(0.0, 1.0); self.air = false; self.aim = -1; let before = self.v; self.v = self.v.flat(n); self.grab = 0;
        let go = self.going(); let off = wrap(self.yaw - go, PI); let tip = wrap(self.flip, TAU); let long = self.air_time > 0.35 || self.turned.abs() > 2.6;
        if (self.air_time > 0.45 || self.flip.abs() > 0.6) && (off.abs() > 1.22 || tip.abs() > 1.05) { self.v = before.flat(n); return self.fall_over(1.0, ev); }
        let clean = if off.abs() < 0.5 && tip.abs() < 0.55 { 1.0 } else { 0.0 }; let (spins, flips) = self.done(); self.flip = 0.0; self.flipv = 0.0; if long { self.yaw = go + off * 0.35; self.v = self.v * (1.0 - 0.22 * (off.abs() - 0.5).max(0.0) - 0.10 * (tip.abs() - 0.5).max(0.0)); }
        ev.push((Kind::Land, [self.landed, self.air_time, clean, i.beat, 0.0, 0.0, 0.0, 0.0]));
        if long { self.award(spins, flips, self.grabbed_long(), self.grab_time, 0.0, clean, i.beat, ev); }
    }
    /// Half turns and somersaults completed, to the nearest whole one
    fn done(&self) -> (f32, f32) { ((self.turned / PI).round(), (self.flip / TAU).round()) }
    fn grabbed_long(&self) -> u8 { if self.grab_time > 0.16 { self.grabbed } else { 0 } }

    /// On foot, board on your back. The stick is read as the camera sees it.
    fn walk(&mut self, m: &Mountain, i: Input, released: bool, dt: f32, ev: &mut Vec<Event>) {
        self.crouch = 0.0; self.lean = 0.0; self.leanv = 0.0; self.tuck = 0.0; self.boosting = false; self.slip = 0.0; self.load = 1.0; self.still = 0.0;
        if released && !self.air { self.foot = false; self.held = false; let down = self.downhill(m); if (self.yaw - down).cos() < 0.25 { self.yaw = down; } let n = m.floor(self.p).1; self.v = self.heading().flat(n).unit() * 2.6; self.skid = 0.0; self.hold = 0.0; ev.push((Kind::Foot, [0.0; 8])); return; }
        let (s, c) = i.view.sin_cos(); let want = v3(s, 0.0, -c) * -i.pitch + v3(c, 0.0, s) * i.steer; let l = want.len(); let push = ((l - 0.15) / 0.75).clamp(0.0, 1.0); let dir = if l > 0.01 { want * (1.0 / l) } else { V3::default() };
        let (_, n) = m.floor(self.p); let grade = -(n.x * dir.x + n.z * dir.z) / n.y; let top = if i.boost > 0.5 { 7.0 } else { 3.6 } * if grade > 1.25 { 0.0 } else if grade > 0.0 { 1.0 / (1.0 + 1.1 * grade) } else { 1.0 }; let v = dir * (top * push);
        let k = 1.0 - (-dt / if self.air { 0.6 } else { 0.11f32 }).exp(); let vy = self.v.y; self.v.y = 0.0; self.v = self.v.lerp(v, k); let was = self.p; let mut p = self.p + self.v * dt;
        for (gap, to) in [m.obstacle(p).map(|o| (o.0, o.1)), m.wall(p)].into_iter().flatten() { if gap < 0.32 { p = p - to * (0.32 - gap).min(0.12); } }
        for (_, t) in m.things_near(p.z) { if matches!(t.kind, Kit::Person | Kit::Sitter | Kit::Fire | Kit::Table | Kit::Dummy | Kit::Scope | Kit::Rack | Kit::Calm | Kit::Cairn) { let r = match t.kind { Kit::Fire => 1.0, Kit::Table => 0.95, _ => 0.62 }; let q = v3(p.x - t.x, 0.0, p.z - t.z); let l = q.len(); if l < r && l > 0.01 { p += q * ((r - l) / l); } } }
        let d = -p.z; let bad = |p: V3| m.nearest(p.x, -p.z).1 > 150.0 || m.wet(p.x, p.z) > 0.6 && m.snow(p.x, p.z) < 0.5 || m.gaping(p.x, -p.z); if bad(p) && !bad(was) || d < -48.0 || d > m.len + 76.0 { p = v3(was.x, p.y, was.z); self.v = V3::default(); }
        let h = m.floor_height(p); if p.y > h + 0.45 || self.air { let vy = (if self.air { vy } else { 0.0 }) - GA * dt; p.y += vy * dt; self.v.y = vy; self.air = p.y > h; if !self.air { self.landed = (-vy / 11.0).clamp(0.0, 1.0); p.y = h; self.v.y = 0.0; } } else { p.y = h; self.v.y = 0.0; }
        self.air_time = if self.air { self.air_time + dt } else { 0.0 }; let go = v3(p.x - was.x, 0.0, p.z - was.z).len(); self.gait += go; self.p = p; let sp = v3(self.v.x, 0.0, self.v.z).len(); if sp > 0.3 { let to = self.v.x.atan2(-self.v.z); self.yaw += wrap(to - self.yaw, TAU) * (1.0 - (-dt / 0.10f32).exp()); } self.fwd = self.heading(); self.up = self.up.lerp(UP, 0.10).unit();
        self.line(m, ev);
    }

    fn catch_rail(&mut self, m: &Mountain, beat: f32, ev: &mut Vec<Event>) {
        if self.air && self.v.y > 2.5 { return; } let own = self.aim >= 0;
        for k in m.rails_near(self.p.z) {
            let r = &m.rails[k]; let ab = r.b - r.a; let t = (self.p - r.a).dot(ab) / ab.dot(ab); if !(0.0..0.95).contains(&t) { continue; }
            let q = r.a + ab * t; let side = v3(self.p.x - q.x, 0.0, self.p.z - q.z).len(); let over = self.p.y - q.y; let along = self.v.dot(ab.unit());
            if side > if own { 1.2 } else { 0.95 } || !(-0.45..if self.air { 0.22 } else { 0.65 }).contains(&over) || along.abs() < 2.5 { continue; }
            return self.mount(m, k, beat, ev);
        }
    }
    fn mount(&mut self, m: &Mountain, k: usize, beat: f32, ev: &mut Vec<Event>) {
        let r = &m.rails[k]; let dir = (r.b - r.a).unit(); let along = self.v.dot(dir);
        if self.air && (self.air_time > 0.35 || self.turned.abs() > 2.6) { let (s, f) = self.done(); let tip = wrap(self.flip, TAU); if tip.abs() > 1.25 { return self.fall_over(1.0, ev); } self.award(s, f, self.grabbed_long(), self.grab_time, 0.0, 1.0, beat, ev); }
        // None of the speed is lost to having come at it from one side, or down onto it
        let v = v3(self.v.x, 0.0, self.v.z).len().max(along.abs()); self.rail = k as i32; self.rail_time = 0.0; self.far = 0.0; self.rail_way = along.signum(); self.air = false; self.air_time = 0.0; self.aim = -1; self.flip = 0.0; self.flipv = 0.0; self.grab = 0; self.skid = 0.0; self.v = dir * (along.signum() * v); self.turned = 0.0; ev.push((Kind::RailOn, [r.log as u8 as f32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]));
    }
    fn slide(&mut self, m: &Mountain, steer: f32, released: bool, beat: f32, dt: f32, ev: &mut Vec<Event>) {
        let r = &m.rails[self.rail as usize]; let ab = r.b - r.a; let len = ab.len(); let dir = ab * (self.rail_way / len); self.rail_time += dt;
        let v = (self.v.dot(dir) + (-G * dir.y - 0.015 * G + 0.5 + if self.boosting { 5.0 } else { 0.0 }) * dt).max(4.0); self.v = dir * v; self.far += v * dt; let t0 = (self.p - r.a).dot(ab) / (len * len); let t = (t0 + self.rail_way * v * dt / len).clamp(-0.1, 1.1);
        // All of the way forward, while whatever is left of being off to one side fades
        let off = self.p - (r.a + ab * t0); let on = r.a + ab * t; self.p = on + off * (-dt / 0.045f32).exp(); self.up = self.up.lerp(UP, 1.0 - (-dt / 0.08f32).exp()).unit();
        // Steering turns the board across the rail
        let want = dir.x.atan2(-dir.z) + if self.held { 0.0 } else { steer * FRAC_PI_2 }; self.yaw += wrap(want - self.yaw, TAU) * (1.0 - (-dt / 0.09f32).exp()); self.fwd = self.heading().flat(self.up).unit();
        // Only past the end it is heading for: a rider can be put on a hand's breadth before the start
        if released || if self.rail_way > 0.0 { t > 1.0 } else { t < 0.0 } {
            let time = self.rail_time; self.rail = -1; self.off_rail = 0.5; self.air_time = 0.0; if time > 0.12 { self.award(0.0, 0.0, 0, 0.0, self.far.max(1.0), 1.0, 9.0_f32.min(beat), ev); } ev.push((Kind::RailOff, [time, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]));
let k = self.crouch; let w = self.wind; let ski = self.kit == 1; if released { self.v += UP * (1.7 + 2.9 * k) + v3(steer * 1.6 * (1.0 - k), 0.0, 0.0); } else { self.v.y += 0.5; } self.take_off(0.0, ev); if released { self.loose(w, ski); self.popped = true; self.free = (true, true); } else { self.free.0 = true; }
        }
    }
    fn bump_into(&mut self, m: &Mountain, ev: &mut Vec<Event>) {
        if self.rail >= 0 { return; }
        // People with their eyes shut can't step aside, so the way goes round them
        for (_, t) in m.things_near(self.p.z) { if !matches!(t.kind, Kit::Calm | Kit::Seat | Kit::Cairn) || (self.p.y - t.y).abs() > 1.3 { continue; } let q = v3(self.p.x - t.x, 0.0, self.p.z - t.z); let l = q.len(); if l > 1.15 || l < 0.01 { continue; }
            let n = q * (1.0 / l); self.p += n * (1.15 - l).min(0.3); let into = self.v.x * n.x + self.v.z * n.z; if into >= 0.0 { continue; } let was = self.v.x.atan2(-self.v.z); let side = v3(-n.z, 0.0, n.x); let along = self.v.x * side.x + self.v.z * side.z; self.v = self.v - n * into + side * (-into * 0.8 * if along < 0.0 { -1.0 } else { 1.0 }); self.yaw += wrap(self.v.x.atan2(-self.v.z) - was, TAU); }
        if self.safe > 0.0 { return; }
        for (k, t) in m.things_near(self.p.z) { if t.kind == Kit::Dummy && !self.smashed.contains(&(k as u16)) && (t.x - self.p.x).powi(2) + (t.z - self.p.z).powi(2) < 1.1 && (self.p.y - t.y).abs() < 1.8 { self.smashed.push(k as u16); self.meter = (self.meter + 0.05).min(1.0); self.score += 100.0; ev.push((Kind::Smash, [k as f32, 100.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } }
        if let Some((gap, to)) = m.wall(self.p) { let into = self.v.dot(to); if gap < 0.35 && into > 0.0 { self.p = self.p - to * (0.35 - gap).min(0.6); if into > 6.5 { self.v = self.v - to * (into * 1.25); return self.fall_over(0.0, ev); } self.v = self.v - to * into; } }
        let Some((gap, to, t)) = m.obstacle(self.p) else { return }; let base = m.height(t.x, t.z); let tall = if t.kind >= 2 { t.h * 0.8 } else { t.h * 0.55 }; if self.p.y > base + tall { return; }
        let into = self.v.dot(to); let speed = self.v.len();
        if t.kind < 2 && gap < 1.1 && speed > 4.0 && self.brushed <= 0.0 { self.brushed = 0.4; ev.push((Kind::Brush, [t.x, base, t.z, t.h, t.kind as f32, speed, 0.0, 0.0])); }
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
    if !r.air && r.v.len() < 6.0 { i.boost = 1.0; } if !r.air { i.pitch = -0.45 * (1.0 - i.steer.abs()); }
    if r.air {
        // Decide once per jump, from where it began
        let k = cell((r.p.x - r.v.x * r.air_time) as i32 / 3, (r.p.z - r.v.z * r.air_time) as i32 / 6, s.seed); let whole = r.eta + r.air_time; let brave = whole - 0.35 - (1.0 - s.flair) * 1.2; i.steer = 0.0;
        if s.flair > 0.0 && brave > 0.3 { let turns = ((brave * (0.5 + 0.5 * k) * 6.0) / PI).floor().min(6.0); let way = if k > 0.5 { 1.0 } else { -1.0 }; if k * 7.0 % 1.0 > 0.35 { if r.turned.abs() < turns * PI - 0.9 { i.steer = way; } } else if brave > 0.75 && r.flip.abs() < TAU * 0.62 { i.pitch = way; } if r.air_time > 0.25 && r.eta > 0.3 { i.grab = 1 + (k * 40.0) as u8 % 5; } }
    }
    i
}
/// Someone on their best day: takes the ramps wound up, starts only what there is room to finish, comes down straight, rides the rails and picks up the lights.
#[derive(Clone, Debug, Default)]
pub struct Ace { seed: u32, pick: u32, /// Half turns, somersaults and a grab, for the jump about to happen or happening
    plan: Option<(f32, f32, u8)>, last: (f32, f32), jumps: u32, side: f32 }
impl Ace {
    /// `seed` decides which ways down, and which tricks
    pub fn new(m: &Mountain, seed: u32) -> Ace {
        let n = m.lanes.len(); let mut pick = 0; let mut had: Vec<(f32, f32)> = vec![];
        for k in 0..n { let i = (k + seed as usize) % n; if i == 0 { if cell(seed as i32, 3, 51) < 0.35 { break; } continue; } let l = &m.lanes[i]; if had.iter().all(|h| l.d1 + 60.0 < h.0 || l.d0 - 60.0 > h.1) { had.push((l.d0, l.d1)); pick |= 1 << i; } }
        Ace { seed, pick, ..Default::default() }
    }
    pub fn picked(&self) -> u32 { self.pick }
    fn dice(&self, k: i32) -> f32 { cell(self.jumps as i32 * 7 + k, 13, self.seed) }
    /// How long a jump from this ramp will last
    fn flight(&self, m: &Mountain, r: &Rider, k: &Kicker) -> f32 {
        let go = v3(k.dx, 0.0, k.dz); let at = |s: f32| { let p = v3(k.x, 0.0, k.z) + go * s; p + UP * m.floor_height(p + UP * 40.0) }; let (a, b) = (at(k.len - 1.2), at(k.len - 0.1)); let way = (b - a).unit(); let mut q = r.clone(); q.p = b; q.v = way * r.v.len() + UP * 4.6; q.flight(m)
    }
    fn choose(&mut self, secs: f32) -> (f32, f32, u8) {
        let room = secs - 0.42; let need = |s: f32, f: f32| (s.abs() * PI / 8.6).max(f.abs() * TAU / 7.6) + if s != 0.0 && f != 0.0 { 0.12 } else { 0.0 };
        let all = [(0.0, 0.0), (1.0, 0.0), (2.0, 0.0), (3.0, 0.0), (4.0, 0.0), (6.0, 0.0), (0.0, 1.0), (0.0, -1.0), (1.0, 1.0), (2.0, 1.0), (2.0, -1.0), (0.0, 2.0), (4.0, 1.0)]; let can: Vec<(f32, f32)> = all.into_iter().filter(|&(s, f)| need(s, f) <= room && need(s, f) >= room * 0.42 && (s, f) != self.last).collect();
        let t = if can.is_empty() { (0.0, 0.0) } else { can[(self.dice(1) * can.len() as f32) as usize % can.len()] }; self.last = t; let way = if self.dice(2) < 0.5 { 1.0 } else { -1.0 }; let grab = if room > need(t.0, t.1) * 0.8 && room > 0.25 && self.dice(3) < 0.8 { 1 + (self.dice(4) * 6.0) as u8 % 6 } else { 0 }; (t.0 * way, t.1, grab)
    }
    /// `light`: the next one there is to pick up
    pub fn ride(&mut self, m: &Mountain, r: &Rider, light: Option<V3>) -> Input {
        let s = Style { pick: self.pick, ..Style::plain() }; let d = r.d(); let v = r.v.len(); let mut i = follow(m, r, &s); if r.down > 0.0 { self.plan = None; return i; }
        if r.air {
            // Whatever was planned, for as long as there is time to come down straight. Off a drop with no ramp, a grab at most.
            i = Input::default(); let long = r.eta + r.air_time; if self.plan.is_none() { self.jumps += 1; self.plan = Some((0.0, 0.0, if long > 1.0 { 1 + (self.dice(4) * 6.0) as u8 % 6 } else { 0 })); }
            let (s, f, g) = self.plan.unwrap(); if s != 0.0 && r.turned.abs() < s.abs() * PI - 0.9 && r.eta > 0.28 { i.steer = s.signum(); } if f != 0.0 && r.flip.abs() < f.abs() * TAU - 0.9 && r.eta > 0.30 { i.pitch = f.signum(); } if g > 0 && r.air_time > 0.12 && r.eta > 0.34 { i.grab = g; } return i;
        }
        if r.rail >= 0 {
            // Across it for a while, then off the end with half a turn
            let q = &m.rails[r.rail as usize]; let end = if r.rail_way > 0.0 { q.b } else { q.a }; let left = (end - r.p).len(); i = Input::default(); if self.plan.map_or(true, |p| p.2 != 99) { self.jumps += 1; self.side = if self.dice(5) < 0.5 { 1.0 } else { -1.0 }; self.plan = Some((if self.dice(6) < 0.6 { 1.0 } else { 2.0 } * self.side, 0.0, 99)); }
            if left > v * 0.42 { if r.rail_time > 0.12 { i.steer = self.side; } } else if left > v * 0.045 { i.jump = 1.0; i.steer = self.side; } else { let (s, _, _) = self.plan.unwrap(); self.plan = Some((s, 0.0, 0)); } return i;
        }
        // A ramp it is lined up with
        let ramp = m.kickers.iter().filter_map(|k| { let q = v3(r.p.x - k.x, 0.0, r.p.z - k.z); let go = v3(k.dx, 0.0, k.dz); let s = q.dot(go); if s < -v * 0.85 - 2.0 || s > k.len { return None; } let h = r.heading(); let ahead = h.dot(go); let side = v3(-k.dz, 0.0, k.dx); let lip = q.dot(side) + (k.len - s) * h.dot(side) / ahead.max(0.3); if ahead > 0.90 && lip.abs() < k.w * 0.8 + if k.rail >= 0 { 0.8 } else { 0.0 } { Some((s, k)) } else { None } }).min_by(|a, b| (a.1.len - a.0).total_cmp(&(b.1.len - b.0)));
        if let Some((s, k)) = ramp { if v > 6.0 {
            if r.crouch < 0.02 || self.plan.is_none() { self.jumps += 1; let secs = self.flight(m, r, k); self.plan = Some(if k.rail >= 0 { (0.0, 0.0, 0) } else { self.choose(secs) }); }
            i.boost = 0.0; i.pitch = 0.0; if s < k.len - v * 0.022 { i.jump = 1.0; } if s > k.len - v * 0.32 { let (a, b, _) = self.plan.unwrap(); i.steer = a.signum() * (a != 0.0) as u8 as f32; i.pitch = b.signum() * (b != 0.0) as u8 as f32; } return i;
        } }
        if r.t - r.air_time > 0.0 { self.plan = None; }
        // Between them: toward the lights, and quicker where it is straight
        if let Some(q) = light { let on = m.chosen(-q.z, self.pick); let off = q.x - m.path(-q.z, on); if off.abs() < 8.0 && !m.near_feature(r.p.x, d, 40.0) { let look = 9.0 + v * 0.72; let on = m.chosen(d + look, self.pick); let want = (m.path(d + look, on) + off - r.p.x).atan2(look); i.steer = (wrap(want - r.yaw, TAU) * 2.4).clamp(-1.0, 1.0); i.pitch = -0.45 * (1.0 - i.steer.abs()); } }
        if (r.meter > 0.45 || r.boosting && r.meter > 0.08) && i.steer.abs() < 0.30 && v < 25.0 && !m.near_feature(r.p.x, d, 45.0 + v * 1.5) && d < m.len - 60.0 { i.boost = 1.0; } i
    }
}
impl Mountain { pub fn near_feature(&self, x: f32, d: f32, ahead: f32) -> bool { self.kickers.iter().any(|k| { let a = -k.z - d; a > -k.len && a < ahead && (k.x - x).abs() < 30.0 }) } }

#[cfg(test)]
mod tests {
    use super::*; use crate::mountain::tests::facts;
    fn ride(steer: f32, secs: f32, mut before: impl FnMut(&Rider) -> Input) -> (Rider, Vec<Event>) { let mut m = Mountain::at(&facts(40.8, -74.2), Face::Summit); m.clear(); let mut r = Rider::start(&m, 0.0, 0); let mut ev = vec![]; for _ in 0..(8.0 / DT) as usize { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } ev.clear(); let t0 = r.t; while r.t - t0 < secs { let mut i = before(&r); i.steer += steer; r.step(&m, i, &mut ev); } (r, ev) }
    #[test]
    fn holding_a_turn_never_goes_in_circles() { for s in [-1.0, 1.0] { let (r, _) = ride(s, 6.0, |_| Input::default()); assert!(r.yaw.abs() < 1.6 && r.yaw * s > 0.6, "{}", r.yaw); } }
    #[test]
    fn a_held_spin_lands_clean_when_let_go() {
        for (spin, pitch, want) in [(1.0, 0.0, "spin"), (0.0, 1.0, "flip"), (1.0, -1.0, "both")] {
            let (r, ev) = ride(0.0, 12.0, |r| { let go = !r.air && r.crouch < 0.97 || r.air && !r.held; let mut i = Input { jump: if go && !r.air { 1.0 } else { 0.0 }, ..Default::default() }; if !r.air || r.eta > 0.30 { i.steer = spin; i.pitch = pitch; } if !r.air && i.jump < 0.5 && !r.held { i.steer = 0.0; i.pitch = 0.0; } i });
            println!("{want}: falls {}, {:?}", r.falls, ev.iter().filter(|e| e.0 == Kind::Trick).map(|e| (e.1[0], e.1[1], e.1[4])).collect::<Vec<_>>()); assert_eq!(r.falls, 0);
        }
    }
    /// How long, how high and how far one jump goes
    fn leap(kicker: Option<(f32, f32)>, crouch: bool, speed: f32) -> (f32, f32, f32) {
        let mut m = Mountain::at(&facts(40.8, -74.2), Face::Summit); m.clear(); let d = 300.0; let lip = v3(m.route(d), 0.0, -d); let w = m.along(d);
        if let Some((len, h)) = kicker { let p = lip; m.add_kicker(Kicker { x: p.x, z: p.z, dx: w.x, dz: w.z, len, h, w: 4.0, rail: -1 }); }
        let len = kicker.map_or(6.0, |k| k.0); let mut r = Rider::start(&m, 0.0, 0); r.p = lip - w * 16.0; r.p.y = m.height(r.p.x, r.p.z); r.yaw = w.x.atan2(-w.z); r.v = w * speed; let mut ev = vec![]; let mut up = 0f32; let mut from = None;
        for _ in 0..1200 { let s = (r.p - lip).dot(w); let i = Input { jump: if crouch && s < len - speed * 0.02 { 1.0 } else { 0.0 }, ..Default::default() }; r.step(&m, i, &mut ev); if r.air { let f = *from.get_or_insert(r.p); up = up.max(r.p.y - m.height(r.p.x, r.p.z)); if false { println!("{f:?}"); } } else if let Some(f) = from { return (ev.iter().find(|e| e.0 == Kind::Land).map_or(0.0, |e| e.1[1]), up, v3(r.p.x - f.x, 0.0, r.p.z - f.z).len()); } } (0.0, 0.0, 0.0)
    }
    #[test]
    fn only_a_ramp_throws_you() {
        for v in [10.0, 16.0, 24.0] { let flat = leap(None, true, v); let (small, big) = (leap(Some((8.0, 1.2)), true, v), leap(Some((14.5, 3.3)), true, v)); let lazy = leap(Some((14.5, 3.3)), false, v);
            println!("{:.0} km/h: flat {flat:.2?}, small ramp {small:.2?}, big ramp {big:.2?}, big ramp without jumping {lazy:.2?} (seconds, metres up, metres along)", v * 3.6); assert!(flat.1 < 1.6 && flat.0 < 1.1, "{flat:?}"); if v > 12.0 { assert!(big.0 > flat.0 * 1.6 && big.1 > flat.1 * 2.0); } }
    }
    #[test]
    fn a_rail_ramp_puts_you_on_the_rail() {
        // Half a metre off line, a metre, steering or not, jumping or not: the rail is still there
        let (mut on, mut n, mut hop) = (0, 0, [0, 0]); for day in 0..5 { let c = crate::course::Course::new(&facts(40.8, -74.2), Face::Park, day, &[]); for q in c.m.rails.iter() { for off in [-1.2, -0.6, 0.0, 0.6, 1.2] { for jump in [false, true] { for v in [9.0, 13.0, 15.0, 18.5, 22.0, 24.7] {
            let w = v3(q.b.x - q.a.x, 0.0, q.b.z - q.a.z).unit(); let side = v3(-w.z, 0.0, w.x); let mut r = Rider::start(&c.m, 0.0, 0); r.p = v3(q.a.x, 0.0, q.a.z) - w * 22.0 + side * off; r.p.y = c.m.height(r.p.x, r.p.z); r.yaw = w.x.atan2(-w.z); r.v = w * v; let mut ev = vec![]; let mut got = false;
            for _ in 0..600 { let left = (v3(q.a.x, 0.0, q.a.z) - r.p).dot(w); r.step(&c.m, Input { jump: if jump && left > 1.5 { 1.0 } else { 0.0 }, ..Default::default() }, &mut ev); if r.rail >= 0 && r.rail_time > 0.25 { got = true; break; } if left < -14.0 { break; } } n += 1; on += got as i32; if jump { hop[0] += got as i32; hop[1] += 1; } } } } } }
        println!("{on} of {n} got on, {} of {} when jumping", hop[0], hop[1]); assert!(on * 100 > n * 93);
    }
    /// A trigger for each edge, whatever the turn, and over from one to the other. Without one, a stop goes the way of the turn.
    #[test]
    fn each_edge_when_asked() {
        let mut worst = 0f32; let mut n = 0; for face in [Face::Summit, Face::Forest] { let mut m = Mountain::at(&facts(40.8, -74.2), face); m.clear(); for kit in [0, 1] { for from in [7.0, 12.0, 20.0] {
            let start = || { let mut r = Rider::start(&m, 0.0, kit); let mut ev = vec![]; while r.t < from { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } r };
            for (edge, steer, want) in [(-1.0, -0.8, -1.0), (-1.0, 0.0, -1.0), (-1.0, 0.8, -1.0), (1.0, -0.8, 1.0), (1.0, 0.0, 1.0), (1.0, 0.8, 1.0), (0.0, 0.8, 1.0), (0.0, -0.8, -1.0)] { let mut r = start(); let mut ev = vec![]; for _ in 0..24 { r.step(&m, Input { steer, ..Default::default() }, &mut ev); } if r.air || r.down > 0.0 || r.rail >= 0 { continue; }
                let (p, mut t, mut last, mut jump) = (r.p, 0.0, r.fwd, 0f32); while !r.parked && t < 6.0 && r.down <= 0.0 { r.step(&m, Input { brake: 1.0, edge, steer: if edge == 0.0 { steer * 0.6 } else { 0.0 }, ..Default::default() }, &mut ev); t += DT; jump = jump.max(r.fwd.dot(last).clamp(-1.0, 1.0).acos()); last = r.fwd; if t > 0.45 && !r.air { assert!(r.cross * want > 0.0, "asked for {edge}, turning {steer}: went {}", r.cross); } } if r.down > 0.0 { continue; }
                let off = wrap(r.fwd.x.atan2(-r.fwd.z) - r.downhill(&m), TAU); assert!(r.parked && off * want > 0.9 && off * want < 2.35, "asked for {edge}, turning {steer}: ended {off:.2} from downhill"); assert!(jump < 0.2, "jumped {jump}"); worst = worst.max((r.p - p).len()); n += 1; }
            let mut r = start(); let mut ev = vec![]; let (t0, mut sides, mut last) = (r.t, 0, 0.0); while r.t - t0 < 3.2 && r.down <= 0.0 && !r.parked { let edge = if ((r.t - t0) / 0.8) as i32 % 2 == 0 { 1.0 } else { -1.0 }; r.step(&m, Input { brake: 0.35, edge, ..Default::default() }, &mut ev); if r.cross.signum() != last && r.skid > 0.15 { sides += 1; last = r.cross.signum(); } } if r.t - t0 > 3.1 { assert!(sides >= 3, "{sides} edges in 3 s"); }
        } } } println!("{n} stops, the longest {worst:.0} m"); assert!(n > 60);
    }
    #[test]
    fn down_stops_you_and_lets_you_walk() {
        let mut m = Mountain::at(&facts(40.8, -74.2), Face::Summit); m.clear(); let mut r = Rider::start(&m, 0.0, 0); let mut ev = vec![]; while r.t < 9.0 { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } let v = r.v.len(); let (t, p) = (r.t, r.p); let down = Input { pitch: 1.0, ..Default::default() };
        while !r.parked { r.step(&m, down, &mut ev); assert!(r.t - t < 6.0); } println!("from {:.0} km/h: stopped in {:.1} s and {:.0} m", v * 3.6, r.t - t, (r.p - p).len());
        let p = r.p; for _ in 0..1200 { r.step(&m, Input::default(), &mut ev); } assert!((r.p - p).len() < 0.05 && r.parked, "should stay stopped");
        while !r.foot { r.step(&m, down, &mut ev); assert!(r.t - t < 20.0); } let p = r.p; for _ in 0..(20.0 / DT) as usize { r.step(&m, Input { pitch: 1.0, ..Default::default() }, &mut ev); } println!("walked {:.0} m, {:.0} m up", (r.p - p).len(), r.p.y - p.y); assert!(r.p.y > p.y + 4.0 && r.foot);
        for k in 0..60 { r.step(&m, Input { jump: (k < 20) as u8 as f32, ..Default::default() }, &mut ev); } assert!(!r.foot); for _ in 0..600 { r.step(&m, Input::default(), &mut ev); } assert!(r.v.len() > 3.0, "back on the board and moving");
    }
    #[test]
    fn a_lean_rolls_in_and_out() { let (mut worst, mut last) = (0f32, None); let (_, _) = ride(0.0, 3.0, |r| { if let Some(l) = last { worst = worst.max((r.lean - l as f32).abs() / DT); } last = Some(r.lean); Input { steer: if r.t % 1.0 < 0.5 { 1.0 } else { -1.0 }, ..Default::default() } }); println!("fastest lean {worst:.1} a second"); assert!(worst < 12.0); }
    #[test]
    fn riding_at_people_sitting_goes_round_them() {
        let (mut runs, mut falls, mut least) = (0, 0, 9.0f32); for face in [Face::Summit, Face::Forest, Face::Lake, Face::Park] { let c = crate::course::Course::new(&facts(40.8, -74.2), face, 20814, &crate::course::tests::tune()); let m = &c.m;
            for t in m.things.iter().filter(|t| t.kind == Kit::Calm) { let mut r = Rider::start(m, 0.0, 0); r.p = v3(t.x, 0.0, t.z + 9.0); r.p.y = m.floor_height(r.p); r.v = v3(0.0, 0.0, -12.0); r.yaw = 0.0; r.t = 5.0; let mut ev = vec![]; let mut near = 9.0f32; for _ in 0..200 { r.step(m, Input::default(), &mut ev); if (r.p.y - t.y).abs() < 1.2 { near = near.min((r.p.x - t.x).hypot(r.p.z - t.z)); } assert!(r.p.x.is_finite() && r.v.len() < 60.0); } runs += 1; falls += r.falls; least = least.min(near); } }
        println!("{runs} rides at someone, {falls} falls, nearest {least:.2} m"); assert!(runs > 8 && least > 0.75 && falls * 6 <= runs, "{runs} {falls} {least}");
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
