import { describe, expect, it } from 'vitest'
import { IR_AUTHORING_GUIDE } from '../src/llm/ir_guide'
import { logoMode } from '../src/modes/logo'
import { xmlToDocument } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'

// Slice G: the agent guide + mode prompts must (a) actually teach the new
// vocabulary and (b) only document syntax the codec can parse and the compiler
// can render cleanly. We wrap the guide's hand-authored snippets in a full
// <Document> (with the palette keys they reference) and assert they parse +
// compile with NO warnings — guarding against documenting un-parseable syntax.

const palette = `<Palette>
  <Color name="ink" hex="#10203a" />
  <Color name="accent" hex="#1f6feb" />
  <Color name="bg" hex="#ffffff" />
</Palette>`

function compileSnippet(opts: { defs?: string; root: string; constraints?: string }) {
  const xml = `<Document size="512">
${palette}
${opts.defs ? `<Defs>${opts.defs}</Defs>` : ''}
<Root>${opts.root}</Root>
${opts.constraints ? `<Constraints>${opts.constraints}</Constraints>` : ''}
</Document>`
  const doc = xmlToDocument(xml)
  return compileToSvg(doc)
}

describe('Slice G — geometric construction guide + prompts', () => {
  it('IR_AUTHORING_GUIDE teaches the new construction vocabulary', () => {
    expect(IR_AUTHORING_GUIDE).toContain('GEOMETRIC CONSTRUCTION')
    expect(IR_AUTHORING_GUIDE).toContain('BOOLEAN')
    expect(IR_AUTHORING_GUIDE).toContain('subtract')
    expect(IR_AUTHORING_GUIDE).toContain('PAINT THE BOOLEAN, NOT ITS OPERANDS')
    expect(IR_AUTHORING_GUIDE).toContain('OFFSET')
    expect(IR_AUTHORING_GUIDE).toContain('GRID')
    expect(IR_AUTHORING_GUIDE).toContain('snap')
    expect(IR_AUTHORING_GUIDE).toContain('GoldenRatio')
    expect(IR_AUTHORING_GUIDE).toContain('DECLARE THE CONSTRUCTION, NEVER THE RESULTING PATH')
  })

  it('IR_AUTHORING_GUIDE teaches the animation vocabulary (kinetic typography / draw-on)', () => {
    expect(IR_AUTHORING_GUIDE).toContain('ANIMATION')
    expect(IR_AUTHORING_GUIDE).toContain('drawOn')
    expect(IR_AUTHORING_GUIDE).toContain('kineticText')
    expect(IR_AUTHORING_GUIDE).toContain('perLetterDelay')
  })

  it('the guide notes polyline operands are implicitly closed/filled + line/text unsupported', () => {
    // Fix 5: authors must know a polyline boolean operand auto-closes (shares the
    // polygon case), and that line/text operands contribute no geometry in v1.
    expect(IR_AUTHORING_GUIDE).toContain('polyline operand is implicitly CLOSED and FILLED')
    expect(IR_AUTHORING_GUIDE).toContain('UNSUPPORTED in v1')
  })

  it('compose + critic system prompts reference the new constructs', () => {
    expect(logoMode.composeSystem).toContain('<Grid')
    expect(logoMode.composeSystem).toContain('snap="g8"')
    expect(logoMode.composeSystem).toContain('Boolean')
    expect(logoMode.composeSystem).toContain('Offset')
    expect(logoMode.criticSystem).toContain('addBoolean')
    expect(logoMode.criticSystem).toContain('addOffset')
    expect(logoMode.criticSystem).toContain('GoldenRatio')
  })

  it('the documented <Boolean subtract> example parses + compiles clean', () => {
    const { svg, warnings } = compileSnippet({
      root: `<Boolean op="subtract" id="ring" fill="ink" fillRule="evenodd">
        <Circle center="0 0" r="0.6" />
        <Circle center="0 0" r="0.42" />
      </Boolean>`,
    })
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
  })

  it('the documented <Offset> example parses + compiles clean', () => {
    const { svg, warnings } = compileSnippet({
      root: `<Offset by="-0.04" fill="bg" id="inner-cut">
        <Circle center="0 0" r="0.6" />
      </Offset>`,
    })
    expect(warnings).toEqual([])
    expect(svg).toContain('<path')
  })

  it('the documented <Grid>/snap/<GoldenRatio> example parses + compiles clean', () => {
    const { warnings } = compileSnippet({
      defs: `<Grid id="g8" divisions="8" golden="true" />`,
      root: `<Circle id="disc" center="0 0" r="0.618" fill="accent" snap="g8" snapTo="golden" />`,
      constraints: `<GoldenRatio a="disc" b="disc" axis="r" />`,
    })
    expect(warnings).toEqual([])
  })
})
