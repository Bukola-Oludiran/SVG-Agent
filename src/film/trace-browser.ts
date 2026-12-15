import { createFilm } from './player'
import { evaluateFilm, parseFilm } from './core'
import {
  parseTrace,
  referenceAt,
  type Reference,
  type Observation,
  type Mark,
  type TraceFrame,
  type Matrix,
} from './trace'
import type { Point } from '../motion/spaces'

function point(m: DOMMatrixReadOnly, p: Point): Point {
  const q = new DOMPoint(...p).matrixTransform(m)
  return [q.x, q.y]
}
function unknown(ref: Reference, reason: string): Mark {
  return { ...ref, visibility: 'unknown', reason }
}
function hidden(el: Element) {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const s = getComputedStyle(n)
    if (
      s.display === 'none' ||
      s.visibility !== 'visible' ||
      Number(s.opacity) === 0
    )
      return true
  }
  return false
}
// Hit testing is deliberately conservative. A point on an exposed joint
// may have coordinates without a painted or verifiably visible surface.
function visibility(
  node: SVGGraphicsElement,
  partner: SVGGraphicsElement | undefined,
  x: number,
  y: number,
): Pick<Mark, 'visibility' | 'reason'> {
  if (hidden(node)) return { visibility: 'hidden', reason: 'Drawing disabled' }
  for (
    let n: Element | null = node;
    n && n instanceof SVGElement;
    n = n.parentElement
  ) {
    const css = getComputedStyle(n)
    if (
      css.maskImage !== 'none' ||
      css.clipPath !== 'none' ||
      css.filter !== 'none' ||
      css.pointerEvents === 'none'
    )
      return {
        visibility: 'unknown',
        reason: 'Mask, clip, filter or disabled hit testing',
      }
  }
  let overlap = false
  for (const hit of document.elementsFromPoint(x, y)) {
    if (
      !(hit instanceof SVGGraphicsElement) ||
      hit instanceof SVGSVGElement ||
      hidden(hit)
    )
      continue
    if (node.contains(hit)) {
      for (
        let child: Element | null = hit;
        child && child !== node;
        child = child.parentElement
      ) {
        const style = getComputedStyle(child)
        if (
          style.maskImage !== 'none' ||
          style.clipPath !== 'none' ||
          style.filter !== 'none'
        )
          return {
            visibility: 'unknown',
            reason: 'Masked or filtered descendant',
          }
      }
      return overlap
        ? { visibility: 'overlap', reason: 'Covered by paired drawing' }
        : { visibility: 'visible' }
    }
    if (!(partner instanceof SVGSVGElement) && partner?.contains(hit)) {
      overlap = true
      continue
    }
    const style = getComputedStyle(hit)
    if (style.fill === 'none' && style.stroke === 'none') continue
    // A translucent wash can contribute colour without hiding the ink under it.
    let opacity = Number(style.fillOpacity)
    for (
      let ancestor: Element | null = hit;
      ancestor instanceof SVGElement;
      ancestor = ancestor.parentElement
    )
      opacity *= Number(getComputedStyle(ancestor).opacity)
    if (opacity < 1 && style.stroke === 'none') continue
    if (
      style.fill.startsWith('url(') ||
      style.maskImage !== 'none' ||
      style.filter !== 'none'
    )
      return { visibility: 'unknown', reason: 'Unresolved paint above point' }
    return {
      visibility: 'occluded',
      reason: 'Covered by ' + (hit.closest('[id]')?.id || hit.tagName),
    }
  }
  return { visibility: 'unknown', reason: 'No painted surface at point' }
}
function sample(
  svg: SVGSVGElement,
  refs: Reference[],
  width: number,
  height: number,
  composition: DOMRect,
  ids: Map<string, SVGGraphicsElement | null>,
): Observation {
  const doc = svg.getScreenCTM()
  const nodes = refs.map((r) =>
    r.target === '$document' ? svg : ids.get(r.target),
  )
  const screen = new DOMMatrix()
    .scale(width / composition.width, height / composition.height)
    .translate(-composition.x, -composition.y)
  function read(ref: Reference, i: number): Mark {
    const el = nodes[i]
    if (!el)
      return unknown(ref, el === null ? 'Ambiguous SVG id' : 'Missing SVG id')
    if (el.closest('[data-motion-strip]')) return unknown(ref, 'Deformed strip')
    const m = el.getScreenCTM()
    if (!m || !doc) return unknown(ref, 'Missing transform')
    const mouse = point(m, ref.point),
      toScreen = screen.multiply(m)
    const out = point(toScreen, ref.point),
      at = point(doc.inverse().multiply(m), ref.point)
    const matrix: Matrix = [
      toScreen.a,
      toScreen.b,
      toScreen.c,
      toScreen.d,
      toScreen.e,
      toScreen.f,
    ]
    if (
      ![...out, ...at, ...matrix].every(Number.isFinite) ||
      Math.abs(m.a * m.d - m.b * m.c) < 1e-12
    )
      return unknown(ref, 'Singular transform')
    const vis: Pick<Mark, 'visibility' | 'reason'> =
      out[0] < 0 || out[1] < 0 || out[0] >= width || out[1] >= height
        ? { visibility: 'outside', reason: 'Outside the camera' }
        : el === svg
          ? { visibility: 'visible', reason: 'Document guide' }
          : visibility(el, nodes[1 - i] ?? undefined, ...mouse)
    return { ...ref, ...vis, matrix, screen: out, document: at }
  }
  const subject = read(refs[0]!, 0),
    support = read(refs[1]!, 1)
  if (!subject.screen || !support.screen || !support.matrix)
    return { subject, support }
  const local = point(new DOMMatrix(support.matrix).inverse(), subject.screen)
  return {
    subject,
    support,
    relative: [local[0] - support.point[0], local[1] - support.point[1]],
    gap: Math.hypot(
      subject.screen[0] - support.screen[0],
      subject.screen[1] - support.screen[1],
    ),
  }
}
export async function mountTrace(
  host: HTMLElement,
  input: unknown,
  request: unknown,
) {
  const film = parseFilm(input),
    plan = parseTrace(request, film)
  if (host.childElementCount) throw Error('Use an empty trace container')
  const player = await createFilm(host, film, {
    observeVisibility: false,
    respectReducedMotion: false,
  })
  const ids = new Map<string, SVGGraphicsElement | null>()
  async function seek(frame: number): Promise<TraceFrame> {
    if (!Number.isInteger(frame) || frame < plan.start || frame >= plan.end)
      throw Error('Outside trace range')
    await player.seek(frame / film.fps)
    if (player.diagnostics.length) throw Error(player.diagnostics[0]!.message)
    const state = evaluateFilm(film, frame)
    const project = film.projects[state.projectId]!
    const comp = host.firstElementChild!.firstElementChild!
    const root = Array.from(comp.children).filter(
      (c) =>
        c.tagName === 'DIV' && getComputedStyle(c).visibility === 'visible',
    )
    const svg = root.length === 1 ? root[0]!.querySelector('svg') : null
    const rect = comp.getBoundingClientRect()
    const unsupported =
      project.asset.kind !== 'svg'
        ? 'Mesh skinning is not measured'
        : project.asset.pathRig
          ? 'Path deformation is not measured'
          : !svg
            ? 'Missing or multiple active SVG roots'
            : film.shots[state.shotIndex]!.particles
              ? 'Particle occlusion is not measured'
              : null
    ids.clear()
    if (svg && !unsupported) {
      for (const el of Array.from(svg.querySelectorAll('[id]'))) {
        if (el instanceof SVGGraphicsElement && !el.closest('defs'))
          ids.set(el.id, ids.has(el.id) ? null : el)
      }
    }
    const measurements = plan.pairs.map((pair) => {
      const a = referenceAt(pair.subject, frame),
        b = referenceAt(pair.support, frame)
      return unsupported
        ? { subject: unknown(a, unsupported), support: unknown(b, unsupported) }
        : sample(svg!, [a, b], film.width, film.height, rect, ids)
    })
    return {
      frame,
      shot: state.shotId,
      shotFrame: state.localFrame,
      project: state.projectId,
      projectFrame: Math.round(state.motionTime * film.fps),
      camera: state.camera,
      measurements,
    }
  }
  return { seek, target: (id: string) => ids.get(id), destroy: () => { ids.clear(); player.destroy() } }
}
