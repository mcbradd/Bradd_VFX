// Build from the repository root with rustc targeting wasm32-unknown-unknown.
// rustc tools/rally.rs --crate-type cdylib --target wasm32-unknown-unknown -C opt-level=3 -C target-feature=+simd128 -C panic=abort -C strip=symbols -o studies/realtime/scenes/salt/rally/density.wasm
// One instance per cloud. The JS caller clears both grids before every pose.
// Match JS double arithmetic and round to f32 only at the two grid stores.
use std::arch::wasm32::*;
const COUNT: usize = 78 * 39 * 172;
static mut MASS: [f32; COUNT] = [0.; COUNT];
static mut AIR: [f32; COUNT] = [0.; COUNT];

#[no_mangle]
pub fn mass() -> *mut f32 {
    (&raw mut MASS).cast()
}
#[no_mangle]
pub fn air() -> *mut f32 {
    (&raw mut AIR).cast()
}

#[no_mangle]
pub fn deposit(cx: f64, cy: f64, cz: f64, rx: f64, ry: f64, rz: f64, opacity: f64, tint: f64) {
    let (nx, ny, nz, scale) = (78usize, 39usize, 172usize, 0.68);
    let mut dx = [0.; 78];
    let mut dy = [0.; 39];
    let span =
        |c: f64, r: f64, n: usize| (c - r).floor() as usize..n.min(((c + r).ceil() + 1.) as usize);
    for i in span(cx, rx, nx) {
        dx[i] = ((i as f64 + 0.5 - cx) / rx).powi(2);
    }
    let ys = span(cy, ry, ny);
    for j in ys.clone() {
        dy[j] = ((j as f64 + 0.5 - cy) / ry).powi(2);
    }
    for k in span(cz, rz, nz) {
        let dz = ((k as f64 + 0.5 - cz) / rz).powi(2);
        for j in ys.clone() {
            let base = 1. - (dz + dy[j]);
            if base <= 0. {
                continue;
            }
            let extent = rx * base.sqrt();
            let row = nx * (j + ny * k);
            let left = ((cx - extent - 0.5).floor() as usize).max((cx - rx).floor() as usize);
            let right = nx.min(((cx + extent - 0.5).ceil() + 1.) as usize);
            if left >= right {
                continue;
            }
            let mut i = left;
            while i + 2 <= right {
                // Two neighboring columns, always within the same 78-cell row.
                unsafe {
                    let dist = v128_load(dx.as_ptr().add(i).cast());
                    let d = f64x2_pmax(f64x2_splat(0.), f64x2_sub(f64x2_splat(base), dist));
                    let w = f64x2_mul(
                        f64x2_mul(f64x2_mul(d, d), f64x2_splat(opacity)),
                        f64x2_splat(scale),
                    );
                    accumulate(mass().add(row + i), w);
                    accumulate(air().add(row + i), f64x2_mul(w, f64x2_splat(tint)));
                }
                i += 2;
            }
            if i < right {
                let d = base - dx[i];
                if d <= 0. {
                    continue;
                }
                let w = d * d * opacity * scale;
                let q = row + i;
                // The grids are private to this synchronous, single-threaded instance.
                unsafe {
                    MASS[q] = (MASS[q] as f64 + w) as f32;
                    AIR[q] = (AIR[q] as f64 + w * tint) as f32;
                }
            }
        }
    }
}

#[inline(always)]
unsafe fn accumulate(ptr: *mut f32, delta: v128) {
    let old = f64x2_promote_low_f32x4(v128_load64_zero(ptr.cast()));
    let pair = f32x4_demote_f64x2_zero(f64x2_add(old, delta));
    v128_store64_lane::<0>(pair, ptr.cast());
}

// RG8 transfer function for the close shot. The scalar path rounds
// 255 * (1 - exp(-mass)). The upper 16 bits of a positive f32 select
// a bin with relative width <= 1/128. Each bin therefore contains at
// most one transition (255 * max(x exp(-x)) / 128 < 1).
const FIRST: usize = 0x3b00; // 2^-9, below the first half-code
const LAST: usize = 0x4100; // 8, above saturation
const BINS: usize = LAST - FIRST;
static mut RG: [u8; 2 * COUNT] = [0; 2 * COUNT];
static mut BASE: [u8; BINS] = [0; BINS];
static mut NEXT: [f64; BINS] = [0.; BINS];

#[no_mangle]
pub fn pixels() -> *mut u8 {
    let mut code = 0u8;
    let threshold = |v: u8| -(1. - (v as f64 + 0.5) / 255.).ln();
    let mut edge = threshold(code);
    for i in 0..BINS {
        let min = f32::from_bits(((i + FIRST) << 16) as u32) as f64;
        if min >= edge {
            code += 1;
            edge = if code == 255 {
                f64::INFINITY
            } else {
                threshold(code)
            };
        }
        unsafe {
            BASE[i] = code;
            NEXT[i] = edge;
        }
    }
    (&raw mut RG).cast()
}

#[no_mangle]
pub fn pack() {
    // Each pose completely replaces RG. Empty runs dominate the sky.
    unsafe {
        for row in (0..COUNT).step_by(4) {
            let four = v128_load(mass().add(row).cast());
            if !v128_any_true(four) {
                v128_store64_lane::<0>(four, (&raw mut RG).cast::<u8>().add(2 * row).cast());
                continue;
            }
            for i in row..row + 4 {
                let m = MASS[i];
                let bin = (m.to_bits() >> 16) as usize;
                let j = bin.wrapping_sub(FIRST);
                RG[2 * i] = if j < BINS {
                    BASE[j] + ((m as f64) >= NEXT[j]) as u8
                } else if bin < FIRST {
                    0
                } else {
                    255
                };
                RG[2 * i + 1] = if (m as f64) > 0.0001 {
                    (255. * AIR[i] as f64 / m as f64) as u8
                } else {
                    0
                };
            }
        }
    }
}
