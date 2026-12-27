//! What is known about a place and moment (`World`), and what it feels like (`Sense`).
//! Any World field may be NaN. Every Sense field is always finite.

use crate::sky::{sky, Sky};

macro_rules! world {
    ($($(#[$m:meta])* $f:ident),* $(,)?) => {
        #[derive(Clone, Copy, Debug)]
        #[repr(C)]
        pub struct World { $($(#[$m])* pub $f: f64),* }
        pub const FIELDS: &[&str] = &[$(stringify!($f)),*];
        impl Default for World { fn default() -> Self { World { $($f: f64::NAN),* } } }
        impl World {
            pub fn set(&mut self, name: &str, v: f64) -> bool {
                match name { $(stringify!($f) => { self.$f = v; true })* _ => false }
            }
            pub fn from_slice(x: &[f64]) -> Self {
                let mut w = World::default();
                let mut it = x.iter().copied();
                $( w.$f = it.next().unwrap_or(f64::NAN); )*
                w
            }
        }
    };
}

world! {
    /// Degrees. Rounded to about 10 km before they reach the composer.
    lat, lon,
    // Bundled: slow facts about the place
    elevation, temp_month, temp_year, temp_range, rain_month, rain_year, rain_wettest, rain_driest,
    pop_density, coast_km, lang_stress, lang_mora, lang_tone, lang_diversity,
    // Live: the moment
    temp, feels, humidity, rain, snow, cloud, pressure, pressure_trend, wind, wind_dir, gust,
    visibility, cape, thunder, aod, pm25, dust,
    wave_height, wave_period, wave_dir, sea_temp,
    kp, quake_mag, quake_km, quake_hours, birds,
    // Compared with other years on this date
    temp_z, rain_z, dry_days,
}

/// Everything that can push a musical decision. Decisions are sums of these, and the
/// same terms are shown to anyone who asks why, so the explanation cannot drift from the music.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Drive { Base, Chance, Daylight, Comfort, LowSun, Season, Warmth, Cold, Heat, Storm, Falling, Night, Haze, Rain, Snow, Wind, People, Green, Dry, Open, Humid, Aurora, High, Sea, Rarity, Place }
pub const DRIVES: &[&str] = &["base", "chance", "daylight", "comfort", "lowsun", "season", "warmth", "cold", "heat", "storm", "falling", "night", "haze", "rain", "snow", "wind", "people", "green", "dry", "open", "humid", "aurora", "high", "sea", "rarity", "place"];
pub type Terms = Vec<(Drive, f32)>;
pub fn total(t: &[(Drive, f32)]) -> f32 { let mut it = t.iter(); let mut x = it.next().map_or(0.0, |v| v.1); for v in it { x += v.1; } x }

fn or(x: f64, d: f64) -> f64 { if x.is_finite() { x } else { d } }
pub fn sstep(a: f64, b: f64, x: f64) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    (t * t * (3.0 - 2.0 * t)) as f32
}
fn lin(a: f64, b: f64, x: f64) -> f32 { (((x - a) / (b - a)).clamp(0.0, 1.0)) as f32 }

#[derive(Clone, Debug)]
pub struct Sense {
    pub lat: f64,
    pub lon: f64,
    pub sky: Sky,
    /// Daylight reaching the ground
    pub light: f32,
    /// Low sun: dawn and dusk
    pub golden: f32,
    pub night: f32,
    pub morning: bool,
    /// Cold 0 .. hot 1, as felt
    pub warmth: f32,
    /// How pleasant it is to be outside
    pub ease: f32,
    pub cloud: f32,
    pub wet: f32,
    pub rain: f32,
    pub snow: f32,
    pub wind: f32,
    pub gust: f32,
    /// Compass bearing the wind comes from
    pub wind_dir: f32,
    pub haze: f32,
    pub storm: f32,
    pub falling: f32,
    pub sea: f32,
    pub wave_period: f32,
    pub wave: f32,
    pub open: f32,
    pub high: f32,
    pub green: f32,
    pub arid: f32,
    pub human: f32,
    pub birds: f32,
    pub insects: f32,
    pub temp_c: f32,
    /// -1 depth of the lean season .. 1 height of the lush season
    pub season: f32,
    /// How unusual now is, for here
    pub rarity: f32,
    pub aurora: f32,
    pub quake: f32,
    pub energy: f32,
    pub why_energy: Terms,
    pub stress: f32,
    pub mora: f32,
    pub tone: f32,
    pub diversity: f32,
}

impl Sense {
    pub fn new(w: &World, unix: f64) -> Sense {
        let lat = or(w.lat, 0.0).clamp(-90.0, 90.0);
        // One name for each meridian, so both sides of the date line are the same place.
        let lon = or(w.lon, 0.0);
        let lon = if (-180.0..180.0).contains(&lon) { lon } else { (lon + 180.0).rem_euclid(360.0) - 180.0 };
        let s = sky(unix, lat, lon);
        let alat = lat.abs();
        // Fallback climate from latitude alone, so even a total outage has a season.
        let hemi_summer = (s.sun.dec * lat.signum() / 23.44).clamp(-1.0, 1.0);
        let elev = or(w.elevation, 100.0);
        let clim_year = or(w.temp_year, 27.0 - 0.0085 * alat * alat - elev.max(0.0) * 0.006);
        let clim_range = or(w.temp_range, 2.0 + alat * 0.5);
        let clim_month = or(w.temp_month, clim_year + hemi_summer * clim_range * 0.5);
        let diurnal = (s.sun.alt / 60.0).clamp(-0.6, 1.0) * 4.0;
        let temp = or(w.temp, clim_month + diurnal);
        let feels = or(w.feels, temp);
        let rain_year = or(w.rain_year, 900.0).max(1.0);
        let rain_month = or(w.rain_month, rain_year / 12.0);
        let hum = or(w.humidity, 45.0 + 35.0 * (rain_month / 150.0).clamp(0.0, 1.0));
        let cloud = lin(0.0, 100.0, or(w.cloud, 30.0 + 35.0 * (rain_month / 150.0).clamp(0.0, 1.0)));
        let rain_mm = or(w.rain, 0.0).max(0.0);
        let snow_cm = or(w.snow, 0.0).max(0.0);
        let wind = or(w.wind, 3.5).max(0.0);
        let gust = or(w.gust, wind * 1.5).max(wind);
        let mut coast = or(w.coast_km, 200.0);
        if coast < 0.0 && (coast > -10.0 || or(w.elevation, 0.0) > 1.0) { coast = 0.0; }
        let sea = if coast < 0.0 { 1.0 } else { (-coast / 14.0).exp() as f32 };
        let light = sstep(-7.0, 38.0, s.sun.alt) * (1.0 - 0.5 * cloud * cloud);
        let night = 1.0 - sstep(-14.0, -1.0, s.sun.alt);
        let golden = sstep(-7.0, -0.5, s.sun.alt) * (1.0 - sstep(4.0, 15.0, s.sun.alt));
        let warmth = lin(-22.0, 42.0, feels);
        let rain = if rain_mm <= 0.02 { 0.0 } else { (((rain_mm / 0.1).ln() + 1.6) / 6.6).clamp(0.12, 1.0) as f32 };
        let snow = if snow_cm <= 0.01 { 0.0 } else { (0.35 + snow_cm / 3.0).min(1.0) as f32 };
        let cape = or(w.cape, 0.0);
        let thunder = or(w.thunder, 0.0) as f32;
        let storm = (thunder * 0.75 + lin(800.0, 3500.0, cape) * rain * 0.6 + sstep(17.0, 32.0, gust) * 0.6).clamp(0.0, 1.0);
        let dust = or(w.dust, 0.0);
        let aod = or(w.aod, 0.12);
        let haze = (lin(0.1, 1.3, aod) * 0.7 + lin(12.0, 180.0, or(w.pm25, 10.0)) * 0.5 + lin(60.0, 600.0, dust) * 0.5
            + (1.0 - lin(500.0, 9000.0, or(w.visibility, 20000.0))) * 0.4).clamp(0.0, 1.0);
        // Plant growth limited by whichever is scarcer, heat or water (after Lieth's Miami model).
        let npp = (3000.0 / (1.0 + (1.315 - 0.119 * clim_year).exp())).min(3000.0 * (1.0 - (-0.000664 * rain_year).exp()));
        let green = lin(150.0, 2100.0, npp) * if coast < 0.0 { 0.0 } else { 1.0 };
        let arid = (1.0 - lin(120.0, 650.0, rain_year)) * lin(-2.0, 14.0, clim_year);
        let wettest = or(w.rain_wettest, rain_month).max(1.0);
        let driest = or(w.rain_driest, rain_month).min(wettest);
        let wet_season = if wettest - driest > 40.0 { ((rain_month - driest) / (wettest - driest) * 2.0 - 1.0).clamp(-1.0, 1.0) } else { 0.0 };
        let tropical = 1.0 - lin(14.0, 34.0, alat) as f64;
        let season = (hemi_summer * (1.0 - tropical) + wet_season * tropical) as f32;
        let human = lin(0.0, 4.2, (or(w.pop_density, 20.0).max(0.0) + 1.0).log10());
        let dawn = if s.solar_time < 12.0 { golden } else { golden * 0.45 };
        let season_life = 0.35 + 0.65 * ((season + 0.4) / 1.4).clamp(0.0, 1.0);
        let birds = (or(w.birds, (green * 0.7 + sea * 0.2) as f64) as f32 * (dawn + (light * 0.4)) * season_life
            * lin(-8.0, 8.0, temp) * (1.0 - rain * 0.8) * (1.0 - lin(8.0, 16.0, wind) * 0.8)).clamp(0.0, 1.0);
        let insects = (lin(11.0, 24.0, temp) * (0.25 + green * 0.75) * (night * 0.9 + golden * 0.5 + (warmth - 0.75).max(0.0) * light)
            * (1.0 - rain * 0.9) * (1.0 - lin(6.0, 13.0, wind) * 0.8)).clamp(0.0, 1.0);
        let ease = ((-((feels - 22.0) / 13.0).powi(2)).exp() as f32) * (1.0 - rain * 0.35) * (1.0 - storm * 0.6) * (1.0 - haze * 0.4);
        let z = or(w.temp_z, (temp - clim_month - diurnal) / 6.0).abs();
        let rz = or(w.rain_z, 0.0).max(0.0);
        let first_rain = if rain > 0.0 { lin(8.0, 60.0, or(w.dry_days, 0.0)) } else { 0.0 };
        let maglat = alat + 8.0 * ((lon + 72.0) * 0.01745).cos() * lat.signum() * 0.6;
        let kp = or(w.kp, 2.0);
        let aurora = lin(0.0, 14.0, maglat - (67.0 - 2.4 * kp)) * lin(1.0, 6.0, kp).max(0.15) * night * (1.0 - cloud * 0.6);
        let qd = or(w.quake_km, 1e5);
        let quake = (lin(2.0, 8.0, or(w.quake_mag, 0.0) - 1.6 * (qd / 100.0 + 1.0).log10()) * (1.0 - lin(0.0, 24.0, or(w.quake_hours, 99.0)))).clamp(0.0, 1.0);
        let celestial = (1.0 - lin(0.0, 1.5, s.quarter_dist)) * 0.5 + (1.0 - lin(0.4, 2.0, s.conjunction)) * 0.35
            + sstep(0.985, 1.0, s.moon_lit) * (1.0 - lin(56.5, 58.5, s.moon.dist)) * 0.5;
        let rarity = (lin(0.9, 2.9, z) * 0.75 + lin(1.0, 4.0, rz) * 0.45 + first_rain * 0.5 + storm * 0.25 + aurora * 0.5 + quake * 0.4 + celestial)
            .clamp(0.0, 1.0);
        let wind_n = ((wind / 17.0).clamp(0.0, 1.0) as f32).powf(0.75);
        let swelter = lin(31.0, 44.0, feels);
        let why_energy = vec![(Drive::Base, 0.10), (Drive::Daylight, light * 0.30), (Drive::Comfort, ease * 0.20), (Drive::Wind, wind_n * 0.22), (Drive::People, human * 0.18), (Drive::Storm, storm * 0.15), (Drive::Season, season * 0.10),
            (Drive::Heat, -swelter * 0.12), (Drive::Night, -night * 0.10), (Drive::Snow, -snow * 0.12), (Drive::Cold, -(1.0 - warmth) * 0.12)];
        let energy = total(&why_energy).clamp(0.0, 1.0);
        Sense {
            lat, lon, sky: s, light, golden, night, morning: s.solar_time < 12.0, warmth, ease, cloud,
            wet: (lin(25.0, 95.0, hum) * 0.7 + rain * 0.4).min(1.0),
            rain, snow, wind: wind_n, gust: lin(0.0, 18.0, gust - wind), wind_dir: or(w.wind_dir, 270.0) as f32,
            haze, storm, falling: lin(0.0, 6.0, -or(w.pressure_trend, 0.0)),
            sea, wave_period: or(w.wave_period, 7.0).clamp(3.0, 18.0) as f32,
            wave: lin(0.0, 4.0, or(w.wave_height, 0.8)) * sea,
            open: ((1.0 - green) * 0.5 + (1.0 - human) * 0.3 + sea * 0.35 + lin(200.0, 3000.0, elev) * 0.3).min(1.0),
            high: lin(300.0, 3800.0, elev), green, arid, human, birds, insects, temp_c: temp as f32,
            season, rarity, aurora, quake, energy, why_energy,
            stress: or(w.lang_stress, 0.5) as f32, mora: or(w.lang_mora, 0.15) as f32,
            tone: or(w.lang_tone, 0.2) as f32, diversity: or(w.lang_diversity, 0.3) as f32,
        }
    }
    /// Direction the listener faces: toward the noon sun.
    pub fn facing(&self) -> f64 { if self.lat >= 0.0 { 180.0 } else { 0.0 } }
    /// Compass bearing to azimuth in radians, positive to the left.
    pub fn az(&self, bearing: f64) -> f32 { (-(bearing - self.facing())).to_radians() as f32 }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_date_line_is_one_place() {
        let at = |lon| { let mut w = World::default(); w.lat = -16.8; w.lon = lon; format!("{:?}", Sense::new(&w, 1.8e9)) };
        assert_eq!(at(180.0), at(-180.0));
        assert_eq!(at(190.0), at(-170.0));
    }
    #[test]
    fn drives_are_named_in_order() { assert_eq!(DRIVES.len(), Drive::Place as usize + 1); assert_eq!(DRIVES[Drive::Wind as usize], "wind"); }
    #[test]
    fn survives_knowing_nothing() {
        for lat in [-90.0, -45.0, 0.0, 12.0, 90.0] {
            let mut w = World::default();
            w.lat = lat;
            w.lon = 180.0;
            for d in 0..24 {
                let s = Sense::new(&w, 1.75e9 + d as f64 * 86400.0 * 15.3);
                let t = format!("{s:?}");
                assert!(!t.contains("NaN") && !t.contains("inf"), "{t}");
            }
        }
        assert!(!format!("{:?}", Sense::new(&World::default(), 0.0)).contains("NaN"));
    }
}
