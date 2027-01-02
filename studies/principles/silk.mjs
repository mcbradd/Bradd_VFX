const tau = 2 * Math.PI
const {sin, cos} = Math
export const supportRadius = 0.79
export const supportLamp = [1.6, 2.75, -1.2]
export const drapeWidth = 3.72
export const seamWidth = 0.026
const bounce = 0.105
const grazing = 0.082
const reach = 0.37

export function drapePose(time, gain, variant) {
  const phase = time * tau / 18
  const x = 0.29 * sin(phase * 3)
  const y = 1.62 + 0.13 * sin(phase * 2 - 0.7)
  const wind = gain * (variant === 3 ? 1.65 : variant === 2 ? 0.56 : 1)
  // Faster folds turn more loose threads into the rim light.
  const glint = grazing * (0.76 + 0.24 * Math.min(wind, 1))
  const fill = bounce * (0.9 + 0.1 * cos(phase * 2 - 0.7))
  return {phase, x, y, wind, fill, glint}
}

function falloff(value) {
  const t = Math.max(0, Math.min(1, (value - supportRadius) / reach))
  return 1 - t * t * (3 - 2 * t)
}

export function contactFill(distance, span, pose) {
  return pose.fill * falloff(distance) * falloff(span)
}

export function shadeDrape(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader = 'varying vec3 clothWorld;\n' +
    shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      clothWorld=(modelMatrix*vec4(transformed,1.)).xyz;
    `)
  shader.fragmentShader = `
    varying vec3 clothWorld;
    uniform vec3 supportCenter;
    uniform float goldBounce,threadGlint;
  ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
    // The reflected gold fades at the edge of the support as the hem swings free.
    float radius=length(clothWorld-supportCenter);
    float span=length(vMapUv-.5)*${drapeWidth};
    float contact=1.-smoothstep(${supportRadius},${supportRadius+reach},radius);
    contact*=1.-smoothstep(${supportRadius},${supportRadius+reach},span);
    vec3 rimDir=normalize(mat3(viewMatrix)*(vec3(${supportLamp.join(',')})-clothWorld));
    float grazing=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
    float incidence=clamp(dot(normal,rimDir)*.5+.5,0.,1.);
    float edgeDistance=(.5-max(abs(vMapUv.x-.5),abs(vMapUv.y-.5)))*${drapeWidth};
    float binding=1.-smoothstep(${seamWidth*.65},${seamWidth},edgeDistance);
    float thread=1.-smoothstep(.14,.44,abs(fract(edgeDistance*160.)-.5));
    outgoingLight+=diffuseColor.rgb*vec3(1.,.73,.36)*(contact*goldBounce);
    outgoingLight+=vec3(1.,.87,.70)*threadGlint*grazing*incidence*(.42+.58*binding);
    outgoingLight*=1.-binding*(.10+.09*thread);
    #include <opaque_fragment>
  `)
}
