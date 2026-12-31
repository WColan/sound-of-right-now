//! Fixed moments used for listening tests.
use crate::world::World;

pub struct Scene { pub id: &'static str, pub title: &'static str, pub unix: f64, pub fields: &'static [(&'static str, f64)] }

impl Scene { pub fn world(&self) -> World { let mut w = World::default(); for (k, v) in self.fields { assert!(w.set(k, *v), "{k}"); } w } }

pub static SCENES: &[Scene] = &[
    Scene { id: "maine-july", title: "Coastal Maine, July afternoon, sunny 75F", unix: 1784745000.0, fields: &[
        ("lat", 43.9), ("lon", -69.6), ("elevation", 20.0), ("temp_month", 20.0), ("temp_year", 7.5), ("temp_range", 26.0), ("rain_month", 85.0), ("rain_year", 1150.0), ("rain_wettest", 115.0), ("rain_driest", 80.0),
        ("pop_density", 60.0), ("coast_km", 2.0), ("lang_stress", 0.95), ("lang_mora", 0.0), ("lang_tone", 0.0), ("lang_diversity", 0.2),
        ("temp", 24.0), ("feels", 24.0), ("humidity", 52.0), ("rain", 0.0), ("cloud", 8.0), ("pressure", 1020.0), ("pressure_trend", 0.3), ("wind", 4.0), ("wind_dir", 200.0), ("gust", 6.0), ("aod", 0.08), ("pm25", 5.0), ("wave_height", 0.7), ("wave_period", 8.0), ("kp", 2.0), ("temp_z", 0.3) ] },
    Scene { id: "maine-january", title: "Coastal Maine, January late afternoon, clear and bitter", unix: 1800132000.0, fields: &[
        ("lat", 43.9), ("lon", -69.6), ("elevation", 20.0), ("temp_month", -5.5), ("temp_year", 7.5), ("temp_range", 26.0), ("rain_month", 90.0), ("rain_year", 1150.0), ("rain_wettest", 115.0), ("rain_driest", 80.0),
        ("pop_density", 60.0), ("coast_km", 2.0), ("lang_stress", 0.95), ("lang_mora", 0.0), ("lang_tone", 0.0), ("lang_diversity", 0.2),
        ("temp", -11.0), ("feels", -18.0), ("humidity", 55.0), ("rain", 0.0), ("cloud", 15.0), ("pressure", 1028.0), ("pressure_trend", 1.0), ("wind", 5.0), ("wind_dir", 320.0), ("gust", 8.0), ("aod", 0.05), ("pm25", 6.0), ("wave_height", 1.1), ("wave_period", 7.0), ("kp", 3.0), ("temp_z", -0.9) ] },
    Scene { id: "delhi-june", title: "Delhi, June evening, 41C and hazy before the monsoon", unix: 1781530200.0, fields: &[
        ("lat", 28.6), ("lon", 77.2), ("elevation", 216.0), ("temp_month", 33.5), ("temp_year", 25.0), ("temp_range", 20.0), ("rain_month", 70.0), ("rain_year", 780.0), ("rain_wettest", 240.0), ("rain_driest", 5.0),
        ("pop_density", 12000.0), ("coast_km", 950.0), ("lang_stress", 0.3), ("lang_mora", 0.1), ("lang_tone", 0.1), ("lang_diversity", 0.8),
        ("temp", 41.0), ("feels", 44.0), ("humidity", 28.0), ("rain", 0.0), ("cloud", 20.0), ("pressure", 997.0), ("pressure_trend", -0.8), ("wind", 3.5), ("wind_dir", 280.0), ("gust", 7.0), ("aod", 0.95), ("pm25", 85.0), ("dust", 180.0), ("kp", 2.0), ("temp_z", 1.2) ] },
    Scene { id: "namibia-rain", title: "Windhoek, February, first storm after a dry spell", unix: 1802617200.0, fields: &[
        ("lat", -22.6), ("lon", 17.1), ("elevation", 1650.0), ("temp_month", 22.5), ("temp_year", 19.5), ("temp_range", 11.0), ("rain_month", 80.0), ("rain_year", 360.0), ("rain_wettest", 82.0), ("rain_driest", 0.5),
        ("pop_density", 30.0), ("coast_km", 270.0), ("lang_stress", 0.35), ("lang_mora", 0.2), ("lang_tone", 0.7), ("lang_diversity", 0.6),
        ("temp", 21.0), ("feels", 21.0), ("humidity", 78.0), ("rain", 4.5), ("cloud", 85.0), ("pressure", 1010.0), ("pressure_trend", -1.6), ("wind", 7.0), ("wind_dir", 60.0), ("gust", 15.0), ("cape", 1900.0), ("thunder", 0.6), ("aod", 0.15), ("pm25", 8.0), ("kp", 2.0), ("temp_z", -0.5), ("dry_days", 34.0), ("rain_z", 1.4) ] },
];
