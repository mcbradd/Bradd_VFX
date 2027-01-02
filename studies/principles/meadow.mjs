const tau = Math.PI * 2
const {sin, cos, hypot} = Math
const tip = [0.43, 0.1, 0.16]
const curvature = 0.52
const shortening = 0.3
const resistance = 0.18

export function postDetails(index) {
  return {
    width: 0.118 + 0.018 * sin(index * 2.37),
    height: 1.63 + 0.095 * sin(index * 1.83),
    phase: (index * 0.61803398875) % 1,
    lean: 0.07 * sin(index)
  }
}

export function windState(time, gain, weather) {
  return {phase: time * tau / 18, force: gain, weather}
}

// Use the same weather parameters for all materials, including the shadow pass.
const breeze = [0.54, 0.47]
const gale = [1.7, 0.59]
const ripple = [0.25, 1.32]
const flutter = 0.17

function resisted(wind) {
  return wind / (1 + resistance * Math.abs(wind))
}

export function windAt(x, z, {phase, force, weather}) {
  if (weather === 1) return 0
  if (weather === 3) return resisted(force * (ripple[0] + ripple[1] * sin(hypot(x,z) * 3.2 - phase * 11)))
  const profile = weather === 2 ? gale : breeze
  const gust = sin(x * 1.52 + z * 0.64 - phase * 6 + 0.65 * sin(z * 1.1 + phase * 2))
  return resisted(force * (profile[0] + profile[1] * gust + flutter * sin(z * 3.1 + x * 2.9 - phase * 13)))
}

export function bladeOffset(lean, height, fraction) {
  const bend = lean * fraction * fraction
  return [tip[0] * bend * height, -tip[1] * Math.abs(bend) * bend * height / (1 + shortening * bend * bend), tip[2] * bend * height]
}

export function bladeNormal(lean, height, depth, angle, fraction) {
  const bend = lean * fraction * fraction
  const slope = 2 * lean * fraction * height
  const rise = height - 2 * tip[1] * Math.abs(bend) * slope / (1 + shortening * bend * bend) ** 2
  const forward = 2 * curvature * fraction * depth + slope * (tip[0] * sin(angle) + tip[2] * cos(angle))
  const length = hypot(rise, forward)
  return [sin(angle) * rise / length, -forward / length, cos(angle) * rise / length]
}

export function dryness(x,z) {
  return 0.5 + 0.28 * sin(1.21*x + 0.62*z) + 0.22 * cos(1.43*z - 0.77*x)
}

export const bladeShape = `
  vec3 root=instanceMatrix[3].xyz;
  float wave=0.;
  if(weather==3.){
    wave=${ripple[0]}+${ripple[1]}*sin(length(root.xz)*3.2-phase*11.);
  }else if(weather!=1.){
    float offset=dot(root.xz,vec2(1.52,.64));
    float gust=sin(offset-phase*6.+.65*sin(root.z*1.1+phase*2.));
    float flutter=${flutter}*sin(root.z*3.1+root.x*2.9-phase*13.);
    wave=weather==2.?${gale[0]}+${gale[1]}*gust+flutter:${breeze[0]}+${breeze[1]}*gust+flutter;
  }
  float load=force*wave;
  float lean=load/(1.+${resistance}*abs(load));
  float bend=position.y*position.y*lean;
  float bladeLength=length(instanceMatrix[1].xyz);
  // Limit vertical shortening as the gust builds so the upper blade cannot fold back.
  float compression=1.+${shortening}*bend*bend;
  vec3 windOffset=vec3(${tip[0]},-${tip[1]}*abs(bend)/compression,${tip[2]})*bend*bladeLength;
  transformed+=transpose(mat3(instanceMatrix))*windOffset/
    vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
`

// Differentiate the quadratic offset along the blade before projecting its normal.
// The transverse direction comes from the instance, including its azimuth.
export const bladeLighting = `
  vec3 tangent=instanceMatrix[1].xyz+instanceMatrix[2].xyz*(${2*curvature}*position.y);
  tangent+=vec3(${tip[0]},-${2*tip[1]}*abs(bend)/(compression*compression),${tip[2]})*(2.*position.y*lean*bladeLength);
  vNormal=normalize(mat3(viewMatrix)*cross(instanceMatrix[0].xyz,tangent));
  dryTip=.5+.28*sin(1.21*root.x+.62*root.z)+.22*cos(1.43*root.z-.77*root.x);
`
