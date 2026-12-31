//! Modes, chord progressions, voicing and tuning.

use crate::rng::Rng;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Mode { Lydian, Ionian, Mixolydian, Dorian, Aeolian, Phrygian }

/// Bright to dark
pub const MODES: [Mode; 6] = [Mode::Lydian, Mode::Ionian, Mode::Mixolydian, Mode::Dorian, Mode::Aeolian, Mode::Phrygian];

impl Mode {
    pub fn scale(self) -> [i32; 7] {
        match self {
            Mode::Lydian => [0, 2, 4, 6, 7, 9, 11],
            Mode::Ionian => [0, 2, 4, 5, 7, 9, 11],
            Mode::Mixolydian => [0, 2, 4, 5, 7, 9, 10],
            Mode::Dorian => [0, 2, 3, 5, 7, 9, 10],
            Mode::Aeolian => [0, 2, 3, 5, 7, 8, 10],
            Mode::Phrygian => [0, 1, 3, 5, 7, 8, 10],
        }
    }
    /// Degrees whose chord has a perfect fifth
    pub fn stable(self, degree: u8) -> bool {
        let sc = self.scale(); let d = degree as usize - 1;
        (sc[(d + 4) % 7] + if d + 4 >= 7 { 12 } else { 0 } - sc[d]) == 7
    }
    /// Curated four-chord cycles in scale degrees (1-based). Hand-picked so that
    /// chance chooses between good options, never invents bad ones.
    pub fn cycles(self) -> &'static [[u8; 4]] {
        match self {
            Mode::Lydian => &[[1, 2, 6, 5], [1, 5, 2, 6], [6, 2, 1, 1], [1, 3, 5, 2], [1, 7, 6, 2], [6, 5, 1, 2], [1, 1, 2, 2]],
            Mode::Ionian => &[[4, 1, 5, 6], [1, 3, 4, 1], [4, 3, 6, 5], [1, 4, 6, 4], [6, 4, 1, 5], [4, 6, 3, 4], [1, 6, 2, 4], [2, 4, 1, 1], [1, 5, 4, 4]],
            Mode::Mixolydian => &[[1, 7, 4, 1], [1, 5, 4, 7], [4, 1, 7, 1], [6, 7, 1, 4], [1, 4, 7, 4], [1, 2, 7, 4]],
            Mode::Dorian => &[[1, 4, 1, 7], [1, 3, 4, 1], [1, 7, 4, 3], [1, 2, 3, 4], [1, 5, 4, 7], [3, 4, 1, 1], [4, 1, 7, 1]],
            Mode::Aeolian => &[[1, 6, 3, 7], [1, 4, 6, 5], [6, 7, 1, 3], [1, 3, 6, 4], [4, 6, 1, 1], [1, 7, 6, 4], [6, 3, 1, 7], [6, 1, 7, 4]],
            Mode::Phrygian => &[[1, 2, 1, 7], [1, 6, 2, 1], [6, 1, 2, 1], [1, 7, 2, 1], [6, 2, 1, 1]],
        }
    }
}

#[derive(Clone, Debug)]
pub struct Chord {
    /// Pitch class of the root
    pub root: i32,
    /// Pitch classes, most essential first
    pub pcs: Vec<i32>,
    /// Scale that fits over this chord, as pitch classes
    pub scale: [i32; 7],
}

impl Chord {
    /// Diatonic chord on a 1-based degree. colour 0..1 adds sevenths, ninths, elevenths.
    pub fn diatonic(key: i32, mode: Mode, degree: u8, colour: f32) -> Chord {
        let sc = mode.scale();
        let d = (degree - 1) as usize;
        let step = |k: usize| sc[(d + k) % 7] + if d + k >= 7 { 12 } else { 0 } - sc[d];
        let mut iv = vec![0, step(2), step(4)];
        let clear = |iv: &Vec<i32>, x: i32| !iv.iter().any(|&t| (x - t).rem_euclid(12) == 1);
        let (sev, nin, ele) = (step(6), step(1), step(3));
        // A bare major triad takes a ninth more sweetly than a seventh.
        if colour > 0.12 && clear(&iv, nin) { iv.push(nin); }
        if colour > 0.32 { iv.push(sev); }
        if colour > 0.72 && clear(&iv, ele) && iv[1] == 3 { iv.push(ele); }
        Chord {
            root: (key + sc[d]).rem_euclid(12),
            pcs: iv.iter().map(|x| (key + sc[d] + x).rem_euclid(12)).collect(),
            scale: std::array::from_fn(|i| (key + sc[i]).rem_euclid(12)),
        }
    }
    /// A chord from outside the key, for moments that are strange for their place.
    pub fn borrowed(key: i32, mode: Mode, which: usize) -> Chord {
        let major = matches!(mode, Mode::Lydian | Mode::Ionian | Mode::Mixolydian);
        let opts: [(i32, &[i32], Mode); 4] = if major {
            [(8, &[0, 4, 7, 11], Mode::Lydian), (5, &[0, 3, 7, 9], Mode::Dorian), (3, &[0, 4, 7, 11], Mode::Lydian), (1, &[0, 4, 7, 11], Mode::Lydian)]
        } else {
            [(1, &[0, 4, 7, 11], Mode::Lydian), (9, &[0, 3, 7, 10], Mode::Dorian), (5, &[0, 4, 7, 2], Mode::Mixolydian), (2, &[0, 4, 7, 10], Mode::Mixolydian)]
        };
        let (r, iv, m) = opts[which % 4];
        let root = (key + r).rem_euclid(12);
        Chord { root, pcs: iv.iter().map(|x| (root + x).rem_euclid(12)).collect(), scale: std::array::from_fn(|i| (root + m.scale()[i]).rem_euclid(12)) }
    }
    pub fn has(&self, midi: i32) -> bool { self.pcs.contains(&midi.rem_euclid(12)) }
    pub fn ladder(&self, lo: i32, hi: i32) -> Vec<i32> { (lo..=hi).filter(|m| self.has(*m)).collect() }
    pub fn scale_ladder(&self, lo: i32, hi: i32) -> Vec<i32> {
        (lo..=hi).filter(|m| self.scale.contains(&m.rem_euclid(12))).collect()
    }
    pub fn nearest(&self, midi: f32) -> i32 {
        let c = midi.round() as i32;
        (c - 7..=c + 7).filter(|m| self.has(*m)).min_by(|a, b| (*a as f32 - midi).abs().total_cmp(&(*b as f32 - midi).abs())).unwrap_or(c)
    }
    /// The root in a given register
    pub fn root_in(&self, lo: i32) -> i32 { lo + (self.root - lo).rem_euclid(12) }

    /// Pull a note toward pure ratios against the chord root.
    pub fn tune(&self, midi: i32, blend: f32) -> f32 {
        const JI: [f32; 12] = [0.0, 11.7, 3.9, 15.6, -13.7, -2.0, -9.8, 2.0, 13.7, -15.6, -3.9, -11.7];
        midi as f32 + JI[(midi - self.root).rem_euclid(12) as usize] * 0.01 * blend
    }
}

/// Voice a chord with `n` notes in lo..hi, moving as little as possible from `prev`.
pub fn voice(ch: &Chord, prev: &[i32], n: usize, lo: i32, hi: i32, centre: f32) -> Vec<i32> {
    let notes = ch.ladder(lo, hi);
    let essentials = ch.pcs.len().min(n);
    let mut best: (f32, Vec<i32>) = (f32::MAX, vec![]);
    let mut cur = vec![];
    fn go(notes: &[i32], from: usize, n: usize, cur: &mut Vec<i32>, f: &mut dyn FnMut(&[i32])) {
        if cur.len() == n { f(cur); return; }
        for i in from..notes.len() {
            if let Some(&l) = cur.last() {
                let gap = notes[i] - l;
                // Wide spacing low down, closer higher up: what keeps low harmony clear.
                let min = if l < 48 { 7 } else if l < 55 { 5 } else if l < 62 { 3 } else { 2 };
                if gap < min { continue; }
                if gap > 12 { break; }
            }
            cur.push(notes[i]);
            go(notes, i + 1, n, cur, f);
            cur.pop();
        }
    }
    go(&notes, 0, n, &mut cur, &mut |v| {
        let mut cost = 0.0;
        for pc in &ch.pcs[..essentials] {
            if !v.iter().any(|m| m.rem_euclid(12) == *pc) { cost += if *pc == ch.root { 3.0 } else { 9.0 }; }
        }
        let mean = v.iter().sum::<i32>() as f32 / v.len() as f32;
        cost += (mean - centre).abs() * 0.35;
        for w in v.windows(2) { if w[1] - w[0] <= 2 { cost += 1.6; } }
        if !prev.is_empty() {
            for m in v { cost += prev.iter().map(|p| (p - m).abs()).min().unwrap_or(0) as f32 * 0.8; }
            cost += (v.last().unwrap() - prev.last().unwrap()).abs() as f32 * 0.5;
        }
        if cost < best.0 { best = (cost, v.to_vec()); }
    });
    if best.1.is_empty() { notes.into_iter().take(n).collect() } else { best.1 }
}

/// Evenly spread `k` onsets over `n` steps.
pub fn euclid(k: usize, n: usize, rot: usize) -> Vec<bool> {
    (0..n).map(|i| { let j = (i + rot) % n; (j * k) % n < k }).collect()
}

pub fn pick_cycle(r: &mut Rng, mode: Mode, avoid: Option<[u8; 4]>) -> [u8; 4] {
    let c = mode.cycles();
    loop { let x = *r.pick(c); if Some(x) != avoid { return x; } }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn every_chord_voices_cleanly() {
        for key in 0..12 { for m in MODES { for cyc in m.cycles() { let mut prev = vec![]; for d in cyc { for col in [0.0, 0.2, 0.5, 0.9] {
            let c = Chord::diatonic(key, m, *d, col);
            let v = voice(&c, &prev, 4, 50, 76, 62.0);
            assert_eq!(v.len(), 4, "{m:?} {d} {col}");
            assert!(v.windows(2).all(|w| w[1] - w[0] >= 2));
            // no diminished chords in the curated set
            assert!(c.pcs.contains(&((c.root + 7) % 12)), "{m:?} {d}");
            prev = v;
        }}}}}
    }
}
