// Lossless transport for typed geometry. Fall back to the authored buffer on
// older browsers or if the compact copy is missing, truncated or inconsistent.
export async function decodePacked(data) {
  const header = new DataView(data)
  if (header.getUint32(0) !== 0x42465831) throw Error('Unrecognized film data')
  const step = header.getUint32(4, true)
  const size = header.getUint32(8, true)
  if (step > 3 || !size || size % 4 || size > 32 * 1024 * 1024) throw Error('Invalid mesh dimensions')
  const stream = new Blob([new Uint8Array(data, 44)]).stream().pipeThrough(new DecompressionStream('gzip'))
  const planes = new Uint8Array(await new Response(stream).arrayBuffer())
  if (planes.length !== size) throw Error('Incomplete mesh')
  const output = new Uint32Array(size / 4)
  const n = output.length
  for (let i = 0; i < n; i++) {
    const word = planes[i] | planes[n+i] << 8 | planes[2*n+i] << 16 | planes[3*n+i] << 24
    output[i] = step && i >= step ? word + output[i-step] : word
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', output))
  if (!digest.every((v,i) => v === header.getUint8(12+i))) throw Error('Mesh verification failed')
  return output.buffer
}

export async function packedBuffer(url, signal) {
  if (globalThis.DecompressionStream && globalThis.crypto?.subtle) {
    try {
      const response = await fetch(url.replace(/\.bin$/, '.bfx'), {signal})
      if (response.ok) {
        const decoded = await decodePacked(await response.arrayBuffer())
        signal?.throwIfAborted()
        return decoded
      }
    } catch (error) {
      if (signal?.aborted) throw error
    }
  }
  const original = await fetch(url, {signal})
  if (!original.ok) throw Error('Failed to load '+url)
  return original.arrayBuffer()
}
