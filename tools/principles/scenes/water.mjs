import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'
import {
  windHeight, windHistory, contactLace, filmNormals, laceOffset, mineralResponse, retreatFoam, sprayCoverage, stoneHeight
} from '../../../studies/principles/water.mjs'

const source = name => readFileSync(new URL('../../../studies/lab/' + name, import.meta.url), 'utf8')
const reef = JSON.parse(source('reef.json'))

// Read the six quarter-second levels used by the renderer. At aligned
// 12 Hz samples the interpolant equals the measured height at that tick.
function shorelineSamples() {
  const lab = new URL('../../../studies/lab/', import.meta.url)
  const fields = gunzipSync(readFileSync(new URL('reef-delta.gz', lab)))
  const stride = 128 * 128 * 2
  assert.ok(fields.length >= 216 * stride)
  for (let i = stride; i < 216 * stride; i++) fields[i] += fields[i - stride]
  const shelf = execFileSync(process.env.PYTHON || 'python', [
    '-c', 'from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").resize((128,128),Image.Resampling.BOX).tobytes())',
    fileURLToPath(new URL('shore.png', lab))
  ])
  assert.equal(shelf.length, 128 * 128 * 4)
  function sample(frame, gain) {
    const foam = new Uint8Array(128 * 128)
    let openWater = 0
    for (let i = 0; i < foam.length; i++) {
      const h = fields[frame * stride + 2 * i]
      let peak = h
      for (let k = 1; k <= 6; k++) {
        const previous = (216 + frame - 3 * k) % 216
        peak = Math.max(peak, fields[previous * stride + 2 * i])
      }
      const bed = shelf[4 * i] * 2 / 255 - .8
      foam[i] = Math.round(255 * retreatFoam((h - 128) * gain / 450, (peak - 128) * gain / 450, bed, gain))
      if (bed < -.75 && foam[i]) openWater++
    }
    return {foam, openWater}
  }
  const first = sample(108, 2.2)
  const next = sample(136, 2.2)
  const replay = sample(108, 2.2)
  assert.notDeepEqual(first.foam, next.foam)
  let difference = 0
  for (let i = 0; i < first.foam.length; i++) {
    difference = Math.max(difference, Math.abs(first.foam[i] - replay.foam[i]))
  }
  return {
    shelf_cells: first.foam.filter(value => value > 0).length,
    offshore_cells: first.openWater,
    difference
  }
}

// The original wave vectors (5,9) and (-13,7) advance by a full
// turn along these two translations. Measure normalized correlation
// across the pool at multiple phases, including the loop boundary.
function windSamples() {
  const history = windHistory()
  let seam = 0, repeat = 0
  for (const [dx,dz] of [[7,13],[-9,5]]) {
    let aa = 0, ab = 0, bb = 0
    for (const t of [0,.8,2.4,4.7,6.1]) {
      history.set(t)
      for (let i = 0; i < 16384; i += 13) {
        const x = ((i%128)-63.5)/12.8, z = ((i>>7)-63.5)/12.8
        const a = windHeight(x,z,t)
        const b = windHeight(x+dx*Math.PI/76,z+dz*Math.PI/76,t)
        assert.ok(Math.abs(history.at(i)-a) < 1e-7)
        seam = Math.max(seam, Math.abs(a-windHeight(x,z,t+2*Math.PI)))
        aa += a*a
        ab += a*b
        bb += b*b
      }
    }
    assert.ok(aa > .05 && bb > .05)
    repeat = Math.max(repeat, Math.abs(ab/Math.sqrt(aa*bb)))
  }
  return {wind_seam: seam, wind_repeat: repeat}
}

export function measure() {
  // Fail if a shader or its runtime call site loses the shared response.
  const samples = shorelineSamples()
  const surface = source('water.js')
  assert.ok(surface.includes('h+=windHeight(qWind,t)'))
  assert.ok(surface.includes('const fine=wind.at(k)'))
  assert.ok(source('sunlight.js').includes('vec2 q=bent(p)'))
  const rock = source('stone.js')
  assert.match(surface, /flow\.update\(sea,events,level,shelf\)/)
  assert.match(surface, /packed\[o\+1\]=Math\.max\(packed\[o\+1\],Math\.round\(255\*retreat\)\)/)
  assert.match(surface, /const lace=contactLace/)
  assert.match(surface, /waves\+lace/)
  assert.match(surface, /contactLace\(spume,wp,clock\)/)
  assert.match(rock, /contactLace\(suds,rockP,clock\)/)
  assert.match(rock, /field\+lace\+contactHistory/)
  assert.match(rock, /filmNormals\[2\]/)
  assert.match(rock, /float cover=coat\*\(1\.-sudsMask\)/)
  assert.match(source('wetness.js'), /sprayCoverage\(age,amount\)/)
  assert.match(source('entry.js'), /stoneHeight\(age,y,contact,settled,fall,gravity\)/)
  assert.match(contactLace, /texture2D\(bubbles,\(st\+eddy\)/)

  // Use the second entry's radius for representative support distances.
  const [time, x, z, radius] = reef.events[1]
  const surfaceHeight = .035
  const speed = 9.5
  const support = radius * .92
  const settled = radius * 1.1
  const at = age => stoneHeight(age, surfaceHeight, support, settled, speed, 9.81)
  const approach = at(-.01) - support - surfaceHeight
  const film = (age) => sprayCoverage(time + age - time, 1)
  const first = film(.75)
  const aged = film(3)
  const afterSeek = film(.75)
  const eddy = laceOffset(x, z, time)
  const afterLoop = laceOffset(x, z, time + 18)
  const sweep = Array.from({length: 73}, (_, i) => laceOffset(x, z, i / 4))
  const weights = sweep.map(offset => Math.hypot(...offset))
  const wet = mineralResponse(1, 0, .66)
  assert.ok(Math.abs(wet[1] - (filmNormals[1] * .34 + filmNormals[2] * .66)) < 1e-9)
  assert.ok(retreatFoam(.05, .15, .01, 1) > retreatFoam(.05, .08, .01, 1))
  assert.ok(film(.25)[1] > first[1] && first[1] > aged[1])
  assert.ok(film(-.25).every(value => value === 0))
  return {
    water: {
      shelf_cells: samples.shelf_cells,
      offshore_cells: samples.offshore_cells,
      retreat_coverage: retreatFoam(.05, .15, .01, 1),
      rising_coverage: retreatFoam(.05, .02, .01, 1),
      deep_coverage: retreatFoam(.05, .15, -.8, 1),
      dry_coverage: retreatFoam(.05, .15, .01, 0)
    },
    contact: {
      entry_error: Math.abs(at(0) - support - surfaceHeight),
      bed_error: Math.abs(at(1.15) - settled + .8),
      approach_clearance: approach
    },
    lighting: {
      wet_normal_fraction: wet[1],
      dry_normal_fraction: mineralResponse(0, 0, .66)[1],
      submerged_coat: mineralResponse(1, 1, .66)[0]
    },
    effects: {
      fresh_film: film(0)[1],
      dry_film: aged[1],
      pore_after_three_seconds: aged[0],
      seek_delta: Math.max(samples.difference, ...first.map((v, i) => Math.abs(v - afterSeek[i])))
    },
    detail: {
      ...windSamples(),
      eddy_distance: Math.max(...weights),
      seam_error: Math.hypot(...eddy.map((v, i) => v - afterLoop[i])),
      anchor_error: Math.abs(eddy[0] - laceOffset(x, z, time)[0])
    }
  }
}
