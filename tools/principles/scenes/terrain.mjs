import { hazeWeight, grainFraction, glint } from '../../../studies/principles/terrain.mjs'

export function measure() {
  const samples = Array.from({length: 64}, (_, index) => grainFraction(index * 8, 2048, 4, 0.8))
  const chunkWidth = 10240 / 4
  // Approach the boundary from opposite chunks at the same projected scale.
  const seamError = Math.max(...[1, 2, 3].map(index => {
    const edge = index * chunkWidth
    const left = grainFraction(edge - 1e-5, 2048, 4, 0.8)
    const right = grainFraction(edge + 1e-5, 2048, 4, 0.8)
    return Math.abs(left - right)
  }))
  const highlight = phase => glint(1, Math.cos(phase), Math.SQRT1_2, true)
  return {
    water: {
      dry_glint: glint(0, 1, 1, true),
      still_glint: glint(1, 1, 1, false),
      crest_glint: highlight(0)
    },
    lighting: {
      near_haze: hazeWeight(0.6, 1),
      distance_gain: hazeWeight(2, 1) - hazeWeight(0.6, 1),
      far_haze: hazeWeight(4, 1),
      sunward_gain: hazeWeight(2, 1) - hazeWeight(2, 0)
    },
    effects: {
      trough_glint: highlight(Math.PI),
      repeat_error: Math.abs(highlight(0.42) - highlight(0.42 + 2 * Math.PI)),
      covered_gain: highlight(0) - glint(0.5, 1, Math.SQRT1_2, true)
    },
    detail: {
      peak_fraction: Math.max(...samples.map(Math.abs)),
      variation: Math.max(...samples) - Math.min(...samples),
      coarse_fraction: Math.abs(grainFraction(100, 2048, 48, 1)),
      seam_error: seamError
    }
  }
}
