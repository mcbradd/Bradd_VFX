import {armFinish,armMaterial,cylinder,padGaps,padRanges,placeGrip} from '../principles/arm.mjs?v=27010201'
import {scenePoint} from '../../scene-ui.js?v=1'
import * as T from '../realtime/vendor/three.module.js'
import {GLTFLoader} from '../lab/vendor/GLTFLoader.js'
import {HDRLoader} from '../lab/vendor/HDRLoader.js'

const $=s=>document.querySelector(s),canvas=$('canvas')
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=.88
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,12)
const key=new T.DirectionalLight(0xffe6d0,2.45),rim=new T.DirectionalLight(0xffbc8d,3.15)
rim.position.set(2,2,-3)
key.castShadow=true
Object.assign(key.shadow.camera,{left:-1,right:.75,top:.72,bottom:-1,near:.1,far:9})
key.shadow.camera.updateProjectionMatrix()
key.shadow.mapSize.set(2048,2048)
key.shadow.normalBias=.001;key.shadow.bias=-.0001
scene.add(key,rim,new T.HemisphereLight(0xdce6ff,0xb9a58a,.55))
let state,actor,mixer,mesh,original,display,action,tex,plain
const jamb=new T.Mesh(new T.CylinderGeometry(cylinder.radius,cylinder.radius,2*cylinder.halfLength,64),
 new T.MeshStandardMaterial({color:0xda8245,metalness:.38,roughness:.46}))
jamb.visible=false
jamb.castShadow=jamb.receiveShadow=true
scene.add(jamb)
let yaw=.08,pitch=.12,mode='final',frame=0,running=false,start=0
let target=new T.Vector3(),pan=new T.Vector3(),radius=.5,boxKey=''
const V=()=>new T.Vector3()
const gripAxis=V(),elbowCenter=V(),elbowInside=V(),gripKey=V()
const response=new T.Vector4(),sample=V(),armDirection=V()
const finishUniforms={
 gripCenter:{value:jamb.position}, gripAxis:{value:gripAxis}, gripKey:{value:gripKey},
 elbowCenter:{value:elbowCenter}, elbowInside:{value:elbowInside}, finishResponse:{value:response}
}
let pads,finishFrame,finishGrip
function updateFinish(){
 if(mesh.material!==tex)return
 gripKey.copy(key.position).normalize()
 if(frame===finishFrame&&jamb.visible===finishGrip)return
 finishFrame=frame
 finishGrip=jamb.visible
 const fore=mesh.skeleton.getBoneByName('fore')
 const angle=2*Math.acos(Math.min(1,Math.abs(fore.quaternion.w)))
 const gaps=jamb.visible?padGaps(mesh,original,pads,jamb.position,gripAxis,sample):[]
 const finish=armFinish(gaps,angle)
 fore.getWorldPosition(elbowCenter)
 mesh.skeleton.getBoneByName('upper').getWorldPosition(elbowInside).sub(elbowCenter).normalize()
 mesh.skeleton.getBoneByName('hand').getWorldPosition(armDirection).sub(elbowCenter).normalize()
 elbowInside.add(armDirection).normalize()
 response.set(finish.bounce,finish.polish,finish.crease,finish.weave)
}
const colors={ceramic:0xbeb5a4,ivory:0xd7cbb6,red:0x963922,fabric:0x312f2c,leather:0x433832,edge:0x524d45,steel:0x948676,rubber:0x252321,graphite:0x3d3a35,stitch:0x71695c,slot:0x191715}
const clay=new T.MeshStandardMaterial({color:0xbab9b3,roughness:.72})
const lines=new T.MeshBasicMaterial({color:0xe3ded2})
lines.onBeforeCompile=s=>{
 s.vertexShader='attribute vec3 edgeCoord;attribute vec3 showEdge;varying vec3 edge;varying vec3 show;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n edge=edgeCoord;show=showEdge;')
 s.fragmentShader='varying vec3 edge;varying vec3 show;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 vec3 dist=edge/max(fwidth(edge),vec3(.00001));
 vec3 mask=smoothstep(vec3(.25),vec3(1.05),dist)+vec3(1.)-show;
 float b=min(mask.r,min(mask.g,mask.b));
 diffuseColor.rgb=mix(vec3(.015,.023,.031),vec3(.72,.65,.54),b);
 `)
}
const weightSurface=new T.MeshBasicMaterial({vertexColors:true})
const gloveViews=['hand','liner','fit']
function setMaterial(){
 if(!actor)return
 const layer=$('#layer').value
 jamb.visible=layer==='jamb'
 const edge=mode==='loops'||mode==='tris'
 const indices=[]
 let pieces=0
 for(const [name,,first,count,,,owner] of state.parts){
   if((layer==='fit'||layer==='liner')&&name!=='Glove_Liner')continue
   if(layer==='jamb'&&!name.startsWith('Glove_')&&!name.startsWith('Bracer_Lock')&&!name.startsWith('Bracer_Wrist'))continue
   if(layer==='soft'&&owner||layer==='hard'&&!owner||layer==='sleeve'&&name!=='Pressure_Sleeve'||layer==='hand'&&!name.startsWith('Glove_'))continue
   pieces++
   for(let j=first;j<first+count;j++)indices.push(j)
 }
 const src=original.index.array
 const search=original.clone()
 search.setIndex(indices.map(i=>src[i]))
 if(layer==='fit'){
   const [,,,,offset]=state.parts.find(([name])=>name==='Glove_Liner')
   search.attributes.position.array.set(state.fittedHand,offset*3)
   search.computeVertexNormals()
 }
 if(display)display.dispose()
 if(edge){
   const geo=search.toNonIndexed()
   const c=new Float32Array(indices.length*3),d=new Float32Array(c.length)
   for(let i=0;i<indices.length;i+=3){
     const flags=mode==='loops'?state.mask.charCodeAt(indices[i]/3):7
     for(let j=0;j<3;j++){
       c[(i+j)*3+j]=1
       for(let k=0;k<3;k++)d[(i+j)*3+k]=(flags>>k)&1
     }
   }
   geo.setAttribute('edgeCoord',new T.BufferAttribute(c,3))
   geo.setAttribute('showEdge',new T.BufferAttribute(d,3))
   display=geo
   search.dispose()
 }else{
   display=search
   if(mode==='skin'||(mode==='final'&&plain)){
     const c=new Float32Array(original.attributes.position.count*3)
     const w=original.attributes.skinWeight,bi=original.attributes.skinIndex
     const palette=mesh.skeleton.bones.map(({name},i)=>{
       if(name==='upper')return new T.Color(0x1561b5)
       if(name.startsWith('fold_'))return new T.Color().setHSL(.58-.53*Number(name.split('_')[1])/12,.82,.49)
       if(name==='fore')return new T.Color(0xeb4a24)
       return new T.Color().setHSL((i*.618)%1,.70,.5)
     })
     for(const [,mat,,,offset,n] of state.parts){
       const col=new T.Color(colors[mat])
       for(let v=offset;v<offset+n;v++){
         if(mode==='skin'){
           col.setRGB(0,0,0)
           for(let k=0;k<4;k++){
             const c=palette[bi.array[v*4+k]],s=w.array[v*4+k]
             col.r+=s*c.r;col.g+=s*c.g;col.b+=s*c.b
           }
         }
         col.toArray(c,v*3)
       }
     }
     display.setAttribute('color',new T.BufferAttribute(c,3))
   }
 }
 mesh.geometry=display
 mesh.castShadow=!(edge||mode==='skin')
 mesh.material=edge?lines:mode==='skin'?weightSurface:mode==='clay'||layer==='fit'?clay:tex
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode)
 $('#meta').innerHTML=pieces+(pieces===1?' part':' parts')+' &nbsp; / &nbsp; '+mesh.skeleton.bones.length+' joints<br>'+(indices.length/3).toLocaleString('en-US')+' triangles'
 boxKey=''
 render()
}
function focus(){
 const view=$('#view').value,token=frame+view+$('#layer').value
 if(boxKey===token)return
 boxKey=token
 const box=new T.Box3(),p=V()
 const idx=display.index,geo=display.attributes.position
 for(let i=0;i<(idx?idx.count:geo.count);i+=41){
   const k=idx?idx.getX(i):i
   p.fromBufferAttribute(geo,k)
   mesh.applyBoneTransform(k,p)
   box.expandByPoint(p)
 }
 box.getCenter(target)
 const dim=box.getSize(V())
 const w=canvas.clientWidth,h=canvas.clientHeight
 const compact=w<=730&&h>w*.9
 const screen=compact?.94:h>w?.87:w<980?.58:.65
 const x=dim.x+.42*dim.z, y=dim.y+.27*dim.z
 radius=Math.max(y/(compact?1.33:1.69),x*h/(2*screen*w),.135)
 if(view==='hand'&&jamb.visible){
   target.copy(mesh.skeleton.getBoneByName('hand').localToWorld(new T.Vector3(0,-.065,-.014)))
   radius=.203*Math.max(1,h/w*.95)
 }else if(view==='elbow'||view==='cap'||view==='hand'){
   const bone=mesh.skeleton.getBoneByName(view==='elbow'?'fore':view==='cap'?'upper':'hand')
   target.copy(bone.localToWorld(new T.Vector3(0,view==='hand'?-.085:view==='cap'?-.037:0,0)))
   radius=(view==='elbow'?.186:view==='cap'?.2:.172)*Math.max(1,h/w*.95)
 }
}
function render(){
 if(!mesh||!display)return
 let w=canvas.clientWidth,h=canvas.clientHeight
 if(w<=0||h<=0)return
 const light=Number($('#light').value)
 const angle=light*Math.PI/180-.76
 key.position.set(3*Math.sin(angle),3.4,3*Math.cos(angle))
 $('#degrees').value=light+'°'
 const zoom=Number($('#zoom').value)
 $('#ratio').value=zoom+'%'
 focus()
 const r=radius*100/zoom
 camera.left=-r*w/h;camera.right=r*w/h;camera.top=r;camera.bottom=-r
 const look=target.clone().add(pan)
 camera.position.setFromSphericalCoords(4,Math.PI/2-pitch,yaw).add(look)
 camera.lookAt(look)
 camera.updateProjectionMatrix()
 updateFinish()
 renderer.render(scene,camera)
}
function seek(t){
 if(!mixer)return
 frame=Math.max(0,Math.min(200,Math.round(t)))
 $('#timeline').value=frame
 $('#read').value=String(frame).padStart(3,'0')+' / 200'
 action.paused=false
 mixer.setTime(frame/24)
 actor.updateMatrixWorld(true)
 mesh.skeleton.update()
 const angle=Math.round(2*Math.acos(Math.min(1,Math.abs(mesh.skeleton.getBoneByName('fore').quaternion.w)))*180/Math.PI)
 $('#angles').textContent=(frame<=15?'Curl':frame<34?'Release':frame<56?'Extension':frame<119?'Flexion':frame<152?'Twist':frame<=186?'Reach':'Return')+'  ·  Elbow '+angle+'°'
 render()
}
function stop(){
 running=false;$('#play').setAttribute('aria-label','Play');$('#play').title='Play'
}
function tick(now){
 if(!running)return
 const t=Math.floor((now-start)*.024)%201
 if(t!==frame)seek(t)
 requestAnimationFrame(tick)
}
function toggle(){
 if(running)return stop()
 running=true;start=performance.now()-frame*1000/24
 $('#play').setAttribute('aria-label','Pause');$('#play').title='Pause';requestAnimationFrame(tick)
}
function viewpoint(){
 yaw=$('#view').value==='back'?Math.PI+.1:.08;pitch=.12
 $('#zoom').value=100
 pan.set(0,0,0);boxKey='';render()
}
$('#play').onclick=toggle
$('#timeline').oninput=e=>{stop();seek(e.target.value)}
$('[data-camera]').onclick=()=>{$('#view').value='whole';viewpoint()}
$('#reset').onclick=()=>{
 stop();mode='final';$('#layer').value='full';$('#view').value='whole';$('#light').value=0
 viewpoint();setMaterial();seek(0)
}
$('#bend').onclick=()=>{stop();seek(106)}
$('#view').onchange=viewpoint
$('#layer').onchange=()=>{
 const layer=$('#layer').value
 const keepOrbit=gloveViews.includes(layer)&&$('#view').value==='hand'&&!jamb.visible
 $('#view').value=gloveViews.includes(layer)||layer==='jamb'?'hand':'whole'
 if(layer==='jamb'){stop();seek(0)}
 if(!keepOrbit)viewpoint()
 if(layer==='jamb'){yaw=-2.54;pitch=.19}
 setMaterial()
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;setMaterial()}
for(const el of ['#light','#zoom'])$(el).oninput=render
const pointers=new Map()
const zoomBy=f=>{$('#zoom').value=Number($('#zoom').value)*f}
function orbit(x,y){yaw-=x;pitch=T.MathUtils.clamp(pitch+y,-1.54,1.54);render()}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)}
canvas.onpointermove=e=>{
 const p=pointers.get(e.pointerId)
 if(!p)return
 const a=scenePoint(p),b=scenePoint(e)
 const dx=b.x-a.x,dy=b.y-a.y
 pointers.set(e.pointerId,e)
 if(pointers.size===2){
   const other=[...pointers.values()].find(x=>x!==e)
   const distance=q=>Math.max(1,Math.hypot(q.clientX-other.clientX,q.clientY-other.clientY))
   zoomBy(distance(e)/distance(p));render()
 }else if(e.shiftKey||e.buttons===2){
   pan.add(new T.Vector3(-dx,dy,0).multiplyScalar(camera.top*2/canvas.clientHeight).applyQuaternion(camera.quaternion));render()
 }else orbit(dx*.009,dy*.009)
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>pointers.delete(e.pointerId)
canvas.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0013));render()}
canvas.onkeydown=e=>{
 if(e.key==='Home'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
   if(!e.repeat)$('[data-camera]').click()
   e.preventDefault()
   return
 }
 if(e.key===' ')toggle()
 else if(e.key.startsWith('Arrow'))orbit(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0,e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0)
 else if('+-='.includes(e.key)){zoomBy(e.key==='-'?.9:1.1);render()}
 else return
 e.preventDefault()
}
const resize=()=>{boxKey='';renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);render()}
new ResizeObserver(resize).observe(canvas)
resize()
try{
 const g=await new GLTFLoader().loadAsync('./arm.glb?v=64420')
 state=g.parser.json.extras
 const liner=state.parts.find(([name])=>name==='Glove_Liner')
 $('#layer option[value="fit"]').disabled=!liner||state.fittedHand?.length!==liner[5]*3
 state.mask=atob(state.edges)
 actor=g.scene
 actor.traverse(o=>{if(o.isSkinnedMesh)mesh=o})
 original=mesh.geometry;tex=mesh.material;plain=!tex.map
 pads=padRanges(state.parts)
 tex.onBeforeCompile=shader=>armMaterial(shader,finishUniforms)
 if(plain)tex.vertexColors=true
 for(const t of [tex.map,tex.normalMap,tex.roughnessMap])if(t)t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 mesh.castShadow=true;mesh.receiveShadow=true
 mesh.frustumCulled=false
 scene.add(actor)
 mixer=new T.AnimationMixer(actor)
 action=mixer.clipAction(g.animations[0]);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 actor.updateMatrixWorld(true)
 seek(0)
 const palm=mesh.skeleton.getBoneByName('hand')
 // Fixed cylinder for the standalone finger curl calibration only.
 // Its axis spans -49 to +79 mm across the initial hand pose.
 placeGrip(palm,jamb.position,gripAxis)
 jamb.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),gripAxis)
 setMaterial()
 // Start the fitting comparison in the same relaxed three-quarter pose.
 const part=location.hash.slice(1)
 if(gloveViews.includes(part)&&!$('#layer option[value="'+part+'"]').disabled){
   $('#layer').value=part
   $('#layer').onchange()
   yaw=-1.07;pitch=-.17;$('#zoom').value=118
   seek(41)
 }
 const previewFrame=$('#status').finishPreview?.()
 if(previewFrame)seek(previewFrame)
 $('#status').hidden=true
 $('#play').disabled=$('[data-camera]').disabled=false
 if(!part&&!running&&!matchMedia('(prefers-reduced-motion: reduce)').matches)toggle()
 new HDRLoader().load('../../terrain/assets/studio/softbox.hdr',map=>{
   const pmrem=new T.PMREMGenerator(renderer)
   scene.environment=pmrem.fromEquirectangular(map).texture
   scene.environmentIntensity=.43;map.dispose();pmrem.dispose();render()
 })
}catch(e){$('#status').finishPreview?.();$('#status').textContent='Arm failed to load. Reload to retry.';console.error(e)}
