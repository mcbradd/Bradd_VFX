// Table-space viewing distance is measured in meters. Ground coordinates are
// meters in the original tile, so seams and changes of LOD share one phase.
const relief = Object.freeze({
  near: 0.8,
  range: 2.4,
  haze: 0.16,
  sunward: 0.72,
  grain: 0.064,
  frequency: 0.052,
  footprint: 24,
  crest: 0.12
})

const clampUnit = value => Math.min(1, Math.max(0, value))
function smooth(value) {
  const t = clampUnit(value)
  return t * t * (3 - 2 * t)
}

export function hazeWeight(distance, light) {
  return relief.haze * smooth((distance - relief.near) / relief.range)
    * (relief.sunward + (1 - relief.sunward) * clampUnit(light))
}

export function grainFraction(x, z, footprint, slope) {
  const phase = relief.frequency * (x * 0.91 + z * 0.41)
  const grain = Math.sin(phase + 1.4 * Math.sin(relief.frequency * z * 0.7) + Math.sin(relief.frequency * (x - z) * 0.36))
  return grain * relief.grain * (1 - smooth(footprint / relief.footprint))
    * (0.45 + 0.55 * clampUnit(slope))
}

export function glint(coverage, crest, daylight, animated) {
  if (!animated) return 0
  return relief.crest * coverage * smooth((crest - 0.35) / 0.6) * clampUnit(daylight)
}

// Numeric parameters are shared with the offline probe. The fragment stage
// blends before contour, grid, radar and stream overlays in linear light.
export const terrainShader = {
  vertex: 'out float reliefDistance;',
  vertexBody: 'reliefDistance = length((modelViewMatrix * vec4(position, 1.0)).xyz);',
  fragment: 'in float reliefDistance;',
  shade: `
#if !defined(RELIEF_CLASS) && !defined(RELIEF_IMAGERY)
  float grainFootprint = max(length(dFdx(v_tl.xz)), length(dFdy(v_tl.xz)));
  float grainPhase = ${relief.frequency} * dot(v_tl.xz, vec2(0.91, 0.41));
  float grain = sin(grainPhase + 1.4 * sin(${relief.frequency} * v_tl.z * 0.7)
                    + sin(${relief.frequency} * (v_tl.x - v_tl.z) * 0.36));
  float detail = grain * ${relief.grain} * (1.0 - smoothstep(0.0, ${relief.footprint}.0, grainFootprint))
               * (0.45 + 0.55 * clamp(length(nxz), 0.0, 1.0));
  float haze = ${relief.haze} * smoothstep(${relief.near}, ${relief.near + relief.range}, reliefDistance)
             * mix(${relief.sunward}, 1.0, clamp(dot(n, u_lightDir), 0.0, 1.0));
  if (u_slopeClasses == 0.0 && u_debugLod == 0.0 && u_additive == 0.0 && u_xrSrgb == 0.0) {
    lit = mix(lit * (1.0 + detail), vec3(0.31, 0.39, 0.46) * u_kDim, haze);
  }
#endif`,
  water: `
#if !defined(RELIEF_CLASS) && !defined(RELIEF_IMAGERY)
    if (u_slopeClasses == 0.0 && u_debugLod == 0.0 && u_additive == 0.0 && u_xrSrgb == 0.0) {
      float glint = ${relief.crest} * smoothstep(0.35, 0.95, crest) * clamp(u_lightDir.y, 0.0, 1.0);
      water += vec3(0.68, 0.88, 1.0) * glint;
    }
#endif`
}
