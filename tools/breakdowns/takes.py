"""Capture recipes. All camera and layer overrides live outside the shipped players."""
takes = {}
def add(key, frame='', **kwargs):
    takes[key] = dict(frame=frame, **kwargs)

for i, effect in enumerate(['paste','match','fill','fault'], 1):
    add('pilot-'+effect, variant=i, length=2, fps=16)

add('engine-vanes','isolate();fx.children[0].children.slice(1).forEach(o=>o.visible=false);view(V(0,1.8,0),5.04,.1+p*.91,.21)',gain=.64)
add('engine-drive','isolate();view(V(0,1.8,0),5.56,.57+p*.45,.25)',variant=1,length=5,span=5)
add('engine-travel','isolate();view(V(0,1.8,0),6.32,.1+p*1.2,.26)',variant=2)
add('engine-shell','fx.visible=false;view(V(0,1.8,0),6.7,.23,.32)',variant=3,span=9,length=5)
add('clock-ratio','isolate();fx.children.forEach((o,i)=>{o.visible=i<2;o.children.at(-1).visible=false});view(V(-.12,1.96,0),2.5,-.17+p*.35,.09)')
add('clock-tick','isolate();view(V(0,1.86,0),4,.12,.09)',variant=1)
add('clock-reverse','isolate();view(V(.34,1.99,0),3.92,.21,.14)',variant=2)
add('clock-bridge','isolate();view(V(0,1.82,.7),4.76,-.31-p*.92,.19)',variant=3)
add('silk-contact','fx.children[0].material.wireframe=true;view(V(0,1.68,0),3.64,.3,-.05)',span=6,
    changes=[('lab/silk.js','const R=.79,segments=256,rows=84','const R=.79,segments=80,rows=28')])
add('silk-folds','isolate();view(V(.24,1.4,0),4.29,.36+p*.49,.17)',variant=3,span=6)
for i, material in enumerate(['satin','silk','linen']):
    add('silk-'+material,'isolate();view(V(.15,1.75,0),3.6,.16+p*.96,.33)',variant=i,gain=.38)

add('meadow-roots','isolate();view(V(0,.59,0),2.02,.44+p,.12)',variant=0,
    changes=[
             ('lab/meadow.js','matrices[offset+12]=u','matrices[offset+12]=Math.hypot(x,z)<.62?u:200')])
add('meadow-wind','isolate();view(V(0,.7,0),6.2,.6,.43)',variant=2)
add('meadow-ripples','isolate();view(V(0,.38,0),8.4,.2,1.24)',variant=3)
add('meadow-light','isolate();view(V(0,.53,0),2.34,.6+p*.46,.06)',variant=1,
    changes=[('lab/meadow.js','matrices[offset+12]=u','matrices[offset+12]=Math.hypot(x,z)<1?u:200')])

for mode, condition, k in [('leader','points!==paths[0].points',1),('forks','!fade && points!==paths[0].points',1),('cascade','fade',2),('hot','false',3)]:
    add('arc-'+mode,'isolate();fx.children.forEach(o=>{if(o.isSprite)o.visible=false});view(V(0,2.05,0),2.1,-.4+p*.8,.11)',variant=k,
        changes=[('lab/arc.js','const length=points.length-1',f'if({condition})continue;const length=points.length-1'),
                 ('lab/arc.js','contact.visible=mode===0||mode===3','contact.visible=false')],span=3 if k==1 else 1.4)
add('arc-contact','fx.children.forEach(o=>{if(o.isMesh||o.isLight)o.visible=false});view(V(0,2,0),2.55,.3,.18)')
add('arc-spill','fx.children.forEach(o=>{if(o.isMesh)o.visible=false});view(V(0,1.79,0),3.58,-.44,.13)',changes=[('lab/arc.js','contact.visible=mode===0||mode===3','contact.visible=false')])

for i, part in enumerate(['flame','jet','wind','smolder']):
    add('fire-'+part,'isolate();fx.children[0].visible=false;view(V(' + ('.48' if i==2 else '0') + ',' + ('1.32' if i==3 or i==1 else '1.61') + ',0),'+('2.04' if i==3 or i==1 else '3.05')+',-.15,.13)',variant=i, pre='r.toneMappingExposure=2.6' if i==3 else '')
add('fire-sparks','isolate();fx.children.at(-1).visible=false;view(V(.41,1.57,0),2.34,.1,.18)',variant=2,gain=1.35)
add('fire-light','fx.children[0].visible=fx.children.at(-1).visible=false;view(V(0,.76,0),3.7,.38,.43)')
add('fire-coals','fx.visible=false;view(V(0,.85,0),2.18,.28,.84)',variant=3)
add('pilot-flow',variant=5,length=4,span=2,fps=16,changes=[
    ('field/pilot.js','boot().catch',"""window.midpoint=async()=> (await import('./motion.js')).prepare(source,scene,detail)
boot().catch""")])
add('meadow-ground','fx.visible=false;view(V(0,0,0),5.8,.38+p*.91,.44)',
    changes=[('lab/meadow.js','mesh(soil,turf)','mesh(soil,turf).name="turf"')],pre='world.children.forEach(o=>o.visible=o.name==="turf"||o===demo.sky)')
add('meadow-haze','fx.visible=false;view(V(0,1,0),3,.12+p*.95,-.15)',pre='world.children.slice(3).forEach(o=>o.visible=false)')
def gallery(name, key, edits, frame='', **kwargs):
    changes=[(name+'.js', a,b) for a,b in edits]
    if name in ('eclipse','bloom'):
        changes.append(('space.js','vec2(.638,.52)','vec2(.5,.5)'))
    add(name+'-'+key,frame,changes=changes+kwargs.pop('changes',[]),**kwargs)

coreOff=('if(pass!==2)gl.drawArraysInstanced','if(false)gl.drawArraysInstanced')
filOff=('if(pass!==2&&pass!==4)','if(false)')
gallery('flux','core',[filOff],'options.yaw=.6*p',mode=1)
gallery('flux','threads',[coreOff],'options.yaw=.6*p',mode=1)
gallery('flux','trail',[],'options.amount=.9',mode=2)
gallery('flux','pulse',[filOff],'options.tap=tap',mode=1,span=1.95)
gallery('flux','glow',[('vec3 c = surface.rgb;','vec3 c = vec3(0.);')],'options.tap=tap',span=2.6)
gallery('flux','shadow',[('c += halo*','c=vec3(.2,.66,1.)*shadow; c += 0.*halo*')],'options.yaw=p')
noHalo=('if(pass!=4&&rad','if(false&&rad')
noDisc=('if(old.y*p.y<0.)','if(false)')
noRing=('float side=smoothstep','pixel=vec4(film(c*vignette),1.);return;float side=smoothstep')
noPlume=('c+=mix(vec3(1.,.36,.061)','c+=0.*mix(vec3(1.,.36,.061)')
gallery('eclipse','stars',[('if(r<.91)','if(false)'),noDisc,noHalo,noRing],'options.yaw=p*.4',mode=1)
gallery('eclipse','lens',[noDisc,noHalo,noRing],'options.yaw=p*.4')
gallery('eclipse','disc',[noHalo,noRing,noPlume,('float blue=sat','float blue=.35+0.*sat')],'options.pitch=.7',mode=2)
gallery('eclipse','shift',[noHalo,noRing,noPlume],'options.pitch=.22+.7*p',mode=2)
gallery('eclipse','wake',[noHalo,noRing,('c+=mix(vec3(1.,.36,.061)','c=mix(vec3(1.,.36,.061)')],'options.pitch=.5',mode=2)
gallery('eclipse','veil',[noDisc,noRing,('(.17+energy)','4.*(.17+energy)')],'options.pitch=-.18+.42*p',mode=2)
gallery('eclipse','rim',[noDisc,noHalo,('falloff*energy','falloff*energy*2.')],'options.amount=.13+.77*p',mode=2)
gallery('eclipse','flare',[noHalo,noRing,('return (c+vec3(.26','return (vec3(.26')],'options.pitch=.23;options.tap=tap',mode=2,span=1.63,poster=.6)
gardenOff=('if(pass==2){pixel','if(true){pixel')
dustOff=('if(pass===1||pass===4)return','return')
budOff=('flower(u,pass,parts)','')
dewOff=('if(wet>.81','if(false&&wet>.81')
close=('p.xy*2.44','p.xy*4.75')
gallery('bloom','petals',[gardenOff,dustOff,dewOff,('flower(u,pass,parts)','flower(u,pass,parts.slice(0,1))')],'options.amount=.22+.62*p;options.yaw=.49*p')
gallery('bloom','heart',[gardenOff,dustOff,('p.xy*2.44','p.xy*8.'),('anchor()*2.-1.', 'vec2(-.09,-.13)'),('flower(u,pass,parts)','flower(u,pass,parts.slice(1,4))')],'options.tap=tap;options.yaw=p-.1',span=2.5)
gallery('bloom','light',[gardenOff,dustOff,dewOff,('c*=.8+.21*grain+.31*veins;','c=base*transmitted*vec3(2.,1.12,.62);'),('c=mix(c,skyLight','c=mix(c,0.*skyLight')],'options.steering=p')
gallery('bloom','shadow',[gardenOff,dustOff,('if(pass==2){\n   pixel','if(true){pixel=vec4(film(vec3(.05+.42*lit)),1.);return;} if(pass==2){\n   pixel')],'options.steering=p')
gallery('bloom','dew',[gardenOff,dustOff,close,('vec2 cell=vec2(u*11.', 'c*=.18;vec2 cell=vec2(u*11.')],'options.steering=p;options.yaw=.5')
pollenBoost=('vec3(1.,.65,.23)*alpha*k','vec3(1.,.65,.23)*alpha*k*5.')
gallery('bloom','pollen',[gardenOff,budOff,pollenBoost,('3.+3.*hash','6.+5.*hash')],'options.yaw=.4*p')
gallery('bloom','burst',[gardenOff,close,pollenBoost,('flower(u,pass,parts)','flower(u,pass,parts.slice(1,3))'),('(small?350:660)-firstPollen','164-firstPollen')],'options.tap=tap;options.yaw=.7',span=2.5,poster=.25)
gallery('bloom','garden',[dustOff,budOff],'options.steering=p')

def gate(key,parts=(),edits=(),vista=False,rain=False,center='vec2(.5,.39)',lens='1.4',**opts):
    changes=[('vec2(.709,.463)',center),('mix(1.398,1.56,tall())',lens),
        ('[11,26,1,25]])','[11,26,1,25]].filter(([kind])=>'+str(list(parts))+'.includes(kind)))')]
    if not vista:
        changes.append(('gl_FragDepth=1.;','gl_FragDepth=1.;pixel=vec4(.018,.024,.042,1.);return;'))
    if not rain:
        changes.append(('gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,41*41)','return'))
    gallery('monolith',key,changes+list(edits),**opts)
gate('aperture',vista=True,edits=[('if(aperture){\n   c=haven','if(!aperture){pixel=finish(vec3(.002));return;} if(aperture){\n   c=haven'),('c+=vec3(1.62','c+=0.*vec3(1.62')],lens='2.38',center='vec2(.5,.3)',frame='options.yaw=.52*p-.26')
gate('charge',[0,1],frame='options.tap=tap;options.yaw=.45*p',lens='1.95',center='vec2(.5,.34)')
gate('arcs',[11],frame='options.tap=tap',lens='1.77',center='vec2(.5,.35)')
gate('orbit',[2],edits=[('pixel=finish(c);','pixel=finish(4.*c);')],frame='options.tap=tap;options.yaw=p*.6')
gate('leaves',[9],edits=[('pixel=finish(c);','pixel=finish(c*3.);')])
gate('wind',[3,4,5,6,7,8],edits=[('vec3(0.,1.62,0.)','vec3(-.71,.45,1.63)')],center='vec2(.5)',lens='6.1',frame='options.tap=tap;options.steering=1')
gate('rain',edits=[('tint=opacity','tint=6.*opacity')],rain=True,center='vec2(.5)',frame='options.steering=p;options.tap=tap')
gate('storm',vista=True,edits=[('bool aperture=t','bool aperture=false&&t'),('if(water<1.e5)c=lake(ro+ray*water,ray,st);','if(false)c=vec3(0);'),('if(t>0.&&t<water&&radius<3.7)','if(false)')],start=4,frame='options.yaw=.32*p')
gate('lightning',vista=True,edits=[('vec3 p=local(ro','pixel=finish(vec3(.46,.74,1.)*flash()*lightning(ro+ray*ridge(ro,ray,52.)));return;vec3 p=local(ro')],start=10.02,span=.68,length=3,poster=.25)
gate('mirror',[0,1],vista=True,edits=[('bool aperture=t','bool aperture=mirrored==1&&t'),('else c=ruins(ro,ray);','else c=mirrored==1?ruins(ro,ray):vec3(.0);')],center='vec2(.5,.87)',frame='options.yaw=.24*p',start=8)
gate('rings',vista=True,edits=[('vec3 reflected=sampleValue*sampleValue;','return vec3(.27,.62,1.)*(.03+.6*abs(splash)+abs(wave)+abs(pulseWave)); vec3 reflected=sampleValue*sampleValue;'),('bool aperture=t','bool aperture=false&&t'),('if(t>0.&&t<water&&radius<3.7)','if(false)')],frame='options.pitch=-.91;options.tap=tap',center='vec2(.5,.74)',lens='2.7',span=1.9)
gate('wet',[10],frame='options.yaw=p;options.tap=tap',center='vec2(.5,.54)',lens='3.4')

def solar(key, mask='true', layer='', extra=(),room=False, **opts):
    edits=[('[...instrument,...corona]', '[...instrument'+layer+']')]
    changes=list(extra)+[('orrery-instrument.js','color=vec4(film(linear),1.);','if('+mask+')discard; color=vec4(film(linear),1.);')]
    if not room:
        changes.append(('orrery-observatory.js','outColor=vec4(film(color),clamp(coc/16.,0.,1.));','outColor=vec4(.017,.021,.032,0.);'))
    if key not in ('gimbals','windows','mist','dust'):
        opts['frame']=opts.get('frame','')+';options.shot=t'
        if key in ('sparks','loops','halo','transit','sun','glare'):
            edits.append(('framing:[0,(-.019+.017*returnArc)*(1-push),lens,1]','framing:[0,0,.73,1]'))
    if key in ('loops','sparks','dust'):
        changes.append(('orrery-observatory.js','if(pass!==1&&pass!==4)gl.drawArraysInstanced','additive(gl);if(pass!==1&&pass!==4)gl.drawArraysInstanced'))
    if key=='gimbals':
        edits.append(('const vertical=.713-.14*compact','const vertical=.86'))
    if key in ('sparks','dust'):
        changes.append(('orrery-observatory.js','float size=.0011','float size=.003'))
    gallery('orrery',key,edits,changes=changes,**opts)
solar('gimbals','part==5||part==6||part==8',frame='options.inspect=true;options.yaw=.7*p;options.amount=p',start=1)
solar('sun','part!=5',start=5.5)
solar('transit','part!=5&&part!=6&&part!=8',start=5.5)
solar('halo',layer=',corona[0]',start=5.5,frame='options.tap=tap')
solar('loops',layer=',corona[1]',start=5,frame='options.tap=tap')
solar('sparks',layer=',corona[2]',start=5,extra=[('orrery-observatory.js','6,sparkCount+1100','6,sparkCount')])
solar('dust',layer=',corona[2]',frame='options.inspect=true',extra=[('orrery-observatory.js','int i=gl_InstanceID;','int i=gl_InstanceID+144;'),('orrery-observatory.js','6,sparkCount+1100','6,1100'),('orrery-observatory.js','intensity=(.06','intensity=5.*(.06')])
solar('mist',room=True,frame='options.inspect=true;options.steering=.1+.8*p',extra=[
    ('orrery-observatory.js','color+=sky*.00029*t+aisle','color=2.4*aisle'),
    ('orrery-observatory.js','color+=vec3(.21,.057,.009)','color+=vec3(0.)')])
solar('windows',room=True,frame='options.inspect=true;options.yaw=-.22+.44*p',extra=[
    ('orrery-observatory.js','float ao=smoothstep(.578,.91,r);','float ao=1.;'),
    ('orrery-observatory.js','if(!before()&&pass!=4){','if(false){')])
solar('glare','part!=5',start=5.5,extra=[('orrery.js','vec3 light=.95*base+scatter;','vec3 light=7.*scatter;'),('orrery.js','(1.-base)','vec3(1.)'),('orrery.js','sqrt(base+haze','sqrt(0.*base+7.*haze')])

def car(key,start,layers='',fx=(),road=(),extra=(),body='.075*c',back=False,live=True,**opts):
    edits=[("gl.getExtension('EXT_color_buffer_float')&&splitBackdrop(gl)","null"),
           ('[...base,...body,...effects]','[full,occluder,car'+layers+']')]+list(road)
    if not back:
        edits.append(('if(pass==5||pass==6){pixel=', 'if(true){pixel='))
    changes=[('redline-fx.js',a,b) for a,b in fx]+list(extra)
    if body:
        changes.append(('redline-car.js','pixel=vec4(film(c),1.);','pixel=vec4(film('+body+'),1.);'))
    gallery('redline',key,edits,opts.pop('frame','options.shot=t' if live else 'options.tap=tap;options.yaw=.39*p'),start=start,
            changes=changes,**opts)

for i,(name,start) in enumerate([('smoke',6.5),('sheet',1.1),('bank',7),('tread',1),('fan',6.6),('curl',6.7)]):
    car(name,start,',effects[0]',[('int lane=gl_InstanceID%12;',f'int lane=gl_InstanceID%12;if(lane/2!={i})return;')],span=3.1)
for name,start,cond in [('exhaust',1,'gl_InstanceID<22||gl_InstanceID>=94'),('wing',8,'gl_InstanceID<94'),
    ('mist',.4,'gl_InstanceID>=20'),('tails',7.4,'gl_InstanceID<20||gl_InstanceID>=22')]:
    car(name,start,',effects[1]',[('if(absorb<.002)return;',f'if({cond})return; if(absorb<.002)return;')],span=2.6)
car('beams',0,',effects[1]',live=False)
car('trail',9.7,',effects[2]')
car('glare',0,',effects[3]',live=False,body='.024*c')
for k,name in enumerate(('spray','impact','rain','splash')):
    fx=[]
    if k!=0: fx.append(('if(m.directed&&m.slip>0)','if(false)'))
    if k!=1: fx.append(('for(let j=0;j<4;j+=step)','if(false)for(let j=0;j<4;j+=step)'))
    if k<2: fx.append(('gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,128*128)','void 0'))
    if k>=2: fx.append(('if(t<=0.){',('if(t>0.)return;' if k==2 else 'if(t<=0.)return;')+'if(t<=0.){'))
    car(name,6.6 if k==0 else 0,',effects[4]',fx,live=k==0,span=2.68 if k==0 else 1.3)
car('beads',0,body='vec3(.30,.64,1.)*water*2.5',live=False)
car('tracks',7,',rubber',road=[('film(residue),track','vec3(.72,.85,1.),track')])
car('silt',5,',base.at(-1)',body='vec3(.007)')
car('mirror',6.1,back=True,body='mirrored==1?c:.04*c',road=[('if(pass==2)color*=.106;','if(mirrored==0&&(faced||ground>80.))color=vec3(.002);')])
car('ripple',.2,live=False,back=True,body='vec3(.003)',road=[('float waterF=.02037','return vec3(.29,.64,1.)*abs(ripple)*2.;float waterF=.02037'),('if(pass==2)color*=.106;','if(faced||ground>80.)color=vec3(.002);')])
car('traffic',7,back=True,body='vec3(.002)',road=[('if(pass==2)color*=.106;', 'float coverage; color=traffic(ro,dir,false,.0,coverage);')])
car('optics',1,back=True,body=None,extra=[('redline-post.js','c+=(optics.y*bloom','c=4.*(optics.y*bloom')])

# Use a car-relative eye to keep the small sources in frame all the way through a turn.
def follow(key, angle, elevation, distance, height=.55, offset=0):
    take=takes['redline-'+key]
    take['frame']+=';options.yaw=1'
    take['changes'].extend([('redline-motion.js',a,b) for a,b in [
        ('vec2 b=a+vec2(orbit.x,-orbit.y);',f'vec2 b=vec2(yaw+{angle:.3f},{elevation:.3f});'),
        ('p=pivot+length(eye-pivot)*',f'p=car+vec3(0.,{height:.3f},0.)+vec3(sin(yaw),0.,cos(yaw))*{offset:.3f}+{distance:.3f}*'),
        ('float fit=focal','return 1.22;float fit=focal'),('return sampleOffset+vec2(.5,','return vec2(.5);return sampleOffset+vec2(.5,')]])
def boost(key,file,old,new):
    takes[key]['changes'].append((file+'.js',old,new))
for key in ['smoke','fan','bank','sheet','tread','curl','spray']:
    follow(key,2.07,.25,5.55,.66,-.17)
for key in ['exhaust','wing','tails','trail']:
    follow(key,2.59,.19,4.84,.61,-1.82)
for key in ['mist','beams','glare']:
    follow(key,.66,.2,5,.66,1.84)
for key in ['fan','sheet','tread','wing','mist','exhaust','tails','beams']:
    boost('redline-'+key,'redline-fx','if(absorb<.002)return;', 'absorb*=6.;if(absorb<.002)return;')
for key in ['impact','rain','splash','spray']:
    boost('redline-'+key,'redline-fx','tint*(1.+sky)','tint*14.*(1.+sky)')
    boost('redline-'+key,'redline-fx','uv=corner();\n vec4 xyzw','r*=1.8;uv=corner();\n vec4 xyzw')
follow('impact',.57,.5,2.84,.91,.32)
follow('splash',1.66,.37,3.1,.06,3.4)
follow('rain',.46,.21,6.2)
follow('beads',.92,.49,3.9)
boost('redline-trail','redline-fx','pixel=vec4(rgb+', 'pixel=vec4(6.*rgb+')
boost('redline-tracks','redline','vec3(.72,.85,1.),track*fade','vec3(.72,.85,1.),track*3.*fade')

boost('redline-traffic','redline','float coverage; color=traffic(ro,dir,false,.0,coverage);','float coverage; color=traffic(vec3(0.,1.2,0.),normalize(vec3((uv-.5)*vec2(1.,.55),1.)),false,.0,coverage);')

def sea(key,start,field='',base='vec3(0.)',patch=(),**opts):
    controls=opts.pop('frame','options.shot=t')
    changes=[('undertow/ocean.js','particles?.pose?.(f)',f"particles?.pose?.(f);particles.only('{field}')"),
             ('undertow/optics.js','if(uFlash>.001){',f'rgb={base};if(uFlash>.001){{')]
    add('undertow-'+key,controls,start=start,changes=changes+list(patch),**opts)

for key,field,start in [('spray','F3.spray',1.77),('eddy','F3.wake',2.1),('foam','F3.aeration',1.77),
        ('debris','F4',1.79),('drift','F5.drift',2.3),('shear','F5.shear',2.),
        ('silt','F5.front',2.1),('snow','F5.snow',0),('breath','F2',1),('torch','F1',1)]:
    sea(key,start,field,'light*.04' if key in ('torch','breath','shear') else 'vec3(.001,.004,.007)',span=2.6 if start>1.5 else 4)
for key,term,start in [('skin','tissue',1),('light','glow',1.5),('caustics','caustics',5.4),('lamp','torch',.6),('rim','rim',1.2)]:
    sea(key,start,base='light',mode=2,patch=[('undertow/reflection.js','outLight=.052*(diffuse+refl+direct)+torch+embedded*fx+caustics*.68+rim+pulse;',f'outLight=2.*{term};')])
sea('shafts',.3,base='mist*2.')
sea('pulse',1.36,frame='options.tap=tap',span=1.67,poster=.27)
sea('bloom',1.5,base='light',patch=[('undertow/optics.js','c+=g*(.116','c=4.*g*(.116')])
sea('surface',.5,base='light',patch=[('undertow/ocean.js',"change('lit')","change('lit'); for(const item of Object.values(cast))item.root.visible=false")],frame='options.steering=p;options.pitch=-.48')

car('brakes',7.8,body='c',mode=2,span=5)
follow('brakes',1.52,.07,2.43,.38,-1.4)
car('paint',.12,live=False,body=None,frame='options.yaw=-.56+1.4*p;options.tap=tap')
car('street',.12,live=False,body=None,back=True,road=[('if(layer.draw)layer.draw','if(layer===car)return; if(layer.draw)layer.draw')],frame='options.yaw=p*1.28-1.42')
boost('redline-traffic','redline','if(layer.draw)layer.draw','if(layer===car)return; if(layer.draw)layer.draw')
takes['redline-traffic'].update(start=6.83,span=1.46,poster=.34)
boost('redline-traffic','redline','vec3(0.,1.2,0.),normalize(vec3((uv-.5)*vec2(1.,.55),1.))','vec3(0.,1.2,0.),normalize(vec3((uv-.5)*vec2(1.38,.74)+vec2(-.39,-.04),1.))')
boost('redline-silt','redline-mud','film(c),(.2','film(c*9.),(.2')
takes['redline-trail'].update(start=11.68,span=1.88,poster=.44)
boost('redline-trail','redline-fx','intensity=(first','intensity=4.*(first')
boost('redline-glare','redline-fx','pixel=vec4(light*gain','pixel=vec4(4.*light*gain')
boost('redline-rain','redline-fx','tint*14.','tint*3.')
boost('redline-rain','redline-fx','r*=1.8','r*=1.25')
boost('redline-splash','redline-fx','tint*14.','tint*32.')

boost('redline-smoke','redline-fx','if(absorb<.002)return;', 'absorb*=4.;if(absorb<.002)return;')
takes['redline-smoke'].update(start=1.35,span=2.19)
for key in ['fan','curl']:
    boost('redline-'+key,'redline-fx','if(absorb<.002)return;', 'absorb*=4.;if(absorb<.002)return;')

for key in ['snow','silt','shear','drift']:
    boost('undertow-'+key,'undertow/ocean','particles?.pose?.(f)',"""for(const x of Object.values(fx.fields)){
        const matrix=new T.Matrix4()
        for(let n=0;n<x.mesh.count;n++){
          x.mesh.getMatrixAt(n,matrix); matrix.scale(new T.Vector3(3,3,3)); x.mesh.setMatrixAt(n,matrix)
        }
      }
      particles?.pose?.(f)""")
    boost('undertow-'+key,'undertow/optics','vec3 v=c*','vec3 v=3.*c*')
for key in ['lamp','light','rim','skin','caustics']:
    boost('undertow-'+key,'undertow/ocean','sea.root.visible=true','sea.root.visible=false')
for key in ['lamp','skin']:
    boost('undertow-'+key,'undertow/reflection','outLight=2.*','outLight=12.*')
for key in ['breath','torch']:
    boost('undertow-'+key,'undertow/ocean','U.uInverse.value.multiplyMatrices','camera.lookAt(layout.head);camera.fov=14;camera.updateProjectionMatrix();camera.updateMatrixWorld();U.uInverse.value.multiplyMatrices')
boost('undertow-pulse','undertow/optics','rgb+=vec3(.21','rgb+=3.*vec3(.21')

boost('redline-brakes','redline-car','if(pass==2&&autoPart>=14){','c=vec3(.013);if(pass==2&&autoPart>=14){')
boost('redline-silt','redline','if(layer.draw)layer.draw','if(layer===car)return; if(layer.draw)layer.draw')
boost('redline-silt','redline-mud','film(c*9.)','film(c*25.)')
boost('redline-silt','redline-mud','(.2+.65','(.6+.4')
takes['redline-trail']['changes']=[(file,a,b.replace('6.*rgb','2.*rgb')) for file,a,b in takes['redline-trail']['changes']]
takes['redline-traffic'].update(poster=.16)
takes['redline-fan'].update(start=5.72,span=1.66)
boost('undertow-lamp','undertow/ocean','U.uInverse.value.multiplyMatrices','camera.lookAt(layout.aim);camera.fov=16;camera.updateProjectionMatrix();camera.updateMatrixWorld();U.uInverse.value.multiplyMatrices')

def tide(key,frame='',changes=(),variant=1,start=3.7,**opts):
    add('water-'+key,frame,changes=list(changes),variant=variant,start=start,**opts)
for key,layer in [('swell','vec3(.21,.52,.74)*(.44+dot(n,normalize(vec3(.7,.18,.2))))'),
 ('foam','lit*(clamp(froth,0.,1.)+milk)'),('mirror','env*min(3.,fres*13.)'),
 ('refract','bed*trans*2.'),('light','vec3(.16,.42,.57)*max(.0,caustic-.84)'),
 ('sand','vec3(.84,.47,.22)*cloud*2.'),('bubbles','vec3(.4,.84,.96)*voids*2.'),
 ('specular','vec3(3.1,2.65,2.13)*(nl*D*F*G*shadow)'),
 ('ripples','vec3(.19,.55,.88)*(length(rainSlope)*6.+.09*length(slope))')]:
    tide(key,'isolate();fx.children.forEach(o=>o.visible=o===fx.children.at(-1))',
         [('lab/water.js','gl_FragColor=vec4(mix(color,vec3(.53,.65,.72),smoothstep(10.,24.,clip.w)),1.);','gl_FragColor=vec4('+layer+',1.);')],
         variant=2 if key=='ripples' else 3 if key=='sand' else 0 if key in ('refract','swell') else 1,start=4.8)
for key,path,needle in [('lip','surf','fx.add(mesh)'),('spray','surf',';(submerged?world:fx).add(points)'),
 ('drops','water','fx.add(drops)'),('rain','shower','fx.add(streaks)')]:
    target=dict(lip='mesh',spray='points',drops='drops',rain='streaks')[key]
    tide(key,'isolate();fx.children.forEach(o=>{if(o.name!=="keep")o.visible=false})',
        [('lab/'+path+'.js',needle,needle+';'+target+'.name="keep"')],variant=2 if key=='rain' else 1,gain=1.4)
tide('under','scene.background=black;fx.visible=false;world.children.forEach(o=>{if(!o.isPoints)o.visible=false})')
tide('entry','scene.background=black;world.children.forEach(o=>{if(o.name!=="keep")o.visible=false});fx.children.filter(o=>o.name!=="keep").forEach(o=>o.visible=false);view(V(-.53,.27,1.31),2.31,.34,.15)',changes=[('lab/entry.js','world.add(rock.pivot)','rock.pivot.name="keep";world.add(rock.pivot)'),('lab/entry.js','fx.add(mesh);','mesh.name="keep";fx.add(mesh);'),('lab/entry.js','fx.add(spray)','spray.name="keep";fx.add(spray)')],variant=3,start=5.51,span=.92)
for key,term in [('film','coat'),('pores','wet'),('lace','sudsMask')]:
    tide(key,'fx.visible=false;scene.background=black;world.children.forEach(o=>o.visible=o.name==="Intertidal stone")',
        [('lab/stone.js','float cover=coat*','gl_FragColor=vec4(matrixColor*.38+vec3(.12,.66,1.)*'+('4.*' if key=='lace' else '')+term+',1.);return;float cover=coat*')],variant=3,start=5.06)

def walker(key,setup='',mode=0,settings=None,**opts):
    add('walker-'+key,opts.pop('frame',''),mode=mode,settings=settings or {},
        pre='settings.readout={}',changes=[('lab/surveyor.js','if(mode===5){',setup+';if(mode===5){')],**opts)
walker('terrain','rig.visible=debris.visible=false')
walker('route','debris.visible=false',settings=dict(overhead=True),frame='view(demo.target,13.3,.21,1.25)',variant=1)
walker('gait','floor.visible=sky.visible=false;scene.background=new T.Color(0x090b11)',mode=5)
walker('load','world.visible=false;sky.visible=false;scene.background=new T.Color(0x090b11)',mode=3,settings=dict(mass=1500,grip=.07,bias=.31))
walker('drive','floor.visible=sky.visible=false;scene.background=new T.Color(0x090b11)',settings=dict(inspect=True))
walker('suspension','debris.visible=false',variant=2,settings=dict(mass=1650,bias=-.36))
for i,part in enumerate(['chips','dust']):
    walker(part,'floor.children.forEach(o=>o.visible=o===debris);sky.visible=false;scene.background=new T.Color(0x090b11);debris.children['+str(1-i)+'].visible=false',
           frame='view(demo.target.clone().add(V(0,-.53,0)),5,.64,.13)',variant=1)

def pressure(key,start,span,gas='',actor='',frame='',extra=(),**opts):
    edits=list(extra)+[('lab/boiler.js','import {T,put,scene','import {world,fx,T,put,scene')]
    if gas:
        frame+=';isolate();fx.visible=false'
        for field in ['jet(false)','jet(true)','condensate()','hearth()','stack()','rupture()']:
            if field!=gas:
                edits.append(('lab/boiler-fx.js',','+field+');',',emptyLayer());'))
        if gas!='stack()':
            edits.append(('lab/boiler-fx.js','Layer roof=stack();','Layer roof=emptyLayer();'))
        if gas!='pool':
            edits.append(('lab/boiler-fx.js','pool(gas,vec3(','if(false)pool(gas,vec3('))
        if gas!='embers':
            edits.append(('lab/boiler-fx.js','embers(t,gain,age,heat,puff)','embers(t,0,age,0,puff)'))
        edits.append(('lab/boiler-post.js','vec3 rgb=lit*(1.-vapor.a)+vapor.rgb;',
            'vec3 rgb=3.5*vapor.rgb+'+('vec3(.1,.35,.58)*vapor.a*2.;' if gas in ['stack()','pool'] else 'vec3(.001);')))
        edits.append(('lab/boiler-post.js','if(radiance.x>0.)','if(false)'))
    if actor:
        edits.append(('lab/boiler.js','dials.covers(mode)','dials.covers(mode);'+actor))
    add('smoke-'+key,'camera.fov=39;camera.updateProjectionMatrix();'+frame,start=start,span=span,changes=edits,mode=3 if gas else 1,**opts)
pressure('steam',1.6,4,'jet(false)',frame='view(V(0,2.34,3.5),4.2,1.32,.16)')
pressure('valve',4.04,3.74,'jet(true)',frame='view(V(-.42,4.8,1),5,.77,.12)')
pressure('stack',8.4,5.2,'stack()',frame='view(V(0,5.42,0),9.8,-.73,-.31)')
pressure('furnace',3.72,3.42,'hearth()',frame='view(V(0,1.4,3.1),4.25,.9,.14)')
pressure('cloud',8.4,4.8,'condensate()',frame='view(V(0,2.4,1.7),6.8,.58,.18)')
pressure('floor',3.2,10.,'pool',frame='view(V(0,.87,2.6),4,.7,.28)')
pressure('blast',13.91,1.05,'rupture()',frame='view(V(0,2.35,1.7),13.8,.44,.12)')
pressure('embers',14.04,.96,'embers',frame='view(V(2.6,.85,4.4),8.8,1.62,.34)',extra=[('lab/boiler-cinders.js','float flux=power','float flux=6.*power')])
pressure('cinders',4.1,2.74,frame='view(V(0,1.37,2.76),1.85,.78,.13);isolate()',extra=[('lab/boiler-cinders.js','*seed.w)*.94','*seed.w)*2.1')])
pressure('dials',0,3.16,actor='world.children.forEach(o=>o.visible=o.name==="bank");scene.background=new T.Color(0x090b11)',
 extra=[('lab/boiler-dials.js','const bank=pivot(-1.19,2.11,5.15)','const bank=pivot(-1.19,2.11,5.15);bank.name="bank"')],frame='view(V(-1.19,2.11,5.15),1.76,1.54,.03)')
pressure('tear',13.25,1.68,actor='world.children.forEach(o=>o.visible=o.name==="vessel");fx.visible=false;scene.background=new T.Color(0x090b11)',
 extra=[('lab/boiler-vessel.js','const rig=pivot(),root=pivot(0,1.61,0,rig)','const rig=pivot(),root=pivot(0,1.61,0,rig);rig.name="vessel"')],frame='view(V(0,2,0),9.5,.97,.21)')
pressure('shards',13.92,.59,actor='world.visible=false;scene.background=new T.Color(0x303641);renderer.toneMappingExposure=3.',frame='view(V(0,1.58,2.1),6.3,.7,.21)')
pressure('bounce',13.89,1.1,extra=[('lab/boiler-post.js','if(mode===1||mode===2)','if(false)'),('lab/boiler-post.js','vec3 rgb=lit*(1.-vapor.a)+vapor.rgb;', 'vec3 rgb=lit;vapor.a=0.;')],frame='view(V(0,2.15,1.45),7,.64,.17)')

for key in ['spray','under']:
    boost('water-'+key,'lab/surf','pixels*projectionMatrix','3.3*pixels*projectionMatrix')
    boost('water-'+key,'lab/surf','float alpha=typeAlpha.y','float alpha=2.8*typeAlpha.y')
boost('water-drops','lab/water','dummy.scale.set(size,size*','dummy.scale.set(size*2.2,size*2.2*')
boost('water-rain','lab/shower','.34*alpha','1.27*alpha')


def ash(key, start, end, parts='', valley='', extra=(), output='center', frame='', **opts):
    changes=list(extra)
    for call in ['valley(s)','vent(s)','performer(s)','hatch(s,true,performer)','melt(s)','meteor(s)','hatch.spray(s)']:
        if call.split('(')[0] not in parts.split() and not (valley and call=='valley(s)'):
            changes.append(('ashfall.js','   '+call+'\n',''))
    if valley:
        for part in ['smoke','landscape','ground']:
            if part not in valley.split():
                changes.append(('ashfall/valley.js','   '+part+'(s)\n',''))
    if output:
        changes.append(('ashfall.js','pixel=vec4(veil(uv,outColor),1.);','pixel=vec4('+output+',1.);'))
    add('ashfall-'+key,'options.shot=t;'+frame,start=start/24,span=(end-start)/24,changes=changes,**opts)

ash('haze',242,296,'performer hatch','ground landscape',output='veil(uv,center)',poster=.47,
    extra=[('ashfall.js','vec3 bed=color*through+scatter;','return scatter*2.;vec3 bed=color*through+scatter;')])
ash('plume',99,193,valley='smoke')
ash('lava',165,261,valley='ground',extra=[('ashfall/ground.js','if(mode==2)c*=min(1.,embers','c*=min(1.,embers')])
ash('melt',181,202,'melt')
ash('deposit',36,132,'performer hatch','ground',frame='options.yaw=.62+.27*p;options.pitch=.43',
    extra=[('ashfall/performer.js','pixel=vec4(c,1.);','pixel=vec4(c*.54,1.);'),
           ('ashfall/ground.js','if(distance<7.&&embers<.22','c*=.18;if(distance<7.&&embers<.22'),
           ('ashfall/ground.js','c=mix(c,dust,cover','c=mix(c,dust*1.43,cover')])
ash('caldera',111,196,valley='landscape')
for key,keep in [('jet',['fire']),('surge',['smoke']),('bombs',['chips','trails']),('spatter',['sparks'])]:
    draws=['drawVolume(smoke);','drawVolume(trails);','drawVolume(fire);','batch(sparks,0,solids.length/3);','batch(chips,0,solids.length/3);']
    ash(key,115,139 if key=='bombs' else 171,'vent',extra=[('ashfall/vent.js',s,'') for s in draws if not any(k in s for k in keep)])
for key,shape in [('meteor','mesh'),('spall','fleck'),('vapor','puff')]:
    ash(key,169 if key=='spall' else 143,194 if key!='meteor' else 182,'meteor',poster=.76 if key=='meteor' else .57,
        extra=[('ashfall/meteor.js','function drawBatch(rows, shape) {','function drawBatch(rows, shape) { if(shape!=='+shape+')return;'),
               ('ashfall/meteor.js','if(f<295)column(s,wakeDrift(f));','')])
ash('column',155,198,'meteor',extra=[('ashfall/meteor.js','function drawBatch(rows, shape) {','function drawBatch(rows, shape) {return;')])
ash('contact',0,66,'performer hatch')
ash('fracture',171,206,'hatch',extra=[('ashfall/hatch.js','   habitat(s)\n',''),('ashfall/hatch.js','   fittings(s,contacts)\n','')])
ash('glass',181,202,'hatch hatch.spray',extra=[('ashfall/hatch.js','   '+s+'\n','') for s in ['habitat(s)','fittings(s,contacts)','drawMesh()','gl.drawArrays(gl.TRIANGLES,0,points.length/4)']])
ash('lightning',291,302,poster=.30,length=2.5)
for key in ['flakes','coals','fines']:
    if key=='fines':
        changes=[('ashfall.js','bed=bed*(1.-motes.y)+vec3(1.,.802,.68)*motes.x;', 'return vec3(11.,9.,8.)*motes.x;')]
    else:
        changes=[('ashfall.js','return bed*(1.-flakes.a)+flakes.rgb;', 'return flakes.rgb*4.+vec3(.10,.13,.17)*(1.-flakes.a);')]
        if key=='coals':
            changes.append(('ashfall/air.js','gl.drawArrays(gl.POINTS,0,total)',''))
        hide='blowing' if key=='coals' else '!blowing'
        changes.append(('ashfall/cinders.js','if(blowing&&a.x<.183){',f'if({hide})return; if(blowing&&a.x<.183){{'))
    ash(key,181 if key=='coals' else 120,214 if key=='coals' else 197,output='veil(uv,center)',extra=changes)
ash('heat',253,329,'melt',valley='ground landscape',output='outColor',
    extra=[('ashfall.js','outColor=mix(outColor,refracted,mixAir);','outColor=mix(outColor,refracted,clamp(4.*mixAir,0.,1.));')])
ash('scour',221,289,'hatch performer',valley='ground',output='veil(uv,center)',
    frame='options.tap=Object.assign(tap,{scour:true,age:Math.max(0,(p-.1)*2.83),began:0})')


# Reframe in the vertex projection so the small effects retain full resolution.
def zoom(key,x,y,scale,gain=1):
    k='ashfall-'+key
    boost(k,'ashfall/runtime','p.xy*vec2(lens/aspect,-lens)',
          f'(p.xy*vec2(lens/aspect,-lens)-vec2(({x})*2.-1.,1.-({y})*2.)*p.z)*({scale})')
    if gain!=1:
        boost(k,'ashfall','pixel=vec4(center,1.);','pixel=vec4(max(vec3(.0),center-vec3(.065,.04,.027))*'+str(float(gain))+',1.);')
for k in ['jet','surge','bombs','spatter']:
    zoom(k,.878,'mix(.394,.572,smoothstep(114.,151.,frame))',2.62,3 if k in ['bombs','spatter'] else 1)
zoom('fracture',.154,.62,1.67)
zoom('glass',.18,.69,1.84,3.3)
zoom('lightning',.932,.29,2.15,6.)
zoom('column',.46,.3,1.26,4.)
zoom('melt',.175,.72,2.24,1.6)
zoom('spall',.30,.53,1.25,4.)
for key in ['meteor','vapor']:
    zoom(key,'mix(.74,.14,pow(clamp((frame-143.)/38.,0.,1.),1.26))','mix(.08,.697,pow(clamp((frame-143.)/38.,0.,1.),2.9))',2.03)


takes['undertow-lamp'].update(start=1.58,span=.98)
takes['redline-brakes'].update(start=4.25,span=5.4)
boost('redline-brakes','redline-car','c=vec3(.013);if(pass==2','if(autoPart<14||!(m==13||m==17||m==18||m==15))discard;c=.19*c+vec3(.019);if(pass==2')
boost('redline-brakes','redline-car','*padLoad[wheel]*energy','*padLoad[wheel]*energy*4.')
boost('redline-brakes','redline-car','*discHeat[wheel]*energy','*discHeat[wheel]*energy*9.')
boost('redline-mist','redline','if(layer.draw)layer.draw','if(layer===car)return; if(layer.draw)layer.draw')
boost('redline-mist','redline-motion','vec3(0.,0.660,0.)+vec3(sin(yaw),0.,cos(yaw))*1.840+5.000','vec3(-3.1,.54,-1.51)-car+3.800')
boost('redline-mist','redline-fx','absorb*=6.','absorb*=10.')


car('axles',5.9,body=None,span=4.95,extra=[('redline-car.js','pixel=vec4(film(c),1.);','if(autoPart<14)discard;pixel=vec4(film(c*2.4),1.);')])
follow('axles',.91,.36,5.12,.35)
car('shutter',6.05,body=None,span=2.7,extra=[('redline-post.js','gl.uniform3f(u.optics,aperture,1.24,1.17)','gl.uniform3f(u.optics,0,0,0)')])
for key,at in [('heat',4.1),('focus',.18)]:
    pressure(key,at,4.3,extra=[('lab/boiler-post.js','vec3 rgb=lit*(1.-vapor.a)+vapor.rgb;', 'vec3 rgb=lit;vapor.a=0.;')])
    take=takes['smoke-'+key]
    take['mode']=0
    if key=='heat':
        take['frame']+='view(V(0,1.42,2.19),3.7,.34,.03)'
        boost('smoke-heat','lab/boiler-post','vec2(.0021,.0027)','vec2(.011,.014)')
    else:
        take['frame']=''
