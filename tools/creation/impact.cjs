// Regenerate the field guide's two attacks from one seeded jsfxr noise burst.
const fs = require('node:fs')
const path = require('node:path')
const target = path.resolve(__dirname, '../../studies/lab/impact-attack.wav')
const rate = 44100

function renderNoise(jsfxr) {
  const params = Object.assign(new jsfxr.Params(), {
    wave_type: jsfxr.waveforms.NOISE,
    p_env_attack: 0.01,
    p_env_sustain: 0.18,
    p_env_decay: 0.23,
    p_base_freq: 0.31,
    p_lpf_freq: 0.52,
    sound_vol: 0.16,
    sample_rate: rate,
    sample_size: 16,
  })
  const random = Math.random
  let seed = 33
  try {
    Math.random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 2 ** 32
    }
    return Buffer.from(jsfxr.sfxr.toBuffer(params))
  } finally {
    Math.random = random
  }
}

function makeWave(noise) {
  if (noise.length !== 8542 * 2) throw new Error('Unexpected jsfxr sample count')
  const data = Buffer.alloc(rate * 2)
  for (const [start, attack] of [[2205, 44], [24255, 1323]]) {
    for (let i = 0; i < noise.length / 2; i++) {
      const gain = Math.min(1, i / attack)
      const value = noise.readInt16LE(i * 2) * gain
      // Match NumPy's round-to-nearest-even rule in the original export.
      const sample = value % 1 === 0.5 || value % 1 === -0.5
        ? 2 * Math.round(value / 2)
        : Math.round(value)
      data.writeInt16LE(sample, (start + i) * 2)
    }
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(1, 22) // Mono
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

async function main() {
  const args = process.argv.slice(2)
  const mode = args[0] ?? '--check'
  if (args.length > 1 || !['--check', '--write'].includes(mode)) {
    throw new Error('Usage: node tools/creation/impact.cjs [--check | --write]')
  }
  const { default: jsfxr } = await import('jsfxr')
  const wave = makeWave(renderNoise(jsfxr))
  if (mode === '--write') fs.writeFileSync(target, wave)
  if (!wave.equals(fs.readFileSync(target))) {
    throw new Error('Generated WAV differs from impact-attack.wav')
  }
  console.log(`impact-attack.wav matches all ${wave.length} bytes`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
