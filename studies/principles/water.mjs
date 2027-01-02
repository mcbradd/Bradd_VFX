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
  return texture2D(bubbles,(st+eddy)*1.52).rgb;
 }`
