// Picture units are measured in the 960 × 544 print. XYZ triples use picture
// x, downward picture y and depth along the unrotated carving's z axis.
export const lakeTilt = .23
export const framing = [
  {zoom: .96235, tx: 15.16, ty: 11.07},
  {zoom: 1.002, tx: -1.07, ty: -.43},
  {zoom: 1, tx: 0, ty: 0}
]
const sin = Math.sin(lakeTilt)
const cos = Math.cos(lakeTilt)
const depth = y => (y - 272) / Math.tan(lakeTilt)
const clamp = x => Math.max(0, Math.min(1, x))

// The same measured pose drives the toe carving and the surface disturbance.
const flightPose = [
  [80,617,184,351,454,378,459,0,0],[90,630,179,356,442,379,456,7,-6],
  [96,643,169,369,438,393,445,15,-16],[100,651,171,383,432,403,443,20,-20],
  [106,638,177,376,452,396,458,16,-8],[114,632,177,370,454,389,454,15,-3],
  [120,640,177,368,451,395,452,19,-5],[128,652,175,381,446,400,449,24,-10],
  [134,641,170,385,445,402,448,23,-14],[140,638,174,380,455,397,456,18,-5],
  [149,635,179,379,453,395,455,17,-3],[152,639,177,383,451,404,455,21,-6],
  [155,650,162,405,440,426,442,34,-20],[159,668,137,449,420,472,419,56,-49]
]
export function flightAt(frame) {
  let i = 0
  while (i + 1 < flightPose.length && flightPose[i + 1][0] < frame) i++
  const a = flightPose[i], b = flightPose[Math.min(i + 1, flightPose.length - 1)]
  const t = clamp((frame - a[0]) / (b[0] - a[0] || 1))
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t)
}

export function ankle(shot, foot, pose) {
  if (shot === 0) return [foot ? 453 : 416, 468, depth(469.1) + (foot ? 4 : -4)]
  return [pose[2 + foot * 2], pose[3 + foot * 2], depth(474) + foot * 6 - 3]
}

export function toe([x, y, z], i, flight) {
  const side = i - 1
  return flight
    ? [x - 14 + side * 4, y + 16 + i * 2, z + side * 11]
    : [x + (i === 0 ? -17 : 23 + i * 3), y + side * 2.3, z + side * 11]
}

// Invert the plate framing and rotate into the lake's horizontal XZ plane.
// The cast translation lies on that plane, so it cannot change toe clearance.
export function projectTip([x, y, z], shot) {
  const {zoom, tx, ty} = framing[shot]
  const offset = 272 - (272 - ty) / zoom
  return {
    x: (x - tx) / zoom - 480,
    z: ((y - 272) * sin + z * cos) / zoom - offset / sin,
    height: ((272 - y) * cos + z * sin) / zoom
  }
}

export function contacts(frame, shot) {
  if (shot === 2) return []
  const pose = shot === 1 ? flightAt(frame) : null
  return [0, 1].map(foot => {
    const root = ankle(shot, foot, pose)
    const tips = [0, 1, 2].map(i => projectTip(toe(root, i, shot === 1), shot))
    if (shot === 0) {
      // The planted toes fan from a 3.1-unit heel. Its underside can touch
      // the lake even if the narrower tips stand clear of the surface.
      const heel = projectTip(root, shot)
      heel.height -= 3.1 / framing[shot].zoom
      tips.push(heel)
    }
    const tip = tips.reduce((low, p) => p.height < low.height ? p : low)
    // The carved toe has a finite radius. Allow one unit of capillary rise.
    return {...tip, load: clamp((1 - tip.height) / 1.2)}
  })
}

// Solve each departure in the measured pose intervals once. No history is
// integrated during playback, including when the film is scrubbed backward.
function releases() {
  const events = []
  for (let i = 1; i < flightPose.length; i++) {
    const a = flightPose[i - 1][0], b = flightPose[i][0]
    const before = contacts(a, 1), after = contacts(b, 1)
    for (const foot of [0, 1]) {
      const start = before[foot], end = after[foot]
      if (!start.load || end.load) continue
      const time = a + (b - a) * (1 - start.height) / (end.height - start.height)
      const {x, z} = contacts(time, 1)[foot]
      events.push({time, x, z, foot, strength: .55 + .45 * start.load})
    }
  }
  return events
}
export const departures = releases()
export const markCount = 2 + departures.length

export function wake(event, frame) {
  const age = frame - event.time
  const energy = age < 0 ? 0 : event.strength * clamp(1 - age / 10.5) ** 2
  return {x: event.x, z: event.z, radius: 7 + 4 * Math.max(0, age), energy,
    grain: (event.foot * .37 + event.time * .067) % 1}
}

export function marks(frame, shot) {
  const result = contacts(frame, shot).map(({x, z, load}, foot) => ({
    x, z, radius: 10 + 1.35 * Math.sin(frame * .22 + foot), energy: load,
    grain: (foot + 1) * .29
  }))
  if (shot === 1) {
    for (const event of departures) result.push(wake(event, frame))
  }
  return result
}

// Horizontal projection of the broad key on the carved paper. The lip of
// each ripple catches the same light as the feathers facing that azimuth.
export function lakeKey(light) {
  return [.4 * Math.cos(light) + .72 * Math.sin(light), .72 * Math.cos(light) - .4 * Math.sin(light)]
}

export function lipReturn(energy, facing) {
  return energy * (.3472 + .434 * Math.max(0, facing))
}
