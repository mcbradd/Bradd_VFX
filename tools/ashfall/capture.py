"""Render the active WebGL2 draw path at source timestamps. No reference supplied to web code."""
from pathlib import Path
import argparse, base64, time, json, sys, re
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder',type=Path)
parser.add_argument('--site',default='http://127.0.0.1:8264/')
parser.add_argument('--frames',nargs='*',type=int)
parser.add_argument('--orbit',nargs=2,type=float,metavar=('YAW','PITCH'),help='Fix an inspection angle in radians for the frame sequence')
parser.add_argument('--views',action='store_true')
parser.add_argument('--touch',action='store_true',help='Use coarse-pointer assets at the same comparison resolution')
parser.add_argument('--double',action='store_true',help='Render the film at 2560 x 1408 for supersampling')
parser.add_argument('--profile',action='store_true')
parser.add_argument('--verify-break',action='store_true',help='Compare the impact against a second render with intact glazing')
parser.add_argument('--verify-shell',action='store_true',help='Check the displaced rind and shutter silhouette against the frame edges')
parser.add_argument('--river-map',action='store_true',help='Write terrain coordinates for river.py in place of regular exposures')
parser.add_argument('--lens-depth',action='store_true',help='Export camera depth in millimetres for lens_fit.py')
parser.add_argument('--treatment',action='store_true',help='Use the alternate DP cut on the local server')
args=parser.parse_args()
if args.orbit and (args.views or args.lens_depth or args.river_map or args.profile or args.verify_shell or args.verify_break):
 parser.error('Use a separate orbit capture so film checks keep their authored lens')
if args.lens_depth and (args.river_map or args.double or args.views or args.profile or args.verify_break or args.verify_shell or args.touch):
 parser.error('Capture lens depth separately at the native film resolution')
if args.river_map and (args.double or args.views or args.profile or args.verify_break or args.verify_shell):
 parser.error('Use a separate native capture for the river map')
out=args.folder
out.mkdir(exist_ok=True,parents=True)
if (args.river_map or args.lens_depth) and any(out.iterdir()):
 parser.error('Use an empty directory for diagnostic captures')
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 page=b.new_page(has_touch=args.touch,viewport={'width':1440,'height':920},reduced_motion='reduce')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:print(m.text[:350],flush=True) if m.type in ('error','warning') else None)
 page.on('response',lambda r:errors.append([r.status,r.url]) if not r.ok else None)
 base=args.site.rstrip('/')+'/studies/'
 page.route('**/favicon.ico', lambda route: route.fulfill(status=204))
 if args.lens_depth:
    # Only replace the final color write. Keep the actual depth buffer,
    # clipping, camera and visible surfaces, including the actor and lab.
    def lens_depth(route):
        response=route.fetch()
        script=response.text()
        # Omit the grain buffers when reading the opaque set depth.
        # Do not let their pigment overwrite millimetres in the probe.
        if script.count('air.flakes(s)')!=1:
            raise RuntimeError('Check the Ashfall particle pass before fitting')
        script=script.replace('air.flakes(s)','')
        marker='pixel=vec4(veil(uv,outColor),1.);'
        if script.count(marker)!=1:
            raise RuntimeError('Check the Ashfall resolve pass before fitting')
        route.fulfill(response=response,body=script.replace(marker,'''
          float rangeZ=.03/max(.0002,1.0002-texelFetch(depth,ivec2(gl_FragCoord.xy),0).r);
          float mm=clamp(floor(rangeZ*1000.+.5),0.,65535.);
          pixel=vec4(floor(mm/256.),mod(mm,256.),0.,255.)/255.;
        '''))
    page.route('**/studies/ashfall.js*',lens_depth)
 if args.river_map:
    # Rasterize the actual bed and occluding bank geometry. Keep the normal
    # set transform and camera but omit the actor, glazing and atmosphere.
    def river_map(route):
        response=route.fetch()
        script=response.text()
        if '/ashfall/ground.js' in response.url:
            script=script.replace('pixel=vec4(glow*(.64+.54*edge),1.);','discard;')
            begin=script.index('pixel=vec4(c,1.);',script.index('const fragment ='))
            end=begin+len('pixel=vec4(c,1.);')
            script=script[:begin]+'''
              if(q.y<0.||q.y>12.65||q.x< -2.||q.x>4.33) pixel=vec4(0.,0.,0.,1.);
              else pixel=vec4((q.x+2.)*40.,q.y*20.,float(part)+246.,255.)/255.;
            '''+script[end:]
        else:
            begin=script.index('   air.begin(s,performer,valley.survey)')
            end=script.index('   resolve(s,air)')+len('   resolve(s,air)')
            script=script[:begin]+'   api.begin(s)\n   valley(s)\n   gl.bindVertexArray(null)'+script[end:]
        route.fulfill(response=response,body=script)
    page.route('**/studies/ashfall.js*',river_map)
    page.route('**/studies/ashfall/ground.js*',river_map)
 if args.treatment:
    if args.orbit or args.views or not base.startswith('http://127.0.0.1:'):
        parser.error('Use the local film angle for the treatment')
    def treatment(route):
        response=route.fetch()
        script=response.text()
        mark='  return s\n}'
        if script.count(mark)!=1:raise RuntimeError('Check stageSpace return')
        camera=Path(__file__).with_name('treatment.js').read_text()
        route.fulfill(response=response,body=script.replace(mark,'  treatment(s)\n'+mark)+'\n'+camera)
    page.route('**/ashfall/stage-space.js*',treatment)
 page.goto(base+'site.css')
 began=time.monotonic()
 version=re.search(r"import\('\./stage\.js\?v=(\d+)'\)",(Path(__file__).resolve().parents[2]/'studies/site.js').read_text(encoding='utf8')).group(1)
 setup="""async ([version,scale])=>{
   const {createStage}=await import('./stage.js?v='+version)
   const c=document.createElement('canvas')
   c.width=1280*scale;c.height=704*scale
   const stage=createStage(c)
   const gl=c.getContext('webgl2')
   const dev=gl.getExtension('WEBGL_debug_renderer_info')
   if(!await stage.select(0))throw Error('Selection failed')
   window.capture=(f,pass=0,yaw=0,pitch=0,energy=.65,params={},image=true)=>{
     const t=f/24
     stage.draw(t,0,0,pass,energy,{shot:t,yaw,pitch,amount:.65,steering:.5,split:.5,...params})
     const code=gl.getError()
     if(code||gl.isContextLost())throw Error('WebGL '+code)
     if(image)return c.toDataURL('image/png').split(',')[1]
   }
   window.bench=()=>{
     const times=[],dst=new Uint8Array(4)
     for(let i=-18;i<361;i++){
       const t=performance.now()
       capture(i<0?-i*18:i,0,0,0,.65,{},false)
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,dst)
       if(i>=0)times.push(performance.now()-t)
     }
     return times
   }
   // Warm the active material variants before comparing exact pixels.
   // Keep startup, cold draws and interactive playback separate in reports.
   window.warm=async()=>{
     for(let i=165;i<189;i++)capture(i,0,0,0,.65,{},false)
     gl.finish()
     await new Promise(resolve=>setTimeout(resolve,1300))
   }
   capture(0,0,0,0,.65,{},false)
   return {renderer:gl.getParameter(dev.UNMASKED_RENDERER_WEBGL),webgl:gl.getParameter(gl.VERSION),browser:navigator.userAgent}
 }"""
 settings=[version,2 if args.double else 1]
 info=page.evaluate(setup,settings)
 info['startup']=time.monotonic()-began
 print(info,flush=True)
 if args.views or args.verify_break:
    page.evaluate('warm()')
 def draw(name,*arg):
    result=page.evaluate('(a)=>capture(...a)',arg)
    (out/(name+'.png')).write_bytes(base64.b64decode(result))
 if args.orbit:info['orbit']=args.orbit
 for f in range(361) if args.frames is None else args.frames:
    draw('%03d'%f,f,0,*(args.orbit or (0,0)))
    if f%60==0:print(f,round(time.monotonic()-began,1),flush=True)
 if args.views:
    for f in (0,22,112,155,181,197,280,330):
        for i,(yaw,pitch) in enumerate([(-.6,0),(.6,0),(1.6,.23),(3.11,.14),(.15,-.42)]):
            draw('orbit-%03d-%d'%(f,i),f,0,yaw,pitch)
        for mode in (1,2,3,4):
            draw('pass-%03d-%d'%(f,mode),f,mode)
    for i,age in enumerate([.3,1.98,70/24,3.56]):
        draw('tap%d'%i,104,0,0,0,.65,{'shot':-1,'tap':{'time':104/24-age,'x':.5,'y':.5}})
    for i in [181,0,180,190,181]:
        name='repeat-%d'%i
        expected=out/('%03d.png'%i)
        draw(name,i)
        if expected.exists() and expected.read_bytes()!=(out/(name+'.png')).read_bytes():
            errors.append('Nondeterministic return to '+str(i))
 if args.profile:
    import numpy as np
    elapsed=np.array(page.evaluate('bench()'))
    info['synchronous_ms']={k:round(float(np.percentile(elapsed,q)),2) for k,q in [('median',50),('p95',95),('p99',99),('max',100)]}
    info['over41ms']=int((elapsed>1000/24).sum())
    print(info,flush=True)
 if args.verify_break:
    # Reflections can trip the luminance detector before glass breaks.
    # Freeze only the pane's age in a second page load, retaining all light,
    # camera and flight cues. Compare fresh captures from this run.
    from io import BytesIO
    from PIL import Image, ImageChops
    def pane_sample(f):
        png=base64.b64decode(page.evaluate('f=>capture(f)',f))
        return Image.open(BytesIO(png)).convert('RGB')
    normal={f:pane_sample(f) for f in range(165,185)}
    intercepted=[]
    def hold_pane(route):
        response=route.fetch()
        script=response.text()
        if script.count('s.frame-181')==1:
            intercepted.append(True)
            script=script.replace('s.frame-181','Math.min(-1,s.frame-181)')
        route.fulfill(response=response,body=script)
    page.route('**/ashfall/hatch.js*',hold_pane)
    page.reload()
    page.evaluate(setup,settings)
    page.evaluate('warm()')
    if not intercepted:
        errors.append('Unable to hold pane intact. Check the hatch imports and age expression.')
    changes={}
    for f,im in normal.items():
        delta=ImageChops.difference(im,pane_sample(f))
        r,g,blue=delta.split()
        peak=ImageChops.lighter(r,ImageChops.lighter(g,blue))
        pixels=im.width*im.height
        changes[f]=pixels-peak.histogram()[0]
        if (f<181 and changes[f]) or (f>=181 and changes[f]<.01*pixels):
            errors.append(f'Unexpected fracture response at {f} ({changes[f]} pixels)')
    info['fracture_pixels']=changes
    print('Fracture response',changes,flush=True)
 if args.verify_shell:
    # The CPU flight check uses a sphere. Measure the rasterized outline too,
    # including every shutter sample, vertex displacement and melt discard.
    from io import BytesIO
    from PIL import Image
    def isolate(route):
        response=route.fetch()
        script=response.text()
        if '/ashfall/meteor.js' in response.url:
            script=script.replace('if (!rows.length) return;', 'if (!rows.length || shape!==mesh) return;')
            script=script.replace('if(f<295)column(s,wakeDrift(f));','')
            script=script.replace('pixel = vec4(c,coverage);','pixel = vec4(1.);')
        else:
            begin=script.index('   air.begin(s,performer,valley.survey)')
            end=script.index('   resolve(s,air)')+len('   resolve(s,air)')
            script=script[:begin]+'   api.begin(s)\n   meteor(s)\n   gl.bindVertexArray(null)'+script[end:]
        route.fulfill(response=response,body=script)
    page.route('**/studies/ashfall.js*',isolate)
    page.route('**/studies/ashfall/meteor.js*',isolate)
    page.reload()
    page.evaluate(setup,settings)
    margins={}
    for f in range(110,188):
        png=base64.b64decode(page.evaluate('f=>capture(f)',f))
        mask=Image.open(BytesIO(png)).getchannel('R').point(lambda v:255 if v>200 else 0)
        bounds=mask.getbbox()
        if 111<=f<=181 and not bounds:
            errors.append(f'Missing flight shell at {f}')
        if bounds:
            left,top,right,bottom=bounds
            margins[f]=min(left,top,mask.width-right,mask.height-bottom)
            if margins[f]<=0 or f<111 or f>=187:
                errors.append(f'Unexpected shell bounds at {f}: {bounds}')
    info['shell_margin_px']=margins
    if margins:
        print('Smallest shell margin',min(margins.values()),'px at',min(margins,key=margins.get),flush=True)
 if args.lens_depth:info['map']='camera-z-mm-v1'
 if args.river_map:info['map']='river-xz-v1'
 info['errors']=errors
 (out/'capture.json').write_text(json.dumps(info,indent=2))
 b.close()
 if errors:sys.exit(str(errors))
