//! Low-precision astronomy (good to a few arcminutes for the Sun, a fraction of
//! a degree for the Moon and planets). Needs no network and never fails.

use std::f64::consts::PI;
const D: f64 = PI / 180.0;

fn norm360(x: f64) -> f64 {
    x.rem_euclid(360.0)
}
/// Signed smallest angle a-b in degrees.
pub fn angle_diff(a: f64, b: f64) -> f64 {
    (a - b + 180.0).rem_euclid(360.0) - 180.0
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Body {
    /// Geocentric ecliptic longitude, latitude (degrees)
    pub lon: f64,
    pub lat: f64,
    /// AU for Sun and planets, Earth radii for the Moon
    pub dist: f64,
    /// Compass bearing (0 = north, 90 = east) and altitude for the observer
    pub az: f64,
    pub alt: f64,
    pub dec: f64,
}

pub const PLANETS: [&str; 7] = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
pub const PERIODS_YEARS: [f64; 7] = [0.2408, 0.6152, 1.8808, 11.862, 29.457, 84.01, 164.8];

#[derive(Clone, Copy, Debug, Default)]
pub struct Sky {
    pub sun: Body,
    pub moon: Body,
    pub planets: [Body; 7],
    /// 0 new, 0.5 full, 1 new
    pub moon_phase: f64,
    /// Lit fraction 0..1
    pub moon_lit: f64,
    /// Equilibrium tide: roughly -1..1, defined everywhere, even inland
    pub tide: f64,
    /// Its rate of change per hour
    pub tide_rate: f64,
    /// Spring (1) or neap (0)
    pub spring: f64,
    pub day_length_h: f64,
    /// Local solar time in hours
    pub solar_time: f64,
    /// Degrees to the nearest solstice or equinox (0 = today)
    pub quarter_dist: f64,
    /// Smallest separation between two bright planets or the Moon, degrees
    pub conjunction: f64,
}

pub fn julian_day(unix: f64) -> f64 {
    unix / 86400.0 + 2440587.5
}

fn obliquity(t: f64) -> f64 {
    23.439291 - 0.0130042 * t
}

fn sun_ecl(t: f64) -> (f64, f64) {
    let l0 = norm360(280.46646 + 36000.76983 * t);
    let m = norm360(357.52911 + 35999.05029 * t) * D;
    let e = 0.016708634 - 0.000042037 * t;
    let c = (1.914602 - 0.004817 * t) * m.sin() + 0.019993 * (2.0 * m).sin() + 0.000289 * (3.0 * m).sin();
    let nu = m + c * D;
    let r = 1.000001018 * (1.0 - e * e) / (1.0 + e * nu.cos());
    (norm360(l0 + c), r)
}

fn moon_ecl(t: f64) -> (f64, f64, f64) {
    let lp = 218.3164477 + 481267.88123421 * t;
    let d = (297.8501921 + 445267.1114034 * t) * D;
    let m = (357.5291092 + 35999.0502909 * t) * D;
    let mp = (134.9633964 + 477198.8675055 * t) * D;
    let f = (93.272095 + 483202.0175233 * t) * D;
    let lon = lp
        + 6.288774 * mp.sin()
        + 1.274027 * (2.0 * d - mp).sin()
        + 0.658314 * (2.0 * d).sin()
        + 0.213618 * (2.0 * mp).sin()
        - 0.185116 * m.sin()
        - 0.114332 * (2.0 * f).sin()
        + 0.058793 * (2.0 * d - 2.0 * mp).sin()
        + 0.057066 * (2.0 * d - m - mp).sin()
        + 0.053322 * (2.0 * d + mp).sin()
        + 0.045758 * (2.0 * d - m).sin()
        - 0.040923 * (m - mp).sin()
        - 0.034720 * d.sin()
        - 0.030383 * (m + mp).sin();
    let lat = 5.128122 * f.sin()
        + 0.280602 * (mp + f).sin()
        + 0.277693 * (mp - f).sin()
        + 0.173237 * (2.0 * d - f).sin()
        + 0.055413 * (2.0 * d - mp + f).sin()
        + 0.046271 * (2.0 * d - mp - f).sin();
    let km = 385000.56 - 20905.355 * mp.cos() - 3699.111 * (2.0 * d - mp).cos()
        - 2955.968 * (2.0 * d).cos() - 569.925 * (2.0 * mp).cos();
    (norm360(lon), lat, km / 6378.14)
}

/// a, e, i, L, long. perihelion, long. node, with rates per century (JPL, 1800-2050)
const EL: [[f64; 12]; 8] = [
    [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
    [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
    [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
    [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
    [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
    [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
    [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
];

fn helio(i: usize, t: f64) -> [f64; 3] {
    let q = |k: usize| EL[i][k] + EL[i][k + 6] * t;
    let (a, e, inc, l, wp, node) = (q(0), q(1), q(2) * D, q(3), q(4), q(5));
    let m = angle_diff(l, wp) * D;
    let w = (wp - node) * D;
    let o = node * D;
    let mut ea = m + e * m.sin();
    for _ in 0..6 {
        ea -= (ea - e * ea.sin() - m) / (1.0 - e * ea.cos());
    }
    let xp = a * (ea.cos() - e);
    let yp = a * (1.0 - e * e).sqrt() * ea.sin();
    let (cw, sw, co, so, ci, si) = (w.cos(), w.sin(), o.cos(), o.sin(), inc.cos(), inc.sin());
    [
        (cw * co - sw * so * ci) * xp + (-sw * co - cw * so * ci) * yp,
        (cw * so + sw * co * ci) * xp + (-sw * so + cw * co * ci) * yp,
        sw * si * xp + cw * si * yp,
    ]
}

fn place(lon: f64, lat: f64, dist: f64, t: f64, gmst: f64, olat: f64, olon: f64) -> Body {
    let e = obliquity(t) * D;
    let (l, b) = (lon * D, lat * D);
    let ra = (l.sin() * e.cos() - b.tan() * e.sin()).atan2(l.cos());
    let dec = (b.sin() * e.cos() + b.cos() * e.sin() * l.sin()).clamp(-1.0, 1.0).asin();
    let h = (gmst + olon) * D - ra;
    let p = olat * D;
    let alt = (p.sin() * dec.sin() + p.cos() * dec.cos() * h.cos()).clamp(-1.0, 1.0).asin();
    let az = (-h.sin() * dec.cos()).atan2(dec.sin() * p.cos() - dec.cos() * p.sin() * h.cos());
    Body { lon, lat, dist, az: norm360(az / D), alt: alt / D, dec: dec / D }
}

fn tide_at(unix: f64, lat: f64, lon: f64) -> f64 {
    let jd = julian_day(unix);
    let t = (jd - 2451545.0) / 36525.0;
    let gmst = norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0));
    let (ml, mb, md) = moon_ecl(t);
    let (sl, sr) = sun_ecl(t);
    let m = place(ml, mb, md, t, gmst, lat, lon);
    let s = place(sl, 0.0, sr, t, gmst, lat, lon);
    let p2 = |alt: f64| 1.5 * (alt * D).sin().powi(2) - 0.5;
    p2(m.alt) * (60.27 / md).powi(3) + 0.46 * p2(s.alt) / sr.powi(3)
}

pub fn sky(unix: f64, lat: f64, lon: f64) -> Sky {
    let jd = julian_day(unix);
    let t = (jd - 2451545.0) / 36525.0;
    let gmst = norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0));
    let (slon, sr) = sun_ecl(t);
    let (mlon, mlat, md) = moon_ecl(t);
    let sun = place(slon, 0.0, sr, t, gmst, lat, lon);
    let moon = place(mlon, mlat, md, t, gmst, lat, lon);
    let earth = helio(2, t);
    let mut planets = [Body::default(); 7];
    for (k, &i) in [0usize, 1, 3, 4, 5, 6, 7].iter().enumerate() {
        let p = helio(i, t);
        let (x, y, z) = (p[0] - earth[0], p[1] - earth[1], p[2] - earth[2]);
        let r = (x * x + y * y + z * z).sqrt();
        // Elements are J2000; carry precession so longitudes match the Sun's.
        planets[k] = place(norm360(y.atan2(x) / D + 1.397 * t), (z / r).asin() / D, r, t, gmst, lat, lon);
    }
    let elong = norm360(mlon - slon);
    let moon_lit = (1.0 - (elong * D).cos() * (mlat * D).cos()) / 2.0;
    let tide = tide_at(unix, lat, lon);
    let tide_rate = tide_at(unix + 1800.0, lat, lon) - tide_at(unix - 1800.0, lat, lon);
    let ch = ((-0.833 * D).sin() - (lat * D).sin() * (sun.dec * D).sin()) / ((lat * D).cos() * (sun.dec * D).cos()).max(1e-6);
    let day_length_h = if ch >= 1.0 { 0.0 } else if ch <= -1.0 { 24.0 } else { 2.0 * ch.acos() / D / 15.0 };
    // Hour angle of the Sun gives solar time without needing a time zone.
    let e = obliquity(t) * D;
    let ra = (sun.lon * D).sin().mul_add(e.cos(), 0.0).atan2((sun.lon * D).cos()) / D;
    let solar_time = (angle_diff(gmst + lon, ra) / 15.0 + 12.0).rem_euclid(24.0);
    let quarter_dist = (0..4).map(|q| angle_diff(slon, q as f64 * 90.0).abs()).fold(360.0, f64::min);
    let bright: Vec<Body> = planets[..5].iter().copied().chain([moon]).collect();
    let mut conj = 180.0f64;
    for i in 0..bright.len() {
        for j in 0..i {
            let (a, b) = (bright[i], bright[j]);
            let dx = angle_diff(a.lon, b.lon) * (a.lat * D).cos();
            conj = conj.min((dx * dx + (a.lat - b.lat).powi(2)).sqrt());
        }
    }
    Sky {
        sun, moon, planets,
        moon_phase: elong / 360.0,
        moon_lit,
        tide, tide_rate,
        spring: ((2.0 * elong * D).cos() * 0.5 + 0.5),
        day_length_h, solar_time, quarter_dist,
        conjunction: conj,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn unix(y: i64, m: i64, d: i64, h: f64) -> f64 {
        // days from civil
        let y2 = if m <= 2 { y - 1 } else { y };
        let era = y2.div_euclid(400);
        let yoe = y2 - era * 400;
        let doy = (153 * (m + if m > 2 { -3 } else { 9 }) + 2) / 5 + d - 1;
        let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        ((era * 146097 + doe - 719468) as f64) * 86400.0 + h * 3600.0
    }
    #[test]
    fn meeus_moon_example() {
        // Meeus example 47.a: 1992 April 12, 0h TD
        let t = (2448724.5 - 2451545.0) / 36525.0;
        let (lon, lat, r) = moon_ecl(t);
        assert!((lon - 133.162655).abs() < 0.15, "{lon}");
        assert!((lat + 3.229126).abs() < 0.15, "{lat}");
        assert!((r * 6378.14 - 368409.7).abs() < 800.0);
    }
    #[test]
    fn meeus_sun_example() {
        // Meeus example 25.a: 1992 October 13, 0h TD, true longitude 199.90988
        let t = (2448908.5 - 2451545.0) / 36525.0;
        assert!((sun_ecl(t).0 - 199.90988).abs() < 0.01);
    }
    #[test]
    fn equinox_noon_at_equator_is_overhead() {
        let s = sky(unix(2024, 3, 20, 12.1), 0.0, 0.0);
        assert!(s.sun.alt > 87.0, "{}", s.sun.alt);
        assert!((s.day_length_h - 12.1).abs() < 0.1);
    }
    #[test]
    fn great_conjunction_2020() {
        // Jupiter and Saturn were about 0.1 degrees apart on 21 December 2020.
        let s = sky(unix(2020, 12, 21, 18.0), 40.0, 0.0);
        let sep = angle_diff(s.planets[3].lon, s.planets[4].lon).abs();
        assert!(sep < 0.4, "{sep}");
        assert!(s.quarter_dist < 1.0);
    }
    #[test]
    fn full_moon_jan_2024() {
        let s = sky(unix(2024, 1, 25, 17.9), 51.0, 0.0);
        assert!((s.moon_phase - 0.5).abs() < 0.01 && s.moon_lit > 0.99);
    }
    #[test]
    fn poles_and_everywhere_finite() {
        for lat in [-90.0, -66.5, 0.0, 45.0, 90.0] {
            for lon in [-180.0, 0.0, 179.99] {
                for k in 0..50 {
                    let s = sky(1.7e9 + k as f64 * 1e6, lat, lon);
                    for v in [s.sun.alt, s.sun.az, s.moon.alt, s.tide, s.day_length_h, s.solar_time, s.planets[6].az] {
                        assert!(v.is_finite());
                    }
                }
            }
        }
    }
}
