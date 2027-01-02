export const moduleSize = .03
export const wheels = [
  { x: -.48, y: .16, teeth: 48, spokes: 6, offset: 0, direction: 1 },
  { x: .6, y: .16, teeth: 24, spokes: 4, offset: Math.PI / 24, direction: -1 },
  { x: .6, y: .79, teeth: 18, spokes: 3, offset: Math.PI / 18, direction: 1 },
  { x: .6, y: -.56, teeth: 24, spokes: 5, offset: 0, direction: 1 },
  { x: -.48, y: -.92, teeth: 24, spokes: 4, offset: Math.PI / 24, direction: -1 }
]
export const pitchRadius = wheel => wheel.teeth * moduleSize / 2
export const polish = { width: .019, lift: .19 }
const keyAngle = Math.atan2(6, 5)

// Reference value at the visible face with the fine grain filtered out.
export function wheelFinish(radius, pitch) {
  const distance = Math.abs(radius - pitch)
  const t = Math.min(1, distance / polish.width)
  const brush = Math.max(0, Math.min(1, (distance - .02) / .058))
  const fade = value => value * value * (3 - 2 * value)
  return 1 - .11 * fade(brush) + polish.lift * (1 - fade(t))
}

export function gearAt(elapsed, gain, variant) {
  const time = variant === 1 ? Math.floor(elapsed * 5) / 5 : elapsed
  const drive = time * (2 * Math.PI) / 18 * gain * (variant === 2 ? -1 : 1)
  return wheels.map((wheel, i) => {
    const angle = wheel.offset + drive * (wheel.direction * 48 / wheel.teeth)
    // The jewel sits on the positive local X axis under the workshop key.
    const incidence = Math.max(0, Math.cos(angle - keyAngle))
    return {
      angle, highlight: .04 + .44 * incidence ** 5,
      depth: variant === 3 ? .34 + i * .16 : 0,
      bridge: variant === 3 ? .52 : .164
    }
  })
}
