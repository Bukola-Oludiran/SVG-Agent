import { rig } from './station'
import { arms } from './arms'
import type { Point } from '../../src/motion/spaces'
import { createFilm } from '../../src/film/player'
import type { FilmProject } from '../../src/film/core'

function matrix(g: SVGGraphicsElement) {
  const m = g.getScreenCTM()
  if (!m) throw Error('Missing transform')
  return m
}
function point(m: DOMMatrix, [x, y]: Point): Point {
  const v = new DOMPoint(x, y).matrixTransform(m)
  if (!Number.isFinite(v.x + v.y)) throw Error('Invalid screen transform')
  return [v.x, v.y]
}
const gap = ([x, y]: Point, [u, v]: Point) => Math.hypot(x - u, y - v)
export function trace(stage: HTMLElement, coverage = false) {
  const node = (name: string) =>
    stage.querySelector<SVGGraphicsElement>('#' + name)!
  const head = matrix(node('god')),
    local = head.inverse()
  const face = node('face').querySelector('path')!
  const toFace = matrix(face).inverse()
  return arms.map(({ name, at, side }) => {
    const arm = node(name),
      root = matrix(arm),
      end = matrix(node(name + 'Tip') ?? arm)
    const socket = at(0, 0),
      joint = at(338, -26)
    const relative = local.multiply(root)
    const base = point(relative, socket),
      middle = point(relative, joint),
      tip = point(local.multiply(end), at(543, -88))
    const angle = (p: Point) =>
      (Math.atan2(p[1] - base[1], (p[0] - base[0]) * side) * 180) / Math.PI
    let overlap = 0
    if (coverage) {
      const ribbon = arm.querySelector('path')!,
        m = toFace.multiply(matrix(ribbon))
      // Probe inside both painted root silhouettes, away from strokes and the tip clip.
      for (let x = -208; x <= 32; x += 16)
        for (let y = -192; y <= 32; y += 16) {
          const q = new DOMPoint(x, y)
          if (
            ribbon.isPointInFill(q) &&
            face.isPointInFill(q.matrixTransform(m))
          )
            overlap++
        }
    }
    return {
      name,
      base,
      middle,
      tip,
      overlap,
      root: angle(middle),
      curl: angle(tip),
      slip: gap(point(head, socket), point(root, socket)),
      seam: gap(point(root, joint), point(end, joint)),
    }
  })
}
export type Trace = ReturnType<typeof trace>
export async function measure(
  stage: HTMLElement,
  film: FilmProject,
  width: number,
) {
  stage.style.cssText =
    'position:absolute;left:0;top:0;width:' +
    width +
    'px;height:' +
    (width * 9) / 16 +
    'px'
  const player = await createFilm(stage, film, { observeVisibility: false })
  try {
    const samples: Trace[] = []
    const n = film.shots[0]!.durationFrames
    for (let i = 0; i < n; i++) {
      await player.seek(i / film.fps)
      samples.push(trace(stage, true))
    }
    let drift = 0
    for (let i = n - 1; i >= 0; i--) {
      await player.seek(i / film.fps)
      for (const [j, row] of trace(stage).entries()) {
        const before = samples[i]![j]!
        drift = Math.max(
          drift,
          gap(before.base, row.base),
          gap(before.middle, row.middle),
          gap(before.tip, row.tip),
        )
      }
    }
    if (player.diagnostics.length)
      throw Error(JSON.stringify(player.diagnostics))
    return { width, samples, drift }
  } finally {
    player.destroy()
  }
}

export async function measureStation(
  stage: HTMLElement,
  film: FilmProject,
  width: number,
) {
  stage.style.cssText =
    'position:absolute;left:0;top:0;width:' +
    width +
    'px;height:' +
    (width * 9) / 16 +
    'px'
  const player = await createFilm(stage, film, { observeVisibility: false })
  try {
    async function sample(f: number) {
      await player.seek(f / film.fps)
      return rig.map(({ driver, tip, pin, edge }) => {
        const parent = matrix(
          stage.querySelector<SVGGraphicsElement>('#' + driver)!,
        )
        const child = matrix(
          stage.querySelector<SVGGraphicsElement>('#' + tip)!,
        )
        return {
          name: tip,
          gap: gap(point(parent, pin), point(child, pin)),
          edge: point(child, edge),
          root: point(parent, pin),
        }
      })
    }
    const rows: Awaited<ReturnType<typeof sample>>[] = []
    for (let i = 0; i < 96; i++) rows.push(await sample(i))
    let drift = 0
    for (let i = 95; i >= 0; i--) {
      const back = await sample(i)
      back.forEach((v, j) => {
        drift = Math.max(
          drift,
          gap(v.edge, rows[i]![j]!.edge),
          gap(v.root, rows[i]![j]!.root),
        )
      })
    }
    if (player.diagnostics.length) throw Error('Station diagnostics')
    const parts = rig.map(({ tip }, j) => {
      const series = rows.map((row) => row[j]!)
      const at = (i: number) => series[i]!
      const max = (from: number, k: 'edge' | 'root') =>
        Math.max(...series.slice(from).map((v) => gap(v[k], at(from)[k])))
      return {
        tip,
        pinError: Math.max(...series.map((v) => v.gap)),
        rootAfterStop: max(55, 'root'),
        travelAfterStop: max(55, 'edge'),
        hold: max(80, 'edge'),
      }
    })
    return {
      width,
      drift,
      parts,
      passed:
        drift < 0.01 &&
        parts.every(
          (v) =>
            v.pinError < 0.01 &&
            v.rootAfterStop < 0.01 &&
            v.travelAfterStop > 0.05 &&
            v.hold < 0.01,
        ),
    }
  } finally {
    player.destroy()
  }
}
