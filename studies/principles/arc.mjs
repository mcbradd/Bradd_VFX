export const terminal = { center: .87, radius: .105, tip: .77, height: 2.05 }
export const stations = [0, .5, 1]
export const lightOffsets = [0, .2, 0]

export function windingFinish(turn) {
  // The hottest turns are nearest the contact. Vary the oxide along the winding.
  const age = 1 - turn / 6
  const oxide = .13 * age + .026 * Math.sin(turn * 2.67)
  return [1 - oxide, 1 - oxide * 1.55, 1 - oxide * 1.8]
}

export function dischargeAt(time, gain, variant) {
  const clock = time * (variant === 1 ? 1 : 5) % 90
  const step = Math.floor(clock)
  const phase = clock - step
  const flash = .42 + .58 * Math.exp(-phase * 5)
  const power = flash * gain
  const front = phase / .75
  const pulse = distance => Math.exp(-40 * (distance - front) ** 2)
  const lights = stations.map((distance, index) => {
    const peak = index === 1 ? 19 : 10.5
    return power * peak * (.68 + .56 * pulse(distance))
  })
  const arrival = Math.min(1, Math.max(0, (phase - .65) / .1))
  const afterglow = arrival * arrival * (3 - 2 * arrival) * Math.exp(-5 * Math.max(0, phase - .75))
  const contacts = [
    gain * (.18 + .82 * Math.exp(-phase * 5)),
    gain * (.13 + .7 * afterglow)
  ]
  return { step, phase, power, lights, contacts, pulse }
}
