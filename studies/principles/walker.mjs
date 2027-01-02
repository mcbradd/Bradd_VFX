// A tripod completes the weight transfer 0.09 cycles after touchdown.
export const transfer = 0.09
export const markLifetime = 1.24
export const markCount = 12
export const shoeRadius = 0.221
export const shoeLength = 0.103
export const shoeWidth = 0.071
export const sunlight = [-8, 6.4, -1.2]
const saturate = value => Math.min(1, Math.max(0, value))
const smooth = value => value * value * (3 - 2 * value)

// The gait solver works in the chassis frame. Store marks in the fixed route
// frame so translating the terrain, turning or seeking never drags a print.
export function landing(frame, pose) {
  const {x, z} = pose.target
  return {
    x: frame.x + frame.c * x + frame.s * z,
    z: frame.z + frame.c * z - frame.s * x,
    yaw: frame.yaw + pose.treadYaw,
    load: pose.load,
    slip: pose.slip
  }
}

// The three foot pads have a common radius and are 120 degrees apart.
export function shoeWeight(x, z, yaw) {
  const sector = Math.PI * 2 / 3
  const angle = Math.atan2(z, x) + yaw
  const shoe = angle - sector * Math.round(angle / sector)
  const radius = Math.hypot(x, z)
  const edge = Math.max(Math.abs(radius * Math.cos(shoe) - shoeRadius) - shoeLength,
    Math.abs(radius * Math.sin(shoe)) - shoeWidth)
  return 1 - smooth(saturate((edge + 0.012) / 0.024))
}

export function response(load, slip, age) {
  const skid = 1 + 0.32 * saturate(slip / 0.14)
  const pressure = Math.min(1.65, Math.sqrt(Math.max(0, load) / 450) * skid)
  const arrival = smooth(saturate(age * 12))
  const air = Math.pow(saturate(1 - age / 1.73), 1.6)
  const recovery = 1 - smooth(saturate((age - 0.32) / (markLifetime - 0.32)))
  return {
    opacity: 0.165 * pressure * arrival * air,
    grain: Math.sqrt(pressure),
    compression: Math.min(1, pressure) * arrival * recovery
  }
}

export function scattering(alignment) {
  return 0.88 + 0.44 * Math.pow(saturate(0.5 + 0.5 * alignment), 3)
}

// Shared shader expressions keep the scene's sampled coefficients in the
// same place as the numerical probes.
export const dustLighting = `
  float facing = dot(normalize(dustCenter - cameraPosition), sunDirection);
  float forward = clamp(.5 + .5 * facing, 0., 1.);
  float scatter = ${scattering(-1)} + ${(scattering(1) - scattering(-1)).toFixed(2)} * forward * forward * forward;
`

export const treadSurface = `
  float compression = 0.;
  float footprint = length(fwidth(treadPoint));
  float treadContrast = 1. - smoothstep(.006, .024, footprint);
  if (dot(treadPoint, treadPoint) < 36.) {
    for (int i=0; i<${markCount}; i++) {
      vec4 stamp = treadMarks[i];
      vec2 delta = treadPoint - stamp.xy;
      if (stamp.w <= 0. || dot(delta, delta) > .15 || dot(delta, delta) < .01) continue;
      float radial = length(delta);
      float angle = atan(delta.y, delta.x) + stamp.z;
      float shoe = mod(angle + 1.04719755, 2.0943951) - 1.04719755;
      vec2 pad = abs(radial * vec2(cos(shoe), sin(shoe)) - vec2(${shoeRadius}, 0.));
      vec2 rim = pad - vec2(${shoeLength}, ${shoeWidth});
      float edge = max(rim.x, rim.y);
      float band = 1. - smoothstep(-.012, .012, edge);
      // Four bars on the sole, spaced at 30 mm. Average their contrast
      // when a distant pixel spans several bars.
      float ribs = .72 + .28 * treadContrast * cos(209.43951 * (radial * cos(shoe) - .198));
      compression = max(compression, stamp.w * band * ribs);
    }
  }
  diffuseColor.rgb *= 1. - .32 * compression;
  roughnessFactor = mix(roughnessFactor, .77, compression);
`
