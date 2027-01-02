import { decode } from '../reels.mjs'

export function measure() {
  const film = decode('still-water', [40, 100, 120])
  return {
    water: { wake_edges: film.edges(120, [29, 82, 50, 90], true) },
    contact: {
      foot_ink_percent: film.share(100, [39, 76, 45, 84], y => y < 72),
      splash_paper_percent: film.share(100, [36, 81, 44, 85], y => y > 180),
    },
    lighting: { sky_contrast: film.luma(40, [52, 9, 62, 24]) - film.luma(40, [15, 38, 29, 55]) },
    effects: { wing_motion_contrast: film.motion(100, 120, [33, 11, 59, 48]) - film.motion(100, 120, [83, 12, 93, 25]) },
    detail: { bank_edges: film.edges(40, [6, 56, 29, 69]) },
  }
}
