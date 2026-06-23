// S2 — draft typography. `case` (upper/lower/title) is applied at ONE shared point (resolve.casedContent)
// so the live `<text>` draft, the kineticText splitter, and the lowered `outlineText` outline ALL show
// the same letters — retiring the "UPPER draft / lowercase outline" divergence. Plus `tracking` →
// `letter-spacing` on the live draft so it previews the spacing the outline already applies. Every
// field is optional → absent ⇒ byte-identical.

import { describe, expect, it } from 'vitest'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import { validateDocument } from '../src/ir/schema'
import { casedContent } from '../src/type/glyphs'
import type { Document, Shape, TextCase } from '../src/ir/types'

const INK = { kind: 'hex', value: '#101014' } as const
const docOf = (s: Shape): Document => ({ size: 256, root: { kind: 'group', children: [s] } })
const text = (content: string, over: Partial<Extract<Shape, { kind: 'text' }>> = {}): Shape => ({
  kind: 'text', at: { x: 0, y: 0 }, content, fontSize: 0.4, anchor: 'middle', paint: { fill: INK }, ...over,
})
const outline = (content: string, over: Partial<Extract<Shape, { kind: 'outlineText' }>> = {}): Shape => ({
  kind: 'outlineText', at: { x: 0, y: 0 }, content, font: 'grotesk', fontSize: 0.4, anchor: 'middle', paint: { fill: INK }, ...over,
})

/** Concatenated text content of the emitted live <text> (incl. kineticText <tspan> splits, whose
 *  letter text precedes child <animate> elements — so capture up to the first child `<`, not `</tspan>`). */
function textContent(svg: string): string {
  const tspans = [...svg.matchAll(/<tspan\b[^>]*>([^<]*)/g)].map((m) => m[1]).join('')
  if (tspans) return tspans
  const m = svg.match(/<text\b[^>]*>([^<]*)/)
  return m ? m[1]! : ''
}

describe('casedContent — pure transform', () => {
  it('upper/lower/title and identity', () => {
    expect(casedContent('Sanji', 'upper')).toBe('SANJI')
    expect(casedContent('Sanji', 'lower')).toBe('sanji')
    expect(casedContent('sanji studio', 'title')).toBe('Sanji Studio')
    expect(casedContent('  hi  there', 'title')).toBe('  Hi  There') // word-start only, whitespace preserved
    expect(casedContent('Sanji')).toBe('Sanji') // identity when absent
    expect(casedContent('Sanji', undefined)).toBe('Sanji')
  })
})

describe('case — the SAME letters on the draft AND the outline (the unification)', () => {
  for (const [c, src, want] of [['upper', 'go', 'GO'], ['lower', 'GO', 'go'], ['title', 'sanji studio', 'Sanji Studio']] as [TextCase, string, string][]) {
    it(`case '${c}': live <text> renders "${want}" AND the outline is byte-identical to outlining "${want}"`, () => {
      // Draft: the live <text> element shows the cased letters.
      const draft = compileToSvg(docOf(text(src, { case: c }))).svg
      expect(textContent(draft)).toBe(want)

      // Outline: cutting "src" with case 'c' == cutting the literal "want" with no case. Same geometry,
      // proving the draft and the outline can never disagree on which letters get cut.
      const cased = compileToSvg(docOf(outline(src, { case: c }))).svg
      const literal = compileToSvg(docOf(outline(want))).svg
      expect(cased).toBe(literal)
    })
  }

  it('kineticText inherits the case (the splitter reads the already-cased content)', () => {
    const svg = compileToSvg(docOf(text('go', { case: 'upper', animate: [{ kind: 'kineticText', dur: 1, mode: 'fade', perLetterDelay: 0.1 }] }))).svg
    expect(svg).toContain('<tspan')
    expect(textContent(svg)).toBe('GO') // not "go"
  })
})

describe('tracking — letter-spacing on the live draft', () => {
  it('emits a letter-spacing attribute in normalized units', () => {
    expect(compileToSvg(docOf(text('AV', { tracking: 0.03 }))).svg).toContain('letter-spacing="0.03"')
  })
  it('absent tracking emits NO letter-spacing (byte-identical)', () => {
    expect(compileToSvg(docOf(text('AV'))).svg).not.toContain('letter-spacing')
  })
})

describe('back-compat + codec round-trip', () => {
  it('a text/outline with NO case/tracking is byte-identical and tag-clean', () => {
    const t = docOf(text('Plain'))
    expect(documentToXml(t)).not.toContain('case=')
    expect(documentToXml(t)).not.toContain('tracking=')
    expect(compileToSvg(t).svg).toBe(compileToSvg(t).svg)
    // The pre-S2 emit had no letter-spacing; an untracked text must still not carry it.
    expect(compileToSvg(t).svg).not.toContain('letter-spacing')
  })

  it('round-trips text(case+tracking) and outlineText(case) deep-equal', () => {
    const t = docOf(text('Hi', { case: 'title', tracking: 0.02 }))
    expect(xmlToDocument(documentToXml(t))).toEqual(t)
    const o = docOf(outline('Hi', { case: 'upper', tracking: 0.01 }))
    expect(xmlToDocument(documentToXml(o))).toEqual(o)
  })

  it('round-trips with case ABSENT (omitted, not defaulted-in)', () => {
    const t = docOf(text('Hi'))
    const xml = documentToXml(t)
    expect(xml).not.toContain('case')
    expect(xmlToDocument(xml)).toEqual(t)
  })
})

describe('schema — `case` is a CLOSED enum (invalid values fail loud)', () => {
  it('accepts upper/lower/title but rejects an out-of-set value on text AND outlineText', () => {
    expect(validateDocument(docOf(text('Hi', { case: 'title' }))).ok).toBe(true)
    expect(validateDocument(docOf(outline('Hi', { case: 'upper' }))).ok).toBe(true)
    // 'smallcaps' is a future slice, not yet a valid value — must be rejected, never silently ignored.
    expect(validateDocument(docOf(text('Hi', { case: 'smallcaps' as TextCase }))).ok).toBe(false)
    expect(validateDocument(docOf(outline('Hi', { case: 'Upper' as TextCase }))).ok).toBe(false)
  })
})
