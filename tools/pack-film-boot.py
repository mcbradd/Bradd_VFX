"""Inline the controls before any film engine dependency can delay interaction."""
from pathlib import Path
from textwrap import indent
import argparse

tools = Path(__file__).resolve().parent
source = (tools / 'film-boot.js').read_text(encoding='utf8')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
args = parser.parse_args()
for film in ('contour', 'forest-delivery', 'last-orders', 'salt-circuit', 'still-water'):
    path = tools.parent / 'studies' / film / 'index.html'
    old = path.read_bytes()
    html = old.decode().replace('\r\n', '\n')
    head, marker, body = html.partition('  <script>\n')
    if not marker or '  </script>' not in body:
        raise SystemExit(f'Missing film bootstrap in {path}')
    result = head + marker + indent(source, '    ') + '  </script>' + body.split('  </script>', 1)[1]
    if result != html:
        if args.check:
            raise SystemExit(f'Stale film bootstrap in {path}')
        path.write_bytes(result.encode().replace(b'\n', b'\r\n' if b'\r\n' in old else b'\n'))
