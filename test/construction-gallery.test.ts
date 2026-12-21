import { describe, it, expect } from 'vitest'
import { constructDrawing, example, examples, exercise, lessons } from '../src/construction'
import { compileToSvg } from '../src/compile/resolve'
import { validateDocument } from '../src/ir/schema'
import { Resvg } from '@resvg/resvg-js'
import { lesson } from '../src/construction/lessons'

const plans = new Map(Object.keys(examples).map((id) => [id, example(id).plan]))
for (const l of lessons)
  if (l.medium && l.medium !== example(l.example).plan.medium)
    plans.set(l.example + ' / ' + l.medium, exercise(l))
describe('Construction | every distinct lesson plan', () => {
  for (const [name, plan] of plans)
    it(
      name,
      () => {
        const { document, report } = constructDrawing(plan)
        const result = validateDocument(document)
        expect(result.error).toBeUndefined()
        expect(report.counts.paths).toBeGreaterThan(0)
        expect(report.counts.paths).toBeLessThan(20000)
        for (const e of report.evidence) expect(lesson(e.method).id).toBe(e.method)
        const { svg, warnings } = compileToSvg(document)
        expect(warnings).toEqual([])
        expect(svg).not.toMatch(/NaN|Infinity|<image|<script|<text|<filter|foreignObject|\shref=/)
        const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((r) => r[1])
        expect(new Set(ids).size).toBe(ids.length)
        expect(ids.length).toBeGreaterThanOrEqual(report.counts.paths)
        const pixels = new Resvg(svg, {
          fitTo: { mode: 'width', value: 184 },
          font: { loadSystemFonts: false },
        }).render().pixels
        let drawn = 0
        for (let i = 0; i < pixels.length; i += 4)
          if (Math.max(...[0, 1, 2, 3].map((k) => Math.abs(pixels[i + k]! - pixels[k]!))) > 8) drawn++
        expect(drawn).toBeGreaterThan(45)
        JSON.stringify(report, (_, v) => {
          if (typeof v === 'number' && !Number.isFinite(v)) throw Error('Non-finite control')
          return v
        })
      },
      30000,
    )
})
