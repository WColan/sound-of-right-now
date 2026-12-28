//! mix <outdir>   records each level of the band, and how loud it is
use now_core::dsp::BLOCK;
use now_core::engine::Engine;
use now_core::scenes::SCENES;
use ride_core::drive::{Drive, Ride};
use std::io::Write;
const SR: f32 = 48000.0;
fn main() {
    let dir = std::env::args().nth(1).unwrap(); std::fs::create_dir_all(&dir).unwrap();
    for s in SCENES.iter() {
        let mut e = Engine::new(SR, s.world(), 1798380000.0 + 60.0); e.set_output(1); let mut d = Drive::new(SR); let (mut out, mut line) = (vec![], format!("{:<15} beat {:.0}/min ", s.id, 60.0 / e.comp.ch.beat)); let t0 = std::time::Instant::now();
        for (k, flow) in [0.0, 0.2, 0.4, 0.6, 0.8, 1.0].into_iter().enumerate() {
            let mut sum = 0.0; let mut pk = 0f32; let mut n = 0; let (mut z, mut za) = ([0f32; 2], 0.0f32);
            for b in 0..(14.0 * SR) as usize / BLOCK { let t = (b * BLOCK) as f32 / SR; d.want = Ride { speed: 0.3 + 0.6 * flow, flow, on: 1.0, music: 1.0, still: 0.0, slip: if t % 3.0 < 1.2 { 0.6 } else { 0.05 }, air: if (9.0..10.4).contains(&t) { 1.0 } else { 0.0 }, ..Default::default() }; if b % 280 == 0 { d.event(&e, 0, (b / 280) as f32, (b / 280) as f32, 0.0); } if (t - 10.4).abs() < 0.0014 { d.event(&e, 2, 0.7, 1.0, 1.0); d.event(&e, 3, 2400.0, 2.0, 1.0); }
                let (mut l, mut r) = ([0f32; BLOCK], [0f32; BLOCK]); d.render(&mut e, &mut l, &mut r);
                for i in 0..BLOCK { for (c, x) in [l[i], r[i]].into_iter().enumerate() { z[c] += 0.005 * (x - z[c]); let y = x - z[c]; if t > 2.0 { sum += y * y; n += 1; } pk = pk.max(x.abs()); za = za.max(if x.is_finite() { 0.0 } else { 1.0 }); out.extend(((x.clamp(-1.0, 1.0) * 32767.0) as i16).to_le_bytes()); } } }
            assert_eq!(za, 0.0); line += &format!(" {}:{:.1}/{:.2}", k, 10.0 * (2.0 * sum / n as f32).log10(), pk);
        }
        println!("{line}  {:.1}% of real time", t0.elapsed().as_secs_f32() / 84.0 * 100.0); let n = out.len() as u32; let mut f = std::fs::File::create(format!("{dir}/{}.wav", s.id)).unwrap();
        f.write_all(b"RIFF").unwrap(); f.write_all(&(36 + n).to_le_bytes()).unwrap(); f.write_all(b"WAVEfmt ").unwrap(); f.write_all(&16u32.to_le_bytes()).unwrap(); f.write_all(&[1, 0, 2, 0]).unwrap(); f.write_all(&48000u32.to_le_bytes()).unwrap(); f.write_all(&192000u32.to_le_bytes()).unwrap(); f.write_all(&[4, 0, 16, 0]).unwrap(); f.write_all(b"data").unwrap(); f.write_all(&n.to_le_bytes()).unwrap(); f.write_all(&out).unwrap();
    }
}
