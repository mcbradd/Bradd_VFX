import { installWheelFinish, scanLighting } from '../../../studies/principles/eskate.mjs'

// Exercise the attributes that reach the renderer from the two wheel profiles.
class Attribute {
  constructor(array, size) {
    this.array = array
    this.count = array.length / size
  }
  getX(i) { return this.array[3*i] }
  getY(i) { return this.array[3*i+1] }
  getZ(i) { return this.array[3*i+2] }
}

function sample(id, rubber) {
  const [axle, track, lip, rim, bead] = id ? [.49,.196,.036,.049,.056] : [.47,.184,.03,.042,.048]
  const surface = rubber ? bead : rim
  const samples = []
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      // Both faces of each flange, followed by a distant face and its repeat.
      for (const radius of [surface, surface+.012, surface+.022, surface+.012]) {
        samples.push(end*axle, radius-.015, side*(track+lip))
      }
    }
  }
  const tire = { color: { r: .1, g: .2, b: .3 } }
  const paint = { color: { r: .4, g: .7, b: .3 } }
  const material = rubber ? tire : paint
  const finish = { ...material.color }
  const geometry = {
    attributes: { position: new Attribute(new Float32Array(samples),3) },
    setAttribute(name, value) { this.attributes[name] = value }
  }
  installWheelFinish(id, { children: [{ geometry, material }] }, tire, paint)
  const shader = { vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <roughnessmap_fragment>\n#include <aomap_fragment>' }
  material.onBeforeCompile(shader)
  if (!shader.vertexShader.includes('vWheelFinish = wheelFinish') ||
      !shader.fragmentShader.includes('roughnessFactor += vWheelFinish.y') ||
      !shader.fragmentShader.includes('reflectedLight.indirectSpecular *= 1.0 - vWheelFinish.x')) {
    throw new Error('The wheel attributes must reach the lighting and roughness shaders')
  }
  const values = geometry.attributes.wheelFinish.array
  // Recoloring operates on the same material after the initial compile.
  const original = material.color
  material.color = { r: .04, g: .28, b: .53 }
  material.onBeforeCompile({ ...shader })
  if (material.color.b !== .53 || material.color.g !== .28) throw new Error('Finish overrides are lost')
  material.color = original
  return {
    seat: Math.min(...[0,8,16,24].map(i=>values[i])),
    clear: Math.max(values[2], values[4]),
    mirror: Math.max(...[8,16,24].map(i=>Math.abs(values[0]-values[i]))),
    roughness: Math.abs(values[3]-values[5]),
    repeat: Math.abs(values[3]-values[7]),
    finish: Math.max(...Object.keys(finish).map(k=>Math.abs(finish[k]-material.color[k])))
  }
}

export function measure() {
  const surfaces = [sample(0,false),sample(0,true),sample(1,false),sample(1,true)]
  const rest = scanLighting(0,false,3.5)
  const full = scanLighting(1,false,3.5)
  const warm = [0,.1,.35].map(value => scanLighting(value,false,3.5)).at(-1)
  const returnPass = [1,.7,.35].map(value => scanLighting(value,false,3.5)).at(-1)
  const reduced = scanLighting(1,true,3.5)
  const max = key => Math.max(...surfaces.map(s=>s[key]))
  return {
    contact: { seat_loss: Math.min(...surfaces.map(s=>s.seat)), clear_loss: max('clear'), mirror_error: max('mirror') },
    lighting: { scan_rim_fraction: full.rim/rest.rim, rest_error: Math.abs(rest.rim-3.5), reduced_rim_error: Math.abs(reduced.rim-rest.rim) },
    effects: { wire_gain: full.wire/full.power, return_error: Math.abs(warm.rim-returnPass.rim), reduced_wire: reduced.wire },
    detail: { roughness_span: max('roughness'), repeat_error: max('repeat'), finish_error: max('finish') }
  }
}
