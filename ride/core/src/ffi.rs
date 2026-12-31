//! Plain C interface. The sound engine's own functions (`now_*`) are exported alongside.
use crate::course::*;
use crate::drive::*;
use crate::mate::{Mate, Way};
use crate::math::*;
use crate::mountain::*;
use crate::ride::*;
pub use now_core::ffi as now;
use now_core::score::theme;
use now_core::world::{Sense, World};

const RIDER: usize = 60;
struct Rival { r: Rider, was: Rider, s: Style }
pub struct Game { c: Course, r: Rider, was: Rider, i: Input, left: f32, taken: Vec<u8>, next: usize, streak: u32, got: u32, whole: u32, rivals: Vec<Rival>, going: bool, /// 0 the player, 1 along the day's line, 2 on their best day
    auto: u8, ace: Ace, ev: Vec<Event>, out: Vec<f32>, tile: Vec<Point>, list: Vec<f32>, st: [f32; RIDER], kit: u8, splits: usize, /// Being taken somewhere, sitting: the page says where
    seat: Option<(V3, f32)>, /// Someone who has come along
    mate: Option<Mate>, /// Others who have come along, in places 1 to 4
    pals: [Option<Mate>; 5] }

unsafe fn facts(world: *const f64, unix: f64) -> (Facts, Sense) {
    let w = World::from_slice(std::slice::from_raw_parts(world, now_core::world::FIELDS.len()));
    // Only what holds for the whole month, so a course is fair all day
    let s = Sense::new(&World { temp: f64::NAN, feels: f64::NAN, ..w.clone() }, (unix / 86400.0).floor() * 86400.0 + 43200.0); let high = if w.elevation.is_nan() { 0.0 } else { w.elevation };
    let temp = if w.temp_month.is_nan() { 27.0 - 0.0085 * s.lat * s.lat } else { w.temp_month };
    let f = Facts { lat: s.lat, lon: s.lon, temp: temp as f32, arid: s.arid, green: s.green, human: s.human, ocean: w.coast_km < -10.0 && high <= 1.0 };
    (f, s)
}
/// A location on the mountain at the place described by `world` (see `now_world`), as it is built on a given day.
#[no_mangle]
pub unsafe extern "C" fn ride_new(world: *const f64, unix: f64, day: i32, face: i32) -> *mut Game {
    let (f, s) = facts(world, unix);
    let c = Course::new(&f, FACES[face.rem_euclid(FACES.len() as i32) as usize], day as i64, &theme(&s)); let r = Rider::start(&c.m, 0.0, 0);
    Box::into_raw(Box::new(Game { was: r.clone(), taken: vec![0; c.count], c, r, i: Input::default(), left: 0.0, next: 0, streak: 0, got: 0, whole: 0, rivals: vec![], going: false, auto: 0, ace: Ace::default(), ev: vec![], out: vec![], tile: vec![Point::default(); (N + 1) * (N + 1)], list: Vec::with_capacity(7 * 6000), st: [0.0; RIDER], kit: 0, splits: 0, seat: None, mate: None, pals: Default::default() }))
}
#[no_mangle] pub unsafe extern "C" fn ride_free(g: *mut Game) { drop(Box::from_raw(g)); }
/// To the top: 0 snowboard or 1 skis, how many rivals, and whether the ride goes on past the finish
#[no_mangle]
pub unsafe extern "C" fn ride_restart(g: *mut Game, kit: i32, rivals: i32, open: i32) {
    let g = &mut *g; g.kit = kit as u8; g.top(open != 0); let m = &g.c.m; let n = rivals.clamp(0, 5);
    g.rivals = (0..n).map(|k| { let side = if k % 2 == 0 { 1.0 } else { -1.0 } * (2.4 + 2.4 * (k / 2) as f32); let r = Rider::start(m, side, (k % 3 == 1) as u8); let s = Style { lane: side * 0.8, push: [0.05, 0.70, 0.37, -0.15, 0.53][k as usize], flair: [0.7, 0.15, 0.5, 0.6, 0.3][k as usize], seed: 31 + k as u32 * 7, pick: [0, 2 | 16, 4 | 8, 8 | 32, 2 | 4][k as usize] }; Rival { was: r.clone(), r, s } }).collect();
}
/// Let everyone go
#[no_mangle] pub unsafe extern "C" fn ride_go(g: *mut Game) { (*g).going = true; }
#[no_mangle] pub unsafe extern "C" fn ride_input(g: *mut Game, steer: f32, pitch: f32, jump: f32, brake: f32, boost: f32, grab: i32, beat: f32, view: f32, edge: f32) { (*g).auto = 0; (*g).i = Input { steer, pitch, jump, brake, boost, grab: grab as u8, beat, view, edge }; }
/// Let the rider follow the day's line by themself.
#[no_mangle] pub unsafe extern "C" fn ride_auto(g: *mut Game) { (*g).auto = 1; }
/// From the top, let them show what can be done with it. `seed` decides which ways down and which tricks. The same input always gives the same run, so
/// a few are tried out first, unseen, and the one with no falls and the most lights is the one that gets ridden. Gives back how many falls it has.
#[no_mangle] pub unsafe extern "C" fn ride_ace(g: *mut Game, seed: i32) -> i32 {
    let g = &mut *g; g.rivals.clear(); let mut best: Option<(u32, u32, u32)> = None;
    for k in 0..12 { let s = (seed as u32).wrapping_mul(12).wrapping_add(k); g.top(false); g.going = true; g.auto = 2; g.ace = Ace::new(&g.c.m, s); while !g.r.finished && g.r.t < 420.0 && g.r.falls <= best.map_or(9, |b| b.0) { g.tick(); g.ev.clear(); } let falls = if g.r.finished { g.r.falls } else { 99 }; if best.map_or(true, |b| falls < b.0 || falls == b.0 && g.got > b.1) { best = Some((falls, g.got, s)); } if k >= 3 && best.map_or(false, |b| b.0 == 0) { break; } }
    let (falls, _, s) = best.unwrap(); g.top(false); g.ace = Ace::new(&g.c.m, s); g.auto = 2; falls as i32
}
#[no_mangle] pub unsafe extern "C" fn ride_recover(g: *mut Game) { let g = &mut *g; let Game { c, r, ev, .. } = g; r.recover(&c.m, ev); }
/// Sit somewhere, facing a way. Nothing moves the rider until they get up.
#[no_mangle] pub unsafe extern "C" fn ride_sit(g: *mut Game, x: f32, y: f32, z: f32, yaw: f32) { (*g).seat = Some((v3(x, y, z), yaw)); }
/// Stand up, on foot, on the ground at a point
#[no_mangle] pub unsafe extern "C" fn ride_stand(g: *mut Game, x: f32, z: f32) { let g = &mut *g; if g.seat.take().is_none() { return; } let r = &mut g.r; r.p = v3(x, g.c.m.height(x, z), z); r.v = V3::default(); r.foot = true; r.parked = false; r.air = false; g.was = r.clone(); }
/// Someone to come along, from a point, on foot or not. `pace`: the fastest they will go in metres a second, 0 for as fast as the player.
#[no_mangle] pub unsafe extern "C" fn ride_mate(g: *mut Game, x: f32, z: f32, yaw: f32, kit: i32, foot: i32, pace: f32) { let g = &mut *g; g.mate = Some(Mate::new(&g.c.m, kit as u8, x, z, yaw, foot != 0, pace, &g.r)); }
/// One of a group, up to four besides: in which place, where, 0 snowboard or 1 skis, on foot or not, and how they ride (see `Way` in mate.rs)
#[no_mangle] pub unsafe extern "C" fn ride_pal(g: *mut Game, k: i32, x: f32, z: f32, yaw: f32, kit: i32, foot: i32, side: f32, ahead: f32, swing: f32, beat: f32, most: f32, flair: f32, hop: f32, tuck: f32, seed: i32) { let g = &mut *g; let k = k as usize; g.pals[k] = Some(Mate::new(&g.c.m, kit as u8, x, z, yaw, foot != 0, 0.0, &g.r).join(k, Way { side, ahead, swing, beat: beat.max(0.5), most, flair, hop, tuck, seed: seed as u32 })); }
#[no_mangle] pub unsafe extern "C" fn ride_pal_away(g: *mut Game, k: i32) { if let Some(q) = &mut (*g).pals[k as usize] { q.seat = None; q.away = true; } }
#[no_mangle] pub unsafe extern "C" fn ride_pal_off(g: *mut Game, k: i32) { (*g).pals[k as usize] = None; }
#[no_mangle] pub unsafe extern "C" fn ride_pal_sit(g: *mut Game, k: i32, x: f32, y: f32, z: f32, yaw: f32) { if let Some(q) = &mut (*g).pals[k as usize] { q.seat = Some((v3(x, y, z), yaw)); q.r.p = v3(x, y, z); q.was.p = q.r.p; } }
#[no_mangle] pub unsafe extern "C" fn ride_pal_stand(g: *mut Game, k: i32, x: f32, z: f32) { let g = &mut *g; if let Some(q) = &mut g.pals[k as usize] { q.stand(&g.c.m, x, z); } }
#[no_mangle] pub unsafe extern "C" fn ride_pal_state(g: *mut Game, k: i32) -> *const f32 { let g = &mut *g; let Some(q) = &g.pals[k as usize] else { return std::ptr::null() }; let t = if g.going && q.seat.is_none() { g.left / DT } else { 1.0 }; g.list.clear(); g.list.resize(RIDER, 0.0); tell(&mut g.list, &q.was, &q.r, t, &g.c.m); g.list.as_ptr() }
#[no_mangle] pub unsafe extern "C" fn ride_mate_away(g: *mut Game) { if let Some(q) = &mut (*g).mate { q.seat = None; q.away = true; } }
#[no_mangle] pub unsafe extern "C" fn ride_mate_off(g: *mut Game) { (*g).mate = None; }
#[no_mangle] pub unsafe extern "C" fn ride_mate_sit(g: *mut Game, x: f32, y: f32, z: f32, yaw: f32) { if let Some(q) = &mut (*g).mate { q.seat = Some((v3(x, y, z), yaw)); } }
#[no_mangle] pub unsafe extern "C" fn ride_mate_stand(g: *mut Game, x: f32, z: f32) { let g = &mut *g; if let Some(q) = &mut g.mate { q.stand(&g.c.m, x, z); } }
/// As `ride_rival`, or nothing if nobody has
#[no_mangle] pub unsafe extern "C" fn ride_mate_state(g: *mut Game) -> *const f32 { let g = &mut *g; let t = if g.going { g.left / DT } else { 1.0 }; let Some(q) = &g.mate else { return std::ptr::null() }; g.list.clear(); g.list.resize(RIDER, 0.0); tell(&mut g.list, &q.was, &q.r, t, &g.c.m); g.list.as_ptr() }
/// Fill some of the boost
#[no_mangle] pub unsafe extern "C" fn ride_treat(g: *mut Game, much: f32) { let r = &mut (*g).r; r.meter = (r.meter + much).clamp(0.0, 1.0); }

fn tell(st: &mut [f32], a: &Rider, b: &Rider, t: f32, m: &Mountain) {
    let (p, f, u) = (a.p.lerp(b.p, t), if a.fwd.dot(b.fwd) < 0.0 { b.fwd } else { a.fwd.lerp(b.fwd, t).unit() }, a.up.lerp(b.up, t).unit()); let flip = if (a.flip - b.flip).abs() > 1.0 { b.flip } else { a.flip + (b.flip - a.flip) * t };
    let s = [p.x, p.y, p.z, f.x, f.y, f.z, u.x, u.y, u.z, b.v.x, b.v.y, b.v.z, b.lean, b.crouch, b.air as u8 as f32, b.air_time, b.spin, b.slip, b.load, b.landed, b.finished as u8 as f32, b.turned, -p.z, p.y - m.height(p.x, p.z),
        flip, b.grab as f32, (b.rail >= 0) as u8 as f32, b.down, b.meter, b.boosting as u8 as f32, b.score, b.chain as f32, b.chain_left, b.kit as f32, b.t, b.top, b.best, b.falls as f32, m.snow(p.x, p.z), b.eta];
    st[..s.len()].copy_from_slice(&s); st[44..48].copy_from_slice(&[b.rise, b.calm, b.wet, b.fell]); st[48..57].copy_from_slice(&[b.tuck, b.skid, b.wind.0, b.wind.1, b.parked as u8 as f32, b.foot as u8 as f32, a.gait + (b.gait - a.gait) * t, b.hold, b.aim as f32]); st[57] = b.cross.signum();
}

/// How far to either side a light is drawn in from: further at speed, when it is hardest to line up. Also in web/src/effects.js.
fn reach(speed: f32) -> f32 { 2.8 + 1.6 * smooth(5.0, 24.0, speed) }
/// Touched, or near enough as you draw level with it. `q`: from the rider to the light.
fn caught(q: V3, v: V3) -> bool {
    let (l, s) = ((q.x * q.x + q.z * q.z).sqrt(), (v.x * v.x + v.z * v.z).sqrt()); if l < 1.6 { return q.y.abs() < 2.3; }
    l < reach(s) && q.y.abs() < 3.0 && s > 0.5 && (q.x * v.x + q.z * v.z) / s < 1.0
}

impl Game {
    /// Everything as it is before anyone has moved
    fn top(&mut self, open: bool) { let g = self; g.seat = None; g.mate = None; g.pals = Default::default(); g.r = Rider::start(&g.c.m, 0.0, g.kit); g.r.open = open; g.was = g.r.clone(); g.left = 0.0; g.taken.fill(0); g.next = 0; g.streak = 0; g.got = 0; g.whole = 0; g.ev.clear(); g.out.clear(); g.going = false; g.splits = 0; }
    fn tick(&mut self) { self.turn(); if self.going { let (m, me, seated, view) = (&self.c.m, &self.r, self.seat.is_some(), self.i.view); if let Some(q) = &mut self.mate { q.tick(m, me, &[], seated, view); }
        for k in 1..self.pals.len() { let Some(mut q) = self.pals[k].take() else { continue }; let o: Vec<_> = self.mate.iter().chain(self.pals.iter().flatten()).filter(|q| q.seat.is_none()).map(|q| (q.r.p, q.r.v)).collect(); q.tick(m, me, &o, seated, view); self.pals[k] = Some(q); } } }
    fn turn(&mut self) {
        let Game { c, r, was, i, rivals, ev, taken, .. } = self; let m = &c.m; *was = r.clone(); if !self.going { return; }
        if let Some((p, yaw)) = self.seat { r.p = p; r.v = V3::default(); r.yaw = yaw; r.fwd = v3(yaw.sin(), 0.0, -yaw.cos()); r.up = UP; r.t += DT; return Self::others(m, r, rivals); }
        let inp = if self.auto == 2 && !r.finished { let on = c.notes[self.next.min(c.notes.len())..].iter().find(|n| taken[n.id as usize] == 0 && -n.p.z > r.d() + 2.0 && (n.p.x - m.path(-n.p.z, m.chosen(-n.p.z, self.ace.picked()))).abs() < 8.0).map(|n| n.p); self.ace.ride(m, r, on) } else if self.auto > 0 || r.finished { let mut a = follow(m, r, &Style::plain()); if r.finished { a.brake = 0.5; } a } else { *i }; r.step(m, inp, ev);
        if self.auto == 1 && !r.finished { return Self::others(m, r, rivals); }
        // Lights along the way: touch one and it sounds. A note is only missed once every copy of it is behind.
        let d = r.d(); let body = r.p + r.up * 0.9; while self.next < c.notes.len() && -c.notes[self.next].p.z < d - 3.5 { let n = &c.notes[self.next]; self.next += 1; let last = c.notes.get(self.next).map_or(true, |q| q.id != n.id); let k = n.id as usize; if last && taken[k] == 0 { taken[k] = 2; if self.streak > 2 { ev.push((Kind::Missed, [self.streak as f32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } self.streak = 0; } }
        let per = c.notes.iter().map(|n| n.tone as usize + 1).max().unwrap_or(1);
        for j in self.next.saturating_sub(4)..c.notes.len() { let n = &c.notes[j]; if -n.p.z > d + 6.0 { break; } let k = n.id as usize; if taken[k] != 0 { continue; } let q = n.p - body; if caught(q, r.v) {
            taken[k] = 1; self.streak += 1; self.got += 1; r.meter = (r.meter + 0.012).min(1.0); let pts = 20.0 * (1 + self.streak / 8).min(5) as f32; r.score += pts;
            ev.push((Kind::Note, [k as f32, n.tone as f32, self.streak as f32, (q.x * 0.4).clamp(-1.0, 1.0), pts, 0.0, 0.0, 0.0]));
            if n.tone as usize + 1 == per && k + 1 >= per && taken[k + 1 - per..=k].iter().all(|t| *t == 1) { self.whole += 1; r.score += 500.0; r.meter = (r.meter + 0.12).min(1.0); ev.push((Kind::Phrase, [500.0, self.whole as f32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
        } }
        let q = ((d / m.len) * 4.0) as usize; if q > self.splits && q < 4 { self.splits = q; ev.push((Kind::Split, [q as f32, r.t, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
        Self::others(m, r, rivals);
    }
    fn others(m: &Mountain, me: &mut Rider, rivals: &mut [Rival]) {
        let mut quiet = vec![];
        for k in 0..rivals.len() {
            let ahead: Vec<V3> = rivals.iter().map(|q| q.r.p).collect(); let q = &mut rivals[k]; q.was = q.r.clone(); let mut i = follow(m, &q.r, &q.s); let lead = q.r.d() - me.d();
            // A race is better close. Those behind push; those ahead of you stand up out of their crouch, then slow. How soon depends on who it is, so the last of them stay near someone slow while the first ride away.
            let want = q.s.push + (-lead / 160.0).clamp(-0.6, 0.6); if q.r.finished { i.brake = 0.5; } else if want > 0.75 { i.boost = 1.0; q.r.meter = q.r.meter.max(0.2); } else if !q.r.air { if want < 0.30 { i.pitch = 0.0; } i.brake = (0.15 - want).clamp(0.0, 0.38); }
            for p in &ahead { let g = v3(p.x - q.r.p.x, 0.0, p.z - q.r.p.z); let l = g.len(); if l > 0.01 && l < 5.0 && g.z < 0.0 && !q.r.air { i.steer = (i.steer - g.x.signum() * 0.35 * (1.0 - l / 5.0)).clamp(-1.0, 1.0); } }
            q.r.step(m, i, &mut quiet); quiet.clear();
            // Shoulders
            let g = v3(q.r.p.x - me.p.x, 0.0, q.r.p.z - me.p.z); let l = g.len(); if l < 0.95 && l > 0.01 && (q.r.p.y - me.p.y).abs() < 1.2 && me.down <= 0.0 && q.r.down <= 0.0 { let n = g * (1.0 / l); let push = (0.95 - l) * 0.5; q.r.p += n * push; me.p = me.p - n * push; let rel = (q.r.v - me.v).dot(n); if rel < 0.0 { q.r.v = q.r.v - n * (rel * 0.6); me.v += n * (rel * 0.6); } }
        }
    }
}
/// Advance by some seconds and describe the player. See `STATE` in web/src/core.js.
#[no_mangle]
pub unsafe extern "C" fn ride_step(g: *mut Game, secs: f32) -> *const f32 { let g = &mut *g; g.left = (g.left + secs).min(0.12); while g.left >= DT { g.tick(); g.left -= DT; } let t = if g.going { g.left / DT } else { 1.0 }; let Game { st, was, r, c, .. } = g; tell(st, was, r, t, &c.m); st[40] = g.got as f32; st[41] = g.streak as f32; st[42] = g.whole as f32; st[43] = 1.0 + g.rivals.iter().filter(|q| if q.r.finished || g.r.finished { q.r.ended < g.r.ended } else { q.r.d() > g.r.d() }).count() as f32; g.st.as_ptr() }
#[no_mangle] pub unsafe extern "C" fn ride_rival(g: *mut Game, k: i32) -> *const f32 { let g = &mut *g; let t = if g.going { g.left / DT } else { 1.0 }; let q = &g.rivals[k as usize]; g.list.clear(); g.list.resize(RIDER, 0.0); tell(&mut g.list, &q.was, &q.r, t, &g.c.m); g.list.as_ptr() }
/// What happened since the last call: nine numbers each
#[no_mangle] pub unsafe extern "C" fn ride_events(g: *mut Game) -> i32 { let g = &mut *g; g.out.clear(); for (k, a) in g.ev.drain(..) { g.out.push(k as u8 as f32); g.out.extend(a); } (g.out.len() / 9) as i32 }
#[no_mangle] pub unsafe extern "C" fn ride_out(g: *mut Game) -> *const f32 { (*g).out.as_ptr() }
#[no_mangle] pub unsafe extern "C" fn ride_height(g: *mut Game, x: f32, z: f32) -> f32 { (*g).c.m.height(x, z) }
#[no_mangle] pub unsafe extern "C" fn ride_route(g: *mut Game, d: f32) -> f32 { (*g).c.m.route(d) }
#[no_mangle] pub unsafe extern "C" fn ride_centre(g: *mut Game, d: f32) -> f32 { (*g).c.m.centre(d) }
#[no_mangle] pub unsafe extern "C" fn ride_width(g: *mut Game, d: f32) -> f32 { (*g).c.m.width(d) }
/// Facts for the menus: length, drop, earth, snow line, par seconds, par points, notes, jumps, rails, tones in the tune
#[no_mangle] pub unsafe extern "C" fn ride_info(g: *mut Game) -> *const f32 { let g = &mut *g; let m = &g.c.m; let v = [m.len, m.height(0.0, 0.0) - m.height(m.centre(m.len), -m.len), m.earth as u8 as f32, m.line, g.c.par, g.c.points, g.c.count as f32, m.kickers.len() as f32, m.rails.len() as f32, g.c.notes.iter().map(|n| n.tone as usize + 1).max().unwrap_or(0) as f32, m.lanes.len() as f32, m.things.len() as f32, g.c.notes.len() as f32, m.snow(m.centre(m.len * 0.5), -m.len * 0.5)]; g.list.clear(); g.list.extend(v); g.list.as_ptr() }
/// Seven numbers a ramp, then seven a rail
#[no_mangle] pub unsafe extern "C" fn ride_built(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); for k in &g.c.m.kickers { g.list.extend([k.x, k.z, k.dx, k.dz, k.len, k.h, k.w]); } for r in &g.c.m.rails { g.list.extend([r.a.x, r.a.y, r.a.z, r.b.x, r.b.y, r.b.z, r.log as u8 as f32]); } g.list.as_ptr() }
/// Length and drop of one location, without building anything on it
#[no_mangle] pub unsafe extern "C" fn ride_survey(world: *const f64, unix: f64, face: i32) -> *const f32 { let (f, _) = facts(world, unix); let m = Mountain::at(&f, FACES[face.rem_euclid(FACES.len() as i32) as usize]); static mut OUT: [f32; 4] = [0.0; 4]; OUT = [m.len, m.height(0.0, 0.0) - m.height(m.centre(m.len), -m.len), m.earth as u8 as f32, m.line]; std::ptr::addr_of!(OUT) as *const f32 }
#[no_mangle] pub unsafe extern "C" fn ride_snow(g: *mut Game, x: f32, z: f32) -> f32 { (*g).c.m.snow(x, z) }
/// Eight numbers a lane: what it is, from, to, which side, its mark, how tall a cliff, half width and distance from the main way at its mark
#[no_mangle] pub unsafe extern "C" fn ride_lanes(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); let m = &g.c.m; for (i, l) in m.lanes.iter().enumerate() { let q = m.lane_at(i, l.mark); g.list.extend([l.way as u8 as f32, l.d0, l.d1, l.side, l.mark, l.tall, q[1], q[0] - m.centre(l.mark)]); } g.list.as_ptr() }
/// Middle, half width, height and wall of a lane
#[no_mangle] pub unsafe extern "C" fn ride_lane(g: *mut Game, i: i32, d: f32) -> *const f32 { let g = &mut *g; let q = g.c.m.lane_at(i as usize, d); g.list.clear(); g.list.extend(q); g.list.push(g.c.m.path(d, i as usize)); g.list.as_ptr() }
/// Twelve numbers for each thing standing on the mountain
#[no_mangle] pub unsafe extern "C" fn ride_things(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); for t in &g.c.m.things { g.list.extend([t.kind as u8 as f32, t.x, t.y, t.z, t.dx, t.dz, t.w, t.l, t.h, t.tilt, t.v, t.top as u8 as f32]); } g.list.as_ptr() }
/// The lake: middle, half sizes and level, or nothing
#[no_mangle] pub unsafe extern "C" fn ride_pool(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); let p = g.c.m.pool; g.list.extend(p.map_or([0.0; 5], |p| [p.x, -p.d, p.rx, p.rd, p.y])); g.list.as_ptr() }
/// Seven numbers a note: place, tone, taken, which note, lane
#[no_mangle] pub unsafe extern "C" fn ride_notes(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); for n in &g.c.notes { g.list.extend([n.p.x, n.p.y, n.p.z, n.tone as f32, g.taken[n.id as usize] as f32, n.id as f32, n.lane as f32]); } g.list.as_ptr() }
/// 33 by 33 points of eight numbers: height, height one level coarser, normal x and z, sun, piste, snow, ice
#[no_mangle] pub unsafe extern "C" fn ride_tile(g: *mut Game, x: f32, z: f32, size: f32, sx: f32, sy: f32, sz: f32) -> *const f32 { let g = &mut *g; g.c.m.tile(x, z, size, v3(sx, sy, sz), &mut g.tile); g.tile.as_ptr() as *const f32 }
/// Trees and rocks within `r` metres: x, y, z, height, variation, kind, snow
#[no_mangle]
pub unsafe extern "C" fn ride_trees(g: *mut Game, x: f32, z: f32, r: f32) -> i32 {
    let g = &mut *g; g.list.clear(); let (a, b, k) = ((x / TREE) as i32, (z / TREE) as i32, (r / TREE) as i32);
    for j in b - k..=b + k { for i in a - k..=a + k { if g.list.len() >= 7 * 6000 { break; } let (cx, cz) = ((i as f32 + 0.5) * TREE - x, (j as f32 + 0.5) * TREE - z); if cx * cx + cz * cz > r * r { continue; } if let Some(t) = g.c.m.tree(i, j) { g.list.extend([t.x, g.c.m.height(t.x, t.z) - if t.kind >= 2 { 0.1 } else { 0.25 }, t.z, t.h, cell(i, j, 77), t.kind as f32, g.c.m.snow(t.x, t.z)]); } } }
    (g.list.len() / 7) as i32
}
#[no_mangle] pub unsafe extern "C" fn ride_list(g: *mut Game) -> *const f32 { (*g).list.as_ptr() }

/// Mercury, Venus, Mars, Jupiter, Saturn, then the Moon: height and direction in degrees each. Then how lit the Moon is, and the angle the stars have turned through at Greenwich.
#[no_mangle] pub unsafe extern "C" fn ride_sky(world: *const f64, unix: f64) -> *const f32 { let w = World::from_slice(std::slice::from_raw_parts(world, now_core::world::FIELDS.len())); let s = now_core::sky::sky(unix, w.lat, w.lon); static mut OUT: [f32; 14] = [0.0; 14]; let mut o = [0.0; 14]; for (k, b) in s.planets[..5].iter().chain([&s.moon]).enumerate() { o[k * 2] = b.alt as f32; o[k * 2 + 1] = b.az as f32; } o[12] = s.moon_lit as f32; o[13] = (280.46061837 + 360.98564736629 * (unix / 86400.0 + 2440587.5 - 2451545.0)).rem_euclid(360.0) as f32; OUT = o; std::ptr::addr_of!(OUT) as *const f32 }

#[no_mangle] pub unsafe extern "C" fn ride_kit(g: *mut Game, kit: i32) { (*g).kit = kit as u8; (*g).r.kit = kit as u8; }

/// The riding half of the sound, for the audio thread
#[no_mangle] pub extern "C" fn drive_new(sr: f32) -> *mut Drive { Box::into_raw(Box::new(Drive::new(sr))) }
/// Twelve numbers, in the order of `Ride`
#[no_mangle] pub unsafe extern "C" fn drive_want(d: *mut Drive) -> *mut f32 { &mut (*d).want as *mut Ride as *mut f32 }
#[no_mangle] pub unsafe extern "C" fn drive_event(d: *mut Drive, n: *mut now::Now, kind: i32, a: f32, b: f32, c: f32) { if let Some(e) = &(*n).e { (*d).event(e, kind, a, b, c); } }
/// In place of `now_render`
#[no_mangle] pub unsafe extern "C" fn drive_render(d: *mut Drive, n: *mut now::Now) { let n = &mut *n; if let Some(e) = &mut n.e { (*d).render(e, &mut n.l, &mut n.r); } else { n.l.fill(0.0); n.r.fill(0.0); } }
/// Seconds into the beat, and how long a beat is
#[no_mangle] pub unsafe extern "C" fn drive_beat(n: *mut now::Now) -> f64 { (*n).e.as_ref().map_or(-1.0, |e| (e.now - e.comp.ch.idx as f64 * now_core::score::CHAPTER).rem_euclid(e.comp.ch.beat)) }

#[cfg(test)]
mod tests {
    use super::*;
    fn world() -> Vec<f64> { let mut w = vec![f64::NAN; now_core::world::FIELDS.len()]; w[0] = 40.8; w[1] = -74.2; w }
    #[test]
    fn lights_come_to_you_but_not_from_across_the_slope() {
        let v = v3(0.0, 0.0, -22.0); assert!(caught(v3(1.0, 0.5, -1.0), v) && caught(v3(4.0, 0.5, -0.5), v)); assert!(!caught(v3(4.0, 0.5, -8.0), v), "still ahead"); assert!(!caught(v3(5.0, 0.0, 0.0), v), "too far"); assert!(!caught(v3(2.5, 4.0, 0.0), v), "jumped over"); assert!(!caught(v3(2.5, 0.0, 0.0), V3::default()), "standing still");
    }
    /// From the trail to every place to sit, on foot, walking straight at it
    #[test]
    fn places_to_sit_can_be_walked_to() { unsafe {
        let w = world(); let (mut all, mut got) = (0, 0); for face in 0..12 { let g = ride_new(w.as_ptr(), 1798380000.0, 20814, face); ride_restart(g, 0, 0, 0); ride_go(g); let seats: Vec<(f32, f32)> = (*g).c.m.things.iter().filter(|t| t.kind == Kit::Seat).map(|t| (t.x, t.z)).collect();
            for (x, z) in seats { let m = &(*g).c.m; let (lane, _) = m.nearest(x, -z); let l = m.lane_at(lane, -z); let s = (x - l[0]).signum(); let from = l[0] + s * (l[1] - 1.0); ride_sit(g, from, m.height(from, z), z, 0.0); ride_stand(g, from, z); all += 1; let mut near = 1e9f32; for _ in 0..60 * 60 { let p = (*g).r.p; let (dx, dz) = (x - p.x, z - p.z); near = near.min(dx.hypot(dz)); if near < 1.2 { break; } ride_input(g, 0.0, -1.0, 0.0, 0.0, 0.0, 0, 9.0, dx.atan2(-dz), 0.0); ride_step(g, 1.0 / 60.0); ride_events(g); } if near < 1.2 { got += 1; } else { println!("location {face}: {near:.1} m short, {:.0} m out", m.nearest(x, -z).1); } }
            ride_free(g); }
        println!("reached {got} of {all}"); assert!(got as f32 > 0.93 * all as f32);
    } }
    #[test]
    fn a_whole_race_runs() { unsafe {
        let w = world(); for face in 0..12 { let g = ride_new(w.as_ptr(), 1798380000.0, 20814, face); ride_restart(g, 0, 5, 0); ride_go(g); let mut places = vec![]; let mut notes = 0;
        for k in 0..60 * 220 { let gm = &mut *g; let mut i = follow(&gm.c.m, &gm.r, &Style { flair: 0.6, pick: 6, ..Style::plain() }); i.boost = 1.0; ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost, i.grab as i32, 9.0, 0.0, 0.0); ride_step(g, 1.0 / 60.0); let n = ride_events(g); for e in 0..n as usize { if (&(*g).out)[e * 9] == Kind::Note as u8 as f32 { notes += 1; } } if k % 1500 == 0 { places.push((*g).st[43]); } if (*g).r.finished { break; } }
        let gm = &*g; assert!(gm.r.finished); let ends: Vec<f32> = gm.rivals.iter().map(|q| q.r.d() - gm.r.d()).collect(); println!("face {face}: {:.0} s, {} notes of {}, {} whole, score {:.0}, falls {}, places {places:?}, rivals at the line {ends:.0?}", gm.r.t, notes, gm.c.notes.len(), gm.whole, gm.r.score, gm.r.falls); assert!(notes * 4 > gm.c.count); ride_free(g); }
    } }
    /// Someone who rides cleanly ends up among the others, boost earned on the way gets them near the front, and a slow first try is still a race
    #[test]
    fn a_race_suits_who_is_in_it() { unsafe {
        let w = world(); let mut mean = [0.0f32; 3]; for (who, sum) in mean.iter_mut().enumerate() { let mut all = vec![]; for face in 0..12 { let g = ride_new(w.as_ptr(), 1798380000.0, 20815, face); ride_restart(g, 0, 5, 0); ride_go(g);
            for f in 0..60 * 400 { let gm = &mut *g; let t = f as f32 / 60.0; let r = &gm.r; let mut i = follow(&gm.c.m, r, &Style::plain());
                if who == 0 { i.pitch = 0.0; i.steer = (i.steer + 0.45 * (t * 1.7).sin()).clamp(-1.0, 1.0); if (t * 0.5).sin() > 0.55 && r.v.len() > 11.0 && !r.air { i.brake = 0.6; } } if who == 2 && (r.meter > 0.35 || r.boosting && r.meter > 0.02) { i.boost = 1.0; }
                ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost, 0, 9.0, 0.0, 0.0); ride_step(g, 1.0 / 60.0); ride_events(g); if (*g).r.finished { break; } }
            assert!((*g).r.finished); all.push((*g).st[43] as i32); ride_free(g); } *sum = all.iter().sum::<i32>() as f32 / 12.0; println!("{}: {all:?}, {sum:.1}", ["slow and wobbling", "clean, no boost", "clean, with boost"][who]); }
        assert!(mean[0] > 4.0 && mean[0] < 5.6 && mean[1] > 2.8 && mean[1] < 4.2 && mean[2] < 2.9, "{mean:?}");
    } }
    /// The place given at the end is the order over the line, whoever wins, and it does not change afterwards
    #[test]
    fn the_place_is_the_order_over_the_line() { unsafe {
        let w = world(); let mut seen = [0; 7]; for face in 0..12 { for pace in 0..3 { let g = ride_new(w.as_ptr(), 1798380000.0, 20814, face); ride_restart(g, 0, 5, 0); ride_go(g); let (mut over, mut mine, mut before) = (0, 0, 0.0);
            for _ in 0..60 * 400 { let gm = &mut *g; let mut i = follow(&gm.c.m, &gm.r, &Style::plain()); if pace == 0 { i.boost = 1.0; gm.r.meter = 1.0; } if pace == 2 && gm.r.v.len() > 13.0 { i.brake = 0.4; } if !gm.r.finished { before = gm.st[43]; }
                ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost, 0, 9.0, 0.0, 0.0); ride_step(g, 1.0 / 60.0); ride_events(g); let gm = &*g;
                if gm.r.finished && mine == 0 { mine = gm.st[43] as i32; let most = gm.rivals.iter().filter(|q| q.r.finished).count() as i32; assert!(mine > over && mine <= 1 + most, "face {face} pace {pace}: given {mine}, shown {before} on the way, {over} already over the line"); seen[mine as usize] += 1; } over = gm.rivals.iter().filter(|q| q.r.finished).count() as i32; if mine > 0 { assert_eq!(gm.st[43] as i32, mine, "changed after the finish"); if over == 5 { break; } } }
            let gm = &*g; println!("face {face} pace {pace}: {mine} of 6 in {:.0} s, others {:.0?}", gm.r.ended, gm.rivals.iter().map(|q| q.r.ended).collect::<Vec<_>>()); assert!(mine > 0); ride_free(g); } }
        println!("places {seen:?}"); assert!(seen[1] > 0 && seen[6] > 0);
    } }
    /// Company never counts: the same run, with and without them, comes out the same, and so does the race
    #[test]
    fn company_changes_nothing() { unsafe {
        let g = ride_new(world().as_ptr(), 1798380000.0, 20814, 8); let mut ends = vec![]; for with in [false, true] { ride_restart(g, 0, 5, 0); if with { ride_mate(g, 3.0, 1.0, 0.0, 1, 0, 0.0); for k in 1..4 { ride_pal(g, k, -2.0 * k as f32, 1.0, 0.0, k % 2, 0, 3.0, 2.0, 2.0, 4.0, 0.0, 0.5, 0.5, 0.0, k); } } ride_go(g); ride_auto(g); let mut place = 0.0; for _ in 0..60 * 240 { place = *ride_step(g, 1.0 / 60.0).add(43); if (*g).r.finished { break; } } assert_eq!(ride_mate_state(g).is_null(), !with); ends.push(((*g).r.t, (*g).r.score, place)); } assert_eq!(ends[0], ends[1]);
        // Sitting beside you, then back on their feet
        ride_restart(g, 0, 0, 1); ride_mate(g, 3.0, 1.0, 0.0, 0, 1, 0.0); ride_go(g); ride_sit(g, 0.0, 5.0, 0.0, 0.0); ride_mate_sit(g, 2.0, 5.0, 0.0, 0.5); for _ in 0..60 { ride_step(g, 1.0 / 60.0); } let q = ride_mate_state(g); assert!(*q == 2.0 && *q.add(1) == 5.0); ride_mate_stand(g, 2.0, 1.0); ride_step(g, 0.1); assert!((*g).mate.as_ref().unwrap().r.foot); ride_mate_off(g); assert!(ride_mate_state(g).is_null()); ride_free(g);
    } }
    /// Watched from the title: every trick landed, most of the lights, and never the same run twice in a row
    #[test]
    fn the_best_day_has_no_falls() { unsafe { let t0 = std::time::Instant::now();
        let many = std::env::var("PLACES").ok().and_then(|x| x.parse().ok()).unwrap_or(3); let (mut runs, mut falls, mut got, mut all, mut tricks, mut rough, mut ends) = (0, 0, 0, 0, 0, 0, 0); let mut kinds = std::collections::BTreeMap::new();
        for k in 0..many { let mut w = world(); w[0] = -70.0 + (k as f64 * 29.3 + 110.8) % 140.0; w[1] = (k as f64 * 77.7 + 105.8) % 360.0 - 180.0; for face in 0..12 { let g = ride_new(w.as_ptr(), 1798380000.0, 20814 + k, face); for seed in 0..3 { ride_restart(g, seed % 2, 0, 0); let said = ride_ace(g, seed + k * 3); ride_go(g); runs += 1; let mut airs = 0.0;
            for _ in 0..60 * 300 { ride_step(g, 1.0 / 60.0); let n = ride_events(g); if (*g).r.air { airs += 1.0 / 60.0; } for e in 0..n as usize { let o = &(&(*g).out)[e * 9..e * 9 + 9]; if o[0] == Kind::Trick as u8 as f32 { tricks += 1; rough += (o[5] < 0.5) as i32; *kinds.entry((o[1].abs() as i32, o[2] as i32)).or_insert(0) += 1; } if o[0] == Kind::Crash as u8 as f32 && std::env::var("WHY").is_ok() { let r = &(*g).r; println!("  place {k} location {face} seed {seed}: fell {} at {:.0} m, {:.0} km/h, {:?}", o[2], r.d(), o[1] * 3.6, (*g).ace); } } if (*g).r.finished { break; } }
            let q = &*g; assert_eq!(said as u32, q.r.falls, "it went differently from how it was tried out"); ends += q.r.finished as i32; falls += q.r.falls; got += q.got; all += q.c.count; if k == 0 { println!("location {face} run {seed}: {:.0} s, {} falls, {} of {} lights, {:.0} points, {airs:.0} s in the air, top {:.0} km/h", q.r.t, q.r.falls, q.got, q.c.count, q.r.score, q.r.top * 3.6); } } ride_free(g); } }
        println!("{runs} runs, {ends} finished, {falls} falls, {:.0}% of the lights, {tricks} tricks, {rough} rough, {:.0} ms to try out and ride one: {kinds:?}", 100.0 * got as f32 / all as f32, t0.elapsed().as_millis() as f32 / runs as f32); assert_eq!(ends, runs); assert!(falls * 100 < runs as u32 && got as usize * 100 > all * 80 && rough * 50 < tricks, "{falls} falls in {runs}");
    } }
    /// How many lights someone gets who rides to one side of the line
    #[test]
    fn riding_off_the_line_still_plays_the_tune() { unsafe {
        let w = world(); for off in [0.0f32, 2.0, 3.0, 4.0, 6.0] { let (mut got, mut all) = (0, 0); for face in [0, 5, 8, 10] { let g = ride_new(w.as_ptr(), 1798380000.0, 20814, face); ride_restart(g, 0, 0, 0); ride_go(g);
            for _ in 0..60 * 220 { let gm = &mut *g; let i = follow(&gm.c.m, &gm.r, &Style { lane: off, ..Style::plain() }); ride_input(g, i.steer, i.pitch, i.jump, i.brake, 0.0, 0, 9.0, 0.0, 0.0); ride_step(g, 1.0 / 60.0); ride_events(g); if (*g).r.finished { break; } } got += (*g).got; all += (*g).c.count; ride_free(g); }
            println!("{off} m to one side: {:.0}% of the lights", 100.0 * got as f32 / all as f32); if off == 0.0 { assert!(got as f32 > 0.6 * all as f32); } }
    } }
}
