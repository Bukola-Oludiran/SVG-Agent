import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import {
  openStage,
  scoreSwitch,
  switchMarks,
  distance,
  type Row,
} from '../performance/capture.mts'
import { presses } from './press.mts'

const names = ['gap', 'wedge', 'bound'] as const
const image = (buf: Buffer, x = 0, y = 0) =>
  `<image width="1920" height="1080" x="${x}" y="${y}" href="data:image/png;base64,${buf.toString('base64')}"/>`
const plate = (body: string, w = 1920, h = 1080) =>
  new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`,
  ).render()
const png = (out: string, frame: number) =>
  readFileSync(join(out, frame + '.png'))
// Probe the outside of the elbow through the exposed sector plus a
// margin on both sides. The M84 camera clips the entrance, so also
// run the exact same keys with a wider diagnostic camera.
function leaks(row: Row, angle: number, buf: Buffer) {
  const [cx, cy] = row.points.elbow!,
    [ex, ey] = row.points.rim!
  const { pixels } = plate(image(buf))
  const start = Math.atan2(ey - cy, ex - cx),
    scale = Math.hypot(ex - cx, ey - cy) / Math.hypot(2, 74)
  let exposed = 0,
    sampled = 0
  const size = Math.ceil(68 * scale)
  if (cx < size || cy < size || cx + size >= 1920 || cy + size >= 1080)
    throw Error('Clipped diagnostic at ' + row.frame)
  for (let i = -size; i <= size; i++)
    for (let j = -size; j <= size; j++) {
      const x = Math.floor(cx + i),
        y = Math.floor(cy + j),
        u = x + 0.5 - cx,
        v = y + 0.5 - cy
      const a = Math.atan2(v, u) - start,
        diff = (Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI
      if (
        diff < Math.min(0, angle) - 18 ||
        diff > Math.max(0, angle) + 18 ||
        Math.hypot(u, v) > 68 * scale
      )
        continue
      sampled++
      const off = 4 * (y * 1920 + x)
      if (pixels[off]! < 110 && pixels[off + 2]! > 70) exposed++
    }
  if (!sampled) throw Error('Empty region')
  return { frame: row.frame, sampled, exposed }
}
export async function prove(out: string, stretch: number) {
  const takes = presses(stretch),
    stage = await openStage(),
    marks = switchMarks(true)
  marks.rim = ['sleeve', [529, 1010]]
  marks.guard = ['forearm', [758, 779]]
  let reference: Row[] = []
  const results = [],
    panels: string[] = []
  try {
    for (const [i, key] of names.entries()) {
      const dir = join(out, key),
        film = takes[key],
        rows = await stage.capture(film, marks, dir)
      if (i === 0) reference = rows
      const contact = scoreSwitch(rows)
      const drift = Math.max(
        ...rows.map((r, j) =>
          distance(r.points.guard!, reference[j]!.points.guard!),
        ),
      )
      if (!contact.ok || drift > 0.01)
        throw Error('Contact or guard drift in ' + key)
      const wide = structuredClone(film)
      wide.shots[0]!.camera = [{ frame: 0, x: 800, y: 850, scale: 1.5 }]
      const all = await stage.capture(wide, marks, join(dir, 'wide'))
      const coverage = all.map((r, j) =>
        leaks(r, takes.angles[j]!, png(join(dir, 'wide'), r.frame)),
      )
      const leaksAt = coverage.filter((c) => c.exposed)
      results.push({
        key,
        contact,
        drift,
        coverage,
        leaksAt: leaksAt.map((c) => c.frame),
      })
      console.log(key, contact.maxGap, contact.maxSeam, leaksAt.slice(0, 6))
      if (
        (key === 'gap' && !leaksAt.some((r) => r.frame === 464)) ||
        (key === 'wedge' && !leaksAt.some((r) => r.frame === 461)) ||
        (key === 'bound' && leaksAt.length)
      )
        throw Error('Check elbow coverage in ' + key)
      const crop = (f: number, mark: string, top: number) => {
        const diagnostic = f === 461
        const [x, y] = (diagnostic ? all : rows)[f - 459]!.points[mark]!
        return `<svg x="${20 + i * 460}" y="${top}" width="440" height="360"><rect width="440" height="360" fill="#273555"/>${image(png(diagnostic ? join(dir, 'wide') : dir, f), Math.round(220 - x), Math.round(180 - y))}</svg>`
      }
      panels.push(
        `<text x="${22 + i * 460}" y="52" fill="#9de8dc" font-size="24" font-family="Arial">${['01    Open seam', '02    M84 wedges', '03    Bound rim'][i]}</text>` +
          crop(461, 'elbow', 114) +
          crop(464, 'elbow', 528) +
          crop(478, 'tip', 942),
      )
    }
    const labels = [
      '461    Deep bend   /   wide camera',
      '464    Elbow   /   shot camera',
      '478    Third contact   /   shot camera',
    ]
      .map(
        (l, i) =>
          `<text x="20" y="${98 + 414 * i}" fill="#e2eaf0" font-family="Arial" font-size="21">${l}</text>`,
      )
      .join('')
    writeFileSync(
      join(out, 'before-after.png'),
      plate(
        '<rect width="1400" height="1322" fill="#11243a"/>' +
          panels.join('') +
          labels,
        1400,
        1322,
      ).asPng(),
    )
    writeFileSync(
      join(out, 'press-report.json'),
      JSON.stringify(
        { browser: stage.version, radius: 68, marginDegrees: 18, results },
        null,
        2,
      ),
    )
    return results
  } finally {
    await stage.close()
  }
}
