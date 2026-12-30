// node tools/redline-foley.mjs [output.wav | --check]
// Original procedural Foley for the directed camera. No samples from the film.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {redlineDynamics,redlineMotion,redlineRig,axleToWorld,carToWorld} from '../redline-motion.js'

const rate=32000, count=481333, hz=240, tau=2*Math.PI
const overlap=1600, length=count+overlap
const {sin,cos,abs,hypot,max,min,sqrt}=Math
const clamp=x=>min(1,max(0,x))
const mix=(a,b,f)=>a+(b-a)*f
const {radius,halfTrack,rearHalfTrack=halfTrack,halfBase}=redlineRig
let seed=419
function noise(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/2147483648-1
}
function lowpass(frequency){
  const decay=1-Math.exp(-tau*frequency/rate)
  let value=0
  return input=>value+=decay*(input-value)
}
function band(lower,upper){
  const low=lowpass(lower),high=lowpass(upper)
  return input=>high(input)-low(input)
}
function oscillator(){
  let phase=0
  return frequency=>{
    phase=(phase+frequency/rate)%1
    return tau*phase
  }
}

// Relative motion of the mic and each source. The camera follows the car,
// so pitch depends on range rate rather than absolute road speed.
function position(pose,point,transform=axleToWorld){
  const [x,y,z]=transform(pose,point).map((v,i)=>v-pose.camera[i])
  const distance=hypot(x,y,z)
  const pan=(x*cos(pose.pan)-z*sin(pose.pan))/distance
  return {distance,pan,level:(6.5/distance)**.78}
}
const contactPoints=[1,-1,1,-1].map((side,i)=>[side*(i<2?halfTrack:rearHalfTrack),0,i<2?halfBase:-halfBase])
// Rosso exhaust sockets relative to the sprung body pivot at 0.4 m.
const exhaustPoints=[[.35,.349,-2.156],[-.35,.349,-2.156]]
const controls=[]
for(let k=0;k<=Math.ceil(length*hz/rate);k++){
  const time=k/hz
  const pose=redlineMotion(time)
  const {tires,forward,side,fan}=redlineDynamics(time)
  const [pitch,roll,heave]=pose.suspension
  const outlets=exhaustPoints.map(point=>position(pose,point,carToWorld))
  const center=position(pose,[0,.42,0])
  const sources=contactPoints.map(p=>position(pose,p))
  const previous=controls[k-1]
  const doppler=(current,prior)=>343/(343+hz*(current.distance-prior.distance))
  const wheels=tires.map((wheel,i)=>{
    const {load,slip,scrub,tread,torque}=wheel
    const slide=hypot(slip,scrub)
    const [x,,z]=contactPoints[i]
    const stroke=heave+roll*x-pitch*z
    const source=sources[i],last=previous?.wheels[i]
    const velocity=last?(stroke-last.stroke)*hz:0
    return {...source,stroke,velocity,damper:last?abs(velocity-last.velocity)*hz:0,
      doppler:last?doppler(source,last):1,
      scrub:sqrt(clamp(slide*load/56000)),speed:abs(tread),
      braking:clamp(-torque*Math.sign(tread)/750)*clamp(abs(tread)/3),
      rotation:abs(tread)/(radius*tau)}
  })
  const driven=tires.slice(2)
  const shaft=driven.reduce((sum,tire)=>sum+abs(tire.tread),0)/(2*radius*tau)
  const torque=driven.reduce((sum,tire)=>sum+max(0,tire.torque),0)
  const speed=hypot(forward,side)
  const rush=previous?abs(center.distance-previous.center.distance)*hz:0
  controls.push({wheels,outlets,center,
    enginePitch:previous?doppler(outlets[0],previous.outlets[0]):1,
    air:clamp((speed+.38*rush)/7),suction:fan?.command||0,
    exhaust:clamp(torque/2100),shaft,lamps:pose.lamp})
}

// Independent tread, rubber and brake voices prevent the two sides
// from phasing together as the load moves across an axle.
function tireVoice(index){
  const tread=oscillator(),rubber=oscillator(),brake=oscillator()
  const spray=band(1250,9400),grit=band(170,1750),squeal=band(670,3100)
  const flutter=lowpass(28),mount=band(39,178)
  const damp=lowpass(14),load=lowpass(26)
  const strut=oscillator()
  let water=0
  return (a,b,f)=>{
    const speed=mix(a.speed,b.speed,f),rotation=mix(a.rotation,b.rotation,f)
    const pitch=mix(a.doppler,b.doppler,f)
    const drag=load(mix(a.scrub,b.scrub,f))
    const grip=clamp(drag*1.65)
    const roll=clamp(speed/12)
    const pulse=tread(rotation*pitch)
    const gritNoise=grit(noise())
    const whine=rubber((760+index*41+speed*9+160*drag+390*flutter(noise()))*pitch)
    const chirp=sin(whine+.59*gritNoise)+.26*sin(2*whine+.4*sin(pulse*7))
    const skid=drag*(.094*chirp*grip+.29*squeal(noise())+.19*gritNoise)
    // Short irregular water impacts on the wheel liner over a sheet of hiss.
    if(noise()>1-(.001+.012*roll))water=.4+.6*noise()
    water*=.986
    const wet=roll*(.096+.13*water)*spray(noise())
    const road=roll*(.08*gritNoise+.027*sin(32*pulse+.21*sin(6*pulse)))
    const pad=mix(a.braking,b.braking,f)
    const squeak=pad*.039*sin(brake((1420+index*56+rotation*18)*pitch))
    const kick=damp(clamp(mix(a.damper,b.damper,f)*.52))
    const suspension=kick*(.22*mount(noise())+.063*sin(strut(82+index*8+27*kick)))
    return 1.16*skid+1.55*wet+road+1.3*squeak+suspension
  }
}

const wheels=contactPoints.map((_,i)=>tireVoice(i))
const crank=oscillator(),chatter=oscillator()
const ignition=lowpass(14),load=lowpass(10),flutter=lowpass(25)
const intake=band(160,1300),exhaust=band(58,510),air=band(105,1700)
const relay=band(550,4400),duct=band(450,2900)
const rain=[band(1800,10500),band(1800,10500)]
const drizzle=[band(370,4200),band(370,4200)]
const output=[new Float64Array(length),new Float64Array(length)]
let relayDecay=0
for(let i=0;i<length;i++){
  const tick=i*hz/rate,k=Math.floor(tick),f=tick-k
  const a=controls[k],b=controls[k+1]
  const direct=(sample,source,next)=>{
    const pan=mix(source.pan,next.pan,f)
    const volume=sample*mix(source.level,next.level,f)
    output[0][i]+=volume*(1-.83*pan)
    output[1][i]+=volume*(1+.83*pan)
  }
  for(let j=0;j<4;j++){
    const source=a.wheels[j],next=b.wheels[j]
    direct(wheels[j](source,next,f),source,next)
  }
  const throttle=load(mix(a.exhaust,b.exhaust,f))
  const shaft=mix(a.shaft,b.shaft,f)
  // An eight-cylinder engine with a slipping clutch at launch. The
  // effective overall ratio and firing order are sound-design assumptions.
  const rpm=ignition(max(1030+throttle*2250,shaft*60*9.4))
  const pitch=mix(a.enginePitch,b.enginePitch,f)
  const phase=crank(pitch*(rpm/120+flutter(noise())*4))
  const pulse=sin(phase*8+.18*sin(phase*3))
  const exhaustNote=.46*sin(phase*2)+.29*sin(phase*4)+.62*pulse
    +.34*sin(phase*16)+.17*sin(phase*24)+.11*sin(phase*32)+.08*sin(phase*40)
  const fuel=.68+.18*sin(phase*3)+.12*sin(phase*5)
  const engine=(.067+.139*throttle)*fuel*(exhaustNote+.88*exhaust(noise()))
  // Alternate pressure pulses between banks through the twin outlets.
  for(let j=0;j<2;j++){
    const bank=(j===0?1:-1)*.12*(.3+throttle)*sin(phase*4+.24*sin(phase))
    direct(.5*engine+bank,a.outlets[j],b.outlets[j])
  }
  direct((.04+.21*throttle)*intake(noise())*(1+.38*pulse),a.center,b.center)
  const speed=mix(a.air,b.air,f)
  const wind=speed*.34*air(noise())+mix(a.suction,b.suction,f)*.14*duct(noise())
  direct(wind,a.center,b.center)
  // Contactors engage at light-up and release when the lamps extinguish.
  if(k>0&&Math.floor((i-1)*hz/rate)!==k&&
      (a.lamps>.04)!==(controls[k-1].lamps>.04))relayDecay=1
  relayDecay*=.996
  const click=relayDecay*(.26*relay(noise())+.16*sin(chatter(880+relayDecay*1030)))
  for(let c=0;c<2;c++){
    const rainHit=noise()>.998?noise():0
    output[c][i]+=click+.056*rain[c](noise())+.13*drizzle[c](noise()+rainHit*20)
  }
}

// Reflections from the wet road, garage and open apron. A short circular
// overlap joins the steady idle and rain through the final held frame.
for(let c=0;c<2;c++){
  const channel=output[c],filtered=lowpass(3300),dc=lowpass(28)
  const dry=channel.slice()
  for(let i=0;i<length;i++){
    const reflection=.17*(dry[i-497-c*37]||0)+.13*(dry[i-1173+c*97]||0)
    const room=.23*(dry[i-2161-c*113]||0)
    const signal=channel[i]+filtered(reflection+room)
    channel[i]=Math.tanh(1.5*(signal-dc(signal)))
  }
  for(let i=0;i<overlap;i++){
    const fade=.5-.5*cos(Math.PI*i/overlap)
    channel[i]=mix(channel[count+i],channel[i],fade)
  }
}

const wav=Buffer.alloc(44+count*4)
wav.write('RIFF',0)
wav.writeUInt32LE(wav.length-8,4)
wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16)
wav.writeUInt16LE(1,20)
wav.writeUInt16LE(2,22)
wav.writeUInt32LE(rate,24)
wav.writeUInt32LE(rate*4,28)
wav.writeUInt16LE(4,32)
wav.writeUInt16LE(16,34)
wav.write('data',36)
wav.writeUInt32LE(count*4,40)
for(let i=0;i<count;i++){
  for(let c=0;c<2;c++)wav.writeInt16LE(Math.round(output[c][i]*22000),44+4*i+2*c)
}
const target=new URL('../redline.wav',import.meta.url)
if(process.argv[2]==='--check'){
  assert.ok(readFileSync(target).equals(wav),'Redline Foley is stale. Re-render and update the playback PCM hash.')
}else{
  writeFileSync(process.argv[2]||target,wav)
}
console.log(createHash('sha256').update(wav.subarray(44)).digest('hex'))
