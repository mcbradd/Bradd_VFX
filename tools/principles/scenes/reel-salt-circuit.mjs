import { decode, red } from '../reels.mjs'

export function measure() {
  const film = decode('salt-circuit', [40, 96, 120, 216, 240])
  const impact = [39, 62, 53, 76]
  return {
    water: {
      reflection_red_percent: film.share(40, [31, 83, 37, 92], red),
      reflection_alignment_pp: Math.abs(
        film.centerX(40, [31, 83, 37, 92], red) - film.centerX(40, [31, 72, 37, 82], red),
      ),
    },
    contact: { blink_contrast: film.motion(96, 120, [60, 33, 66, 40]) - film.motion(96, 120, [60, 42, 66, 49]) },
    lighting: { visor_contrast: film.luma(96, [56, 31, 59, 42]) - film.luma(96, [77, 19, 86, 39]) },
    effects: { strike_warm_shift: film.chroma(240, impact) - film.chroma(216, impact) },
    detail: { helmet_edges: film.edges(96, [63, 4, 79, 17]) },
  }
}
