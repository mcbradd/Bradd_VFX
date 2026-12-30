"""Estimate vertex color response on rigid surfaces, preserving native materials."""
import base64,cv2,gzip,sys,numpy as np
from pathlib import Path
from playwright.sync_api import sync_playwright

# Offscreen ID and depth of each visible surface, plus bind-space vertex samples.
SETUP="""async()=>{
 const T=await import('three'),base='../realtime/scenes/salt/'
 const {createShot}=await import(base+'pilot.js')
 const {surfaces}=await import(base+'pigment.js?v=2')
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(1280,720)
 const s=await createShot({THREE:T,renderer,signal:new AbortController().signal,assetURL:path=>'../realtime/'+path})
 const {scene,camera}=s
 const root=scene.getObjectByName('Independent pressure helmet').parent
 const meshes=surfaces(root)
 const project=new T.Vector3(),toEye=new T.Matrix4()
 window.sample=f=>{
   s.update({frame:f,pass:'final',intensity:1,light:0,time:f/24})
   renderer.render(scene,camera)
   const color=renderer.domElement.toDataURL()
   const mask=new T.WebGLRenderTarget(1280,720)
   const rgba=new Uint8Array(1280*720*4),samples=[]
   const original=[]
   scene.traverse(o=>{
     if(!o.isMesh)return
     const k=meshes.indexOf(o)
     original.push([o,o.visible,o.material])
     if(k<0){o.visible=false;return}
     toEye.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld)
     const attr=o.geometry.attributes.position,normal=new T.Vector3(),basis=new T.Matrix3().getNormalMatrix(toEye)
     for(let i=0;i<attr.count;i++){
       const q=project.fromBufferAttribute(attr,i).applyMatrix4(toEye)
       const x=640-1080*q.x/q.z,y=360+1080*q.y/q.z
       if(x>=0&&x<1280&&y>=0&&y<720&&q.z<0){
         normal.fromBufferAttribute(o.geometry.attributes.normal,i).applyNormalMatrix(basis)
         samples.push(k,i,x,y,-q.z,Math.abs(normal.dot(q))/q.length())
       }
     }
     o.material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{id:{value:k+1}},
       vertexShader:'varying float z;void main(){vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}',
       fragmentShader:'varying float z;uniform float id;void main(){float d=floor(z*16384.);gl_FragColor=vec4(id,mod(d,256.),floor(d/256.),255.)/255.;}'})
   })
   renderer.setRenderTarget(mask);renderer.setClearColor(0);renderer.render(scene,camera)
   renderer.readRenderTargetPixels(mask,0,0,1280,720,rgba)
   renderer.setRenderTarget(null);mask.dispose()
   for(const [o,visible,m] of original){if(m!==o.material)o.material.dispose();o.material=m;o.visible=visible}
   function b64(bytes){
     let txt=''
     for(let i=0;i<bytes.length;i+=16384)txt+=String.fromCharCode(...bytes.subarray(i,i+16384))
     return btoa(txt)
   }
   return [color.split(',')[1],b64(rgba),b64(new Uint8Array(new Float32Array(samples).buffer))]
 }
 return meshes.map(m=>[m.name,m.geometry.attributes.position.count])
}"""
def run(base,refs,out):
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11'])
        p=b.new_page()
        p.on('console',lambda m:print(m.text[:500]) if m.type=='error' else None)
        url=base+'/studies/salt-circuit/materials'
        p.route(url,lambda r:r.fulfill(content_type='text/html',body='<script type="importmap">{"imports":{"three":"../realtime/vendor/three.module.js"}}</script>'))
        def neutral(r):
            source=Path('studies/realtime/scenes/salt/pilot.js').read_text()
            r.fulfill(body=source.replace('await pigments(stage,context.assetURL,context.signal)',''),content_type='text/javascript')
        p.route('**/salt/pilot.js',neutral)
        p.goto(url)
        parts=p.evaluate(SETUP)
        offsets=np.cumsum([0]+[n for _,n in parts])
        assert len(parts)<255
        accum=np.zeros((offsets[-1],3),np.float32)
        weight=np.zeros((offsets[-1],1),np.float32)
        for f in (74,100,131):
            src,ids,verts=map(base64.b64decode,p.evaluate('f=>sample(f)',f))
            simulated=cv2.imdecode(np.frombuffer(src,np.uint8),1)[:,:,::-1]
            reference=cv2.imread(str(refs/f'{f}.png'))[:,:,::-1]
            field=np.frombuffer(ids,np.uint8).reshape(720,1280,4)[::-1]
            depth=(field[:,:,1]+field[:,:,2].astype(float)*256)/16384
            k,idx,x,y,z,cosine=np.frombuffer(verts,np.float32).reshape(-1,6).T
            i=k.astype(int);a=x.astype(int);b0=y.astype(int)
            valid=(field[b0,a,0]==i+1)&(abs(depth[b0,a]-z)<.008)
            i,a,b0=i[valid],a[valid],b0[valid]
            at=offsets[i]+idx[valid].astype(int)
            # Estimate pigment in log linear space. Remove sensor noise and
            # high-frequency shading before pooling across poses.
            def low(image):
                return cv2.GaussianBlur(image.astype(np.float32),(0,0),2.15)
            delta=2.37*np.log2((low(reference)+9)/(low(simulated)+9))
            gain=delta[b0,a]
            skin=np.array(['anatomical' in name for name,_ in parts])[i]
            # Feather the boundary of the observed area over grazing and occluded skin.
            # This avoids painting a sharp silhouette into the opposite profile.
            skin_id=next(j+1 for j,(name,_) in enumerate(parts) if 'anatomical' in name)
            inside=cv2.distanceTransform(np.uint8(field[:,:,0]==skin_id),cv2.DIST_L2,3)
            feather=np.minimum(inside[b0,a]/7,(cosine[valid]-.06)/.5).clip(0,1)
            gain[skin]=np.clip(gain[skin],-1.28,1.12)*.86*feather[skin,None]
            smooth=np.array([name in ('Formed enamel shell','Pilot pressure suit') for name,_ in parts])[i]
            gain[smooth]*=np.clip((cosine[valid][smooth,None]-.035)/.26,0,1)
            # Reduce color shifts near abrasion and cast-shadow transitions.
            avg=gain.mean(1,keepdims=True)
            gain=avg+np.clip(gain-avg,-.91,.91)
            accum[at]+=np.clip(gain,-2.8,2.65)
            weight[at]+=1
        b.close()
    data=np.uint8(np.clip(np.rint(accum/np.maximum(weight,1)*32+128),0,255))
    out.write_bytes(gzip.compress(data.tobytes(),mtime=0))
    print(len(parts),len(data),np.count_nonzero(weight),out.stat().st_size)
if __name__=='__main__':run(sys.argv[1],Path(sys.argv[2]),Path('studies/realtime/data/salt-circuit/station/pilot/pilot-dye-v2.bin'))
