import { decode, red } from '../reels.mjs'

export function measure() {
  const film = decode('forest-delivery', [40, 100, 120, 140, 180, 220])
  const fruit = [43, 40, 63, 78]
  const backdrop = [66, 13, 82, 30]
  return {
    water: { fern_motion: film.motion(100, 120, [24, 12, 43, 31]) },
    contact: {
      berry_drop_pp: film.centerY(220, fruit, red) - film.centerY(180, fruit, red),
      paw_and_fruit_percent: Math.min(
        film.share(180, [46, 56, 51, 62], (y, cb, cr) => y > 75 && cb < 110 && cr < 140),
        film.share(180, [46, 56, 51, 62], red),
      ),
    },
    lighting: { shelter_to_sun: film.luma(220, backdrop) - film.luma(120, backdrop) },
    effects: { blink_contrast: film.motion(120, 140, [55, 34, 61, 39]) - film.motion(120, 140, [55, 48, 63, 52]) },
    detail: { knit_edges: film.edges(40, [43, 45, 51, 58]) },
  }
}
