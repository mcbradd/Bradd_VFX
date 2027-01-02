/** Local Eulerian density and self-shadow for the entrained salt and ferric dust. */
export function cloudVolume(T,scene,u,far,pending){
 const dims=far?[86,31,196]:[78,39,172]
 const ext=far?[6.8,2.65,26.5]:[5.8,3.0,16.]
 const offset=far?[-3.4,-.02,-1.4]:[-2.9,.027,-12.8]
 const [nx,ny,nz]=dims,N=nx*ny*nz
 // The compiled grid is specific to this rover cut. Keep the scalar path
 // for pursuit, changed dimensions and browsers without WebAssembly SIMD.
 let kernel,mass,air
 if(!far&&nx===78&&ny===39&&nz===172&&pending){
   pending.then(api=>{
     if(!api)return
     mass=new Float32Array(api.memory.buffer,api.mass(),N)
     air=new Float32Array(api.memory.buffer,api.air(),N)
     field.image.data=new Uint8Array(api.memory.buffer,api.pixels(),N*2)
     kernel=api
   })
 }
 // Each row records the union of particle spans that can reach it.
 // Clear the byte field every pose so cuts and backwards seeks leave no trails.
 const first=new Uint16Array(ny*nz),end=new Uint16Array(ny*nz)
 // Keep squared distances in double precision, matching the scalar kernel.
 const dx=new Float64Array(nx),dy=new Float64Array(ny)
 const voxels=new Uint8Array(N*2)
 const field=new T.Data3DTexture(voxels,nx,ny,nz)
 field.format=T.RGFormat;field.minFilter=field.magFilter=T.LinearFilter;field.unpackAlignment=1;field.needsUpdate=true
 // Periodic 3D value noise with a smooth interpolation kernel. The noise is advected
 // separately from density, so ridges curl while the particles keep their release history.
 const count=48,noise=new Uint8Array(count**3)
 let state=347;for(let i=0;i<noise.length;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;noise[i]=state>>>24}
 const turbul=new T.Data3DTexture(noise,count,count,count);turbul.format=T.RedFormat
 turbul.minFilter=turbul.magFilter=T.LinearFilter;turbul.wrapS=turbul.wrapT=turbul.wrapR=T.RepeatWrapping
 turbul.unpackAlignment=1;turbul.needsUpdate=true
 Object.assign(u,{smokeField:{value:field},flowField:{value:turbul},volOrigin:{value:new T.Vector3()},
  volSize:{value:new T.Vector3(...ext)},viewDepth:{value:null},viewSize:{value:new T.Vector2(1280,720)},
  clipRange:{value:new T.Vector2(.085,3500)},cameraDir:{value:new T.Vector3()}})
 u.fineRelease??={value:1}
 const mat=new T.ShaderMaterial({transparent:true,side:T.BackSide,depthTest:false,depthWrite:false,uniforms:u,
 vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1);}`,
 fragmentShader:`varying vec3 wp;uniform highp sampler3D smokeField,flowField;
 uniform sampler2D viewDepth;uniform vec2 viewSize,clipRange;
 uniform vec3 volOrigin,volSize,cameraDir;uniform float phase,chase,lightAngle,intensity;uniform int mode;
 uniform mat4 toRig; uniform float fineRelease;
 float noise3(vec3 q){return textureLod(flowField,q/48.,0.).r;}
 float curl(vec3 p){
   vec3 warp=vec3(noise3(p*.91),noise3(p*.91+17.),noise3(p*.91-9.));
   p+=warp*1.65;
   return noise3(p)*.51+noise3(p*2.17)*.29+noise3(p*4.66)*.14+noise3(p*9.0)*.06;
 }
 void main(){
   vec3 rd=normalize(wp-cameraPosition);
   vec3 inv=1./(rd+vec3(.000001));vec3 a=(volOrigin-cameraPosition)*inv,b=(volOrigin+volSize-cameraPosition)*inv;
   vec3 lo=min(a,b),hi=max(a,b);float start=max(0.,max(max(lo.x,lo.y),lo.z)),stop=min(min(hi.x,hi.y),hi.z);
   float depth=texture2D(viewDepth,gl_FragCoord.xy/viewSize).r;
   float eyeDist=clipRange.x*clipRange.y/(clipRange.y-depth*(clipRange.y-clipRange.x));
   stop=min(stop,eyeDist/max(.01,dot(rd,cameraDir)));
   if(stop<=start)discard;
   float stride=max(.041,(stop-start)/124.);float carry=1.;vec3 outputColor=vec3(0.);
   vec3 sun=normalize(chase>.5?vec3(.15,.24,-.96):vec3(-.44,.74,-.51));
   sun=vec3(sun.x*cos(lightAngle)+sun.z*sin(lightAngle),sun.y,-sun.x*sin(lightAngle)+sun.z*cos(lightAngle));
   // A stable subpixel offset breaks up marching bands in the long wake.
   float jitter=fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029)));
   float t=start+stride*mix(.39,jitter,chase*.75);
   for(int i=0;i<125;i++){
     if(t>=stop||carry<.015)break;
     vec3 P=cameraPosition+rd*t;vec3 uv=(P-volOrigin)/volSize;
     vec2 field=textureLod(smokeField,uv,0.).rg;
     if(field.r>.013 || chase>.5){
       vec3 advection=vec3(phase*.22,phase*.56,phase*(chase>.5?.30:-.54));
       // Large rolling eddies in the wake shear into smaller, faster curls at the tire.
       vec3 q=(P-advection)*(chase>.5?4.25:5.95);
       q.y+=.74*sin(q.z*.83+phase*2.1+q.x);
       q.x+=.38*sin(q.y+q.z*.52-phase*1.4);
       // Roll the plume around each wheel's longitudinal axis. The contact
       // patch is pinned while the upper lip drifts out in the slipstream.
       vec3 rig=(toRig*vec4(P,1.)).xyz;
       // Keep the eddies in world space as the rig passes them.
       float billow=sin(P.z*5.1-phase*2.6+P.x*1.8);
       float entrain=smoothstep(.01,.21,P.y);
       if(chase>.5){
         float lane=sign(rig.x);
         uv.y+=(.040*billow+.048*(noise3(q*.52)-.5))*entrain;
         // Pull the airborne lip out and back, leaving the foot in
         // the tread. rig.x is reversed relative to the world here.
         uv.x+=lane*P.y*(.115+.058*billow);
         uv.z-=P.y*.037;
         field=textureLod(smokeField,uv,0.).rg;
       }
       float n=field.r>.013?curl(q):0.;
       float base=field.r*2.8;
       float den=max(0.,base*(.14+2.24*smoothstep(.33,.68,n))-(.78-n)*1.48);
       den*=smoothstep(.04,.24,field.r)+.32;
       // The low sun catches suspended fines even where the opaque
       // granular core has broken up. Retain a continuous, thin veil.
       if(chase>.5)den+=field.r*field.g*field.g*.46;
       // Only the fine suspended fraction responds to the loose seam.
       // The dense grit and its measured occlusion field stay in place.
       den*=mix(1.,fineRelease,smoothstep(.12,.65,P.y)*field.g);
       if(den>.008){
         float aerial=clamp(field.g,0.,1.);
         float shadow=textureLod(smokeField,uv+sun*.18/volSize,0.).r*.66+
            textureLod(smokeField,uv+sun*.43/volSize,0.).r*.63+
            textureLod(smokeField,uv+sun*.85/volSize,0.).r*.53;
         float direct=exp(-shadow*intensity*(chase>.5?3.08:3.50));
         float lit=clamp(.06+direct*(.41+.64*n)+(n-curl(q+sun*.61))*1.34,0.,1.);
         vec3 low=chase>.5?vec3(.31,.062,.011):vec3(.18,.008,.002);
         vec3 high=chase>.5?vec3(1.,.56,.24):vec3(1.,.61,.27);
         vec3 code=mix(low,high,smoothstep(.10,.89,lit));
         float branch=smoothstep(.09,.52,P.y);
         float airy=clamp(aerial*(chase>.5?.87:.81)+branch*(chase>.5?.07:.17),0.,1.);
         if(chase<.5){
           vec3 local=(toRig*vec4(P,1.)).xyz;
           // Ferric grit stays low. A broad veil of pale salt rises above it.
           float oxide=(1.-smoothstep(.13,.70,P.y))*smoothstep(.36,1.48,-local.x);
           float lee=smoothstep(.22,.88,local.x)*(1.-smoothstep(.08,.48,P.y));
           float warm=oxide*(.55+.45*n);
           code=mix(code,vec3(1.,.29,.044),warm*.34);
           code*=mix(vec3(1.),vec3(.46,.23,.13),lee*.80);
           airy*=1.-.65*oxide;
           float band=1.-smoothstep(.44,1.50,P.y);
           code+=vec3(.075,.012,.004)*band*(.35+.65*n);
           // Retain the deep, self-shadowed core at the contact patch.
           code*=mix(vec3(1.),vec3(.39,.24,.12),oxide*(1.-smoothstep(.07,.21,P.y))*(1.-lit));
         }
         if(chase>.5){
           float rim=smoothstep(.09,.32,P.y)*(.25+.75*direct);
           code*=mix(vec3(.51,.22,.11),vec3(1.),smoothstep(.02,.22,P.y));
           code=mix(code,vec3(1.,.89,.78),.69*rim);
         }
         code=mix(code,chase>.5?vec3(.97,.90,.86):vec3(.91,.81,.76),airy);
         if(mode==1)code=vec3(.34+.43*lit);
         if(mode==2)code=vec3(.60,.39,.18);
         if(mode==3)code=vec3(.85,.57,.14);
         if(chase<.5 && mode==0){
           float ground=1.-smoothstep(.07,.31,P.y);
           float warm=1.-smoothstep(.21,.89,P.y);
           float dustLight=smoothstep(.19,.65,P.y);
           code+=vec3(.072,.006,-.012)*warm+vec3(.036,.001,-.016)*dustLight;
           code*=mix(vec3(1.),vec3(.74,.36,.23),ground*(1.-lit));
           code.r+=.092*(1.-ground)*warm;
         }
         float alpha=1.-exp(-den*intensity*stride*(6.1-aerial*2.25));
         outputColor+=code*carry*alpha;carry*=1.-alpha;
       }
     }
     t+=stride;
   }
   float alpha=1.-carry;if(alpha<.003)discard;
   gl_FragColor=vec4(outputColor/alpha,alpha);
 }`})
 const volume=new T.Mesh(new T.BoxGeometry(...ext),mat)
 volume.name='Entrained oxide and salt volume';volume.renderOrder=17;volume.frustumCulled=false;scene.add(volume)
 function update(particles,pos){
  mass??=new Float32Array(N);air??=new Float32Array(N)
  mass.fill(0);air.fill(0)
  if(!kernel){voxels.fill(0);first.fill(nx);end.fill(0)}
  const origin=[pos.x+offset[0],offset[1],pos.z+offset[2]]
  // Slide by whole voxels to keep resting powder on the same sample lattice.
  if(far)origin[2]=Math.floor(origin[2]*nz/ext[2])*ext[2]/nz
  u.volOrigin.value.fromArray(origin);volume.position.set(...origin).addScaledVector(u.volSize.value,.5)
  const densityScale=far?.77:.68
  for(const v of particles){
    if(v.info[1]<.01)continue
    const cx=(v.c[0]-origin[0])*nx/ext[0],cy=(v.c[1]-origin[1])*ny/ext[1],cz=(v.c[2]-origin[2])*nz/ext[2]
    const rx=Math.max(1.05,v.r[0]*nx/ext[0]*1.27),ry=Math.max(1.0,v.r[1]*ny/ext[1]*1.23),rz=Math.max(1.1,v.r[2]*nz/ext[2]*1.29)
    if(kernel){
      kernel.deposit(cx,cy,cz,rx,ry,rz,v.info[1],v.info[3])
      continue
    }
    const x0=Math.max(0,Math.floor(cx-rx)),x1=Math.min(nx-1,Math.ceil(cx+rx))
    const y0=Math.max(0,Math.floor(cy-ry)),y1=Math.min(ny-1,Math.ceil(cy+ry))
    const z0=Math.max(0,Math.floor(cz-rz)),z1=Math.min(nz-1,Math.ceil(cz+rz))
    if(x0>x1||y0>y1||z0>z1)continue
    const opacity=v.info[1],tint=v.info[3]
    for(let i=x0;i<=x1;i++)dx[i]=((i+.5-cx)/rx)**2
    for(let j=y0;j<=y1;j++)dy[j]=((j+.5-cy)/ry)**2
    for(let k=z0;k<=z1;k++){
     const dz=((k+.5-cz)/rz)**2
     for(let j=y0;j<=y1;j++){
      const rz2=dz+dy[j];if(rz2>1)continue
      const row=j+ny*k,extent=rx*Math.sqrt(1-rz2)
      // A one-cell margin leaves the original density test in charge of edge rounding.
      const left=Math.max(x0,Math.floor(cx-extent-.5)),right=Math.min(x1,Math.ceil(cx+extent-.5))
      first[row]=Math.min(first[row],left);end[row]=Math.max(end[row],right+1)
      for(let i=left;i<=right;i++){
        const d=1-rz2-dx[i];if(d<=0)continue
        const q=i+nx*row,weight=d*d*opacity*densityScale
        mass[q]+=weight;air[q]+=weight*tint
      }
     }
    }
  }
  // Write directly into the texture backing store. The kernel overwrites
  // both bytes of every cell, including empty cells on backwards seeks.
  if(kernel)kernel.pack()
  else for(let row=0;row<end.length;row++){
    const stop=nx*row+end[row]
    for(let k=nx*row+first[row];k<stop;k++){
      const m=mass[k]
      if(!m)continue
      voxels[2*k]=Math.min(255,Math.round(255*(1-Math.exp(-m))))
      if(m>.0001)voxels[2*k+1]=Math.min(255,255*air[k]/m)
    }
  }
  field.needsUpdate=true
 }
 return {update,volume,dispose(){field.dispose();turbul.dispose()}}
}
