"""Compile public metrics from local Lighthouse and playback captures. No screenshots or paths."""
from pathlib import Path
import argparse
import csv
import json
import statistics
import re

parser = argparse.ArgumentParser(description=__doc__)
for key in ['before', 'after', 'before-lh', 'after-lh']:
    parser.add_argument('--'+key, type=Path, nargs='+', required=True,
                        help='One or more result directories. The last matching file wins.')
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()

names = {
    'redline':'Redline', 'ashfall':'Ashfall', 'undertow':'Undertow', 'orrery':'Orrery',
    'water':'Tide Pools', 'smoke':'Pressure', 'walker':'Surveyor', 'flux':'Flux',
    'monolith':'Monolith', 'eclipse':'Eclipse', 'bloom':'Bloom', 'pilot':'Borrowing Time',
    'fire':'Flash Point', 'engine':'Spool Up', 'silk':'Mantle', 'meadow':'Long Grass',
    'clock':'Deadbeat', 'arc':'Breakdown', 'still-water':'Still Water', 'last-orders':'Last Orders',
    'contour':'Contour', 'forest-delivery':'Forest Delivery', 'salt-circuit':'Salt Circuit'
}
devices = ['mobile','tablet','laptop','desktop','workstation']
def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def require(valid, message):
    if not valid:
        raise ValueError(message)

def locate(folders, key):
    for folder in reversed(folders):
        p = folder / (key+'.json')
        if p.exists():
            return p
    raise FileNotFoundError(key)

before, after = [read(paths[0]/'run.txt') for paths in [args.before, args.after]]
for key in ['routes','profiles','network','base']:
    require(before[key] == after[key], 'Mismatched '+key)
require(after['base']=='https://mcbradd.github.io/Bradd_VFX/' and after['network']=='host','Expected live host')
require(re.fullmatch('[a-f0-9]{7,40}', after['revision']), 'Expected a Git revision')
require(list(after['profiles'])==devices and len(after['routes'])==27,'Check matrix')
require(after['windowMs']>=20000 and before['windowMs']>=6000,'Missing playback coverage')
def values(key, url, device, playback, lh):
    source = locate(playback, key)
    nav_source = locate(lh, key)
    r = read(source)
    report = read(nav_source)
    nav_meta = nav_source.with_name('run.txt')
    nav_revision = read(nav_meta)['revision'] if nav_meta.exists() else ''
    require(r['id']==key and r['url']==url==report['requestedUrl']==report['finalDisplayedUrl'], key+' route mismatch')
    require(not report.get('runtimeError') and report['categories']['performance']['score'] is not None, key+' failed Lighthouse')
    cfg = report['configSettings']
    require(cfg['throttlingMethod']=='simulate', key+' unexpected Lighthouse mode')
    for field in ['throttling','screenEmulation','emulatedUserAgent']:
        require(cfg[field]==after['profiles'][device][field], key+' Lighthouse '+field)
    require(r['network']=='host' and r['windowMs']>=6000 and r.get('first') and r.get('frames'), key+' incomplete playback')
    require(not r.get('lost') and not r['bad'] and not r['errors'], key+' playback errors')
    require(r['kind']=='plate' or 'RTX 4090' in (r.get('renderer') or ''), key+' unexpected GPU')
    if playback==args.after:
        run = read(source.with_name('run.txt'))
        require(all(run[k]==after[k] for k in ['base','network','profiles','routes','windowMs']),
                key+' release profile mismatch')
        require(r['revision']==run['revision'] and r['windowMs']==after['windowMs'], key+' release mismatch')
        require(r['revision']==nav_revision, key+' playback and Lighthouse revisions differ')
        for revision in [r['revision'], nav_revision]:
            require(re.fullmatch('[a-f0-9]{7,40}', revision), key+' invalid capture revision')
    start = r['first']+250
    frames = [v for v in r['frames'] if start<=v<start+6000]
    gaps = sorted(b-a for a,b in zip(frames,frames[1:]))
    require(sum(r['windows'][:6])==len(frames) and len(gaps)>0,key+' invalid cadence')
    # Observed main-thread task time before the first visible frame. This
    # includes the initial 50 ms of each task, unlike Lighthouse TBT.
    busy = sum(max(0, min(t+length,r['first'])-t) for t,length in r['stalls'])
    count = len([f for f in r['frames'] if start<=f<start+r['windowMs']])
    require(sum(r['windows'])==count and count*1000/r['windowMs']==r['fps'],key+' inconsistent fps')
    # A concurrent publication can advance the gallery while a matrix is
    # running. Record the requested modules from each individual trace.
    def selected_modules(urls):
        return ' '.join(sorted({u.split('/')[-1] for u in urls if re.search(
            r'/studies/(?:stage|ashfall|undertow|redline|bloom|eclipse|flux|monolith|orrery|lab/lab|field/pilot|realtime/player)\.js\?v=', u)}))
    stage = selected_modules(x[0] for x in r['resources'])
    lh_stage = selected_modules(x['url'] for x in report['audits']['network-requests']['details']['items'])
    lhmetrics = {short:round(report['audits'][long]['numericValue'],3) for short,long in [
        ('fcp','first-contentful-paint'),('lcp','largest-contentful-paint'),
        ('tbt','total-blocking-time'),('bytes','total-byte-weight'),('speedIndex','speed-index')]}
    # The probe records the rendering callback timestamp and the time the
    # usable gate was observed on different clocks within the refresh. Retain
    # the later of the gate and the next submission as a secondary indicator.
    second = max(r['first'],r['frames'][1])
    return dict(first=round(r['first'],3),second=round(second,3),opaque=round(r['opaque'],3),ttfb=round(r['ttfb'],3),
                startupLongTasks=round(busy,3), playbackRunBase=r['revision'],lhRunBase=nav_revision,
                playbackModules=stage,lhModules=lh_stage,
                seconds=r['windowMs']//1000, fps=r['fps'], worst=min(r['windows']),
                p95=round(r['p95'],3),maxGap=round(r['maxGap'],3),
                fps6=len(frames)/6,worst6=min(r['windows'][:6]),p956=round(gaps[(95*len(gaps)-1)//100],3),
                score=round(report['categories']['performance']['score']*100),
                **lhmetrics,playbackUTC=r['at'],lhUTC=report['fetchTime'],chrome=r['chrome'],
                lighthouse=report['lighthouseVersion'],mode=r['mode'],
                buffer=r['sizes'][0][1] if r['sizes'] else 'video',
                lastBuffer=r['sizes'][-1][1] if r['sizes'] else 'video',
                windows=' '.join(map(str,r['windows'])))

rows=[]
for name,path in after['routes'].items():
    scene=name.removesuffix('Free').removesuffix('Film')
    view=('Free' if name.endswith('Free') or name=='orrery' else 'Directed') if scene in ['orrery','redline','ashfall','undertow'] else ''
    for device in devices:
        key=name+'-'+device
        url=after['base']+path
        rows.append(dict(id=name,scene=scene,title=names[scene],view=view,device=device,url=url,
                         before=values(key,url,device,args.before,args.before_lh),
                         after=values(key,url,device,args.after,args.after_lh)))

out=args.output
out.mkdir(parents=True,exist_ok=True)
releases = list(dict.fromkeys(read(folder/'run.txt')['revision'] for folder in args.after))
used = {row['after']['playbackRunBase'] for row in rows}
releases = [rev for rev in releases if rev in used]
data=dict(revision=releases[-1],releases=releases,profiles=devices,rows=rows)
template=Path(__file__).with_name('report.html').read_text(encoding='utf8')
require(template.count('@@DATA@@')==1,'Broken report template')
(out/'index.html').write_text(template.replace('@@DATA@@',json.dumps(data,separators=(',',':')).replace('<','\\u003c')),encoding='utf8',newline='\n')
with (out/'measurements.csv').open('w',encoding='utf8',newline='') as f:
    writer=csv.writer(f,lineterminator='\n')
    labels=['id','title','view','device','url']
    fields=list(rows[0]['before'])
    writer.writerow([*labels,'revision',*[k+'_'+v for k in ['before','after'] for v in fields]])
    for row in rows:
        writer.writerow([*[row[k] for k in labels],row['after']['playbackRunBase'],*[row[k][v] for k in ['before','after'] for v in fields]])
for device in [*devices,'all']:
    selections=[r for r in rows if device=='all' or r['device']==device]
    for step in ['before','after']:
        s=[r[step] for r in selections]
        print(device,step,len(s),'median first',round(statistics.median(r['first'] for r in s),1),
              'under 500',sum(r['first']<500 for r in s),'LCP under 500',sum(r['lcp']<500 for r in s),
              'mean fps >=24',sum(r['fps']>=24 for r in s),'every second >=24',sum(r['worst']>=24 for r in s),
              'mean fps >=60',sum(r['fps']>=60 for r in s))
    print('lower startup',sum(r['after']['first']<r['before']['first'] for r in selections))
    print('below 24 avg',[(r['id'],round(r['after']['fps'],2)) for r in selections if r['after']['fps']<24])
