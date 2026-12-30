"""Evaluate native 24 fps Ashfall captures. Requires NumPy and OpenCV.

All masks derive from the reference, never the render. Percent metrics use
full-scale RGB or Rec.709 luma; reference-relative ratios are reported separately.
"""
import argparse
import json
from pathlib import Path
import re

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SIZE = (1280, 704)
COUNT = 361
PERIODS = [
    ("grip", 0, 15), ("release", 16, 34), ("pullback", 35, 79),
    ("turn", 80, 109), ("launch", 110, 131), ("crest", 132, 161),
    ("descent", 162, 180), ("impact", 181, 189), ("recoil", 190, 212),
    ("aftermath", 213, 312), ("bow", 313, 330), ("second_eruption", 331, 360),
]
# Approximate reference-space landmarks at quarter resolution. These boxes
# include their surroundings so missing features are still measured.
CRATER = [
    [0, 285, 52, 320, 110], [25, 276, 49, 320, 103],
    [56, 237, 42, 320, 100], [90, 233, 38, 310, 88],
    [110, 234, 39, 310, 90], [125, 230, 40, 313, 94],
    [147, 230, 76, 309, 127], [170, 229, 96, 310, 145],
    [181, 230, 99, 311, 148], [195, 231, 85, 313, 137],
    [212, 232, 79, 312, 132], [360, 232, 79, 312, 132],
]
# The four points are top-left, top-right, bottom-right, bottom-left.
PANE = [
    [0, 17, 0, 30, 8, 30, 44, 17, 44],
    [25, 17, 0, 30, 5, 30, 44, 17, 44],
    [56, 12, 0, 24, 4, 24, 39, 12, 44],
    [90, 8, 0, 17, 5, 17, 36, 8, 42],
    [110, 8, 0, 17, 6, 17, 36, 8, 42],
    [125, 8, 5, 16, 10, 16, 39, 8, 43],
    [147, 8, 11, 17, 19, 17, 44, 8, 44],
    [170, 8, 12, 17, 20, 17, 44, 8, 44],
    [181, 8, 12, 17, 19, 17, 44, 8, 44],
    [195, 8, 10, 17, 16, 17, 41, 8, 44],
    [212, 8, 7, 17, 14, 17, 38, 8, 43],
    [360, 8, 7, 17, 14, 17, 38, 8, 43],
]
Y, X = np.ogrid[:SIZE[1], :SIZE[0]]


def flight_data():
    code = (ROOT / "studies/ashfall/flight.js").read_text()
    def table(name):
        match = re.search(rf"export const {name} = (\[.*?\]);", code, re.S)
        rows = json.loads(re.sub(r",\s*\]", "]", match[1]))
        return np.array(rows)
    flight = table("flight")
    if not np.array_equal(flight[:, 0], np.arange(111, 213)):
        raise ValueError("Incomplete flight data")
    return {int(row[0]): row[1:] for row in flight}, table("smokePath")


FLIGHT, SMOKE = flight_data()


def at(frame, table):
    table = np.asarray(table)
    return np.array([np.interp(frame, table[:, 0], col) for col in table.T[1:]])


def polygon(points):
    mask = np.zeros(SIZE[::-1], np.uint8)
    cv2.fillPoly(mask, [np.rint(points).astype(np.int32).reshape(-1, 2)], 1)
    return mask != 0


def box(x1, y1, x2, y2):
    return (X >= x1) & (X < x2) & (Y >= y1) & (Y < y2)


def regions(frame, depth, heat):
    # Relative inverse depth is a segmentation aid only. The foreground is
    # subdivided by screen position, with a separate region for the gloves.
    near = depth > 0.35 * depth.max()
    edge = np.interp(frame, [0, 25, 56, 90, 360], [530, 530, 390, 300, 300])
    suit = near & (X >= edge)
    hatch = near & (X < edge)
    landscape = ~near
    x1, y1, x2, y2 = at(frame, CRATER) * 4
    crater = box(x1, y1, x2, y2)
    pane = polygon(at(frame, PANE) * 16)
    masks = {
        "full": np.ones_like(near), "astronaut": suit, "hatch": hatch,
        "glass": pane, "landscape": landscape, "crater": crater,
        "sky_smoke": landscape & (Y < y1 + 55) & (X > 400),
        "lava_field": landscape & (Y >= y2 - 40) & (X > 335),
        "hot_pixels": heat > 0,
    }
    if frame <= 34:
        masks["gloves"] = box(220, 145, 690, 650)
    if frame in FLIGHT:
        x, y, r = FLIGHT[frame]
        dist = (X - x) ** 2 + (Y - y) ** 2
        masks["projectile"] = dist <= r**2
        masks["projectile_context"] = dist <= (1.55 * r)**2
    if 112 <= frame <= 195:
        path = np.rint(at(frame, SMOKE)).astype(np.int32).reshape(-1, 2)
        wake = np.zeros(SIZE[::-1], np.uint8)
        cv2.polylines(wake, [path], False, 1, 68)
        masks["wake"] = (wake > 0) & ~masks.get("projectile", False)
    if 110 <= frame <= 161 or frame >= 331:
        masks["eruption"] = box(x1, max(0, y1 - 170), x2, y2)
    if frame >= 181:
        masks["broken_glass"] = pane
        masks["hole"] = box(152, 305, 238, 510)
    if 181 <= frame <= 212:
        masks["fragments"] = box(180, 110, 570, 665) & ~masks["projectile"]
    return masks


def validate_paths(folder, suffix):
    paths = [folder / f"{i:03d}.{suffix}" for i in range(COUNT)]
    missing = [p.name for p in paths if not p.is_file()]
    if missing:
        raise ValueError(f"{folder}: missing {len(missing)} frames, starting at {missing[0]}")
    return paths


def load(path):
    raw = path.read_bytes()
    if not raw.startswith(bytes.fromhex("89504e470d0a1a0a")):
        raise ValueError(f"{path}: invalid PNG header")
    img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
    # Chrome serializes even opaque WebGL canvases with a fourth channel.
    if img is not None and img.shape == (*SIZE[::-1], 4) and img.dtype == np.uint8 and img[:,:,3].min() == 255:
        img = cv2.cvtColor(img, cv2.COLOR_BGRA2BGR)
    if img is None or img.shape != (*SIZE[::-1], 3) or img.dtype != np.uint8:
        raise ValueError(f"{path}: need an opaque 1280x704 8-bit RGB PNG")
    return img


def depth_map(path):
    d = np.load(path, allow_pickle=False)
    if d.shape != (518, 938) or not np.isfinite(d).all() or d.max() <= 0:
        raise ValueError(f"{path}: invalid inverse depth")
    return cv2.resize(d.astype(np.float32), SIZE)


def blur(a):
    return cv2.GaussianBlur(a, (11, 11), 1.5)


def ssim_loss(a, b):
    ma, mb = blur(a), blur(b)
    va, vb = blur(a*a) - ma*ma, blur(b*b) - mb*mb
    cov = blur(a*b) - ma*mb
    return np.clip(1 - ((2*ma*mb + 0.01**2) * (2*cov + 0.03**2)) /
                   ((ma*ma + mb*mb + 0.01**2) * (va + vb + 0.03**2)), 0, 2)


def fields(img):
    rgb = img.astype(np.float32) / 255
    luma = cv2.transform(rgb, np.float32([[0.0722, 0.7152, 0.2126]]))
    blue, green, red = cv2.split(rgb)
    heat = np.maximum(0, red - 0.70) * (red - blue > 0.45)
    edges = cv2.magnitude(cv2.Sobel(luma, -1, 1, 0), cv2.Sobel(luma, -1, 0, 1)) / 8
    return rgb, luma, heat, edges


def measure(ref, out, previous):
    a, l, heat, edges = fields(ref)
    b, m, rendered_heat, rendered_edges = fields(out)
    values = {
        "rgb_mae": cv2.absdiff(a, b).mean(axis=2), "rgb_ref": a.mean(axis=2),
        "luma_mae": cv2.absdiff(l, m), "ssim_loss": ssim_loss(l, m),
        "luma_ref": l, "luma_out": m, "heat_ref": heat, "heat_out": rendered_heat,
        "heat_mae": cv2.absdiff(heat, rendered_heat),
        "edges_ref": edges, "edges_out": rendered_edges,
        "edges_mae": cv2.absdiff(edges, rendered_edges),
        "bright_ref": (l > 0.75).astype(np.float32),
        "bright_out": (m > 0.75).astype(np.float32),
    }
    if previous is not None:
        da, db = l - previous[0], m - previous[1]
        values["temporal_mae"] = cv2.absdiff(da, db)
        values["temporal_ref"] = abs(da)
    return values, (l, m)


def summarize(records):
    values = {}
    for key in dict.fromkeys(k for row in records for k in row):
        if key in ("frame", "pixels"):
            continue
        rows = [row for row in records if key in row]
        values[key] = round(sum(row[key] for row in rows) / len(rows), 6)
    for key in ("rgb", "luma", "edges", "heat", "temporal"):
        if key + "_ref" in values:
            ref = values[key + "_ref"]
            values[key + "_relative"] = round(100 * values[key + "_mae"] / ref, 5) if ref else None
    worst = {}
    for key in ("rgb_mae", "ssim_loss", "temporal_mae", "heat_mae", "edges_mae"):
        rows = [row for row in records if key in row]
        if rows:
            row = max(rows, key=lambda row: row[key])
            worst[key] = {"frame": row["frame"], "value": row[key]}
    return {"frames": len(records), "pixels": sum(row["pixels"] for row in records),
            "mean": values, "worst": worst}


def compare(capture, reference, depth):
    sources = validate_paths(reference, "png")
    renders = validate_paths(capture, "png")
    depths = validate_paths(depth, "npy")
    previous = None
    results = {}
    for i, (src, dest, depth_path) in enumerate(zip(sources, renders, depths)):
        a, b = load(src), load(dest)
        data, previous = measure(a, b, previous)
        masks = regions(i, depth_map(depth_path), data["heat_ref"])
        for name, mask in masks.items():
            pixels = int(mask.sum())
            if not pixels:
                if name == "hot_pixels":
                    continue
                raise ValueError(f"Frame {i}: empty {name} mask")
            record = {"frame": i, "pixels": pixels}
            mask = mask.view(np.uint8)
            x, y, w, h = cv2.boundingRect(mask)
            roi = np.s_[y:y+h, x:x+w]
            for key, value in data.items():
                record[key] = round(100 * cv2.mean(value[roi], mask=mask[roi])[0], 6)
            results.setdefault(name, []).append(record)
        if i % 48 == 0:
            print(f"Measured frame {i}", flush=True)
    periods = {}
    for label, start, end in PERIODS:
        periods[label] = {}
        for name, records in results.items():
            subset = [row for row in records if start <= row["frame"] <= end]
            if subset:
                periods[label][name] = summarize(subset)
    return {
        "frame_count": COUNT, "size": SIZE, "fps": 24,
        "units": "Percent of full scale. Relative errors divide mean MAE by mean reference signal.",
        "limitations": [
            "Regions overlap. Per-frame means have equal weight. Depth is estimated, not ground truth.",
            "SSIM loss is 100*(1-SSIM) using 11x11 Gaussian windows on encoded Rec.709 luma.",
            "Temporal MAE compares signed changes since the preceding frame, excluding the loop join.",
            "Heat is max(0, red-0.70) when red-blue exceeds 0.45. Brightness is luma above 0.75.",
            "Edge energy is the magnitude of the luma Sobel gradient divided by eight.",
            "The astronaut and hatch masks split relative inverse depth above 35% of each frame maximum by x position.",
            "Masks are reference-based. Glass, smoke, gloves and fragment windows include background.",
            "Geometry, occlusions, materials, interaction, audio, timing on device and perceptual equivalence are unverified.",
            "Empty hot-pixel masks are omitted. Relative error is undefined for a zero reference.",
        ],
        "regions": {name: summarize(rows) for name, rows in results.items()},
        "periods": periods, "frames": results,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("capture", type=Path)
    parser.add_argument("--reference", type=Path, default=Path("C:/Projects/AshEvidence/frames"))
    parser.add_argument("--depth", type=Path, default=Path("C:/Projects/AshEvidence/depth"))
    parser.add_argument("-o", "--output", type=Path, required=True)
    args = parser.parse_args()
    cv2.setNumThreads(2)
    report = compare(args.capture, args.reference, args.depth)
    temp = args.output.with_suffix(args.output.suffix + ".tmp")
    temp.write_text(json.dumps(report, allow_nan=False, indent=2), encoding="utf-8")
    temp.replace(args.output)
    print(f"Wrote {args.output}")
