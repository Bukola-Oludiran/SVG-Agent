import { XMLSerializer, type Element } from '@xmldom/xmldom'
import { inspectSvg } from '../../project/artwork'
import { swapWriter } from '../../characters/turn'
import { emptyMotion, type PropertyTrack } from '../../motion/types'
import { sampleKeys } from '../../motion/core'
import { cameraRect, parseFilm, type Camera } from '../core'
import { parseCourse, type Course, type XY, mix, smooth } from './plan'
import { world } from './locomotion'
import { poseCourse, type Pose } from './pose'
import { direct } from './stage'
import { brush, type Brushes } from './brush'
import { paintPose, use } from './paint'

export function artwork(p: Course, text: string) {
  const { root, byId } = inspectSvg(text)
  const slots = new Set<string>()
  const brushes: Brushes = {}
  const defs: string[] = []
  const writer = new XMLSerializer()
  const allowed = new Set([
    'head',
    'tail',
    'ribbon',
    'hip',
    'shoulder',
    'flank',
    'collar',
    'tailTip',
    'paw',
    'farPaw',
    'sky',
    'far',
    'mid',
    'back',
    'front',
    ...p.faces.map((k) => k.head),
    ...p.surfaces.map((s) => 'roof-' + s.id),
    ...p.props.map((k) => k.id),
  ])
  for (const id of byId.keys())
    if (id.startsWith('course-')) throw Error('Reserved artwork prefix course-')
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType !== 1) continue
    const el = node as Element,
      id = el.getAttribute('id') ?? ''
    if (el.localName === 'g') {
      if (!id || !allowed.has(id))
        throw Error('Unknown art slot: ' + (id || '(unnamed)'))
      slots.add(id)
      if (id === 'tail' || id === 'ribbon') {
        if (id === 'ribbon' && !p.body.ribbon)
          throw Error('Configure body.ribbon for a ribbon brush')
        brushes[id] = brush(el)
      }
    } else if (!['defs', 'title', 'desc'].includes(el.localName ?? ''))
      throw Error('Put artwork inside named groups')
    defs.push(writer.serializeToString(el))
  }
  for (const id of [
    'head',
    ...p.faces.map((k) => k.head),
    ...p.props.map((k) => k.id),
  ]) {
    if (!slots.has(id)) throw Error('Missing art group ' + id)
  }
  return { brushes, slots, defs: '<defs>' + defs.join('') + '</defs>' }
}

// Fit a single SVG to all sampled views, then convert world camera keys to
// composition pixels. Cropping and zooming remain editable Film properties.
function viewport(p: Course, cams: Camera[]) {
  const rects = cams.map((c) => cameraRect(p, c))
  const minX = Math.min(...rects.map((b) => b.x)) - 1,
    minY = Math.min(...rects.map((b) => b.y)) - 1
  const right = Math.max(...rects.map((b) => b.x + b.width)) + 1,
    maxY = Math.max(...rects.map((b) => b.y + b.height)) + 1
  const [left, top, width] = p.board ?? [
    minX,
    minY,
    Math.max(right - minX, ((maxY - minY) * p.width) / p.height),
  ]
  const units = width / p.width,
    bottom = top + p.height * units
  if (
    minX < left - 1 ||
    minY < top - 1 ||
    right > left + width + 1.00001 ||
    maxY > bottom + 1.00001
  )
    throw Error(
      'Camera leaves the fixed artboard. Increase board or change camera.',
    )
  const viewBox = [left, top, p.width * units, p.height * units].join(' ')
  const camera = cams.map(({ x, y, scale }, frame) => ({
    frame,
    x: (x - left) / units,
    y: (y - top) / units,
    scale: scale * units,
    ease: 'linear',
  }))
  return { viewBox, bottom, camera }
}
function propPoint(
  p: Course,
  rows: Pose[],
  a: Course['props'][number],
  f: number,
  x: number,
  y: number,
): XY {
  const { origin, perch } = a
  if (origin) {
    const beat = p.beats.find((b) => b.id === origin.beat)
    if (!beat || !('off' in beat))
      throw Error('Unknown contact event on ' + a.id)
    const r = rows[beat[origin.at]]!
    const foot = origin.foot ?? (origin.at === 'off' ? 'rear' : 'fore')
    const k = r.legs[foot]
    if (!k.support)
      throw Error('No ' + foot + ' support at ' + origin.beat + '.' + origin.at)
    const [u, v] = world(p, r.origin, k.pad)
    return [u + x, v + y]
  }
  if (!perch) return [x, y]
  const row = rows[f]!
  const {
    point: [u, v],
    start,
    end,
    blend,
  } = perch
  const weight = blend
    ? smooth(Math.min(1 + (f - start) / blend, 1 + (end - f) / blend))
    : Number(f >= start && f <= end)
  const theta = (row.angle * Math.PI) / 180,
    c = Math.cos(theta),
    s = Math.sin(theta)
  const [a1, a2] = world(p, row.origin, [
    row.head[0] + (u * c - v * s) * p.body.head,
    row.head[1] + (u * s + v * c) * p.body.head,
  ])
  return [mix(x, a1, weight), mix(y, a2, weight)]
}
function layers(
  rows: Pose[],
  p: Course,
  slots: Set<string>,
  start: number,
  cams: Camera[],
  bottom: number,
) {
  const tracks: PropertyTrack[] = []
  function group(
    name: string,
    content: string,
    values: Partial<
      Record<'x' | 'y' | 'rotation' | 'scaleX' | 'scaleY' | 'opacity', number[]>
    >,
  ) {
    const target = 'course-' + name
    for (const [prop, nums] of Object.entries(values)) {
      const property = prop as PropertyTrack['property']
      if (
        nums.every(
          (n) =>
            n ===
            (property === 'opacity' || property.startsWith('scale') ? 1 : 0),
        )
      )
        continue
      tracks.push({
        id: target + ':' + property,
        target,
        property,
        pivot: { kind: 'root' },
        // Keep the two ends of a linear section. Leave dynamic poses exact.
        keys: nums
          .map((value, i) => ({
            time: i / p.fps,
            value,
            ease: 'linear' as const,
          }))
          .filter(
            ({ value }, i) =>
              i === 0 ||
              (i === nums.length - 1
                ? value !== nums[i - 1]
                : Math.abs(value - nums[i - 1]! - (nums[i + 1]! - value)) >
                  1e-9),
          ),
      })
    }
    return `<g id="${target}" data-motion-units="document">${content}</g>`
  }
  const prop = (a: Course['props'][number]) => {
    function channel(key: 'x' | 'y' | 'angle' | 'scale' | 'opacity') {
      const ks = a.keys.map((k) => ({
        time: k.frame,
        value: k[key],
        ease: k.ease,
      }))
      return cams.map((_, i) => sampleKeys(ks, start + i))
    }
    const opacity = channel('opacity')
    if (opacity.every((n) => n === 0)) {
      if (a.origin) propPoint(p, rows, a, start, 0, 0)
      return ''
    }
    const scale = channel('scale')
    const xs = channel('x'),
      ys = channel('y')
    const ratio = a.layer === 'far' ? 0.72 : a.layer === 'mid' ? 0.44 : 0
    const points = xs.map((x, i) =>
      propPoint(
        p,
        rows,
        a,
        start + i,
        x + ratio * cams[i]!.x,
        ys[i]! + ratio * cams[i]!.y,
      ),
    )
    return group('prop-' + a.id, use(a.id), {
      x: points.map((q) => q[0]),
      y: points.map((q) => -q[1]),
      rotation: channel('angle'),
      scaleX: scale,
      scaleY: scale,
      opacity,
    })
  }
  const plane = (id: string, ratio: number) =>
    slots.has(id)
      ? group(id, use(id), {
          x: cams.map((c) => c.x * ratio),
          y: cams.map((c) => -c.y * ratio),
        })
      : ''
  const props = (layer: string) =>
    p.props
      .filter((a) => a.layer === layer)
      .map(prop)
      .join('')
  const background =
    plane('sky', 1) +
    plane('far', 0.72) +
    props('far') +
    plane('mid', 0.44) +
    props('mid') +
    (slots.has('back') ? use('back') : '')
  const surfaces = p.surfaces
    .map((s) => {
      const rect = `<rect data-support="${s.id}" width="${s.right - s.left}" height="${Math.max(10, bottom - s.y + 8)}" fill="${s.fill}"/>`
      const cap = s.cap
        ? `<rect width="${s.right - s.left}" height="5" fill="${s.cap}"/>`
        : ''
      const art = 'roof-' + s.id
      return `<g transform="translate(${s.left} ${s.y})">${rect}${cap}${slots.has(art) ? use(art) : ''}</g>`
    })
    .join('')
  return {
    back: background + surfaces + props('back'),
    front: (slots.has('front') ? use('front') : '') + props('front'),
    tracks,
  }
}
export function compileCourse(raw: unknown, svg: string) {
  const p = parseCourse(raw)
  const { brushes, slots, defs } = artwork(p, svg)
  const rows = poseCourse(p)
  const { cameras, report } = direct(p, rows)
  const film = {
    version: 1,
    id: p.id,
    title: p.title,
    fps: p.fps,
    width: p.width,
    height: p.height,
    background:
      p.background.length === 4
        ? '#' +
          p.background
            .slice(1)
            .split('')
            .map((c) => c + c)
            .join('')
        : p.background,
    projects: {} as Record<string, unknown>,
    shots: [] as unknown[],
  }
  for (const [i, shot] of p.shots.entries()) {
    const start = shot.frame,
      end = p.shots[i + 1]?.frame ?? rows.length,
      frames = end - start
    const { emit, generated } = swapWriter('course', p.fps)
    const poses = rows.slice(start, end).map((row, j) => {
      const target = 'course-pose-' + row.frame
      emit(target, 'visible', 0, Number(!j))
      if (j) emit(target, 'visible', j, 1)
      if (j < frames - 1) emit(target, 'visible', j + 1, 0)
      return `<g id="${target}" opacity="${Number(!j)}">${paintPose(p, row, slots, brushes)}</g>`
    })
    const cams = cameras.slice(start, end)
    const { camera, viewBox, bottom } = viewport(p, cams)
    const { back, front, tracks } = layers(rows, p, slots, start, cams, bottom)
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${defs}${back}${poses.join('')}${front}</svg>`
    const project = 'course-' + shot.id
    film.projects[project] = {
      version: 1,
      source: { kind: 'svg', text: source },
      asset: { kind: 'svg', source },
      motion: {
        ...emptyMotion(),
        previewDuration: frames / p.fps,
        tracks: [...tracks, ...generated.values()],
      },
    }
    film.shots.push({ id: shot.id, project, camera, durationFrames: frames })
  }
  return { film: parseFilm(film), report, rows, cameras }
}
