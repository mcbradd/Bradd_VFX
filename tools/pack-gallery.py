"""Refresh the gallery's inline styles and controls from their editable sources."""
import argparse
import hashlib
import json
import posixpath
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
gallery = root / 'studies'
page = gallery / 'index.html'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
args = parser.parse_args()

# Require the animation packet and fallback from the same export.
suit = gallery / 'ashfall'
performer = (suit / 'performer.js').read_text(encoding='utf8')
for filename, key in [('take.bin', 'takeSHA'), ('take.atk', 'takePackedSHA')]:
    digest = hashlib.sha256((suit / filename).read_bytes()).hexdigest()
    if f"{key}='{digest}'" not in performer:
        raise SystemExit('Refresh animation with python tools/ashfall/pack_take.py and bump the performer imports')

def source(path):
    return path.read_text(encoding='utf8').rstrip()

def refresh(html, tag, text):
    start = html.index(tag) + len(tag)
    end_tag = '</' + tag[1:].split()[0] + '>'
    end = html.index(end_tag, start)
    if end_tag in text.lower():
        raise ValueError(f'Unexpected {end_tag} in source')
    return html[:start] + '\n' + text + '\n  ' + html[end:]

original = page.read_bytes()
html = original.decode('utf8').replace('\r\n', '\n')
styles = [gallery / 'shared.css', gallery / 'site.css', root / 'sound.css']
html = refresh(html, '<style id="gallery-styles">', '\n'.join(map(source, styles)))
# Both modules run in the same scope here. Dynamic imports remain relative
# to studies/ and do not load any other scene at entry.
dependency, controls = source(gallery / 'site.js').split('\n', 1)
if dependency != "import {isMuted, rememberMute, muteBadge} from '../sound.js'":
    raise ValueError('Update the gallery dependency list before packing')
wave_import, controls = controls.split('\n', 1)
if wave_import != "import {loadWave} from './wave.js'":
    raise ValueError('Missing gallery audio dependency')
wave = source(gallery / 'wave.js')
assets = json.loads(wave.splitlines()[0].split('=', 1)[1])
for name, item in assets.items():
    for ext, key in [('wav', 'sha'), ('wgp', 'packedSHA')]:
        if hashlib.sha256((gallery / (name + '.' + ext)).read_bytes()).hexdigest() != item[key]:
            raise SystemExit('Refresh audio with python tools/pack-gallery-audio.py')
    if ("./" + item['wav']) not in controls:
        raise SystemExit('The native and Web Audio soundtrack versions must match')
# The gallery already ships the controls inline. Avoid a module fetch on play.
controls = 'const loadWave=(()=>{\n' + wave.replace('export ', '') + '\nreturn loadWave\n})()\n' + controls
tag, = re.findall(r'<script type="module" data-source="site\.js\?v=\d+">', html)
html = refresh(html, tag, source(root / 'sound.js') + '\n' + controls)
# Flatten each scene's static imports at build time. The visitor only
# preloads the entry they chose, with the same URLs as the module loader.
# Modulepreload URLs bypass import map resolution, so apply the same exact aliases here.
aliases = json.loads(html.split('<script type="importmap">')[1].split('</script>')[0])['imports']
def module_tree(entry):
    seen = {}
    def visit(url):
        if url in seen:
            return
        seen[url] = None
        path = gallery / url.split('?')[0]
        for spec in re.findall(r"""^import .*?from ['"](\.[^'"]+)['"]""", source(path), re.M):
            visit(posixpath.normpath(posixpath.join(posixpath.dirname(url), spec)))
    visit(entry)
    return list(dict.fromkeys(aliases.get("./" + url, url).removeprefix("./") for url in seen))

entries = re.findall(r"""import\(['"]\./([^'"]+)['"]\)""", source(gallery / 'stage.js').split('export function loadScene', 1)[0])
routes = {entry.split('.')[0]: module_tree(entry) for entry in entries}
names = re.findall(r"\{name:'([^']+)'", html.split('const names=shots')[0])
if sorted(routes) != sorted(name.lower() for name in names):
    raise ValueError('Scene modules do not match the gallery routes')
start = html.index('    const sceneModules=')
end = html.index('    for(const url of sceneModules', start)
html = html[:start] + '    const sceneModules=' + json.dumps(routes, separators=(',', ':')) + '\n' + html[end:]
if b'\r\n' in original:
    html = html.replace('\n', '\r\n')
result = html.encode('utf8')
if result != original:
    if args.check:
        raise SystemExit('Refresh studies/index.html with tools/pack-gallery.py')
    page.write_bytes(result)

# Keep both entry points independent of an extra network request.
home = root / 'home.js'
original = home.read_bytes()
begin, end = b'function createPacer()', b'const pacer=createPacer()'
gallery_js = controls.encode('utf8')
shared = gallery_js[gallery_js.index(begin):gallery_js.index(end)]
result = original[:original.index(begin)] + shared + original[original.index(end):]
if result != original:
    if args.check:
        raise SystemExit('Refresh home.js with tools/pack-gallery.py')
    home.write_bytes(result)

# The homepage player runs before modules arrive. Keep one editable implementation.
landing = root / 'index.html'
original = landing.read_bytes()
preview = source(gallery / 'lab/preview.js').removeprefix('export')
if '</script' in preview.lower():
    raise ValueError('Invalid inline preview player')
newline = b'\r\n' if b'\r\n' in original else b'\n'
start = original.index(b' function streamPreview(')
end = original.index(b' video.attachPreview=', start)
result = original[:start] + (preview+'\n').encode().replace(b'\n', newline) + original[end:]
if original != result:
    if args.check:
        raise SystemExit('Refresh homepage preview with tools/pack-gallery.py')
    landing.write_bytes(result)

# The field viewer needs all four sheets before the visitor can inspect
# an exposure. Keep their cascade order and resolve studio's font URLs
# relative to studies/field/ instead of the portfolio root.
field = gallery / 'field'
field_page = field / 'index.html'
original = field_page.read_bytes()
field_css = [
    source(field / 'field.css'),
    source(root / 'studio.css').replace('url(studies/', 'url(../'),
    source(gallery / 'breakdown/launch.css'),
    source(root / 'scene-ui.css'),
]
html = refresh(original.decode('utf8'), '<style id="field-styles">', '\n'.join(field_css))
result = html.encode('utf8')
if result != original:
    if args.check:
        raise SystemExit('Refresh studies/field/index.html with tools/pack-gallery.py')
    field_page.write_bytes(result)
