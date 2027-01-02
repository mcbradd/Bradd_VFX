// Contour's hand and signet use the same registration units as the 912 × 608 plate.
export const palmDepth = [
  [80,-29],[85,-23],[90,-18],[95,-9],[100,4],[110,24],[120,79],
  [126,127],[135,170],[137,174],[140,182],[145,187],[150,192],[159,190]
]

export function seatDepth(frame, depth) {
  // Fit the two short gaps during lift and closure along the optical axis.
  // The simultaneous scale change keeps every projected vertex registered.
  const lift = Math.exp(-(((frame-115)/3)**2))
  const closure = Math.exp(-(((frame-136)/3)**2))
  return depth - 2.1*lift - 3.5*closure
}

export function palmLight(frame, intensity) {
  const exposure = Math.max(.12, 1-(frame-86)/49)
  const aperture = Math.max(0, Math.min(1, (117-frame)/32))
  return {exposure, beam: intensity*aperture*Math.min(1,exposure)}
}

const contact = {width: .24, shade: .36, bounce: .052}
const wear = {edge: .16, grain: .025}

// The CPU probes and the fragment program use the same measured shank envelope.
export function clearance(x, y, z) {
  const radial = Math.hypot(x/1.07, z+1.24)
  const front = .5 + .5*(z+1.24)/Math.max(radial, .0001)
  const half = .15 + .71*front**2.5
  return Math.hypot(Math.max(0, Math.abs(y)-half), Math.max(0, .7-radial, radial-.95))
}

export function palmResponse(distance) {
  const proximity = Math.exp(-((distance/contact.width)**2))
  return {visibility:1-contact.shade*proximity, bounce:contact.bounce*proximity}
}

export function finishAt(angle, across) {
  return 1-wear.edge*(1-across**2)+wear.grain*Math.sin(3*angle)
}

export const contactGLSL = `
  vec3 relative = (ringInverse * vec4(receiverP, 1.)).xyz;
  vec2 section = vec2(relative.x / 1.07, relative.z + 1.24);
  float radial = length(section);
  float front = .5 + .5 * section.y / max(.0001, radial);
  float halfWidth = .15 + .71 * pow(max(0., front), 2.5);
  vec2 gap = vec2(max(0., abs(relative.y)-halfWidth), max(0., max(.7-radial, radial-.95)));
  float proximity = exp(-dot(gap,gap)/${contact.width**2});
  float facing = max(0., dot(normalize(vNormal), directionalLights[0].direction));
  diffuseColor.rgb *= 1. - ${contact.shade} * proximity;
  diffuseColor.rgb += vec3(1.,.56,.16) * ${contact.bounce} * proximity * facing * ringExposure;
`

export const wearGLSL = `
  // A periodic harmonic keeps the two ends of the wrapped UV chart continuous.
  float across = 2. * st.y - 1.;
  float worn = 1. - ${wear.edge} * (1. - across * across)
    + ${wear.grain} * sin(18.84955592 * st.x);
  color *= mix(1., worn, engraved);
`
