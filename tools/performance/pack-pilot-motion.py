"""Build the optional Borrowing time midpoint displacement file with OpenCV 4.13."""
from pathlib import Path
import argparse
import cv2 as cv
import numpy as np


def displacement(a, b, grid):
    dis = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    forward = dis.calc(a, b, None)
    backward = dis.calc(b, a, None)
    half = (forward - backward) / 4
    # Solve for symmetric sampling around the midpoint rather than either endpoint.
    for _ in range(3):
        left = cv.remap(forward, grid - half, None, cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        right = cv.remap(backward, grid + half, None, cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)
        half = (left - right) / 4
    return half


def pack(flow):
    cells = cv.resize(flow, (68, 44), interpolation=cv.INTER_AREA)
    return np.clip(np.rint(16 * cells), -127, 127).astype(np.int8)


def build(field):
    cv.setNumThreads(2)
    atlases = [cv.imread(str(field / f'pilot-{i}.webp')) for i in range(4)]
    frames = np.vstack(atlases).reshape(32, 352, 832, 3)
    clean = frames[:, :, :544].copy()
    direct = clean.copy()
    direct[:, 83:227, 320:464] = frames[:, :144, 688:]
    gray = [cv.cvtColor(image, cv.COLOR_BGR2GRAY) for image in clean]
    donor = [cv.cvtColor(image, cv.COLOR_BGR2GRAY) for image in direct]
    grid = np.indices((352, 544), dtype=np.float32)[::-1].transpose(1, 2, 0)
    radius = np.hypot(grid[:, :, 0] - 392, grid[:, :, 1] - 155)
    fade = np.clip((69 - radius) / 7, 0, 1)[..., None]

    intervals = []
    for i in range(32):
        j = (i + 1) % 32
        base = displacement(gray[i], gray[j], grid)
        patch = displacement(donor[i], donor[j], grid)
        local = pack(base + (patch - base) * fade)[10:29, 40:58]
        intervals.extend((pack(base).tobytes(), local.tobytes()))
    return b''.join(intervals)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('field', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    data = build(args.field)
    checksum = 2166136261
    for byte in data:
        checksum = ((checksum ^ byte) * 16777619) & 0xffffffff
    args.output.write_bytes(data)
    print(f'{len(data)} bytes. Motion module checksum {checksum}')
