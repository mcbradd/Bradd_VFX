// The wheel, ground and salt release use this same mould. Angle increases
// from +Y towards +Z in wheel space. Width is measured from the wheel midline.
export const ribs=18
export const pitch=2*Math.PI/ribs
export const sections=[
  // width, radial crown, sweep angle, angular half-width
  [.006,.650,.135,.078],
  [.058,.650,.098,.076],
  [.109,.647,.030,.089],
  [.149,.639,-.047,.089],
  [.178,.616,-.110,.085],
  [.200,.589,-.147,.086],
  [.212,.557,-.177,.089]
]
export function ribPhase(width){
  for(let j=1;j<sections.length;j++){
    const a=sections[j-1],b=sections[j]
    if(width<=b[0])return a[2]+(b[2]-a[2])*(width-a[0])/(b[0]-a[0])
  }
  return sections.at(-1)[2]
}
