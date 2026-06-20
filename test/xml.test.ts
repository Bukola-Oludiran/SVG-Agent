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
    // grid Def with all optional scalars present
    { kind: 'grid', id: 'g8', divisions: 8, golden: true, extent: 1 },
    // grid Def with all optional scalars absent (must round-trip absent, never {})
    { kind: 'grid', id: 'bareGrid' },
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
      // Boolean (subtract) with a NESTED boolean operand, optional flattenTol present,
      // painted on the Boolean itself (operands carry geometry only).
      {
        kind: 'boolean',
        id: 'mono',
        op: 'subtract',
        flattenTol: 0.001,
        paint: { fill: { kind: 'ref', ref: 'ink' }, fillRule: 'evenodd' },
        children: [
          { kind: 'circle', center: { x: 0, y: 0 }, r: 0.6 },
          {
            kind: 'boolean',
            op: 'union',
            children: [
              { kind: 'circle', center: { x: -0.1, y: 0 }, r: 0.2 },
              { kind: 'circle', center: { x: 0.1, y: 0 }, r: 0.2 },
            ],
          },
        ],
      },
      // Offset with optional join + flattenTol present.
      {
        kind: 'offset',
        id: 'halo',
        by: 0.05,
        join: 'round',
        flattenTol: 0.002,
        paint: { stroke: { kind: 'hex', value: '#ffffff' }, strokeWidth: 0.004 },
        child: { kind: 'circle', center: { x: 0, y: 0 }, r: 0.5 },
      },
      // A shape locking to the grid via snap/snapTo (Base fields).
      { kind: 'circle', id: 'snapped', center: { x: 0.137, y: -0.31 }, r: 0.1, snap: 'g8', snapTo: 'golden', paint: { fill: { kind: 'ref', ref: 'moon' } } },
    ],
  },
  constraints: [
    { kind: 'concentric', ids: ['moon', 'star'] },
    { kind: 'centerOn', a: 'lockup', b: 'moon' },
    { kind: 'align', a: 'crescent', b: 'moon', edge: 'cx' },
    { kind: 'distribute', ids: ['moon', 'star'], axis: 'x' },
    { kind: 'snapGrid', ids: ['moon', 'snapped'], grid: 'g8' },
    { kind: 'goldenRatio', a: 'moon', b: 'snapped', axis: 'r' },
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
    // geometric-construction surface (Slice E): semantic tags + only-when-present scalars
    expect(xml).toContain('<Grid id="g8" divisions="8" golden="true" extent="1" />')
    expect(xml).toContain('<Grid id="bareGrid" />')
    expect(xml).toContain('<Boolean op="subtract"')
    expect(xml).toContain('flattenTol="0.001"')
    expect(xml).toContain('<Offset by="0.05" join="round"')
    expect(xml).toContain('snap="g8"')
    expect(xml).toContain('snapTo="golden"')
    expect(xml).toContain('<SnapGrid ids="moon,snapped" grid="g8" />')
    expect(xml).toContain('<GoldenRatio a="moon" b="snapped" axis="r" />')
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

  // ─── Slice E: geometric-construction codec round-trip ────────────────────────────
  it('round-trips Boolean / Offset with optional scalars OMITTED (absent → absent, never {})', () => {
    const doc: Document = {
      size: 256,
      root: {
        kind: 'group',
        children: [
          // boolean WITHOUT flattenTol
          {
            kind: 'boolean',
            op: 'union',
            children: [
              { kind: 'circle', center: { x: -0.1, y: 0 }, r: 0.3 },
              { kind: 'circle', center: { x: 0.1, y: 0 }, r: 0.3 },
            ],
          },
          // offset WITHOUT join + WITHOUT flattenTol
          { kind: 'offset', by: -0.04, child: { kind: 'circle', center: { x: 0, y: 0 }, r: 0.5 } },
        ],
      },
    }
    const xml = documentToXml(doc)
    expect(xml).not.toContain('flattenTol')
    expect(xml).not.toContain('join=')
    const back = xmlToDocument(xml)
    expect(back).toEqual(doc)
    // proving absence: the parsed shapes have no flattenTol / join key
    const b = back.root.children[0]!
    const o = back.root.children[1]!
    expect(b.kind === 'boolean' && !('flattenTol' in b)).toBe(true)
    expect(o.kind === 'offset' && !('flattenTol' in o) && !('join' in o)).toBe(true)
  })

  it('round-trips a Grid Def with all optional scalars OMITTED', () => {
    const doc: Document = {
      size: 256,
      defs: [{ kind: 'grid', id: 'gbare' }],
      root: { kind: 'group', children: [] },
    }
    const xml = documentToXml(doc)
    expect(xml).toContain('<Grid id="gbare" />')
    expect(xml).not.toContain('divisions')
    expect(xml).not.toContain('golden')
    const back = xmlToDocument(xml)
    expect(back).toEqual(doc)
    expect(back.defs?.[0]).toEqual({ kind: 'grid', id: 'gbare' })
  })

  it('round-trips SnapGrid.ids element-for-element', () => {
    const doc: Document = {
      size: 256,
      defs: [{ kind: 'grid', id: 'g8', divisions: 8 }],
      root: { kind: 'group', children: [{ kind: 'circle', id: 'a', center: { x: 0, y: 0 }, r: 0.1 }] },
      constraints: [{ kind: 'snapGrid', ids: ['a', 'b', 'c'], grid: 'g8' }],
    }
    const xml = documentToXml(doc)
    expect(xml).toContain('<SnapGrid ids="a,b,c" grid="g8" />')
    const back = xmlToDocument(xml)
    const c = back.constraints?.[0]
    expect(c?.kind).toBe('snapGrid')
    expect(c?.kind === 'snapGrid' && c.ids).toEqual(['a', 'b', 'c'])
  })

  it('parses hand-authored geometric-construction XML and compiles clean (no throw)', () => {
    const doc = xmlToDocument(`
      <Document size="512">
        <Defs>
          <Grid id="g8" divisions="8" golden="true" />
        </Defs>
        <Root>
          <Boolean op="subtract" id="ring" fill="#000000" fillRule="evenodd">
            <Circle center="0 0" r="0.6" />
            <Circle center="0 0" r="0.42" />
          </Boolean>
          <Offset by="-0.04" id="inner-cut" fill="#ffffff">
            <Circle center="0 0" r="0.6" />
          </Offset>
          <Circle id="disc" center="0 0" r="0.618" fill="#888888" snap="g8" snapTo="golden" />
        </Root>
        <Constraints>
          <SnapGrid ids="ring,disc" grid="g8" />
          <GoldenRatio a="ring" b="disc" axis="r" />
        </Constraints>
      </Document>`)
    expect(validateDocument(doc).ok).toBe(true)
    expect(doc.defs?.[0]).toMatchObject({ kind: 'grid', id: 'g8', divisions: 8, golden: true })
    expect(doc.root.children[0]).toMatchObject({ kind: 'boolean', op: 'subtract', id: 'ring' })
    expect(doc.root.children[1]).toMatchObject({ kind: 'offset', by: -0.04, id: 'inner-cut' })
    expect(doc.root.children[2]).toMatchObject({ kind: 'circle', id: 'disc', snap: 'g8', snapTo: 'golden' })
    expect(doc.constraints).toEqual([
      { kind: 'snapGrid', ids: ['ring', 'disc'], grid: 'g8' },
      { kind: 'goldenRatio', a: 'ring', b: 'disc', axis: 'r' },
    ])
    // the boolean/offset lower in applyConstruction; compile must not throw
    expect(() => compileToSvg(doc)).not.toThrow()
  })
})
