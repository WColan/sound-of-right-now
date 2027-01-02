//! One mountain, several tunes. Sound of Now gives a place a tune whose opening is shared across a 9° square, its middle
//! across a 1.5° square and its ending across a 0.1° square. All of Sugarloaf is inside one 0.1° square, so every trail had
//! the same tune. Here each lift's trails (an area) take the middle and ending of another 1.5° square in the same 9° one:
//! the opening is still the mountain's, and the rest is the area's own. The first area keeps the tune the place always had.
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
}
