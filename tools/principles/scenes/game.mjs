import {
  contact, cardBase, reflection, irradiance, finishMap, tableRoughness
} from '../../../studies/principles/game.mjs'

export function measure() {
  const anchor = {x: -3.25, y: cardBase, z: 2.75}
  const rest = contact(anchor, Math.PI / 2)
  const lift = contact({x: 4.5, y: cardBase + 0.6, z: -6}, 0)
  const settled = contact(anchor, Math.PI / 2)
  const initial = {x: -4, z: 2, scale: 1, opacity: 0.7, color: [1, 0.25, 0.04]}
  const first = reflection(initial)
  const halfway = reflection({...initial, opacity: 0.35, scale: 2})
  const repeat = reflection(initial)
  const peak = irradiance(first, first.x + first.radius, first.z)
  const width = 256, height = 128
  const map = finishMap(width, height)
  const again = finishMap(width, height)
  let low = 1, high = 0, horizontal = 0, vertical = 0, repeatError = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4 + 1
      const value = map[i] * tableRoughness / 255
      low = Math.min(low, value)
      high = Math.max(high, value)
      if (x) horizontal += Math.abs(map[i] - map[i - 4])
      if (y) vertical += Math.abs(map[i] - map[i - width * 4])
      repeatError = Math.max(repeatError, Math.abs(map[i] - again[i]))
    }
  }
  return {
    contact: {
      rest_opacity: rest.opacity,
      lift_opacity_ratio: lift.opacity / rest.opacity,
      offset_error: Math.hypot(lift.x - 4.5, lift.z + 6),
      return_error: Math.abs(rest.opacity - settled.opacity)
    },
    lighting: {
      peak_linear: peak,
      far_linear: irradiance(first, first.x + 6, first.z),
      idle_linear: irradiance(reflection(null), first.x, first.z)
    },
    effects: {
      radius_growth: halfway.radius / first.radius,
      fade_ratio: irradiance(halfway, halfway.x + halfway.radius, halfway.z) / peak,
      repeat_error: Math.abs(peak - irradiance(repeat, first.x + first.radius, first.z)),
      color_error: Math.max(...first.color.map((channel, i) => Math.abs(channel / peak - initial.color[i])))
    },
    detail: {
      roughness_min: low, roughness_max: high, roughness_span: high - low,
      grain_ratio: vertical / horizontal, repeat_error: repeatError
    }
  }
}
