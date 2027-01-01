"""Check the published Chrome sample. Exit 1 on a target miss, 2 on invalid evidence."""
import argparse
import csv
from itertools import product
import math
from pathlib import Path
import re
import sys

PROFILES = ('mobile', 'tablet', 'laptop', 'desktop', 'workstation')
ROUTES = ('redline ashfall undertow orreryFilm ashfallFree redlineFree undertowFree '
          'flux monolith eclipse bloom orrery water smoke walker fire engine silk '
          'meadow clock arc pilot still-water last-orders contour forest-delivery salt-circuit').split()


def check(data):
    expected = set(product(ROUTES, PROFILES))
    tests = {}
    for row in data:
        key = (row['id'], row['device'])
        if key not in expected or key in tests:
            raise ValueError(f'Unexpected or duplicate route/profile {key}')
        rev = row['revision']
        if not (re.fullmatch('[a-f0-9]{7,40}', rev)
                and row['after_playbackRunBase'] == row['after_lhRunBase'] == rev
                and row['after_lhModules'] == row['after_playbackModules'] != ''
                and row['after_lighthouse'] and row['after_chrome']):
            raise ValueError(f'Build mismatch {key}')
        first = float(row['after_first'])
        rate = float(row['after_fps'])
        counts = list(map(int, row['after_windows'].split()))
        if not (math.isfinite(first) and first > 0
                and int(row['after_seconds']) == len(counts) == 20
                and min(counts) == int(row['after_worst']) >= 0
                and rate == sum(counts) / len(counts)
                and 0 <= float(row['after_score']) <= 100
                and 0 < float(row['after_lcp']) < math.inf):
            raise ValueError(f'Invalid timing evidence {key}')
        tests[key] = (first, rate, min(counts))
    if expected != set(tests):
        raise ValueError(f'Missing {sorted(expected - set(tests))}')
    return tests


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    default = Path(__file__).resolve().parents[2] / 'docs/perf-2027/measurements.csv'
    parser.add_argument('measurements', nargs='?', type=Path, default=default)
    args = parser.parse_args()
    try:
        with args.measurements.open(encoding='utf8', newline='') as source:
            tests = check(csv.DictReader(source))
    except (OSError, KeyError, ValueError, TypeError, csv.Error) as error:
        print('Invalid report', error, file=sys.stderr)
        return 2
    print('Emulated Chrome profiles. One host GPU. Counts use visible submissions.')
    print(f'{"route":18}  {"<500 ms":>8} {"min 24":>8} {"avg 60":>8} {"both":>8}')
    total = 0
    for name in ROUTES:
        cases = [tests[name, p] for p in PROFILES]
        cold = sum(t < 500 for t, _, _ in cases)
        floor = sum(worst >= 24 for _, _, worst in cases)
        preferred = sum(rate >= 60 for _, rate, _ in cases)
        both = sum(t < 500 and worst >= 24 for t, _, worst in cases)
        print(f'{name:18}  {cold:8} {floor:8} {preferred:8} {both:8}')
        total += both
    print(total, 'of', len(tests), 'met both the strict start and one-second floor')
    return int(total != len(tests))


if __name__ == '__main__':
    sys.exit(main())
