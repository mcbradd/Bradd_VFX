import {buildAppendages} from './creature-appendages.js?v=4391753383564801'
import * as T from '../realtime/vendor/compact/three.core.js'
import {track} from './track.js?v=4391753383564294'

const {sin,cos,exp,pow,sqrt,abs,max,min,PI}=Math, tau=2*PI
const mix=(a,b,t)=>a+(b-a)*t, sq=x=>x*x, bell=x=>exp(-x*x)
const sat=t=>max(0,min(1,t))
function smooth(a,b,t){const u=sat((t-a)/(b-a));return u*u*(3-2*u)}
// Opening is driven by the hinges. Pressure in the floor builds later,
// then backs off while the rim is still extended around the intake.
const gape=track([[0,0],[28,0],[33,.043],[38,.196],[47,.518],[55,.868],[62,1],[67,.986],[73,.912],[79,.756],[85,.493],[91,.207],[96,.049],[100,0],[360,0]])
// Pressure rolls the floor back while the soft nose stays registered.
const release=track([[0,0],[32,0],[39,.126],[46,.391],[52,.645],[60,.859],[64,.828],[69,.579],[74,.214],[80,0],[360,0]])
// A protective squeeze, a soft check after the turn, then a long open
// hold on the passing swimmer. The next tack presents a smaller load.
const blink=track([[0,0],[23,0],[30,.101],[36,.384],[43,.845],[49,1],[61,1],[67,.963],[72,.858],[78,.417],[83,.102],[89,0],[96,.084],[104,.124],[117,0],[146,0],[155,.073],[164,.113],[176,0],[217,0],[231,.086],[240,.236],[248,.204],[256,.078],[262,0],[360,0]])
// Eyelines in degrees, measured from the lateral meridian toward the nose.
// The far eye anticipates the next pass. The near eye stays on its bearing
// through the mask crossing and relinquishes it after the tank has passed.
const rightFocus=track([[0,44],[14,39],[31,34],[48,36],[67,49],[79,60],[90,54],[111,32],[146,28],[190,29],[230,34],[265,52],[282,55],[308,40],[339,38],[360,44]])
const leftFocus=track([[0,32],[34,26],[57,38],[79,61],[90,62],[100,59.2],[107,58.3],[111,57.5],[114,55.71],[120,47.54],[126,39.69],[132,32.73],[138,26.65],[144,20.46],[150,14.9],[156,10.39],[164,6.8],[174,8.3],[195,14.5],[217,24],[236,35],[256,48],[275,46],[305,30],[338,27],[360,32]])
const elevation=track([[0,.72],[18,1.6],[39,2.1],[56,-1.3],[74,-4.7],[84,-3.8],[101,.32],[113,2.45],[125,3.49],[132,3.79],[138,3.79],[147,3.86],[155,3.8],[160,3.55],[169,1.96],[197,1.3],[230,3.2],[257,5.1],[277,2.6],[313,2],[334,1.15],[351,.3],[360,.72]])
// Opercular loading at the leading fold. Negative values draw the sheet
// inward. The release and the smaller recoil travel aft at finite speed.
const pressure=track([[0,.13],[15,-.12],[26,-.24],[36,.06],[49,.42],[59,.18],[68,-.31],[79,.73],[86,1],[95,-.28],[102,.49],[110,.035],[120,.21],[134,.085],[151,-.13],[171,-.26],[188,-.03],[207,.28],[224,.16],[236,-.27],[249,.64],[260,.24],[269,.42],[285,-.17],[300,-.25],[318,.016],[339,.33],[360,.13]])
// The wall of the throat changes volume on a slower cycle. A second, much
// smaller stroke is ventilatory and never parts the lips.
const breath=track([[0,.11],[26,-.39],[36,-.22],[56,.96],[66,.85],[80,-.47],[93,.42],[109,.16],[133,-.23],[154,-.27],[182,.31],[203,.42],[229,-.45],[247,.23],[262,.54],[274,.21],[295,-.24],[318,-.13],[343,.38],[360,.11]])
const Vec=T.Vector3
const eyeSize=3.34

export function createCreature(){
  const root=new T.Group(), anchors={}, systems=[]
  root.name='A1.creatureRig'
  const mat=(color=0xb7bcbd,roughness=.62)=>new T.MeshStandardMaterial({color,roughness,metalness:0,side:T.DoubleSide})
  const gray=mat(),eyeMat=mat(0x26343c,.27), lining=mat(0x454e57),depth=mat(0x17202a),crease=mat(0x657277)
  const named=(name,...args)=>(anchors[name]=new Vec(...args))
  named('eyeR',10,0,0);named('eyeL',-10,0,0);named('nose',0,-6.15,13)
  named('chin');named('floor');named('mouth');named('lipR',10.6,-2.65,-2.1);named('lipL',-10.6,-2.65,-2.1)
  named('gillL');named('gillR')
  named('crest',0,10.3,-18)
  function attach(name,geo,material){
    const mesh=new T.Mesh(geo,material)
    mesh.name=name;root.add(mesh)
    mesh.frustumCulled=false
    return mesh
  }
  // u runs around a closed section unless wrap is false. The two UV
  // boundaries share a normal but may later receive different texture values.
  function patch(name,nu,nv,fn,material=gray,flip=false,wrap=true){
    const g=new T.BufferGeometry(),count=(nu+1)*(nv+1)
    const pos=new T.BufferAttribute(new Float32Array(count*3),3)
    const uv=new T.BufferAttribute(new Float32Array(count*2),2)
    const index=new Uint16Array(nu*nv*6), p=new Vec()
    for(let j=0,i=0,k=0;j<=nv;j++)for(let h=0;h<=nu;h++,i++){
      uv.setXY(i,h/nu,j/nv)
      if(h<nu&&j<nv){
        const a=flip?i+1:i+nu+1,b=flip?i+nu+1:i+1
        index[k++]=i;index[k++]=b;index[k++]=a;index[k++]=a;index[k++]=b;index[k++]=i+nu+2
      }
    }
    g.setIndex(new T.BufferAttribute(index,1));g.setAttribute('uv',uv);g.setAttribute('position',pos)
    const mesh=attach(name,g,material)
    g.setAttribute('normal',new T.BufferAttribute(new Float32Array(count*3),3))
    function normals(){
      // Sum area-weighted adjacent triangle normals in place. Reusing the
      // attribute is essential here since every moving silhouette updates.
      const tri=g.index.array,P=pos.array,N=g.attributes.normal.array
      N.fill(0)
      // Grid diagonals share two vertices. Round the first face's sum
      // at the same point as a Float32 store before adding the second.
      // Cut caps use a different index. Recut eyelids start face two at 0.
      if(tri===index&&tri[3]!==0){
        const dx=flip?3*(nu+1):3,dy=flip?3:3*(nu+1)
        for(let row=0;row<nv;row++)for(let a=row*(nu+1)*3;a<row*(nu+1)*3+3*nu;a+=3){
          const b=a+dx,c=a+dy,d=b+dy
          const x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2]
          const u=P[c]-P[a],v=P[c+1]-P[a+1],w=P[c+2]-P[a+2]
          const A=y*w-z*v,B=z*u-x*w,C=x*v-y*u
          N[a]+=A;N[a+1]+=B;N[a+2]+=C
          const h=P[b]-P[c],k=P[b+1]-P[c+1],l=P[b+2]-P[c+2]
          const m=P[d]-P[c],n=P[d+1]-P[c+1],o=P[d+2]-P[c+2]
          const F=k*o-l*n,G=l*m-h*o,H=h*n-k*m
          N[b]=Math.fround(N[b]+A)+F;N[b+1]=Math.fround(N[b+1]+B)+G;N[b+2]=Math.fround(N[b+2]+C)+H
          N[c]=Math.fround(N[c]+A)+F;N[c+1]=Math.fround(N[c+1]+B)+G;N[c+2]=Math.fround(N[c+2]+C)+H
          N[d]+=F;N[d+1]+=G;N[d+2]+=H
        }
      }else for(let j=0;j<tri.length;j+=3){
        const a=3*tri[j],b=3*tri[j+1],c=3*tri[j+2]
        const x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2]
        const u=P[c]-P[a],v=P[c+1]-P[a+1],w=P[c+2]-P[a+2]
        const A=y*w-z*v,B=z*u-x*w,C=x*v-y*u
        N[a]+=A;N[a+1]+=B;N[a+2]+=C
        N[b]+=A;N[b+1]+=B;N[b+2]+=C
        N[c]+=A;N[c+1]+=B;N[c+2]+=C
      }
      for(let i=0;i<N.length;i+=3){
        const x=N[i],y=N[i+1],z=N[i+2],l=1/(sqrt(x*x+y*y+z*z)||1)
        N[i]*=l;N[i+1]*=l;N[i+2]*=l
      }
      g.attributes.normal.needsUpdate=true
      const n=g.attributes.normal
      if(wrap)for(let j=0;j<=nv;j++){
        const a=j*(nu+1),b=a+nu
        p.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize()
        n.setXYZ(a,p.x,p.y,p.z);n.setXYZ(b,p.x,p.y,p.z)
      }
      if(g.userData.cap){
        p.set(0,0,0)
        for(let i=count-nu-1;i<count;i++){p.x+=n.getX(i);p.y+=n.getY(i);p.z+=n.getZ(i)}
        p.normalize()
        for(let i=count-nu-1;i<count;i++)n.setXYZ(i,p.x,p.y,p.z)
      }
      pos.needsUpdate=true
    }
    let fair=null,deferNormals=false
    function update(f,k,b){
      const P=pos.array
      if(fn.fillGrid)fn.fillGrid(P,p,f,k,b)
      else for(let j=0,i=0;j<=nv;j++)for(let h=0;h<=nu;h++,i++){
        fn(p,h/nu,j/nv,f,k,b,i)
        P[3*i]=p.x;P[3*i+1]=p.y;P[3*i+2]=p.z
      }
      if(fair)fair(pos.array)
      if(!deferNormals)normals()
    }
    function animate(articulation=false,postprocess=false){
      deferNormals=articulation===true||postprocess
      pos.setUsage(T.DynamicDrawUsage);g.attributes.normal.setUsage(T.DynamicDrawUsage)
      let prev=NaN,seal=NaN
      systems.push(articulation===true?(f,k,b)=>{if(k===prev&&b===seal)return;prev=k;seal=b;update(f,k,b)}:update)
      return mesh
    }
    // Linear combinations of the two fitted lip states preserve the contact
    // boundaries. Recompute normals against the interpolated volume.
    function jaw(wave=0,extra=false){
      g.userData.cap=true
      const a=pos.array.slice()
      update(0,1,0);const z=pos.array.slice()
      let surge
      if(extra){update(0,1,1);surge=pos.array.slice();for(let i=0;i<surge.length;i++)surge[i]-=z[i]}
      // Soften sculpted pleat tips ahead of playback. Keep the lip ring and
      // bottom keel locked, and use identical coefficients on the poses.
      if(wave){
        const S=new Float32Array(pos.array.length),stride=(nu+1)*3
        for(const Q of [a,z,surge]){
          for(let it=0;it<3;it++){
            S.set(Q)
            for(let j=2;j<nv;j++){
              const l=.133*smooth(.034,.14,j/nv)*smooth(.8,.62,j/nv)
              for(let i=0;i<=nu;i++){
                const q=j*stride+3*i,L=i?q-3:q+stride-6,R=i<nu?q+3:q-stride+6
                for(let d=0;d<3;d++){
                  const t=q+d
                  Q[t]=S[t]*(1-4*l)+l*(S[L+d]+S[R+d]+S[t-stride]+S[t+stride])
                }
              }
            }
          }
        }
      }
      // Cache space only. An exact sub-frame delay is obtained by shifting
      // all the sample times and interpolating over the spatial coordinates.
      const flow=wave?new Float32Array(count*5):null
      const pulse=wave?new Float64Array(36):null
      if(wave)for(let i=0;i<count;i++){
        const u=uv.getX(i),v=uv.getY(i),s=2*u-1,d=abs(s),o=5*i
        const throat=smooth(.032,.26,v)*smooth(.94,.57,v)*smooth(.89,.59,d)
        const folds=smooth(.023,.146,v)*smooth(.82,.48,v)*smooth(.047,.29,d)*smooth(.853,.657,d)
        const crest=.5+.5*cos(tau*(20.6*d+.244*sin(18*d)+.31*sin(7*d)-1.52*v+.23*sin(v*9+.83*d)+.073*sin(PI*s)+.26*sin(PI*v*1.6+d*3)+.076*sin(38*d+v*4)))
        flow[o]=d*20+v*9+1.4*(1+s)
        flow[o+1]=throat*(.43+.57*bell((d-.34)/.25))
        flow[o+2]=folds*(.66+.34*crest)
        flow[o+3]=sin(s*PI)
        flow[o+4]=smooth(.03,.28,v)*smooth(.85,.57,v)*bell((abs(u-.5)-.234)/.129)*(.64+.38*cos(143*u-4.5*v))
      }
      // Closed jaw exposures still carry the live throat wave. Cache only
      // the interpolation underneath it, retaining even the zero signs.
      const closed=wave?a.map((v,i)=>v+0*(z[i]-v)):null
      let old=-1,shift=-1
      systems.push((f,k)=>{
        const e=extra?release(f):0
        if(!wave&&old===k&&shift===e)return
        shift=e
        old=k
        const target=pos.array
        if(closed&&Object.is(k,0))target.set(closed)
        else for(let i=0;i<target.length;i++)target[i]=a[i]+k*(z[i]-a[i])
        if(e)for(let i=0;i<target.length;i++)target[i]+=e*surge[i]
        if(wave){
          const volume=breath(f-4),flex=.88*(k-gape(f-9)),P=pos.array
          for(let i=0;i<pulse.length;i++)pulse[i]=pressure(f-i)
          for(let i=0;i<count;i++){
            const o=i*5,s=flow[o],j=s|0,r=flow[o+3]
            const roll=mix(pulse[j],pulse[j+1],s-j)*flow[o+2]
            const fill=volume*flow[o+1]
            P[3*i]+=r*(.22*fill+.365*roll)
            P[3*i+1]+=flex*flow[o+4]-.45*fill-.46*roll
            P[3*i+2]-=.14*fill+.27*roll
          }
          // Match the coarse ring's straight edges at every in-between point.
          for(let i=3;i<nu*3;i+=6)for(let d=0;d<3;d++)pos.array[i+d]=(pos.array[i+d-3]+pos.array[i+d+3])*.5
        }
        normals()
      })
      return mesh
    }
    update(0,0,0)
    return {mesh,animate,jaw,normals,refine(callback){fair=callback}}
  }
  // The two lips share a horseshoe contact line. The near tip is the folded
  // soft end of the same continuous forehead, free of a separate bill.
  const lipX=10.6,lipZ=15.1
  function edge(p,t,k=0,pressure=k){
    const s=sin(t),c=cos(t),m=max(0,c)
    return p.set(lipX*s*(1+.066*k*m),
      -2.65-3.5*mix(.49*bell(s/.195)+.51*m*m,.58*bell(s/.216)+.31*bell(sq(s/.192))+.11*m*m,pressure)*m*(1-k)+.57*sq(sin(2*t))*m+.78*(pressure-k)*sq(sin(2*t))*m-.78*sq(s)*(1-pressure)*m-.45*(1-pressure)*sq(s)*smooth(-.4,.58,c)-1.02*(1-pressure)*m*bell(s/.206)-9.32*k*pow(m,1.14),
      lipZ*c-2.1-3.6*k*m*m+.47*(1-pressure)*m*m*m)
  }
  function muscle(p,k,strength){
    const z=p.z,y=p.y,s=p.x<0?-1:1
    const path=2.42-.176*z-.032*z*z+.19*k
    const mask=smooth(-10,-2,z)*smooth(13.87,8.1,z)*smooth(2.1,7,abs(p.x))*strength
    if(!mask)return
    const rib=bell((y-path)/1.06)*(.74+.34*bell((z-6)/3))
    const under=bell((y-path+1.3)/.73)*.084
    const lower=bell((y+2.21+.045*z+.014*z*z)/.44)*.37
    p.x+=s*mask*(rib-under+lower)*(1-.35*k*smooth(1,3,z))
    p.z+=mask*.47*(rib+.7*lower)
    p.y+=mask*.23*rib
  }
  function skull(p,u,v,f=0,k=0,cache=false){
    const t=(u-.5)*tau,s=sin(t),c=cos(t),a=PI*.5*v
    edge(p,t,0,k)
    const x=p.x,y=p.y,z=p.z
    const lip=smooth(0,.175,v),slope=smooth(.08,.57,v)
    const shelf=bell((v-.058)/.048)*smooth(0,.037,v)
    const r=cos(a)
    const dome=(3.62-.35*k)*sin(PI*pow(v,1.04-.295*k))*smooth(-.6,.85,c)
    const orbitArc=.018+.319*smooth(.27,1.45,abs(t)), brow=bell((abs(t)-1.04)/.77)*bell((v-orbitArc)/.088)*smooth(0,.06,v)
    p.x=(x+s*(.95*lip+(.26+.23*k)*shelf+.44*brow))*r
    p.z=(z+dome+(.112+.438*k)*c*shelf+.54*brow*c)*r
    p.y=mix(y,-2.65,slope)+sin(a)*(8.45-.48*c*r)+.26*brow
    // Broad facial planes terminate well before the hook.
    const flank=bell((abs(t)-.535)/.242)*sin(PI*v)
    p.z+=.52*flank+.115*sin(14*t+v*3)*sin(PI*v)*smooth(-.2,.8,c)
    p.y+=.28*flank
    const hook=bell(t/.23)*smooth(0,.152,v)*smooth(.4,.174,v)
    p.z+=.72*hook*k
    p.y-=.26*hook*k
    const smile=bell(t/.71)*(1-k)*smooth(0,.108,v)*smooth(.45,.13,v)
    p.z+=.16*smile
    p.y-=.09*smile
    // A continuous rounded knuckle turns back into the roof of the mouth.
    const pad=bell(t/.416)*smooth(.328,.071,v)*k
    p.z=mix(p.z,z+1.86*sin(Math.atan(v/.097))+.45*v,pad)
    p.y=mix(p.y,y+14.3*v*(1-exp(-v/.073)),pad)
    const pocket=bell((p.z-.37)/4.4)*bell((p.y-.14)/2.46)
    p.x*=1-.10*pocket*lip
    p.x*=1-.126*k*bell((abs(t)-.72)/.37)*sin(PI*v)
    if(!cache)muscle(p,k,smooth(0,.055,v))
  }
  const skullMesh=patch('C1.crown.rostrum.cheeks_C3.lip',144,52,(p,u,v,f,k)=>skull(p,u,v,f,k)).jaw()
  // Replace a rectangular block on each flank with one annular lid surface.
  // Its 112 boundary samples land on the same indexed skull perimeter.
  const crown=skullMesh.geometry
  const kept=[]
  for(let j=0;j<52;j++)for(let h=0;h<144;h++){
    if(j>=1&&j<29&&((h>=90&&h<118)||(h>=26&&h<54)))continue
    const o=(j*144+h)*6
    for(let a=0;a<6;a++)kept.push(crown.index.array[o+a])
  }
  crown.setIndex(kept)
  crown.computeVertexNormals()
  skullMesh.userData.ids=['C1.crown','C1.rostrum','C1.cheeks','C3.lip']
  // Roll from the very same seal into the throat. The folds fan out from
  // the chin towards the gill saddle and diminish into a central keel.
  function throat(p,u,v,f,k,pressure){
    const t=tau*(u-.5),s=sin(t),c=cos(t),q=sin(v*PI/2),r=cos(v*PI/2)
    edge(p,t,k)
    const X=p.x,Y=p.y,Z=p.z
    const roll=smooth(0,.103,v), flare=.46*sin(PI*min(1,v*5.2))+.21*roll+.41*bell((v-.052)/.028)*smooth(0,.05,v)
    const tuck=(1-k)*smooth(.01,.104,v)*smooth(.47,.23,v)*bell(t/.61)
    const side=abs(t)/PI,turn=smooth(.11,.64,side)
    const phase=tau*(side*20.6+.244*sin(18*side)+.31*sin(7*side)-1.52*v+.23*sin(v*9+.83*side)+.073*s+.26*sin(PI*v*1.6+side*3)+.12*k*v+.076*sin(38*side+v*4))
    const furrow=pow(.5+.5*cos(phase+.22*sin(phase-.22)),.86)
    const root=smooth(.021,.129,v)*smooth(.82,.44,v)*smooth(.02,.109,side)*smooth(.952,.73,side)
    const folds=(.74+.85*bell((side-.56)/.238))*(.88+.21*sin(47*side+q)+.13*sin(32*side))
    const ridge=root*folds*(furrow-.26)*(.84-.37*smooth(.283,.54,side))
    const tip=root*bell((side-.49)/.248)*bell((q-.63+.14*sin(43*side))/.21)*furrow*(.64+.39*sin(72*side)+.25*sin(127*side))
    const pendant=bell((side-.53)/.27)*root*(1.67+.63*sin(32*side)+.42*sin(49*side+q)+.24*cos(62*side))*bell((q-.59)/.43)*(1-.36*k)
    const body=-9.68-.85*(1-r*(1-turn))-6.15*k*pow(max(0,c*r+.095),1.08)
    const wt=sin(PI*.5*min(1,v*1.58))
    p.x=(X+(flare+ridge*.77+pendant*.15)*s)*r
    p.y=mix(Y,body,wt)-.89*roll*r+.34*tuck-ridge*(.44+.42*q)-pendant-tip
    p.z=(Z+2.1+flare*c-.036*ridge-.31*pendant-.6*tip)*r-2.1-(2.1+1.73*turn)*sin(PI*v)
    p.z+=.09*tuck-.76*flare*c*r*(1-k)*bell(t/.41)
    p.z-=1.84*turn*smooth(0,.18,v)*smooth(.91,.51,v)
    const pull=pressure*pow(max(0,c),1.43)*(1-smooth(.24,.93,v))
    p.y-=5.22*pull
    p.z-=1.101*pull
  }

  const lower=patch('C3.jaw_C4.pleats.lobes',288,44,throat,gray,true).jaw(true,true)
  lower.userData.ids=['C3.jaw','C4.pleats','C4.lobes']
  // Broad tangent across the contact line when closed. Recover independent
  // normals on the separate rolled edges as the mouth parts.
  const rimNormals=new Float32Array(5*145*3)
  const rimGuide=Array.from({length:145},(_,i)=>[0,1].map(k=>{
    const p=new Vec();throat(p,i/144,3/44,0,k,0);return p
  }))
  const D=new Vec(),E=new Vec(),F=new Vec(),G=new Vec()
  let rimPose=-1
  systems.push((f,k)=>{
    const cr=crown.attributes,jw=lower.geometry.attributes
    const strength=.943*(1-smooth(0,.115,k))
    if(rimPose!==k){
      rimPose=k
      rimNormals.set(cr.normal.array.subarray(0,rimNormals.length))
    }
    if(strength===0)return
    for(let col=1;col<144;col++){
      const s=strength*smooth(42,27,abs(72-col))
      if(!s)continue
      D.fromBufferAttribute(cr.position,col+1).sub(G.fromBufferAttribute(cr.position,col-1))
      E.fromBufferAttribute(cr.position,col+3*145).sub(G.lerpVectors(rimGuide[col][0],rimGuide[col][1],k))
      D.cross(E).normalize()
      for(let j=0;j<5;j++){
        const a=col+145*j,b=col*2+289*j,w=s*(1-smooth(0,5,j))
        F.fromArray(rimNormals,3*a).lerp(D,w).normalize()
        cr.normal.setXYZ(a,F.x,F.y,F.z)
        for(let i=b;i<=b+1;i++){
          F.fromBufferAttribute(jw.normal,i).lerp(D,w).normalize()
          jw.normal.setXYZ(i,F.x,F.y,F.z)
        }
      }
    }
    cr.normal.needsUpdate=true
  })
  // Barycentric attachment to the moving shell includes the pressure and
  // traveling muscle waves, even between the authored jaw poses.
  const d1=new Vec(),d2=new Vec()
  function jawSample(p,u,v,attr=lower.geometry.attributes.position){
    const i=Math.floor(288*u),j=Math.floor(44*v),s=u*288-i,t=v*44-j
    const reverse=s+t>1,base=i+j*289+(reverse?290:0),step=reverse?-1:1
    p.fromBufferAttribute(attr,base)
    d1.fromBufferAttribute(attr,base+step).sub(p)
    d2.fromBufferAttribute(attr,base+289*step).sub(p)
    return p.addScaledVector(d1,reverse?1-s:s).addScaledVector(d2,reverse?1-t:t)
  }
  function throatRoot(p,sign,i){
    const v=.441-.066*i, u=.5+sign*(.203+.031*i)
    jawSample(p,u,v)
    p.y+=.52
    return p
  }
  // The loose rear edges of the gill fan turn over the body of the fold.
  // Each bowed margin enters the moving jaw at a different depth and angle.
  const stream=track([[0,.72],[40,.43],[70,.17],[106,1],[119,.947],[191,.012],[237,.12],[288,.82],[313,.91],[360,.72]])
  const tongues=[
    [.339,.033,1.11,.22,-.49],
    [.387,.034,1.42,.43,.66],
    [.429,.030,2.51,.23,-.33],
    [.476,.038,1.65,.19,.76],
    [.514,.035,3.42,.42,-.42],
    [.563,.042,2.36,.54,.66],
    [.624,.039,2.85,.32,.21],
    [.686,.044,1.65,.22,-.51]
  ]
  for(const sign of [-1,1])for(let i=0;i<tongues.length;i++){
    const [base,width,hang,lateral,hook]=tongues[i]
    const strips=22,samples=16
    const center=Array.from({length:strips+1},()=>new Vec())
    const a=new Vec(),b=new Vec(),rootGuide=new Float32Array((samples+1)*(strips+1)*3)
    let flow=0,drift=0
    function guide(f,k){
      const phase=f-base*20-1.4*(1+sign*base)
      const charge=pressure(phase-3.8),wake=pressure(phase-9.3)
      const release=pressure(phase-13.4)
      flow=stream(f-1.2*i+sign*.41)
      drift=.21*(wake-charge)+.19*release-.12*breath(phase-7)
      for(let j=0;j<=strips;j++){
        const t=sin(PI*.5*pow(j/strips,1.42)),u=.5+sign*(base+.032*t+.011*sin(5*t+i))*.5,v=.091+.339*t
        const pt=center[j]
        jawSample(pt,u,v)
        jawSample(a,u-.009,v)
        jawSample(b,u+.009,v)
        pt.multiplyScalar(.34).addScaledVector(a,.33).addScaledVector(b,.33)
        // Root follows the pleat. The unsupported tip rolls outward a few
        // exposures later and continues aft as the fold starts to retract.
        const lower=smooth(.22,1,t),curl=lower*(hook+.38*drift)
        const slip=lower*mix(charge,wake,smooth(.19,.95,t))*(.65+.14*hang)
        const drag=slip+.42*lower*(release-charge)
        pt.x+=sign*(-.94+smooth(.025,.48,t)*(.88+.2*flow)+lower*(lateral+drift-.58*(1-flow)))
        pt.x+=sign*.36*slip
        pt.z-=.71*drag
        pt.y+=.39*(1-t)-.39*slip-lower*(hang*flow+.72*k+.93*flow)
        pt.z+=(-.53-.089*i)*t+curl*1.73+flow*smooth(.665,1,t)*sin(2.16*i+1)*.76
      }
    }
    guide(0,0)
    systems.push(guide)
    const lobeSamples=Array.from({length:(strips+1)*(samples+1)},(_,id)=>{
      const j=Math.floor(id/(samples+1)),u=(id%(samples+1))/samples,v=j/strips
      const t=sin(PI*.5*pow(v,1.42)),c=cos(tau*u),s=sin(tau*u)
      const profile=t===1?0:pow(max(0,sin(PI*pow(t,1.26))),.268)
      const span=width*39*profile*(1.11-.15*t)
      const q=.5+sign*.5*(base+.032*t+.011*sin(5*t+i)-c*span/46),r=.091+.339*t
      const x=Math.floor(q*288),y=Math.floor(r*44),U=288*q-x,V=44*r-y
      const reverse=U+V>1,idx=x+y*289+(reverse?290:0),step=reverse?-1:1
      return {center:center[j],t,c,base:idx*3,left:(idx+step)*3,right:(idx+step*289)*3,u:reverse?1-U:U,v:reverse?1-V:V,
        z:span*c,y:.18*profile*c*(1+hook*t)*smooth(.94,.64,t),
        turn:.42*t+.38*sin(4.3*t+i)*t,curve:s*(.56-.33*t),thick:.2*(1-c*c),rad:sign*profile,
        offset:-.44+smooth(0,.34,t)*.34+profile*(.27*s-.043),fade:1-smooth(.35,.96,t)}
    })
    const rootPose=lower.geometry.attributes.position.array,rootN=lower.geometry.attributes.normal.array
    const lobe={fillGrid(P){
      for(let i=0,o=0;i<lobeSamples.length;i++,o+=3){
        const r=lobeSamples[i],pt=r.center
        let x=pt.x+r.rad*(r.curve+(r.turn+drift*r.t)*r.c+r.thick)
        let y=pt.y+r.y,z=pt.z+r.z
        if(r.t<.96){
          const {base,left,right,u,v}=r
          const px=rootPose[base],py=rootPose[base+1],pz=rootPose[base+2]
          const ax=px+(rootPose[left]-px)*u+(rootPose[right]-px)*v
          const ay=py+(rootPose[left+1]-py)*u+(rootPose[right+1]-py)*v
          const az=pz+(rootPose[left+2]-pz)*u+(rootPose[right+2]-pz)*v
          const nx=rootN[base],ny=rootN[base+1],nz=rootN[base+2]
          const bx=nx+(rootN[left]-nx)*u+(rootN[right]-nx)*v
          const by=ny+(rootN[left+1]-ny)*u+(rootN[right+1]-ny)*v
          const bz=nz+(rootN[left+2]-nz)*u+(rootN[right+2]-nz)*v
          const inv=1/(sqrt(bx*bx+by*by+bz*bz)||1)
          x=mix(x,ax+bx*inv*r.offset,r.fade)
          y=mix(y,ay+by*inv*r.offset,r.fade)
          z=mix(z,az+bz*inv*r.offset,r.fade)
          rootGuide[o]=bx*inv;rootGuide[o+1]=by*inv;rootGuide[o+2]=bz*inv
        }
        P[o]=x;P[o+1]=y;P[o+2]=z
      }
    }}
    const shell=patch('C4.lobes.margin.'+(sign>0?'R':'L')+(i+1),samples,strips,lobe,gray,sign>0)
    const buffer=new Float32Array((samples+1)*(strips+1)*3)
    shell.mesh.geometry.userData.cap=true
    shell.refine(P=>{
      const row=3*(samples+1)
      // Alternate the two buffers. The first and last rows stay fixed.
      let src=P,dst=buffer
      dst.set(src)
      for(let it=0;it<4;it++){
        for(let j=1;j<strips;j++){
          const base=row*j
          for(let o=base+3;o<base+row-3;o++)
            dst[o]=.28*src[o]+.18*(src[o-3]+src[o+3]+src[o-row]+src[o+row])
          for(let o=base;o<base+3;o++){
            const edge=o+row-3
            dst[o]=.28*src[o]+.18*(src[edge-3]+src[o+3]+src[o-row]+src[o+row])
            dst[edge]=.28*src[edge]+.18*(src[edge-3]+src[o+3]+src[edge-row]+src[edge+row])
          }
        }
        const tmp=src;src=dst;dst=tmp
      }
    })
    const blendNormals=Array.from({length:strips+1},(_,j)=>1-smooth(.39,.91,sin(PI*.5*pow(j/strips,1.42))))
    shell.animate()
    systems.push(()=>{
      if(i===4)anchors[sign>0?'gillR':'gillL'].fromBufferAttribute(shell.mesh.geometry.attributes.position,19*17+4)
      const N=shell.mesh.geometry.attributes.normal
      for(let j=1;j<strips*.8;j++)for(let h=0;h<=samples;h++){
        const v=j*(samples+1)+h
        b.fromArray(rootGuide,v*3)
        a.fromBufferAttribute(N,v)
        a.lerp(b,smooth(.01,.59,a.dot(b))*blendNormals[j]).normalize()
        N.setXYZ(v,a.x,a.y,a.z)
      }
    })
  }
  // Inner cheeks bridge upper and lower contact curves all the way to
  // the blind end. The inward turn forms a rounded padded undercut.
  function mouth(p,u,v,f,k,pressure){
    const t=tau*(u-.5),s=sin(t),c=cos(t),m=abs(c),top=c>=0
    edge(p,top?t:Math.atan2(s,m),top?0:k,k)
    const x=p.x,y=p.y,z=p.z
    const b=v*v*(2-v), curl=1-exp(-16*v)
    const rise=sin(PI*v)
    p.x=x*(1-.16*curl)*(1-b)
    p.y=mix(y,-3.46-k*.92,b)+c*(.42*curl*(1-b)+rise*1.76)
    p.z=mix(z,-7.65,b)-.98*m*curl*(1-b)-rise*.96
    p.y+=.68*rise*c*bell(m/.21)/sqrt(c*c+.0035)
    if(top)p.y-=.88*rise*s*s*smooth(0,.25,m)+.34*k*bell(t/.43)*smooth(0,.034,v)*bell(v/.071)
    else {const pull=pressure*pow(m,1.43)*pow(1-b,1.83);p.y+=1.22*rise*k*m-5.22*pull;p.z-=1.101*pull}
    // Round out the terminal vault and meet the posterior pole tangentially.
    const w=smooth(.23,.88,v),r=cos(v*PI*.5)
    p.x=mix(p.x,8.98*s*r,w)
    p.y=mix(p.y,-3.46-.92*k+c*r*(3.06+1.61*k),w)
    p.z=mix(p.z,-7.65+(5.55+13.5*m)*r*r,w)
  }
  const inside=patch('C3.lining.vault.commissures',144,30,mouth,[gray,lining,depth],true).jaw(0,true)
  const ig=inside.geometry
  ig.addGroup(0,144*6*2,0);ig.addGroup(144*6*2,144*6*5,1);ig.addGroup(144*6*7,144*6*23,2)

  let roofPose=-1,roofShift=-1
  const roofNormals=new Float32Array(145*3)
  systems.push((f,k)=>{
    const shift=release(f)
    if(k===roofPose&&shift===roofShift)return
    const a=ig.attributes.normal,b=crown.attributes.normal
    if(k!==roofPose)roofNormals.set(b.array.subarray(0,roofNormals.length))
    roofPose=k;roofShift=shift
    const pressure=smooth(.005,.29,k)
    if(!pressure)return
    for(let i=39;i<106;i++){
      const w=pressure*smooth(34,12,abs(72-i))
      D.fromBufferAttribute(a,i)
      E.fromArray(roofNormals,3*i)
      F.copy(D).add(E).normalize()
      D.lerp(F,w).normalize();E.lerp(F,w).normalize()
      a.setXYZ(i,D.x,D.y,D.z);b.setXYZ(i,E.x,E.y,E.z)
    }
    a.needsUpdate=true;b.needsUpdate=true
  })
  // Rotated orbital coordinates. The lid contact ring is a geodesic on
  // the globe. Concentric tissue bands build the crease, rolls and brow.
  const globeSample=new Float64Array(113*41*3)
  // Keep each strip's shared aperture terms separate from the geodesic
  // coefficients. Both eyes sample the same continuous globe coordinates.
  const orbitalRows=Array.from({length:41},(_,j)=>{
    const v=j/40,flare=sin(PI*sat((v-.11)/.89))
    return {a:.32*v,radius:eyeSize+.025+.162*bell((v-.072)/.047)+.43*v,atten:1-smooth(0,.027,v),
      near:1-smooth(.45,.98,v),blend:mix(smooth(.13,1,v),v,.59),flare,
      limit:eyeSize+.004+.142*smooth(0,.12,v),outer:smooth(.68,1,v),forward:smooth(.45,.97,v)}
  })
  const orbitCols=Array.from({length:113},(_,i)=>{
    const H=i<=14?14:i<=42?28-i:i<=70?-14:i<=98?i-84:14
    const W=i<=14?i:i<=42?14:i<=70?56-i:i<=98?-14:i-112
    const rad=sqrt(H*H+W*W),h=H/rad,w=W/rad,upper=smooth(-.34,.31,w)
    return {H,W,h,w,upper,h4:sq(sq(h)),height:w*(.556+.087*upper),thin:1-.51*h*h,
      rise:.09*(1-h*h),lateral:.49+.15*h+.19*w,tip:max(0,-h),
      brow:1.18+.25*w,front:smooth(0,-.68,h),factor:smooth(0,.055,(15+W)/52)}
  })
  // Per sample: swell, band, lift, arc, hood, crease and muscle strength.
  const lidData=new Float64Array(113*41*7)
  for(let j=0,o=0;j<=40;j++)for(const col of orbitCols){
    const v=j/40,{h,w,upper,factor}=col,{flare,outer}=orbitalRows[j]
    const rail=upper*(.69+.56*w)*bell((v-.307)/.139)
    const rolls=(1-upper)*(.212*bell((v-.192)/.041)+.26*bell((v-.344)/.05)+.34*bell((v-.54)/.085))
    lidData[o++]=w*(.79*smooth(0,.52,v)+.27*v)
    lidData[o++]=smooth(0,.025,v)*(rail+rolls)
    lidData[o++]=.32*flare*max(0,-h)
    lidData[o++]=flare*(.29*upper+.193+.18*h)
    lidData[o++]=smooth(.018,.47,v)*smooth(.993,.59,v)*smooth(.0,-.82,h)
    lidData[o++]=.051*smooth(-.05,-.72,w)*smooth(.36,.67,v)*smooth(.92,.70,v)
    lidData[o++]=smooth(.09,.32,v)*mix(1,factor,outer)
  }
  for(const sign of [1,-1]){
    const side=sign>0?'R':'L'
    const ball=attach('C2.eyeballs.'+side,new T.SphereGeometry(eyeSize,64,42),eyeMat)
    ball.position.copy(anchors['eye'+side])
    ball.scale.set(.717,.676,1)
    // Turn the inner sphere first, then apply the stationary corneal scale.
    // This steers every pigment landmark together with no change to the
    // ellipsoid against which the lids were fitted.
    const axis=(sign>0?new Vec(.808,-.029,.588):new Vec(-.885,-.018,.465)).normalize()
    // A simple value change on the neutral sphere exposes the direction of
    // attention in clay reviews. The mapped surface uses its own iris chart.
    eyeMat.vertexColors=true
    eyeMat.color.setHex(0x758490)
    const gp=ball.geometry.attributes.position,marker=new T.BufferAttribute(new Float32Array(3*gp.count),3)
    const point=new Vec()
    for(let i=0;i<gp.count;i++){
      const alignment=point.fromBufferAttribute(gp,i).normalize().dot(axis)
      const value=.112+.46*smooth(.58,.79,alignment)+.39*bell((alignment-.82)/.092)-.55*smooth(.902,.957,alignment)
      marker.setXYZ(i,value,value,value)
    }
    ball.geometry.setAttribute('color',marker)
    const look=new Vec(),rotation=new T.Quaternion(),turn=new T.Matrix4()
    ball.matrixAutoUpdate=false
    systems.push(f=>{
      const az=(sign>0?rightFocus:leftFocus)(f)*PI/180
      const tilt=elevation(f+(sign>0?.63:-.73))*PI/180
      look.set(sign*cos(az)*cos(tilt),sin(tilt),sin(az)*cos(tilt))
      rotation.setFromUnitVectors(axis,look)
      ball.updateMatrix()
      ball.matrix.multiply(turn.makeRotationFromQuaternion(rotation))
    })
    const cs=.912,sn=sqrt(1-cs*cs)
    const skin=new Vec(),rest=new Vec()
    const zone=orbitCols.map(({H,W,factor})=>{
      const cu=.5+sign*(32+H)/144,cv=(15+W)/52
      function sample(k,cache){
        const p=new Vec();skull(p,cu,cv,0,k,cache);return p
      }
      const ramp=[]
      if(H<0)for(let j=18;j<=40;j++){
        const q=.5+sign*(32+H*j/40)/144,r=(15+W*j/40)/52
        const x=new Vec(),y=new Vec()
        skull(x,q,r,0,0)
        skull(y,q,r,0,1)
        ramp[j]={x,y}
      }
      return {near:new Vec(),far:new Vec(),delta:new Vec(),factor,off:sample(0,true),on:sample(1,true),rest:sample(0,false),open:sample(1,false),ramp}
    })
    for(let i=0;i<=112;i++){
      const zoneI=zone[i]
      zoneI.front=new Vec();zoneI.back=new Vec()
      let sum=0
      for(let j=-11;j<=11;j++){
        const q=zone[(i+j+112)%112],w=bell(j/6.4)
        zoneI.front.addScaledVector(q.off,w)
        zoneI.back.addScaledVector(q.on,w)
        sum+=w
      }
      zoneI.front.divideScalar(sum);zoneI.back.divideScalar(sum)
    }
    const orbit={fillGrid(P,p,f,k,b){
      const nx=.953-.482*k,nz=sqrt(1-nx*nx)
      const wrap=1-smooth(0,.69,k),angle=1.205-.099*(1-k)
      for(const z of zone){
        z.near.lerpVectors(z.off,z.on,k)
        z.far.lerpVectors(z.front,z.back,k)
        z.delta.lerpVectors(z.rest,z.open,k)
        skin.copy(z.near);muscle(skin,k,z.factor)
        z.delta.sub(skin)
      }
      for(let j=0,o=0,i=0;j<=40;j++){
        const row=orbitalRows[j],radius=row.radius-.035*(1-b)*row.atten,R=row.limit
        const flare=sign*row.flare
        for(let c=0;c<113;c++,o+=7,i+=3){
          const h=orbitCols[c],z=zone[c]
          if(sign>0){
            const a=angle*h.h*(1+row.a*(1-.96*b*h.h4))
            const openness=h.height*(1-b)*h.thin-h.rise+lidData[o]
            const ca=cos(openness)
            const n=cos(a)*ca*radius+lidData[o+1]
            const x=sin(a)*ca*radius,y=sin(openness)*radius,d=x*cs-y*sn
            globeSample[i]=10+.717*(n*nx+d*nz)
            globeSample[i+1]=.676*(y*cs+x*sn);globeSample[i+2]=n*nz-d*nx
          }
          const x=mix(sign*globeSample[i],mix(z.near.x,z.far.x,row.near),row.blend)
          const y=mix(globeSample[i+1],mix(z.near.y,z.far.y,row.near),row.blend)
          const depth=mix(globeSample[i+2],mix(z.near.z,z.far.z,row.near),row.blend)
          const hood=lidData[o+4]*wrap
          const px=x+flare*(h.lateral-k*h.tip*.75)+sign*hood*h.brow
          const py=y+lidData[o+3]-lidData[o+5]
          const pz=depth+lidData[o+2]+.21*hood
          const sqD=sq((abs(px)-10)/.717)+sq(py/.676)+sq(pz)
          if(sqD<R*R){
            const expand=R/sqrt(sqD)
            p.set(sign*10+(px-sign*10)*expand,py*expand,pz*expand)
          }else p.set(px,py,pz)
          if(lidData[o+6])muscle(p,k,lidData[o+6])
          if(row.outer)p.addScaledVector(z.delta,row.outer)
          if(j>=18&&h.h<0){
            const ramp=z.ramp[j],fit=rest.lerpVectors(ramp.x,ramp.y,k)
            const margin=sq((abs(fit.x)-10)/.717)+sq(fit.y/.676)+sq(fit.z)
            p.lerp(fit,row.forward*smooth(12.6,19,margin)*h.front*(.84-.53*k))
          }
          P[i]=p.x;P[i+1]=p.y;P[i+2]=p.z
        }
      }
    }}
    const shellPatch=patch('C2.sockets.lids.orbitalRails.'+side,112,40,orbit,[crease,gray],sign>0)
    const lid=shellPatch.animate(true)
    // Turn the first diagonal away from the compressed outer canthus.
    lid.geometry.index.array.set(sign>0?[0,114,1,0,113,114]:[0,1,114,0,114,113])
    lid.geometry.addGroup(0,672,0);lid.geometry.addGroup(672,672*39,1)
    const shell=lid.geometry, positions=shell.attributes.position, scratch=new Float32Array(positions.array.length)
    // Diffuse only the broad transition, keeping the rolled contact bands,
    // the crown seam, and every measured anchor fixed.
    let oldB=-1,oldK=-1
    systems.push((f,k,b)=>{
      if(oldB===b&&oldK===k)return
      oldB=b;oldK=k
      // Even pass count leaves the final positions in the GPU attribute.
      let d=positions.array,out=scratch
      out.set(d)
      for(let it=0;it<16;it++){
        for(let j=7;j<40;j++){
          const l=.202*smooth(6,17,j),w=1-4*l,base=339*j
          for(let a=base+3;a<base+336;a+=3){
            out[a]=d[a]*w+l*(d[a-3]+d[a+3]+d[a+339]+d[a-339])
            out[a+1]=d[a+1]*w+l*(d[a-2]+d[a+4]+d[a+340]+d[a-338])
            out[a+2]=d[a+2]*w+l*(d[a-1]+d[a+5]+d[a+341]+d[a-337])
          }
          for(let a=base;a<base+3;a++){
            const t=d[a]*w+l*(d[a+333]+d[a+3]+d[a+339]+d[a-339])
            out[a]=t;out[a+336]=t
          }
        }
        const swap=out;out=d;d=swap
      }
      shellPatch.normals()
      const n=crown.attributes.normal, sideNormals=lid.geometry.attributes.normal
      for(let j=0;j<=40;j++){
        const a=j*113,c=a+112
        skin.fromBufferAttribute(sideNormals,a).add(rest.fromBufferAttribute(sideNormals,c)).normalize()
        sideNormals.setXYZ(a,skin.x,skin.y,skin.z);sideNormals.setXYZ(c,skin.x,skin.y,skin.z)
      }
      for(let aIdx=0;aIdx<=112;aIdx++){
        const {H,W}=orbitCols[aIdx]
        const a=72+sign*(32+H)+145*(15+W),i=113*40+aIdx
        positions.copyAt(i,crown.attributes.position,a)
        skin.fromBufferAttribute(n,a)
        for(let j=0;j<=5;j++){
          const r=i-113*j
          rest.fromBufferAttribute(sideNormals,r).lerp(skin,1-smooth(0,6,j)).normalize()
          sideNormals.setXYZ(r,rest.x,rest.y,rest.z)
        }
      }
    })
  }
  // A collapsed pole needs only one triangle in its last UV cell.
  for(const {geometry:g,name} of root.children){
    if(!g.userData.cap)continue
    const inner=name.includes('margin')
    const stride=inner?16:g===lower.geometry?288:144
    const a=g.index.array,idx=[]
    for(let i=0;i<a.length;i+=3){
      if((inner&&i<stride*6&&i%6===0)||(i>=a.length-stride*6&&i%6===3))continue
      idx.push(a[i],a[i+1],a[i+2])
    }
    g.setIndex(idx)
    if(g.groups.length)g.groups.at(-1).count-=stride*3
  }
  buildAppendages({patch,systems,root,anchors,gray,attach,mat,throatRoot})
  let last=-1
  function pose(frame){
    const f=((frame%360)+360)%360
    if(f===last)return
    last=f
    const k=gape(f),b=blink(f)
    for(const op of systems)op(f,k,b)
    jawSample(anchors.chin,.5,.16)
    edge(anchors.nose,0,0,k)
    jawSample(anchors.floor,.5,0)
    anchors.lipR.fromBufferAttribute(crown.attributes.position,108)
    anchors.lipL.fromBufferAttribute(crown.attributes.position,36)
    anchors.mouth.set(0,-4.4-2.2*k-2.23*release(f),8.1)
  }
  pose(0)
  return {root,anchors,pose}
}
