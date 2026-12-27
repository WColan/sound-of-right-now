//! Riding: gravity, edges and air, in fixed steps so the same input always gives the same run.
use crate::math::*;
use crate::mountain::*;

pub const DT: f32 = 1.0 / 120.0;
const G: f32 = 9.81;

#[derive(Clone, Copy, Default, Debug)]
pub struct Input { pub steer: f32, pub pitch: f32, pub jump: f32, pub brake: f32, pub boost: f32 }

#[derive(Clone, Debug)]
pub struct Rider {
    pub p: V3, pub v: V3,
    /// Heading of the board; zero is straight down
    pub yaw: f32,
    pub up: V3, pub fwd: V3,
    pub lean: f32, pub crouch: f32, pub air: bool, pub air_time: f32, pub spin: f32, pub turned: f32,
    pub slip: f32, pub load: f32, pub landed: f32, pub finished: bool, held: bool,
}

impl Rider {
    pub fn start(m: &Mountain) -> Rider {
        let (x, z) = (m.centre(0.0), 0.0);
        Rider { p: v3(x, m.height(x, z), z), v: v3(0.0, 0.0, -4.0), yaw: 0.0, up: UP, fwd: v3(0.0, 0.0, -1.0), lean: 0.0, crouch: 0.0, air: false, air_time: 0.0, spin: 0.0, turned: 0.0, slip: 0.0, load: 1.0, landed: 0.0, finished: false, held: false }
    }
    fn heading(&self) -> V3 { v3(self.yaw.sin(), 0.0, -self.yaw.cos()) }

    pub fn step(&mut self, m: &Mountain, i: Input) {
        let dt = DT; let n = m.normal(self.p.x, self.p.z); let steer = i.steer.clamp(-1.0, 1.0);
        self.crouch = ease(self.crouch, if i.jump > 0.5 { 1.0 } else { 0.0 }, 0.12, dt);
        self.lean = ease(self.lean, steer, if self.air { 0.25 } else { 0.11 }, dt); self.landed *= (-dt / 0.35f32).exp();
        let released = self.held && i.jump < 0.5; self.held = i.jump > 0.5;
        if !self.air {
            let speed = self.v.len();
            // Carving: a tighter arc when slow, a longer one at speed. The arc turns the board; the edge turns the rider.
            self.yaw += self.lean * (2.5 - 1.35 * smooth(6.0, 34.0, speed)) * (0.35 + 0.65 * smooth(0.5, 6.0, speed)) * dt;
            let f = self.heading().flat(n).unit(); let s = f.cross(n);
            let mut v = self.v.flat(n); v += (v3(0.0, -G, 0.0)).flat(n) * dt;
            let (vf, vs) = (v.dot(f), v.dot(s));
            // The edge resists sliding sideways up to a limit; beyond it the board skids and sheds speed.
            let hold = (G * (1.9 + 1.3 * self.lean.abs())) * dt; let give = (vs * (9.0 * dt)).clamp(-hold, hold); let vs2 = vs - give;
            self.slip = ease(self.slip, vs.abs(), 0.05, dt); self.load = ease(self.load, 1.0 + (give / dt).abs() / G, 0.06, dt);
            let drag = (0.0046 - 0.0016 * self.crouch) * vf * vf + 0.035 * G + vs.abs() * 0.32 + i.brake * 6.5;
            let vf2 = vf - vf.signum() * (drag * dt).min(vf.abs()) + i.boost * 7.0 * dt + give.abs() * 0.30 * if vf > 0.0 { 1.0 } else { 0.0 };
            self.v = f * vf2 + s * vs2; self.fwd = f; self.up = self.up.lerp(n, 1.0 - (-dt / 0.07f32).exp()).unit();
            if speed < 1.5 { self.v += f * (1.2 * dt); }
            if released { self.v += (UP * 0.75 + n * 0.25) * (2.6 + 3.6 * self.crouch); self.air = true; self.air_time = 0.0; self.turned = 0.0; self.spin = steer * 2.0; }
            self.p += self.v * dt; let h = m.height(self.p.x, self.p.z); let gap = self.p.y - h;
            if !self.air {
                // Stay down over small bumps; leave the ground when it truly drops away.
                let rise = self.v.dot(m.normal(self.p.x, self.p.z));
                if gap > 0.0 && (gap > 0.09 || rise > 1.7) { self.air = true; self.air_time = 0.0; self.turned = 0.0; self.spin = self.lean * 0.6; } else { self.p.y = h; }
            }
        } else {
            self.air_time += dt; self.v.y -= G * 0.86 * dt; self.v = self.v * (1.0 - 0.0009 * self.v.len() * dt * 2.0);
            self.spin = ease(self.spin, steer * 6.2, 0.28, dt); let a = self.spin * dt; self.yaw += a; self.turned += a;
            self.v += self.heading().cross(UP) * (0.0) + v3(steer * 1.6 * dt, 0.0, 0.0);
            self.p += self.v * dt; let h = m.height(self.p.x, self.p.z); self.fwd = self.heading().flat(self.up).unit();
            self.up = self.up.lerp(n.lerp(UP, 0.4).unit(), 1.0 - (-dt / 0.35f32).exp()).unit();
            if self.p.y <= h {
                self.p.y = h; let hit = -self.v.dot(n); self.landed = (hit / 9.0).clamp(0.0, 1.0); self.air = false; self.v = self.v.flat(n);
                // Come down pointing roughly where you are going, either end first.
                let go = self.v.x.atan2(-self.v.z); let off = (self.yaw - go + std::f32::consts::FRAC_PI_2).rem_euclid(std::f32::consts::PI) - std::f32::consts::FRAC_PI_2;
                if self.air_time > 0.35 { self.yaw = go + off * 0.35; self.v = self.v * (1.0 - 0.25 * (off.abs() - 0.5).max(0.0)); }
            }
        }
        // Riding backwards is riding: call the leading end the front.
        if !self.air && self.v.dot(self.fwd) < -1.0 { self.yaw += std::f32::consts::PI; self.fwd = -self.fwd; }
        if self.p.z < -(LENGTH + 60.0) { self.finished = true; }
    }
}

/// Follows the natural line; used for testing and, later, for company.
pub fn follow(m: &Mountain, r: &Rider) -> Input {
    let d = -r.p.z; let look = 12.0 + r.v.len() * 0.9; let want = (m.centre(d + look) - r.p.x).atan2(look);
    let off = (want - r.yaw + std::f32::consts::PI).rem_euclid(std::f32::consts::TAU) - std::f32::consts::PI;
    Input { steer: if r.air { 0.0 } else { (off * 2.2).clamp(-1.0, 1.0) }, ..Default::default() }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_plain_run_reaches_the_valley() {
        for k in 0..40 {
            let m = Mountain::at(-80.0 + k as f64 * 4.1, k as f64 * 37.7 - 170.0); let mut r = Rider::start(&m); let (mut t, mut top, mut air) = (0.0, 0f32, 0.0);
            while !r.finished && t < 400.0 { let i = follow(&m, &r); r.step(&m, i); t += DT; top = top.max(r.v.len()); if r.air { air += DT; } assert!(r.p.y.is_finite() && r.p.y >= m.height(r.p.x, r.p.z) - 0.01); }
            if k % 8 == 0 { println!("{t:.0} s, top {:.0} km/h, in the air {air:.1} s", top * 3.6); }
            assert!(r.finished, "place {k} stuck at {:?}", r.p); assert!((90.0..260.0).contains(&t) && top < 45.0, "{k}: {t} s, {top} m/s");
        }
    }
    #[test]
    fn a_jump_leaves_and_returns() {
        let m = Mountain::at(40.8, -74.2); let mut r = Rider::start(&m); for _ in 0..600 { r.step(&m, Input::default()); }
        for _ in 0..60 { r.step(&m, Input { jump: 1.0, ..Default::default() }); } r.step(&m, Input::default()); assert!(r.air);
        let mut t = 0.0; while r.air && t < 6.0 { r.step(&m, Input { steer: 1.0, ..Default::default() }); t += DT; } println!("air {t:.2} s, turned {:.0} degrees", r.turned.to_degrees()); assert!((0.5..3.5).contains(&t));
    }
}
