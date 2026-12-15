import { bindSet } from '../spatial/set'
import { bindStrips } from './strip-player'
import { bindPaths } from './path-player'
import { controlMotion } from './player'
import { compileMotion } from './core'
import type {
  MotionOptions,
  Pivot,
  PoseRenderer,
  Sample,
  SvgAsset,
} from './types'
// Only participating direct children trade places. Keep definitions, comments,
// whitespace and unrelated art in their original slots, even across reverse seeks.
function bindPaintOrder(svg: SVGSVGElement, byId: Map<string, SVGGraphicsElement>) {
  const rest = Array.from(svg.childNodes)
  let current = rest
  const apply = (next: ChildNode[]) => {
    // Walk backwards. Each moved node can be inserted before its final neighbour.
    for (let i = next.length - 1; i >= 0; --i)
      if (current[i] !== next[i]) svg.insertBefore(next[i]!, next[i+1] ?? null)
    current = next
  }
  const restore = () => { if (current !== rest) apply(rest) }
  return {
    restore,
    render(samples: Sample[]) {
      if (!samples.length) return restore()
      const values = new Map<ChildNode, number>()
      for (const { target, value } of samples) {
        const el = byId.get(target)
        if (!el || el.localName !== 'g' || el.parentNode !== svg)
          throw Error('Expected top-level SVG group for paintOrder on ' + target)
        if (values.has(el) || !Number.isFinite(value))
          throw Error('Invalid or duplicate paintOrder on ' + target)
        values.set(el,value)
      }
      // Stable sort starts from rest order, independent of the previous frame.
      const ordered = rest.filter(el => values.has(el))
        .sort((a,b) => values.get(a)! - values.get(b)!)
      let cursor = 0
      apply(rest.map(el => values.has(el) ? ordered[cursor++]! : el))
    },
  }
}

export function svgRenderer(
  svg: SVGSVGElement,
  asset: SvgAsset,
  options: MotionOptions = {},
): PoseRenderer {
  const diagnostics: PoseRenderer['diagnostics'] = [],
    reported = new Set<string>()
  const elements = Array.from(
    svg.querySelectorAll<SVGGraphicsElement>('[id]'),
  ).filter((el) => typeof el.getBBox === 'function')
  const saved = new Map(
    elements.map((el) => [
      el,
      {
        transform: el.getAttribute('transform'),
        style: el.getAttribute('style'),
        opacity: el.getAttribute('opacity'),
      },
    ]),
  )
  const byId = new Map(
    elements.map((el) => [
      el.id.startsWith(options.idPrefix ?? '')
        ? el.id.slice((options.idPrefix ?? '').length)
        : el.id,
      el,
    ]),
  )
  const set = asset.projection ? bindSet(asset.projection, byId) : undefined
  const strips = bindStrips(svg)
  const curves = asset.pathRig ? bindPaths(asset.pathRig, byId, diagnostics) : undefined
  const base = new Map<SVGGraphicsElement, DOMMatrix>(),
    parentScreen = new Map<SVGGraphicsElement, DOMMatrix>(),
    boxes = new Map<SVGGraphicsElement, DOMRect>(),
    opacity = new Map<SVGGraphicsElement, number>()
  const order = bindPaintOrder(svg, byId)
  const restoreArt = () => {
    strips.restore()
    curves?.restore()
    for (const [el, attrs] of saved)
      for (const [key, value] of Object.entries(attrs)) {
        if (value === null) el.removeAttribute(key)
        else el.setAttribute(key, value)
      }
  }
  const restore = () => {
    restoreArt()
    order.restore()
    set?.()
  }
  const coordinateReference = () => {
    const v = options.referenceViewport, box = svg.viewBox.baseVal
    if (!v) return new DOMMatrix()
    const scale = Math.min(v.width / box.width, v.height / box.height)
    return new DOMMatrix().translate((v.width-box.width*scale)/2,(v.height-box.height*scale)/2).scale(scale).translate(-box.x,-box.y).multiply(svg.getScreenCTM()!.inverse())
  }
  let documentFrame = new DOMMatrix()
  const measure = () => {
    const ref = coordinateReference()
    documentFrame = ref.multiply(svg.getScreenCTM()!)
    for (const el of elements) {
      base.set(
        el,
        DOMMatrix.fromMatrix(el.transform.baseVal.consolidate()?.matrix),
      )
      parentScreen.set(
        el,
        ref.multiply(DOMMatrix.fromMatrix(
          (el.parentNode as SVGGraphicsElement).getScreenCTM?.() ??
            svg.getScreenCTM()!,
        )),
      )
      const rect = el.getBoundingClientRect()
      const a = new DOMPoint(rect.left,rect.top).matrixTransform(ref), b = new DOMPoint(rect.right,rect.bottom).matrixTransform(ref)
      boxes.set(el, new DOMRect(a.x,a.y,b.x-a.x,b.y-a.y))
      opacity.set(el, Number(getComputedStyle(el).opacity))
    }
  }
  const report = (target: string, message: string) => {
    if (!reported.has(message)) {
      reported.add(message)
      diagnostics.push({ code: 'missing-target', target, message })
    }
  }
  const pivotPoint = (el: SVGGraphicsElement, p: Pivot): DOMPoint => {
    const parent = parentScreen.get(el)!,
      inverse = parent.inverse()
    if (![inverse.a, inverse.b, inverse.c, inverse.d].every(Number.isFinite))
      throw new Error(`Singular transform on ${el.id}`)
    if (p.kind === 'root') return new DOMPoint().matrixTransform(base.get(el)!)
    if (p.kind === 'point') {
      const view = svg.viewBox.baseVal
      const pt =
        p.space === 'normalized'
          ? new DOMPoint(
              view.x + ((p.x + 1) * view.width) / 2,
              view.y + ((1 - p.y) * view.height) / 2,
            )
          : new DOMPoint(p.x, p.y)
      // Both matrices must come from the same measurement. A camera pan or
      // zoom between seeks changes the live screen CTM without firing resize.
      return pt.matrixTransform(documentFrame).matrixTransform(inverse)
    }
    const reference = p.kind === 'box' && p.target ? byId.get(p.target) : el
    if (!reference)
      throw new Error(
        `Missing pivot reference ${p.kind === 'box' ? p.target : ''}`,
      )
    const r = boxes.get(reference)!
    if (p.kind === 'box')
      return new DOMPoint(
        r.left + r.width * p.x,
        r.top + r.height * p.y,
      ).matrixTransform(inverse)
    const anchor = byId.get(p.target)
    if (!anchor) throw new Error(`Missing joint anchor ${p.target}`)
    const a = boxes.get(anchor)!
    return new DOMPoint(
      Math.min(r.right, Math.max(r.left, a.left + a.width / 2)),
      Math.min(r.bottom, Math.max(r.top, a.top + a.height / 2)),
    ).matrixTransform(inverse)
  }
  measure()
  return {
    diagnostics,
    restore,
    resize: measure,
    destroy: restore,
    render(samples) {
      restoreArt()
      const groups = new Map<string, Sample[]>()
      set?.(samples.find((s) => s.property === 'projectionFrame')?.value)
      const ordered: Sample[] = []
      for (const s of curves?.render(samples) ?? samples) {
        if (s.property === 'projectionFrame') continue
        if (s.property === 'paintOrder') {
          ordered.push(s)
          continue
        }
        const g = groups.get(s.target) ?? []
        g.push(s)
        groups.set(s.target, g)
      }
      order.render(ordered)
      strips.render(groups)
      for (const [target, group] of groups) {
        const el = byId.get(target)
        if (!el) {
          report(target, `Unknown target ${target}`)
          continue
        }
        let m = DOMMatrix.fromMatrix(base.get(el)!),
          dx = 0,
          dy = 0
        try {
          for (const s of group.filter(
            (s) => s.property === 'scaleX' || s.property === 'scaleY',
          )) {
            const p = pivotPoint(
              el,
              s.pivot ??
                asset.anchors?.[target] ?? { kind: 'box', x: 0.5, y: 0.5 },
            ).matrixTransform(base.get(el)!.inverse())
            m = m
              .translate(p.x, p.y)
              .scale(
                s.property === 'scaleX' ? s.value : 1,
                s.property === 'scaleY' ? s.value : 1,
              )
              .translate(-p.x, -p.y)
          }
          for (const s of group) {
            if (s.property === 'rotation') {
              const p = pivotPoint(
                el,
                s.pivot ??
                  asset.anchors?.[target] ?? { kind: 'box', x: 0.5, y: 0.5 },
              )
              m = new DOMMatrix()
                .translate(p.x, p.y)
                .rotate(s.value)
                .translate(-p.x, -p.y)
                .multiply(m)
            }
            if (s.property === 'x') dx = s.value
            if (s.property === 'y') dy = -s.value
            if (s.property === 'angle')
              report(target, `Bone angle requires a mesh target: ${target}`)
          }
          // Opacity is a factor of rest; visible (on/off) can reveal a part authored at opacity 0.
          const factor = group.find((s) => s.property === 'opacity')?.value,
            visible = group.find((s) => s.property === 'visible')?.value
          if (factor !== undefined || visible !== undefined) {
            const rest = opacity.get(el)!
            const base =
              visible === undefined ? rest : visible >= 0.5 ? rest > 0 ? rest : 1 : 0
            el.style.opacity = String(base * (factor ?? 1))
          }
          // An opacity cue must not replace a bone attachment's posed matrix.
          if (curves && group.every(s => s.property === 'visible' || s.property === 'opacity')) continue
          // An attached prop can opt into document units so resizing the
          // standalone player keeps its position relative to the hand.
          if (el.getAttribute('data-motion-units') === 'document') {
            const offset = new DOMPoint(dx, dy, 0, 0).matrixTransform(documentFrame)
            dx = offset.x
            dy = offset.y
          }
          const inv = parentScreen.get(el)!.inverse()
          m.e += inv.a * dx + inv.c * dy
          m.f += inv.b * dx + inv.d * dy
          el.setAttribute(
            'transform',
            `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`,
          )
        } catch (e) {
          report(target, String(e))
        }
      }
    },
  }
}
export async function createSvgMotion(
  svg: SVGSVGElement,
  asset: SvgAsset,
  spec: unknown,
  options: MotionOptions = {},
) {
  compileMotion(spec)
  return controlMotion(svg, svgRenderer(svg, asset, options), spec, options)
}
