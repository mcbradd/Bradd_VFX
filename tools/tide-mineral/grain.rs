//! Fixed 768 x 768 linear RGBA mineral texture for Tide Pools.
//! Reproduces tools/bake-tide-grain.py. This single-use worker module has no
//! inputs. Static storage belongs to one instance, called once, synchronously.
//! See LICENSE.txt for the NumPy distribution code and lookup tables.
#![no_std]
include!("constants.rs");
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}
#[link(wasm_import_module = "math")]
extern "C" {
    fn exp(x: f64) -> f64;
    fn log1p(x: f64) -> f64;
    fn sin(x: f64) -> f64;
}
const W: usize = 768;
const P: usize = W * W;
static mut GRID: [f64; N] = [0.; N];
static mut H: [[f64; W]; 5] = [[0.; W]; 5];
static mut ROW: [[f64; W]; 3] = [[0.; W]; 3];
// Generator states at the last three sand rows and after the sand field.
// Starting there avoids storing a second 768 x 768 height plane.
const TAIL: u128 = 141885022471251040990463279441901523536;
const LAST: u128 = 94183820709077630987602411066819329416;
static mut OUT: [u8; P * 4] = [0; P * 4];
struct Noise(u128);
impl Noise {
    #[inline(always)]
    fn next(&mut self) -> u64 {
        self.0 = self
            .0
            .wrapping_mul(47026247687942121848144207491837523525)
            .wrapping_add(111054840920916377684549794291762448143);
        ((self.0 as u64) ^ ((self.0 >> 64) as u64)).rotate_right((self.0 >> 122) as u32)
    }
    fn u(&mut self) -> f64 {
        (self.next() >> 11) as f64 / 9007199254740992.
    }
    // Match the seeded NumPy PCG64 standard_normal stream used by bake-tide-grain.py.
    fn normal(&mut self) -> f64 {
        loop {
            let v = self.next();
            let i = (v & 255) as usize;
            let m = (v >> 9) & 0xfffffffffffff;
            let x = (m as f64) * WI[i];
            let z = if v & 256 == 0 { x } else { -x };
            if m < KI[i] {
                return z;
            }
            if i == 0 {
                const R: f64 = 3.6541528853610088;
                loop {
                    let a = unsafe { -log1p(-self.u()) } / R;
                    let b = unsafe { -log1p(-self.u()) };
                    if 2. * b > a * a {
                        return if m & 256 != 0 { -(R + a) } else { R + a };
                    }
                }
            }
            if FI[i] + self.u() * (FI[i - 1] - FI[i]) < unsafe { exp(-0.5 * x * x) } {
                return z;
            }
        }
    }
}
// Solve the periodic cubic B-spline filter for one grid axis.
unsafe fn filter(o: usize, n: usize, d: usize) {
    const Z: f64 = -0.2679491924311227;
    let mut t = 0.;
    // The periodic contributions beyond 32 samples decay below 6e-19.
    for k in (1..=32).rev() {
        t = 6. * GRID[o + ((32 * n - k) % n) * d] + Z * t;
    }
    for i in 0..n {
        t = 6. * GRID[o + i * d] + Z * t;
        GRID[o + i * d] = t;
    }
    t = 0.;
    for k in (0..32).rev() {
        t = Z * (t - GRID[o + (k % n) * d]);
    }
    for i in (0..n).rev() {
        t = Z * (t - GRID[o + i * d]);
        GRID[o + i * d] = t;
    }
}
unsafe fn init() {
    let mut r = Noise(211125780890928634945333223020335531540);
    for k in 0..SIZE.len() {
        if k == 22 {
            r = Noise(LAST);
        }
        let n = SIZE[k];
        let o = OFFSET[k];
        let s = n + 3;
        for j in 0..n {
            for i in 0..n {
                GRID[o + j * s + i] = r.normal();
            }
        }
        for i in 0..n {
            filter(o + i, n, s)
        }
        for i in 0..n {
            filter(o + i * s, n, 1)
        }
        for j in 0..n {
            for i in 0..3 {
                GRID[o + j * s + n + i] = GRID[o + j * s + i];
            }
        }
        for j in 0..3 {
            for i in 0..s {
                GRID[o + (n + j) * s + i] = GRID[o + j * s + i];
            }
        }
    }
}
#[inline(always)]
// Account for a one-cell halo and periodic wrap, including warped coordinates.
fn axis(x: f64, n: usize) -> (usize, [f64; 4]) {
    let y = (x + 2.) * (n as f64);
    let i = y as usize;
    let t = y - i as f64;
    let u = 1. - t;
    let a = u * u * u / 6.;
    let d = t * t * t / 6.;
    (
        if i > 2 * n && i <= 3 * n {
            i - 2 * n - 1
        } else if i > n && i <= 2 * n {
            i - n - 1
        } else {
            (i + n - 1) % n
        },
        [a, 2. / 3. - t * t + 3. * d, 2. / 3. - u * u + 3. * a, d],
    )
}
#[inline(always)]
unsafe fn field(k: usize, x: f64, y: f64) -> f64 {
    let n = SIZE[k];
    let (i, a) = axis(x, n);
    let (j, b) = axis(y, n);
    let p = OFFSET[k] + i + j * (n + 3);
    let mut sum = 0.;
    for m in 0..4 {
        let c = p + m * (n + 3);
        let q = &GRID[c..c + 4];
        sum += b[m] * (a[0] * q[0] + a[1] * q[1] + a[2] * q[2] + a[3] * q[3]);
    }
    sum
}
fn clip(v: f64) -> f64 {
    v.clamp(0., 1.)
}
fn byte(v: f64) -> u8 {
    (v * 255. + 0.5) as u8
}
fn ridge(t: f64) -> f64 {
    if t.abs() > 7. {
        0.
    } else {
        unsafe { exp(-t * t) }
    }
}
// Separable unwarped splines share the vertical filter for an entire output row.
unsafe fn line(k: usize, y: f64, out: &mut [f64; W]) {
    let n = SIZE[k];
    let (j, b) = axis(y, n);
    let s = n + 3;
    let p = OFFSET[k] + j * s;
    let mut col = [0.; 283];
    for a in 0..s {
        let g = p + a;
        col[a] =
            b[0] * GRID[g] + b[1] * GRID[g + s] + b[2] * GRID[g + s * 2] + b[3] * GRID[g + s * 3];
    }
    for x in 0..W {
        let (i, a) = axis(x as f64 / W as f64, n);
        let q = &col[i..i + 4];
        out[x] = a[0] * q[0] + a[1] * q[1] + a[2] * q[2] + a[3] * q[3];
    }
}
#[no_mangle]
pub unsafe extern "C" fn bake() -> *const u8 {
    init();
    let mut r = Noise(TAIL);
    let mut rows = [[0.; W]; 12];
    // Three rows on both sides let the blur and central differences wrap.
    for p in 0..W + 6 {
        let j = (p + W - 3) % W;
        if j == 0 {
            r = Noise(SAND);
        }
        let y = j as f64 / W as f64;
        for k in 0..10 {
            line(k, y, &mut rows[k]);
        }
        line(15, y, &mut rows[10]);
        line(21, y, &mut rows[11]);
        for i in 0..W {
            let idx = j * W + i;
            let x = i as f64 / W as f64;
            let f = |k: usize| rows[k][i];
            let warp = |k: usize| {
                f(k) * 0.038
                    + f(k + 1) * 0.009
                    + f(k + 2) * 0.0038
                    + f(k + 3) * 0.0016
                    + f(k + 4) * 0.0007
            };
            let u = x + warp(0);
            let v = y + warp(5);
            let g = |k| field(k, u, v);
            let host = (g(10) + 0.7 * g(11) + 0.35 * g(12) - STATS[0]) / STATS[1];
            let seam = ridge((g(13) + 0.28 * g(14)) / 0.042) * clip(0.53 + 0.59 * f(10));
            let fill = ridge(g(16) / 0.079) * clip(0.49 + 0.84 * host);
            let bands = sin(core::f64::consts::TAU * (u * 2. + v * 9. + g(17) * 0.26));
            let grain = (g(18) + 0.83 * g(19) + 0.81 * g(20) + 0.68 * f(11) - STATS[2]) / STATS[3];
            let crystals = clip((grain - 1.1) * 1.25);
            let holes = clip((-grain - 1.) * 1.51);
            let sand = r.normal();
            let m = 0.06 * host + 0.034 * bands + 0.046 * g(22);
            let tone = 0.49 + m + 0.058 * grain + 0.18 * crystals - 0.13 * holes
                + 0.061 * sand
                + 0.38 * fill
                - 0.47 * seam;
            H[p % 5][i] =
                4. * m + 0.18 * grain + 0.38 * crystals - 0.69 * holes + 0.145 * sand + 0.29 * fill
                    - 1.31 * seam;
            OUT[idx * 4] = byte(tone);
            OUT[idx * 4 + 3] = 255;
        }
        if p < 4 {
            continue;
        }
        let mut work = [0.; W];
        for i in 0..W {
            let mut t = 0.;
            for k in 0..5 {
                t += K[k] * H[(p + 1 + k) % 5][i];
            }
            work[i] = t;
        }
        for i in 0..W {
            let mut t = 0.;
            for k in 0..5 {
                t += K[k] * work[(i + W + k - 2) % W];
            }
            ROW[p % 3][i] = t;
        }
        if p < 6 {
            continue;
        }
        let y = p - 6;
        for i in 0..W {
            let q = y * W + i;
            OUT[4 * q + 1] = byte(
                0.5 + (ROW[(p + 2) % 3][(i + W - 1) % W] - ROW[(p + 2) % 3][(i + 1) % W]) * 0.39,
            );
            OUT[4 * q + 2] = byte(0.5 + (ROW[(p + 1) % 3][i] - ROW[p % 3][i]) * 0.39);
        }
    }
    core::ptr::addr_of!(OUT) as *const u8
}
