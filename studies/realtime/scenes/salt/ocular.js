// Dimensions in the scan's fitted space. The aperture follows the globe at
// every phase. The cornea remains a separate optical surface as lids descend.
export function eyes(stage,texture){
  const {T}=stage
  const draw=[]
  const gaze={value:new T.Vector2()},closure={value:0}
  const sq=x=>x*x
  const depth=(x,y)=>.184+Math.sqrt(Math.max(.00001,sq(.032)-x*x-y*y))-.18*x
  const limb=t=>Math.max(.00001,1-t*t)**.94
  function bounds(t,blink){
    const arch=limb(t),slope=.00118*t-.0021
    const seam=slope-.0034*arch
    return [T.MathUtils.lerp(slope-.00455*arch,seam,blink),
      T.MathUtils.lerp(slope+.00565*arch,seam,blink)]
  }
  const wet=new T.MeshPhysicalMaterial({color:0x9f6254,roughness:.32,clearcoat:1,clearcoatRoughness:.12,side:T.DoubleSide})
  const lash=new T.MeshStandardMaterial({color:0x2a1714,roughness:.82,side:T.DoubleSide})
  const lid=new T.MeshStandardMaterial({roughness:.54,side:T.DoubleSide,vertexColors:true,map:texture,transparent:true,depthWrite:true})
  lid.forceSinglePass=true
  lid.onBeforeCompile=s=>{
    s.uniforms.shut=closure
    s.fragmentShader='uniform float shut;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float toward=abs(vMapUv.y-.5)*2.;
      diffuseColor.a*=1.-smoothstep(.13+.37*shut,.62+.25*shut,toward);
      diffuseColor.a*=smoothstep(.0,.055,min(fract(vMapUv.x*2.),1.-fract(vMapUv.x*2.)));
    `)
  }
  const ball=new T.MeshStandardMaterial({color:0xf1ddd0,roughness:.34,side:T.DoubleSide,vertexColors:true})
  const iris=new T.MeshStandardMaterial({color:0xffffff,roughness:.58,side:T.DoubleSide})
  iris.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uvI=vEye;
      float r=length(uvI),a=atan(uvI.y,uvI.x);
      float streak=.5+.5*sin(93.*a+3.*sin(21.*a)+2.*sin(r*9.+a));
      float ray=.5+.5*sin(189.*a+sin(12.*a+14.*r));
      float col=.34+.29*streak+.32*ray+.19*cos(38.*a+r*6.);
      vec3 pigment=mix(vec3(.153,.087,.033),vec3(.047,.095,.090),smoothstep(.29,.68+.086*sin(17.*a),r));
      pigment*=col*(1.-.85*smoothstep(.78,.99,r))*(.87-.44*uvI.y);
      diffuseColor.rgb=mix(vec3(.002,.001,.003),pigment,smoothstep(.398,.45,r));
    `)
    s.vertexShader='varying vec2 vEye;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vEye=uv;')
    s.fragmentShader='varying vec2 vEye;\n'+s.fragmentShader
  }
  const cornea=new T.MeshPhysicalMaterial({color:0x141f28,transparent:true,opacity:.055,
    roughness:.11,ior:1.378,clearcoat:1,clearcoatRoughness:.072,depthWrite:false,side:T.DoubleSide})
  cornea.forceSinglePass=true
  cornea.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS>0
        vec3 reflection=reflect(-geometryViewDir,normal);
        float key=max(dot(reflection,directionalLights[0].direction),0.);
        float fres=pow(1.-clamp(dot(geometryViewDir,normal),0.,1.),4.);
        vec3 card=normalize(vec3(directionalLights[0].direction.xy*.29,1.));
        vec3 bounce=normalize(vec3(-.85,.32,.39));
        float sparkle=pow(key,124.)+1.05*pow(max(dot(reflection,card),0.),148.)+
          .78*pow(max(dot(reflection,bounce),0.),96.);
        outgoingLight=vec3(.56,.78,.96)*(.22+smoothstep(.22,.6,reflection.y)*.39)+vec3(sparkle);
        diffuseColor.a=clamp(.006+.044*fres+.91*sparkle+.016*smoothstep(.26,.31,reflection.y),0.,.97);
      #endif
      #include <opaque_fragment>`)
  }
  for(const side of [-1,1]){
    // Let each lid finish independently while both eyes share a target.
    const aperture=()=>T.MathUtils.clamp(closure.value+side*.088*closure.value*(1-closure.value),0,1)
    const cx=.010+side*.047,cy=.145+side*.0009
    function surface(name,m,cols,rows,point,animated=true){
      const g=new T.BufferGeometry(),idx=[]
      const n=(cols+1)*(rows+1)
      const xyz=new T.BufferAttribute(new Float32Array(3*n),3)
      const uv=new T.BufferAttribute(new Float32Array(2*n),2)
      const colors=new T.BufferAttribute(new Float32Array(3*n),3)
      for(let j=1;j<=rows;j++)for(let i=1;i<=cols;i++){
        const d=j*(cols+1)+i,c=d-1,b=d-cols-1,a=b-1
        if(side>0)idx.push(a,b,c,c,b,d)
        else idx.push(a,c,b,c,d,b)
      }
      g.setIndex(idx);g.setAttribute('position',xyz);g.setAttribute('uv',uv);g.setAttribute('color',colors)
      const fill=()=>{
        let k=0
        for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++,k++){
          const [x,y,z,c,u,v]=point(i/cols,j/rows)
          xyz.setXYZ(k,cx+side*x,cy+y,z)
          if(c)colors.setXYZ(k,...c)
          uv.setXY(k,u||0,v||0)
        }
        xyz.needsUpdate=uv.needsUpdate=colors.needsUpdate=true;g.computeVertexNormals()
      }
      fill()
      const obj=new T.Mesh(g,m)
      obj.name=(side<0?'Right ':'Left ')+name
      obj.frustumCulled=false
      stage.register(obj,m)
      if(animated)draw.push(fill)
      return obj
    }
    const width=.0203
    function opening(i,j){
      const t=i*2-1,x=t*width,[lo,hi]=bounds(t,aperture()),y=lo+(hi-lo)*j
      return [x,y,depth(x,y)]
    }
    surface('sclera',ball,64,20,(i,j)=>{
      const [x,y,z]=opening(i,j)
      const edge=Math.max(.036,.65-.52*j*j-.42*Math.pow(2*i-1,4)-.28*(1-j)**3)
      const pink=Math.max(0,1-i*7)
      return [x,y,z,[edge,edge*(.89-.36*pink),edge*(.84-.33*pink)]]
    })
    surface('iris and recessed pupil',iris,64,24,(i,j)=>{
      const u=i*2-1,h=Math.sqrt(Math.max(0,1-u*u)),radius=.00984
      const x=u*radius+side*gaze.value.x
      const [lo,hi]=bounds(x/width,aperture())
      const a=T.MathUtils.clamp(gaze.value.y-h*radius,lo,hi)
      const b=T.MathUtils.clamp(gaze.value.y+h*radius,lo,hi)
      const y=a+(b-a)*j,v=(y-gaze.value.y)/radius
      return [x,y,depth(x,y)+.00022+.00023*(u*u+v*v),null,u,v]
    })
    const clear=surface('corneal dome',cornea,64,22,(i,j)=>{
      const [x,y,z]=opening(i,j)
      const r=sq((x-gaze.value.x*side)/.012)+sq((y-gaze.value.y)/.012)
      return [x,y,z+.00056+.00173*Math.max(0,1-r)**2]
    })
    clear.renderOrder=4
    for(const upper of [0,1]){
      const sign=upper?1:-1
      const edge=(t,b)=>bounds(t,b)[upper]
      function lip(t,v){
        const x=t*width,arch=limb(t),blink=aperture()
        const open=edge(t,0)
        const y0=edge(t,blink)-sign*.00008
        const end=open+sign*(.0016+.0052*arch)
        const y=T.MathUtils.lerp(y0,end,v)
        const z=depth(x,y)+.00174+.00035*Math.sin(v*Math.PI)-.0045*v**2
        return [x,y,z]
      }
      const flap=surface(upper?'upper lid':'lower lid',lid,64,15,(i,j)=>{
        const v=upper?j:1-j,x=i*2-1
        const blinkFactor=aperture()
        const crease=1-(.24-.17*blinkFactor)*Math.exp(-sq((v-.68)/.1))
        const k=(upper?1.15+blinkFactor*.25:.87)*crease*(.95+.03*Math.sin(x*13.5))
        return [...lip(x,v),[k,k,k],(side>0?.5:0)+.003+.494*i,.5-sign*(.029+.47*v)]
      })
      flap.renderOrder=5
      surface(upper?'lash root':'tear meniscus',upper?lash:wet,64,3,(i,j)=>{
        const t=i*2-1, [x,y,z]=lip(t,0)
        return [x,y+(j-.48)*(upper?.0022:.00036)*limb(t),z+.00017+Math.sin(j*Math.PI)*.00022]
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
        const x=t*width,y=bounds(t,aperture())[1],z=depth(x,y)+.0021
        const length=(.0029+.0044*limb(t))*(.94+.14*Math.sin(43*k))
        for(let j=0;j<5;j++){
          const v=j/4,r=.000246*(1-v*.92)
          const q=side*(x+v*length*(.32+.49*t))
          const h=y+v*length*(.62*v-.74*aperture()-.15+.12*Math.cos(k*5.7))
          const d=z+v*length*(1-.37*v)
          points.setXYZ(10*k+j*2,cx+q-r,cy+h,d)
          points.setXYZ(10*k+j*2+1,cx+q+r,cy+h,d)
        }
      }
      points.needsUpdate=true;g.computeVertexNormals()
    }
    g.setIndex(indices);g.setAttribute('position',points);groom()
    const lashes=new T.Mesh(g,lash)
    lashes.name='Lashes';lashes.frustumCulled=false
    stage.register(lashes,lash);draw.push(groom)
  }
  return (pose,blink)=>{
    const t=(pose.frame-66)/24
    closure.value=blink
    gaze.value.set(-.00105+.00054*T.MathUtils.smoothstep(t,.53,.61)-.00048*T.MathUtils.smoothstep(t,1.45,1.52),-.00015-.0012*T.MathUtils.smoothstep(t,1.91,2.25))
    for(const fn of draw)fn()
  }
}
