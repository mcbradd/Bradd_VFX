"""Bake local ash in lab metres (+Y down). Run with numpy, numba and Node.

Semi-Lagrangian MAC grid with prescribed solid-face velocities and open
pressure boundaries. The cache stores velocity and curl magnitude at 12 samples/s.
Header: four little-endian uint32 dimensions X,Y,Z,T, followed by
float32 corner XYZ and cell width. Payload: uint8[T,Z,Y,X,4], signed
square-root velocities (128 = rest, 127 codes per sqrt(6 m/s)) and
linear vorticity magnitude (255 = 12/s).
"""

import argparse
import json
import math
from pathlib import Path
import subprocess
import time

import numpy as np
from numba import njit

ROOT = Path(__file__).resolve().parents[3]
H = 0.1125
DT = 1 / 24
NX, NY, NZ = 40, 30, 44
SHAPE = NX + 2, NY + 2, NZ + 2
X0, Y0, Z0 = -2.25, -3.375, -3.0


@njit(inline="always")
def sample(grid, x, y, z, axis):
    """Interpolate one staggered velocity component in grid units."""
    x = min(NX + 0.999, max(0.0, x + 0.5 * (axis == 0)))
    y = min(NY + 0.999, max(0.0, y + 0.5 * (axis == 1)))
    z = min(NZ + 0.999, max(0.0, z + 0.5 * (axis == 2)))
    i, j, k = int(x), int(y), int(z)
    a, b, c = x - i, y - j, z - k
    total = 0.0
    for u in range(2):
        for v in range(2):
            lo = grid[i + u, j + v, k, axis]
            hi = grid[i + u, j + v, k + 1, axis]
            total += ((1 - a) if u == 0 else a) * ((1 - b) if v == 0 else b) * (lo + c * (hi - lo))
    return total


@njit
def solids(terrain, bodies, motion, mask, surface):
    touched = np.zeros(len(bodies), np.int32)
    mask[:] = terrain
    surface.fill(0.0)
    for n in range(len(bodies)):
        x, y, z, r = bodies[n]
        if r <= 0:
            continue
        i0, j0, k0 = (x - X0) / H + 0.5, (y - Y0) / H + 0.5, (z - Z0) / H + 0.5
        reach = r / H
        for i in range(max(1, int(i0 - reach)), min(NX + 1, int(i0 + reach) + 1)):
            for j in range(max(1, int(j0 - reach)), min(NY + 1, int(j0 + reach) + 1)):
                for k in range(max(1, int(k0 - reach)), min(NZ + 1, int(k0 + reach) + 1)):
                    if terrain[i, j, k] or (i - i0) ** 2 + (j - j0) ** 2 + (k - k0) ** 2 > reach**2:
                        continue
                    touched[n] += 1
                    mask[i, j, k] = True
                    for axis in range(3):
                        surface[i, j, k, axis] = motion[n, axis]

    return touched


@njit
def advect(old, new, mask, surface, wind, heat, rock, flight, landing, runoff, frame, feet):
    # Backtrace each face through the previous velocity. Use the face
    # component itself and interpolate the other two at the same point.
    for i in range(1, NX + 2):
        for j in range(1, NY + 2):
            for k in range(1, NZ + 2):
                for axis in range(3):
                    a, b, c = i - (axis == 0), j - (axis == 1), k - (axis == 2)
                    if mask[i, j, k] or mask[a, b, c]:
                        if mask[i, j, k]:
                            new[i, j, k, axis] = surface[i, j, k, axis]
                        else:
                            new[i, j, k, axis] = surface[a, b, c, axis]
                        continue
                    x, y, z = i - 0.5 * (axis == 0), j - 0.5 * (axis == 1), k - 0.5 * (axis == 2)
                    u = sample(old, x, y, z, 0)
                    v = sample(old, x, y, z, 1)
                    w = sample(old, x, y, z, 2)
                    carried = sample(old, x - u * DT / H, y - v * DT / H, z - w * DT / H, axis)
                    force = wind[i, j, k, axis] - 0.74 * carried
                    if axis == 1:
                        force -= heat[i, j, k]
                    # Heated wake entrains nearby air. Its centre travels
                    # behind the core along the actual flight tangent.
                    if 165 <= frame <= 208:
                        dx = X0 + H * (x - 0.5) - rock[0]
                        dy = Y0 + H * (y - 0.5) - rock[1]
                        dz = Z0 + H * (z - 0.5) - rock[2]
                        speed = math.sqrt(flight[0] ** 2 + flight[1] ** 2 + flight[2] ** 2)
                        if speed > 0.1:
                            along = -(dx * flight[0] + dy * flight[1] + dz * flight[2]) / speed
                            radius2 = max(0.0, dx * dx + dy * dy + dz * dz - along * along)
                            if 0.06 < along < 1.1 and radius2 < 0.22:
                                falloff = math.exp(-13 * radius2 - 5 * (along - 0.41) ** 2)
                                # Drag scales with the area of the remaining shard.
                                if frame > 181:
                                    falloff *= (rock[3] / 0.163) ** 2
                                force += 5.4 * flight[axis] * falloff
                                # Swirl around the receding flight axis. Counter-
                                # rotation breaks up the column as the shard tumbles.
                                twist = 8.0 * math.sin(9 * along - 0.32 * frame) * falloff / speed
                                spin = (
                                    flight[1] * dz - flight[2] * dy,
                                    flight[2] * dx - flight[0] * dz,
                                    flight[0] * dy - flight[1] * dx,
                                )
                                force += twist * spin[axis]
                                if axis == 1:
                                    force -= (3.8 if frame <= 181 else 0.9) * falloff
                        # The window strike and the hard landing drive
                        # short outward pulses, distinct from wake drag.
                        if frame in (181, 203):
                            dist2 = dx * dx + dy * dy + dz * dz
                            impulse = (5.0 if frame == 181 else 2.6) * math.exp(-dist2 * 5.0)
                            force += impulse * (dx, dy, dz)[axis] / DT
                            if axis == 1:
                                force -= 0.21 * impulse / DT
                    # Both masses heat the air around their current position.
                    # The animation supplies their relative brightness and cooling.
                    if frame >= 181 and axis == 1:
                        for n in range(2):
                            strength = runoff[n, 3]
                            if strength <= 0:
                                continue
                            dx = X0 + H * (x - 0.5) - runoff[n, 0]
                            dy = Y0 + H * (y - 0.5) - runoff[n, 1]
                            dz = Z0 + H * (z - 0.5) - runoff[n, 2]
                            distance2 = dx * dx + dy * dy + dz * dz
                            force -= 4.1 * strength * math.exp(-17 * distance2)
                        if frame >= 203:
                            lx = X0 + H * (x - 0.5) - landing[0]
                            ly = Y0 + H * (y - 0.5) - landing[1]
                            lz = Z0 + H * (z - 0.5) - landing[2]
                            pool = lx * lx + ly * ly + lz * lz
                            force -= 1.5 * math.exp(-14 * pool - 0.065 * (frame - 203))
                    if j > NY - 6:
                        for n in range(len(feet)):
                            dx = X0 + H * (x - 0.5) - feet[n, 0]
                            dz = Z0 + H * (z - 0.5) - feet[n, 2]
                            dy = Y0 + H * (y - 0.5) + 0.06
                            pulse = math.exp(-19 * (dx * dx + dy * dy + dz * dz))
                            # Curl the displaced powder outward under the sole,
                            # up at the rim, then back into the low-pressure core.
                            # This solenoidal ring survives pressure projection.
                            radial = 38 * dy
                            lift = 2 - 38 * (dx * dx + dz * dz)
                            force += pulse * (1.9 * (dx, dy - 0.25, dz)[axis]
                                              + 1.25 * (dx * radial, lift, dz * radial)[axis]) / DT
                    new[i, j, k, axis] = carried + DT * force
    # Ghost samples extrapolate the nearest velocity. Pressure, unlike
    # velocity, is fixed to zero outside the open faces.
    new[0] = new[1]
    new[:, 0] = new[:, 1]
    new[:, :, 0] = new[:, :, 1]


@njit
def project(grid, mask, pressure, rhs, scale):
    """Solve the masked Poisson system with red-black over-relaxation."""
    before = after = 0.0
    count = 0
    pressure.fill(0.0)
    for i in range(1, NX + 1):
        for j in range(1, NY + 1):
            for k in range(1, NZ + 1):
                if mask[i, j, k]:
                    scale[i, j, k] = 0.0
                    continue
                d = (
                    grid[i + 1, j, k, 0]
                    - grid[i, j, k, 0]
                    + grid[i, j + 1, k, 1]
                    - grid[i, j, k, 1]
                    + grid[i, j, k + 1, 2]
                    - grid[i, j, k, 2]
                )
                rhs[i, j, k] = d
                before += d * d
                count += 1
                neighbors = (
                    6
                    - int(mask[i - 1, j, k])
                    - int(mask[i + 1, j, k])
                    - int(mask[i, j - 1, k])
                    - int(mask[i, j + 1, k])
                    - int(mask[i, j, k - 1])
                    - int(mask[i, j, k + 1])
                )
                scale[i, j, k] = 1.84 / max(1, neighbors)
    for sweep in range(88):
        for parity in range(2):
            for i in range(1, NX + 1):
                for j in range(1, NY + 1):
                    for k in range(1 + ((i + j + parity) & 1), NZ + 1, 2):
                        if scale[i, j, k] == 0.0:
                            continue
                        total = (
                            pressure[i - 1, j, k]
                            + pressure[i + 1, j, k]
                            + pressure[i, j - 1, k]
                            + pressure[i, j + 1, k]
                            + pressure[i, j, k - 1]
                            + pressure[i, j, k + 1]
                        )
                        pressure[i, j, k] = (
                            scale[i, j, k] * (total - rhs[i, j, k]) - 0.84 * pressure[i, j, k]
                        )
    for i in range(1, NX + 2):
        for j in range(1, NY + 2):
            for k in range(1, NZ + 2):
                if mask[i, j, k]:
                    continue
                if not mask[i - 1, j, k]:
                    grid[i, j, k, 0] -= pressure[i, j, k] - pressure[i - 1, j, k]
                if not mask[i, j - 1, k]:
                    grid[i, j, k, 1] -= pressure[i, j, k] - pressure[i, j - 1, k]
                if not mask[i, j, k - 1]:
                    grid[i, j, k, 2] -= pressure[i, j, k] - pressure[i, j, k - 1]
    for i in range(1, NX + 1):
        for j in range(1, NY + 1):
            for k in range(1, NZ + 1):
                if not mask[i, j, k]:
                    d = (
                        grid[i + 1, j, k, 0]
                        - grid[i, j, k, 0]
                        + grid[i, j + 1, k, 1]
                        - grid[i, j, k, 1]
                        + grid[i, j, k + 1, 2]
                        - grid[i, j, k, 2]
                    )
                    after += d * d
    return math.sqrt(before / count) / H, math.sqrt(after / count) / H


def field(lab):
    x, y, z = np.indices(SHAPE, np.float32)
    x = X0 + H * (x - 0.5)
    y = Y0 + H * (y - 0.5)
    z = Z0 + H * (z - 0.5)
    u = 0.31 * (x + 1.28) + 0.951 * (z + 0.94)
    v = 0.951 * (x + 1.28) - 0.31 * (z + 0.94)
    inside = y >= 0
    box = np.ones(SHAPE, bool)
    for axis, value in (("u", u), ("v", v), ("y", y)):
        lo, hi = lab[axis]
        box &= (value >= lo) & (value <= hi)
    inside |= box
    # The near end of the lava trough rises toward x=1.7, z=1.65.
    channel = 2.82 - 0.68 * np.maximum(z, 0)
    heat = 3.3 * np.exp(-5 * (x - channel) ** 2 - 1.3 * y * y - 1.2 * (z - 1.62) ** 2)
    return inside, heat, (x, y, z)


def gusts(coords, t):
    # Moving rolls feed the wind from the east. Each wave is transverse
    # to its propagation vector, so no expansion is added to the grid.
    x, y, z = coords
    a = np.sin(2.1 * y + 3.1 * z + t * 1.9)
    b = np.cos(3.3 * x - 2.7 * z + t * 2.1)
    c = np.sin(4.7 * x + 3.6 * y + t * 2.9)
    wind = np.empty((*SHAPE, 3), np.float32)
    wind[..., 0] = -0.66 + 0.33 * a - 0.24 * c + 0.13909 * b
    wind[..., 1] = 0.27 * b + 0.313333 * c + 0.22143 * a
    wind[..., 2] = -0.31 + 0.17 * b - 0.15 * a
    return wind


def encode(grid):
    # Recover cell-centred values by averaging each pair of MAC faces.
    cells = grid[1:-1, 1:-1, 1:-1].copy()
    cells[..., 0] += grid[2:, 1:-1, 1:-1, 0]
    cells[..., 1] += grid[1:-1, 2:, 1:-1, 1]
    cells[..., 2] += grid[1:-1, 1:-1, 2:, 2]
    cells *= 0.5
    dx, dy, dz = np.gradient(cells, H, axis=(0, 1, 2))
    curl = np.sqrt(
        (dy[..., 2] - dz[..., 1]) ** 2 + (dz[..., 0] - dx[..., 2]) ** 2 + (dx[..., 1] - dy[..., 0]) ** 2
    )
    reduced = cells.reshape(NX // 2, 2, NY // 2, 2, NZ // 2, 2, 3).mean(axis=(1, 3, 5))
    spin = curl.reshape(NX // 2, 2, NY // 2, 2, NZ // 2, 2).mean(axis=(1, 3, 5))
    out = np.empty((NX // 2, NY // 2, NZ // 2, 4), np.uint8)
    v = np.sign(reduced) * np.sqrt(np.abs(reduced) / 6)
    out[..., :3] = np.clip(np.rint(v * 127 + 128), 1, 255)
    out[..., 3] = np.clip(np.rint(spin * 255 / 12), 0, 255)
    return out.transpose(2, 1, 0, 3), reduced, spin


def contact_events(bodies, motion, names):
    """Emit dust on approach to the floor, once per footfall."""
    boots = [names.index(side + "boot") for side in ("L", "R")]
    events = {}
    for boot in boots:
        last = -24
        for f in range(1, len(bodies)):
            x, y, z, r = bodies[f, boot]
            if y + r >= -0.045 and motion[f, boot, 1] > 0.12 and f - last > 10:
                events.setdefault(f, []).append([x, y, z])
                last = f
    return {f: np.array(points, np.float32) for f, points in events.items()}


def bake(scene):
    bodies = np.asarray(scene["frames"], np.float32)
    names = scene["names"]
    assert bodies.shape == (361, len(names), 4) and np.isfinite(bodies).all()
    runoff = np.asarray(scene["runoff"], np.float32)
    assert runoff.shape == (len(bodies), 2, 4) and np.isfinite(runoff).all()
    motion = np.diff(bodies[:, :, :3], axis=0, prepend=bodies[:1, :, :3]) / DT
    rock = names.index("rock")
    motion[bodies[:, :, 3] <= 0] = 0
    feet = contact_events(bodies, motion, names)
    empty = np.empty((0, 3), np.float32)
    print("Footfall frames", sorted(feet), flush=True)
    terrain, heat, coords = field(scene["lab"])
    mask = np.empty_like(terrain)
    surface = np.zeros((*SHAPE, 3), np.float32)
    pressure, rhs, scale = [np.zeros(SHAPE, np.float32) for _ in range(3)]
    old = np.zeros_like(surface)
    new = np.zeros_like(surface)
    output = np.empty((len(bodies) // 2 + 1, NZ // 2, NY // 2, NX // 2, 4), np.uint8)
    stats = []
    contacts = []
    started = time.perf_counter()
    for frame in range(-48, len(bodies)):
        # Pre-roll the moving wind around the initial pose.
        f = max(frame, 0)
        touched = solids(terrain, bodies[f], motion[f], mask, surface)
        if frame >= 0:
            contacts.append(touched)
        advect(
            old,
            new,
            mask,
            surface,
            gusts(coords, frame * DT),
            heat,
            bodies[f, rock],
            motion[f, rock],
            bodies[203, rock],
            runoff[f],
            frame,
            feet.get(frame, empty),
        )
        before, after = project(new, mask, pressure, rhs, scale)
        old, new = new, old
        if frame >= 0 and frame % 2 == 0:
            block, velocity, spin = encode(old)
            output[frame // 2] = block
            speed = np.linalg.norm(velocity, axis=-1)
            stats.append([before, after, speed.mean(), speed.max(), spin.mean()])
        if frame in (170, 181, 185, 203, 208):
            print(f"Rock at {frame}: {touched[rock]} cells, {np.linalg.norm(motion[f, rock]):.2f} m/s")
        if frame % 60 == 0:
            print(
                f"{frame:3d} {time.perf_counter() - started:5.1f}s "
                f"divergence {before:.4f} -> {after:.4f} /s, "
                f"speed {speed.mean():.2f} mean {speed.max():.2f} max m/s, "
                f"curl {spin.mean():.2f} /s",
                flush=True,
            )
    contact_counts = np.array(contacts)
    print(
        "Occupied voxels per frame (mean):",
        " ".join(f"{key}={count:.1f}" for key, count in zip(names, contact_counts.mean(axis=0))),
    )
    assert np.all(contact_counts[:, :rock].sum(axis=0) > 0)
    assert np.all(contact_counts[170:, rock] > 0)
    assert np.isfinite(stats).all()
    before, after, avg, peak, curl = np.mean(stats, axis=0)
    print(
        f"Mean RMS divergence {before:.5f} -> {after:.5f} /s "
        f"({100 * (1 - after / before):.2f}% reduction), "
        f"mean speed {avg:.3f} m/s, peak {np.max(stats, axis=0)[3]:.2f} m/s, "
        f"curl {curl:.3f} /s"
    )
    print(
        f"Clipped velocity fraction: {100 * np.mean((output[..., :3] == 1) | (output[..., :3] == 255)):.5f}%"
    )
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "studies/ashfall/ash.bin")
    parser.add_argument("--check", action="store_true", help="Rebuild and compare without writing")
    args = parser.parse_args()
    script = Path(__file__).with_name("boundaries.mjs")
    scene = json.loads(subprocess.check_output(["node", str(script)], cwd=ROOT))
    data = bake(scene)
    shape = np.array([NX // 2, NY // 2, NZ // 2, len(data)], "<u4")
    bounds = np.array([X0, Y0, Z0, H * 2], "<f4")
    cache = shape.tobytes() + bounds.tobytes() + data.tobytes()
    if args.check:
        if cache != args.output.read_bytes():
            raise SystemExit(f"Stale cache: {args.output}")
        print(f"Verified {len(cache)} bytes at {args.output}")
    else:
        args.output.write_bytes(cache)


if __name__ == "__main__":
    main()
