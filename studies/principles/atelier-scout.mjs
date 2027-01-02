// The turntable meshes are static. Bake the shadow once per reconstruction.
export function supportHeight(vertices) {
  let floor = Infinity
  for (let i = 1; i < vertices.length; i += 3) floor = Math.min(floor, vertices[i])
  return floor
}

export function contact(height) {
  return Math.exp(-Math.max(0, height) / .012)
}

export function project(x, z, height, key) {
  return [x - key.x * height / key.y, z - key.z * height / key.y]
}

export function visibility(wire, cameraY, floor) {
  return wire ? 0 : Math.min(1, Math.max(0, (cameraY - floor) / .06))
}

export function grain(x, y) {
  const hash = Math.imul(x, 374761393) ^ Math.imul(y, 668265263)
  return .92 + .16 * ((Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0) / 4294967296)
}

// Average over a square footprint with zero padding, then repeat for a soft edge.
function soften(input, size, radius) {
  const temp = new Float32Array(input.length)
  const output = new Float32Array(input.length)
  const width = radius * 2 + 1
  for (let row = 0; row < size; row++) {
    let sum = 0
    for (let col = -radius; col < size; col++) {
      const index = row * size + col
      if (col + radius < size) sum += input[index + radius]
      if (col > radius) sum -= input[index - radius - 1]
      if (col >= 0) temp[col * size + row] = sum / width
    }
  }
  for (let row = 0; row < size; row++) {
    let sum = 0
    for (let col = -radius; col < size; col++) {
      const index = row * size + col
      if (col + radius < size) sum += temp[index + radius]
      if (col > radius) sum -= temp[index - radius - 1]
      if (col >= 0) output[col * size + row] = sum / width
    }
  }
  return output
}

export function ground(vertices, key) {
  const floor = supportHeight(vertices)
  const size = 384, span = 3.2
  const depth = new Float32Array(size * size)
  const shadow = new Float32Array(size * size)
  const pixel = x => Math.round(size * (.5 + x / span))
  function stamp(field, x, z, weight, radius) {
    const col = pixel(x), row = pixel(-z)
    for (let j = Math.max(0, row - radius); j <= Math.min(size - 1, row + radius); j++) {
      for (let i = Math.max(0, col - radius); i <= Math.min(size - 1, col + radius); i++) {
        const index = j * size + i
        field[index] = Math.max(field[index], weight)
      }
    }
  }
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i], height = vertices[i + 1] - floor, z = vertices[i + 2]
    const [px, pz] = project(x, z, height, key)
    stamp(shadow, px, pz, 1, 2)
    if (height < .06) stamp(depth, x, z, contact(height), 2)
  }
  const umbra = soften(soften(shadow, size, 5), size, 4)
  const feet = soften(depth, size, 2)
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < feet.length; i++) {
    const col = i % size, row = Math.floor(i / size)
    const x = (col / size - .5) * span, z = (.5 - row / size) * span
    const edge = Math.min(1, (span * .5 - Math.max(Math.abs(x), Math.abs(z))) / .42)
    const falloff = Math.exp(-2.5 * (x * x + z * z)) * edge * edge
    const light = .36 * falloff * grain(col, row)
    const occlusion = Math.min(1, .68 * umbra[i] + .74 * feet[i])
    const opacity = light * (1 - occlusion) + occlusion
    const reflected = light * (1 - occlusion) / Math.max(.001, opacity)
    data.set([5 + 126 * reflected, 12 + 123 * reflected, 14 + 113 * reflected,
      Math.round(255 * opacity)], i * 4)
  }
  return {floor, span, size, data}
}
