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
pub enum Kind { Jump, Land, Trick, Crash, Up, RailOn, RailOff, Near, Note, Phrase, Finish, Split, Missed, Smash, Stop, Foot, Brush, Bump, Bumps }
pub type Event = (Kind, [f32; 8]);
/// Metres inside the end of the measured ground where a free ride turns back
const EDGE: f32 = 40.0;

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
    /// The rail being gone for
    pub aim: i32, brushed: f32,
    /// No finish: the ride goes on past the line for as long as there is room
    pub open: bool, over: bool,
    /// Riding freely: metres of loose snow underfoot, and how far up out of it speed has lifted the board, 0 to 1
    pub deep: f32, pub float: f32,
    /// Among moguls: how bumped it is, how well the turns are falling in with them, how many so far, since when, and the last one's side and age
    pub bumpy: f32, pub rhythm: f32, turns: u32, bump_time: f32, edge: f32, edge_time: f32,
    /// Climbing on skins, skis or split board on the feet; seconds left of putting them on or taking them off
    pub skins: bool, pub fit: f32,
    /// Ran out of speed going up, and not yet asked to go again; and how far the board still has to swing round to where it points
    stalled: bool, swing: f32, /** Skating: how much, from 0 to 1, and how far through a stride to each side */ pub skate: f32, pub stride: f32,
    /// How far the board turns to stop, right of the way it is going or, below nothing, left: to whichever side the rider is turning already
    pub cross: f32,
    /// The tail leads: a skier faces back the way they came, a snowboarder has the other foot in front. And what is left of stepping round to face forward again, in seconds, and to which side
    pub switch: bool, round: (f32, f32), /** Seconds on the snow like that */ backed: f32,
    /// Metres along the run chosen and how far outside it, and the nearest trail of all
    pub along: f32, pub off_run: f32, pub at: Near,
}

/// How long a skier takes to step round, in seconds
const ROUND: f32 = 0.65;
/// How long they ride backwards after landing that way before they do
const BACKED: f32 = 0.45;
/// How fast a wound-up spin and flip go, in radians a second
fn quick(ski: bool) -> [f32; 2] { if ski { [9.2, 8.6] } else { [9.9, 8.2] } }
fn wrap(a: f32, full: f32) -> f32 { (a + full * 0.5).rem_euclid(full) - full * 0.5 }

impl Rider {
    pub fn start(m: &Mountain, lane: f32, kit: u8) -> Rider {
        let q = m.lanes[0].side(0.0, lane); let go = m.lanes[0].way(4.0);
        Rider { p: v3(q.x, m.height(q.x, q.z), q.z), v: go * 5.0, yaw: go.x.atan2(-go.z), up: UP, fwd: go, along: 0.0, off_run: 0.0, at: Near { lane: 0, d: 0.0, u: lane, out: 0.0 }, lean: 0.0, crouch: 0.0, air: false, air_time: 0.0, eta: 0.0, look: 0.0, spin: 0.0, turned: 0.0, flip: 0.0, flipv: 0.0, grab: 0, grabbed: 0, grab_time: 0.0,
            rail: -1, rail_time: 0.0, rail_way: 0.0, off_rail: 0.0, down: 0.0, fell: 0.0, rise: 0.0, roll: (0.0, 0.0, 0.5), calm: 0.0, wet: 0.0, smashed: vec![], far: 0.0, safe: 1.0, still: 0.0, slip: 0.0, load: 1.0, landed: 0.0, finished: false, ended: f32::INFINITY, held: false, meter: 0.25, boosting: false, score: 0.0, chain: 0, chain_left: 0.0, best: 0.0, falls: 0, near: 0.0, kit, t: 0.0, top: 0.0,
            leanv: 0.0, tuck: 0.0, wind: (0.0, 0.0), wound: (0.0, 0.0), free: (false, false), popped: false, skid: 0.0, parked: false, hold: 0.0, foot: false, gait: 0.0, aim: -1, brushed: 0.0, open: false, over: false, deep: 0.0, float: 0.0, bumpy: 0.0, rhythm: 0.0, turns: 0, bump_time: 0.0, edge: 0.0, edge_time: 9.0, skins: false, fit: 0.0, stalled: false, swing: 0.0, skate: 0.0, stride: 0.0, cross: -1.45, switch: false, round: (0.0, 1.0), backed: 0.0 }
    }
    pub fn d(&self) -> f32 { self.along }
    /// Put somewhere else on the mountain
    pub fn place(&mut self, m: &Mountain, x: f32, z: f32) { self.p = v3(x, m.height(x, z), z); let a = m.along(x, z, None); self.along = a.d; self.off_run = a.out; self.at = m.nearest(x, z); }
    /// The finish is ahead again
    pub fn renew(&mut self) { self.over = false; self.finished = false; self.score = 0.0; self.t = 0.0; self.top = 0.0; self.falls = 0; self.best = 0.0; }
    /// Where that is among the trails
    fn find(&mut self, m: &Mountain) { let a = m.along(self.p.x, self.p.z, Some(self.along)); self.along = a.d; self.off_run = a.out; self.at = if a.out < 1.0 { a } else { let b = m.w.nearest(self.p.x, self.p.z); if a.out < b.out { a } else { b } }; }
    fn heading(&self) -> V3 { v3(self.yaw.sin(), 0.0, -self.yaw.cos()) }
    fn going(&self) -> f32 { self.v.x.atan2(-self.v.z) }
    /// Seconds until the ground, if nothing changes
    fn flight(&self, m: &Mountain) -> f32 { let (mut p, mut v, mut t) = (self.p, self.v, 0.0); while t < 6.0 { v.y -= GA * 0.06; p += v * 0.06; t += 0.06; if p.y < m.floor_height(p) { break; } } t }
    fn take_off(&mut self, spin: f32, ev: &mut Vec<Event>) { self.air = true; self.air_time = 0.0; self.turned = 0.0; self.flip = 0.0; self.flipv = 0.0; self.spin = spin; self.grabbed = 0; self.grab_time = 0.0; self.look = 0.0; self.eta = 1.0; self.aim = -1; self.parked = false; self.swing = 0.0; self.wound = (0.0, 0.0); self.free = (false, false); self.popped = false; ev.push((Kind::Jump, [self.crouch, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    /// One roll at most, and none at all when slow
    fn fall_over(&mut self, how: f32, ev: &mut Vec<Event>) { if self.switch { self.swap_ends(); } self.round.0 = 0.0; let from = wrap(self.flip, TAU); let over = self.v.len() > 11.0; self.down = 1.0; self.fell = 0.0; self.rise = 0.0; self.roll = (from, if over { -TAU } else { 0.0 }, if over { 1.0 } else { 0.55 }); self.air = false; self.rail = -1; self.flip = from; self.flipv = 0.0; self.spin = 0.0; self.chain = 0; self.chain_left = 0.0; self.rhythm = 0.0; self.turns = 0; self.bump_time = 0.0; self.falls += 1; self.meter = (self.meter - 0.15).max(0.0); self.grab = 0; self.boosting = false; self.parked = false; self.skid = 0.0; self.wind = (0.0, 0.0); self.aim = -1; ev.push((Kind::Crash, [self.v.len(), how, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    /// Back on the nearest way down, upright and moving
    pub fn recover(&mut self, m: &Mountain, ev: &mut Vec<Event>) {
        // In a race or against the clock, that is the run itself
        let q = if self.open { m.nearest(self.p.x, self.p.z) } else { Near { lane: 0, d: self.along, u: 0.0, out: 0.0 } }; let d = q.d.clamp(0.0, m.lanes[q.lane].len()); let p = m.path(d, q.lane); let go = m.toward(d, q.lane);
        self.p = v3(p.x, m.height(p.x, p.z), p.z); self.v = go * 7.0; self.yaw = go.x.atan2(-go.z); self.find(m); self.down = 0.0; self.rise = 0.0; self.safe = 1.5; self.air = false; self.rail = -1; self.flip = 0.0; self.flipv = 0.0; self.spin = 0.0; self.still = 0.0; self.parked = false; self.skid = 0.0; self.foot = false; self.switch = false; self.round.0 = 0.0; ev.push((Kind::Up, [0.0; 8]));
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
    fn face(&self) -> V3 { let a = self.yaw + self.cross * self.skid + self.swing + self.rounding(); v3(a.sin(), 0.0, -a.cos()) }
    /// Which way to throw the board across for a stop: on into the turn being made, or with no turn, further across the way they are already heading. Then as far as it takes to be square to the slope.
    fn side(&mut self, m: &Mountain, steer: f32, edge: f32) {
        let off = wrap(self.yaw - self.downhill(m), TAU); if edge != 0.0 { // Asked for. From the other edge the board swings through straight and over, and either way it comes round a little toward that side, until it is well across the hill.
            let s = edge.signum(); if self.skid < 0.12 { self.cross = 1.45 * s; } else if self.cross * s <= 0.0 { self.cross = ease(self.cross, s, 0.12, DT); if self.cross * s <= 0.0 { return; } self.cross = s * self.cross.abs().max(0.05); } self.yaw = wrap(self.yaw + s * 0.45 * self.skid * (1.0 - smooth(0.7, 1.25, off * s)) * DT, TAU); }
        else if self.skid < 0.12 { let turn = self.lean + 0.7 * steer; let way = if off.abs() > 1.0 { off } else if turn.abs() > 0.12 { turn } else if off.abs() > 0.10 { off } else { self.cross }; self.cross = 1.45 * way.signum(); }
        let s = self.cross.signum(); self.cross = ease(self.cross, s * (1.5 - off * s).clamp(0.15, 1.6), 0.14, DT);
    }
    /// The other end leads from here on. The rider stays as they were, so they are then the other way round on it.
    fn swap_ends(&mut self) { self.yaw = wrap(self.yaw + PI, TAU); self.fwd = -self.fwd; self.switch = !self.switch; self.backed = 0.0; }
    /// Riding backwards, step round to face forward. The way they are going stays as it was.
    fn come_round(&mut self, side: f32) { if self.switch { self.switch = false; self.round = (ROUND, side.signum()); } }
    fn rounding(&self) -> f32 { self.round.1 * PI * smooth(0.0, 1.0, self.round.0 / ROUND) }
    /// Point another way, and let the board swing round to it instead of being there at once
    fn turn_to(&mut self, yaw: f32) { let was = self.yaw + self.swing + self.rounding(); self.round.0 = 0.0; self.yaw = wrap(yaw, TAU); self.swing = wrap(was - self.yaw, TAU); }
    /// No speed left to go up with: swing across the slope and stand on the edges
    fn stall(&mut self, m: &Mountain, ev: &mut Vec<Event>) { let was = self.yaw + self.swing + self.rounding() + self.cross * self.skid; self.round.0 = 0.0; self.yaw = self.downhill(m); let off = wrap(was - self.yaw, TAU); self.cross = if off < 0.0 { -1.45 } else { 1.45 }; self.swing = off - self.cross * self.skid; self.parked = true; self.stalled = true; self.hold = 0.0; self.v = V3::default(); ev.push((Kind::Stop, [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
    /// Skins on or off, for someone standing still
    pub fn skin(&mut self, on: bool) { if self.air || self.down > 0.0 || !(self.foot || self.parked) || on == self.skins { return; } if self.parked { let f = self.face(); self.yaw = f.x.atan2(-f.z); if self.switch { self.swap_ends(); } self.parked = false; self.skid = 0.0; self.swing = 0.0; self.round.0 = 0.0; self.foot = true; self.gait = 0.0; } self.skins = on; self.fit = if on { 1.5 } else { 1.0 }; self.v = V3::default(); }
    /// How fast someone can skate up this, in metres a second. Skis thrown out to a V go well up a gentle rise and give out about where a green turns to a blue; a board is pushed along with one foot and manages much less.
    pub fn pace(&self, grade: f32, hard: bool) -> f32 { let (flat, most) = if self.kit == 1 { (5.8, 0.30) } else { (4.2, 0.14) }; let g = grade.max(0.0) / most; if g >= 1.0 { 0.0 } else { flat * if hard { 1.35 } else { 1.0 } * (1.0 - g).powf(0.75) * (1.0 - 0.35 * self.wet) } }
    fn downhill(&self, m: &Mountain) -> f32 { let n = m.ground(self.p.x, self.p.z).1; if n.x * n.x + n.z * n.z > 0.004 { n.x.atan2(-n.z) } else { let g = m.toward(self.at.d, self.at.lane); g.x.atan2(-g.z) } }

    /// Too far away to go on. Riding freely, only the end of the measured ground is; otherwise the run is what counts.
    fn lost(&self, m: &Mountain) -> bool { if self.open { m.edge(self.p.x, self.p.z) < EDGE } else { self.at.out > 260.0 || self.off_run > 140.0 } }
    pub fn step(&mut self, m: &Mountain, i: Input, ev: &mut Vec<Event>) {
        let dt = DT; let steer = i.steer.clamp(-1.0, 1.0); let ski = self.kit == 1; self.t += dt; let speed = self.v.len(); self.top = self.top.max(speed); self.safe -= dt; self.off_rail -= dt; self.near -= dt; self.brushed -= dt;
        self.landed *= (-dt / 0.35f32).exp(); if !self.air && self.rail < 0 && self.chain_left > 0.0 { self.chain_left -= dt; if self.chain_left <= 0.0 { self.chain = 0; } }
        self.find(m); self.calm = m.rest(self.p.x, self.p.z); self.wet = if self.air { 0.0 } else { m.wet(self.p.x, self.p.z) }; if self.down > 0.0 { self.foot = false; return self.tumble(m, dt, ev); }
        let ground = !self.air && self.rail < 0; let released = self.held && i.jump < 0.5; self.held = i.jump > 0.5;
        if self.foot { return self.walk(m, i, released, dt, ev); } self.skins = false; self.fit = 0.0; self.swing *= (-dt / 0.16f32).exp(); self.round.0 = (self.round.0 - dt).max(0.0); if !ground || self.parked { self.skate = ease(self.skate, 0.0, 0.12, dt); }
        // Crouched for a jump, the line is locked, and the stick winds up the trick instead of steering
        let ready = i.jump > 0.5; self.crouch = ease(self.crouch, if ready && !self.air { 1.0 } else { 0.0 }, if ready { 0.24 } else { 0.12 }, dt);
        if ready && !self.air { self.wind = (ease(self.wind.0, steer, 0.12, dt), ease(self.wind.1, i.pitch.clamp(-1.0, 1.0), 0.12, dt)); } else if !ready && !released { self.wind = (ease(self.wind.0, 0.0, 0.10, dt), ease(self.wind.1, 0.0, 0.10, dt)); }
        self.tuck = ease(self.tuck, if ground && !ready { smooth(0.3, 0.85, -i.pitch) } else { 0.0 }, 0.16, dt);
        // The body rolls into a lean and out of it again; it never jumps from one to another
        let to = if ready && ground { 0.0 } else { steer }; let w = if self.air { 9.0 } else { (if ski { 18.5 } else { 17.5 }) - 4.0 * smooth(8.0, 32.0, speed) } * (1.0 - 0.24 * self.powder()); self.leanv += ((to - self.lean) * w * w - 2.0 * w * self.leanv) * dt; self.lean += self.leanv * dt;
        self.boosting = i.boost > 0.5 && self.meter > 0.0 && !self.finished; if self.boosting { self.meter = (self.meter - 0.27 * dt).max(0.0); }
        if self.rail >= 0 { self.slide(m, steer, released, i.beat, dt, ev); } else if !self.air { self.carve(m, i, steer, released, ski, dt, ev); } else { self.fly(m, i, steer, released, ski, dt, ev); }
        if self.foot { return; }
        if self.rail < 0 && self.off_rail <= 0.0 { self.catch_rail(m, i.beat, ev); }
        self.bump_into(m, ev);
        self.line(m, ev);
        let lost = self.lost(m); self.still = if self.v.len() < 0.9 && !self.finished && self.calm < 0.3 && i.brake < 0.1 && !self.parked && !(self.open && self.over) { self.still + dt } else { 0.0 };
        // Riding freely, coming to a halt is only that: stay there
        if self.still > 1.5 && self.open && !lost && !self.air { self.still = 0.0; self.parked = true; self.hold = 0.0; self.v = V3::default(); ev.push((Kind::Stop, [0.0; 8])); }
        if (lost || self.still > 3.0) && self.down <= 0.0 { self.recover(m, ev); }
    }
    /// Over the finish
    fn line(&mut self, m: &Mountain, ev: &mut Vec<Event>) { if !self.over && self.d() > m.len && self.off_run < 25.0 { self.over = true; self.finished = !self.open; self.ended = self.t - ((self.d() - m.len) / self.v.len().max(1.0)).min(DT); ev.push((Kind::Finish, [self.t, self.score, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } }

    /// Grip and rolling resistance on today's snow. Loose snow holds back a slow board and lifts a quick one; hard snow is fast and slides; wet snow drags.
    /// A timed run is always on the same snow, so that times can be compared.
    fn snowy(&mut self, m: &Mountain, (grip, roll): (f32, f32), dt: f32) -> (f32, f32) {
        if !self.open { return (grip, roll); } let s = m.pack.get(); let (x, z) = (self.p.x, self.p.z); let speed = self.v.len();
        self.deep = ease(self.deep, m.deep(x, z, self.at.out), 0.18, dt); self.float = ease(self.float, smooth(4.0, 12.0, speed) * (1.0 - 0.6 * self.skid), 0.35, dt); let p = self.powder(); let on = m.snow(x, z); let hard = (s.hard + 0.35 * s.blown * m.bare(x, z)).min(1.0) * (1.0 - p) * on;
        (grip * (1.0 - 0.14 * p) * (1.0 - 0.30 * hard), (roll + p * (0.030 - 0.052 * self.float) - 0.009 * hard + 0.018 * s.wet * on).max(0.012))
    }
    /// How much this rides as loose snow, 0 to 1
    pub fn powder(&self) -> f32 { smooth(0.03, 0.26, self.deep) }
    /// The wind's share of the drag, where there is nothing to hide behind: what moving air does, less what still air would
    fn blown(&self, m: &Mountain) -> V3 {
        let w = m.pack.get().wind; if !self.open || w.0 == 0.0 && w.1 == 0.0 { return V3::default(); } let bare = m.bare(self.p.x, self.p.z); if bare < 0.01 { return V3::default(); }
        let air = v3(w.0, 0.0, w.1) * bare; let v = v3(self.v.x, 0.0, self.v.z); let q = v - air; let a = v * (0.0051 * v.len()) - q * (0.0051 * q.len()); let l = a.len(); if l > 1.3 { a * (1.3 / l) } else { a }
    }
    /// Turns that fall in with the bumps carry a rider through them. Going straight at them shakes the speed out.
    fn mogul(&mut self, m: &Mountain, dt: f32, ev: &mut Vec<Event>) -> f32 {
        if !self.open { return 0.0; } let (b, top) = m.bumps(self.p.x, self.p.z); self.bumpy = ease(self.bumpy, b, 0.15, dt); self.edge_time += dt; let speed = self.v.len();
        if b > 0.25 && speed > 2.5 { self.bump_time += dt; if self.lean.abs() > 0.28 && self.lean.signum() != self.edge {
            if (0.28..1.8).contains(&self.edge_time) { self.turns += 1; self.rhythm = (self.rhythm + 0.20 + 0.16 * top).min(1.0); self.meter = (self.meter + 0.008 + 0.014 * top).min(1.0); ev.push((Kind::Bump, [self.turns as f32, top, self.rhythm, 0.0, 0.0, 0.0, 0.0, 0.0])); } self.edge = self.lean.signum(); self.edge_time = 0.0; } }
        if self.edge_time > 1.5 { self.rhythm = ease(self.rhythm, 0.0, 0.5, dt); if b < 0.1 || self.edge_time > 3.5 { self.bumps_over(ev); } }
        b * (1.0 - self.rhythm) * 1.9 * smooth(6.0, 16.0, speed)
    }
    fn bumps_over(&mut self, ev: &mut Vec<Event>) { if self.turns >= 6 { ev.push((Kind::Bumps, [self.turns as f32, self.bump_time, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } self.turns = 0; self.bump_time = 0.0; }

    fn carve(&mut self, m: &Mountain, i: Input, steer: f32, released: bool, ski: bool, dt: f32, ev: &mut Vec<Event>) {
        let (_, n) = m.floor(self.p); let feel = m.feel(self.p.x, self.p.z, self.at.out); let (grip, roll) = self.snowy(m, feel, dt); let speed = self.v.len(); let ready = i.jump > 0.5;
        let brake = i.brake.max(if ready { 0.0 } else { smooth(0.35, 0.85, i.pitch) }); if brake > 0.1 && !self.parked { self.side(m, steer, i.edge); } if self.skate > 0.1 || ski && (brake > 0.1 || speed < 2.5) { self.come_round(self.cross); } // Skating is done facing forward, and on skis so are stopping and standing about
        // Safely down, a skier carries on round the way they were spinning, unless about to jump again
        if self.switch { self.backed += dt; if ski && self.backed > BACKED && !ready && !released { self.come_round(-self.turned); } }
        self.skid = ease(self.skid, if self.parked { 1.0 } else { smooth(0.1, 0.8, brake) }, if brake > 0.1 { 0.20 } else { 0.28 }, dt);
        if self.parked {
            // Standing still, board across the slope, until asked to go. Keep holding down to step off it.
            self.v = V3::default(); self.slip = 0.0; self.load = 1.0; self.p.y = m.floor_height(self.p); self.up = self.up.lerp(n, 0.08).unit(); self.fwd = self.face().flat(n).unit(); self.hold = if brake > 0.5 { self.hold + dt } else { 0.0 };
            if self.hold > 0.8 { self.foot = true; self.parked = false; self.skid = 0.0; self.yaw = self.fwd.x.atan2(-self.fwd.z); if self.switch { self.swap_ends(); } self.gait = 0.0; ev.push((Kind::Foot, [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); return; }
            if self.stalled && i.pitch > -0.2 && i.boost < 0.5 && steer.abs() < 0.3 { self.stalled = false; }
            if (i.pitch < -0.3 || i.boost > 0.5 || steer.abs() > 0.5 && !ready) && !self.stalled || released { self.parked = false; self.stalled = false; let down = self.downhill(m); let up = v3(i.view.sin(), 0.0, -i.view.cos()); // Looking up the slope, that is the way to go, where it can be skated
                let climb = self.open && !ready && !released && (i.view - down).cos() < 0.1 && self.pace(-(n.x * up.x + n.z * up.z) / n.y, false) > 0.7; let to = if climb { i.view } else { down } + if ready || released { 0.0 } else { steer * 0.9 }; self.turn_to(to); self.v = self.heading().flat(n).unit() * 2.2; self.still = 0.0; if !released { return; } } else { return; }
        }
        // Carving: a tighter arc when slow, a longer one at speed. The arc turns the board; the edge turns the rider.
        // Holding a turn ends in a traverse across the slope, never a circle.
        self.yaw = wrap(self.yaw, TAU); // Across the slope is measured from straight down or from the way the trail goes, whichever leaves more room, and on the flat there is no limit.
        let (fall, steep) = m.fall(self.p.x, self.p.z); let turned = |to: V3| wrap(self.yaw - to.x.atan2(-to.z), TAU) * self.lean.signum(); let least = turned(fall).min(turned(m.toward(self.at.d, self.at.lane))); let across = (1.0 - smooth(1.02, 1.42, least)).max((1.0 - smooth(0.03, 0.08, steep)) * (1.0 - smooth(5.0, 9.0, speed))).max(self.skate);
        self.yaw += across * self.lean * (2.45 - 1.32 * smooth(5.0, 32.0, speed)) * if ski { 1.06 } else { 1.0 } * (0.35 + 0.65 * smooth(0.5, 6.0, speed)) * (1.0 + 0.45 * brake) * (1.0 - 0.30 * self.tuck) * dt;
        if let Some((want, pull)) = self.drawn(m, steer, ready) { self.yaw += wrap(want - self.yaw, TAU) * (1.0 - (-dt * 5.5 * pull).exp()); }
        let f = self.heading().flat(n).unit(); let s = f.cross(n);
        // Skating and poling only work where it is nearly level. Uphill it is the speed brought along that counts. A timed run goes the way it goes, rises and all, so there they always help.
        let (level, shove) = if self.open { (1.0 - smooth(0.0, if ski { 0.11 } else { 0.07 }, f.y), 1.0 - smooth(0.02, 0.12, f.y) * (1.0 - 0.3 * smooth(5.0, 12.0, speed))) } else { (1.0, 1.0) };
        // Asked to keep going, a rider skates once the speed has run down: harder for longer strides, and only up to what legs can do
        let grade = f.y / (1.0 - f.y * f.y).max(0.01).sqrt(); let pace = if self.open && i.pitch < -0.3 && !ready && !released && brake < 0.1 && !self.finished && m.ramp(self.p.x, self.p.z).is_none() { self.pace(grade, self.boosting) } else { 0.0 };
        let legs = if pace > 0.3 { (1.0 - smooth(pace - 0.5, pace + 0.6, speed)) * smooth(0.3, 0.9, pace) } else { 0.0 }; self.skate = ease(self.skate, if legs > 0.02 { 1.0 } else { 0.0 }, 0.16, dt); if self.skate > 0.01 { self.stride += dt * (0.62 + 0.05 * speed + if self.boosting { 0.18 } else { 0.0 }); self.gait += speed * dt; }
        let v = self.v.flat(n) + (v3(0.0, -G, 0.0) + if speed > 2.0 { self.blown(m) } else { V3::default() }).flat(n) * dt; let shaken = self.mogul(m, dt, ev); let (vf, vs) = (v.dot(f), v.dot(s));
        // The edge resists sliding sideways up to a limit; beyond it the board skids and sheds speed.
        let hold = G * grip * (1.9 + 1.3 * self.lean.abs()) * dt; let give = (vs * (9.0 * dt)).clamp(-hold, hold); let vs2 = vs - give;
        self.slip = ease(self.slip, vs.abs().max(speed * 0.45 * self.skid), 0.05, dt); self.load = ease(self.load, 1.0 + (give / dt).abs() / G, 0.06, dt);
        let idle = self.calm > 0.4 && steer.abs() < 0.15 && !ready && i.boost < 0.5 && speed < 4.5 && self.tuck < 0.1; let end = if self.finished { 5.0 } else if idle { 3.2 } else { 0.0 };
        self.tuck *= 1.0 - self.skate; let low = self.tuck.max(self.crouch * 0.6); let drag = (0.0051 - 0.0020 * low - if ski { 0.0002 } else { 0.0 }) * vf * vf + roll * G + vs.abs() * 0.32 + brake * (3.0 + 11.0 * self.skid) + shaken + end;
        let vf2 = vf - vf.signum() * (drag * dt).min(vf.abs()) + legs * (G * f.y.max(0.0) + roll * G + 2.6) * dt + if self.boosting { 5.2 * shove * dt } else { 0.0 } + if self.tuck > 0.2 && speed < 8.0 { 2.6 * self.tuck * level * dt } else { 0.0 } + give.abs() * (0.06 + 0.24 * level) * if vf > 0.0 { 1.0 } else { 0.0 };
        self.v = f * vf2 + s * vs2; self.fwd = self.face().flat(n).unit(); self.up = self.up.lerp(n, 1.0 - (-dt / 0.07f32).exp()).unit();
        if brake > 0.4 && speed < 0.8 && !self.finished { self.parked = true; self.hold = 0.0; self.v = V3::default(); ev.push((Kind::Stop, [0.0; 8])); return; }
        if speed < 3.0 && !self.finished && !idle && brake < 0.1 { self.v += f * (1.8 * level * dt); }
        if self.open && speed < 1.3 && vf2 < 0.6 && !ready && !released && f.y > 0.02 && legs < 0.3 && 1.8 * level < G * (f.y + roll) { return self.stall(m, ev); }
        let ramp = m.ramp(self.p.x, self.p.z); if released { self.pop(m, n, ramp, ski, ev); }
        self.p += self.v * dt; let (h, n2) = m.floor(self.p); let gap = self.p.y - h;
        // The end of a rail's own ramp is the start of the rail
        if !self.air { if let Some(k) = ramp { let r = m.kickers[k].rail; if r >= 0 && self.reach(m, r as usize, 1.9) { return self.mount(m, r as usize, i.beat, ev); } } }
        // Stay down over small bumps; leave the ground when it truly drops away.
        if !self.air { let soak = self.rhythm * self.bumpy.min(1.0); if gap > 0.0 && (gap > 0.12 + 0.20 * soak || self.v.dot(n2) > 2.1 + 1.8 * soak) { self.take_off(self.lean * 0.4, ev); self.free.0 = ramp.is_some(); self.lure(m, 1.6); } else { self.p.y = h; } }
        if !self.air && self.v.dot(f) < -1.0 { self.swap_ends(); if ski && speed < 4.0 { self.come_round(self.cross); } } // riding backwards is riding: call the leading end the front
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
        for r in &m.rails { let ab = v3(r.b.x - r.a.x, 0.0, r.b.z - r.a.z); if (self.p.x - r.a.x).abs() + (self.p.z - r.a.z).abs() > 48.0 { continue; } let dir = ab.unit(); let q = v3(self.p.x - r.a.x, 0.0, self.p.z - r.a.z); let left = -q.dot(dir); let side = v3(-dir.z, 0.0, dir.x); let off = q.dot(side);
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
            let ab = r.b - r.a; let len = ab.len(); if ((r.a + r.b) * 0.5 - self.p).len() > len * 0.5 + 32.0 { continue; } let dir = ab * (1.0 / len); let h = v3(self.v.x, 0.0, self.v.z); if h.unit().dot(v3(dir.x, 0.0, dir.z).unit()).abs() < 0.55 { continue; }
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
        let a = self.spin * dt; self.yaw += a; self.turned += a; if self.aim < 0 { let (s, c) = self.going().sin_cos(); self.v += v3(c, 0.0, s) * (steer * 2.0 * dt); }
        self.grab = if self.air_time > 0.05 { i.grab } else { 0 }; if self.grab > 0 { self.grabbed = self.grab; self.grab_time += dt; }
        self.p += self.v * dt; self.fwd = self.face().flat(self.up).unit(); let (h, n) = m.floor(self.p); self.up = self.up.lerp(n.lerp(UP, 0.4).unit(), 1.0 - (-dt / 0.30f32).exp()).unit();
        if self.p.y > h { return; }
        let hit = -self.v.dot(n); self.p.y = h; if self.open { self.deep = m.deep(self.p.x, self.p.z, self.at.out); } let soft = self.powder(); self.landed = (hit / 11.0).clamp(0.0, 1.0) * (1.0 - 0.45 * soft); self.air = false; self.aim = -1; let before = self.v; self.v = self.v.flat(n); self.grab = 0;
        let go = self.going(); let off = wrap(self.yaw - go, PI); let tip = wrap(self.flip, TAU); let long = self.air_time > 0.35 || self.turned.abs() > 2.6;
        if (self.air_time > 0.45 || self.flip.abs() > 0.6) && (off.abs() > 1.22 + 0.20 * soft || tip.abs() > 1.05 + 0.20 * soft) { self.v = before.flat(n); return self.fall_over(1.0, ev); }
        let clean = if off.abs() < 0.5 && tip.abs() < 0.55 { 1.0 } else { 0.0 }; let (spins, flips) = self.done(); self.flip = 0.0; self.flipv = 0.0; if long { if (self.yaw - go).cos() < 0.0 { self.swap_ends(); } self.yaw = go + off * 0.35; self.swing = off * 0.65; /* seen to come straight, not already there */ self.v = self.v * (1.0 - 0.22 * (off.abs() - 0.5).max(0.0) - 0.10 * (tip.abs() - 0.5).max(0.0)); }
        ev.push((Kind::Land, [self.landed, self.air_time, clean, i.beat, 0.0, 0.0, 0.0, 0.0]));
        if long { self.award(spins, flips, self.grabbed_long(), self.grab_time, 0.0, clean, i.beat, ev); }
    }
    /// Half turns and somersaults completed, to the nearest whole one
    fn done(&self) -> (f32, f32) { ((self.turned / PI).round(), (self.flip / TAU).round()) }
    fn grabbed_long(&self) -> u8 { if self.grab_time > 0.16 { self.grabbed } else { 0 } }

    /// On foot, board on your back. The stick is read as the camera sees it.
    /// On foot, or on skins with the skis or the two halves of the board on the feet. Going up, it is height gained each second that a person is limited to,
    /// so the steeper it is the slower they go. Boots kick steps up almost anything but sink in off the trails. Skins float, but slip where it is too steep, so the way up is across and back.
    fn walk(&mut self, m: &Mountain, i: Input, released: bool, dt: f32, ev: &mut Vec<Event>) {
        self.switch = false; self.round.0 = 0.0; self.crouch = 0.0; self.lean = 0.0; self.leanv = 0.0; self.tuck = 0.0; self.boosting = false; self.slip = 0.0; self.load = 1.0; self.still = 0.0;
        if released && !self.air { self.foot = false; self.skins = false; self.fit = 0.0; self.stalled = false; self.swing = 0.0; self.held = false; let down = self.downhill(m); let n = m.floor(self.p).1; let f = self.heading().flat(n).unit(); if (self.yaw - down).cos() < 0.25 && !(self.open && self.pace(f.y, false) > 0.7) { self.yaw = down; } self.v = self.heading().flat(n).unit() * 2.6; self.skid = 0.0; self.hold = 0.0; ev.push((Kind::Foot, [0.0; 8])); return; }
        let (s, c) = i.view.sin_cos(); let want = v3(s, 0.0, -c) * -i.pitch + v3(c, 0.0, s) * i.steer; let l = want.len(); let push = ((l - 0.15) / 0.75).clamp(0.0, 1.0); let dir = if l > 0.01 { want * (1.0 / l) } else { V3::default() };
        self.fit = (self.fit - dt).max(0.0); let push = if self.fit > 0.0 { 0.0 } else { push }; let quick = i.boost > 0.5;
        // Skis go the way they point, and take a moment to be stepped round
        let dir = if self.skins { if push > 0.0 { let to = wrap(dir.x.atan2(-dir.z) - self.yaw, TAU); self.yaw = wrap(self.yaw + (to * (1.0 - (-dt / 0.22f32).exp())).clamp(-1.9 * dt, 1.9 * dt), TAU); self.heading() * to.cos().max(0.0) } else { self.heading() } } else { dir };
        let (_, n) = m.floor(self.p); let grade = -(n.x * dir.x + n.z * dir.z) / n.y; let (flat, tire, most) = if self.skins { (if quick { 7.2 } else { 4.0 }, 0.7, 0.52 * (1.0 - 0.45 * self.wet)) } else { (if quick { 7.0 } else { 3.6 }, 1.1, 1.15) };
        let hold = 1.0 - smooth(most, most + 0.14, grade); let top = flat / (1.0 + grade.max(0.0) * tire) * hold; let v = dir * (top * push - if self.skins && hold < 0.15 && push > 0.0 { 0.15 } else { 0.0 });
        let vy = self.v.y; self.v.y = 0.0; let (now, next) = (self.v.len(), v.len()); let off = if now > 0.6 && next > 0.6 { wrap(v.x.atan2(-v.z) - self.v.x.atan2(-self.v.z), TAU) } else { 9.0 };
        // A new way is turned into in an arc, keeping up the pace. Only turning right round, setting off and stopping go through standing still.
        if !self.air && !self.skins && off.abs() < 2.3 { let a = self.v.x.atan2(-self.v.z) + off * (1.0 - (-dt / 0.085f32).exp()); let (s, c) = a.sin_cos(); self.v = v3(s, 0.0, -c) * ease(now, next, 0.15, dt); }
        else { let k = 1.0 - (-dt / if self.air { 0.6 } else if self.skins { 0.18 } else if next > now { 0.14 } else { 0.10f32 }).exp(); self.v = self.v.lerp(v, k); } let was = self.p; let mut p = self.p + self.v * dt;
        for (gap, to) in [m.obstacle(p).map(|o| (o.0, o.1)), m.wall(p)].into_iter().flatten() { if gap < 0.32 { p = p - to * (0.32 - gap).min(0.12); } }
        for (_, t) in m.things_near(p) { if matches!(t.kind, Kit::Person | Kit::Sitter | Kit::Fire | Kit::Table | Kit::Dummy | Kit::Scope | Kit::Rack | Kit::Calm | Kit::Cairn) { let r = match t.kind { Kit::Fire => 1.0, Kit::Table => 0.95, _ => 0.62 }; let q = v3(p.x - t.x, 0.0, p.z - t.z); let l = q.len(); if l < r && l > 0.01 { p += q * ((r - l) / l); } } }
        let far = if self.open { let e = m.edge(p.x, p.z); e < EDGE + 20.0 && e < m.edge(was.x, was.z) } else { self.at.out > 220.0 && m.nearest(p.x, p.z).out > self.at.out }; if far { p = v3(was.x, p.y, was.z); self.v = V3::default(); }
        let h = m.floor_height(p); if p.y > h + 0.45 || self.air { let vy = (if self.air { vy } else { 0.0 }) - GA * dt; p.y += vy * dt; self.v.y = vy; self.air = p.y > h; if !self.air { self.landed = (-vy / 11.0).clamp(0.0, 1.0); p.y = h; self.v.y = 0.0; } } else { p.y = h; self.v.y = 0.0; }
        self.air_time = if self.air { self.air_time + dt } else { 0.0 }; let go = v3(p.x - was.x, 0.0, p.z - was.z).len(); self.gait += go; self.p = p; let sp = v3(self.v.x, 0.0, self.v.z).len(); if sp > 0.05 && !self.skins { let to = self.v.x.atan2(-self.v.z); self.yaw += wrap(to - self.yaw, TAU) * (1.0 - (-dt / 0.10f32).exp()); } self.fwd = self.heading(); self.up = self.up.lerp(UP, 0.10).unit();
        self.line(m, ev);
    }

    fn catch_rail(&mut self, m: &Mountain, beat: f32, ev: &mut Vec<Event>) {
        if self.air && self.v.y > 2.5 { return; } let own = self.aim >= 0;
        for k in m.rails_near(self.p) {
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
        let v = v3(self.v.x, 0.0, self.v.z).len().max(along.abs()); self.rail = k as i32; self.rail_time = 0.0; self.far = 0.0; self.rail_way = along.signum(); self.air = false; self.air_time = 0.0; self.aim = -1; self.flip = 0.0; self.flipv = 0.0; self.grab = 0; self.skid = 0.0; self.v = dir * (along.signum() * v); self.turned = 0.0; if self.v.dot(self.heading()) < 0.0 { self.swap_ends(); } ev.push((Kind::RailOn, [r.log as u8 as f32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]));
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
let k = self.crouch; let w = self.wind; let ski = self.kit == 1; if released { self.v += UP * (1.7 + 2.9 * k) + v3(-dir.z, 0.0, dir.x) * (steer * 1.6 * (1.0 - k)); } else { self.v.y += 0.5; } self.take_off(0.0, ev); if released { self.loose(w, ski); self.popped = true; self.free = (true, true); } else { self.free.0 = true; }
        }
    }
    fn bump_into(&mut self, m: &Mountain, ev: &mut Vec<Event>) {
        if self.rail >= 0 { return; }
        // People with their eyes shut can't step aside, so the way goes round them
        for (_, t) in m.things_near(self.p) { if !matches!(t.kind, Kit::Calm | Kit::Seat | Kit::Cairn) || (self.p.y - t.y).abs() > 1.3 { continue; } let q = v3(self.p.x - t.x, 0.0, self.p.z - t.z); let l = q.len(); if l > 1.15 || l < 0.01 { continue; }
            let n = q * (1.0 / l); self.p += n * (1.15 - l).min(0.3); let into = self.v.x * n.x + self.v.z * n.z; if into >= 0.0 { continue; } let was = self.v.x.atan2(-self.v.z); let side = v3(-n.z, 0.0, n.x); let along = self.v.x * side.x + self.v.z * side.z; self.v = self.v - n * into + side * (-into * 0.8 * if along < 0.0 { -1.0 } else { 1.0 }); self.yaw += wrap(self.v.x.atan2(-self.v.z) - was, TAU); }
        if self.safe > 0.0 { return; }
        for (k, t) in m.things_near(self.p) { if t.kind == Kit::Dummy && !self.smashed.contains(&(k as u16)) && (t.x - self.p.x).powi(2) + (t.z - self.p.z).powi(2) < 1.1 && (self.p.y - t.y).abs() < 1.8 { self.smashed.push(k as u16); self.meter = (self.meter + 0.05).min(1.0); self.score += 100.0; ev.push((Kind::Smash, [k as f32, 100.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } }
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
        let go = m.fall(self.p.x, self.p.z).0; let down = go.x.atan2(-go.z);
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
        if self.lost(m) { self.recover(m, ev); }
    }
}

/// How a computer rider goes about it
#[derive(Clone, Copy, Debug)]
pub struct Style { pub lane: f32, pub push: f32, pub flair: f32, pub seed: u32 }
impl Style { pub fn plain() -> Style { Style { lane: 0.0, push: 0.0, flair: 0.0, seed: 1 } } }

/// Follows the day's line, taking the jumps on it.
pub fn follow(m: &Mountain, r: &Rider, s: &Style) -> Input {
    let d = r.d(); let v = r.v.len(); let look = 7.0 + v * 0.66; let room = m.width(d + look, 0); let calm = if m.near_feature(r.p, 46.0) { 0.0 } else { s.lane.clamp(-room * 0.45, room * 0.45) }; let go = m.toward(d + look, 0); let to = m.path(d + look, 0) + v3(-go.z, 0.0, go.x) * calm; let want = (to.x - r.p.x).atan2(r.p.z - to.z); let off = wrap(want - r.yaw, TAU);
    let mut i = Input { steer: (off * 2.4).clamp(-1.0, 1.0), ..Default::default() };
    if !r.air && r.v.len() < 6.0 { i.boost = 1.0; } if !r.air { i.pitch = -0.45 * (1.0 - i.steer.abs());
        // Slow enough for the bend ahead, and for what is narrow, steep or bumpy
        let (far, near) = (m.toward(d + 6.0 + v * 1.9, 0), m.toward(d + 3.0, 0)); let bend = far.dot(near).clamp(-1.0, 1.0).acos(); let most = (if bend > 0.12 { 13.0 / bend } else { 40.0 }).min(if m.lanes[0].glade { 9.0 } else { 14.0 + room * 0.9 }).max(6.5); if v > most { i.brake = ((v - most) * 0.16).min(0.6); i.pitch = 0.0; } }
    if r.air {
        // Decide once per jump, from where it began
        let k = cell((r.p.x - r.v.x * r.air_time) as i32 / 3, (r.p.z - r.v.z * r.air_time) as i32 / 6, s.seed); let whole = r.eta + r.air_time; let brave = whole - 0.35 - (1.0 - s.flair) * 1.2; i.steer = 0.0;
        if s.flair > 0.0 && brave > 0.3 { let turns = ((brave * (0.5 + 0.5 * k) * 6.0) / PI).floor().min(6.0); let way = if k > 0.5 { 1.0 } else { -1.0 }; if k * 7.0 % 1.0 > 0.35 { if r.turned.abs() < turns * PI - 0.9 { i.steer = way; } } else if brave > 0.75 && r.flip.abs() < TAU * 0.62 { i.pitch = way; } if r.air_time > 0.25 && r.eta > 0.3 { i.grab = 1 + (k * 40.0) as u8 % 5; } }
    }
    i
}
/// Someone on their best day: takes the ramps wound up, starts only what there is room to finish, comes down straight, rides the rails and picks up the lights.
#[derive(Clone, Debug, Default)]
pub struct Ace { seed: u32, /// Half turns, somersaults and a grab, for the jump about to happen or happening
    plan: Option<(f32, f32, u8)>, last: (f32, f32), jumps: u32, side: f32 }
impl Ace {
    /// `seed` decides which tricks
    pub fn new(seed: u32) -> Ace { Ace { seed, ..Default::default() } }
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
    /// `light`: how far right of the day's line the next one is
    pub fn ride(&mut self, m: &Mountain, r: &Rider, light: Option<f32>) -> Input {
        let s = Style::plain(); let d = r.d(); let v = r.v.len(); let mut i = follow(m, r, &s); if r.down > 0.0 { self.plan = None; return i; }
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
        if let Some(off) = light { if off.abs() < 8.0 && !m.near_feature(r.p, 40.0) { i = Input { brake: i.brake, ..follow(m, r, &Style { lane: off, ..s }) }; } }
        if (r.meter > 0.45 || r.boosting && r.meter > 0.08) && i.steer.abs() < 0.30 && v < 25.0 && !m.near_feature(r.p, 45.0 + v * 1.5) && d < m.len - 60.0 && i.brake < 0.05 && m.width(d + v * 2.0, 0) > 9.0 { i.boost = 1.0; } i
    }
}
impl Mountain { /// A ramp or a rail within so many metres ahead of where it is ridden from
    pub fn near_feature(&self, p: V3, ahead: f32) -> bool { self.kickers.iter().any(|k| { let (x, z) = (k.x - p.x, k.z - p.z); if x.abs() > ahead + 20.0 || z.abs() > ahead + 20.0 { return false; } let a = x * k.dx + z * k.dz; a > -k.len && a < ahead && (-x * k.dz + z * k.dx).abs() < 22.0 }) } }

#[cfg(test)]
mod tests {
    use super::*; use crate::course::{tests::tune, Course}; use crate::mountain::tests::{bytes, world};
    /// The run named, on an empty mountain
    fn bare(i: usize) -> Mountain { let mut m = Mountain::at(world(), i); m.clear(); m.set_bends(0.2, 80.0, 0.0, 45.0, 1.0); m }
    /// The first groomed run of this difficulty and size
    fn like(rate: u8, half: f32) -> usize { let w = world(); (0..w.runs.len()).find(|&i| { let t = &w.trails[i]; t.rate == rate && !t.bumps && !t.glade && t.at(t.len() * 0.5)[2] > half && w.runs[i].len() > 380 }).unwrap() }
    fn ride(m: &Mountain, secs: f32, mut before: impl FnMut(&Rider) -> Input) -> (Rider, Vec<Event>) { let mut r = Rider::start(m, 0.0, 0); let mut ev = vec![]; while r.t < 12.0 { let i = follow(m, &r, &Style::plain()); r.step(m, i, &mut ev); } ev.clear(); let t0 = r.t; while r.t - t0 < secs { let i = before(&r); r.step(m, i, &mut ev); } (r, ev) }
    /// Half a turn in the air lands a skier facing back up the hill. They soon come round by themselves, or at once to stop, but not while about to jump again. It leaves a snowboarder with the other foot in front.
    #[test]
    fn half_a_turn_lands_backwards() {
        let m = bare(like(1, 14.0)); let body = |r: &Rider| if r.switch { -r.fwd } else { r.fwd }; let front = |r: &Rider| body(r).dot(v3(r.v.x, 0.0, r.v.z).unit());
        for kit in [0, 1] { for way in [-1.0, 1.0] {
            let mut r = Rider::start(&m, 0.0, kit); let mut ev = vec![]; while r.t < 12.0 { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } assert!(!r.switch);
            let mut half = |r: &mut Rider, ev: &mut Vec<Event>| { for _ in 0..40 { r.step(&m, Input { jump: 1.0, steer: way, ..Default::default() }, ev); } let (mut was, mut flew, mut most) = (body(r), false, 0f32); for _ in 0..360 { let steer = if r.air && r.turned.abs() < 2.2 { way } else { 0.0 }; r.step(&m, Input { steer, ..Default::default() }, ev); flew |= r.air; let now = body(r); most = most.max(was.dot(now).clamp(-1.0, 1.0).acos()); was = now; if flew && !r.air { break; } } assert!(flew && !r.air && r.down == 0.0, "down: kit {kit}, way {way}, switch {}, turned {}, in the air {} s, at {} m/s, {:?}", r.switch, r.turned, r.air_time, r.v.len(), ev.iter().rev().take(3).map(|e| (e.0 as u8, e.1)).collect::<Vec<_>>()); assert_eq!((r.turned / PI).round().abs(), 1.0); for _ in 0..30 { r.step(&m, Input::default(), ev); let now = body(r); most = most.max(was.dot(now).clamp(-1.0, 1.0).acos()); was = now; } most };
            let most = half(&mut r, &mut ev);             assert!(r.switch && front(&r) < -0.8, "facing {}", front(&r)); assert!(most < 0.6, "snapped round by {most}");
            let mut b = r.clone(); half(&mut b, &mut ev); assert!(!b.switch && front(&b) > 0.8, "another half turn: {}", front(&b));
            let (mut c, mut was, mut most, mut whole) = (r.clone(), body(&r), 0f32, 0f32); for _ in 0..180 { c.step(&m, Input::default(), &mut ev); let now = body(&c); let by = was.x * now.z - was.z * now.x; whole += by.atan2(was.dot(now)); most = most.max(by.abs()); was = now; } assert!(c.switch == (kit == 0) && c.down == 0.0); if kit == 1 { assert!(front(&c) > 0.9 && whole * r.turned.signum() > 2.5 && most < 0.3, "by themselves: {} {whole} {most}", front(&c)); }
            let (mut was, mut most) = (body(&r), 0f32); for _ in 0..240 { r.step(&m, Input { brake: 1.0, ..Default::default() }, &mut ev); let now = body(&r); most = most.max(was.dot(now).clamp(-1.0, 1.0).acos()); was = now; } assert!(r.switch == (kit == 0) && r.parked && most < 0.3, "stopping: {most}");
        } }
    }
    #[test]
    fn holding_a_turn_never_goes_in_circles() { let _ = bytes; let m = bare(like(1, 14.0)); for s in [-1.0, 1.0] { let mut whole = 0f32; let mut last = None; ride(&m, 5.0, |r| { if let Some(y) = last { whole += wrap(r.yaw - y, TAU); } last = Some(r.yaw); Input { steer: s, ..Default::default() } }); println!("turned {whole:.2}"); assert!(whole.abs() < 3.4, "{whole}"); } }
    #[test]
    fn a_held_spin_lands_clean_when_let_go() {
        let m = bare(like(1, 14.0)); for (spin, pitch, want) in [(1.0, 0.0, "spin"), (0.0, 1.0, "flip")] {
            let (r, ev) = ride(&m, 9.0, |r| { let i0 = follow(&m, r, &Style::plain()); let go = !r.air && r.crouch < 0.97 || r.air && !r.held; let mut i = Input { jump: if go && !r.air { 1.0 } else { 0.0 }, ..i0 }; if !r.air || r.eta > 0.30 { i.steer = spin; i.pitch = pitch; } if !r.air && i.jump < 0.5 && !r.held { i.steer = 0.0; i.pitch = 0.0; } i });
            println!("{want}: falls {}, tricks {}", r.falls, ev.iter().filter(|e| e.0 == Kind::Trick).count()); assert!(r.falls < 2);
        }
    }
    /// How long, how high and how far one jump goes
    fn leap(kicker: Option<(f32, f32)>, crouch: bool, speed: f32) -> (f32, f32, f32) {
        let mut m = bare(like(1, 14.0)); let d = (30..200).map(|k| k as f32 * 6.0).max_by(|a, b| m.toward(*a, 0).dot(m.toward(*a + 60.0, 0)).total_cmp(&m.toward(*b, 0).dot(m.toward(*b + 60.0, 0)))).unwrap(); let lip = m.path(d, 0); let w = m.toward(d, 0);
        if let Some((len, h)) = kicker { m.add_kicker(Kicker { x: lip.x, z: lip.z, dx: w.x, dz: w.z, len, h, w: 4.0, rail: -1 }); }
        let len = kicker.map_or(6.0, |k| k.0); let mut r = Rider::start(&m, 0.0, 0); let p = lip - w * 16.0; r.place(&m, p.x, p.z); r.yaw = w.x.atan2(-w.z); r.v = w * speed; let mut ev = vec![]; let mut up = 0f32; let mut from = None;
        for _ in 0..1200 { let q = r.p - lip; let s = q.x * w.x + q.z * w.z; let i = Input { jump: if crouch && s < len - speed * 0.02 { 1.0 } else { 0.0 }, ..Default::default() }; r.step(&m, i, &mut ev); if r.air { from.get_or_insert(r.p); up = up.max(r.p.y - m.height(r.p.x, r.p.z)); } else if let Some(f) = from { return (ev.iter().find(|e| e.0 == Kind::Land).map_or(0.0, |e| e.1[1]), up, v3(r.p.x - f.x, 0.0, r.p.z - f.z).len()); } } (0.0, 0.0, 0.0)
    }
    #[test]
    fn only_a_ramp_throws_you() { for v in [10.0, 16.0, 24.0] { let flat = leap(None, true, v); let (small, big) = (leap(Some((8.0, 1.2)), true, v), leap(Some((14.5, 3.3)), true, v)); println!("{:.0} km/h: flat {flat:.2?}, small ramp {small:.2?}, big ramp {big:.2?} (seconds, metres up, metres along)", v * 3.6); assert!(flat.1 < 1.7 && flat.0 < 1.2, "{flat:?}"); if v > 12.0 { assert!(big.0 > flat.0 * 1.5 && big.1 > flat.1 * 1.8); } } }
    #[test]
    fn a_rail_ramp_puts_you_on_the_rail() {
        let (mut on, mut n) = (0, 0); let i = world().trails.iter().position(|t| t.park == 3).unwrap(); for day in 0..4 { let c = Course::new(world(), i, day, &[]); for q in c.m.rails.iter() { for off in [-1.2, -0.6, 0.0, 0.6, 1.2] { for jump in [false, true] { for v in [9.0, 13.0, 18.5, 22.0] {
            let w = v3(q.b.x - q.a.x, 0.0, q.b.z - q.a.z).unit(); let side = v3(-w.z, 0.0, w.x); let mut r = Rider::start(&c.m, 0.0, 0); r.open = true; let p = q.a - w * 22.0 + side * off; r.place(&c.m, p.x, p.z); r.yaw = w.x.atan2(-w.z); r.v = w * v; let mut ev = vec![]; let mut got = false;
            for _ in 0..600 { let left = (v3(q.a.x, 0.0, q.a.z) - r.p).dot(w); r.step(&c.m, Input { jump: if jump && left > 1.5 { 1.0 } else { 0.0 }, ..Default::default() }, &mut ev); if r.rail >= 0 && r.rail_time > 0.25 { got = true; break; } if left < -14.0 { break; } } n += 1; on += got as i32; } } } } }
        println!("{on} of {n} got on"); assert!(n > 100 && on * 100 > n * 90);
    }
    #[test]
    fn down_stops_you_and_lets_you_walk() {
        let m = bare(like(1, 14.0)); let mut r = Rider::start(&m, 0.0, 0); let mut ev = vec![]; while r.t < 14.0 { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } let v = r.v.len(); let (t, p) = (r.t, r.p); let down = Input { pitch: 1.0, ..Default::default() };
        while !r.parked { r.step(&m, down, &mut ev); assert!(r.t - t < 7.0); } println!("from {:.0} km/h: stopped in {:.1} s and {:.0} m", v * 3.6, r.t - t, (r.p - p).len());
        let p = r.p; for _ in 0..1200 { r.step(&m, Input::default(), &mut ev); } assert!((r.p - p).len() < 0.05 && r.parked, "should stay stopped"); while !r.foot { r.step(&m, down, &mut ev); assert!(r.t - t < 24.0); }
        let up = m.fall(r.p.x, r.p.z).0 * -1.0; let y = r.p.y; for _ in 0..(20.0 / DT) as usize { r.step(&m, Input { pitch: -1.0, view: up.x.atan2(-up.z), ..Default::default() }, &mut ev); } println!("walked {:.0} m, {:.0} m up", r.gait, r.p.y - y); assert!(r.p.y > y + 2.0 && r.foot);
        for k in 0..60 { r.step(&m, Input { jump: (k < 20) as u8 as f32, ..Default::default() }, &mut ev); } assert!(!r.foot); for _ in 0..600 { r.step(&m, Input::default(), &mut ev); } assert!(r.v.len() > 3.0, "back on the board and moving");
    }
    /// A trigger for each edge: the side asked for whatever the turn, a little to hold the speed, over to the other edge and back, and a stop within reach on the steepest trails
    #[test]
    fn each_edge_when_asked() {
        let m = bare(like(1, 14.0)); let steep = slopes(&m, 0.45, 0.75, 3); assert!(steep.len() > 4); let mut worst = [0f32; 3]; let mut held = vec![]; let mut n = 0;
        for &(x, z, _) in steep.iter().step_by(1 + steep.len() / 12) { for kit in [0, 1] { let fall = |r: &Rider| r.downhill(&m); let start = |v: f32| { let w = m.fall(x, z).0; at(&m, x, z, w, v, kit) }; let mut ev = vec![];
            for edge in [-1.0, 1.0] { for steer in [-0.8, 0.0, 0.8] { let mut r = start(9.0); for _ in 0..24 { r.step(&m, Input { steer, ..Default::default() }, &mut ev); } if r.air || r.down > 0.0 { continue; } let p = r.p; let mut t = 0.0; while !r.parked && t < 6.0 && r.down <= 0.0 { r.step(&m, Input { brake: 1.0, edge, ..Default::default() }, &mut ev); t += DT; if t > 0.45 && !r.air { assert!(r.cross * edge > 0.0, "asked for {edge}, turned {}", r.cross); } } if r.down > 0.0 { continue; } assert!(r.parked, "still going at {:.1}", r.v.len()); worst[0] = worst[0].max((r.p - p).len()); n += 1; } }
            // Lightly, from one edge to the other: linked turns down the fall line
            let mut r = start(6.0); let mut free = start(6.0); let (mut sides, mut last) = (0, 0.0); let mut k = 0; while r.t < 4.0 && r.down <= 0.0 { let edge = if (r.t / 0.8) as i32 % 2 == 0 { 1.0 } else { -1.0 }; r.step(&m, Input { brake: 0.5, edge, ..Default::default() }, &mut ev); if free.t < 4.0 { free.step(&m, Input::default(), &mut ev); } if r.cross.signum() != last && r.skid > 0.3 { sides += 1; last = r.cross.signum(); } worst[1] = worst[1].max(wrap(r.yaw - fall(&r), TAU).abs()); k += 1; if r.parked { break; } } let _ = k; if r.t > 3.9 { assert!(sides >= 4, "{sides} edges in 4 s"); } held.push((r.v.len(), free.v.len())); } }
        let mean = |f: &dyn Fn(&(f32, f32)) -> f32| held.iter().map(f).sum::<f32>() / held.len() as f32; let (a, b) = (mean(&|h| h.0), mean(&|h| h.1)); println!("{n} stops from about 40 km/h, the longest {:.1} m; edge to edge {:.0} km/h after 4 s, against {:.0} without, up to {:.2} off straight down", worst[0], a * 3.6, b * 3.6, worst[1]); assert!(n > 20 && worst[0] < 30.0 && a < b * 0.6);
    }
    /// A stop goes the way the rider is turning, or is already heading, and ends square to the slope on that side
    #[test]
    fn stops_go_the_way_of_the_turn() {
        let m = bare(like(1, 14.0)); for (x, z, up) in slopes(&m, 0.2, 0.34, 6).into_iter().step_by(7) { for kit in [0, 1] { for (steer, tilt, want) in [(0.8, 0.0, 1.0), (-0.8, 0.0, -1.0), (0.0, 0.5, 1.0), (0.0, -0.5, -1.0)] {
            let down = up * -1.0; let a = down.x.atan2(-down.z) + tilt; let mut r = at(&m, x, z, v3(a.sin(), 0.0, -a.cos()), 12.0, kit); let mut ev = vec![]; for _ in 0..30 { r.step(&m, Input { steer, ..Default::default() }, &mut ev); } let mut most = 0f32; let mut last = r.fwd; while !r.parked && r.t < 9.0 { r.step(&m, Input { steer: steer * 0.6, pitch: 0.95, ..Default::default() }, &mut ev); most = most.max(r.fwd.dot(last).clamp(-1.0, 1.0).acos()); last = r.fwd; }
            for _ in 0..120 { r.step(&m, Input::default(), &mut ev); } let d = r.downhill(&m); let off = wrap(r.fwd.x.atan2(-r.fwd.z) - d, TAU); assert!(r.falls > 0 || r.parked && off * want > 1.1 && off * want < 2.0, "steer {steer}, heading {tilt}, kit {kit}: ended {off:.2} from downhill at {x}, {z}"); assert!(most < 0.2, "jumped {most}"); } } }
    }
    /// Places on the open mountain where the ground rises evenly by about this much for a good way
    fn slopes(m: &Mountain, from: f32, to: f32, long: i32) -> Vec<(f32, f32, V3)> { let mut l = vec![]; let mut x = -900.0; while x < 1500.0 { let mut z = -2300.0; while z < -300.0 { let up = m.fall(x, z).0 * -1.0; if (0..long).all(|k| { let p = v3(x, 0.0, z) + up * (k as f32 * 12.0); let (d, s) = m.fall(p.x, p.z); s > from && s < to && -d.dot(up) > 0.93 && (from > 0.5 || m.tree_gap(p)) }) { l.push((x, z, up)); } z += 45.0; } x += 45.0; } l }
    impl Mountain { fn tree_gap(&self, p: V3) -> bool { let q = v3(p.x, self.height(p.x, p.z), p.z); self.obstacle(q).map_or(true, |o| o.0 > 3.0) && self.wet(p.x, p.z) < 0.1 } }
    fn at(m: &Mountain, x: f32, z: f32, way: V3, v: f32, kit: u8) -> Rider { let mut r = Rider::start(m, 0.0, kit); r.open = true; r.place(m, x, z); r.yaw = way.x.atan2(-way.z); r.v = way * v; r }
    #[test]
    fn uphill_takes_speed() {
        let m = bare(like(1, 14.0)); for (lo, hi) in [(0.12, 0.20), (0.22, 0.34)] { let all = slopes(&m, lo, hi, 6); assert!(all.len() > 5, "{} slopes", all.len()); for kit in [0, 1] { for v in [0.0, 3.0, 8.0, 15.0] {
            let (mut most, mut least, mut n) = (0f32, 1e9f32, 0); for &(x, z, up) in all.iter().step_by(1 + all.len() / 12) { let mut r = at(&m, x, z, up, v, kit); let y = r.p.y; let mut ev = vec![]; let mut high = 0f32; r.meter = if v < 5.0 { 1.0 } else { 0.0 }; while r.t < 14.0 { r.step(&m, Input { boost: 1.0, ..Default::default() }, &mut ev); high = high.max(r.p.y - y); if r.down > 0.0 { break; } } if r.falls == 0 { most = most.max(high); least = least.min(high); n += 1; } }
            let full = v * v / (2.0 * G); println!("grade {lo} to {hi}, kit {kit}, {:.0} km/h: up {least:.1} to {most:.1} m of {full:.1}", v * 3.6); assert!(n > 3 && most < full + 1.6, "{most} m from {v} m/s"); if v > 10.0 { assert!(least > full * 0.35, "{least} of {full}"); } } } }
    }
    /// From a standstill, looking up the slope: well up a gentle rise on skis, hardly on a board, and not at all where it is steep
    #[test]
    fn skating_goes_up_what_legs_can_manage() {
        let m = bare(like(1, 14.0)); let mut got = vec![]; for (lo, hi) in [(0.05, 0.11), (0.12, 0.20), (0.36, 0.55)] { let all = slopes(&m, lo, hi, 3); assert!(all.len() > 3, "{}", all.len()); for kit in [0, 1] { let (mut up, mut far, mut n) = (0.0, 0.0, 0.0); for &(x, z, w) in all.iter().step_by(1 + all.len() / 12) { let mut r = at(&m, x, z, w, 0.0, kit); r.parked = true; r.meter = 0.0; let (p, mut ev) = (r.p, vec![]); while r.t < 8.0 { let u = m.fall(r.p.x, r.p.z).0 * -1.0; r.step(&m, Input { pitch: -1.0, view: u.x.atan2(-u.z), steer: (wrap(u.x.atan2(-u.z) - r.yaw, TAU) * 2.0).clamp(-1.0, 1.0), ..Default::default() }, &mut ev); } up += (r.p.y - p.y).max(0.0); far += (r.p - p).len(); n += 1.0; } println!("grade {lo} to {hi}, kit {kit}: {:.1} m up, {:.1} m along in 8 s", up / n, far / n); got.push((up / n, far / n)); } }
        assert!(got[1].1 > 20.0 && got[1].0 > 1.2 && got[3].0 > 1.8 && got[0].0 < got[1].0 * 0.8 && got[2].0 < 1.5 && got[4].0 < 0.5 && got[5].0 < 0.5, "{got:?}");
    }
    /// Every named trail ridden from top to bottom by itself with no push uphill: where it stops, and what is there
    #[test]
    fn trails_can_be_ridden_without_climbing() {
        let w = world(); let m = bare(like(1, 14.0)); let (mut stuck, mut n) = (0, 0); for lane in 1..m.lanes.len() { let l = &m.lanes[lane]; if l.len() < 120.0 { continue; } n += 1; let mut worst = (0f32, 0f32); let mut low = f32::MAX; let mut from = 0.0; let mut d = 0.0; while d < l.len() { let p = l.spot(d); let y = m.w.land(p.x, p.z); if y < low { low = y; from = d; } else if y - low > worst.0 { worst = (y - low, from); } d += 4.0; }
            let p = l.spot(2.0); let t = l.toward(4.0); let mut r = at(&m, p.x, p.z, t, 4.0, 1); let mut ev = vec![]; let mut far = 0f32; while r.t < 400.0 && !r.parked { let q = l.project(r.p.x, r.p.z, 0, l.t.len()); far = far.max(q.1); if far > l.len() - 25.0 { break; } let v = r.v.len(); let to = l.spot(q.1 + 8.0 + v * 0.6); let a = wrap((to.x - r.p.x).atan2(r.p.z - to.z) - r.yaw, TAU); r.step(&m, Input { steer: (a * 2.4).clamp(-1.0, 1.0), pitch: if v < 13.0 { -0.8 } else { 0.0 }, brake: ((v - 16.0) * 0.16).clamp(0.0, 0.6), ..Default::default() }, &mut ev); }
            if far < l.len() - 25.0 { stuck += 1; println!("trail {}: {far:.0} of {:.0} m, falls {}; highest rise {:.1} m at {:.0}", lane - 1, l.len(), r.falls, worst.0, worst.1); } } println!("{stuck} of {n} stop short, {} trails", w.trails.len()); assert!(stuck * 5 < n);
    }
    #[test]
    fn level_ground_can_be_crossed() { let m = bare(like(1, 14.0)); let mut r = at(&m, 384.0, -2306.0, v3(0.0, 0.0, -1.0), 0.0, 1); let mut ev = vec![]; let d = m.fall(384.0, -2306.0).0; r.yaw = d.x.atan2(-d.z); while r.t < 4.0 { r.step(&m, Input { pitch: -1.0, ..Default::default() }, &mut ev); } println!("{:.1} m/s after 4 s", r.v.len()); assert!(r.v.len() > 3.0); }
    /// Metres of height gained in a minute, going `off` radians to one side of straight up and changing sides every so often
    fn hike(m: &Mountain, x: f32, z: f32, skins: bool, off: f32, quick: bool) -> f32 { let up = m.fall(x, z).0 * -1.0; let mut r = at(m, x, z, up, 0.0, 1); r.foot = true; let mut ev = vec![]; if skins { r.skin(true); while r.fit > 0.0 { r.step(m, Input::default(), &mut ev); } } let (y, t) = (r.p.y, r.t); while r.t - t < 60.0 { let up = m.fall(r.p.x, r.p.z).0 * -1.0; let side = if ((r.t - t) / 15.0) as i32 % 2 == 0 { off } else { -off }; r.step(m, Input { pitch: -1.0, boost: quick as u8 as f32, view: up.x.atan2(-up.z) + side, ..Default::default() }, &mut ev); } assert!(r.foot && r.skins == skins); r.p.y - y }
    #[test]
    fn walking_up_never_drags_and_skins_are_quicker() {
        let m = bare(like(1, 14.0)); let mean = |l: &[(f32, f32, V3)], f: &dyn Fn(f32, f32) -> f32| { let q: Vec<f32> = l.iter().step_by(1 + l.len() / 10).map(|s| f(s.0, s.1)).collect(); q.iter().sum::<f32>() / q.len() as f32 };
        let easy = slopes(&m, 0.18, 0.32, 6); let steep = slopes(&m, 0.62, 1.1, 2); assert!(easy.len() > 5 && steep.len() > 1, "{} {}", easy.len(), steep.len()); let (boots, skins, fast) = (mean(&easy, &|x, z| hike(&m, x, z, false, 0.0, false)), mean(&easy, &|x, z| hike(&m, x, z, true, 0.0, false)), mean(&easy, &|x, z| hike(&m, x, z, true, 0.0, true))); let (up, zig) = (mean(&steep, &|x, z| hike(&m, x, z, true, 0.0, false)), mean(&steep, &|x, z| hike(&m, x, z, true, 1.05, false)));
        println!("metres up in a minute: boots {boots:.1}, skins {skins:.1}, hurrying {fast:.1}; where it is steep, straight up {up:.1}, across and back {zig:.1}"); assert!(boots > 35.0 && skins > boots * 1.1 && fast > skins * 1.4); assert!(zig > 6.0 && zig > up + 4.0);
    }
    #[test]
    fn hitting_a_tree_hurts() { let m = bare(like(2, 9.0)); let mut hit = 0; for k in 0..20 { let mut r = Rider::start(&m, 0.0, 0); r.open = true; let mut ev = vec![]; while r.t < 40.0 { let mut i = follow(&m, &r, &Style::plain()); if r.t > 10.0 { i.steer = if (r.t * 0.4 + k as f32) % 2.0 < 1.0 { 0.7 } else { -0.35 }; } r.step(&m, i, &mut ev); } hit += r.falls; } println!("{hit} falls in 20 careless runs"); assert!(hit > 5); }
    /// Riding freely, the whole mountain is open: far from every trail nothing moves you but the slope
    #[test]
    fn free_to_go_anywhere() {
        let m = bare(like(1, 14.0)); let mut far = vec![]; let mut x = -2100.0; while x < 2800.0 { let mut z = -4300.0; while z < 600.0 { if m.edge(x, z) > 400.0 && m.nearest(x, z).out > 330.0 && m.ground(x, z).1.y < 0.97 { far.push((x, z)); } z += 160.0; } x += 160.0; }
        assert!(far.len() > 20, "{} places far from any trail", far.len()); let mut gone = 0.0f32;
        for &(x, z) in &far { let mut r = Rider::start(&m, 0.0, 0); r.open = true; r.place(&m, x, z); let down = m.fall(x, z).0; r.yaw = down.x.atan2(-down.z); r.v = down * 6.0; let from = r.p; let mut ev = vec![]; while r.t < 25.0 { let was = r.p; r.step(&m, Input::default(), &mut ev); let l = (r.p - was).len(); assert!(l < 1.2, "moved {l} m in one step at {x}, {z}"); } gone = gone.max((r.p - from).len()); }
        println!("{} places, up to {gone:.0} m from where it began", far.len()); assert!(gone > 80.0);
    }
    /// Straight down through bumps at an ordinary pace: jolted, not thrown
    #[test]
    fn moguls_do_not_throw_you() { let w = world(); let i = (0..w.runs.len()).find(|&i| w.trails[i].bumps && w.trails[i].len() > 350.0).unwrap(); let mut c = Course::new(w, i, 3, &tune()); c.m.kickers.clear(); let mut r = Rider::start(&c.m, 0.0, 0); let mut ev = vec![]; let mut air = 0.0; while !r.finished && r.t < 400.0 { let n = follow(&c.m, &r, &Style::plain()); r.step(&c.m, n, &mut ev); if r.air { air += DT; } } println!("trail {i}: {:.0} s, {air:.1} in the air, {} falls", r.t, r.falls); assert!(air / r.t < 0.15 && r.falls == 0); }
    /// Down the middle of a groomed run or beside it, on a given day's snow: how fast after some seconds
    fn glide(m: &Mountain, open: bool, v: f32, secs: f32) -> f32 { let mut r = Rider::start(m, 0.0, 0); r.open = open; let (p, w) = (m.path(150.0, 0), m.toward(150.0, 0)); r.place(m, p.x, p.z); r.yaw = w.x.atan2(-w.z); r.v = w * v; let mut ev = vec![]; let t = r.t; while r.t - t < secs { let i = follow(m, &r, &Style::plain()); r.step(m, i, &mut ev); } r.v.len() }
    #[test]
    fn a_timed_run_is_the_same_on_any_snow() {
        let m = bare(like(1, 14.0)); let plain = glide(&m, false, 10.0, 12.0); for p in [Pack { fresh: 0.4, since: 0.4, ..Default::default() }, Pack { hard: 1.0, blown: 1.0, wind: (25.0, -10.0), ..Default::default() }, Pack { wet: 1.0, ..Default::default() }] { m.pack.set(p); assert_eq!(glide(&m, false, 10.0, 12.0), plain); }
    }
    #[test]
    fn todays_snow_is_felt() {
        let m = bare(like(1, 14.0)); let day = |p: Pack, v: f32, s: f32| { m.pack.set(p); glide(&m, true, v, s) }; let plain = Pack::default(); let deep = Pack { fresh: 0.35, since: 0.35, ..plain }; let hard = Pack { hard: 1.0, ..plain }; let wet = Pack { wet: 1.0, ..plain };
        let (a, b, c, d) = (day(plain, 9.0, 8.0), day(deep, 9.0, 8.0), day(hard, 9.0, 8.0), day(wet, 9.0, 8.0)); println!("after 8 s: packed {:.0}, 35 cm new {:.0}, hard {:.0}, wet {:.0} km/h", a * 3.6, b * 3.6, c * 3.6, d * 3.6); assert!(c > a && d < a, "hard is quick and wet is slow"); assert!(b > a * 0.75, "new snow never stops anybody");
        // Deep snow holds a slow rider and carries a quick one
        let slow = day(deep, 3.0, 1.5) - day(plain, 3.0, 1.5); println!("setting off in it: {:.1} km/h", slow * 3.6); assert!(slow < 0.0);
        m.pack.set(deep); let mut r = Rider::start(&m, 0.0, 0); r.open = true; let mut ev = vec![]; while r.t < 12.0 { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } assert!(r.float > 0.6 && r.powder() > 0.8, "float {}, powder {}", r.float, r.powder());
    }
    #[test]
    fn snow_lies_where_it_should() {
        let m = bare(like(1, 14.0)); let p = m.path(300.0, 0); m.pack.set(Pack { fresh: 0.3, since: 0.02, ..Default::default() }); let (on, off) = (m.deep(p.x, p.z, -10.0), m.deep(p.x, p.z, 12.0)); println!("30 cm new, groomed since: {on:.2} m on the trail, {off:.2} m beside it"); assert!(on < 0.08 && off > 0.25); m.pack.set(Pack::default()); assert!(m.deep(p.x, p.z, -10.0) < 0.01 && m.deep(p.x, p.z, 12.0) > 0.08, "there is always some in the woods");
    }
    /// Turns in time with the bumps against straight down them
    #[test]
    fn turning_with_the_moguls_pays() {
        let w = world(); let i = (0..w.runs.len()).find(|&i| w.trails[i].bumps && w.trails[i].len() > 350.0).unwrap(); let lane = i + 1; let mut c = Course::new(w, i, 3, &tune()); c.m.kickers.clear(); let m = &c.m;
        let go = |beat: f32| { let mut r = Rider::start(m, 0.0, 0); r.open = true; let (p, q) = (m.path(40.0, lane), m.toward(40.0, lane)); r.place(m, p.x, p.z); r.yaw = q.x.atan2(-q.z); r.v = q * 7.0; let mut ev = vec![]; let (mut most, mut n, mut sum) = (0f32, 0, 0.0); while r.t < 14.0 { let mut i = follow(m, &r, &Style::plain()); if beat > 0.0 { i.steer = (i.steer * 0.5 + 0.75 * (r.t / beat * PI).sin().signum()).clamp(-1.0, 1.0); } r.step(m, i, &mut ev); if r.bumpy > 0.4 { most = most.max(r.rhythm); n += 1; sum += r.v.len(); } } (most, ev.iter().filter(|e| e.0 == Kind::Bump).count(), sum / n.max(1) as f32, r.falls) };
        let (a, b) = (go(0.0), go(0.75)); println!("straight: rhythm {:.2}, {} turns, {:.0} km/h, {} falls; turning: rhythm {:.2}, {} turns, {:.0} km/h, {} falls", a.0, a.1, a.2 * 3.6, a.3, b.0, b.1, b.2 * 3.6, b.3); assert!(b.1 >= 6 && b.0 > 0.8 && b.0 > a.0);
    }
    #[test]
    fn the_wind_is_only_felt_in_the_open() {
        let m = bare(like(1, 14.0)); m.pack.set(Pack { wind: (20.0, 0.0), ..Default::default() }); let mut r = Rider::start(&m, 0.0, 0); r.open = true; let (mut top, mut low) = (0f32, 0f32); let mut x = -900.0; while x < 1500.0 { let mut z = -2300.0; while z < 300.0 { r.p = v3(x, m.height(x, z), z); r.v = v3(-10.0, 0.0, 0.0); let a = r.blown(&m).len(); if m.bare(x, z) > 0.9 { top = top.max(a); } else if m.bare(x, z) < 0.01 { low = low.max(a); } z += 60.0; } x += 60.0; } println!("into 72 km/h: {top:.2} on the snowfields, {low:.2} below, m/s²"); assert!(top > 0.6 && top <= 1.31 && low == 0.0);
    }
    #[test]
    fn a_fall_ends_standing_where_it_stopped() {
        for (from, secs) in [(3.0, "slow"), (16.0, "fast")] { let m = bare(like(1, 14.0)); let mut r = Rider::start(&m, 0.0, 0); let mut ev = vec![]; while r.t < from { let i = follow(&m, &r, &Style::plain()); r.step(&m, i, &mut ev); } let v = r.v.len(); r.fall_over(0.0, &mut ev); let (t0, p0) = (r.t, r.p); let mut worst = 0f32;
            while r.down > 0.0 { let p = r.p; r.step(&m, Input::default(), &mut ev); worst = worst.max((r.p - p).len()); } println!("{secs}: {:.0} km/h, slides {:.0} m, up after {:.1} s", v * 3.6, (r.p - p0).len(), r.t - t0); assert!(worst < v * DT * 1.6 + 0.07, "jumped {worst} m"); assert!((2.0..5.0).contains(&(r.t - t0))); }
    }
}
