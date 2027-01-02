import {stageSpace, blocking} from '../../../studies/ashfall/stage-space.js'

// Exercise the render path with the actual sole tracks, including alternating
// support, manual camera changes and the free-view effect intensity range.
function sample(frame, energy = .65, yaw = 0) {
  return stageSpace({frame, yaw, pitch: 0, energy}).response
}

export function measure() {
  const planted = [], lifted = [], support = [], radii = []
  for (let frame = 0; frame <= 360; frame++) {
    const {l, r} = blocking(frame)
    const {soles} = sample(frame)
    for (const [index, sole] of [[0, l], [2, r]]) {
      if (sole[1] === 0) planted.push(soles[index])
      if (sole[1] <= -.024) lifted.push(soles[index])
      radii.push(soles[index + 1])
    }
    support.push(Math.max(soles[0], soles[2]))
  }
  const peak = [127, 344].map(frame => sample(frame).eruption)
  const dim = sample(127, 0)
  const bright = sample(127, 1)
  const before = sample(181)
  const [flux, area] = sample(182).impactLight
  const irradiance = distance => flux / (area + distance ** 2)
  const recovery = sample(203)
  const replay = sample(181, .65, .47)
  return {
    contact: {
      plant_min: Math.min(...planted),
      lift_max: Math.max(...lifted),
      support_min: Math.min(...support)
    },
    lighting: {
      pulse_min: Math.min(...peak),
      idle_max: Math.max(...[0, 110, 330].map(frame => sample(frame).eruption)),
      intensity_gain: bright.eruption - dim.eruption,
      source_gain: bright.ventLight - dim.ventLight,
      near_irradiance: irradiance(.2),
      suit_irradiance: irradiance(1.5),
      far_irradiance: irradiance(4)
    },
    effects: {
      prestrike_heat: Math.max(...[0, 111, 180].map(frame => sample(frame).heat)),
      peak_heat: before.heat,
      recovery_heat: recovery.heat,
      seek_error: Math.abs(before.heat - replay.heat)
    },
    detail: {
      ridge_radius_min: Math.min(...radii),
      ridge_radius_max: Math.max(...radii),
      ridge_variation: Math.abs(before.soles[1] - before.soles[3]),
      ridge_repeat_error: Math.max(...before.soles.map((value, i) => Math.abs(value - replay.soles[i])))
    }
  }
}
