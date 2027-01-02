// Tide Pools uses metres and seconds. The 128² field stores heights as
// 450 steps per metre, with 128 at mean sea level.
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => x * x * (3 - 2 * x)

// An exposed shelf sheds broken foam as the crest falls. In deeper water
// the usual breaker and submerged air fields take over.
export function retreatFoam(height, peak, bed, gain) {
  const depth = height - bed
  if (gain <= 0 || peak <= height || depth <= 0 || depth >= .42) return 0
  const fall = smooth(clamp((peak - height - .008) / .12))
  const edge = smooth(clamp(depth / .025)) * smooth(clamp((.42 - depth) / .35))
  return .6 * edge * fall * clamp(gain)
}

// Use the same support offsets measured on the oriented scan at entry
// and at rest. The bed stops the descent after the transfer of momentum.
export function stoneHeight(age, surface, support, settled, speed, gravity) {
  if (age < 0) return surface + support - speed * age - .5 * gravity * age * age
  return Math.max(-.8 + settled, surface + support - speed * age / (1 + 3.1 * age))
}

// Store independent film and pore lifetimes. A seek can reconstruct any
// deposit solely from the crossing time, rather than an accumulated fade.
export function sprayCoverage(age, amount) {
  if (age < 0 || age >= 10) return [0, 0]
  const film = clamp(1 - age / 2.4)
  return [amount * (1 - age / 10), amount * film * (.78 + .22 * film)]
}

// The free surface smooths the reflected normal over grain. The mineral
// substrate still retains its own normal beneath the clearcoat.
export function mineralResponse(coat, submerged, pore) {
  const cover = coat * (1 - submerged)
  return [cover, 1 - cover * (.76 - .18 * pore)]
}

// Sample the same response at the ends of the porosity range for the
// shader's linear interpolation, including the dry and submerged limits.
export const filmNormals = [
  mineralResponse(0, 0, 0)[1],
  mineralResponse(1, 0, 0)[1],
  mineralResponse(1, 0, 1)[1]
]

const eddy = { x: .028, z: .018, xCycles: 6, zCycles: 8, period: 18 }
const frequency = cycles => cycles * 2 * Math.PI / eddy.period
export function laceOffset(x, z, time) {
  return [
    eddy.x * Math.sin(13 * z + time * frequency(eddy.xCycles)),
    eddy.z * Math.cos(17 * x - time * frequency(eddy.zCycles))
  ]
}

// Both materials use the same phase, so their lace meets as the wave
// crosses the exposed mineral surface.
export const contactLace = `
 vec3 contactLace(sampler2D bubbles,vec3 p,float t){
  vec2 st=p.xz+vec2(.58,-.73)*p.y;
  vec2 eddy=vec2(${eddy.x},${eddy.z})*vec2(sin(13.*st.y+t*${frequency(eddy.xCycles)}),
   cos(17.*st.x-t*${frequency(eddy.zCycles)}));
  vec2 warp=texture2D(bubbles,mat2(.33,.24,-.24,.33)*st).rg-.5;
  st+=.15*warp;
  vec3 rim=texture2D(bubbles,(st+eddy)*1.52).rgb;
  return mix(rim,texture2D(bubbles,mat2(1.63,-.89,.89,1.63)*(st+eddy)).rgb,
             smoothstep(-.28,.21,warp.x));
 }`

// Amplitude in metres, wave vector in radians/metre, integer cycles
// per loop and phase. Bend the fronts in world space before summing.
const wind = [
  [.0043, 2.7, 7.6, 15, .4], [.0038, -5.9, 8.3, 17, 2.8],
  [.0031, 8.6, 6.4, 18, 4.7], [.0032, -1.3, 12.9, 20, 1.2],
  [.0026, -12.7, 4.6, 21, 5.4], [.0023, 6.1, 14.3, 22, 3.6],
  [.0021, 16.4, -3.7, 23, .9], [.0018, -9.4, 16.2, 24, 2.1],
  [.0015, 13.7, 13.1, 25, 4.2], [.0014, -18.6, -8.2, 26, 5.8]
]
const swell = [
  [.047, .41, 2.17, 11, .2], [.041, -1.21, 2.83, 13, 2.1],
  [.032, 1.68, 2.52, 14, 4.6], [.025, -.83, 4.09, 16, 1.4],
  [.018, 3.57, 1.93, 17, 3.8], [.015, -3.68, 3.07, 18, 5.2]
]
function bent(x,z) {
  return [x+.095*Math.sin(1.72*z+.74*x)+.045*Math.cos(2.68*x-1.35*z),
          z+.083*Math.cos(1.97*x-.52*z)+.052*Math.sin(2.43*z+1.23*x)]
}
export function windHeight(x,z,t) {
  const [u,v]=bent(x,z)
  let h=0
  for(const [a,k,l,n,b] of wind)h+=a*Math.sin(k*u+l*v+b-n*t)
  return h
}

// Cache spatial quadrature for the 12 Hz wetness history. Random seeks
// then only require one sine/cosine pair per band per history sample.
export function windHistory() {
  const stride=2*wind.length, basis=new Float32Array(128*128*stride)
  const phase=new Float32Array(stride)
  for(let i=0,j=0;i<16384;i++){
    const [u,v]=bent(((i%128)-63.5)/12.8,((i>>7)-63.5)/12.8)
    for(const [a,k,l,,b] of wind){
      basis[j++]=a*Math.sin(k*u+l*v+b)
      basis[j++]=a*Math.cos(k*u+l*v+b)
    }
  }
  return {
    set(t){
      for(let i=0;i<wind.length;i++){
        const angle=wind[i][3]*t
        phase[i*2]=Math.cos(angle)
        phase[i*2+1]=-Math.sin(angle)
      }
    },
    at(i){
      let h=0
      for(let j=0;j<stride;j++)h+=basis[i*stride+j]*phase[j]
      return h
    }
  }
}
const spectrum = waves => waves.map(([a,k,l,n,b]) =>
  `${a}*sin(dot(q,vec2(${k},${l}))+${b}-${n}.*t)`).join('+')
export const windGLSL = `
 vec2 bent(vec2 p){
  return p+vec2(.095*sin(1.72*p.y+.74*p.x)+.045*cos(2.68*p.x-1.35*p.y),
                .083*cos(1.97*p.x-.52*p.y)+.052*sin(2.43*p.y+1.23*p.x));
 }
 float windHeight(vec2 q,float t){return ${spectrum(wind)};}
 float offshore(vec2 q,float t){return ${spectrum(swell)};}
 vec4 offshore(vec2 q,vec4 t){return ${spectrum(swell)};}
`
