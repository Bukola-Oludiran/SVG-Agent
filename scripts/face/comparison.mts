import { readings } from './demo.mts'
import { readFileSync } from 'node:fs'
import { parseFilm } from '../../src/film/core'
import { compileToSvg } from '../../src/compile/resolve'
import { xmlToDocument } from '../../src/ir/xml'
import {
  emptyMotion,
  parseProject,
  type StudioProject,
  type PropertyTrack,
} from '../../src/motion/core'
import { loadVendoredFont } from '../../src/type/font-loader'
import { dot, g, line, path, rect } from '../short/ink.mts'

type Font = {
  getAdvanceWidth(text: string, size: number): number
  getPath(
    text: string,
    x: number,
    y: number,
    size: number,
  ): { toPathData(precision: number): string }
}
const ink = '#211932',
  cream = '#FFF5D9',
  mint = '#69EBD0',
  gold = '#FFBB42'
const type = (
  font: Font,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  center = false,
) => {
  const start = center ? x - font.getAdvanceWidth(text, size) / 2 : x
  return path(font.getPath(text, start, y, size).toPathData(2), fill)
}
function contents(svg: string) {
  return svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
}

export function comparison(
  title: string,
  projects: StudioProject[],
  fps: number,
  frames: number,
) {
  const stamp = compileToSvg(
    xmlToDocument(
      readFileSync(
        new URL('../../examples/model/stamp.xml', import.meta.url),
        'utf8',
      ),
    ),
  )
  if (stamp.warnings.length) throw Error(stamp.warnings.join(', '))
  const bold = loadVendoredFont('Inter-Bold.ttf') as Font
  const code = loadVendoredFont('JetBrainsMono-Bold.ttf') as Font
  const serif = loadVendoredFont('SourceSerif4-Bold.ttf') as Font
  const tracks: PropertyTrack[] = []
  let body =
    g('', contents(stamp.svg), 19, 12, 42 / 256) +
    type(code, 'ORBITAL POST', 68, 29, 11, cream) +
    type(code, 'MIRA   /   01', 68, 43, 8, mint) +
    type(serif, '“' + title + '”', 337, 43, 25, cream, true) +
    type(code, 'ACTING STUDY', 540, 29, 9, cream) +
    type(code, frames + ' F  /  ' + fps + ' FPS', 540, 43, 8, mint)
  const panels = readings.map((name) => name[0]!.toUpperCase() + name.slice(1))
  for (const [i, p] of projects.entries()) {
    if (p.asset.kind !== 'svg') throw Error('Expected an SVG actor')
    const cx = 116 + i * 204,
      zoom = 1.06,
      dx = cx - 200 * zoom,
      dy = 42
    const prefix = 'panel' + i + '-'
    // The demo emits local fragment references and double-quoted IDs.
    const actor = contents(p.asset.source)
      .replaceAll('id="', 'id="' + prefix)
      .replaceAll('url(#', 'url(#' + prefix)
    for (const t of p.motion.tracks) {
      const pivot = t.pivot
      tracks.push({
        ...t,
        target: prefix + t.target,
        id: prefix + t.id,
        // Translation keys and absolute pivots are in document units.
        ...(t.property === 'x' || t.property === 'y'
          ? { keys: t.keys.map((k) => ({ ...k, value: k.value * zoom })) }
          : {}),
        ...(pivot?.kind === 'point' && pivot.space === 'document'
          ? {
              pivot: {
                ...pivot,
                x: pivot.x * zoom + dx,
                y: pivot.y * zoom + dy,
              },
            }
          : {}),
      })
    }
    const color = ['#9BE6DA', '#FFE09B', '#FFAC91'][i]!
    const field = rect(cx - 96, 63, 192, 222, color, 'rx="14"')
    const star = (x: number, y: number, r: number) =>
      g(
        '',
        path('M0 -10Q1 -1 9 0Q1 1 0 10Q-1 1 -9 0Q-1 -1 0 -10Z', cream),
        x,
        y,
        r / 10,
      )
    const panel =
      field +
      dot(cx, 207, 86, cream, 'opacity=".30"') +
      star(cx - 76, 139, 9) +
      dot(cx - 66, 125, 2, cream) +
      star(cx + 75, 91, 6) +
      star(cx + 79, 224, 8) +
      dot(cx + 69, 237, 1.8, cream) +
      g('', actor, dx, dy, zoom)
    body +=
      `<defs><clipPath id="${prefix}clip">${field}</clipPath></defs><g clip-path="url(#${prefix}clip)">${panel}</g>` +
      type(bold, panels[i]!, cx, 311, 16, cream, true) +
      type(code, '0' + (i + 1), cx - 77, 87, 10, ink, true)
  }
  // All three drawings use the same timing. Mark the four word onsets.
  body += line('M20 337H620', '#655B78', 1.5)
  for (const frame of [24, 30, 42, 48])
    body += dot(20 + (600 * frame) / (frames - 1), 337, 2.5, mint)
  body += g(
    'playhead',
    dot(20, 337, 5, gold, `stroke="${ink}" stroke-width="1.5"`),
  )
  tracks.push({
    id: 'progress',
    target: 'playhead',
    property: 'x',
    keys: [
      { time: 0, value: 0, ease: 'linear' },
      { time: (frames - 1) / fps, value: 600, ease: 'linear' },
    ],
  })
  const source = `<svg width="640" height="360" viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">${body}</svg>`
  const project = parseProject({
    version: 1,
    asset: { kind: 'svg', source },
    source: { kind: 'svg', text: source },
    motion: { ...emptyMotion(), previewDuration: frames / fps, tracks },
  })
  return parseFilm({
    version: 1,
    id: 'mira',
    title,
    width: 1920,
    height: 1080,
    fps,
    background: ink,
    projects: { study: project },
    shots: [
      {
        id: 'three',
        project: 'study',
        durationFrames: frames,
        camera: [{ frame: 0, x: 960, y: 540, scale: 1 }],
        notes:
          'One silent line, shared head turn and mouth cues. Each panel has its own facial performance.',
      },
    ],
  })
}
