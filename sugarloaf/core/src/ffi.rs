//! Plain C interface. The sound engine's own functions (`now_*`) are exported alongside.
use crate::course::*;
use crate::drive::*;
use crate::mate::*;
use crate::math::*;
use crate::mountain::*;
use crate::ride::*;
pub use now_core::ffi as now;
use now_core::score::theme;
use std::collections::HashMap;
use now_core::world::{Sense, World as World_};

const RIDER: usize = 71;
struct Rival { r: Rider, was: Rider, s: Style }
pub struct Game { c: Course, r: Rider, was: Rider, i: Input, left: f32, taken: Vec<u8>, next: usize, close: HashMap<(i32, i32), Vec<u16>>, streak: u32, got: u32, whole: u32, rivals: Vec<Rival>, going: bool, /// 0 the player, 1 along the day's line, 2 on their best day
    auto: u8, ace: Ace, ev: Vec<Event>, out: Vec<f32>, tile: Vec<Point>, list: Vec<f32>, st: [f32; RIDER], kit: u8, splits: usize, /// Being taken somewhere, sitting: the page says where
    seat: Option<(V3, f32)>, /// Those who have come along, and the way you have been
    mates: [Option<Mate>; 5], crumbs: Crumbs }

static mut WORLD: Option<&'static World> = None;
/// Room for mountain.bin, and then the reading of it. Once, before anything else.
#[no_mangle] pub extern "C" fn ride_room(n: usize) -> *mut u8 { let mut v = vec![0u8; n]; let p = v.as_mut_ptr(); std::mem::forget(v); p }
#[no_mangle] pub unsafe extern "C" fn ride_world(p: *mut u8, n: usize) { let b = Vec::from_raw_parts(p, n, n); WORLD = Some(Box::leak(Box::new(World::read(&b)))); }
/// How wooded each square is and how evergreen (`k` 0 to 2, near to far), or what kind of ground (3), as it is in mountain.bin
#[no_mangle] pub unsafe extern "C" fn ride_grid(k: i32) -> *const u8 { WORLD.unwrap().grid(k as usize).as_ptr() }

/// A run, as it is on a given day. `world` (see `now_world`) decides the tune.
#[no_mangle]
pub unsafe extern "C" fn ride_new(world: *const f64, unix: f64, day: i32, run: i32) -> *mut Game {
    let w = World_::from_slice(std::slice::from_raw_parts(world, now_core::world::FIELDS.len())); let s = Sense::new(&World_ { temp: f64::NAN, feels: f64::NAN, ..w }, (unix / 86400.0).floor() * 86400.0 + 43200.0);
    let m = WORLD.expect("ride_world comes first"); let c = Course::new(m, (run.max(0) as usize).min(m.runs.len() - 1), day as i64, &theme(&s)); let r = Rider::start(&c.m, 0.0, 0); let mut close: HashMap<(i32, i32), Vec<u16>> = HashMap::new(); for (k, n) in c.notes.iter().enumerate() { close.entry(square(n.p)).or_default().push(k as u16); }
    Box::into_raw(Box::new(Game { was: r.clone(), taken: vec![0; c.notes.len()], close, c, r, i: Input::default(), left: 0.0, next: 0, streak: 0, got: 0, whole: 0, rivals: vec![], going: false, auto: 0, ace: Ace::default(), ev: vec![], out: vec![], tile: vec![Point::default(); (N + 1) * (N + 1)], list: Vec::with_capacity(7 * MOST), st: [0.0; RIDER], kit: 0, splits: 0, seat: None, mates: Default::default(), crumbs: Crumbs::default() }))
}
const MOST: usize = 26000;
fn square(p: V3) -> (i32, i32) { ((p.x / 16.0).floor() as i32, (p.z / 16.0).floor() as i32) }
#[no_mangle] pub unsafe extern "C" fn ride_free(g: *mut Game) { drop(Box::from_raw(g)); }
/// To the top: 0 snowboard or 1 skis, how many rivals, and whether the ride goes on past the finish
#[no_mangle]
pub unsafe extern "C" fn ride_restart(g: *mut Game, kit: i32, rivals: i32, open: i32) {
    let g = &mut *g; g.kit = kit as u8; g.top(open != 0); let m = &g.c.m; let n = rivals.clamp(0, 5);
    g.rivals = (0..n).map(|k| { let side = if k % 2 == 0 { 1.0 } else { -1.0 } * (2.4 + 2.4 * (k / 2) as f32); let r = Rider::start(m, side, (k % 3 == 1) as u8); let s = Style { lane: side * 0.8, push: [0.05, 0.70, 0.37, -0.15, 0.53][k as usize], flair: [0.7, 0.15, 0.5, 0.6, 0.3][k as usize], seed: 31 + k as u32 * 7 }; Rival { was: r.clone(), r, s } }).collect();
}
/// Only the lights along the run itself, until the next restart: the rest are neither caught nor missed
#[no_mangle] pub unsafe extern "C" fn ride_only(g: *mut Game) { let g = &mut *g; for t in g.taken[g.c.count..].iter_mut() { *t = 2; } }
/// Let everyone go
#[no_mangle] pub unsafe extern "C" fn ride_go(g: *mut Game) { (*g).going = true; }
#[no_mangle] pub unsafe extern "C" fn ride_input(g: *mut Game, steer: f32, pitch: f32, jump: f32, brake: f32, boost: f32, grab: i32, beat: f32, view: f32, edge: f32) { (*g).auto = 0; (*g).i = Input { steer, pitch, jump, brake, boost, grab: grab as u8, beat, view, edge }; }
/// Let the rider follow the day's line by themself.
#[no_mangle] pub unsafe extern "C" fn ride_auto(g: *mut Game) { (*g).auto = 1; }
/// From the top, let them show what can be done with it. `seed` decides which tricks. The same input always gives the same run, so
/// a few are tried out first, unseen, and the one with no falls and the most lights is the one that gets ridden. Gives back how many falls it has.
#[no_mangle] pub unsafe extern "C" fn ride_ace(g: *mut Game, seed: i32) -> i32 {
    let g = &mut *g; g.rivals.clear(); let mut best: Option<(u32, u32, u32)> = None;
    for k in 0..8 { let s = (seed as u32).wrapping_mul(12).wrapping_add(k); g.top(false); g.going = true; g.auto = 2; g.ace = Ace::new(s); while !g.r.finished && g.r.t < 700.0 && g.r.falls <= best.map_or(9, |b| b.0) { g.tick(); g.ev.clear(); } let falls = if g.r.finished { g.r.falls } else { 99 }; if best.map_or(true, |b| falls < b.0 || falls == b.0 && g.got > b.1) { best = Some((falls, g.got, s)); } if k >= 1 && best.map_or(false, |b| b.0 == 0) { break; } }
    let (falls, _, s) = best.unwrap(); g.top(false); g.ace = Ace::new(s); g.auto = 2; falls as i32
}
#[no_mangle] pub unsafe extern "C" fn ride_recover(g: *mut Game) { let g = &mut *g; let Game { c, r, ev, .. } = g; r.recover(&c.m, ev); }
/// Sit somewhere, facing a way. Nothing moves the rider until they get up.
#[no_mangle] pub unsafe extern "C" fn ride_sit(g: *mut Game, x: f32, y: f32, z: f32, yaw: f32) { (*g).seat = Some((v3(x, y, z), yaw)); }
/// Stand up, on foot, on the ground at a point
#[no_mangle] pub unsafe extern "C" fn ride_stand(g: *mut Game, x: f32, z: f32) { let g = &mut *g; let Some((_, yaw)) = g.seat.take() else { return }; let r = &mut g.r; r.place(&g.c.m, x, z); r.yaw = yaw; r.fwd = v3(yaw.sin(), 0.0, -yaw.cos()); r.v = V3::default(); r.foot = true; r.skins = false; r.fit = 0.0; r.parked = false; r.air = false; g.was = r.clone(); }
/// Skis or board on, before being carried up
#[no_mangle] pub unsafe extern "C" fn ride_wear(g: *mut Game) { let r = &mut (*g).r; r.foot = false; r.skins = false; r.fit = 0.0; r.parked = false; r.skid = 0.0; r.v = V3::default(); }
/// Off the lift with them still on, gliding away from it
#[no_mangle] pub unsafe extern "C" fn ride_glide(g: *mut Game, x: f32, z: f32) { ride_stand(g, x, z); ride_wear(g); let g = &mut *g; let r = &mut g.r; let n = g.c.m.floor(r.p).1; r.fwd = r.fwd.flat(n).unit(); r.up = n; r.v = r.fwd * 3.0; g.was = r.clone(); }
/// Climbing skins on or off, standing still
#[no_mangle] pub unsafe extern "C" fn ride_skins(g: *mut Game, on: i32) { let g = &mut *g; if g.seat.is_none() { g.r.skin(on != 0); } }
/// Someone comes along: in which of five places, where, 0 snowboard or 1 skis, on foot or not, and how they ride (see `Way` in mate.rs)
#[no_mangle] pub unsafe extern "C" fn ride_mate(g: *mut Game, k: i32, x: f32, z: f32, yaw: f32, kit: i32, foot: i32, side: f32, ahead: f32, swing: f32, beat: f32, most: f32, flair: f32, hop: f32, tuck: f32, seed: i32) { let g = &mut *g; let k = k as usize; g.mates[k] = Some(Mate::new(&g.c.m, k, kit as u8, x, z, yaw, foot != 0, Way { side, ahead, swing, beat: beat.max(0.5), most, flair, hop, tuck, seed: seed as u32 })); }
/// They ride off by themself, or are gone
#[no_mangle] pub unsafe extern "C" fn ride_mate_away(g: *mut Game, k: i32) { if let Some(q) = &mut (*g).mates[k as usize] { q.seat = None; q.away = true; } }
#[no_mangle] pub unsafe extern "C" fn ride_mate_off(g: *mut Game, k: i32) { (*g).mates[k as usize] = None; }
#[no_mangle] pub unsafe extern "C" fn ride_mate_sit(g: *mut Game, k: i32, x: f32, y: f32, z: f32, yaw: f32) { if let Some(q) = &mut (*g).mates[k as usize] { q.seat = Some((v3(x, y, z), yaw)); q.r.p = v3(x, y, z); q.was.p = q.r.p; } }
#[no_mangle] pub unsafe extern "C" fn ride_mate_stand(g: *mut Game, k: i32, x: f32, z: f32) { let g = &mut *g; if let Some(q) = &mut g.mates[k as usize] { q.stand(&g.c.m, x, z); } }
/// Described as the player is, or nothing if there is nobody there
#[no_mangle] pub unsafe extern "C" fn ride_mate_state(g: *mut Game, k: i32) -> *const f32 { let g = &mut *g; let t = if g.going && g.mates[k as usize].as_ref().map_or(false, |q| q.seat.is_none()) { g.left / DT } else { 1.0 }; let Some(q) = &g.mates[k as usize] else { return std::ptr::null() }; g.list.clear(); g.list.resize(RIDER, 0.0); tell(&mut g.list, &q.was, &q.r, t, &g.c.m); g.list.as_ptr() }
/// Every light back, and the finish ahead again, without moving the rider
#[no_mangle] pub unsafe extern "C" fn ride_renew(g: *mut Game) { let g = &mut *g; g.taken.fill(0); g.next = 0; g.streak = 0; g.got = 0; g.whole = 0; g.splits = 0; g.r.renew(); g.was = g.r.clone(); }
/// Today's snow and wind (see `Pack`), for riding freely
#[no_mangle] pub unsafe extern "C" fn ride_pack(g: *mut Game, fresh: f32, since: f32, hard: f32, wet: f32, blown: f32, wx: f32, wz: f32) { (*g).c.m.pack.set(Pack { fresh, since, hard, wet, blown, wind: (wx, wz) }); }
/// Metres of loose snow at a point
#[no_mangle] pub unsafe extern "C" fn ride_deep(g: *mut Game, x: f32, z: f32) -> f32 { let m = &(*g).c.m; m.deep(x, z, m.nearest(x, z).out) }
/// Fill some of the boost
#[no_mangle] pub unsafe extern "C" fn ride_treat(g: *mut Game, much: f32) { let r = &mut (*g).r; r.meter = (r.meter + much).clamp(0.0, 1.0); }

fn tell(st: &mut [f32], a: &Rider, b: &Rider, t: f32, m: &Mountain) {
    let (p, f, u) = (a.p.lerp(b.p, t), if a.fwd.dot(b.fwd) < 0.0 { b.fwd } else { a.fwd.lerp(b.fwd, t).unit() }, a.up.lerp(b.up, t).unit()); let flip = if (a.flip - b.flip).abs() > 1.0 { b.flip } else { a.flip + (b.flip - a.flip) * t };
    let s = [p.x, p.y, p.z, f.x, f.y, f.z, u.x, u.y, u.z, b.v.x, b.v.y, b.v.z, b.lean, b.crouch, b.air as u8 as f32, b.air_time, b.spin, b.slip, b.load, b.landed, b.finished as u8 as f32, b.turned, a.along + (b.along - a.along) * t, p.y - m.height(p.x, p.z),
        flip, b.grab as f32, (b.rail >= 0) as u8 as f32, b.down, b.meter, b.boosting as u8 as f32, b.score, b.chain as f32, b.chain_left, b.kit as f32, b.t, b.top, b.best, b.falls as f32, m.snow(p.x, p.z), b.eta];
    st[..s.len()].copy_from_slice(&s); st[44..48].copy_from_slice(&[b.rise, b.calm, b.wet, b.fell]); st[48..57].copy_from_slice(&[b.tuck, b.skid, b.wind.0, b.wind.1, b.parked as u8 as f32, b.foot as u8 as f32, a.gait + (b.gait - a.gait) * t, b.hold, b.aim as f32]); st[59] = b.off_run; st[61] = b.skins as u8 as f32; st[62] = b.fit; st[63] = b.cross.signum(); st[64] = b.skate; st[65] = a.stride + (b.stride - a.stride) * t; st[66..70].copy_from_slice(&[b.deep, b.float, b.bumpy, b.rhythm]); st[70] = b.switch as u8 as f32;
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
    fn top(&mut self, open: bool) { let g = self; g.seat = None; g.r = Rider::start(&g.c.m, 0.0, g.kit); g.r.open = open; g.was = g.r.clone(); g.left = 0.0; g.taken.fill(0); g.next = 0; g.streak = 0; g.got = 0; g.whole = 0; g.ev.clear(); g.out.clear(); g.going = false; g.splits = 0; g.mates = Default::default(); g.crumbs.clear(); }
    fn tick(&mut self) { self.turn(); if self.going { self.along(); } }
    /// Those with you, who can only follow: nothing here changes how you ride
    fn along(&mut self) { if self.mates.iter().all(|q| q.is_none()) { return; } if self.seat.is_none() { self.crumbs.note(&self.r); } for k in 0..self.mates.len() { let Some(mut q) = self.mates[k].take() else { continue }; let mut o = vec![(self.r.p, self.r.v)]; o.extend(self.mates.iter().flatten().filter(|q| q.seat.is_none()).map(|q| (q.r.p, q.r.v))); q.tick(&self.c.m, &self.r, &o, &self.crumbs, self.seat.is_some(), self.i.view); self.mates[k] = Some(q); } }
    fn turn(&mut self) {
        let Game { c, r, was, i, rivals, ev, taken, .. } = self; let m = &c.m; *was = r.clone(); if !self.going { return; }
        if let Some((p, yaw)) = self.seat { r.place(m, p.x, p.z); r.p = p; r.v = V3::default(); r.yaw = yaw; r.fwd = v3(yaw.sin(), 0.0, -yaw.cos()); r.up = UP; r.skins = false; r.switch = false; r.t += DT; return Self::others(m, r, rivals); }
        let inp = if self.auto == 2 && !r.finished { let d = r.d(); while self.next < c.count && c.notes[self.next].d < d + 2.0 { self.next += 1; } let on = (self.next < c.count).then(|| c.notes[self.next].off); self.ace.ride(m, r, on) } else if self.auto > 0 || r.finished { let mut a = follow(m, r, &Style::plain()); if r.finished { a.brake = 0.5; } a } else { *i }; r.step(m, inp, ev);
        if self.auto == 1 && !r.finished { return Self::others(m, r, rivals); }
        // Lights along the way: touch one and it sounds. One is missed once it is behind and was near enough to have been meant.
        let d = r.d(); let body = r.p + r.up * 0.9; let (a, b) = square(r.p); let per = c.notes.iter().take(64).map(|n| n.tone as usize + 1).max().unwrap_or(1); let sp = r.v.x.hypot(r.v.z).max(0.1);
        for j in b - 1..=b + 1 { for i in a - 1..=a + 1 { let Some(v) = self.close.get(&(i, j)) else { continue }; for &k in v { let n = &c.notes[k as usize]; let k = k as usize; if taken[k] != 0 { continue; } let q = n.p - body;
            if caught(q, r.v) {
                taken[k] = 1; self.streak += 1; self.got += 1; r.meter = (r.meter + 0.012).min(1.0); let pts = 20.0 * (1 + self.streak / 8).min(5) as f32; r.score += pts;
                ev.push((Kind::Note, [k as f32, n.tone as f32, self.streak as f32, ((q.z * r.v.x - q.x * r.v.z) / sp * 0.4).clamp(-1.0, 1.0), pts, 0.0, 0.0, 0.0]));
                if n.tone as usize + 1 == per && k + 1 >= per && taken[k + 1 - per..=k].iter().all(|t| *t == 1) { self.whole += 1; r.score += 500.0; r.meter = (r.meter + 0.12).min(1.0); ev.push((Kind::Phrase, [500.0, self.whole as f32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
            } else if sp > 2.0 { let on = (q.x * r.v.x + q.z * r.v.z) / sp; if on < -3.5 && on > -9.0 && (q.x * r.v.z - q.z * r.v.x).abs() / sp < 14.0 { taken[k] = 2; if self.streak > 2 { ev.push((Kind::Missed, [self.streak as f32, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); } self.streak = 0; } }
        } } }
        let q = ((d / m.len) * 4.0) as usize; if q > self.splits && q < 4 { self.splits = q; ev.push((Kind::Split, [q as f32, r.t, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0])); }
        Self::others(m, r, rivals);
    }
    fn others(m: &Mountain, me: &mut Rider, rivals: &mut [Rival]) {
        let mut quiet = vec![];
        for k in 0..rivals.len() {
            let ahead: Vec<V3> = rivals.iter().map(|q| q.r.p).collect(); let q = &mut rivals[k]; q.was = q.r.clone(); let mut i = follow(m, &q.r, &q.s); let lead = q.r.d() - me.d();
            // A race is better close. Those behind push; those ahead of you stand up out of their crouch, then slow. How soon depends on who it is, so the last of them stay near someone slow while the first ride away.
            let want = q.s.push + (-lead / 160.0).clamp(-0.6, 0.6); if q.r.finished { i.brake = 0.5; } else if want > 0.75 { i.boost = 1.0; q.r.meter = q.r.meter.max(0.2); } else if !q.r.air { if want < 0.30 { i.pitch = 0.0; } i.brake = (0.15 - want).clamp(0.0, 0.38); }
            for p in &ahead { let g = v3(p.x - q.r.p.x, 0.0, p.z - q.r.p.z); let l = g.len(); if l > 0.01 && l < 5.0 && g.dot(q.r.v) > 0.0 && !q.r.air { i.steer = (i.steer - (g.z * q.r.v.x - g.x * q.r.v.z).signum() * 0.35 * (1.0 - l / 5.0)).clamp(-1.0, 1.0); } }
            q.r.step(m, i, &mut quiet); quiet.clear();
            // Shoulders
            let g = v3(q.r.p.x - me.p.x, 0.0, q.r.p.z - me.p.z); let l = g.len(); if l < 0.95 && l > 0.01 && (q.r.p.y - me.p.y).abs() < 1.2 && me.down <= 0.0 && q.r.down <= 0.0 { let n = g * (1.0 / l); let push = (0.95 - l) * 0.5; q.r.p += n * push; me.p = me.p - n * push; let rel = (q.r.v - me.v).dot(n); if rel < 0.0 { q.r.v = q.r.v - n * (rel * 0.6); me.v += n * (rel * 0.6); } }
        }
    }
}
/// Advance by some seconds and describe the player. See `STATE` in web/src/core.js.
#[no_mangle]
pub unsafe extern "C" fn ride_step(g: *mut Game, secs: f32) -> *const f32 { let g = &mut *g; g.left = (g.left + secs).min(0.12); while g.left >= DT { g.tick(); g.left -= DT; } if let (Some((p, _)), true) = (g.seat, g.going) { g.r.p = p; g.was.p = p; } /* carried: exactly where the page has put them, not between two ticks */ let t = if g.going { g.left / DT } else { 1.0 }; let Game { st, was, r, c, .. } = g; tell(st, was, r, t, &c.m); st[40] = g.got as f32; st[41] = g.streak as f32; st[42] = g.whole as f32; let q = c.m.w.nearest(r.p.x, r.p.z); st[57] = q.lane as f32 - 1.0; st[58] = q.out; st[60] = q.d; st[43] = 1.0 + g.rivals.iter().filter(|q| if q.r.finished || g.r.finished { q.r.ended < g.r.ended } else { q.r.d() > g.r.d() }).count() as f32; g.st.as_ptr() }
#[no_mangle] pub unsafe extern "C" fn ride_rival(g: *mut Game, k: i32) -> *const f32 { let g = &mut *g; let t = if g.going { g.left / DT } else { 1.0 }; let q = &g.rivals[k as usize]; g.list.clear(); g.list.resize(RIDER, 0.0); tell(&mut g.list, &q.was, &q.r, t, &g.c.m); g.list.as_ptr() }
/// What happened since the last call: nine numbers each
#[no_mangle] pub unsafe extern "C" fn ride_events(g: *mut Game) -> i32 { let g = &mut *g; g.out.clear(); for (k, a) in g.ev.drain(..) { g.out.push(k as u8 as f32); g.out.extend(a); } (g.out.len() / 9) as i32 }
#[no_mangle] pub unsafe extern "C" fn ride_out(g: *mut Game) -> *const f32 { (*g).out.as_ptr() }
/// The way down from a trail, from one lift to another: across, back and half the width every four metres. Gives back how many; they are in `ride_list`.
#[no_mangle] pub unsafe extern "C" fn ride_line(g: *mut Game, i: i32) -> i32 { let g = &mut *g; let l = &g.c.m.w.runs[i as usize]; g.list.clear(); g.list.extend(l.iter().flatten()); l.len() as i32 }
/// Metres of room at a place before a tree, a wall or anything built to ride on
#[no_mangle] pub unsafe extern "C" fn ride_room_at(g: *mut Game, x: f32, z: f32) -> f32 { let m = &(*g).c.m; let p = v3(x, m.height(x, z), z); let t = m.obstacle(p).map_or(9.0, |o| o.0); let w = m.wall(p).map_or(9.0, |o| o.0); t.min(w).min(if m.near_feature(p, 3.0) { 0.0 } else { 9.0 }).min(m.edge(x, z) - 20.0) }
#[no_mangle] pub unsafe extern "C" fn ride_height(g: *mut Game, x: f32, z: f32) -> f32 { (*g).c.m.height(x, z) }
/// A point on a trail (0 is the run, then every trail in order), `u` metres right of its middle: x, y, z, the way it goes in x and z, half width, and the day's line in x and z
#[no_mangle] pub unsafe extern "C" fn ride_spot(g: *mut Game, lane: i32, d: f32, u: f32) -> *const f32 { let g = &mut *g; let l = &g.c.m.lanes[lane as usize]; let (p, w, h, q) = (l.side(d, u), l.way(d), l.at(d)[2], l.spot(d)); g.list.clear(); g.list.extend([p.x, g.c.m.height(p.x, p.z), p.z, w.x, w.z, h, q.x, q.z]); g.list.as_ptr() }
/// Which trail is nearest (as above), metres along it, metres right of its middle, metres outside it
#[no_mangle] pub unsafe extern "C" fn ride_near(g: *mut Game, x: f32, z: f32) -> *const f32 { let g = &mut *g; let q = g.c.m.nearest(x, z); g.list.clear(); g.list.extend([q.lane as f32, q.d, q.u, q.out]); g.list.as_ptr() }
/// Facts for the menus. See `INFO` in web/src/core.js.
#[no_mangle] pub unsafe extern "C" fn ride_info(g: *mut Game) -> *const f32 { let g = &mut *g; let m = &g.c.m; let (a, b) = (m.path(0.0, 0), m.path(m.len, 0)); let v = [m.len, m.height(a.x, a.z) - m.height(b.x, b.z), g.c.par, g.c.points, g.c.count as f32, m.kickers.len() as f32, m.rails.len() as f32, g.c.notes.iter().map(|n| n.tone as usize + 1).max().unwrap_or(0) as f32, m.lanes.len() as f32, m.things.len() as f32, g.c.notes.len() as f32]; g.list.clear(); g.list.extend(v); g.list.as_ptr() }
/// Seven numbers a ramp, then seven a rail
#[no_mangle] pub unsafe extern "C" fn ride_built(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); for k in &g.c.m.kickers { g.list.extend([k.x, k.z, k.dx, k.dz, k.len, k.h, k.w]); } for r in &g.c.m.rails { g.list.extend([r.a.x, r.a.y, r.a.z, r.b.x, r.b.y, r.b.z, r.log as u8 as f32]); } g.list.as_ptr() }
#[no_mangle] pub unsafe extern "C" fn ride_snow(g: *mut Game, x: f32, z: f32) -> f32 { (*g).c.m.snow(x, z) }
/// Twelve numbers for each thing standing on the mountain
#[no_mangle] pub unsafe extern "C" fn ride_things(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); for t in &g.c.m.things { g.list.extend([t.kind as u8 as f32, t.x, t.y, t.z, t.dx, t.dz, t.w, t.l, t.h, t.tilt, t.v, t.top as u8 as f32]); } g.list.as_ptr() }
/// Seven numbers a note: place, tone, taken, which note, lane
#[no_mangle] pub unsafe extern "C" fn ride_notes(g: *mut Game) -> *const f32 { let g = &mut *g; g.list.clear(); for n in &g.c.notes { g.list.extend([n.p.x, n.p.y, n.p.z, n.tone as f32, g.taken[n.id as usize] as f32, n.id as f32, n.lane as f32]); } g.list.as_ptr() }
/// 33 by 33 points of ten numbers, in the order of `Point` in mountain.rs
#[no_mangle] pub unsafe extern "C" fn ride_tile(g: *mut Game, x: f32, z: f32, size: f32, sx: f32, sy: f32, sz: f32) -> *const f32 { let g = &mut *g; g.c.m.tile(x, z, size, v3(sx, sy, sz), &mut g.tile); g.tile.as_ptr() as *const f32 }
/// Trees and rocks within `r` metres: x, y, z, height, variation, kind, snow
#[no_mangle]
pub unsafe extern "C" fn ride_trees(g: *mut Game, x: f32, z: f32, r: f32) -> i32 { ride_trees_rows(g, x, z, r, 0, i32::MAX) }
/// Gets trees ready to be listed, a few blocks at a time. 0 when all of them are.
#[no_mangle] pub unsafe extern "C" fn ride_sow(g: *mut Game, x: f32, z: f32, r: f32, most: i32) -> i32 { (*g).c.m.sow(x, z, r, most) }
/// The same, a few rows at a time: `many` of them, from row `from`. There are twice `r / TREE`, whole, and one.
#[no_mangle]
pub unsafe extern "C" fn ride_trees_rows(g: *mut Game, x: f32, z: f32, r: f32, from: i32, many: i32) -> i32 {
    let g = &mut *g; g.list.clear(); let (a, b, k) = ((x / TREE) as i32, (z / TREE) as i32, (r / TREE) as i32);
    for j in b - k + from..=(b - k + from).saturating_add(many - 1).min(b + k) { for i in a - k..=a + k { if g.list.len() >= 7 * MOST { break; } let (cx, cz) = ((i as f32 + 0.5) * TREE - x, (j as f32 + 0.5) * TREE - z); if cx * cx + cz * cz > r * r { continue; } if let Some(t) = g.c.m.tree(i, j) { g.list.extend([t.x, g.c.m.height(t.x, t.z) - if t.kind >= 2 { 0.1 } else { 0.25 }, t.z, t.h, cell(i, j, 77), t.kind as f32, g.c.m.snow(t.x, t.z)]); } } }
    (g.list.len() / 7) as i32
}
#[no_mangle] pub unsafe extern "C" fn ride_list(g: *mut Game) -> *const f32 { (*g).list.as_ptr() }

/// Mercury, Venus, Mars, Jupiter, Saturn, then the Moon: height and direction in degrees each. Then how lit the Moon is, and the angle the stars have turned through at Greenwich.
#[no_mangle] pub unsafe extern "C" fn ride_sky(world: *const f64, unix: f64) -> *const f32 { let w = World_::from_slice(std::slice::from_raw_parts(world, now_core::world::FIELDS.len())); let s = now_core::sky::sky(unix, w.lat, w.lon); static mut OUT: [f32; 14] = [0.0; 14]; let mut o = [0.0; 14]; for (k, b) in s.planets[..5].iter().chain([&s.moon]).enumerate() { o[k * 2] = b.alt as f32; o[k * 2 + 1] = b.az as f32; } o[12] = s.moon_lit as f32; o[13] = (280.46061837 + 360.98564736629 * (unix / 86400.0 + 2440587.5 - 2451545.0)).rem_euclid(360.0) as f32; OUT = o; std::ptr::addr_of!(OUT) as *const f32 }

#[no_mangle] pub unsafe extern "C" fn ride_kit(g: *mut Game, kit: i32) { (*g).kit = kit as u8; (*g).r.kit = kit as u8; (*g).r.switch = false; }

/// The riding half of the sound, for the audio thread
#[no_mangle] pub extern "C" fn drive_new(sr: f32) -> *mut Drive { Box::into_raw(Box::new(Drive::new(sr))) }
/// Twelve numbers, in the order of `Ride`
#[no_mangle] pub unsafe extern "C" fn drive_want(d: *mut Drive) -> *mut f32 { &mut (*d).want as *mut Ride as *mut f32 }
#[no_mangle] pub unsafe extern "C" fn drive_event(d: *mut Drive, n: *mut now::Now, kind: i32, a: f32, b: f32, c: f32) { if let Some(e) = &(*n).e { (*d).event(e, kind, a, b, c); } }
/// Which area's tune the music plays from now on, and the rating that colours it, 0 green to 3 double black (see tunes.rs)
#[no_mangle] pub unsafe extern "C" fn drive_area(d: *mut Drive, n: *mut now::Now, area: i32, rate: i32) { let d = &mut *d; d.area = area.clamp(0, crate::tunes::AREAS as i32 - 1) as u8; d.rate = rate.clamp(0, 3) as u8; if let Some(e) = &mut (*n).e { d.give(e); } }
/// In place of `now_render`
#[no_mangle] pub unsafe extern "C" fn drive_render(d: *mut Drive, n: *mut now::Now) { let n = &mut *n; if let Some(e) = &mut n.e { (*d).render(e, &mut n.l, &mut n.r); } else { n.l.fill(0.0); n.r.fill(0.0); } }
/// Seconds into the beat, and how long a beat is
#[no_mangle] pub unsafe extern "C" fn drive_beat(n: *mut now::Now) -> f64 { (*n).e.as_ref().map_or(-1.0, |e| (e.now - e.comp.ch.idx as f64 * now_core::score::CHAPTER).rem_euclid(e.comp.ch.beat)) }

#[cfg(test)]
mod tests {
    use super::*;
    fn world() -> Vec<f64> { unsafe { WORLD = Some(crate::mountain::tests::world()); } let mut w = vec![f64::NAN; now_core::world::FIELDS.len()]; w[0] = 45.03; w[1] = -70.31; w }
    const RUNS: [i32; 8] = [0, 24, 32, 72, 75, 84, 104, 132];
    unsafe fn make(run: i32) -> *mut Game { ride_new(world().as_ptr(), 1798380000.0, 20814, run) }
    #[test]
    fn lights_come_to_you_but_not_from_across_the_slope() { let v = v3(0.0, 0.0, -22.0); assert!(caught(v3(1.0, 0.5, -1.0), v) && caught(v3(4.0, 0.5, -0.5), v)); assert!(!caught(v3(4.0, 0.5, -8.0), v), "still ahead"); assert!(!caught(v3(5.0, 0.0, 0.0), v), "too far"); }
    #[test]
    fn a_timed_run_has_no_lights_off_the_way_down() { unsafe { let g = make(32); let gm = &mut *g; let (at, n) = { let n = gm.c.notes[gm.c.count..].iter().find(|n| { let a = gm.c.m.along(n.p.x, n.p.z, None); a.out > 12.0 && a.out < 120.0 }).expect("one on another trail"); (n.p, n.id as usize) };
        let mut pass = |only: bool| { ride_restart(g, 0, 0, 0); if only { ride_only(g); } ride_go(g); let gm = &mut *g; gm.r.place(&gm.c.m, at.x, at.z); gm.tick(); (gm.taken[n], gm.got, gm.taken[..gm.c.count].iter().all(|t| *t == 0)) };
        assert_eq!(pass(false).0, 1); assert_eq!(pass(true), (2, 0, true)); assert_eq!(pass(false).0, 1, "back after a restart"); ride_free(g); } }
    #[test]
    fn a_whole_race_runs() { unsafe { for run in RUNS { let g = make(run); ride_restart(g, 0, 5, 0); ride_go(g); let mut ahead = 0; let mut over = 0;
        for _ in 0..60 * 600 { let gm = &mut *g; let mut i = follow(&gm.c.m, &gm.r, &Style::plain()); if gm.r.meter > 0.3 { i.boost = 1.0; } ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost, 0, 9.0, 0.0, 0.0); ride_step(g, 1.0 / 60.0); ride_events(g); if (*g).r.finished { ahead = (*g).st[43] as i32; over = (*g).rivals.iter().filter(|q| q.r.finished).count() as i32; break; } }
        let gm = &*g; println!("run {run}: {:.0} s, {} of {} notes, {} whole, score {:.0}, falls {}, place {ahead}, rivals {:?} m", gm.r.t, gm.got, gm.c.count, gm.whole, gm.r.score, gm.r.falls, gm.rivals.iter().map(|q| (q.r.d() - gm.r.d()) as i32).collect::<Vec<_>>()); assert!(gm.r.finished && ahead == over + 1 && gm.got as usize * 10 > gm.c.count * 7); ride_free(g); } } }
    /// Watched from the title: every trick landed and most of the lights
    #[test]
    fn the_best_day_has_no_falls() { unsafe { let (mut falls, mut got, mut all, mut tricks) = (0, 0, 0, 0); let t0 = std::time::Instant::now(); for run in RUNS.iter().copied().chain([67, 47, 75]) { let g = make(run); for seed in 0..2 { ride_restart(g, seed, 0, 0); ride_ace(g, seed); ride_go(g); let mut mine = 0; for _ in 0..60 * 600 { ride_step(g, 1.0 / 60.0); let n = ride_events(g); for e in 0..n as usize { if (&(*g).out)[e * 9] == Kind::Trick as u8 as f32 { mine += 1; } } if (*g).r.finished { break; } } let q = &*g; assert!(q.r.finished); falls += q.r.falls; got += q.got; all += q.c.count; tricks += mine; println!("run {run}: {:.0} s, {} falls, {} of {} lights, {mine} tricks", q.r.t, q.r.falls, q.got, q.c.count); } ride_free(g); } println!("{:.0} ms each", t0.elapsed().as_millis() as f32 / 22.0); assert!(falls < 3 && got as usize * 100 > all * 80 && tricks > 6, "{falls} {got}/{all} {tricks}"); } }
    /// Free to leave the run for another trail: its own lights sound, nothing pulls you back
    #[test]
    fn any_trail_can_be_ridden_from_any_run() { unsafe { let g = make(24); let m = &(*g).c.m; let lane = 1 + 83; let l = &m.lanes[lane]; ride_restart(g, 0, 0, 1); ride_go(g); let p = l.spot(4.0); ride_sit(g, p.x, m.height(p.x, p.z), p.z, 0.0); ride_step(g, 0.05); ride_stand(g, p.x, p.z); let w = l.toward(6.0); (*g).r.foot = false; (*g).r.yaw = w.x.atan2(-w.z); (*g).r.v = w * 6.0; let mut far = 0f32; let mut on = 0;
        for k in 0..60 * 60 { let gm = &*g; let r = &gm.r; let q = l.project(r.p.x, r.p.z, 0, l.t.len()); far = far.max(q.1); if q.1 > l.len() - 20.0 { break; } let to = l.spot(q.1 + 9.0 + r.v.len() * 0.5); let a = (to.x - r.p.x).atan2(r.p.z - to.z) - r.yaw; let a = (a + std::f32::consts::PI).rem_euclid(std::f32::consts::TAU) - std::f32::consts::PI; ride_input(g, (a * 2.4).clamp(-1.0, 1.0), if r.v.len() > 15.0 { 0.0 } else { -0.5 }, 0.0, 0.0, 0.0, 0, 9.0, 0.0, 0.0); ride_step(g, 1.0 / 60.0); ride_events(g); if (*g).st[57] as usize + 1 == lane { on += 1; } if k == 60 * 60 - 1 { break; } }
        println!("{far:.0} of {:.0} m, {} lights, {} falls, {on} frames on it", l.len(), (*g).got, (*g).r.falls); assert!(far > l.len() * 0.9 && (*g).got > 4 && on > 200); ride_free(g); } }
    #[test]
    fn off_a_lift_you_glide_with_your_gear_on() { unsafe { for kit in [0, 1] { let g = make(24); ride_restart(g, kit, 0, 1); ride_go(g); let m = &(*g).c.m; let p = m.lanes[1].spot(4.0); let (x, z) = (p.x, p.z); let y = m.height(x, z); (*g).r.foot = true; ride_wear(g); ride_sit(g, x, y + 5.0, z, 0.0); ride_step(g, 0.1); assert!(!(*g).r.foot);
        ride_sit(g, x, y, z, 0.0); ride_glide(g, x, z); assert!(!(*g).r.foot && !(*g).r.parked && ((*g).r.v.len() - 3.0).abs() < 0.01); ride_step(g, 0.1); assert!((*g).r.v.len() > 1.0 && (*g).seat.is_none()); ride_input(g, 0.0, 0.0, 0.0, 1.0, 0.0, 0, 0.0, 0.0, 0.0); let mut n = 0; while !(*g).r.parked && n < 80 { ride_step(g, 0.1); n += 1; } assert!((*g).r.parked && !(*g).r.foot, "stops with them on"); } } }
    #[test]
    fn places_to_sit_can_be_walked_to() { unsafe { let (mut all, mut got, mut none) = (0, 0, 0); for run in RUNS { let g = make(run); ride_restart(g, 0, 0, 1); ride_go(g); let seats: Vec<(f32, f32)> = (*g).c.m.things.iter().filter(|t| t.kind == Kit::Seat).map(|t| (t.x, t.z)).collect(); none += seats.is_empty() as i32;
        for (x, z) in seats { let m = &(*g).c.m; let q = m.nearest(x, z); let l = &m.lanes[q.lane]; let from = l.side(q.d.clamp(0.0, l.len()), q.u.clamp(-l.at(q.d)[2] + 1.0, l.at(q.d)[2] - 1.0)); ride_sit(g, from.x, 0.0, from.z, 0.0); ride_stand(g, from.x, from.z); all += 1; let mut near = 1e9f32; for _ in 0..60 * 60 { let p = (*g).r.p; let (dx, dz) = (x - p.x, z - p.z); near = near.min(dx.hypot(dz)); if near < 1.3 { break; } ride_input(g, 0.0, -1.0, 0.0, 0.0, 0.0, 0, 9.0, dx.atan2(-dz), 0.0); ride_step(g, 1.0 / 60.0); ride_events(g); } if near < 1.3 { got += 1; } else { println!("run {run}: {near:.1} m short"); } } ride_free(g); }
        println!("reached {got} of {all}, {none} runs with none"); assert!(none == 0 && got * 10 > all * 7); } }
    #[test]
    fn trees_by_rows_are_the_same_trees() { unsafe { let g = make(32); let mut sown = 0; loop { let n = ride_sow(g, 300.0, -1500.0, 260.0, 4); assert!(n <= 4); sown += n; if n == 0 { break; } } assert!(sown > 80); let n = ride_trees(g, 300.0, -1500.0, 260.0) as usize * 7; assert_eq!(ride_sow(g, 300.0, -1500.0, 260.0, 4), 0); let all = std::slice::from_raw_parts(ride_list(g), n).to_vec(); let (mut got, mut j) = (vec![], 0); while j < (260.0 / TREE) as i32 * 2 + 1 { let n = ride_trees_rows(g, 300.0, -1500.0, 260.0, j, 8) as usize * 7; got.extend_from_slice(std::slice::from_raw_parts(ride_list(g), n)); j += 8; } assert!(n > 3500 && got == all); ride_free(g); } }
    #[test]
    fn trees_are_quick_enough() { unsafe { let g = make(32); let t = std::time::Instant::now(); let n = ride_trees(g, 300.0, -1500.0, 260.0); println!("{n} trees in {:.1} ms, again in", t.elapsed().as_secs_f32() * 1e3); let t = std::time::Instant::now(); ride_trees(g, 330.0, -1500.0, 260.0); println!("{:.1} ms", t.elapsed().as_secs_f32() * 1e3); let t = std::time::Instant::now(); for k in 0..100 { ride_tile(g, k as f32 * 32.0 - 500.0, -1500.0, 32.0, 0.3, 0.5, 0.3); } println!("tile {:.2} ms", t.elapsed().as_secs_f32() * 10.0); assert!(n > 500); ride_free(g); } }
}
