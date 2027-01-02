// The station's wind pulse crosses the waterline and changes the damp fringe.
// A single phase drives both shaders. The motion is a pure function of time.
export function brineResponse(time, light) {
  const phase = time * 2.6
  const pulse = Math.sin(phase)
  const azimuth = Math.atan2(.32, -.64) - light
  return {
    pulse,
    shoreOffset: .043 * pulse,
    sunX: Math.cos(azimuth),
    sunZ: Math.sin(azimuth),
    radiance: .095 + .023 * pulse
  }
}

// The receiver is the rebuilt tidal bar. The shadow remains on its triangles
// even when a lifted boot passes over the uneven edge of a salt deposit.
export function bootContact(ankleX, ankleZ, passing, yaw, scale) {
  const toe = .032 * scale
  return {
    x: ankleX - toe * Math.sin(yaw),
    z: ankleZ - toe * Math.cos(yaw),
    opacity: .44 - .39 * passing
  }
}

function smoothUnit(t) {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

// Both the airborne and deposited fractions sample the same loose seam at
// birth. Integrating recent contacts by age makes the coating seekable.
export function powderResponse(z) {
  const loading = smoothUnit((z - .3) / 1.45)
  return {loading, release: 1 + .18 * loading}
}

export function panelDeposit(time, path) {
  let total = 0
  for (let i = 0; i < 12; i++) {
    const age = i / 12
    total += powderResponse(path(time - age).z).loading * Math.exp(-age * 1.15)
  }
  return total / 12
}

const saltCoverage = {low: .46, high: 1.34, fine: .32, coarse: .79, strength: .28}
export function coatingFraction(height, grain, deposit) {
  const {low, high, fine, coarse, strength} = saltCoverage
  const lower = 1 - smoothUnit((height - low) / (high - low))
  const grains = smoothUnit((grain - fine) / (coarse - fine))
  return strength * deposit * lower * (.36 + .64 * grains)
}

export const coatingGLSL = `
  float coatingFraction(float height, float grain, float deposit) {
    float lower=1.-smoothstep(${saltCoverage.low},${saltCoverage.high},height);
    float grains=smoothstep(${saltCoverage.fine},${saltCoverage.coarse},grain);
    return ${saltCoverage.strength}*deposit*lower*(.36+.64*grains);
  }`
