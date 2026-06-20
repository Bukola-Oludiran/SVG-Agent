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
      // A boolean (subtract) — exercises polygon-clipping IN THE BROWSER bundle, so a regression of the
      // CJS/ESM-default import (functions resolving to undefined) surfaces as a page error in the e2e.
      {
        kind: 'boolean',
        op: 'subtract',
        id: 'ring',
        paint: { fill: { kind: 'hex', value: '#2a2c44' } },
        children: [
          { kind: 'circle', center: { x: -0.2, y: -0.2 }, r: 0.3 },
          { kind: 'circle', center: { x: -0.2, y: -0.2 }, r: 0.16 },
        ],
      },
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
