// All distances are in the assembly's local scene units.
export const tipRadius = 1.38
export const intakeRadius = 1.41
export const seal = { radius: 1.405, thickness: .018 }
export const shaftCenter = -.18
export const hubHalfLength = .115
export const shaftHalfLength = 1.02
export const vaneCounts = [22, 28, 32, 26]
export const guard = { start: 1.29, end: 1.37, lift: .19 }
export const inlet = { x: .78, y: .54, z: 1.38 }

export function vaneFinish(stage, blade) {
  const wear = .055 * Math.sin(blade * 2.19 + stage * 1.7)
  return [1 + wear, .99 + wear, .97 + wear]
}

export function turbineAt(time, gain, variant) {
  const phase = time * (2 * Math.PI) / 18
  const travel = variant === 2 ? .64 : 0
  const open = variant === 3 ? .5 - .5 * Math.cos(phase) : 0
  // Integrate the instantaneous speed over an integer number of revolutions.
  const turns = (variant === 1 ? 16 : 2) * gain
  const revolutions = Math.round(turns)
  const swing = turns - revolutions - (variant === 1 ? 12 * gain : 0)
  const angle = revolutions * phase + swing * Math.sin(phase)
  const speed = (revolutions + swing * Math.cos(phase)) * Math.PI / 9
  const stages = vaneCounts.map((_, i) => ({
    z: .64 - .48 * i + travel * (1.5 - i),
    angle: (i % 2 ? 1 : -1) * angle
  }))
  // Average the blade shadow over the exposure as the vane frequency rises.
  const ray = Math.atan2(-inlet.x, inlet.y)
  const crossing = vaneCounts[0] * (ray - stages[0].angle)
  const attenuation = 1 / Math.sqrt(1 + (speed * vaneCounts[0] * .029) ** 2)
  const transmission = .74 - .19 * Math.cos(crossing) * attenuation
  return { stages, speed, travel, open, transmission, shaftScale: 1 + travel * 1.5 }
}
