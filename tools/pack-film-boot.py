"""Inline the controls before any film engine dependency can delay interaction."""
from pathlib import Path
from textwrap import indent
import argparse
import json
import posixpath
import re

tools = Path(__file__).resolve().parent
source = (tools / 'film-boot.js').read_text(encoding='utf8')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
args = parser.parse_args()


def preload_modules(html, directory):
    # Leave the manually prioritized entry modules and shot data in place.
    # Only follow static imports, so optional features stay lazy.
    begin = '  <!-- Film dependencies -->'
    end = '  <!-- End film dependencies -->'
    if begin in html:
        head, block = html.split(begin)
        html = head + block.split(end + '\n')[1]
    aliases = json.loads(html.split('<script type="importmap">')[1].split('</script>')[0])['imports']
    entries = re.findall(r'<link rel="modulepreload" href="([^"]+)">', html)
    modules = set(entries)
    queue = list(entries)
    for url in queue:
        path = directory / url.split('?')[0]
        if url.startswith('../realtime/vendor/'):
            continue  # Three core and module are already explicit entries.
        for spec in re.findall(r"""^(?:import|export) .*?from ['"]([^'"]+)['"]""",
                               path.read_text(encoding='utf8'), re.M):
            if spec.startswith('.'):
                dep = posixpath.normpath(posixpath.join(posixpath.dirname(url), spec))
            elif spec in aliases:
                dep = aliases[spec]
            else:
                prefix, = [key for key in aliases if key.endswith('/') and spec.startswith(key)]
                dep = aliases[prefix] + spec[len(prefix):]
            if dep not in modules:
                modules.add(dep)
                queue.append(dep)
    hints = [f'  <link rel="modulepreload" href="{url}">' for url in queue[len(entries):]]
    return html.replace('</head>', '\n'.join([begin, *hints, end, '</head>']))


for film in ('contour', 'forest-delivery', 'last-orders', 'salt-circuit', 'still-water'):
    path = tools.parent / 'studies' / film / 'index.html'
    old = path.read_bytes()
    html = old.decode().replace('\r\n', '\n')
    head, marker, body = html.partition('  <script>\n')
    if not marker or '  </script>' not in body:
        raise SystemExit(f'Missing film bootstrap in {path}')
    # Keep each film's import and preload on the same player revision.
    player = re.search(r'href="(\.\./realtime/player\.js\?v=\d+)"', head)
    if player is None:
        raise SystemExit(f'Missing player preload in {path}')
    bootstrap = source.replace('__FILM_PLAYER_URL__', player[1])
    result = head + marker + indent(bootstrap, '    ') + '  </script>' + body.split('  </script>', 1)[1]
    result = preload_modules(result, path.parent)
    if result != html:
        if args.check:
            raise SystemExit(f'Stale film bootstrap in {path}')
        path.write_bytes(result.encode().replace(b'\n', b'\r\n' if b'\r\n' in old else b'\n'))
