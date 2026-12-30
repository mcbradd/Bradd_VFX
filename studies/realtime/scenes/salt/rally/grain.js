/**
 * A periodic height and roughness field for brushed metal, enamel and molded rubber.
 * Red and green store tangent-space slopes. Blue stores porosity and alpha stores relief.
 * Build once for each cut. The mip chain averages both slopes and pore coverage.
 */
export function surfaceGrain(T) {
  const size = 256, count = size * size
  const heights = new Float32Array(count)
  const pixels = new Uint8Array(count * 4)
  let seed = 19017
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const lattice = new Float32Array(count)
  for (let i = 0; i < count; i++) lattice[i] = random()
  function sample(x, y, cells) {
    const i = Math.floor(x), j = Math.floor(y)
    const u = x - i, v = y - j
    const s = u*u*(3-2*u), t = v*v*(3-2*v)
    const read = (a, b) => lattice[(b % cells) * size + (a % cells)]
    const a = read(i, j) * (1-s) + read(i+1, j) * s
    const b = read(i, j+1) * (1-s) + read(i+1, j+1) * s
    return a * (1-t) + b * t
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const blotch = sample(x/16, y/16, 16)
      const pore = sample(x/4, y/4, 64)
      const grit = sample(x/2, y/2, 128)
      const height = .28*blotch + .40*pore + .22*grit + .10*lattice[i]
      heights[i] = height
      pixels[i*4+2] = Math.round(255*(.54*pore+.32*blotch+.14*grit))
      pixels[i*4+3] = Math.round(255*height)
    }
  }
  const h = (x,y) => heights[((y+size)%size)*size + (x+size)%size]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const j = 4*(y*size+x)
      pixels[j] = Math.round(128+120*(h(x-1,y)-h(x+1,y)))
      pixels[j+1] = Math.round(128+120*(h(x,y-1)-h(x,y+1)))
    }
  }
  const map = new T.DataTexture(pixels,size,size,T.RGBAFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
