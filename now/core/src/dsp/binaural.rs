//! Headphone decode. Rather than ship measured ears, we compute them: exact scattering
//! of sound around a rigid sphere (Duda and Martens, 1998) for timing and shadow, plus a
//! light model of the outer ear for height and front-back cues. The result is projected
//! onto spherical harmonics, matching magnitude only above 1.9 kHz where the ear stops
//! following phase, and then flattened so that it colours the music as little as possible.

use super::ambi::{encode, CH};
use super::BLOCK;
use std::f64::consts::PI;

const TAPS: usize = 128;
const NFFT: usize = 256;

type C = (f64, f64);
fn mul(a: C, b: C) -> C { (a.0 * b.0 - a.1 * b.1, a.0 * b.1 + a.1 * b.0) }
fn div(a: C, b: C) -> C { let d = b.0 * b.0 + b.1 * b.1; ((a.0 * b.0 + a.1 * b.1) / d, (a.1 * b.0 - a.0 * b.1) / d) }
fn mag(a: C) -> f64 { (a.0 * a.0 + a.1 * a.1).sqrt() }

/// Pressure at the ear for a distant source at angle `ct` = cos(incidence), relative to free field.
fn sphere(ka: f64, ct: f64) -> C {
    let nmax = (ka * 1.3 + 12.0) as usize;
    // Spherical Bessel functions; j by downward recursion for stability
    let mut j = vec![0.0; nmax + 22];
    let top = nmax + 20;
    j[top] = 1e-30;
    for n in (1..=top).rev() { let up = if n < top { j[n + 1] } else { 0.0 }; j[n - 1] = (2 * n + 1) as f64 / ka * j[n] - up; if j[n - 1].abs() > 1e200 { for v in j.iter_mut() { *v *= 1e-200; } } }
    let k = (ka.sin() / ka) / j[0];
    for v in j.iter_mut() { *v *= k; }
    let mut y = vec![0.0; nmax + 2];
    y[0] = -ka.cos() / ka; y[1] = -ka.cos() / (ka * ka) - ka.sin() / ka;
    for n in 1..=nmax { y[n + 1] = (2 * n + 1) as f64 / ka * y[n] - y[n - 1]; }
    let (mut p0, mut p1) = (1.0, ct);
    let mut sum = (0.0, 0.0);
    for n in 0..=nmax {
        let p = if n == 0 { 1.0 } else if n == 1 { ct } else { let p = ((2 * n - 1) as f64 * ct * p1 - (n - 1) as f64 * p0) / n as f64; p0 = p1; p1 = p; p };
        // h' = (n/ka) h_n - h_{n+1}, outgoing wave for e^{+iwt}: h = j - iy
        let nf = n as f64;
        let hp = (nf / ka * j[n] - j[n + 1], -(nf / ka * y[n] - y[n + 1]));
        let i_n = match n % 4 { 0 => (1.0, 0.0), 1 => (0.0, 1.0), 2 => (-1.0, 0.0), _ => (0.0, -1.0) };
        let t = div(i_n, hp);
        sum = (sum.0 + t.0 * p * (2.0 * nf + 1.0), sum.1 + t.1 * p * (2.0 * nf + 1.0));
    }
    // Wronskian leaves a factor of -i / (ka)^2
    let s = mul(sum, (0.0, -1.0));
    (s.0 / (ka * ka), s.1 / (ka * ka))
}

/// Outer ear: a notch that climbs with height, and shade from behind.
fn pinna(f: f64, d: [f64; 3]) -> f64 {
    let el = d[2].asin();
    let fc = 7200.0 + 2600.0 * el;
    let bell = |c: f64, w: f64| (-((f / c).log2() / w).powi(2)).exp();
    let front = d[0];
    let db = -7.5 * bell(fc, 0.22) * (1.0 - 0.5 * el.max(0.0)) + 2.0 * bell(4200.0, 0.5) * front
        - 3.2 * (0.5 - 0.5 * front) * (1.0 / (1.0 + (4500.0 / f).powi(3))) + 2.2 * bell(8200.0, 0.35) * d[2].max(0.0);
    10f64.powf(db / 20.0)
}

pub struct Binaural { fir: [[f32; TAPS]; CH], hist: Box<[[f32; TAPS + BLOCK]; CH]> }

impl Binaural {
    pub fn new(sr: f32) -> Binaural {
        let n_dir = 180;
        let dirs: Vec<[f64; 3]> = (0..n_dir).map(|i| { let z = 1.0 - (2 * i + 1) as f64 / n_dir as f64; let r = (1.0 - z * z).sqrt(); let a = i as f64 * PI * (3.0 - 5f64.sqrt()); [r * a.cos(), r * a.sin(), z] }).collect();
        let ys: Vec<[f32; CH]> = dirs.iter().map(|d| encode([d[0] as f32, d[1] as f32, d[2] as f32])).collect();
        // Left ear sits a little behind and below the middle of the head
        let ea = 97f64.to_radians(); let ear = [ea.cos() * 0.995, ea.sin() * 0.995, -0.10];
        let bins = NFFT / 2 + 1;
        let mut spec = vec![[(0.0, 0.0); CH]; bins];
        let mut phase = vec![0.0f64; n_dir];
        for b in 0..bins {
            let f = (b.max(1)) as f64 * sr as f64 / NFFT as f64;
            let ka = 2.0 * PI * f * 0.0875 / 343.0;
            let mut want: Vec<C> = Vec::with_capacity(n_dir);
            for (i, d) in dirs.iter().enumerate() {
                let ct = d[0] * ear[0] + d[1] * ear[1] + d[2] * ear[2];
                let mut h = sphere(ka, ct.clamp(-1.0, 1.0));
                let g = pinna(f, *d); h = (h.0 * g, h.1 * g);
                if b == 0 { h = (1.0, 0.0); }
                // Cross from true phase to continued phase
                if f > 1900.0 { let m = mag(h); let p = phase[i]; h = (m * p.cos(), m * p.sin()); }
                want.push(h);
            }
            for c in 0..CH { let mut s = (0.0, 0.0); for i in 0..n_dir { s.0 += want[i].0 * ys[i][c] as f64; s.1 += want[i].1 * ys[i][c] as f64; } spec[b][c] = (s.0 / n_dir as f64, s.1 / n_dir as f64); }
            // Next bin continues from the phase this projection actually achieved
            for i in 0..n_dir { let mut s = (0.0, 0.0); for c in 0..CH { s.0 += spec[b][c].0 * ys[i][c] as f64; s.1 += spec[b][c].1 * ys[i][c] as f64; } let p = s.1.atan2(s.0); phase[i] = p; }
            // Flatten the average over all directions
            let e: f64 = spec[b].iter().map(|x| x.0 * x.0 + x.1 * x.1).sum::<f64>().sqrt();
            let g = if e > 1e-9 { 1.0 / e } else { 1.0 };
            for c in spec[b].iter_mut() { *c = (c.0 * g, c.1 * g); }
        }
        let mut fir = [[0.0; TAPS]; CH];
        let shift = 40.0;
        for c in 0..CH { for t in 0..TAPS {
            let mut s = spec[0][c].0;
            for b in 1..bins { let w = 2.0 * PI * b as f64 * (t as f64 - shift) / NFFT as f64; let v = spec[b][c].0 * w.cos() - spec[b][c].1 * w.sin(); s += if b == bins - 1 { v } else { 2.0 * v }; }
            let edge = (t as f64 / 10.0).min((TAPS - 1 - t) as f64 / 36.0).min(1.0);
            fir[c][TAPS - 1 - t] = (s / NFFT as f64 * (0.5 - 0.5 * (PI * edge).cos())) as f32;
        }}
        Binaural { fir, hist: Box::new([[0.0; TAPS + BLOCK]; CH]) }
    }
    pub fn process(&mut self, bus: &[[f32; BLOCK]; CH], l: &mut [f32; BLOCK], r: &mut [f32; BLOCK]) {
        // The head is symmetric, so the right ear is the left with left-right harmonics flipped.
        const ODD: [bool; CH] = [false, true, false, false, true, true, false, false, false, true, true, true, false, false, false, false];
        l.fill(0.0); r.fill(0.0);
        for c in 0..CH {
            let h = &mut self.hist[c];
            h.copy_within(BLOCK.., 0);
            h[TAPS..].copy_from_slice(&bus[c]);
            let fir = &self.fir[c];
            for k in 0..BLOCK {
                let x: &[f32; TAPS] = h[k + 1..k + 1 + TAPS].try_into().unwrap();
                let mut acc = [0f32; 8];
                for i in 0..TAPS / 8 { for j in 0..8 { acc[j] += x[i * 8 + j] * fir[i * 8 + j]; } }
                let v = acc[0] + acc[1] + acc[2] + acc[3] + acc[4] + acc[5] + acc[6] + acc[7];
                l[k] += v;
                if ODD[c] { r[k] -= v } else { r[k] += v }
            }
        }
    }
    /// Response of both ears to a click from one direction, for testing.
    pub fn click(&mut self, az: f32, el: f32) -> (Vec<f32>, Vec<f32>) {
        let e = encode(super::ambi::dir(az, el));
        let (mut a, mut b) = (vec![], vec![]);
        for n in 0..3 { let mut bus = [[0.0; BLOCK]; CH]; if n == 0 { for c in 0..CH { bus[c][0] = e[c]; } } let (mut l, mut r) = ([0.0; BLOCK], [0.0; BLOCK]); self.process(&bus, &mut l, &mut r); a.extend(l); b.extend(r); }
        (a, b)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn lowpassed_delay(a: &[f32], b: &[f32]) -> f32 { // interaural delay by cross-correlation of the low band
        let lp = |x: &[f32]| { let (mut z, mut y) = (0.0, 0.0); x.iter().map(|v| { z += 0.12 * (v - z); y += 0.12 * (z - y); y }).collect::<Vec<f32>>() };
        let pad = |x: &[f32]| { let mut v = vec![0.0; 80]; v.extend(x); v.resize(x.len() + 160, 0.0); lp(&v) };
        let (a, b) = (pad(a), pad(b));
        (-60i32..=60).map(|d| (d, (70..450).map(|i| a[i] * b[(i as i32 + d) as usize]).sum::<f32>())).max_by(|x, y| x.1.total_cmp(&y.1)).unwrap().0 as f32
    }
    fn en(x: &[f32]) -> f32 { 10.0 * x.iter().map(|v| v * v).sum::<f32>().log10() }
    #[test]
    fn sphere_is_transparent_at_low_frequency() { for ct in [-1.0, 0.0, 1.0] { let m = mag(sphere(0.02, ct)); assert!((m - 1.0).abs() < 0.03, "{m}"); } }
    #[test]
    fn sphere_doubles_pressure_facing_the_source() { let m = mag(sphere(25.0, 1.0)); assert!((m - 2.0).abs() < 0.12, "{m}"); }
    #[test]
    fn ears_agree_in_front_and_differ_at_the_side() {
        let mut b = Binaural::new(48000.0);
        let (l, r) = b.click(0.0, 0.0);
        assert!(l.iter().zip(&r).all(|(a, b)| (a - b).abs() < 1e-5));
        let (l, r) = Binaural::new(48000.0).click(PI as f32 / 2.0, 0.0);
        let d = lowpassed_delay(&l, &r);
        let ild = en(&l) - en(&r);
        println!("side: delay {d} samples ({:.2} ms), level {ild:.1} dB", d / 48.0);
        assert!(d > 26.0 && d < 48.0, "delay {d}"); // 0.55 to 1.0 ms at low frequency
        assert!(ild > 5.0 && ild < 22.0, "level {ild}");
    }
    #[test]
    fn timbre_stays_level() {
        // Average level over directions should not vary much from bass to treble.
        let mut lev = vec![];
        for k in 0..24 { let (l, _) = Binaural::new(48000.0).click(k as f32 * 0.2618, 0.0); lev.push(en(&l)); }
        let (a, b) = lev.iter().fold((99f32, -99f32), |(a, b), x| (a.min(*x), b.max(*x)));
        println!("level around the head {a:.1}..{b:.1} dB");
        assert!(b - a < 22.0);
    }
}
