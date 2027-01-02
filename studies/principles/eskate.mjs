// Measured wheel profiles in metres. The tire and rim are batched in board space.
const profiles = [
  { axle: .470, track: .184, lip: .030, rim: .042, bead: .048 },
  { axle: .490, track: .196, lip: .036, rim: .049, bead: .056 }
]

export function wheelSurface(id, rubber, x, y, z) {
  const { axle, track, lip, rim, bead } = profiles[id]
  const radius = Math.hypot(Math.abs(x) - axle, y + .015)
  const offset = Math.abs(Math.abs(z) - track)
  const distance = Math.hypot(radius - (rubber ? bead : rim), offset - lip)
  // A narrow, soft occlusion band follows the turned profile at the seated edge.
  const seat = Math.max(0, 1 - distance / .010)
  const loss = .26 * seat * seat * (3 - 2 * seat)
  // A broad variation across the machining marks stays stable as the board turns.
  const roughness = .042 * Math.sin((radius - rim) * 168 + offset * 47)
  return [loss, roughness]
}

export function scanLighting(strength, reduced, rim) {
  const power = reduced ? 0 : Math.max(0, Math.min(1, strength))
  return { power, wire: .23 * power, rim: rim * (1 - .24 * power) }
}

function finishShader(shader) {
  shader.vertexShader = 'attribute vec2 wheelFinish;\nvarying vec2 vWheelFinish;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWheelFinish = wheelFinish;')
  shader.fragmentShader = 'varying vec2 vWheelFinish;\n' + shader.fragmentShader
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor += vWheelFinish.y;')
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      reflectedLight.indirectSpecular *= 1.0 - vWheelFinish.x;
      reflectedLight.indirectDiffuse *= 1.0 - vWheelFinish.x;
    `)
}

export function installWheelFinish(id, wheelGroup, tire, rim) {
  for (const { geometry, material } of wheelGroup.children) {
    if (material !== tire && material !== rim) continue
    const position = geometry.attributes.position
    const values = new Float32Array(position.count * 2)
    for (let i = 0; i < position.count; i++) {
      const sample = wheelSurface(id, material === tire, position.getX(i), position.getY(i), position.getZ(i))
      values.set(sample, i * 2)
    }
    geometry.setAttribute('wheelFinish', new position.constructor(values, 2))
    material.onBeforeCompile = finishShader
  }
}
