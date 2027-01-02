"""Install the relief hooks on a freshly exported workbench bundle.

Run from any directory after staging a new app.js. Validate each anchor
before writing. All hooks sit inside the original GLSL templates.
"""
import argparse
import re
from pathlib import Path

folder = Path(__file__).resolve().parent
bundle = folder / 'app.js'
doc = folder / 'index.html'


def splice(text, anchor, replacement):
    if text.count(anchor) != 1:
        raise ValueError(f'Expected one shader anchor for {anchor!r}')
    return text.replace(anchor, replacement)


def install(source):
    hooks = re.findall(r'globalThis.terrainRelief\?\.(\w+)', source)
    if hooks:
        if sorted(hooks) != ['fragment', 'shade', 'vertex', 'vertexBody', 'water']:
            raise ValueError('Incomplete terrain relief hooks')
        for marker in ['#define RELIEF_CLASS', '#define RELIEF_IMAGERY',
                       '#define RELIEF_XR_UNIFORM', '#ifndef RELIEF_XR_UNIFORM']:
            if source.count(marker) != 1:
                raise ValueError(f'Incomplete terrain relief guard {marker}')
        return source
    for anchor, key in [
        ('out vec3 v_tl;', 'vertex'),
        ('v_tl = position;', 'vertexBody'),
        ('in vec3 v_tl;', 'fragment'),
        ('// slope classes (P1.5)', 'shade'),
        ('water = mix(water, vec3(0.56, 0.86, 1.0), 0.72 * smoothstep(0.35, 0.95, crest));', 'water')
    ]:
        hook = '${globalThis.terrainRelief?.' + key + ' ?? ""}'
        if key == 'fragment':
            hook += '\n#define RELIEF_XR_UNIFORM\nuniform float u_xrSrgb;'
        text = anchor + '\n' + hook
        if key == 'shade':
            text = hook + '\n  ' + anchor
        source = splice(source, anchor, text)
    source = splice(source, '\nuniform float u_xrSrgb;\nvec3 encodeSrgb',
                    '\n#ifndef RELIEF_XR_UNIFORM\nuniform float u_xrSrgb;\n#endif\nvec3 encodeSrgb')
    source = splice(source, 'uniform vec3 u_classColor[8];',
                    '#define RELIEF_CLASS\nuniform vec3 u_classColor[8];')
    source = splice(source, 'uniform sampler2D u_imagery; uniform float u_introImagery;',
                    '#define RELIEF_IMAGERY\nuniform sampler2D u_imagery; uniform float u_introImagery;')
    return source


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    old = bundle.read_bytes().decode()
    source = install(old.replace(chr(13), ''))
    if chr(13) in old:
        source = source.replace(chr(10), chr(13) + chr(10))
    html = doc.read_bytes().decode()
    entry = '<script type="module" src="relief.mjs?v=1"></script>'
    if not re.search(r'<script type="module" src="relief.mjs[?]v=[a-zA-Z0-9_-]+"></script>', html):
        html = splice(html, '<script src="app.js"></script>', entry)
    if args.check:
        if source != old or html != doc.read_bytes().decode():
            raise SystemExit('Run python terrain/port-relief.py')
        print('Terrain relief hooks verified')
        raise SystemExit(0)
    if source != old:
        bundle.write_bytes(source.encode())
    if html != doc.read_bytes().decode():
        doc.write_bytes(html.encode())
    print('Terrain relief hooks installed')
