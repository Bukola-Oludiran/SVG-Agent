import { createFilm } from '../../src/film/player'
import type { FilmProject, Camera } from '../../src/film/core'
import type { Pose } from '../../src/film/course/pose'
import type { Course } from '../../src/film/course/plan'
import { feet, world } from '../../src/film/course/locomotion'

export { createFilm }
export function active(container: HTMLElement, f: number) {
  const groups = Array.from(
    container.querySelectorAll<SVGGElement>('g[id^="course-pose-"]'),
  )
  const shown = groups.filter(
    (g) =>
      getComputedStyle(g).visibility === 'visible' &&
      Number(getComputedStyle(g).opacity) > 0.001,
  )
  if (shown.length !== 1 || shown[0]!.id !== 'course-pose-' + f)
    throw Error('Unexpected exposed drawing at frame ' + f)
  return shown[0]!
}
function painted(el: Element) {
  for (
    let n: Element | null = el;
    n && n instanceof SVGElement;
    n = n.parentElement
  ) {
    const s = getComputedStyle(n)
    if (
      s.visibility !== 'visible' ||
      s.display === 'none' ||
      Number(s.opacity) < 0.01
    )
      return false
  }
  return true
}
function matrix(g: SVGGraphicsElement) {
  const m = g.getScreenCTM()
  if (!m) throw Error('Missing screen transform')
  return m
}
export function probe(
  container: HTMLElement,
  film: FilmProject,
  p: Course,
  row: Pose,
  camera: Camera,
) {
  const f = row.frame,
    group = active(container, f),
    svg = group.ownerSVGElement!
  const rect = container.getBoundingClientRect()
  const results = []
  for (const name of feet) {
    const pad = group.querySelector<SVGGElement>('[data-pad="' + name + '"]')!
    const m = matrix(pad)
    const leg = row.legs[name]
    const [x, y] = world(p, row.origin, leg.pad)
    const sx =
      rect.left +
      ((film.width * 0.5 + (x - camera.x) * camera.scale) * rect.width) /
        film.width
    const sy =
      rect.top +
      ((film.height * 0.5 + (y - camera.y) * camera.scale) * rect.height) /
        film.height
    const residual = Math.hypot(sx - m.e, sy - m.f)
    if (!Number.isFinite(residual) || residual > 0.25)
      throw Error(
        'Camera or pad drift on ' + name + ' at ' + f + ': ' + residual + 'px',
      )
    if (!leg.support) continue
    const shape = pad.querySelector<SVGPathElement>('path')!
    if (
      !shape.isPointInFill(new DOMPoint(0, -0.05)) ||
      shape.isPointInFill(new DOMPoint(0, 0.05)) ||
      !painted(shape)
    )
      throw Error('Missing sole at ' + f + ' on ' + name)
    const support = svg.querySelector<SVGRectElement>(
      '[data-support="' + leg.support + '"]',
    )!
    const screen = matrix(support)
    const local = new DOMPoint(m.e, m.f).matrixTransform(screen.inverse())
    const wall = leg.wall ?? false
    const width = support.width.baseVal.value
    const miss = wall
      ? Math.abs(local.x - (p.direction === 1 ? 0 : width))
      : Math.abs(local.y)
    const e = miss * Math.hypot(screen.a, screen.b)
    if (
      !painted(support) ||
      e > 0.25 ||
      !Number.isFinite(e) ||
      (wall
        ? local.y < 0 || local.y > support.height.baseVal.value
        : local.x < 0 || local.x > width)
    )
      throw Error('Pad missed rendered support on ' + name + ' at ' + f)
    // A hit-stack cue only. Real pads can cover one another and a mask can
    // defeat hit testing. Pixel evidence is computed separately on hero frames.
    const q = new DOMPoint(0, -2).matrixTransform(m)
    const top = document
      .elementsFromPoint(q.x, q.y)
      .find((el) => el instanceof SVGGraphicsElement && painted(el))
    const visible = top?.closest('[data-pad]') === pad
    results.push({
      frame: f,
      foot: name,
      support: leg.support,
      wall,
      x: q.x,
      y: q.y,
      residual,
      miss: e,
      visible,
    })
  }
  return results
}
