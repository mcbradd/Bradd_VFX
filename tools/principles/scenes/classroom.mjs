import { dustAt, fixtureLight, floorPixels, lightModes, windowLight } from '../../../studies/principles/classroom.mjs'

function reach(mode) {
  // Follow a sun ray through the center pane at a constant eye height.
  let last = 0
  for (let i = 1; i < 500; i++) {
    const distance = i / 100
    const z = -distance * mode.sun[2] / -mode.sun[0] + 0.4
    if (windowLight(distance - 5.03, 1.8, z, mode) > 0.5) last = distance
  }
  return last
}

export function measure() {
  const { day, golden, night } = lightModes
  const open = windowLight(-4.8, 1.5, 0, day)
  const blocked = Math.max(windowLight(-4.8, 0.5, 0, day),
    windowLight(-4.8, 1.5, 4.38, day), windowLight(-4.8, 2.3, 0, day))
  let peak = 0, clearance = Infinity, bright = 0, shadow = 1, repeat = 0
  for (let i = 0; i < 72; i++) {
    for (const time of [0, 5, 40, 360]) {
      const start = dustAt(i, time, day)
      for (const light of [day, golden, night]) {
        const { x, y, z, opacity } = dustAt(i, time, light)
        peak = Math.max(peak, opacity)
        clearance = Math.min(clearance, 5.03 - Math.abs(x), 4.26 - Math.abs(z), y, 4.25 - y)
      }
      if (start.direct > 0.8) bright = Math.max(bright, start.opacity)
      if (start.direct === 0) shadow = Math.min(shadow, start.opacity)
      const restored = dustAt(i, time, day)
      for (const key of Object.keys(start)) repeat = Math.max(repeat, Math.abs(start[key] - restored[key]))
    }
  }
  const a = floorPixels(), b = floorPixels()
  const red = (x, y) => a[4 * (1024 * y + x)]
  const grain = Array.from({ length: 246 }, (_, i) => red(5 + i, 25))
  const mean = x => Array.from({ length: 246 }, (_, i) => red(x + i, 25)).reduce((sum, v) => sum + v, 0) / 246
  let pixelError = 0
  for (let i = 0; i < a.length; i++) pixelError = Math.max(pixelError, Math.abs(a[i] - b[i]))
  return {
    lighting: {
      open_to_blocked_contrast: open - blocked,
      low_sun_reach_gain_m: reach(golden) - reach(day),
      night_fixture_gain: fixtureLight(0, 3.5, 1.8, night) - fixtureLight(4, 1.5, 3.8, night)
    },
    effects: {
      beam_opacity_gain: bright - shadow, peak_opacity: peak,
      minimum_wall_clearance_m: clearance, repeat_error: repeat
    },
    detail: {
      grain_range: Math.max(...grain) - Math.min(...grain),
      neighbor_difference: Math.abs(mean(5) - mean(261)),
      joint_contrast: (red(252, 25) + red(259, 25) - red(255, 25) - red(256, 25)) / 2,
      repeat_error: pixelError
    }
  }
}
