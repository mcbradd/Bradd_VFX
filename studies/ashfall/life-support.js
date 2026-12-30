// Hard-shell equipment in the two local bind frames. Y points down.
// The shell is continuous below its seals, so wide orbits never expose
// the inside of the visor or the back of the removable panels.
const pi = Math.PI
const sides = [-1, 1]
const mix = (a, b, t) => a + (b - a) * t
const unit = v => {
  const length = Math.hypot(...v)
  return v.map(x => x / length)
}

function helmet(m) {
  const bone = 'head'
  const box = (c, size, mat, bevel, rotation) => m.box(bone, c, size, mat, bevel, rotation)
  const cylinder = (a, b, ra, rb, mat, n = 16) => m.cylinder(bone, a, b, ra, rb, mat, n)
  const ring = (c, axis, r, tube, mat, n = 24) => m.torus(bone, c, axis, r, tube, mat, n, 6)
  const radii = [.157, .158, .166]
  const sample = (a, lat, offset) => {
    const c = Math.cos(lat)
    const direction = [Math.sin(a) * c, Math.sin(lat), -Math.cos(a) * c]
    const normal = unit(direction.map((v, i) => v / radii[i]))
    const pos = direction.map((v, i) => v * radii[i] + normal[i] * offset)
    return {pos, normal}
  }

  // Sweep a patch between two curves of latitude. The offset is measured
  // normal to the glazing, keeping the bead thickness uniform at the temples.
  function panel(a0, a1, top, bottom, offset, mat, cols, rows = 1) {
    const row = j => Array.from({length: cols + 1}, (_, i) => {
      const angle = mix(a0, a1, i / cols)
      return sample(angle, mix(top(angle), bottom(angle), j / rows), offset)
    })
    const triangle = (a, b, c) =>
      m.tri(bone, a.pos, b.pos, c.pos, mat, a.normal, b.normal, c.normal)
    let upper = row(0)
    for (let j = 1; j <= rows; j++) {
      const lower = row(j)
      for (let i = 0; i < cols; i++) {
        triangle(upper[i], lower[i], upper[i + 1])
        triangle(lower[i], lower[i + 1], upper[i + 1])
      }
      upper = lower
    }
  }

  const edge = 1.19
  const brow = a => -.73 + .33 * (a / edge) ** 2
  const chin = a => .74 - .48 * (a / edge) ** 2
  const band = (a0, a1, line, low, high, offset, color, cols) =>
    panel(a0, a1, a => line(a) + low, a => line(a) + high, offset, color, cols)
  const lat = v => () => v
  const seal = (line, upper, lower, mat, outer) => {
    // The bevel rolls into the dark shell rather than ending on an open rim.
    const rim = i => {
      const angle = mix(-edge,edge,i/24)
      return [sample(angle,line(angle),upper).pos, sample(angle,line(angle),lower).pos]
    }
    let last = rim(0)
    for (let i=1; i<=24; i++) {
      const next = rim(i)
      if (outer) {
        m.tri(bone,last[0],last[1],next[0],mat)
        m.tri(bone,next[0],last[1],next[1],mat)
      } else {
        m.tri(bone,last[0],next[0],last[1],mat)
        m.tri(bone,next[0],next[1],last[1],mat)
      }
      last = next
    }
  }
  m.ellipsoid(bone, [0,0,0], radii, 'graphite', [0,0,0], 56, 30)
  panel(-edge, edge, brow, chin, .002, 'visor', 48, 26)

  // The tinted bubble sits inside a rubber gasket. A stepped lower ledge
  // follows the chin contour and supports the cheek plates.
  band(-edge, edge, brow, -.065, .026, .006, 'rubber', 24)
  band(-edge, edge, brow, -.025, -.01, .007, 'steel', 24)
  band(-edge, edge, chin, -.021, .18, .005, 'rubber', 24)
  band(-edge, edge, chin, .02, .141, .008, 'ivory', 24)
  band(-edge, edge, chin, .14, .161, .007, 'steel', 24)
  band(-edge, edge, chin, -.013, .009, .007, 'graphite', 24)
  band(-edge, edge, chin, .18, .29, .001, 'black', 24)
  seal(a => brow(a)+.026, .006, .001, 'rubber', true)
  seal(a => chin(a)-.021, .005, .001, 'rubber')
  seal(a => chin(a)+.02, .008, .004, 'steel')
  seal(a => chin(a)+.141, .008, .004, 'steel', true)
  // The arc around the rear is interrupted at the hinge covers.
  panel(edge, 2*pi-edge, lat(-.55), lat(.66), .003, 'cream', 28, 10)
  panel(edge, 2*pi-edge, lat(.61), lat(.75), .005, 'rubber', 28, 2)
  panel(edge, 2*pi-edge, lat(.75), lat(.97), .002, 'graphite', 28, 2)
  panel(edge, 2*pi-edge, lat(-1.54), lat(-.56), .004, 'ivory', 28, 8)
  panel(-edge, edge, lat(-1.54), a => brow(a) - .065, .004, 'ivory', 24, 6)
  band(edge, 2*pi-edge, lat(-.56), -.028, .049, .006, 'graphite', 28)
  band(edge, 2*pi-edge, lat(-.56), -.094, -.051, .006, 'cream', 28)
  band(edge, 2*pi-edge, lat(.29), -.02, .02, .005, 'steel', 28)
  band(edge, 2*pi-edge, lat(.33), -.02, .01, .005, 'ivory', 28)

  // Close the pole and bridge the panel seams in the crown.
  m.ellipsoid(bone,[0,-.149,0],[.042,.013,.044],'ivory',[0,0,0],20,8)
  // Across the crown, a dark latch runs between the orange registration bands.
  for (const side of sides) {
    const range = (start, end) => side === 1 ? [start, end] : [-end, -start]
    const [a, b] = range(.59, 1.06)
    band(a,b,brow,-.44,-.095,.006,'graphite',8)
    band(a+.025,b-.025,brow,-.423,-.115,.0075,'red',8)
    for (const split of [.48,1.12,1.92,2.57]) {
      const [u,v] = range(split-.01,split+.01)
      const bottom = split < edge ? t => brow(t)-.065 : lat(-.57)
      panel(u,v,lat(-1.34),bottom,.006,'graphite',1,6)
    }
    const [u,v] = range(edge-.034, edge+.035)
    panel(u,v,lat(-.59),lat(.29),.006,'rubber',2,8)
    const [x,z] = range(.73,1.14)
    band(x,z,chin,-.08,.074,.008,'cream',6)
    band(x,z,chin,.091,.126,.009,'graphite',6)
    const [j,k] = range(.5,.64)
    band(j,k,chin,.021,.148,.009,'steel',3)
    band(j+.015,k-.015,chin,.045,.12,.0095,'rubber',3)
    // Fasteners are normal to the curved face, not parallel to the sight line.
    for (const [angle, height] of [[.46,-.16],[1.1,-.083],[.83,.042],[.32,.1]]) {
      const a = side*angle
      const y = height < 0 ? brow(a)+height : chin(a)+height
      cylinder(sample(a,y,.004).pos,sample(a,y,.009).pos,.0035,.003,'steel',8)
    }
    for (let i=0; i<4; i++) {
      const [a,b] = range(1.51+i*.05,1.54+i*.05)
      panel(a,b,lat(-.88),lat(-.708),.006,'graphite',1,2)
    }
    // A raised eyebrow shield and the ear can share a hinge, but the seals
    // are independent. The smaller socket behind it takes the breather tube.
    const pod = x => [side*x,.012,-.016]
    const axis = [side,0,0]
    cylinder(pod(.129),pod(.165),.074,.071,'rubber',24)
    cylinder(pod(.159),pod(.173),.067,.061,'cream',24)
    cylinder(pod(.171),pod(.177),.057,.054,'graphite',24)
    ring(pod(.176),axis,.049,.005,'orange')
    ring(pod(.179),axis,.039,.003,'steel')
    cylinder(pod(.176),pod(.181),.038,.032,'black',24)
    cylinder(pod(.18),pod(.184),.025,.021,'steel',20)
    cylinder(pod(.183),pod(.186),.016,.014,'ivory',16)
    for (let i=0; i<6; i++) {
      const t = i*pi/3
      const at = x => [side*x,.012+.029*Math.cos(t),-.016+.029*Math.sin(t)]
      cylinder(at(.18),at(.182),.002,.0018,'silver',6)
    }
    box([side*.124,-.042,.075],[.041,.047,.058],'steel',.007,[.06,side*.49,0])
    box([side*.125,-.049,.082],[.043,.026,.047],'ivory',.005,[.06,side*.49,0])
    const socket = z => [side*.143,.044,z]
    cylinder(socket(.052),socket(.086),.022,.021,'graphite')
    cylinder(socket(.08),socket(.101),.019,.016,'steel')
    cylinder(socket(.10),socket(.112),.015,.013,'rubber')
    ring(socket(.103),[0,0,1],.014,.002,'brass',16)
  }

  // Form a rolled cowling over each hinge. Small lapped plates bridge
  // the brow, the visor bead and the split occipital casing.
  for(const side of sides){
    const range=(l,r)=>side>0?[l,r]:[-r,-l]
    const arch=a=>-.53-.11*Math.cos(4.5*(Math.abs(a)-1.58))
    for(const [lo,hi,l,r,d,mat] of [
      [1.09,2.40,-.13,.04,.008,'rubber'],[1.11,2.37,-.105,.014,.010,'ivory'],
      [1.14,2.33,-.05,-.028,.011,'cream'],[2.39,2.69,-.19,.025,.007,'steel']
    ])band(...range(lo,hi),arch,l,r,d,mat,16)
    for(const a of [1.18,1.92,2.26]){
      const y=arch(a)-.049
      const p=d=>sample(side*a,y,d).pos
      cylinder(p(.009),p(.012),.0045,.004,'black',10)
      cylinder(p(.012),p(.0135),.003,.0027,'silver',6)
    }
    for(let j=0;j<6;j++){
      panel(...range(2.42,2.81),lat(-.34+j*.048),lat(-.319+j*.048),.006,'rubber',5)
    }
    for(const split of [2.36,2.875]){
      panel(...range(split-.01,split+.01),lat(-.53),lat(.59),.005,'graphite',1,9)
    }
    for(let i=0;i<5;i++)panel(...range(.18+.042*i,.202+.042*i),lat(-1.16),lat(-1.035),.005,'graphite',1,3)
    const s=side
    const at=(l,a,r)=>[s*l,.012+Math.cos(a)*r,-.016+Math.sin(a)*r]
    for(let i=0;i<24;i++){
      const a=2*pi*i/24
      cylinder(at(.179,a,.043),at(.181,a,.043),.0017,.0013,'black',6)
    }
    for(const a of [-.16,.19]){
      const p=d=>sample(s*2.7,a,d).pos
      cylinder(p(.002),p(.005),.0036,.003,'black',8)
      cylinder(p(.005),p(.006),.002,.0018,'silver',6)
    }
    for(const a of [.38,.73,1.07]){
      const p=d=>sample(s*a,chin(a)+.076,d).pos
      cylinder(p(.008),p(.010),.003,.0028,'black',8)
    }
  }
  panel(pi-.23,pi+.23,lat(-.35),lat(-.072),.006,'graphite',7,4)
  panel(pi-.195,pi+.195,lat(-.316),lat(-.119),.007,'steel',7,3)
  panel(pi-.143,pi+.143,lat(-.27),lat(-.185),.008,'black',6,2)
  panel(pi-.123,pi-.022,lat(-.257),lat(-.196),.009,'amber',4,2)
  // Forehead and chin latches bridge the split faceplate.
  box([0,-.136,-.084],[.057,.016,.056],'graphite',.005,[.95,0,0])
  box([0,-.139,-.083],[.04,.014,.038],'steel',.004,[.95,0,0])
  box([0,.119,-.117],[.061,.022,.026],'steel',.004,[-.77,0,0])
  box([0,.121,-.126],[.044,.012,.009],'graphite',.002,[-.77,0,0])
  for (let i=-2; i<=2; i++) {
    box([i*.008,.12,-.131],[.004,.008,.004],'silver',0,[-.77,0,0])
  }
  ring([0,.117,0],[0,1,0],.104,.007,'rubber',32)
  cylinder([0,.112,0],[0,.151,0],.103,.087,'graphite',32)
  ring([0,.148,0],[0,1,0],.086,.006,'steel',32)
}

function pack(m) {
  const bone = 'chest'
  const box = (c, size, color, bevel = 0, rotation) => m.box(bone,c,size,color,bevel,rotation)
  const cyl = (a,b,ra,rb,color,n=16) => m.cylinder(bone,a,b,ra,rb,color,n)
  const ring = (c,axis,r,tube,color,n=20) => m.torus(bone,c,axis,r,tube,color,n,6)

  // Recessed pressure canisters sit inside a continuous frame. Inset
  // cover plates leave room for the release handles and the manifold.
  box([0,.159,.18],[.29,.525,.131],'graphite',.032)
  box([0,.16,.249],[.303,.52,.162],'cream',.042)
  // Exposed regulator heads and pressure relief pins.
  for (const side of sides) {
    const valve = y => [side*.058,y,.274]
    cyl(valve(-.094),valve(-.114),.024,.023,'graphite')
    cyl(valve(-.112),valve(-.121),.018,.016,'brass')
    cyl(valve(-.121),valve(-.125),.013,.011,'steel',12)
    box([side*.058,-.124,.274],[.022,.003,.005],'black')
  }
  box([0,.156,.32],[.27,.425,.028],'rubber',.014)
  box([0,.155,.337],[.246,.405,.022],'ivory',.01)
  box([0,.145,.35],[.195,.325,.013],'graphite',.006)
  box([0,.145,.357],[.179,.309,.009],'steel',.004)
  box([0,-.09,.24],[.233,.042,.141],'graphite',.013)
  box([0,-.104,.24],[.155,.031,.111],'steel',.009)
  box([0,.4,.242],[.241,.078,.147],'graphite',.022)
  box([0,.429,.245],[.195,.034,.115],'rubber',.011)
  for(const side of sides) {
    const x = side*.065
    const tank = y => [x,y,.25]
    cyl(tank(-.074),tank(.379),.06,.06,'steel',20)
    cyl(tank(-.095),tank(-.07),.037,.059,'brass')
    cyl(tank(.375),tank(.409),.057,.033,'steel')
    // Side rails engage the belt and support the protective corner guards.
    box([side*.127,.168,.176],[.028,.499,.056],'rubber',.009)
    box([side*.14,.183,.241],[.037,.407,.112],'ivory',.014)
    box([side*.156,.196,.226],[.009,.168,.041],'rubber',.004)
    cyl([side*.156,.126,.226],[side*.156,.265,.226],.012,.012,'steel',12)
    for(const y of [.128,.257]) {
      box([side*.157,y,.226],[.019,.019,.044],'graphite',.004)
    }
    box([side*.129,.338,.239],[.045,.084,.122],'cream',.009)
    box([side*.139,.39,.231],[.032,.052,.117],'steel',.01)
    box([side*.139,-.06,.238],[.034,.07,.107],'cream',.01)
    box([side*.132,.23,.29],[.039,.153,.034],'ivory',.007)
    box([side*.145,.19,.306],[.023,.052,.01],'graphite',.003)
    box([side*.145,.188,.311],[.015,.032,.004],'steel',.001)
    box([side*.145,.19,.314],[.009,.011,.003],'amber',0)
    for (const y of [.11,.28,.32]) {
      box([side*.154,y,.23],[.011,.011,.13],'graphite',.003)
      box([side*.159,y,.23],[.003,.006,.122],'steel',0)
    }
    // Filter inlets on both faces. Rear-facing vanes and a recessed
    // central bore are visible when the viewer circles the performer.
    const port = x => [side*x,.001,.25]
    const axis = [side,0,0]
    cyl(port(.123),port(.155),.072,.068,'rubber',24)
    cyl(port(.151),port(.163),.064,.061,'steel',24)
    cyl(port(.159),port(.164),.053,.052,'black',24)
    ring(port(.163),axis,.057,.003,'graphite',24)
    ring(port(.164),axis,.041,.0035,'steel',24)
    cyl(port(.163),port(.166),.032,.029,'graphite',20)
    ring(port(.166),axis,.025,.003,'brass',20)
    cyl(port(.165),port(.168),.018,.017,'black',16)
    cyl(port(.168),port(.169),.011,.011,'rubber',12)
    for(let i=0; i<6; i++) {
      const angle = i*pi/3
      const screw = x => [side*x,.001+.047*Math.cos(angle),.25+.047*Math.sin(angle)]
      cyl(screw(.163),screw(.166),.003,.0025,'silver',6)
    }
    const hose = y => [side*.114,y,.206]
    cyl(hose(-.08),hose(-.108),.021,.021,'graphite')
    cyl(hose(-.103),hose(-.118),.019,.017,'brass')
    cyl(hose(-.117),hose(-.129),.014,.013,'rubber')
    ring(hose(-.116),[0,1,0],.016,.003,'steel',16)
    // Back pressure line and its clamps.
    const line = y => [side*.111,y,.352]
    cyl(line(.012),line(.308),.007,.007,'rubber',10)
    for(const y of [.022,.155,.29]) {
      box([side*.111,y,.351],[.027,.018,.023],'steel',.003)
    }
    const knob = z => [side*.054,-.061,z]
    cyl(knob(.303),knob(.339),.028,.026,'rubber')
    cyl(knob(.334),knob(.349),.022,.022,'steel')
    cyl(knob(.347),knob(.358),.019,.017,side<0?'orange':'graphite')
    box([side*.054,-.061,.359],[.025,.005,.004],'ivory',0)
  }
  for (let i=0; i<12; i++) {
    const y = .016+i*.023
    box([0,y,.359],[.145,.011,.014],'graphite',.002)
    box([0,y-.003,.365],[.14,.003,.005],'silver',0)
  }
  for(const side of sides) {
    // Upright ties between the service panel and the lower frame.
    const x = side*.096
    box([x,.346,.325],[.02,.114,.023],'strap',.004)
    box([x,.377,.339],[.027,.034,.014],'steel',.003)
    box([x,.378,.346],[.016,.019,.005],'graphite')
  }
  box([0,.33,.344],[.132,.043,.017],'graphite',.005)
  box([0,.33,.354],[.116,.027,.004],'cream',.001)
  box([-.032,.33,.357],[.039,.017,.003],'orange',0)
  for (let i=0; i<4; i++) {
    box([.005+i*.011,.33,.357],[.005,.017,.003],'black',0)
  }
}

export function lifeSupport(m) {
  helmet(m)
  pack(m)
}
