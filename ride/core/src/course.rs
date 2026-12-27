//! What is built on a face today: its winding line, jumps, rails, and the tune laid out in lights.
use crate::math::*;
use crate::mountain::*;
use crate::ride::*;
use now_core::rng::{hash, Rng};
use now_core::score::Tone;

/// One note of the tune. `tone` counts from the first of the theme.
#[derive(Clone, Copy, Debug)]
pub struct Note { pub p: V3, pub tone: u8, pub phrase: u8 }
pub struct Course { pub m: Mountain, pub notes: Vec<Note>, /// Seconds and points a steady rider needs
    pub par: f32, pub points: f32, pub tries: u32 }

fn build(m: &mut Mountain, r: &mut Rng, human: f32) {
    m.clear(); let (bend, gap) = match m.face { Face::Summit => (0.42, (200.0, 330.0)), Face::Steep => (0.40, (170.0, 270.0)), Face::Trees => (0.46, (190.0, 300.0)), Face::Park => (0.30, (88.0, 128.0)) };
    m.set_bends(bend * r.range(0.85, 1.15), r.range(68.0, 92.0), r.range(0.0, 6.28), r.range(38.0, 52.0), r.range(0.0, 6.28));
    let mut d = r.range(170.0, 230.0); let mut last = 1;
    while d < m.len - 330.0 {
        // Where the line is straightest nearby
        let bendy = |d: f32| (m.route(d + 24.0) - 2.0 * m.route(d) + m.route(d - 24.0)).abs() + (m.route(d + 48.0) - 2.0 * m.route(d + 24.0) + m.route(d)).abs() * 0.7;
        let at = (0..13).map(|k| d - 18.0 + 3.0 * k as f32).min_by(|a, b| bendy(*a).total_cmp(&bendy(*b))).unwrap(); let go = m.along(at); let x = m.route(at);
        let rail = match m.face { Face::Park => 0.42, Face::Trees => 0.34, Face::Summit => 0.16, Face::Steep => 0.0 }; let rail = last != 0 && r.f() < rail; last = rail as i32 ^ 1;
        if rail {
            let len = r.range(10.0, 19.0); let lead = 3.0; let a = v3(x + go.x * lead, 0.0, -at + go.z * lead); let b = a + go * len; let base = |p: V3| m.height(p.x, p.z); let mut lift = 0.6; let (ya, yb) = (base(a), base(b));
            for k in 1..8 { let t = k as f32 / 8.0; let p = a.lerp(b, t); lift = f32::max(lift, base(p) - (ya + (yb - ya) * t) + 0.3); }
            m.add_kicker(Kicker { x, z: -at, dx: go.x, dz: go.z, len: lead, h: lift + 0.12, w: 0.9 }); m.add_rail(Rail { a: v3(a.x, ya + lift, a.z), b: v3(b.x, yb + lift, b.z), log: m.face != Face::Park && human < 0.45 || m.face == Face::Trees });
        } else {
            let size = r.f() * match m.face { Face::Summit => 0.9, Face::Steep => 0.75, Face::Trees => 0.55, Face::Park => 1.0 };
            m.add_kicker(Kicker { x, z: -at, dx: go.x, dz: go.z, len: 8.0 + 6.5 * size, h: 1.2 + 2.1 * size, w: 2.9 + 1.5 * size });
        }
        d = at + r.range(gap.0, gap.1);
    }
}

/// Send a rider down and write down where they went.
pub fn trial(m: &Mountain, s: &Style, trace: Option<&mut Vec<(V3, bool)>>) -> (Rider, u32) {
    let mut r = Rider::start(m, 0.0, 0); let mut ev = vec![]; let mut t = 0.0; let mut keep = trace;
    while !r.finished && t < 420.0 { let i = follow(m, &r, s); r.step(m, i, &mut ev); if let Some(k) = keep.as_mut() { k.push((r.p, r.air)); } t += DT; ev.clear(); }
    let f = r.falls; (r, f)
}

impl Course {
    pub fn new(f: &Facts, face: Face, day: i64, theme: &[Tone]) -> Course {
        let mut m = Mountain::at(f, face); let mut path = vec![]; let mut n = 0;
        let run = loop {
            let mut r = Rng::new(hash(&[(f.lat * 10.0).round() as i64, (f.lon * 10.0).round() as i64, day, face as i64, n, 7002])); build(&mut m, &mut r, f.human); path.clear();
            let (run, falls) = trial(&m, &Style::plain(), Some(&mut path)); if (falls == 0 && run.finished) || n >= 11 { break run; } n += 1;
        };
        let (show, _) = trial(&m, &Style { flair: 0.8, seed: 5, ..Style::plain() }, None);
        // The tune, over and over with a breath between, where a rider at a natural pace would be on each note
        const BEAT: f32 = 0.78; let mut notes: Vec<Note> = vec![]; let mut t0 = 5.0; let mut phrase = 0u8; let long = theme.last().map_or(8.0, |x| x.at + x.len);
        while t0 + long * BEAT < run.t - 6.0 {
            for (k, tone) in theme.iter().enumerate() {
                let at = t0 + tone.at * BEAT; let Some(&(p, air)) = path.get((at / DT) as usize) else { continue }; let d = -p.z; let mut q = p;
                // Off to one side here and there, but never near a jump
                if !air && !m.near_feature(d, 60.0) && !m.near_feature(d - 45.0, 45.0) { q.x += 4.6 * noise(at / 3.1, 0.5, m.seed ^ 77) * smooth(200.0, 320.0, d); q.y = m.height(q.x, q.z); if m.obstacle(q).map_or(false, |o| o.0 < 2.4) { q = p; } }
                notes.push(Note { p: q + UP * 0.95, tone: k as u8, phrase });
            }
            t0 += (long + 3.0).max(12.0) * BEAT; phrase = phrase.wrapping_add(1);
        }
        Course { m, notes, par: run.t, points: show.score.max(3000.0), tries: n as u32 }
    }
}

#[cfg(test)]
mod tests {
    use super::*; use crate::mountain::tests::facts;
    pub fn tune() -> Vec<Tone> { (0..9).map(|k| Tone { at: k as f32 * 1.0 + (k / 3) as f32, len: 1.0, step: [0, 2, 4][k % 3] }).collect() }
    #[test]
    fn every_course_can_be_finished() {
        let (mut worst, mut redo, mut n) = (0, 0, 0); let mut times = [[1e9f32, 0.0]; 4]; let mut tops = [0f32; 4]; let mut pts = [[1e9f32, 0.0]; 4]; let mut airs = 0.0;
        for k in 0..60 { let f = facts(-82.0 + (k as f64 * 29.3) % 165.0, (k as f64 * 77.7) % 360.0 - 180.0); for (j, face) in FACES.into_iter().enumerate() {
            let c = Course::new(&f, face, 20000 + k, &tune()); worst = worst.max(c.tries); redo += (c.tries > 0) as u32; n += 1; let mut path = vec![]; let (r, falls) = trial(&c.m, &Style::plain(), Some(&mut path)); airs += path.iter().filter(|p| p.1).count() as f32 * DT / r.t;
            assert!(r.finished && falls == 0, "{k} {face:?}: falls {falls}, tries {}, at {:?}", c.tries, r.p); times[j][0] = times[j][0].min(r.t); times[j][1] = times[j][1].max(r.t); tops[j] = tops[j].max(r.top); pts[j][0] = pts[j][0].min(c.points); pts[j][1] = pts[j][1].max(c.points);
            assert!(c.notes.len() > 30 && c.m.kickers.len() > 4, "{} notes {} jumps", c.notes.len(), c.m.kickers.len());
        } }
        println!("{n} courses, {redo} rebuilt, most tries {worst}; seconds {times:.0?}; top m/s {tops:.0?}; points {pts:.0?}; share in the air {:.2}", airs / n as f32);
    }
    #[test]
    fn a_day_changes_the_course_but_not_the_mountain() {
        let f = facts(40.8, -74.2); let (a, b, c) = (Course::new(&f, Face::Summit, 1, &tune()), Course::new(&f, Face::Summit, 1, &tune()), Course::new(&f, Face::Summit, 2, &tune()));
        assert_eq!(a.m.kickers.len(), b.m.kickers.len()); assert_eq!(a.m.kickers[0].x, b.m.kickers[0].x); assert_ne!(a.m.kickers[0].x, c.m.kickers[0].x); assert_eq!(a.m.height(200.0, -30.0), c.m.height(200.0, -30.0));
    }
}
