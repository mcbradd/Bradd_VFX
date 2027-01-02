import {readFile} from 'node:fs/promises'
import * as T from '../../../studies/realtime/vendor/three.module.js'
import {createFilm} from '../../../studies/realtime/scenes/contour.js'
import {clearance, finishAt, palmDepth, palmLight, palmResponse, seatDepth} from '../../../studies/principles/contour.mjs'

// Load the real hand and ring tracks. Texture pixels are unnecessary for the
// palm geometry and the shader uniforms exercised here.
async function filmForReview() {
  const originalFetch = globalThis.fetch
  const originalDocument = globalThis.document
  class TextureLoader {
    async loadAsync() {
      const texture = new T.Texture()
      texture.image = {width:1, height:1}
      return texture
    }
  }
  try {
    globalThis.fetch = async url => {
      const data = await readFile(url)
      return new Response(data)
    }
    globalThis.document = {
      createElement: () => ({
        getContext: () => ({
          drawImage() {},
          getImageData: () => ({width:1, height:1, data:[128,0,0,255]})
        })
      })
    }
    const film = await createFilm({
      THREE: {...T, TextureLoader},
      renderer: {},
      assetURL: path => new URL('../../../studies/realtime/'+path, import.meta.url)
    })
    await film.ready
    return film
  } finally {
    globalThis.fetch = originalFetch
    if (originalDocument === undefined) delete globalThis.document
    else globalThis.document = originalDocument
  }
}

function depthAt(frame) {
  const next = palmDepth.findIndex(([f])=>f>=frame)
  const [a, z0] = palmDepth[Math.max(next-1,0)]
  const [b, z1] = palmDepth[next]
  return a===b ? z0 : z0+(z1-z0)*(frame-a)/(b-a)
}

function gap(positions, inverse, scale) {
  const point = new T.Vector3()
  let closest = Infinity
  for (let i=0;i<positions.count;i++) {
    point.fromBufferAttribute(positions,i).applyMatrix4(inverse)
    closest = Math.min(closest,clearance(point.x,point.y,point.z))
  }
  return closest*scale
}

export async function measure() {
  const film = await filmForReview()
  try {
    const hand = film.scene.getObjectByName('articulated hand, wrist and nails')
    const positions = hand.geometry.attributes.position
    const ring = film.scene.getObjectByName('Palm').getObjectByName('oval faceted emerald').parent.parent
    const shader = {uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader}
    hand.material.onBeforeCompile(shader)
    if (!shader.fragmentShader.includes('ringInverse * vec4(receiverP') ||
        !ring.getObjectByName('chased gold shoulders').material.fragmentShader.includes('float worn')) {
      throw Error('Contour contact or finish shader is missing')
    }
    let peak = 0, original = 0, error = 0
    for (let frame=80;frame<160;frame++) {
      film.update({frame})
      const depth = depthAt(frame)
      const corrected = seatDepth(frame,depth)
      const scale = ring.scale.x
      const center = ring.position
      const inverse = shader.uniforms.ringInverse.value
      if (Math.abs(corrected-center.z)>1e-8) throw Error('Ring seat depth diverged from the hand track')
      peak = Math.max(peak, gap(positions,inverse,scale))
      // Undo only the depth correction, scaling about the directed eye.
      const eye = film.camera.position
      const factor = (eye.z-depth)/(eye.z-corrected)
      const nominal = center.clone().sub(eye).multiplyScalar(factor).add(eye)
      const matrix = new T.Matrix4().compose(nominal,ring.quaternion,ring.scale.clone().multiplyScalar(factor))
      original = Math.max(original, gap(positions,matrix.invert(),scale*factor))
      const projected = center.clone().project(film.camera)
      const reference = nominal.project(film.camera)
      error = Math.max(error,Math.hypot(projected.x-reference.x, projected.y-reference.y))
    }
    const response = (frame,intensity) => {
      film.update({frame,intensity})
      const beam = shader.uniforms.strength.value
      if (beam !== palmLight(frame,intensity).beam) throw Error('Emerald spill lost its closure timing')
      return beam
    }
    const beamPeak = response(80,1)
    const before = response(100,1)
    const closed = response(140,1)
    const after = response(100,1)
    const muted = response(80,0)
    const near = palmResponse(clearance(0,0,-2.14))
    const far = palmResponse(clearance(0,0,-3.3))
    return {
      contact:{peak_clearance:peak,clearance_reduction:original-peak,projection_error:error},
      lighting:{contact_visibility:near.visibility,distant_visibility:far.visibility,bounce_ratio:near.bounce},
      effects:{beam_peak:beamPeak,beam_closed:closed,beam_muted:muted,seek_error:Math.abs(before-after)},
      detail:{wear_contrast:finishAt(.7,1)-finishAt(.7,0),seam_error:Math.abs(finishAt(0,0)-finishAt(Math.PI*2,0))}
    }
  } finally {
    film.dispose()
  }
}
