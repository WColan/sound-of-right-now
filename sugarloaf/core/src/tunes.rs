//! One mountain, several tunes. Sound of Now gives a place a tune whose opening is shared across a 9° square, its middle
//! across a 1.5° square and its ending across a 0.1° square. All of Sugarloaf is inside one 0.1° square, so every trail had
//! the same tune. Here each lift's trails (an area) take the middle and ending of another 1.5° square in the same 9° one:
//! the opening is still the mountain's, and the rest is the area's own. The first area keeps the tune the place always had.
//! A trail's difficulty then colours its area's tune (`colour`).
use now_core::score::{theme, Tone};
use now_core::world::Sense;

/// How many areas there are, in the order the page gives them (see `AREAS` in web/src/tunes.js)
pub const AREAS: usize = 7;

/// How many notes two tunes of the same rhythm differ in
fn apart(a: &[Tone], b: &[Tone]) -> usize { if a.len() != b.len() { return usize::MAX; } a.iter().zip(b).filter(|(x, y)| x.step != y.step || x.len != y.len).count() }

/// A tune for each area, the first being the place's own. Borrowed from the nearest squares that sound different enough
/// from every tune already chosen, so no two areas share one.
pub fn tunes(s: &Sense) -> Vec<Vec<Tone>> {
    let own = theme(s); let mut out = vec![own];
    let (a, b) = ((s.lat / 9.0).floor() * 9.0, (s.lon / 9.0).floor() * 9.0);
    let mut near: Vec<(f64, f64)> = (0..6).flat_map(|i| (0..6).map(move |j| (a + 1.5 * i as f64 + 0.75, b + 1.5 * j as f64 + 0.75))).collect();
    near.sort_by(|p, q| ((p.0 - s.lat).hypot(p.1 - s.lon)).total_cmp(&(q.0 - s.lat).hypot(q.1 - s.lon)));
    let heard = near.iter().map(|&(lat, lon)| { let mut q = s.clone(); q.lat = lat; q.lon = lon; theme(&q) }).collect::<Vec<_>>();
    for need in [2, 1] {
        for t in &heard { if out.len() == AREAS { return out; } if out.iter().all(|o| apart(o, t) >= need) { out.push(t.clone()); } }
    }
    while out.len() < AREAS { out.push(out[out.len() % out.len().max(1)].clone()); }
    out
}

/// How a trail's difficulty colours its area's tune, green to double black: the same rhythm and the same shape, with the
/// steps between notes narrowed or widened, the notes held or cut short, a green coming home at the end and a double black
/// turning its last line upside down. Where each note falls is unchanged, so the lights along a trail still fit it.
pub fn colour(t: &[Tone], rate: u8) -> Vec<Tone> {
    let (wide, held) = match rate { 0 => (0.5, 1.0), 1 => (1.0, 1.0), 2 => (1.3, 0.8), _ => (1.6, 0.55) };
    let n = (t.len() / 3).max(1); let mut out = t.to_vec();
    for (i, c) in t.chunks(n).enumerate() {
        for j in 1..c.len() {
            let d = (c[j].step - c[j - 1].step) as f32; let d = if d == 0.0 { 0.0 } else { (d * wide).abs().round().max(1.0).copysign(d) };
            let d = if rate >= 3 && i == 2 { -d } else { d }; let k = i * n + j; out[k].step = (out[k - 1].step + d as i32).clamp(-4, 9);
        }
    }
    let last = out.len() - 1; for x in out[..last].iter_mut() { x.len *= held; } if rate == 0 { out[last].step = 0; }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use now_core::world::World;
    fn sugarloaf() -> Sense { let mut w = World::default(); w.lat = 45.0318; w.lon = -70.3131; Sense::new(&w, 1.8e9) }
    #[test]
    fn each_area_has_its_own_ending_and_the_mountain_keeps_its_opening() {
        let s = sugarloaf(); let t = tunes(&s); assert_eq!(t.len(), AREAS); assert_eq!(t[0].iter().map(|x| x.step).collect::<Vec<_>>(), theme(&s).iter().map(|x| x.step).collect::<Vec<_>>());
        let n = t[0].len() / 3;
        for (i, a) in t.iter().enumerate() {
            println!("area {i}: {:?}", a.chunks(n).map(|c| c.iter().map(|x| x.step).collect::<Vec<_>>()).collect::<Vec<_>>());
            assert_eq!(a.len(), t[0].len(), "same rhythm, so the same number of notes");
            assert!(a[..n].iter().zip(&t[0][..n]).all(|(x, y)| x.step == y.step && x.at == y.at), "the opening is the mountain's");
            for b in &t[..i] { assert!(apart(a, b) >= 1, "area {i} sounds like another"); }
        }
    }
    #[test]
    fn difficulty_colours_a_tune_without_moving_its_notes() {
        for t in tunes(&sugarloaf()) {
            assert_eq!(colour(&t, 1).iter().map(|x| (x.step, x.len)).collect::<Vec<_>>(), t.iter().map(|x| (x.step, x.len)).collect::<Vec<_>>(), "blue is the tune as it is");
            let all: Vec<_> = (0..4).map(|r| colour(&t, r)).collect();
            for (r, c) in all.iter().enumerate() {
                assert_eq!(c.len(), t.len()); assert!(c.iter().zip(&t).all(|(a, b)| a.at == b.at), "notes fall where they did");
                let span = |v: &[Tone]| v.iter().map(|x| x.step).max().unwrap() - v.iter().map(|x| x.step).min().unwrap();
                println!("rate {r}: {:?} span {}", c.iter().map(|x| x.step).collect::<Vec<_>>(), span(c));
                for d in &all[..r] { assert!(apart(c, d) >= 1, "rate {r} sounds like another"); }
            }
            let span = |v: &[Tone]| v.iter().map(|x| x.step).max().unwrap() - v.iter().map(|x| x.step).min().unwrap();
            assert!(span(&all[0]) <= span(&t) && span(&all[3]) >= span(&t), "greens narrower, double blacks wider"); assert_eq!(all[0].last().unwrap().step, 0);
        }
    }
}
