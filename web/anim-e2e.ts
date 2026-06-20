// Browser e2e harness (dev-only) for the ONE thing vitest can't cover: that the emitted SMIL
// animations actually PLAY in a real browser. Compiles a demo doc (a long stroke draw-on) to an
// inline SVG and exposes the <svg> element so the Playwright spec can pause + setCurrentTime() it.
import { compileToSvg } from '../src/compile/resolve'
import type { Document } from '../src/ir/types'

const demo: Document = {
  size: 256,
  background: { kind: 'hex', value: '#0f1020' },
  root: {
    kind: 'group',
    children: [
      {
        kind: 'path',
        id: 'stroke',
        // a big sweeping curve across the canvas so the draw-on visibly fills pixels over time
        commands: [
          { op: 'M', to: { x: -0.7, y: -0.5 } },
          { op: 'C', c1: { x: -0.2, y: 0.8 }, c2: { x: 0.2, y: -0.8 }, to: { x: 0.7, y: 0.5 } },
        ],
        paint: { stroke: { kind: 'hex', value: '#f4e8c1' }, strokeWidth: 0.06, fill: { kind: 'none' } },
        animate: [{ kind: 'drawOn', dur: 2, ease: 'linear' }],
      },
    ],
  },
}

const { svg } = compileToSvg(demo)
const stage = document.getElementById('stage') as HTMLDivElement
// `svg` is produced by our own deterministic compiler from the hardcoded `demo` above (no external
// input) and this file is a dev-only e2e harness — innerHTML is safe here (trusted, self-generated).
stage.innerHTML = svg
const svgEl = stage.querySelector('svg') as SVGSVGElement
;(window as unknown as { __svg: SVGSVGElement }).__svg = svgEl
