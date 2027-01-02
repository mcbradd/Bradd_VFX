// The atlas stores the intact plate and four alternate 144 px ear-cup crops.
export const frameCount = 32
export const frameMs = 1000 / 16
export const cropSize = 144
export const cropX = 320
export const cropY = 83
export const flowStride = (68 * 44 + 18 * 19) * 2

export function platePosition(index, separateOpening) {
  const sheet = index >> 3
  const row = index % 8 - (separateOpening && index > 0 && sheet === 0 ? 1 : 0)
  const y = row * 352
  return {
    sheet, y,
    crops: [[544,y], [688,y], [544,y+cropSize], [688,y+cropSize], [cropX,y+cropY]]
  }
}

export function exposure(elapsedMs, available, moving) {
  const elapsed = Math.max(0, elapsedMs)
  const whole = Math.floor(elapsed / frameMs)
  const next = whole % available
  const adjacent = next + 1 < available || available === frameCount
  const middle = moving && adjacent && elapsed >= (whole + .5) * frameMs
  return {next, adjacent, middle, completedMs: (whole - next) * frameMs}
}

export function registration(row) {
  const [[a,b,x],[c,d,y]] = row.transform
  const u = cropX + cropSize/2
  const v = cropY + cropSize/2
  return {
    displacement: Math.hypot((a-1)*u+b*v+x, c*u+(d-1)*v+y),
    rigidError: Math.max(Math.abs(a-d), Math.abs(b+c), Math.abs(a*d-b*c-1))
  }
}

// Compare unscaled, decoded RGBA crops. A per-channel mean detects a cast
// that a single absolute error can hide. Gradients retain fine screw edges.
export function inspectCrop(candidate, reference) {
  const length = cropSize * cropSize * 4
  if (candidate.length !== length || reference.length !== length) throw Error('Invalid ear-cup crop')
  const bias = [0,0,0]
  let interior = 0, seam = 0, outside = 0, discPixels = 0, seamPixels = 0
  let sourceEnergy = 0, repairedEnergy = 0
  for (let y=0; y<cropSize; y++) {
    for (let x=0; x<cropSize; x++) {
      const radius2 = (x-72)**2 + (y-72)**2
      const at = (y*cropSize+x)*4
      if (radius2 < 46**2) discPixels++
      else if (radius2 <= 62**2) seamPixels++
      for (let channel=0; channel<3; channel++) {
        const i = at + channel
        const delta = candidate[i] - reference[i]
        if (radius2 < 46**2) {
          interior += Math.abs(delta)
          bias[channel] += delta
        } else if (radius2 <= 62**2) seam += Math.abs(delta)
        else outside = Math.max(outside, Math.abs(delta))
        if (radius2 < 44**2) {
          sourceEnergy += (reference[i+4] - reference[i])**2
          repairedEnergy += (candidate[i+4] - candidate[i])**2
        }
      }
    }
  }
  return {
    error: interior / (3*discPixels),
    maximumBias: Math.max(...bias.map(value => Math.abs(value)/discPixels)),
    seam: seam / (3*seamPixels),
    outside,
    gradient: Math.sqrt(repairedEnergy / sourceEnergy)
  }
}
