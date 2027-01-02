// Positions follow the room's window wall and the two ceiling fixtures.
export const fixtures = [[0, 3.8, -2], [0, 3.8, 1.8]]
export const lightModes = {
  day: { sun: [-7, 9, 5], sky: 2.7, power: 4.2, tint: 0xffe5bb, fill: 1.1, lamp: 5, exposure: 1.28 },
  golden: { sun: [-8, 4.5, 3], sky: 1.8, power: 5, tint: 0xffb85c, fill: 0.7, lamp: 8, exposure: 1.18 },
  night: { sun: [-7, 9, 5], sky: 0.7, power: 0.9, tint: 0x9baeff, fill: 0.4, lamp: 70, exposure: 1.15 }
}

export function windowLight(x, y, z, light) {
  const [sx, sy, sz] = light.sun
  const travel = (x + 5.03) / -sx
  const height = y + travel * sy
  const across = z + travel * sz
  const nearest = Math.min(Math.abs(across), Math.abs(across - 2.88), Math.abs(across + 2.88))
  // Include the horizontal and vertical mullions. Feather the light over
  // a few centimetres to avoid popping when a particle crosses a frame.
  const margin = Math.min(height - 1.15, 3.75 - height, 1.26 - nearest,
    Math.abs(height - 2.6) - 0.035, nearest - 0.035)
  return Math.max(0, Math.min(1, margin / 0.08))
}

export function fixtureLight(x, y, z, light) {
  let energy = 0
  for (const [lx, ly, lz] of fixtures) {
    const distanceSquared = (x - lx) ** 2 + (y - ly) ** 2 + (z - lz) ** 2
    energy += light.lamp / fixtures.length / (1 + distanceSquared)
  }
  return Math.min(1, energy / 35)
}

export function dustAt(index, seconds, light) {
  const phase = index * 1.71 + seconds * 0.13
  const x = Math.sin(index * 51.73) * 4.8 + 0.09 * Math.sin(phase)
  const y = 0.3 + (index % 29) / 8 + 0.08 * Math.sin(phase * 1.7)
  const z = Math.cos(index * 15.13) * 4 + 0.09 * Math.cos(phase)
  const direct = windowLight(x, y, z, light) * light.power / 5
  const reflected = fixtureLight(x, y, z, light)
  const opacity = 0.035 + 0.42 * direct + 0.29 * reflected
  return { x, y, z, direct, reflected, opacity }
}

const boards = [[199, 164, 119], [192, 154, 109], [207, 174, 131], [196, 161, 116]]
const grain = Array.from({ length: 256 }, (_, x) => Math.sin(x * 0.034) + 0.5 * Math.sin(x * 0.073))

export function floorPixels() {
  const pixels = new Uint8ClampedArray(1024 * 1024 * 4)
  for (let row = 0; row < 20; row++) {
    for (let col = -1; col < 4; col++) {
      const left = col * 256 + (row % 2) * 128
      const seed = (row + 1) * 7.113 + (col + 2) * 13.9
      const base = boards[(row * 3 + col + 4) % 4]
      const knotX = 42 + 168 * (0.5 + 0.5 * Math.sin(seed))
      const knotY = 14 + 24 * (0.5 + 0.5 * Math.cos(seed * 3))
      const hasKnot = Math.cos(seed * 2.4) > 0.22
      for (let y = 0; y < 52 && row * 52 + y < 1024; y++) {
        for (let x = Math.max(0, -left); x < Math.min(256, 1024 - left); x++) {
          const offset = ((row * 52 + y) * 1024 + left + x) * 4
          const distance = Math.min(x, 255 - x, y, 51 - y)
          const dy = y - knotY
          const dx = (x - knotX) * 0.4
          const knot = hasKnot ? Math.exp(-0.024 * (dx * dx + dy * dy)) : 0
          const bend = 1.4 * grain[x] + 5 * knot * Math.sign(dy)
          const phase = (y + bend + seed) * 0.76
          const fiber = 4.2 * Math.sin(phase) + 2.9 * Math.sin(phase * 2.8 + seed) + 2.7 * grain[x] + 2.4 * Math.sin(x * 0.084 + seed)
          const wear = 3 * Math.sin(seed) + 1.5 * Math.cos(x * 0.022 + seed)
          const joint = distance === 0 ? -27 : distance === 1 ? -7 : distance === 2 ? 3 : 0
          const value = fiber + wear + joint - 16 * knot
          for (let channel = 0; channel < 3; channel++) pixels[offset + channel] = base[channel] + value
          pixels[offset + 3] = 255
        }
      }
    }
  }
  return pixels
}
