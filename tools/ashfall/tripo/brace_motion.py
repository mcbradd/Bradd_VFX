"""Compare the bracing glove and helmet with First_Three_Seconds at 1280x704, 24 fps.

Supply folders of numbered PNGs, 000.png through 026.png. This measures
screen displacement from each first frame, independently of contact in 3D.
"""
from pathlib import Path
import argparse
import cv2 as cv
import numpy as np


def track(folder, x, y):
    def read(i):
        path = folder / f'{i:03d}.png'
        im = cv.imread(str(path), cv.IMREAD_GRAYSCALE)
        if im is None or im.shape != (704, 1280):
            raise ValueError(f'Expected a 1280x704 image at {path}')
        return im

    prev = read(0)
    mask = np.zeros_like(prev)
    mask[y-36:y+37, x-42:x+43] = 255
    pts = cv.goodFeaturesToTrack(prev, 50, .01, 4, mask=mask)
    if pts is None:
        raise ValueError('No trackable features')
    positions = [pts.copy()]
    valid = np.ones(len(pts), dtype=bool)
    for i in range(1, 27):
        cur = read(i)
        q, forward, _ = cv.calcOpticalFlowPyrLK(prev, cur, pts, None, winSize=(25,25), maxLevel=2)
        back, reverse, _ = cv.calcOpticalFlowPyrLK(cur, prev, q, None, winSize=(25,25), maxLevel=2)
        valid &= (forward[:,0] == 1) & (reverse[:,0] == 1)
        valid &= np.linalg.norm(back[:,0] - pts[:,0], axis=1) < 1.5
        positions.append(q)
        pts, prev = q, cur
    if valid.sum() < 8:
        raise ValueError(f'Only {valid.sum()} consistent tracks. Inspect tracking crop.')
    path = np.array(positions)[:,valid,0]
    return np.median(path - path[0], axis=1)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('clip', type=Path)
    parser.add_argument('capture', type=Path)
    parser.add_argument('--center', type=int, nargs=2, default=(316,415))
    parser.add_argument('--helmet-center', type=int, nargs=2, default=(729,177))
    args = parser.parse_args()
    ref = track(args.clip, 304, 420)
    test = track(args.capture, *args.center)
    for name, path in [('clip', ref), ('capture', test)]:
        print(name, 'displacement', path[-1].round(2), 'vertical span', round(float(np.ptp(path[:,1])),2))
    error = np.linalg.norm(test-ref, axis=1).mean()
    print('Mean displacement error in pixels', round(float(error),2))
    # Bound the final seat as well as the average. A shortened push can
    # otherwise pass when the glove is stationary for most of the hold.
    seat_error = np.linalg.norm(test[-1] - ref[-1])
    print('Seat displacement error in pixels', round(float(seat_error),2))
    if seat_error > 6 or np.ptp(test[:,1]) > 16 or error > 8:
        raise SystemExit('Check bracing hand travel through seating')

    # The ear fitting is a rigid landmark. The visor reflection can move
    # independently as the pane seats and is unsuitable for tracking.
    ear = track(args.clip, 727, 168)
    rendered = track(args.capture, *args.helmet_center)
    travel = np.linalg.norm(rendered - ear, axis=1)
    print('Helmet mean displacement error in pixels', round(float(travel.mean()),2))
    if travel.mean() > 7 or rendered[20,0] >= 0 or rendered[-1,0] <= rendered[20,0]:
        raise SystemExit('Check helmet approach and recovery through seating')
