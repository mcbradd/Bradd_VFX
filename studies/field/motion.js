// Each interval stores signed half-displacements in sixteenths of a pixel.
// The smaller second grid follows the moving Direct donor instead of the rim.
const columns = 68, rows = 44, stride = columns * rows * 2 + 19 * 18 * 2
const width = 544, height = 352, pitch = width * 4
const clamp = (v, hi) => Math.max(0, Math.min(hi, v))

function sample(src, dst, x, y) {
  x = Math.max(0, Math.min((width - 1) * 32, x))
  y = Math.max(0, Math.min((height - 1) * 32, y))
  const i = (y >> 5) * pitch + (x >> 5) * 4
  const j = (y >> 5) === height - 1 ? i : i + pitch
  const dx = x & 31, dy = y & 31
  const right = (x >> 5) === width - 1 ? 0 : 4
  const a = (32 - dx) * (32 - dy), b = dx * (32 - dy)
  const c = (32 - dx) * dy, d = dx * dy
  for (let k = 0; k < 3; k++) {
    dst[k] += src[i+k]*a + src[i+right+k]*b + src[j+k]*c + src[j+right+k]*d
  }
}

function synthesize(flow, n, mode, a, b, out, fault = false) {
  const field = flow.slice(n * stride, n * stride + stride)
  if (mode === 1) {
    for (let y = 0; y < 19; y++) {
      const from = columns * rows * 2 + y * 36
      field.set(field.subarray(from, from + 36), ((y + 10) * columns + 40) * 2)
    }
  }
  const sum = new Int32Array(3)
  for (let y = fault ? 83 : 0; y < (fault ? 227 : height); y++) {
    const gy = clamp(y * 2 - 7, (rows - 1) * 16)
    const vy = gy & 15, top = (gy >> 4) * columns
    for (let x = fault ? 320 : 0; x < (fault ? 464 : width); x++) {
      const gx = clamp(x * 2 - 7, (columns - 1) * 16)
      const vx = gx & 15, i = (top + (gx >> 4)) * 2
      const w = (16 - vx) * (16 - vy), u = vx * (16 - vy)
      const v = (16 - vx) * vy, t = vx * vy
      const right = gx === (columns - 1) * 16 ? 0 : 2
      const bottom = gy === (rows - 1) * 16 ? 0 : 136
      const dx = (field[i]*w + field[i+right]*u + field[i+bottom]*v + field[i+bottom+right]*t + 64) >> 7
      const dy = (field[i+1]*w + field[i+right+1]*u + field[i+bottom+1]*v + field[i+bottom+right+1]*t + 64) >> 7
      const at = y * pitch + x * 4
      sum[0] = sum[1] = sum[2] = 0
      sample(a, sum, x*32-dx, y*32-dy)
      sample(b, sum, x*32+dx, y*32+dy)
      for (let k = 0; k < 3; k++) out[at+k] = (sum[k]+1024) >> 11
      out[at+3] = 255
    }
  }
}

export async function prepare(source, scene, detail) {
  const response = await fetch(new URL('./pilot-motion.bin', import.meta.url))
  if (!response.ok) throw new Error('Motion data unavailable')
  const flow = new Int8Array(await response.arrayBuffer())
  if (flow.length !== 32 * stride) throw new Error('Invalid motion data')
  let checksum = 2166136261
  for (const byte of flow) checksum = Math.imul(checksum ^ (byte & 255), 16777619)
  if ((checksum >>> 0) !== 3706413355) throw new Error('Invalid motion data')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const scratch = canvas.getContext('2d', {willReadFrequently:true})
  const main = scene.createImageData(width,height)
  const fault = scene.createImageData(width,height)
  const cache = new Map()
  function read(n, mode) {
    const key = n * 5 + mode
    if (cache.has(key)) return cache.get(key)
    const {image,y,crops} = source(n)
    scratch.drawImage(image,0,y,width,height,0,0,width,height)
    scratch.drawImage(image,...crops[mode],144,144,320,83,144,144)
    const pixels = scratch.getImageData(0,0,width,height).data
    if (cache.size >= 4) cache.delete(cache.keys().next().value)
    cache.set(key,pixels)
    return pixels
  }

  return (n, mode, split) => {
    const next = (n+1)%32
    synthesize(flow,n,mode,read(n,mode),read(next,mode),main.data)
    scene.putImageData(main,0,0)
    detail.putImageData(main,-320,-83,320,83,144,144)
    const reveal = Math.round(144*split/100)
    if (reveal && mode !== 0) {
      synthesize(flow,n,0,read(n,0),read(next,0),fault.data,true)
      detail.putImageData(fault,-320,-83,320,83,reveal,144)
    }
  }
}
