"""Locate lava mismatches on the 3D banks. All reference processing stays offline."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

from compare import X, depth_map, fields, load, regions

# Downstream to upstream, in metres measured along the stage Z axis.
STATIONS = (1.5, 3.2, 4.6, 6.4, 8.8, 12.65)


def sections(args):
    info = json.loads((args.maps / 'capture.json').read_bytes())
    if info.get('map') != 'river-xz-v1' or info['errors']:
        raise ValueError('Expected a successful --river-map capture')
    report = []
    for file in sorted(args.maps.glob('[0-9][0-9][0-9].png')):
        frame = int(file.stem)
        part, row, column = cv2.split(load(file))
        stage_x = column.astype(np.float32) / 40 - 2
        station = row.astype(np.float32) / 20
        ref = load(args.reference / file.name)
        shot = load(args.capture / file.name)
        heat, rendered = fields(ref)[2], fields(shot)[2]
        depth = depth_map(args.depth / f'{frame:03d}.npy')
        # Use the unchanged reference masks. Visible ground is approximate
        # because the two sets have different occluders and camera tracks.
        visible = regions(frame, depth, heat)['lava_field'] & (X > 370)
        visible &= (part == 246) | (part == 247) | (part == 249)
        error = cv2.absdiff(ref, shot)
        for low, high in zip(STATIONS, STATIONS[1:]):
            mask = visible & (station >= low) & (station < high)
            count = int(mask.sum())
            if not count:
                continue
            record = dict(frame=frame, start_m=low, end_m=high, pixels=count)
            record['rgb_mae'] = round(float(np.mean(error[mask])) / 2.55, 4)
            for key, h in [('reference', heat), ('render', rendered)]:
                hot = mask & (h > 0)
                record[key + '_hot_pixels'] = int(hot.sum())
                record[key + '_center_x_m'] = round(float(np.mean(stage_x[hot])), 3) if hot.any() else None
            report.append(record)
    if not report:
        raise ValueError('No visible river. Check the selected frames and ground shader.')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('maps', 'capture', 'reference', 'depth'):
        parser.add_argument(name, type=Path)
    cv2.setNumThreads(1)
    print(json.dumps(sections(parser.parse_args()), indent=2, allow_nan=False))
