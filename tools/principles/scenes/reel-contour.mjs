import { decode, green } from '../reels.mjs'

export function measure() {
  const film = decode('contour', [40, 100, 120, 140])
  const grip = [46, 50, 54, 61]
  const spill = [53, 65, 58, 70]
  const skin = [61, 65, 66, 70]
  return {
    contact: {
      emerald_occlusion_pp: film.share(100, grip, green) - film.share(140, grip, green),
      closing_shadow: film.luma(100, grip) - film.luma(120, grip),
    },
    lighting: { setting_contrast: film.luma(40, [38, 30, 49, 43]) - film.luma(40, [77, 13, 94, 30]) },
    effects: { palm_glint_contrast: film.chroma(100, skin) - film.chroma(100, spill) },
    detail: { stone_edges: film.edges(40, [23, 68, 48, 88]) },
  }
}
