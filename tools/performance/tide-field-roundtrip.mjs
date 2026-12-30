// Run with Node 22+ from the Pages checkout. Optional --measure reports local loader elapsed time.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { createHash, webcrypto } from 'node:crypto'
import * as T from '../../studies/realtime/vendor/three.module.js'

const lab = new URL('../../studies/lab/', import.meta.url)
const read = name => readFileSync(new URL(name, lab))
const original = ['reef-delta.gz', 'drift-delta.gz']
const packed = ['reef-fields-a4e91d5150f5.gz', 'drift-fields-c0c3666e15df.gz']
const files = new Map([...original, ...packed].map(name => [name, read(name)]))
const inflated = new Map([...files].map(([name, bytes]) => [name, gunzipSync(bytes)]))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
for (const name of packed) {
  assert.equal(hash(inflated.get(name)).slice(0, 12), name.split('-').at(-1).split('.')[0])
}

// Decode the original layout independently, including signed UV row differences.
const reef = Buffer.from(inflated.get(original[0]))
const drift = Buffer.from(inflated.get(original[1]))
const stride = 32768
const uvStart = 216 * stride + 125 * 16384
assert.equal(reef.length, 12664832)
assert.equal(drift.length, 3538944)
for (let i = stride; i < 216 * stride; i++) reef[i] += reef[i - stride]
for (let i = 16384; i < drift.length; i++) drift[i] += drift[i - 16384]
for (let start = uvStart; start < reef.length; start += 8192) {
  for (let i = start + 128; i < start + 8192; i++) reef[i] += reef[i - 128]
}
const expected = [reef, drift]
assert.deepEqual(expected.map(hash), [
  'd30b62f1dcb77485b7ce3fca184f9c981b60babab3621f59d6d4074bba9318a7',
  'e35ad9df1360caeab8d88c8030906b5556dcc17b28964f18c47316716b2dd1c8'
])

function corrupt(mode, name) {
  const bytes = Buffer.from(inflated.get(name))
  if (mode === 'truncated') return bytes.subarray(0, -1)
  if (mode === 'oversized') return Buffer.concat([bytes, Buffer.from([0])])
  if (mode === 'badMask') bytes[3538944] ^= 1
  if (mode === 'height') bytes[17] ^= 1
  if (mode === 'swapMask') {
    // Move one live foam cell to an empty slot without changing the count.
    const mask = bytes.subarray(3538944, 3538944 + 2048)
    const live = mask.findIndex(v => v !== 0)
    const empty = mask.findIndex(v => v !== 255)
    assert.ok(live >= 0 && empty >= 0)
    const low = mask[live] & -mask[live]
    const vacant = (~mask[empty]) & -(~mask[empty])
    mask[live] ^= low
    mask[empty] ^= vacant
  }
  if (mode === 'staleGzip') {
    // Recompress the wrong velocity data with a correct CRC and original length.
    bytes[41] ^= 1
    const stale = gzipSync(bytes)
    assert.ok(gunzipSync(stale).equals(bytes))
    return stale
  }
  if (mode === 'badCRC') {
    const bad = Buffer.from(files.get(name))
    bad[bad.length - 8] ^= 1
    return bad
  }
  return bytes
}

const cases = {
  plain: null, gzip: null, split: null, splitGzip: null,
  missingReef: packed[0], missingDrift: packed[1],
  truncated: packed[1], oversized: packed[0], badMask: packed[0], badCRC: packed[1],
  height: packed[0], swapMask: packed[0], staleGzip: packed[1],
  noCrypto: null, noSubtle: null
}

function fixture(mode, calls) {
  return async (name, {signal} = {}) => {
    calls.push(name)
    if (signal?.aborted) throw signal.reason
    assert.ok(files.has(name), 'Unexpected cache URL ' + name)
    if (cases[mode] === name && mode.startsWith('missing')) return new Response(null, {status: 404})
    const plain = mode === 'plain' || mode === 'split'
    const bytes = cases[mode] === name ? corrupt(mode, name) : (plain ? inflated : files).get(name)
    if (mode !== 'split' && mode !== 'splitGzip') return new Response(bytes)
    // Split the gzip signature and place subsequent chunk boundaries inside sections and masks.
    const sizes = [1, 1, 3, 127, 2047, 1025, 8192, 65521, 31, 16383]
    let offset = 0, index = 0
    return new Response(new ReadableStream({
      pull(controller) {
        if (signal?.aborted) {
          controller.error(signal.reason)
          return
        }
        if (offset === bytes.length) {
          controller.close()
          return
        }
        const count = Math.min(sizes[index++ % sizes.length], bytes.length - offset)
        controller.enqueue(bytes.subarray(offset, offset + count))
        offset += count
      }
    }))
  }
}

// Use the actual loader and field update without triggering the scene's texture or DOM setup.
// Bind isolated globals for missing Web Crypto cases. No process-wide globals are replaced.
const source = read('water.js').toString()
function section(start, end) {
  const from = source.indexOf(start), to = source.indexOf(end, from)
  assert.ok(from >= 0 && to > from, 'Missing production code for ' + start)
  return source.slice(from, to)
}
const cache = section('async function cache(', '// tools/bake-coastal-light')
const fields = section('function restoreFrames(', 'function whitewater(')
  .replace('return {map,residue,current,update,', 'return {data,drift,frame,map,residue,current,update,')
assert.ok(fields.includes('return {data,drift,frame'))
const state = section('function seaState(', 'export async function prepare(')
const make = Function('T', 'fetch', 'crypto', 'globalThis',
  cache + fields + state + '\nreturn {tide,seaState}')

function instance(mode, calls) {
  const crypto = mode === 'noCrypto' ? undefined : mode === 'noSubtle' ? {} : webcrypto
  return make(T, fixture(mode, calls), crypto, {crypto})
}
function compare(flow) {
  for (const [i, data] of [flow.data, flow.drift].entries()) {
    assert.ok(Buffer.from(data.buffer, data.byteOffset, data.byteLength).equals(expected[i]),
      'Decoded bytes differ for ' + original[i])
  }
}

let reference, candidate
for (const mode of Object.keys(cases)) {
  const calls = []
  const loader = instance(mode, calls)
  const flow = await loader.tide()
  const wanted = mode === 'noCrypto' || mode === 'noSubtle' ? original :
    cases[mode] ? [...packed, ...original] : packed
  assert.deepEqual(calls, wanted, 'Unexpected request sequence for ' + mode)
  compare(flow)
  if (mode === 'noCrypto') reference = {loader, flow}
  if (mode === 'gzip') candidate = {loader, flow}
  console.log(mode, calls.length, 'requests', flow.data.length + flow.drift.length, 'identical bytes')
}

const rockData = JSON.parse(read('reef.json'))
const poses = []
for (const mode of [0, 1, 2, 3]) for (const level of [.3, 1, 1.7]) {
  for (let i = 0; i < 216; i++) poses.push({mode, level, time: (i + (i % 7) / 7) / 12})
  for (const time of [0, 2.28, 2.43, 12.63, 17.999999, 18, 18.01, 36, 74.813])
    poses.push({mode, level, time})
}
function views(flow) {
  return ['frame', 'map', 'residue', 'column', 'current'].map(key => {
    const data = flow[key].image?.data ?? flow[key]
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  })
}
const left = views(reference.flow), right = views(candidate.flow)
const checksum = createHash('sha256')
let checked = 0
for (const pose of poses) {
  const {time, level, mode} = pose
  const [a, b] = [reference, candidate].map(({loader, flow}) => loader.seaState(time, level, mode, rockData, flow))
  assert.deepEqual(a, b)
  for (const {flow} of [reference, candidate]) flow.update(a.sea, a.events, a.level)
  for (let i = 0; i < left.length; i++) {
    assert.ok(left[i].equals(right[i]), 'Field mismatch at ' + JSON.stringify(pose))
    checked += left[i].length
    checksum.update(left[i])
  }
}
console.log({poses: poses.length, checked, hash: checksum.digest('hex')})

if (process.argv.includes('--measure')) {
  // Use the same transport for both arms. Only the legacy arm bypasses the new codec.
  for (const mode of ['plain', 'gzip']) {
    const load = [make(T, fixture(mode, []), undefined, {}), instance(mode, [])]
    const samples = [[], []]
    for (let i = 0; i < 12; i++) {
      for (const side of i % 2 ? [1, 0] : [0, 1]) {
        const start = performance.now()
        const flow = await load[side].tide()
        const elapsed = performance.now() - start
        compare(flow)
        if (i > 1) samples[side].push(elapsed)
      }
    }
    const medians = samples.map(values => {
      values.sort((a, b) => a - b)
      return (values[4] + values[5]) / 2
    })
    console.log(mode, 'median loader elapsed ms, legacy and packed', medians)
  }
}
