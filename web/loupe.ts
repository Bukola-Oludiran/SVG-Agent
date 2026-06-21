// Browser-only interactive loupe (P6c) — the SVG twin of Scopper's pointer-following lens. Picasso's
// `lens` is a crisp VECTOR magnifier; here a browser re-renders it at the pointer position on each move
// and swaps the loupe in place, so it shows (magnified) whatever vector content is under the pointer.
// Relies on the stable emitted ids (test/lens-stable-ids.test.ts): the loupe group is `id="loupe"`, so
// the scene around it is untouched. compileToSvg runs IN THE BROWSER (pure, deterministic, no resvg).
import { compileToSvg } from '../src/compile/resolve'
import type { Document, Shape } from '../src/ir/types'

const SIZE = 480

// A fine multi-colored dot grid — fine detail so the magnification (and moving it over new dots) is
// obvious both visually and to the e2e (different content under the loupe ⇒ a different #loupe subtree).
const detail: Shape[] = []
for (let r = -5; r <= 5; r++)
  for (let c = -5; c <= 5; c++) {
    const hue = ((r + 5) * 13 + (c + 5) * 27) % 360
    detail.push({ kind: 'circle', center: { x: c * 0.09, y: r * 0.09 }, r: 0.022, paint: { fill: { kind: 'hsl', h: hue, s: 78, l: 56 } } })
  }
const scene: Shape[] = [{ kind: 'rect', center: { x: 0, y: 0 }, width: 2, height: 2, paint: { fill: { kind: 'hex', value: '#0e1320' } } }, ...detail]

const docAt = (cx: number, cy: number): Document => ({
  size: SIZE,
  root: { kind: 'group', children: [...scene, { kind: 'lens', id: 'loupe', center: { x: cx, y: cy }, radius: 0.34, magnify: 2.6, meniscus: true, glint: true, children: detail }] },
})

const stage = document.getElementById('stage') as HTMLDivElement

/** Re-render the scene with the loupe at (cx,cy) (normalized center-origin, y-up) and swap the DOM. The
 * loupe is found again by its stable id after each render. compileToSvg output is from our own
 * deterministic compiler over hardcoded content (no external input) → innerHTML is trusted here. */
function setLoupe(cx: number, cy: number): void {
  const { svg } = compileToSvg(docAt(cx, cy))
  stage.innerHTML = svg
  const svgEl = stage.querySelector('svg') as SVGSVGElement
  ;(window as unknown as { __svg: SVGSVGElement }).__svg = svgEl
}

// Map a pointer position over the SVG → normalized center-origin (y-up) and move the loupe there.
stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect()
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
  const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2
  setLoupe(nx, ny)
})

setLoupe(0, 0)

// e2e hooks: drive the loupe deterministically (no flaky synthetic pointer events) + read the loupe back.
;(window as unknown as { __setLoupe: (x: number, y: number) => void }).__setLoupe = setLoupe
;(window as unknown as { __loupeHtml: () => string }).__loupeHtml = () => (document.getElementById('loupe') as unknown as SVGGElement)?.outerHTML ?? ''
