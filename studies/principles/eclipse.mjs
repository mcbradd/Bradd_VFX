// One age drives the knot, downstream wake and halo. Angles in radians,
// lengths in disc units. Keep the radius monotone during the dissipating tail.
const lifetime = 2.15
const travel = 1.36
const outerRadius = 3.72
const angularRate = 0.42
const haloFraction = 0.43
const trailWidth = 2.3
const leadingWidth = 10.0
const radialWidth = 5.8

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function eclipseState(age, launchAngle = 0) {
  const progress = Math.max(0, Math.min(1, age / lifetime))
  const radius = outerRadius - travel * progress
  const emission = age >= 0 ? 1 - smoothstep(0.48, 1, progress) : 0
  // Integral of angularRate * (outerRadius / radius)^1.5 for linear infall.
  const angle = launchAngle + 2 * lifetime * angularRate * outerRadius / travel *
    (Math.sqrt(outerRadius / radius) - 1)
  return [radius, angle, emission, haloFraction * emission]
}

// Sample the same azimuthal transfer used by the shader. The approaching
// edge is tight and the receding tail broad. Cosine keeps the seam closed.
export function eclipseArc(offset) {
  const width = Math.sin(offset) < 0 ? trailWidth : leadingWidth
  return Math.exp(-width * (1 - Math.cos(offset)))
}

export const eclipseGas = `
uniform vec4 flareState;
float flareArc(float offset) {
  float width = sin(offset) < 0. ? ${trailWidth} : ${leadingWidth.toFixed(1)};
  return exp(-width * (1. - cos(offset)));
}
float flareField(float angle, float radius, float turbulence) {
  if (flareState.z == 0.) return 0.;
  float delta = radius - flareState.x;
  float offset = angle - flareState.y + 2.6 * delta;
  float radial = ${radialWidth} * (delta + .14 * (turbulence - .5));
  return exp(-radial * radial) * flareArc(offset);
}
`
