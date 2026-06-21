// P5 visual proof: the lens-FILTER Defs (the (B) half of the lens primitive on the SVG side) —
// a depth-of-field `gaussianBlur` and a uniform `chromaticAberration`. Renders an A/B/C/D grid so the
// soft DoF (out-of-focus layer behind a sharp focal subject) and the colored CA fringe are visible.
import { writeFileSync, mkdirSync } from 'node:fs'
import { compileToSvg } from '../src/compile/resolve'
import { rasterize } from '../src/raster/rasterize'
import type { Def, Document, Shape } from '../src/ir/types'

// A "background" detail field (the thing thrown out of focus) + a crisp foreground subject.
const bgDots: Shape[] = []
for (let r = -4; r <= 4; r++)
  for (let c = -4; c <= 4; c++) {
    const hue = ((r + 4) * 11 + (c + 4) * 24) % 360
    bgDots.push({ kind: 'circle', center: { x: c * 0.11, y: r * 0.11 }, r: 0.03, paint: { fill: { kind: 'hsl', h: hue, s: 75, l: 58 } } })
  }
const subject: Shape = { kind: 'text', at: { x: 0, y: 0 }, content: 'FOCUS', fontSize: 0.22, fontWeight: 800, paint: { fill: { kind: 'hex', value: '#f4f7fc' } } }
const card = (fill: string): Shape => ({ kind: 'rect', center: { x: 0, y: 0 }, width: 2, height: 2, paint: { fill: { kind: 'hex', value: fill } } })

// (A) plain — both layers crisp.
const docPlain: Document = { size: 640, root: { kind: 'group', children: [card('#0e1320'), ...bgDots, subject] } }

// (B) DoF — the background dot field is blurred (a separate filtered group), the subject stays sharp.
const dofDefs: Def[] = [{ kind: 'gaussianBlur', id: 'dof', blur: 0.035 }]
const docDof: Document = {
  size: 640,
  defs: dofDefs,
  root: { kind: 'group', children: [card('#0e1320'), { kind: 'group', paint: { filter: ['dof'] }, children: bgDots }, subject] },
}

// (C) CA — chromatic aberration on the sharp subject (visible color fringe on the letters).
const caDefs: Def[] = [{ kind: 'chromaticAberration', id: 'ca', dx: 0.012, dy: 0.008 }]
const docCa: Document = {
  size: 640,
  defs: caDefs,
  root: { kind: 'group', children: [card('#0e1320'), ...bgDots, { ...subject, paint: { ...subject.paint, filter: ['ca'] } }] },
}

// (D) DoF + CA together — blurred background, fringed subject (the full lens-filter look).
const docBoth: Document = {
  size: 640,
  defs: [...dofDefs, ...caDefs],
  root: {
    kind: 'group',
    children: [card('#0e1320'), { kind: 'group', paint: { filter: ['dof'] }, children: bgDots }, { ...subject, paint: { ...subject.paint, filter: ['ca'] } }],
  },
}

mkdirSync('out/lens-p5', { recursive: true })
for (const [name, doc] of [['plain', docPlain], ['dof', docDof], ['ca', docCa], ['dof-ca', docBoth]] as const) {
  const { svg, warnings } = compileToSvg(doc)
  if (warnings.length) console.error(`${name} warnings:`, warnings.join('; '))
  writeFileSync(`out/lens-p5/${name}.svg`, svg)
  writeFileSync(`out/lens-p5/${name}.png`, rasterize(svg, { width: 640 }))
  console.log(`wrote out/lens-p5/${name}.png`)
}
