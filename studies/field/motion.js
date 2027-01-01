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
  const read = reader(source, canvas)
  const main = scene.createImageData(width,height)
  const fault = scene.createImageData(width,height)
  const queue = upcoming(source,flow)

  function render(n, mode, split) {
    const next = (n+1)%32
    const frame = queue?.take(n,mode)
    if (!frame) synthesize(flow,n,mode,read(n,mode),read(next,mode),main.data)
    const image = frame?.main || main
    scene.putImageData(image,0,0)
    detail.putImageData(image,-320,-83,320,83,144,144)
    const reveal = Math.round(144*split/100)
    if (reveal && mode !== 0) {
      if (!frame) synthesize(flow,n,0,read(n,0),read(next,0),fault.data,true)
      detail.putImageData(frame?.fault || fault,-320,-83,320,83,reveal,144)
    }
  }
  render.prime = queue?.prime
  render.stop = queue?.stop
  return render
}

function reader(source,canvas) {
  const scratch = canvas.getContext('2d', {willReadFrequently:true})
  const cache = new Map()
  return function read(n, mode) {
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
}

// Keep four exact half-frames in flight or ready. Changing mode or
// seeking discards obsolete results. The split remains a live crop.
function upcoming(source,flow) {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' ||
      typeof createImageBitmap === 'undefined' || (navigator.deviceMemory ?? 4) < 4) return
  const frames = Array.from({length:32},(_,n)=>source(n))
  const images = [...new Set(frames.map(frame=>frame.image))]
  const pending = new Set(), cache = new Map()
  let worker, initialized = false, disabled = false, at = -1, selected = -1, timer
  const index = (n,mode)=>mode*32+n
  const wanted = key => (key>>5)===selected && ((key-at)&31)<4
  function stop() {
    clearTimeout(timer)
    worker?.terminate()
    worker = null
    pending.clear()
    cache.clear()
    initialized = false
    at = selected = -1
  }
  function fail() {
    stop()
    disabled = true
  }
  function fill() {
    if (!initialized || at < 0) return
    for (let i=0;i<4 && pending.size+cache.size<4;i++) {
      const key = index((at+i)&31,selected)
      if (cache.has(key) || pending.has(key)) continue
      pending.add(key)
      try { worker.postMessage({key}) }
      catch { fail(); return }
    }
  }
  async function open() {
    const bitmaps = []
    let active
    try {
      active = worker = new Worker(import.meta.url,{type:'module'})
      active.onerror = e => { e.preventDefault(); if (worker===active) fail() }
      active.onmessageerror = () => { if (worker===active) fail() }
      active.onmessage = ({data:{key,main,fault}}) => {
        if (worker!==active) return
        if (!pending.delete(key) || !main || (key>=32 && !fault)) return fail()
        if (wanted(key)) cache.set(key,{main,fault})
        fill()
      }
      for (const image of images) {
        bitmaps.push(await createImageBitmap(image))
        if (worker!==active) return
      }
      const slices = frames.map(({image,y,crops})=>({id:images.indexOf(image),y,crops}))
      active.postMessage({slices,bitmaps,flow},bitmaps)
      initialized = true
      fill()
    } catch {
      if (!active || active===worker) fail()
    } finally {
      if (!initialized || active!==worker) for (const bitmap of bitmaps) bitmap.close()
    }
  }
  return {
    prime(n,mode) {
      if (disabled || (at===n && selected===mode)) return
      at = n
      selected = mode
      clearTimeout(timer)
      timer = setTimeout(stop,2500)
      if (!worker) open()
      for (const key of cache.keys()) if (!wanted(key)) cache.delete(key)
      fill()
    },
    take(n,mode) { return cache.get(index(n,mode)) },
    stop
  }
}

if (typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope) {
  let read, flow
  self.onmessage = ({data}) => {
    if (data.slices) {
      const frames = data.slices.map(({id,y,crops})=>({image:data.bitmaps[id],y,crops}))
      read = reader(n=>frames[n],new OffscreenCanvas(width,height))
      flow = data.flow
      return
    }
    const {key} = data, n = key&31, next = (n+1)&31, mode = key>>5
    const main = new ImageData(width,height)
    const fault = mode===0 ? null : new ImageData(width,height)
    synthesize(flow,n,mode,read(n,mode),read(next,mode),main.data)
    const buffers = [main.data.buffer]
    if (fault) {
      synthesize(flow,n,0,read(n,0),read(next,0),fault.data,true)
      buffers.push(fault.data.buffer)
    }
    self.postMessage({key,main,fault},buffers)
  }
}
