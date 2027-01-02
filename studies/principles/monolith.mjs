// Local coordinates are in the same units as the portal and mirror camera.
const origin = [-1.04, 0, 1.63]
const reach = Math.hypot(origin[0], origin[2])
const speed = 3.8
const knee = .29
const collar = [0, .791, .09]
const head = [0, .849, 0]
const feet = [.057, -.057].map(x => [x, 0, .04])

// Keep the source pose and the two water centers in the same coordinate system.
export const traveler = {origin, feet, collar, head, knee}

// The same joint locators feed the mesh and the analytical lake shader.
export const landmarks = `
vec3 traveler(){return vec3(${origin.join(',')});}
uniform vec3 plantedBoots[2];
uniform vec3 scarfRoot;
vec3 boot(int index){return plantedBoots[index];}
vec3 collar(){return vec3(${collar.join(',')});}
vec3 headCenter(){return vec3(${head.join(',')});}
vec3 bodyPivot(){return vec3(0.,${knee},0.);}
`

export function sampleMonolith({time, steering = .5, energy = .65, age = 10}) {
  const elapsed = Math.max(0, age)
  const active = age >= 0 ? 1 : 0
  const pulse = active * Math.exp(-elapsed * 2.6)
  const front = elapsed * speed
  const crest = active * Math.exp(-elapsed * 1.12)
  const delay = Math.max(0, elapsed - reach / speed)
  const gust = delay * 13 * Math.exp(1 - 13 * delay)
  const wind = (.32 + steering * 1.1) * (.83 + .24 * Math.sin(time * 1.16) + .13 * Math.cos(time * 2.64))
  const lean = .084 * (wind - .55) + .019 * Math.sin(time * 1.9) - .086 * gust
  const retreat = .023 * Math.sin(time * 1.17) + .063 * gust
  const rotation = [Math.sin(lean), Math.cos(lean), Math.sin(retreat), Math.cos(retreat)]
  // Derive the shader transform from the same pose used by the probes.
  const frame = []
  for (const axis of [[1, knee, 0], [0, knee + 1, 0], [0, knee, 1]]) {
    const [x, y, z] = posePoint(axis, rotation)
    frame.push(x, y - knee, z)
  }
  return {
    wave: [front, crest, pulse, gust],
    fabric: [wind + .31 * gust, .6 + energy + pulse, wind],
    frame,
    bootPoints: feet.flat(),
    scarfRoot: posePoint(collar, rotation)
  }
}

// Seed each stone by instance, independently of camera and playback.
export function monolithMaterials() {
  const values = new Float32Array(33 * 4)
  for (let i = 0; i < 33; i++) {
    const oxide = (i * .61803398875 + .173) % 1
    const wear = (i * .41421356237 + .391) % 1
    const runoff = (i * .73205080757 + .257) % 1
    values.set([.71 + .44 * oxide, .64 + .38 * wear, .72 + .48 * runoff, i / 33], i * 4)
  }
  return values
}

// The crown, shoulders and scarf share this rigid frame. Boot endpoints
// are anchored beneath it, with the leg segments spanning the transition.
export function posePoint(point, rotation) {
  const [x, h, z] = point
  const [s, c, tiltS, tiltC] = rotation
  const y = h - knee
  const lateral = x * c + y * s
  const lifted = y * c - x * s
  return [lateral, knee + lifted * tiltC - z * tiltS, lifted * tiltS + z * tiltC]
}

export function applyMonolith(gl, uniforms, state, materials) {
  const {wave, fabric, frame, bootPoints, scarfRoot} = state
  if (uniforms.waveState) gl.uniform4fv(uniforms.waveState, wave)
  if (uniforms.fabricState) gl.uniform3fv(uniforms.fabricState, fabric)
  if (uniforms.bodyRotation) gl.uniformMatrix3fv(uniforms.bodyRotation, false, frame)
  if (uniforms['plantedBoots[0]']) gl.uniform3fv(uniforms['plantedBoots[0]'], bootPoints)
  if (uniforms.scarfRoot) gl.uniform3fv(uniforms.scarfRoot, scarfRoot)
  if (uniforms['keystoneWear[0]']) gl.uniform4fv(uniforms['keystoneWear[0]'], materials)
}
