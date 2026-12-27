//! Plain C interface, used by both WebAssembly and native shells.
use crate::dsp::BLOCK;
use crate::engine::Engine;
use crate::score::CHAPTER;
use crate::world::{Sense, World, FIELDS};

pub const STATE: &[&str] = &[
    "alt", "sunaz", "moonalt", "moonaz", "lit", "light", "golden", "night", "warmth", "ease", "cloud", "wet", "rain", "snow", "wind", "windaz", "haze", "storm", "sea", "open", "green", "arid",
    "human", "season", "rarity", "aurora", "energy", "tide", "beat", "bpb", "key", "mode", "intensity", "pos", "voices", "chapter", "birds", "insects", "solar", "quake",
];
const EV: usize = 9;

pub struct Now { e: Option<Box<Engine>>, sr: f32, world: Vec<f64>, l: [f32; BLOCK], r: [f32; BLOCK], ev: Vec<f32>, st: Vec<f32>, mode: i32 }

fn fill(s: &Sense, st: &mut [f32]) {
    let v = [s.sky.sun.alt as f32, s.az(s.sky.sun.az), s.sky.moon.alt as f32, s.az(s.sky.moon.az), s.sky.moon_lit as f32, s.light, s.golden, s.night, s.warmth, s.ease, s.cloud, s.wet, s.rain, s.snow, s.wind, s.az(s.wind_dir as f64), s.haze, s.storm, s.sea, s.open, s.green, s.arid,
        s.human, s.season, s.rarity, s.aurora, s.energy, s.sky.tide as f32];
    st[..v.len()].copy_from_slice(&v);
    st[36] = s.birds; st[37] = s.insects; st[38] = s.sky.solar_time as f32; st[39] = s.quake;
}

#[no_mangle]
pub extern "C" fn now_new(sr: f32) -> *mut Now {
    Box::into_raw(Box::new(Now { e: None, sr, world: vec![f64::NAN; FIELDS.len()], l: [0.0; BLOCK], r: [0.0; BLOCK], ev: vec![0.0; 256 * EV], st: vec![0.0; STATE.len()], mode: 0 }))
}
/// Fields in the order of `now_core::world::FIELDS`; NaN means unknown.
#[no_mangle]
pub unsafe extern "C" fn now_world(n: *mut Now) -> *mut f64 { (*n).world.as_mut_ptr() }
/// Begin at a place and time (seconds since 1970).
#[no_mangle]
pub unsafe extern "C" fn now_start(n: *mut Now, unix: f64) {
    let n = &mut *n;
    let mut e = Engine::new(n.sr, World::from_slice(&n.world), unix);
    e.set_output(n.mode);
    n.e = Some(Box::new(e));
}
/// Take in fresh readings without interrupting the music.
#[no_mangle]
pub unsafe extern "C" fn now_update(n: *mut Now) { let n = &mut *n; let w = World::from_slice(&n.world); if let Some(e) = &mut n.e { e.set_world(w); } }
#[no_mangle]
pub unsafe extern "C" fn now_fade(n: *mut Now, to: f32) { if let Some(e) = &mut (*n).e { e.fade_to = to; } }
/// 0 loudspeakers, 1 headphones
#[no_mangle]
pub unsafe extern "C" fn now_output(n: *mut Now, mode: i32) { (*n).mode = mode; if let Some(e) = &mut (*n).e { e.set_output(mode); } }
#[no_mangle]
pub unsafe extern "C" fn now_left(n: *mut Now) -> *const f32 { (*n).l.as_ptr() }
#[no_mangle]
pub unsafe extern "C" fn now_right(n: *mut Now) -> *const f32 { (*n).r.as_ptr() }
#[no_mangle]
pub unsafe extern "C" fn now_render(n: *mut Now) {
    let n = &mut *n;
    if let Some(e) = &mut n.e { e.stereo(&mut n.l, &mut n.r); } else { n.l.fill(0.0); n.r.fill(0.0); }
}
/// Notes begun since the last call: role, instrument, midi, level, azimuth, elevation, seconds, id, 0
#[no_mangle]
pub unsafe extern "C" fn now_events(n: *mut Now) -> i32 {
    let n = &mut *n;
    let Some(e) = &mut n.e else { return 0 };
    let mut k = 0;
    for h in e.heard.drain(..).take(256) {
        n.ev[k * EV..(k + 1) * EV].copy_from_slice(&[h.role as u8 as f32, h.inst as u8 as f32, h.midi, h.vel * h.gain, h.az, h.el, h.dur, (h.t * 1000.0) as f32, 0.0]);
        k += 1;
    }
    k as i32
}
#[no_mangle]
pub unsafe extern "C" fn now_events_ptr(n: *mut Now) -> *const f32 { (*n).ev.as_ptr() }
#[no_mangle]
pub unsafe extern "C" fn now_state(n: *mut Now) -> *const f32 {
    let n = &mut *n;
    if let Some(e) = &n.e {
        fill(&e.sense, &mut n.st);
        let c = &e.comp.ch;
        let into = e.now - c.idx as f64 * CHAPTER;
        let p = into / e.comp.phrase_len();
        let i = (p as usize).min(c.phrases - 1);
        let a = c.shape[i];
        let b = *c.shape.get(i + 1).unwrap_or(&0.1);
        let v = [c.beat as f32, c.beats as f32, c.key as f32, crate::theory::MODES.iter().position(|m| *m == c.mode).unwrap_or(0) as f32, a + (b - a) * (p.fract() as f32), (into / CHAPTER) as f32, e.voices() as f32, (c.idx % 100000) as f32];
        n.st[28..36].copy_from_slice(&v);
    }
    n.st.as_ptr()
}
/// Feel a place without playing it, so pictures can start before sound does.
#[no_mangle]
pub unsafe extern "C" fn now_peek(n: *mut Now, unix: f64) -> *const f32 {
    let n = &mut *n;
    fill(&Sense::new(&World::from_slice(&n.world), unix), &mut n.st);
    n.st.as_ptr()
}
