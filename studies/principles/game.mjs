// Board dimensions, card thickness and resting height are in battlefield units.
export const tableTop = 0.04
export const cardBase = 0.085
export const cardWidth = 2.45
export const cardLength = cardWidth * 88 / 63
export const tableRoughness = 0.72

export function contact(position, angle) {
  const lift = Math.max(0, position.y - cardBase)
  return {
    x: position.x, z: position.z, angle,
    opacity: 0.32 / (1 + 3 * lift),
    spread: 1.06 + 0.22 * lift
  }
}

// A reflected band follows the burst's current radius and energy.
export function reflection(ring) {
  const energy = ring ? Math.max(0, Math.min(0.7, ring.opacity)) * 0.4 : 0
  return {
    x: ring?.x ?? 0, z: ring?.z ?? 0, radius: (ring?.scale ?? 1) * 0.825,
    color: [0, 1, 2].map(i => energy * (ring?.color[i] ?? 0))
  }
}

// Share the falloff between the renderer and the CPU probes.
export const bandWidth = 0.48
export function irradiance(reflected, x, z) {
  const distance = Math.hypot(x - reflected.x, z - reflected.z)
  const band = (distance - reflected.radius) / bandWidth
  return Math.max(...reflected.color) * Math.exp(-band * band)
}

export function lacquer(u, v) {
  const grain = Math.sin(v * 142 + 2.4 * Math.sin(u * 8 + v * 5))
  const wear = Math.sin(v * 44 + 3 * Math.sin(u * 5))
  const polish = Math.cos(u * 12 + v * 3)
  return Math.round(255 * (0.84 + 0.084 * grain + 0.048 * wear + 0.025 * polish))
}

export function finishMap(width, height) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4
      pixels[index + 1] = lacquer(x / width, y / height)
      pixels[index + 3] = 255
    }
  }
  return pixels
}
