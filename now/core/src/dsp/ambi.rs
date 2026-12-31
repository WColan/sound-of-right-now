//! Third-order ambisonics (ACN order, N3D gain). The whole mix lives as directions on a
//! sphere; headphones, stereo or a ring of speakers are just different decodes of it.

pub const CH: usize = 16;

pub fn dir(az: f32, el: f32) -> [f32; 3] {
    [az.cos() * el.cos(), az.sin() * el.cos(), el.sin()]
}

pub fn encode(d: [f32; 3]) -> [f32; CH] {
    let [x, y, z] = d;
    let s = |v: f32| v.sqrt();
    [
        1.0,
        s(3.0) * y, s(3.0) * z, s(3.0) * x,
        s(15.0) * x * y, s(15.0) * y * z, s(5.0) / 2.0 * (3.0 * z * z - 1.0), s(15.0) * x * z, s(15.0) / 2.0 * (x * x - y * y),
        s(35.0 / 8.0) * y * (3.0 * x * x - y * y), s(105.0) * x * y * z, s(21.0 / 8.0) * y * (5.0 * z * z - 1.0),
        s(7.0) / 2.0 * z * (5.0 * z * z - 3.0), s(21.0 / 8.0) * x * (5.0 * z * z - 1.0),
        s(105.0) / 2.0 * z * (x * x - y * y), s(35.0 / 8.0) * x * (x * x - 3.0 * y * y),
    ]
}

/// A source with `size` 0..1: larger sources blur across the sphere.
pub fn encode_wide(az: f32, el: f32, size: f32) -> [f32; CH] {
    let mut e = encode(dir(az, el));
    let k = 1.0 - size.clamp(0.0, 1.0);
    for (i, v) in e.iter_mut().enumerate() {
        *v *= match i { 0 => 1.0, 1..=3 => 0.35 + 0.65 * k, 4..=8 => k, _ => k * k };
    }
    e
}

/// Order weights that keep energy concentrated in front of each speaker.
pub const MAX_RE: [f32; 4] = [1.0, 0.861, 0.612, 0.305];
pub fn order(ch: usize) -> usize { match ch { 0 => 0, 1..=3 => 1, 4..=8 => 2, _ => 3 } }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn n3d_norm() {
        // For N3D the squared channels sum to (order+1)^2 in every direction.
        for (az, el) in [(0.0, 0.0), (1.0, 0.3), (-2.5, -0.9), (3.0, 1.4)] {
            let e: f32 = encode(dir(az, el)).iter().map(|x| x * x).sum();
            assert!((e - 16.0).abs() < 1e-3, "{e}");
        }
    }
}
