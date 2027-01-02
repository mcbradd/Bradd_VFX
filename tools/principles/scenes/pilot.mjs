import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {
  frameCount, flowStride, frameMs, exposure, platePosition,
  registration, inspectCrop, cropSize
} from '../../../studies/principles/pilot.mjs'

const stage = new URL('../../../studies/field/', import.meta.url)
const read = name => readFileSync(new URL(name, stage))
const plateBytes = 832 * 352 * 4

function decodedPlates() {
  // Keep WebP decoding independent of browser color management.
  const program = `
from PIL import Image
import sys
for name in ["0", "1", "2", "3", "opening", "rest"]:
    with Image.open("pilot-" + name + ".webp") as image:
        sys.stdout.buffer.write(image.convert("RGBA").tobytes())
`
  const bytes = execFileSync(process.env.PYTHON || 'python', ['-c',program], {
    cwd:fileURLToPath(stage), maxBuffer: 45 * 1024 * 1024
  })
  if (bytes.length !== plateBytes * 40) throw Error('Unexpected pilot plate dimensions')
  return bytes
}

function crop(bytes, offset, [x,y]) {
  const pixels = Buffer.alloc(cropSize*cropSize*4)
  for (let row=0;row<cropSize;row++) {
    const start = offset + (832 * (y + row) + x) * 4
    bytes.copy(pixels, row * cropSize * 4, start, start + cropSize * 4)
  }
  return pixels
}

export function measure() {
  const rows = JSON.parse(read('pilot.json'))
  const flow = new Int8Array(read('pilot-motion.bin'))
  if (rows.length !== frameCount || flow.length !== frameCount * flowStride) throw Error('Incomplete pilot take')
  const plates = decodedPlates()
  const samples = []
  let timingErrors = 0, seekErrors = 0, maxStep = 0
  for (let i=0; i<flow.length; i+=2) {
    maxStep = Math.max(maxStep, Math.hypot(flow[i],flow[i+1])/16)
  }
  for (const [index,row] of rows.entries()) {
    const {sheet,y,crops} = platePosition(index,false)
    const offset = sheet * 8 * plateBytes
    const reference = crop(plates,offset,crops[4])
    const repairs = crops.slice(0,4).map(rect => inspectCrop(crop(plates,offset,rect),reference))
    const scores = ['damaged','direct','aligned','lama'].map((key,i) => Math.abs(row[key]-repairs[i].error))
    samples.push({
      ...repairs[2], ...registration(row), correlation:row.ecc,
      gain:repairs[1].error-repairs[2].error, mismatch:Math.max(...scores)
    })
    if (row.frame !== 12+index) timingErrors++
    // The opening and continuation must reproduce the fallback atlas exactly.
    const split = platePosition(index,true)
    const original = offset + y * 832 * 4
    const streamed = (index===0 ? 32 : index<8 ? 33 : sheet*8)*plateBytes + split.y*832*4
    if (!plates.subarray(original,original+plateBytes).equals(plates.subarray(streamed,streamed+plateBytes))) seekErrors++
    const forward = exposure((index+frameCount)*frameMs,frameCount,true)
    const reverse = exposure(index*frameMs,frameCount,true)
    if (forward.next !== index || reverse.next !== index || forward.completedMs !== 2000) seekErrors++
    for (const half of [0,1]) {
      const time = (2*index+half)*1000/32
      const event = exposure(time,frameCount,true)
      if (event.next !== index || event.middle !== Boolean(half) || !event.adjacent) timingErrors++
      if (exposure(time,frameCount,false).middle) timingErrors++
    }
  }
  for (const available of [1,8,16,24]) {
    const end = exposure((available-.5)*frameMs,available,true)
    if (end.adjacent || end.middle || end.next !== available-1) timingErrors++
    if (exposure(available*frameMs,available,true).next !== 0) timingErrors++
  }
  const maximum = key => Math.max(...samples.map(s=>s[key]))
  const minimum = key => Math.min(...samples.map(s=>s[key]))
  return {
    contact: {
      minimum_rim_correlation:minimum('correlation'),
      maximum_rigid_error:maximum('rigidError'),
      minimum_alignment_gain:minimum('gain')
    },
    lighting:{maximum_channel_bias:maximum('maximumBias')},
    effects:{maximum_half_step_px:maxStep,timing_errors:timingErrors,seek_errors:seekErrors},
    detail:{
      minimum_gradient_ratio:minimum('gradient'),
      maximum_seam_error:maximum('seam'),
      outside_error:maximum('outside'),
      maximum_score_mismatch:maximum('mismatch')
    }
  }
}
