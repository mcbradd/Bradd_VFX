import { decode, red, blue } from '../reels.mjs'

export function measure() {
  const film = decode('last-orders', [100, 120, 180, 220])
  const cats = [62, 74, 76, 82]
  return {
    water: { water_motion: film.motion(180, 220, [87, 19, 98, 59]) },
    contact: {
      seated_pair_percent: Math.min(film.share(180, cats, red), film.share(180, cats, blue)),
      paired_faces_percent: Math.min(film.share(220, [67, 59, 72, 70], red), film.share(220, [67, 59, 72, 70], blue)),
    },
    lighting: { lantern_contrast: film.luma(180, [19, 29, 24, 39]) - film.luma(180, [79, 20, 85, 35]) },
    effects: { rain_motion: film.motion(100, 120, [72, 12, 88, 39]) },
    detail: { deck_edges: film.edges(180, [44, 74, 57, 83]) },
  }
}
