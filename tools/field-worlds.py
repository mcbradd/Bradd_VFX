"""Small reproducible checks for field-worlds.md. Run after field-worlds-blender.py."""
import json
import base64
from pathlib import Path
import sys
import numpy as np
import cv2 as cv
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1])
checks = json.loads((out/'checks.json').read_text())
print('Blender', checks)
def frame(name):
    pixels = cv.imread(str(out/(name+'.png')))
    assert pixels is not None and pixels.shape == (192,320,3)
    return pixels

def mean_error(a,b):
    return float(cv.absdiff(a,b).mean())

layout = [frame('layout%02d'%i) for i in range(1,18)]
shot = [frame('shot%02d'%i) for i in range(1,18)]
assert len(layout)%8 == 1 and all(n%64 == 0 for n in layout[0].shape[:2])
for tag in ('normal','albedo','light'):
    # Check the OpenEXR identifier and a distinct per-pass file.
    data = (out/(tag+'.exr')).read_bytes()
    assert data.startswith(bytes.fromhex('762f3101')) and len(data)>1000
assert len({(out/(tag+'.exr')).read_bytes() for tag in ('normal','albedo','light')}) == 3
assert checks['drift'] == [7]
changes = [mean_error(a,b) for a,b in zip(shot,shot[1:])]
assert sorted(range(len(changes)),key=changes.__getitem__,reverse=True)[:2] == [5,6]
print('Layout and reference',len(layout),layout[0].shape,mean_error(layout[0],frame('finish')))
print('Clay and wire differences',*[mean_error(frame('finish'),frame(n)) for n in ('clay','wire')])
print('Three sample checks',[i for i in (1,8,17) if i in checks['drift']])
print('Largest motion changes',sorted([(round(mean_error(a,b),2),i+2)
      for i,(a,b) in enumerate(zip(shot,shot[1:]))],reverse=True)[:3])
# Transfer a grade without moving edges. Check registration on a known patch.
source = frame('finish')
grade = cv.convertScaleAbs(source,alpha=.8,beta=12)
shifted = np.roll(grade,5,axis=1)
for img,offset in ((grade,0),(shifted,5)):
    score, transform = cv.findTransformECC(cv.cvtColor(source,cv.COLOR_BGR2GRAY),
        cv.cvtColor(img,cv.COLOR_BGR2GRAY),np.eye(2,3,dtype=np.float32),cv.MOTION_TRANSLATION,
        (cv.TERM_CRITERIA_COUNT|cv.TERM_CRITERIA_EPS,60,.0001))
    assert score > .9 and abs(transform[0,2]-offset)<.2 and abs(transform[1,2])<.2
    print('Loading plate offset',round(float(transform[0,2]),2),round(float(transform[1,2]),2))
# Lower contrast on one unchanging signal. Measure the difference from its surround.
gray = cv.cvtColor(source,cv.COLOR_BGR2GRAY)
for fog in (0,.4,.8):
    fogged = gray*(1-fog)+fog*128
    print('Fog and contrast', fog,round(float(fogged[73:79,131:164].mean()-fogged[90:96,131:164].mean()),2))
# Track a deterministic route through the same collision rule at different display rates.
def route(hz):
    pos = 0
    ticks = 0
    unlocked = False
    for display in range(1,hz*3+1):
        while ticks < (display*120)//hz:
            if pos == 96:
                unlocked = True
            pos = min(pos+1,216 if unlocked else 120)
            ticks += 1
    return pos,ticks
assert all(route(hz)==(216,360) for hz in (30,60,144))
print('Route ticks',route(144),'at 30, 60 and 144 Hz')
# Camera test using synthetic points in metres and independently projected pixels.
points = np.array([[x,y,z] for z in (0,1) for y in (-1,1) for x in (-1,1)],dtype=float)
intrinsics = np.array([[460.,0,160],[0,460,96],[0,0,1]])
rotation = np.array([.1,.2,-.05])
translation = np.array([.3,-.1,6.])
pixels = cv.projectPoints(points,rotation,translation,intrinsics,None)[0]
for focal in (460,390):
    matrix = intrinsics.copy()
    matrix[0,0] = matrix[1,1] = focal
    ok,r,t = cv.solvePnP(points,pixels,matrix,None)
    assert ok
    residual = cv.projectPoints(points,r,t,matrix,None)[0]-pixels
    assert np.linalg.norm(residual) < .001 if focal == 460 else np.linalg.norm(residual)>1
    print('Camera',focal,'RMS px',round(float(np.sqrt(np.mean(np.sum(residual**2,axis=-1)))),4))
# Screen footprint test on local art. Both candidates use the same mip-equivalent downsample.
asset = cv.imread(str(root/'studies/redline.webp'))
assert asset is not None
for width in (256,1024):
    plate = cv.resize(asset,(width,width//2),interpolation=cv.INTER_AREA)
    print('Local image proxy',width,'bytes',plate.nbytes,'error at 160px',
        round(mean_error(cv.resize(plate,(160,80),interpolation=cv.INTER_AREA),
                         cv.resize(asset,(160,80),interpolation=cv.INTER_AREA)),3))
# Pack scripts in memory to isolate overhead. No external network or dependency download.
vendor = root/'studies/realtime/vendor'
files = {n:(vendor/n).read_bytes() for n in ('three.module.js','three.core.js')}
script = Path(__file__).with_name('field-worlds-browser.js').read_bytes()
files['scene.js'] = script
html = b'<!doctype html><script type="module" src="/scene.js"></script>'
print('Browser files',sum(map(len, files.values()))+len(html),'raw bytes')
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    page = browser.new_page()
    def serve(route):
        name = route.request.url.split('/')[-1]
        if name == '':
            route.fulfill(body=html,content_type='text/html')
        elif name in files:
            route.fulfill(body=files[name],content_type='text/javascript')
        else:
            route.abort()
    page.route('**/*',serve)
    page.on('pageerror',lambda error:print('Page error',error))
    page.goto('http://localhost/')
    page.wait_for_function('window.result !== undefined',timeout=15000)
    print('Chrome',browser.version,page.evaluate('window.result'))
    original = page.evaluate('window.result')
    assert original['routes']==[[216,360,True]]*3 and original['blocked']==[120,360,False]
    def data_url(data):
        return 'data:text/javascript;base64,'+base64.b64encode(data).decode()
    module = files['three.module.js'].replace(b'./three.core.js',b'field-core')
    mapping = {'imports':{'field-core':data_url(files['three.core.js']),
                          'field-three':data_url(module)}}
    bundle = ('<!doctype html><script type="importmap">'+json.dumps(mapping)+'</script>'+
              '<script type="module">'+script.decode().replace('/three.module.js','field-three')+'</script>')
    path = out/'standalone.html'
    path.write_text(bundle,encoding='utf8')
    page.unroute('**/*')
    page.goto(path.as_uri())
    page.wait_for_function('window.result !== undefined',timeout=15000)
    assert original==page.evaluate('window.result')
    print('Single-file bytes and exact result match',path.stat().st_size)
    assert original['single']==[256,3072] and original['batch']==[1,3072]
    assert original['lod'][1] < original['dense'][1] and 0 < original['meanRGBA'] < .1
    assert original['changed']==0 and original['surface']>0 and original['contactChange']>0
    assert all(row[2]==1 for row in original['response'])
    assert np.ptp([row[0] for row in original['response']])<1e-8
    browser.close()
