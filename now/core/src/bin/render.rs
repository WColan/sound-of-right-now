//! render <scene|all> <seconds> <outdir> [--at N] [--solo role,..] [--offset s]
//! render plan <scene>        describe the next chapters without audio
//! render calibrate           measure each instrument
use now_core::dsp::instruments::*;
use now_core::dsp::perc::Perc;
use now_core::dsp::BLOCK;
use now_core::engine::Engine;
use now_core::rng::Rng;
use now_core::scenes::SCENES;
use now_core::score::*;
use now_core::world::Sense;
use std::io::Write;

const SR: f32 = 48000.0;

fn wav(path: &str, ch: &[Vec<f32>]) {
    let n = ch[0].len(); let c = ch.len();
    let mut b = Vec::with_capacity(44 + n * c * 3);
    let data = (n * c * 3) as u32;
    b.extend(b"RIFF"); b.extend((36 + data).to_le_bytes()); b.extend(b"WAVEfmt "); b.extend(16u32.to_le_bytes());
    b.extend(1u16.to_le_bytes()); b.extend((c as u16).to_le_bytes()); b.extend((SR as u32).to_le_bytes()); b.extend((SR as u32 * c as u32 * 3).to_le_bytes());
    b.extend(((c * 3) as u16).to_le_bytes()); b.extend(24u16.to_le_bytes()); b.extend(b"data"); b.extend(data.to_le_bytes());
    for i in 0..n { for x in ch { let v = (x[i].clamp(-1.0, 1.0) * 8388607.0) as i32; b.extend(&v.to_le_bytes()[..3]); } }
    std::fs::File::create(path).unwrap().write_all(&b).unwrap();
}

/// K-weighted level (BS.1770 pre-filter) over the loudest 400 ms
fn klevel(x: &[f32]) -> f32 {
    let mut y = x.to_vec();
    for (b, a) in [([1.53512485958697f64, -2.69169618940638, 1.19839281085285], [-1.69065929318241f64, 0.73248077421585]), ([1.0, -2.0, 1.0], [-1.99004745483398, 0.99007225036621])] {
        let (mut x1, mut x2, mut y1, mut y2) = (0.0, 0.0, 0.0, 0.0);
        for v in y.iter_mut() { let x0 = *v as f64; let o = b[0] * x0 + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x0; y2 = y1; y1 = o; *v = o as f32; }
    }
    let w = (0.4 * SR) as usize;
    y.chunks(w / 4).collect::<Vec<_>>().windows(4).map(|c| c.iter().flat_map(|x| x.iter()).map(|v| v * v).sum::<f32>() / w as f32).fold(1e-12, f32::max).log10() * 10.0 - 0.691
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let opt = |k: &str| a.iter().position(|x| x == k).and_then(|i| a.get(i + 1)).cloned();
    match a.first().map(|s| s.as_str()) {
        Some("calibrate") => {
            for i in ALL {
                let mut row = vec![];
                for m in [48.0, 60.0, 72.0, 84.0] {
                    let m = if matches!(i, Inst::Sub | Inst::Upright) { m - 16.0 } else { m };
                    let mut r = Rng::new(3);
                    let mut out = vec![0f32; SR as usize * 3];
                    let (mut s, mut u, mut p) = (None, None, None);
                    if i.perc() { p = Some(Perc::new(i, m, 0.6, 0.5, &mut r, SR)) } else if i.sustained() { u = Some(Sustain::new(i, m, 0.6, 2.8, 0.4, 0.5, 0.5, 0.0, &mut r, SR)) } else { s = Some(Struck::new(i, m, 0.6, 3.0, 0.5, &mut r, SR)) }
                    for c in out.chunks_mut(BLOCK) { if let Some(x) = &mut s { x.render(c); } if let Some(x) = &mut u { x.render(c); } if let Some(x) = &mut p { x.render(c); } }
                    row.push((klevel(&out), out.iter().fold(0f32, |a, b| a.max(b.abs()))));
                }
                let mean = row.iter().map(|x| x.0).sum::<f32>() / 4.0;
                println!("{:<11} mean {:6.1}  {}", format!("{i:?}"), mean, row.iter().map(|(k, p)| format!("{k:6.1}/{p:.2}")).collect::<Vec<_>>().join("  "));
            }
        }
        Some("plan") => {
            for sc in SCENES.iter().filter(|s| a.get(1).map_or(true, |x| x == s.id || x == "all")) {
                println!("\n== {}", sc.title);
                let s = Sense::new(&sc.world(), sc.unix);
                println!("sun {:.0} moonlit {:.2} light {:.2} gold {:.2} night {:.2} warm {:.2} ease {:.2} wet {:.2} rain {:.2} wind {:.2} haze {:.2} storm {:.2} open {:.2} green {:.2} arid {:.2} human {:.2} birds {:.2} bugs {:.2} season {:.2} rarity {:.2} energy {:.2}", s.sky.sun.alt, s.sky.moon_lit, s.light, s.golden, s.night, s.warmth, s.ease, s.wet, s.rain, s.wind, s.haze, s.storm, s.open, s.green, s.arid, s.human, s.birds, s.insects, s.season, s.rarity, s.energy);
                println!("theme {:?}", theme(&s).iter().map(|t| (t.at, t.step)).collect::<Vec<_>>());
                let i0 = (sc.unix / CHAPTER) as i64;
                for k in 0..5 {
                    let c = Composer::new(s.clone(), i0 + k);
                    let c = &c.ch;
                    println!("  {:.0}bpm {}/{} key {} {:?} {:?} col {:.2} peak {:.2} strange {:?} | {}", 60.0 / c.beat, c.beats, c.sub, c.key, c.mode, c.cyc, c.colour, c.shape.iter().copied().fold(0.0, f32::max), c.strange,
                        c.parts.iter().enumerate().filter_map(|(i, p)| p.as_ref().map(|p| format!("{}:{:?}@{:.2}", ["gr", "bed", "pul", "cnt", "lead", "ans", "bass", "beat", "sky", "rain"][i], p.inst, p.enter))).collect::<Vec<_>>().join(" "));
                }
            }
        }
        Some(which) => {
            let secs: f32 = a.get(1).and_then(|x| x.parse().ok()).unwrap_or(60.0);
            let dir = a.get(2).cloned().unwrap_or("renders".into());
            std::fs::create_dir_all(&dir).unwrap();
            let offset: f64 = opt("--offset").and_then(|x| x.parse().ok()).unwrap_or(0.0);
            for sc in SCENES.iter().filter(|s| which == "all" || which == s.id) {
                let start = if opt("--at").is_some() { (sc.unix / CHAPTER).floor() * CHAPTER + opt("--at").unwrap().parse::<f64>().unwrap() } else { sc.unix + offset };
                let t = std::time::Instant::now();
                let mut e = Engine::new(SR, sc.world(), start);
                if let Some(s) = opt("--solo") { for m in e.mute.iter_mut() { *m = true; } for k in s.split(',') { e.mute[k.parse::<usize>().unwrap()] = false; } }
                let blocks = (secs * SR) as usize / BLOCK;
                let (mut l, mut r) = (vec![], vec![]);
                let (mut bl, mut br) = ([0f32; BLOCK], [0f32; BLOCK]);
                let (mut peak_v, mut notes) = (0, 0);
                let mut log = String::new();
                for b in 0..blocks {
                    if b as f32 > blocks as f32 - 4.0 * SR / BLOCK as f32 { e.fade_to = 0.0; }
                    e.stereo(&mut bl, &mut br);
                    peak_v = peak_v.max(e.voices());
                    notes += e.heard.len();
                    for h in e.heard.drain(..) { log += &format!("[{:.2},{},{:.1},{:.2},{:.2},{:.2},{:.1}],", b as f32 * BLOCK as f32 / SR, h.role as u8, h.midi, h.vel * h.gain, h.az, h.el, h.dur); }
                    l.extend(bl); r.extend(br);
                }
                let el = t.elapsed().as_secs_f32();
                wav(&format!("{dir}/{}.wav", sc.id), &[l, r]);
                let s = &e.sense;
                let j = format!("{{\"id\":\"{}\",\"title\":\"{}\",\"beat\":{:.4},\"s\":{{\"alt\":{:.1},\"light\":{:.3},\"golden\":{:.3},\"night\":{:.3},\"warmth\":{:.3},\"cloud\":{:.3},\"rain\":{:.3},\"wind\":{:.3},\"haze\":{:.3},\"storm\":{:.3},\"green\":{:.3},\"human\":{:.3},\"sea\":{:.3},\"snow\":{:.3},\"energy\":{:.3},\"sunaz\":{:.3}}},\"notes\":[{}]}}", sc.id, sc.title, e.comp.ch.beat, s.sky.sun.alt, s.light, s.golden, s.night, s.warmth, s.cloud, s.rain, s.wind, s.haze, s.storm, s.green, s.human, s.sea, s.snow, s.energy, s.az(s.sky.sun.az), log.trim_end_matches(','));
                std::fs::write(format!("{dir}/{}.json", sc.id), j).unwrap();
                println!("{:<14} {:.0}s in {:.2}s ({:.0}x realtime) max voices {} notes/s {:.1}", sc.id, secs, el, secs / el, peak_v, notes as f32 / secs);
            }
        }
        _ => eprintln!("render <scene|all|plan|calibrate>"),
    }
}
