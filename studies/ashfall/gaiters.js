import {add,sub,mul,unit,cross} from './rig.js?v=2'

// All dimensions here are millimetres relative to the relevant joint.
// Angles run from the front seam to the outside of the leg on either side.
export function gaiters({tri,quad,box,cylinder,loft,rest},side){
  const thigh='thigh'+side, shin='shin'+side, ankle='ankle'+side
  const mm=p=>mul(p,.001)
  const point=(angle,y,w,d,z=0)=>[
    side*w*Math.sin(angle), y, z-d*Math.cos(angle)
  ]
  const ring=(bone,rows,material,n=20)=>loft(rows.map(([y,w,d,z=0])=>[
    ...add(rest[bone],mm([0,y,z])),w*.001,d*.001,bone
  ]),material,n)

  // Curved shells are cut from successive elliptical sections. Each edge
  // has a return under the plate for grazing views.
  function panel(bone,rows,material,steps,depth=7){
    const grid=rows.map(([y,w,d,start,end,z=0,scallop=0])=>{
      return Array.from({length:steps+1},(_,i)=>{
        const u=i/steps, a=start+(end-start)*u
        return point(a,y+scallop*(2*u-1)**2,w,d,z)
      })
    })
    const last=rows.length-1
    const normal=(j,i)=>{
      const across=sub(grid[j][Math.min(i+1,steps)],grid[j][Math.max(i-1,0)])
      const along=sub(grid[Math.min(j+1,last)][i],grid[Math.max(j-1,0)][i])
      return unit(mul(cross(along,across),side))
    }
    const surface=grid.map((row,j)=>row.map((p,i)=>({
      p:mm(p),n:normal(j,i)
    })))
    const face=(a,b,c)=>tri(bone,a.p,b.p,c.p,material,a.n,b.n,c.n)
    for(let j=0;j<last;j++){
      for(let i=0;i<steps;i++){
        const a=surface[j][i],b=surface[j][i+1]
        const c=surface[j+1][i+1],d=surface[j+1][i]
        face(a,d,b)
        face(b,d,c)
      }
    }
    const edge=(a,b)=>{
      const inner=v=>sub(v.p,mul(v.n,depth*.001))
      const n=unit(mul(cross(sub(b.p,a.p),a.n),-side))
      quad(bone,a.p,b.p,inner(b),inner(a),depth>3?'graphite':material,n)
    }
    for(let i=0;i<steps;i++){
      edge(surface[0][i],surface[0][i+1])
      edge(surface[last][i+1],surface[last][i])
    }
    for(let j=0;j<last;j++){
      edge(surface[j+1][0],surface[j][0])
      edge(surface[j][steps],surface[j+1][steps])
    }
  }

  function rivet(bone,angle,y,w,d,z=0){
    const p=mm(point(angle,y,w,d,z))
    const axis=unit([side*Math.sin(angle)/w,0,-Math.cos(angle)/d])
    cylinder(bone,sub(p,mul(axis,.002)),add(p,mul(axis,.002)),.006,.005,'graphite',8)
    cylinder(bone,add(p,mul(axis,.002)),add(p,mul(axis,.003)),.003,.003,'steel',8)
  }

  // Webbing under the thigh plates. The opposite thigh carries
  // the adjustment hardware on the exposed face of the straps.
  for(const [y,w,d] of [[154,121,136],[239,116,134]]){
    ring(thigh,[[y-17,w-5,d-5],[y-14,w,d],[y+14,w,d],[y+17,w-5,d-5]],'rubber')
    ring(thigh,[[y-10,w+1,d+1],[y+10,w+1,d+1]],'strap')
  }
  if(side===1){
    panel(thigh,[
      [77,124,142,.64,1.85,0,9],[91,130,148,.45,2.04],
      [122,131,144,.19,2.11],[183,127,143,.08,2.11],
      [250,121,138,.09,2.03],[301,116,128,.16,1.91],
      [319,111,121,.31,1.7,0,-8]
    ],'ivory',16,13)
    panel(thigh,[
      [123,131,146,-.29,.10,0,10],[142,129,145,-.45,.03],
      [252,121,138,-.46,.04],[301,115,126,-.30,.12,0,-9]
    ],'cream',5)
    // A pair of inset seams brackets the field replaceable cassette.
    for(const [a,b] of [[.45,.48],[1.75,1.78]]){
      panel(thigh,[
        [94,131,149,a,b],[122,132,145,a,b],[183,128,144,a,b],
        [250,122,139,a,b],[297,118,130,a,b]
      ],'strap',1,2)
    }
    panel(thigh,[
      [110,132,146,.96,1.52,0,6],[122,135,148,.89,1.59],
      [195,131,148,.89,1.59],[228,127,144,.96,1.52,0,-6]
    ],'graphite',7)
    panel(thigh,[
      [118,135,149,.97,1.51,0,5],[126,138,152,.95,1.53],
      [192,134,151,.95,1.53],[218,131,148,1,1.48,0,-6]
    ],'cream',7)
    panel(thigh,[[174,136,153,.96,1.52],[181,136,153,.96,1.52]],'strap',7)
    for(const a of [.58,1.67]){
      rivet(thigh,a,115,132,146)
      rivet(thigh,a,280,119,133)
    }
  }else{
    panel(thigh,[
      [111,123,137,.81,2.16,0,14],[141,126,141,.58,2.25],
      [191,122,139,.38,2.2],[245,118,134,.28,2.05],
      [297,112,124,.25,1.9,0,-12]
    ],'cream',14,12)
    panel(thigh,[
      [127,125,140,-.32,.41,0,12],[185,124,140,-.31,.31],
      [226,119,134,-.25,.23,0,-8]
    ],'ivory',7)
    for(const [y,w,d] of [[154,130,144],[239,122,138]]){
      panel(thigh,[[y-17,w,d,-.3,1.77],[y+17,w,d,-.3,1.77]],'graphite',14,9)
      panel(thigh,[[y-10,w+1,d+1,-.3,1.77],[y+10,w+1,d+1,-.3,1.77]],'strap',14,2)
      box(thigh,mm(point(.78,y,w+3,d+3)),[.047,.039,.012],'steel',.004,[0,.78,0])
      box(thigh,mm(point(.78,y,w+10,d+10)),[.033,.024,.006],'black',.002,[0,.78,0])
      box(thigh,mm(point(.78,y,w+14,d+14)),[.008,.025,.004],'silver',.001,[0,.78,0])
    }
  }

  // A flexible gusset is backed by a floating kneecap. The hinge pins
  // sit on the shin axis while the upper cuff stops short of the pivot.
  ring(thigh,[
    [326,102,110],[339,114,124],[349,109,118],
    [358,112,122],[370,107,116],[377,103,111]
  ],'graphite')
  ring(shin,[
    [-47,101,110],[-34,111,121],[-27,109,116],[-15,113,124],
    [2,116,125],[22,111,122],[35,110,119],[47,99,111]
  ],'rubber')
  panel(shin,[
    [-78,88,111,-.57,.57,0,12],[-52,110,135,-.89,.89],
    [-10,114,147,-1.06,1.06],[32,111,144,-1.03,1.03],
    [77,93,123,-.74,.74,0,-10]
  ],'graphite',14,14)
  panel(shin,[
    [-63,98,131,-.49,.49,0,13],[-39,113,146,-.79,.79],
    [-5,118,157,-.88,.88],[34,113,149,-.83,.83],
    [62,103,133,-.49,.49,0,-13]
  ],'ivory',14,8)
  for(const sign of [-1,1]){
    rivet(shin,sign*.6,-24,117,153)
    cylinder(shin,[sign*.088,0,0],[sign*.111,0,0],.044,.037,'graphite',14)
    cylinder(shin,[sign*.11,0,0],[sign*.116,0,0],.029,.027,'steel',14)
    cylinder(shin,[sign*.115,0,0],[sign*.121,0,0],.015,.014,'rubber',10)
  }

  // Calf webbing and moulded shin guard, with an offset ridge and
  // relief cuts at the instep. The shin stays clear of the ankle pivot.
  for(const [y,w,d] of [[142,102,114],[293,93,101]]){
    ring(shin,[[y-16,w-5,d-6],[y-13,w,d],[y+13,w,d],[y+16,w-5,d-6]],'strap')
    box(shin,[0,y*.001,(d+3)*.001],[.067,.032,.014],'steel',.005)
    box(shin,[0,y*.001,(d+11)*.001],[.043,.016,.006],'black',.002)
  }
  panel(shin,[
    [103,97,110,2.71,3.57,0,14],[122,100,114,2.46,3.82],
    [185,99,112,2.48,3.80],[255,93,105,2.61,3.67],
    [305,89,99,2.68,3.6,0,-12]
  ],'graphite',10,10)
  panel(shin,[
    [169,100,114,2.79,3.49,0,10],[186,101,116,2.69,3.59],
    [230,97,112,2.69,3.59],[262,95,109,2.82,3.46,0,-9]
  ],'cream',8,5)
  panel(shin,[
    [72,97,116,-.89,1.14,0,13],[102,107,125,-1.04,1.36],
    [164,106,124,-1.01,1.35],[236,99,114,-.93,1.22],
    [301,97,107,-.87,1.24],[335,91,100,-.61,1,0,-18]
  ],'cream',16,14)
  panel(shin,[
    [89,100,124,-.60,.58,0,9],[115,109,132,-.69,.7],
    [168,108,131,-.64,.66],[235,101,121,-.55,.55],
    [304,96,113,-.47,.48],[325,94,108,-.32,.35,0,-8]
  ],'ivory',10)
  panel(shin,[
    [115,108,127,.8,1.18],[164,107,126,.8,1.18],
    [233,101,116,.76,1.1],[274,98,111,.73,1.06]
  ],side===1?'red':'steel',4,3)
  for(const a of [-.7,.68])rivet(shin,a,288,97,111)
  for(const a of [-.4,.4]){
    panel(shin,[
      [119,111,134,a-.035,a+.035],[168,110,133,a-.035,a+.035],
      [235,103,123,a-.03,a+.03],[299,98,115,a-.025,a+.025]
    ],'cream',2,2)
  }
  ring(shin,[
    [336,83,89],[347,89,95],[360,89,95],[372,84,89],
    [383,87,92],[394,81,85]
  ],'rubber')
  ring(ankle,[[-53,79,86],[-42,87,93],[-22,87,93],[-14,82,90]],'graphite')
  ring(ankle,[[-37,88,94],[-26,88,94]],'steel')

  // The boot last widens over the ball of the foot and narrows at
  // the arch. Separate layers of leather, rand and outsole follow it.
  const last=[
    [0,-231],[43,-225],[72,-208],[88,-176],[91,-136],
    [87,-97],[78,-54],[79,-14],[84,34],[78,74],
    [62,94],[34,104],[0,107]
  ]
  const outline=[...last,...last.slice(1,-1).reverse().map(([x,z])=>[-x,z])]
  function boot(rows,materials){
    const sections=rows.map(([y,width,length,offset])=>outline.map(([x,z])=>{
      const flare=1+.04*side*x/90
      return mm([width*x,y,z*length*flare+offset])
    }))
    const n=outline.length
    for(let j=0;j<sections.length-1;j++){
      const top=sections[j],bottom=sections[j+1]
      const normal=i=>{
        const across=sub(top[(i+1)%n],top[(i+n-1)%n])
        return unit(cross(sub(bottom[i],top[i]),across))
      }
      for(let i=0;i<n;i++){
        const next=(i+1)%n,p=normal(i),q=normal(next)
        tri(ankle,top[i],bottom[i],top[next],materials[j],p,p,q)
        tri(ankle,top[next],bottom[i],bottom[next],materials[j],q,p,q)
      }
    }
    for(const j of [0,sections.length-1]){
      const row=sections[j],nrm=[0,j===0?-1:1,0]
      const center=mm([0,rows[j][0],rows[j][3]-45*rows[j][2]])
      for(let i=0;i<n;i++){
        tri(ankle,center,row[i],row[(i+1)%n],materials[Math.max(j-1,0)],nrm,nrm,nrm)
      }
    }
  }
  boot([
    [-28,.87,.54,21],[-6,.94,.62,19],[12,.97,.81,13],
    [24,.99,.96,4],[38,1,1,0],[55,1.01,1,0],[67,1.02,1,0]
  ],['graphite','rubber','graphite','graphite','strap','rubber'])
  boot([
    [64,1.02,1,0],[68,1.06,1.03,1],[76,1.06,1.03,1],
    [80,1.04,1.02,1],[94,1.06,1.03,1],[98,1.05,1.02,1]
  ],['rubber','steel','graphite','rubber','black'])

  // The toe cap and heel counter follow the tapered upper. Each section
  // traces the last around the centreline of the toe or heel.
  function counter(rows,material,heel=false){
    const profile=heel?last.slice().reverse():last
    const sections=rows.map(([y,width,length,offset,extent])=>{
      return Array.from({length:11},(_,i)=>{
        const t=(i-5)*extent/5
        const k=Math.floor(Math.abs(t)),f=Math.abs(t)-k
        const [x,z]=profile[k].map((v,j)=>v*(1-f)+profile[k+1][j]*f)
        const signedX=width*x*Math.sign(t)*(heel?-1:1)
        return mm([signedX,y,length*z*(1+.04*side*signedX/90)+offset])
      })
    })
    function normal(j,i){
      const row=sections[j]
      const across=sub(row[Math.min(i+1,10)],row[Math.max(i-1,0)])
      const along=sub(sections[Math.min(j+1,sections.length-1)][i],sections[Math.max(j-1,0)][i])
      return unit(cross(along,across))
    }
    for(let j=1;j<sections.length;j++){
      for(let i=0;i<10;i++){
        const a=sections[j-1][i],b=sections[j-1][i+1]
        const c=sections[j][i+1],d=sections[j][i]
        const na=normal(j-1,i),nb=normal(j-1,i+1),nc=normal(j,i+1),nd=normal(j,i)
        tri(ankle,a,d,b,material,na,nd,nb)
        tri(ankle,b,d,c,material,nb,nd,nc)
      }
    }
  }
  counter([
    [15,.97,.86,9,2],[24,1.03,.99,4,3],[37,1.05,1.02,0,4],
    [55,1.06,1.02,0,4],[65,1.06,1.02,0,4]
  ],'cream')
  counter([
    [22,1.01,.96,8,2],[35,1.03,1.02,4,4],
    [55,1.04,1.02,4,4],[65,1.05,1.02,4,4]
  ],'steel',true)
  for(const [y,z,w] of [[-20,-86,135],[-9,-112,148],[3,-138,157]]){
    box(ankle,mm([0,y,z]),mm([w,12,22]),'rubber',.005,[-.47,0,side*.045])
  }
  for(const sign of [-1,1]){
    const x=sign*.079
    cylinder(ankle,[x,-.003,.007],[x*1.12,-.003,.007],.032,.027,'graphite',12)
    cylinder(ankle,[x*1.12,-.003,.007],[x*1.17,-.003,.007],.021,.018,'steel',12)
  }
  box(ankle,[0,.045,.112],[.082,.017,.009],'orange',.003)
  // The cleats stop precisely at y=113, the tracked sole plane.
  for(const [z,w] of [[-206,108],[-169,158],[-132,166],[-95,153],[-56,140],[17,143],[53,149],[88,100]]){
    for(const sign of [-1,1]){
      box(ankle,mm([sign*w*.25,105,z]),mm([w*.46,16,24]),'black',.003,[0,sign*.16,0])
    }
  }
}
