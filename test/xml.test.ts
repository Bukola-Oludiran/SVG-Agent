import { describe, it, expect } from 'vitest'
import type { Document } from '../src/ir/types'
import { documentToXml, xmlToDocument, XmlError } from '../src/ir/xml'
import { validateDocument } from '../src/ir/schema'
import { compileToSvg } from '../src/compile/resolve'

// A rich fixture exercising every shape kind, every def kind (incl. clipPath/mask),
// symmetry generators, constraints, palette, and the new paint fields (fillRule,
// filter, stop-opacity, clip, mask).
const fixture: Document = {
  size: 512,
  background: { kind: 'hex', value: '#0f1020' },
  palette: {
    moon: { kind: 'hex', value: '#f4e8c1' },
    ink: { kind: 'hsl', h: 220, s: 30, l: 12, a: 0.8 },
  },
  defs: [
    {
      kind: 'linearGradient',
      id: 'sheen',
      from: { x: -0.5, y: 0 },
      to: { x: 0.5, y: 0 },
      stops: [
        { offset: 0, color: { kind: 'ref', ref: 'moon' } },
        { offset: 1, color: { kind: 'hex', value: '#ffffff' }, opacity: 0 },
      ],
    },
    {
      kind: 'radialGradient',
      id: 'glow',
      center: { x: 0, y: 0 },
      r: 0.6,
      stops: [{ offset: 0, color: { kind: 'hex', value: '#ffffff' } }],
    },
    {
      kind: 'conicGradient',
      id: 'platterMetal',
      center: { x: 0.5, y: 0.5 },
      fromAngleDeg: 0,
      segments: 48,
      stops: [
        { offset: 0, color: { kind: 'hex', value: '#c0c0c0' } },
        { offset: 0.25, color: { kind: 'hex', value: '#9aa0aa' }, angle: 90 },
        { offset: 0.5, color: { kind: 'hex', value: '#c0c0c0' }, opacity: 0.9 },
        { offset: 1, color: { kind: 'ref', ref: 'moon' } },
      ],
    },
    { kind: 'dropShadow', id: 'sh', dx: 0.01, dy: -0.02, blur: 0.01, color: { kind: 'hex', value: '#000000' } },
    { kind: 'innerShadow', id: 'bev', dx: 0.005, dy: -0.005, blur: 0.004, color: { kind: 'hex', value: '#ffffff' } },
    { kind: 'bevel', id: 'deckBevel', widthPx: 3, intensity: 0.6, lightColor: { kind: 'hex', value: '#ffffff' }, darkColor: { kind: 'hex', value: '#202020' }, dir: { x: 0, y: 1 } },
    { kind: 'bevel', id: 'bareBevel' },
    { kind: 'clipPath', id: 'cut', shape: { kind: 'circle', center: { x: 0, y: 0 }, r: 0.6 } },
    {
      kind: 'mask',
      id: 'biteMask',
      shape: {
        kind: 'group',
        children: [
          { kind: 'rect', center: { x: 0, y: 0 }, width: 2, height: 2, paint: { fill: { kind: 'hex', value: '#ffffff' } } },
          { kind: 'circle', center: { x: 0.28, y: 0.1 }, r: 0.52, paint: { fill: { kind: 'hex', value: '#000000' } } },
        ],
      },
    },
  ],
  root: {
    kind: 'group',
    children: [
      {
        kind: 'circle',
        id: 'moon',
        center: { x: 0, y: 0 },
        r: 0.6,
        mask: 'biteMask',
        material: 'matte-plastic',
        elevation: 3,
        jitter: { rotationDeg: 8, offset: 0.01, peelCorner: 'tr' },
        paint: { fill: { kind: 'ref', ref: 'moon' }, filter: ['bev', 'sh'] },
      },
      {
        kind: 'symmetry',
        symmetry: { op: 'mirror', axis: 'vertical' },
        child: { kind: 'circle', id: 'star', center: { x: -0.22, y: 0.18 }, r: 0.04, clip: 'cut', paint: { fill: { kind: 'ref', ref: 'ink' } } },
      },
      {
        kind: 'symmetry',
        symmetry: { op: 'radial', count: 6, around: { x: 0, y: 0 } },
        includeOriginal: false,
        child: { kind: 'rect', center: { x: 0.4, y: 0 }, width: 0.05, height: 0.2, rx: 0.01, paint: { fill: { kind: 'url', id: 'sheen' } } },
      },
      {
        kind: 'symmetry',
        symmetry: { op: 'array', rows: 2, cols: 3, step: { x: 0.1, y: 0.1 } },
        child: { kind: 'ellipse', center: { x: 0, y: 0 }, rx: 0.02, ry: 0.03 },
      },
      {
        kind: 'group',
        id: 'lockup',
        transform: { translate: { x: 0, y: -0.2 }, rotate: 0, scale: 1 },
        children: [
          {
            kind: 'text',
            at: { x: 0, y: -0.82 },
            content: 'LUNAR BREW',
            fontSize: 0.16,
            fontFamily: 'serif',
            fontWeight: 700,
            anchor: 'middle',
            paint: { fill: { kind: 'ref', ref: 'moon' } },
          },
        ],
      },
      {
        kind: 'path',
        id: 'crescent',
        paint: { fill: { kind: 'ref', ref: 'ink' }, fillRule: 'evenodd' },
        commands: [
          { op: 'M', to: { x: -0.02, y: 0.677 } },
          { op: 'C', c1: { x: 0.1, y: 0.4 }, c2: { x: 0.1, y: -0.4 }, to: { x: -0.02, y: -0.677 } },
          { op: 'Q', c: { x: -0.3, y: 0 }, to: { x: -0.02, y: 0.677 } },
          { op: 'Z' },
        ],
      },
      { kind: 'polyline', points: [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }, { x: 0, y: 0.15 }], paint: { stroke: { kind: 'hex', value: '#ffffff' }, strokeWidth: 0.005 } },
      { kind: 'polygon', points: [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }, { x: 0, y: 0.15 }], paint: { fill: { kind: 'none' } } },
      { kind: 'line', a: { x: -0.5, y: -0.9 }, b: { x: 0.5, y: -0.9 }, transform: { scale: { x: 1.5, y: 2 } }, paint: { stroke: { kind: 'hex', value: '#ffffff' }, opacity: 0.5 } },
    ],
  },
  constraints: [
    { kind: 'concentric', ids: ['moon', 'star'] },
    { kind: 'centerOn', a: 'lockup', b: 'moon' },
    { kind: 'align', a: 'crescent', b: 'moon', edge: 'cx' },
    { kind: 'distribute', ids: ['moon', 'star'], axis: 'x' },
  ],
  globalLight: { angleDeg: 75, intensity: 1, elevation: 60 },
  imperfection: { seed: 7 },
}

describe('xml codec', () => {
  it('round-trips the full IR: doc -> xml -> doc deep-equals doc', () => {
    const xml = documentToXml(fixture)
    const back = xmlToDocument(xml)
    expect(back).toEqual(fixture)
  })

  it('emits semantic tags and normalized-coord attributes (not pixels)', () => {
    const xml = documentToXml(fixture)
    expect(xml).toContain('<Document size="512"')
    expect(xml).toContain('<ClipPath id="cut">')
    expect(xml).toContain('<Mask id="biteMask">')
    expect(xml).toContain('<Symmetry mirror="vertical">')
    expect(xml).toContain('fillRule="evenodd"')
    expect(xml).toContain('filter="bev sh"')
    expect(xml).toContain('mask="biteMask"')
    // a coordinate stays normalized (center-origin), never a pixel value
    expect(xml).toContain('center="0 0"')
    // illustration material/light layer: NAMED flat scalar attrs (no packed
    // mini-language) so the codec is exactly invertible per optional field.
    expect(xml).toContain('lightAngle="75"')
    expect(xml).toContain('lightIntensity="1"')
    expect(xml).toContain('lightElevation="60"')
    expect(xml).toContain('seed="7"')
    expect(xml).toContain('material="matte-plastic"')
    expect(xml).toContain('jitterRot="8"')
    expect(xml).toContain('jitterOff="0.01"')
    expect(xml).toContain('jitterPeel="tr"')
  })

  it('the parsed doc passes zod and compiles to SVG with the new features wired', () => {
    const doc = xmlToDocument(documentToXml(fixture))
    expect(validateDocument(doc).ok).toBe(true)
    const { svg, warnings } = compileToSvg(doc)
    // clip/mask defs emitted with userSpaceOnUse; refs applied; fill-rule + stop-opacity present
    expect(svg).toContain('clipPathUnits="userSpaceOnUse"')
    expect(svg).toContain('maskContentUnits="userSpaceOnUse"')
    expect(svg).toContain('clip-path="url(#cut)"')
    expect(svg).toContain('mask="url(#biteMask)"')
    expect(svg).toContain('fill-rule="evenodd"')
    expect(svg).toContain('stop-opacity="0"')
    // filter chain wraps the moon in nested <g filter=...>
    expect(svg).toContain('filter="url(#sh)"')
    expect(svg).toContain('filter="url(#bev)"')
    // only the legitimate unknown-ref/unimplemented-constraint warnings, no crashes
    expect(Array.isArray(warnings)).toBe(true)
  })

  it('parses hand-authored XML (the canonical crescent surface)', () => {
    const doc = xmlToDocument(`
      <Document size="512" background="#0f1020">
        <Palette>
          <Color name="moon" hex="#f4e8c1" />
        </Palette>
        <Defs>
          <Mask id="biteMask">
            <Group>
              <Rect center="0 0" width="2" height="2" fill="#ffffff" />
              <Circle center="0.28 0.1" r="0.52" fill="#000000" />
            </Group>
          </Mask>
        </Defs>
        <Root>
          <!-- the moon, masked into a true crescent -->
          <Circle id="moon" center="0 0" r="0.6" fill="moon" mask="biteMask" />
          <Text at="0 -0.82" content="LUNAR BREW" fontSize="0.16" fill="moon" />
        </Root>
      </Document>`)
    expect(doc.size).toBe(512)
    expect(doc.root.children).toHaveLength(2)
    expect(doc.root.children[0]).toMatchObject({ kind: 'circle', id: 'moon', mask: 'biteMask' })
    expect(doc.defs?.[0]).toMatchObject({ kind: 'mask', id: 'biteMask' })
  })

  it('throws XmlError on malformed XML and on schema-invalid XML', () => {
    expect(() => xmlToDocument('<Document><Root></Document>')).toThrow()
    // missing required `size` -> zod rejects -> XmlError
    expect(() => xmlToDocument('<Document><Root></Root></Document>')).toThrow(XmlError)
  })

  // Fix 2: NAMED flat globalLight attrs must be exactly invertible per optional
  // field — omitting one can't shift another's value (the positional bug).
  it('round-trips globalLight with intensity OMITTED + elevation present', () => {
    const doc: Document = {
      size: 256,
      root: { kind: 'group', children: [] },
      globalLight: { angleDeg: 90, elevation: 45 },
    }
    const xml = documentToXml(doc)
    expect(xml).toContain('lightAngle="90"')
    expect(xml).toContain('lightElevation="45"')
    expect(xml).not.toContain('lightIntensity')
    const back = xmlToDocument(xml)
    // intensity must NOT have absorbed 45; elevation stays 45.
    expect(back.globalLight).toEqual({ angleDeg: 90, elevation: 45 })
  })

  it('round-trips globalLight with elevation OMITTED (intensity present)', () => {
    const doc: Document = {
      size: 256,
      root: { kind: 'group', children: [] },
      globalLight: { angleDeg: 30, intensity: 0.7 },
    }
    const xml = documentToXml(doc)
    expect(xml).toContain('lightAngle="30"')
    expect(xml).toContain('lightIntensity="0.7"')
    expect(xml).not.toContain('lightElevation')
    const back = xmlToDocument(xml)
    expect(back.globalLight).toEqual({ angleDeg: 30, intensity: 0.7 })
  })
})
