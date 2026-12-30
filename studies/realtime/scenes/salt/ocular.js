// Dimensions in the scan's fitted space. The aperture follows the globe at
// every phase. The cornea remains a separate optical surface as lids descend.
export function eyes(stage,texture){
  const {T}=stage
  const draw=[]
  const gaze=new T.Vector2(),closure={value:0}
  const sq=x=>x*x
  const depth=(x,y)=>.184+Math.sqrt(Math.max(.00001,sq(.032)-x*x-y*y))-.18*x
  const limb=t=>Math.max(0,1-t*t)**.79
  function bounds(t,blink){
    const arch=limb(t),slope=.00164*t-.00194
    // The highest point of the upper lid sits nasal to the pupil. The
    // lowest point of the lower lid sits slightly toward the temple.
    const seam=slope-.0034*arch*(1+.16*t)
    return [T.MathUtils.lerp(slope-.00399*arch*(1-.24*t),seam,blink),
      T.MathUtils.lerp(slope+.00608*arch*(1-.25*t),seam,blink)]
  }
  const wet=new T.MeshStandardMaterial({color:0x925a48,roughness:.29,side:T.DoubleSide})
  const lash=new T.MeshStandardMaterial({color:0x3a241a,roughness:.92,side:T.DoubleSide})
  const lid=new T.MeshStandardMaterial({roughness:.54,side:T.DoubleSide,vertexColors:true,map:texture,transparent:true,depthWrite:true})
  lid.forceSinglePass=true
  lid.onBeforeCompile=s=>{
    s.uniforms.shut=closure
    s.fragmentShader='uniform float shut;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      // Average out lash shadows from the scan before stretching the
      // upper lid. The individual moving lashes are geometry.
      vec3 base=texture2D(map,vMapUv,vMapUv.y<.5?2.1:0.).rgb;
      vec3 lidTint=vec3(.41,.184,.11);
      diffuseColor.rgb*=mix(base,lidTint,vMapUv.y<.5?.52:.15);
      float toward=abs(vMapUv.y-.5)*2.;
      diffuseColor.a*=1.-smoothstep(.10+.27*shut,.66+.24*shut,toward);
      diffuseColor.a*=smoothstep(.0,.055,min(fract(vMapUv.x*2.),1.-fract(vMapUv.x*2.)));
    `)
  }
  const ball=new T.MeshStandardMaterial({color:0xf1e8df,roughness:.52,side:T.DoubleSide,vertexColors:true})
  const iris=new T.MeshStandardMaterial({roughness:.74,side:T.DoubleSide,vertexColors:true})
  iris.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uvI=vEye;
      float r=length(uvI),a=atan(uvI.y,uvI.x);
      float streak=.5+.5*sin(76.*a+2.*sin(21.*a)+2.*sin(r*9.+a));
      float ray=.5+.5*sin(126.*a+sin(12.*a+14.*r));
      float col=.66+.21*streak+.17*ray+.15*cos(38.*a+r*6.);
      vec3 pigment=mix(vec3(.184,.112,.043),vec3(.087,.121,.104),smoothstep(.32,.57+.079*sin(17.*a),r));
      pigment*=col*(1.-.93*smoothstep(.69,.9,r))*(.84-.66*uvI.y);
      diffuseColor.rgb=mix(vec3(.001,.001,.002),pigment,smoothstep(.403,.445,r));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.15,.13),smoothstep(.96,1.,r));
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // Small reflection of the luminous opening in the visor. Both
      // corneas see the same strip of sky above the horizon.
      #if NUM_DIR_LIGHTS > 0
        vec2 glint=directionalLights[0].direction.xy*.28+vec2(-.061,-.002);
        vec2 q=vec2(vSide*uvI.x,uvI.y)-glint;
        float sparkle=exp(-90.*dot(q,q))+.27*exp(-27.*dot(q,q));
        vec2 b=q-vec2(.31,-.093);
        outgoingLight+=vec3(.94,.943,.81)*(1.08*sparkle+.31*exp(-144.*dot(b,b)));
      #endif
      #include <opaque_fragment>`)
    s.vertexShader='varying vec2 vEye; varying float vSide;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vEye=uv; vSide=sign(position.x-.010);')
    s.fragmentShader='varying vec2 vEye; varying float vSide;\n'+s.fragmentShader
  }
  const cornea=new T.MeshStandardMaterial({color:0x141f28,transparent:true,opacity:.055,
    roughness:.11,depthWrite:false,side:T.DoubleSide})
  cornea.forceSinglePass=true
  cornea.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS>0
        // The scan tilts each eye bed outwards. The paired corneal apexes
        // share a forward axis, so the key reflects from the same side.
        vec3 dome=normalize(normal-eyeAxis.xyz*eyeAxis.w);
        vec3 reflection=reflect(-geometryViewDir,dome);
        float key=max(dot(reflection,directionalLights[0].direction),0.);
        float fres=pow(1.-clamp(dot(geometryViewDir,normal),0.,1.),4.);
        vec3 card=normalize(vec3(directionalLights[0].direction.xy*.48,1.));
        // Light from the two upper sides of the visor stays fixed to the
        // helmet, becoming visible in the near cornea at grazing angles.
        vec3 local=vec3(abs(dot(reflection,eyeAxis.xyz)),dot(reflection,eyeUp),
                         dot(reflection,cross(eyeAxis.xyz,eyeUp)));
        float rim=pow(max(0.,dot(local,normalize(vec3(.94,.21,.41)))),114.);
        float fill=max(dot(reflection,card),0.);
        float sparkle=pow(key,122.)+pow(fill,98.)+.68*rim;
        float bloom=pow(fill,28.)+.75*pow(key,32.);
        float sky=smoothstep(.095,.22,reflection.y);
        float horizon=sky*(1.-smoothstep(.22,.42,reflection.y));
        outgoingLight=vec3(.56,.78,.96)*(.10+sky*.33)+vec3(1.,.98,.91)*(1.45*sparkle+.14*bloom);
        diffuseColor.a=clamp(.005+.038*fres+1.08*sparkle+.10*bloom+.018*sky+.028*horizon,0.,.96);
      #endif
      #include <opaque_fragment>`)
    const basis='varying vec4 eyeAxis; varying vec3 eyeUp;\n'
    s.vertexShader=basis+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      eyeAxis=vec4(normalize(normalMatrix[0]),sign(position.x-.010)*.174);
      eyeUp=normalize(normalMatrix[1]);`)
    s.fragmentShader=basis+s.fragmentShader
  }
  for(const side of [-1,1]){
    // Let each lid finish independently while both eyes share a target.
    const aperture=()=>T.MathUtils.clamp(closure.value+side*.088*closure.value*(1-closure.value),0,1)
    const cx=.010+side*.047,cy=.145+side*.0009
    // Blink-only surfaces share three fitted poses. Blend in object space
    // so picking, clay and wireframe always see the same lid as the beauty pass.
    function cacheBlink(g,fill){
      const channels=[g.attributes.position,g.attributes.normal,g.attributes.color].filter(Boolean)
      const keys=[0,.5,1].map(value=>{
        closure.value=value
        if(value)fill()
        return channels.map(attr=>attr.array.slice())
      })
      closure.value=0
      let last=-1
      const blend=()=>{
        const b=aperture()
        if(b===last)return
        last=b
        const j=b<.5?0:1,t=2*b-j
        for(let k=0;k<channels.length;k++){
          const out=channels[k].array,a=keys[j][k],c=keys[j+1][k]
          for(let i=0;i<out.length;i++)out[i]=a[i]+(c[i]-a[i])*t
          channels[k].needsUpdate=true
        }
      }
      blend()
      draw.push(blend)
    }
    function surface(name,m,cols,rows,point){
      const g=new T.BufferGeometry(),idx=[]
      const n=(cols+1)*(rows+1)
      const xyz=new T.BufferAttribute(new Float32Array(3*n),3)
      const uv=new T.BufferAttribute(new Float32Array(2*n),2)
      const colors=m.vertexColors?new T.BufferAttribute(new Float32Array(3*n),3):null
      for(let j=1;j<=rows;j++)for(let i=1;i<=cols;i++){
        const d=j*(cols+1)+i,c=d-1,b=d-cols-1,a=b-1
        if(side>0)idx.push(a,b,c,c,b,d)
        else idx.push(a,c,b,c,d,b)
      }
      g.setIndex(idx);g.setAttribute('position',xyz)
      if(m===lid||m===iris)g.setAttribute('uv',uv)
      if(colors)g.setAttribute('color',colors)
      const fill=()=>{
        let k=0
        for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++,k++){
          const [x,y,z,c,u,v]=point(i/cols,j/rows)
          xyz.setXYZ(k,cx+side*x,cy+y,z)
          if(c)colors.setXYZ(k,...c)
          if(u!==undefined)uv.setXY(k,u,v)
        }
        xyz.needsUpdate=true
        if(m===iris)uv.needsUpdate=true
        if(colors)colors.needsUpdate=true
        g.computeVertexNormals()
      }
      fill()
      const obj=new T.Mesh(g,m)
      obj.name=(side<0?'Right ':'Left ')+name
      obj.frustumCulled=false
      stage.register(obj,m)
      if(m===iris||m===cornea)draw.push(fill)
      else cacheBlink(g,fill)
      return obj
    }
    const width=.0203
    function opening(i,j){
      const t=i*2-1,x=t*width,[lo,hi]=bounds(t,aperture()),y=lo+(hi-lo)*j
      return [x,y,depth(x,y)]
    }
    surface('sclera',ball,64,8,(i,j)=>{
      const [x,y,z]=opening(i,j)
      const edge=(.59-.57*j**3-.24*(1-j)**4)*(1-.82*(2*i-1)**2)*(1-.85*aperture())
      const pink=1-T.MathUtils.smoothstep(i,.078,.209)
      return [x,y,z,[edge+.14*pink,edge*(.89-.54*pink),edge*(.84-.57*pink)]]
    })
    surface('iris and recessed pupil',iris,64,10,(i,j)=>{
      const u=i*2-1,h=Math.sqrt(Math.max(0,1-u*u)),radius=.01042
      const x=u*radius+side*gaze.x-.00134
      const [lo,hi]=bounds(x/width,aperture())
      const a=T.MathUtils.clamp(gaze.y-h*radius,lo,hi)
      const b=T.MathUtils.clamp(gaze.y+h*radius,lo,hi)
      const y=a+(b-a)*j,v=(y-gaze.y)/radius
      const k=(1-.75*aperture())*(1-.86*((y-lo)/Math.max(.00001,hi-lo))**2)
      return [x,y,depth(x,y)+.00013+.00009*(u*u+v*v),[k,k,k],u,v]
    })
    const clear=surface('corneal dome',cornea,64,12,(i,j)=>{
      const [x,y,z]=opening(i,j)
      const r=sq((x-gaze.x*side+.00134)/.012)+sq((y-gaze.y)/.012)
      return [x,y,z+.00029+.00124*Math.max(0,1-r)**2]
    })
    clear.renderOrder=4
    for(const upper of [0,1]){
      const sign=upper?1:-1
      const edge=(t,b)=>bounds(t,b)[upper]
      function lip(t,v){
        const x=t*width,arch=limb(t),blink=aperture()
        const open=edge(t,0)
        const y0=edge(t,blink)-sign*.00008
        const end=open+sign*(.0016+.0087*arch)
        const y=T.MathUtils.lerp(y0,end,v)
        const z=depth(x,y)+.00152-.00082*t*t+.00066*Math.sin(v*Math.PI)-.00265*v**2
        return [x,y,z]
      }
      const flap=surface(upper?'upper lid':'lower lid',lid,64,9,(i,j)=>{
        const v=upper?j:1-j,x=i*2-1
        const blinkFactor=aperture()
        const crease=1-(.23-.19*blinkFactor)*Math.exp(-sq((v-.71)/.13))
        const k=(upper?.97+.06*blinkFactor:.91)*crease*(.98-.21*x*x-.22*(1-v)**3)
        return [...lip(x,v),[k,k,k],(side>0?.5:0)+.003+.494*i,.5-sign*(.029+.47*v)]
      })
      flap.renderOrder=5
      surface(upper?'lash root':'tear meniscus',upper?lash:wet,64,3,(i,j)=>{
        const t=i*2-1, [x,y,z]=lip(t,0)
        const span=upper?.00189+.00097*t:.00048
        // Roll the wet margin inward to meet the globe in profile.
        const v=upper?1-j:j
        return [x,y+(j-.48)*span*limb(t),z+.00014+.0002*Math.sin(j*Math.PI)-.00135*v**5]
      })
    }
    const g=new T.BufferGeometry(),indices=[],count=70
    const points=new T.BufferAttribute(new Float32Array(count*10*3),3)
    for(let k=0;k<count;k++)for(let j=0;j<4;j++){
      const i=10*k+j*2
      indices.push(i,i+1,i+2,i+1,i+3,i+2)
    }
    function groom(){
      for(let k=0;k<count;k++){
        const t=-.74+1.69*(k+.26*Math.sin(k*5))/count
        const x=t*width,y=bounds(t,aperture())[1],z=depth(x,y)+.00172-.00082*t*t
        const length=(.0034+.0042*limb(t)+.0035*t)*(.97+.15*Math.sin(43*k))
        for(let j=0;j<5;j++){
          const v=j/4,r=.00025*(1-v*.91)
          const q=side*(x+v*length*(.26+.78*t+.08*Math.cos(k*2.1)))
          const h=y+v*length*(.87*v-1.04*aperture()-.17+.07*Math.cos(k*5.7))
          const d=z+v*length*(1-.37*v)
          points.setXYZ(10*k+j*2,cx+q-r,cy+h,d)
          points.setXYZ(10*k+j*2+1,cx+q+r,cy+h,d)
        }
      }
      points.needsUpdate=true;g.computeVertexNormals()
    }
    g.setIndex(indices);g.setAttribute('position',points);groom()
    const fibers=lash.clone()
    fibers.transparent=true;fibers.opacity=.77;fibers.depthWrite=false;fibers.forceSinglePass=true
    const lashes=new T.Mesh(g,fibers)
    lashes.renderOrder=6
    lashes.name='Lashes';lashes.frustumCulled=false
    stage.register(lashes,fibers);cacheBlink(g,groom)
  }
  return (pose,blink)=>{
    const t=(pose.frame-66)/24
    // Short corrections to a distant point on the course, then a glance
    // down at the instrument panel during the blink.
    const step=(start,end)=>T.MathUtils.smoothstep(t,start,end)
    const x=.00018+.00202*step(.53,.61)-.00104*step(1.45,1.52)+.00125*step(2.44,2.63)
    const y=-.00068+.00049*step(.53,.67)-.00033*step(1.45,1.58)-.0021*step(2.15,2.34)+.0024*step(2.48,2.64)
    // A slight cheek lift precedes the blink. Preserve the full closure
    // and the last part of the reopening as the cheek relaxes.
    const lift=.025*step(.64,1.16)+.04*step(1.6,2.1)
    const shut=blink+(1-blink)*lift*(1-step(2.4,2.93))
    if(closure.value===shut&&gaze.x===x&&gaze.y===y)return
    closure.value=shut
    gaze.set(x,y)
    for(const fn of draw)fn()
  }
}
