import {redlineDynamics, redlineMotion, redlineRig, axleToWorld} from '../../../studies/redline-motion.js'
import {
  contactMark, filmActivity, filmClock, filmLifetime, filmStamp,
  surfaceReturn, sprayGain, stampGLSL, filmGLSL, sprayGLSL
} from '../../../studies/principles/redline.mjs'
import {createTireSweep} from '../../../studies/redline-mud.js'
import {fxLayers} from '../../../studies/redline-fx.js'
import {readFileSync} from 'node:fs'

// Inspect submitted shader sources and the actual uploaded 240 Hz marks.
// The mock records WebGL calls without allocating a context or a texture.
function inspectStamps() {
  let marks
  const gl = {
    createTexture(){}, createFramebuffer(){}, createVertexArray(){}, createBuffer(){},
    bindVertexArray(){}, bindBuffer(){}, enableVertexAttribArray(){},
    vertexAttribPointer(){}, vertexAttribDivisor(){}, activeTexture(){},
    bindTexture(){}, texStorage2D(){}, texParameteri(){}, bindFramebuffer(){},
    framebufferTexture2D(){},
    bufferData(_, data){ if(data.length > 8) marks = data }
  }
  const batch = {add(vertex, fragment) {
    if(!vertex.includes('contactState=state') || !fragment.includes(stampGLSL))
      throw new Error('Wet contact stamp disconnected')
    return {}
  }}
  createTireSweep(gl, batch).prepare()
  return marks
}

function checkWiring() {
  const road = readFileSync(new URL('../../../studies/redline.js', import.meta.url), 'utf8')
  if(!road.includes('+filmGLSL+') || !road.includes('tireSurface(contactField,shotTime,amount,grain)') ||
     !road.includes('liquid*transmission*returnFilm.x') || !filmGLSL.includes('stamped.g'))
    throw new Error('Missing wet road or reflected light response')
  const gl = {
    createTexture(){}, createFramebuffer(){}, bindTexture(){}, texParameteri(){},
    texImage2D(){}, bindFramebuffer(){}, framebufferTexture2D(){}, drawBuffers(){}, readBuffer(){}
  }
  const layers = fxLayers(gl, '', '', [], {})
  const rain = layers.find(layer => layer.vertex?.includes('uniform int source;'))
  if(!rain?.vertex.includes(sprayGLSL) ||
     !rain.vertex.includes('sprayGain(contactActivity(age,wheel),rain)') ||
     !rain.vertex.includes('sqrt(sat(rain/.65))*transfer'))
    throw new Error('Spray is no longer linked to tread activity')
}

function sample(time, wheel) {
  const pose = redlineMotion(time)
  const tire = redlineDynamics(time).tires[wheel]
  const mark = contactMark(pose, tire, wheel, redlineRig)
  const encoded = (x, z) => filmStamp(mark, x, z).map(value => Math.round(255*value)/255)
  const center = encoded(0, 0)
  const edge = encoded(.90, 0)
  const gain = (stamp, grain=0, amount=.65) => surfaceReturn(stamp, time, amount, grain)
  return {
    loaded: Math.max(0, (center[1]*filmClock-time)/filmLifetime),
    outside: encoded(1.4, 0)[1],
    recovery: Math.abs(surfaceReturn(edge, time+1, .65, .25)-1),
    center: gain(center), edge: gain(edge), dry: gain(edge, 0, 0),
    grain: gain(edge, .4)-gain(edge, -.4),
    spray: sprayGain(filmActivity(tire), .65)
  }
}

export function measure() {
  checkWiring()
  const stamps = inspectStamps()
  let hubError=0, steeringError=0, maxSpray=0, pressureError=0
  for(let tick=0; tick<=15*240; tick+=3){
    const time = tick/240
    const pose = redlineMotion(time)
    const {tires} = redlineDynamics(time)
    for(let wheel=0; wheel<4; wheel++){
      const mark = stamps.subarray((tick*4+wheel)*6,(tick*4+wheel+1)*6)
      const front = wheel<2
      const lateral = (wheel%2 ? -1 : 1)*(front ? redlineRig.halfTrack : redlineRig.rearHalfTrack)
      const [x,,z] = axleToWorld(pose,[lateral,0,front ? redlineRig.halfBase : -redlineRig.halfBase])
      const steer = pose.yaw+(front ? pose.wheelSteer[wheel] : 0)
      hubError=Math.max(hubError, Math.hypot(x-mark[0],z-mark[1]))
      steeringError=Math.max(steeringError, Math.abs(Math.sin(steer)*mark[2]+Math.cos(steer)*mark[3]))
      maxSpray=Math.max(maxSpray, sprayGain(mark[5], 1))
      if(Math.abs(mark[5]-filmActivity(tires[wheel]))>1e-6)
        throw new Error('Uploaded wet impulse disagrees with the tire dynamics')
      for(const [u,v] of [[0,0],[.45,.2],[.82,0],[.71,.54],[1,0],[1.35,.14]]){
        const original = Math.min(1,Math.max(0,(u**4+v**4-.34)/.66))
        const expected = 1-original*original*(3-2*original)
        pressureError=Math.max(pressureError,Math.abs(filmStamp(mark,u,v)[0]-expected))
      }
    }
  }
  const still = sample(0,2)
  const front = sample(1.5,0)
  const rear = sample(1.5,2)
  const drift = sample(11.5,2)
  sample(14.5,2)
  const replay = sample(11.5,2)
  return {
    water: {
      loaded_film: rear.loaded, resting_film: still.loaded,
      recovered_film: rear.recovery, outside_film: rear.outside
    },
    contact: {
      hub_error_m: hubError, steering_error_rad: steeringError,
      loaded_front_rear_gap: rear.loaded-front.loaded
    },
    lighting: {shoulder_to_center: rear.edge/rear.center, dry_gain_error: Math.abs(rear.dry-1)},
    effects: {
      spray_contrast: rear.spray-front.spray, max_spray_gain: maxSpray,
      seek_error: Math.max(...Object.keys(drift).map(key=>Math.abs(drift[key]-replay[key])))
    },
    detail: {grain_contrast: rear.grain, pressure_error: pressureError}
  }
}
