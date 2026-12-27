//! Plain C interface. The sound engine's own functions (`now_*`) are exported alongside.
use crate::math::*;
use crate::mountain::*;
use crate::ride::*;
pub use now_core::ffi as now;

pub struct Game { m: Mountain, r: Rider, was: Rider, i: Input, left: f32, tile: Vec<Point>, list: Vec<f32>, st: [f32; 32] }

#[no_mangle]
pub extern "C" fn ride_new(lat: f64, lon: f64) -> *mut Game {
    let m = Mountain::at(lat, lon); let r = Rider::start(&m);
    Box::into_raw(Box::new(Game { was: r.clone(), m, r, i: Input::default(), left: 0.0, tile: vec![Point::default(); (N + 1) * (N + 1)], list: Vec::with_capacity(5 * 6000), st: [0.0; 32] }))
}
#[no_mangle] pub unsafe extern "C" fn ride_free(g: *mut Game) { drop(Box::from_raw(g)); }
#[no_mangle] pub unsafe extern "C" fn ride_restart(g: *mut Game) { let g = &mut *g; g.r = Rider::start(&g.m); g.was = g.r.clone(); g.left = 0.0; }
#[no_mangle] pub unsafe extern "C" fn ride_input(g: *mut Game, steer: f32, pitch: f32, jump: f32, brake: f32, boost: f32) { (*g).i = Input { steer, pitch, jump, brake, boost }; }
/// Let the rider follow the natural line by themself.
#[no_mangle] pub unsafe extern "C" fn ride_auto(g: *mut Game) { let g = &mut *g; g.i = follow(&g.m, &g.r); }
/// Advance by some seconds. Position, forward, up, velocity, then lean, crouch, air, air time, spin, slip, load, landed, finished, turned, distance, height above ground.
#[no_mangle]
pub unsafe extern "C" fn ride_step(g: *mut Game, secs: f32) -> *const f32 {
    let g = &mut *g; g.left = (g.left + secs).min(0.12);
    while g.left >= DT { g.was = g.r.clone(); g.r.step(&g.m, g.i); g.left -= DT; }
    let (a, b, t) = (&g.was, &g.r, g.left / DT); let (p, f, u) = (a.p.lerp(b.p, t), if a.fwd.dot(b.fwd) < 0.0 { b.fwd } else { a.fwd.lerp(b.fwd, t).unit() }, a.up.lerp(b.up, t).unit());
    let s = [p.x, p.y, p.z, f.x, f.y, f.z, u.x, u.y, u.z, b.v.x, b.v.y, b.v.z, b.lean, b.crouch, b.air as u8 as f32, b.air_time, b.spin, b.slip, b.load, b.landed, b.finished as u8 as f32, b.turned, -p.z, p.y - g.m.height(p.x, p.z)];
    g.st[..s.len()].copy_from_slice(&s); g.st.as_ptr()
}
#[no_mangle] pub unsafe extern "C" fn ride_height(g: *mut Game, x: f32, z: f32) -> f32 { (*g).m.height(x, z) }
#[no_mangle] pub unsafe extern "C" fn ride_centre(g: *mut Game, d: f32) -> f32 { (*g).m.centre(d) }
/// 33 by 33 points of six numbers: height, height one level coarser, normal x and z, sun, piste
#[no_mangle]
pub unsafe extern "C" fn ride_tile(g: *mut Game, x: f32, z: f32, size: f32, sx: f32, sy: f32, sz: f32) -> *const f32 { let g = &mut *g; g.m.tile(x, z, size, v3(sx, sy, sz), &mut g.tile); g.tile.as_ptr() as *const f32 }
/// Trees within `r` metres, nearest rows first: x, y, z, height, variation
#[no_mangle]
pub unsafe extern "C" fn ride_trees(g: *mut Game, x: f32, z: f32, r: f32) -> i32 {
    let g = &mut *g; g.list.clear(); let (a, b, k) = ((x / TREE) as i32, (z / TREE) as i32, (r / TREE) as i32);
    for j in b - k..=b + k { for i in a - k..=a + k { if g.list.len() >= 5 * 6000 { break; } if let Some((tx, tz, h)) = g.m.tree(i, j) { if (tx - x).powi(2) + (tz - z).powi(2) < r * r { g.list.extend([tx, g.m.height(tx, tz) - 0.25, tz, h, cell(i, j, 77)]); } } } }
    (g.list.len() / 5) as i32
}
#[no_mangle] pub unsafe extern "C" fn ride_list(g: *mut Game) -> *const f32 { (*g).list.as_ptr() }
