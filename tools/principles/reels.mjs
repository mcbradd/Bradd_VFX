// Decode the published cuts at native resolution. Use source Y, Cb and Cr
// directly so color matrix conversion and display gamma cannot change a check.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const films = {
  contour: [912, 608, 16, 240],
  'last-orders': [912, 608, 16, 240],
  'forest-delivery': [912, 608, 16, 240],
  'still-water': [960, 544, 16, 240],
  'salt-circuit': [1280, 720, 24, 447],
}

export function decode(name, indices) {
  const [width, height, rate, count] = films[name]
  const file = name === 'salt-circuit' ? 'media/reel.mp4' : 'film.mp4'
  const path = fileURLToPath(new URL('../../atelier/' + name + '/' + file, import.meta.url))
  const metadata = execFileSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-show_entries',
    'stream=width,height,pix_fmt,avg_frame_rate,nb_frames', '-of', 'json', path,
  ], {encoding: 'utf8'})
  const [video] = JSON.parse(metadata).streams
  if (video.width !== width || video.height !== height || video.pix_fmt !== 'yuv420p' ||
      video.avg_frame_rate !== rate + '/1' || Number(video.nb_frames) !== count) {
    throw Error(name + ' changed its frame layout or cadence. Review the sampling windows.')
  }
  const selected = [...new Set(indices)].sort((a, b) => a - b)
  const selection = selected.map(n => 'eq(n,' + n + ')').join('+')
  const area = width * height
  const size = area * 3 / 2
  const bytes = execFileSync('ffmpeg', [
    '-v', 'error', '-xerror', '-threads', '2', '-i', path, '-map', '0:v:0',
    '-vf', "select='" + selection + "'", '-fps_mode', 'passthrough', '-frames:v', String(selected.length),
    '-pix_fmt', 'yuv420p', '-threads', '1', '-f', 'rawvideo', 'pipe:1',
  ], {maxBuffer: size * selected.length + 4096})
  if (bytes.length !== size * selected.length) throw Error(name + ' is missing a sampled frame')
  const frames = new Map(selected.map((n, i) => [n, bytes.subarray(i * size, i * size + size)]))

  // Seek back after the last sample. Start within the interval preceding the
  // target timestamp to avoid rounding up at non-integer frame durations.
  const first = selected[0]
  const timestamp = Math.max(0, (first - 0.25) / rate)
  const replay = execFileSync('ffmpeg', [
    '-v', 'error', '-xerror', '-ss', String(timestamp), '-threads', '2', '-i', path,
    '-map', '0:v:0', '-frames:v', '1', '-pix_fmt', 'yuv420p', '-threads', '1',
    '-f', 'rawvideo', 'pipe:1',
  ], {maxBuffer: size + 4096})
  if (!replay.equals(frames.get(first))) throw Error(name + ' changed after seeking back to frame ' + first)

  // Regions are [left, top, right, bottom] in percent of the native frame.
  function region(index, bounds, sample) {
    const frame = frames.get(index)
    const [left, top, right, bottom] = bounds.map((p, i) => Math.round(p * (i % 2 ? height : width) / 100))
    let sum = 0
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const offset = y * width + x
        const chroma = (y >> 1) * (width >> 1) + (x >> 1)
        sum += sample(frame[offset], frame[area + chroma], frame[area * 5 / 4 + chroma], offset, y)
      }
    }
    return sum / ((right - left) * (bottom - top))
  }

  function centroid(n, rect, mask, horizontal) {
    const coverage = region(n, rect, mask)
    if (!coverage) throw Error(name + ' has no target pixels at frame ' + n)
    const center = region(n, rect, (y, cb, cr, i, row) => {
      if (!mask(y, cb, cr)) return 0
      return horizontal ? i % width : row
    })
    return 100 * center / coverage / (horizontal ? width : height)
  }

  return {
    luma: (n, rect) => region(n, rect, y => y),
    chroma: (n, rect) => region(n, rect, (y, cb, cr) => cr - cb),
    motion: (a, b, rect) => region(a, rect, (y, cb, cr, i) => Math.abs(y - frames.get(b)[i])),
    edges: (n, rect, vertical = false) => region(n, rect, (y, cb, cr, i) => {
      const frame = frames.get(n)
      const down = Math.abs(y - frame[i + width])
      return vertical ? down : (down + Math.abs(y - frame[i + 1])) / 2
    }),
    share: (n, rect, mask) => 100 * region(n, rect, mask),
    centerY: (n, rect, mask) => centroid(n, rect, mask, false),
    centerX: (n, rect, mask) => centroid(n, rect, mask, true),
  }
}

export const red = (y, cb, cr) => cr > 154 && cr - cb > 50
export const blue = (y, cb, cr) => cb > 145 && cb - cr > 35
export const green = (y, cb, cr) => cr < 115 && cb - cr > 40 && cb < 149
