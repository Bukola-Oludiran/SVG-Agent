import { describe, expect, it } from 'vitest'
import type { Document, Shape } from '../src/ir/types'
import { compileToSvg } from '../src/compile/resolve'
import { documentToXml, xmlToDocument } from '../src/ir/xml'

// Kinetic typography / stroke draw-on (SMIL). resvg is a STATIC renderer, so the BASE attributes
// encode the resting/final state (a correct poster frame) and the <animate>/<animateTransform>
// elements play the intro in a browser. These deterministic tests assert the emitted SVG structure
// + the codec round-trip + that a static poster still rasterizes; the live playback is the e2e.

function doc(root: Shape[]): Document {
  return { size: 256, root: { kind: 'group', children: root } }
}
function svgOf(shapes: Shape[]): string {
  return compileToSvg(doc(shapes)).svg
}

describe('stroke draw-on', () => {
  it('drawOn sets pathLength-normalized dash base (resting=drawn) + animates dashoffset 1→0', () => {
    const svg = svgOf([
      {
        kind: 'path',
        commands: [{ op: 'M', to: { x: -0.3, y: 0 } }, { op: 'L', to: { x: 0.3, y: 0 } }],
        paint: { stroke: { kind: 'hex', value: '#fff' }, strokeWidth: 0.02, fill: { kind: 'none' } },
        animate: [{ kind: 'drawOn', dur: 1.5, ease: 'easeInOut' }],
      },
    ])
    expect(svg).toContain('pathLength="1"')
    expect(svg).toContain('stroke-dasharray="1"')
    expect(svg).toContain('stroke-dashoffset="0"') // resting/poster = fully drawn
    expect(svg).toMatch(/<animate attributeName="stroke-dashoffset" values="1;0"/)
    expect(svg).toContain('dur="1.5s"')
    expect(svg).toContain('keySplines="0.42 0 0.58 1"') // easeInOut
    expect(svg).toContain('fill="freeze"')
  })

  it('drawOn on a shape with no stroke warns (the draw-on would be invisible)', () => {
    const { warnings } = compileToSvg(
      doc([
        {
          kind: 'circle',
          center: { x: 0, y: 0 },
          r: 0.3,
          paint: { fill: { kind: 'hex', value: '#fff' } },
          animate: [{ kind: 'drawOn', dur: 1 }],
        },
      ]),
    )
    expect(warnings.some((w) => /drawOn/.test(w) && /stroke/.test(w))).toBe(true)
  })
})

describe('entrance animations', () => {
  it('fadeIn animates opacity 0→resting; linear ease uses no keySplines', () => {
    const svg = svgOf([
      { kind: 'circle', center: { x: 0, y: 0 }, r: 0.3, paint: { fill: { kind: 'hex', value: '#fff' } }, animate: [{ kind: 'fadeIn', dur: 0.8 }] },
    ])
    expect(svg).toMatch(/<animate attributeName="opacity" values="0;1"/)
    expect(svg).not.toContain('keySplines') // linear
  })

  it('slideIn emits an additive translate from→0', () => {
    const svg = svgOf([
      { kind: 'rect', center: { x: 0, y: 0 }, width: 0.4, height: 0.4, paint: { fill: { kind: 'hex', value: '#fff' } }, animate: [{ kind: 'slideIn', dur: 1, from: { x: -0.5, y: 0 } }] },
    ])
    expect(svg).toMatch(/<animateTransform attributeName="transform" type="translate" additive="sum" values="-0.5 0;0 0"/)
  })

  it('a delayed loop animation emits begin + repeatCount=indefinite', () => {
    const svg = svgOf([
      { kind: 'circle', center: { x: 0, y: 0 }, r: 0.3, paint: { fill: { kind: 'hex', value: '#fff' } }, animate: [{ kind: 'fadeIn', dur: 0.5, delay: 0.25, repeat: 'loop' }] },
    ])
    expect(svg).toContain('begin="0.25s"')
    expect(svg).toContain('repeatCount="indefinite"')
  })
})

describe('kinetic typography', () => {
  it('kineticText splits glyphs into per-letter <tspan>s with staggered begin times', () => {
    const svg = svgOf([
      {
        kind: 'text',
        at: { x: 0, y: 0 },
        content: 'ABC',
        fontSize: 0.2,
        paint: { fill: { kind: 'hex', value: '#fff' } },
        animate: [{ kind: 'kineticText', dur: 0.6, mode: 'fade', perLetterDelay: 0.1 }],
      },
    ])
    const tspans = svg.match(/<tspan/g) ?? []
    expect(tspans).toHaveLength(3)
    // staggered begins: letter 0 @ 0s, letter 1 @ 0.1s, letter 2 @ 0.2s
    expect(svg).toContain('begin="0s"')
    expect(svg).toContain('begin="0.1s"')
    expect(svg).toContain('begin="0.2s"')
    expect(svg).toMatch(/<tspan>A<animate attributeName="opacity" values="0;1"/)
  })

  it('kineticText mode:slide adds a per-letter dy drop alongside the fade', () => {
    const svg = svgOf([
      {
        kind: 'text',
        at: { x: 0, y: 0 },
        content: 'Hi',
        fontSize: 0.2,
        paint: { fill: { kind: 'hex', value: '#fff' } },
        animate: [{ kind: 'kineticText', dur: 0.5, mode: 'slide', perLetterDelay: 0.08, from: { x: 0, y: -0.05 } }],
      },
    ])
    expect(svg).toMatch(/<animate attributeName="dy" values="-0.05;0"/)
  })

  it('kineticText on a non-text shape warns and is ignored', () => {
    const { warnings, svg } = compileToSvg(
      doc([
        { kind: 'circle', center: { x: 0, y: 0 }, r: 0.3, paint: { fill: { kind: 'hex', value: '#fff' } }, animate: [{ kind: 'kineticText', dur: 0.5, mode: 'fade', perLetterDelay: 0.1 }] },
      ]),
    )
    expect(warnings.some((w) => /kineticText/.test(w))).toBe(true)
    expect(svg).not.toContain('<tspan')
  })
})

describe('additive / poster invariants', () => {
  it('a doc with NO animations is byte-identical to before (no <animate>/pathLength tokens)', () => {
    const svg = svgOf([{ kind: 'circle', center: { x: 0, y: 0 }, r: 0.3, paint: { fill: { kind: 'hex', value: '#fff' } } }])
    expect(svg).not.toContain('<animate')
    expect(svg).not.toContain('pathLength')
  })

  it('compileToSvg of an animated doc still produces a valid static poster (no errors)', () => {
    const { svg, warnings } = compileToSvg(
      doc([
        {
          kind: 'path',
          commands: [{ op: 'M', to: { x: -0.3, y: 0 } }, { op: 'C', c1: { x: 0, y: 0.4 }, c2: { x: 0, y: -0.4 }, to: { x: 0.3, y: 0 } }],
          paint: { stroke: { kind: 'hex', value: '#fff' }, strokeWidth: 0.03, fill: { kind: 'none' } },
          animate: [{ kind: 'drawOn', dur: 2 }],
        },
        { kind: 'text', at: { x: 0, y: -0.4 }, content: 'Hello', fontSize: 0.15, paint: { fill: { kind: 'hex', value: '#fff' } }, animate: [{ kind: 'kineticText', dur: 1, mode: 'slide', perLetterDelay: 0.05 }] },
      ]),
    )
    expect(svg).toContain('</svg>')
    expect(warnings).toHaveLength(0)
  })
})

describe('codec round-trip', () => {
  it('all four animation kinds round-trip deep-equal through MoonXML', () => {
    const fixture: Document = doc([
      {
        kind: 'path',
        id: 'p',
        commands: [{ op: 'M', to: { x: -0.3, y: 0 } }, { op: 'L', to: { x: 0.3, y: 0 } }],
        paint: { stroke: { kind: 'hex', value: '#fff' }, strokeWidth: 0.02, fill: { kind: 'none' } },
        animate: [
          { kind: 'drawOn', dur: 1.5, ease: 'easeInOut', delay: 0.2 },
          { kind: 'fadeIn', dur: 0.5, repeat: 'loop' },
        ],
      },
      {
        kind: 'rect',
        center: { x: 0, y: 0.4 },
        width: 0.3,
        height: 0.3,
        paint: { fill: { kind: 'hex', value: '#fff' } },
        animate: [{ kind: 'slideIn', dur: 1, from: { x: -0.4, y: 0.1 } }],
      },
      {
        kind: 'text',
        at: { x: 0, y: -0.4 },
        content: 'Hi',
        fontSize: 0.2,
        paint: { fill: { kind: 'hex', value: '#fff' } },
        animate: [{ kind: 'kineticText', dur: 0.8, mode: 'slide', perLetterDelay: 0.07, from: { x: 0, y: -0.06 } }],
      },
    ])
    const back = xmlToDocument(documentToXml(fixture))
    expect(back).toEqual(fixture)
  })

  it('a doc with no animations emits no <Animate> and round-trips deep-equal', () => {
    const fixture: Document = doc([{ kind: 'circle', id: 'c', center: { x: 0, y: 0 }, r: 0.3, paint: { fill: { kind: 'hex', value: '#fff' } } }])
    const xml = documentToXml(fixture)
    expect(xml).not.toContain('<Animate')
    expect(xmlToDocument(xml)).toEqual(fixture)
  })
})
