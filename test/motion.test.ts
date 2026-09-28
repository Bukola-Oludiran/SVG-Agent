import { describe, it, expect } from 'vitest'
import {
  compileMotion,
  convertPreset,
  emptyMotion,
  parseProject,
} from '../src/motion/core'
import {
  autoWeights,
  importScopper,
  paintWeights,
  skinPart,
  pixelToNormalized,
  normalizedToPixel,
} from '../src/motion/rig'
import { validateMesh } from '../src/motion/schema'
import { gridMesh } from '../src/motion/svg-import'
import bundle from '../web/motion-fixtures/winged.bundle.json'
import { panelMotion } from '../web/motion-fixtures/panels'

describe('motion timeline', () => {
  it('is independent of seek history including seeded random blinks', () => {
    const spec = emptyMotion()
    spec.presets = [
      { id: 'blink', target: 'eyes', verb: 'blink', period: 3 },
      { id: 'bob', target: 'body', verb: 'bob', period: 2, amount: 4 },
    ]
    const forward = compileMotion(spec),
      direct = compileMotion(spec)
    for (let t = 0; t < 40; t += 0.03) forward.sample(t)
    for (const t of [22.2, 0, 1, 4, 25, 1.3, 0, 39])
      expect(forward.sample(t)).toEqual(direct.sample(t))
  })
  it('uses complete periods and delays with phase advance', () => {
    const spec = emptyMotion()
    spec.presets = [
      { id: 'p', target: 'body', verb: 'bob', period: 2, amount: 4, delay: 1 },
    ]
    const c = compileMotion(spec)
    expect(c.sample(0.5)).toEqual([])
    expect(c.sample(2)[0]!.value).toBe(4)
    expect(c.sample(3)[0]!.value).toBe(0)
    spec.presets[0]!.delay = -1
    expect(compileMotion(spec).sample(0)[0]!.value).toBe(4)
  })
  it('rejects channel conflicts, invalid key order, nonfinite values, unknown labels', () => {
    const spec = emptyMotion()
    spec.presets = [
      { id: 'a', target: 'x', verb: 'bob', period: 1 },
      { id: 'b', target: 'x', verb: 'bob', period: 2 },
    ]
    expect(() => compileMotion(spec)).toThrow('Conflicting')
    spec.presets = []
    spec.tracks = [
      {
        id: 'a',
        target: 'x',
        property: 'x',
        keys: [
          { time: 1, value: 1 },
          { time: 0, value: 0 },
        ],
      },
    ]
    expect(() => compileMotion(spec)).toThrow()
    spec.tracks = []
    spec.sequences = [
      {
        id: 'a',
        steps: [
          { targets: ['x'], duration: 1, values: { x: 3 }, at: 'missing' },
        ],
      },
    ]
    expect(() => compileMotion(spec)).toThrow('label')
    expect(() => compileMotion({ ...emptyMotion(), seed: NaN })).toThrow()
  })
  it('resolves end labels and relative sequence steps', () => {
    const spec = emptyMotion()
    spec.sequences = [
      {
        id: 'chop',
        repeat: false,
        steps: [
          {
            targets: ['arm'],
            values: { rotation: 12 },
            duration: 0.5,
            label: 'impact',
          },
          { targets: ['body'], values: { y: -2 }, duration: 0.1, at: 'impact' },
          {
            targets: ['arm'],
            values: { rotation: 0 },
            duration: 0.5,
            at: 'impact+=0.1',
          },
        ],
      },
    ]
    const c = compileMotion(spec)
    expect(c.sample(0.5).find((s) => s.target === 'arm')!.value).toBe(12)
    expect(c.sample(0.6).find((s) => s.target === 'body')!.value).toBe(-2)
    expect(c.sample(1.1).find((s) => s.target === 'arm')!.value).toBe(0)
  })
  it('converts presets without leaving duplicate owners', () => {
    const spec = emptyMotion()
    spec.presets = [
      { id: 'p', target: 'tail', verb: 'wag', period: 2, amount: 10 },
    ]
    const converted = convertPreset(spec, 'p')
    expect(converted.presets).toHaveLength(0)
    for (const t of [0, 0.4, 1, 1.7, 3])
      expect(compileMotion(converted).sample(t)).toEqual(
        compileMotion(spec).sample(t),
      )
  })
  it('round trips all four Homesteader motion documents', () => {
    for (let i = 1; i <= 4; i++) {
      const motion = panelMotion(i)
      const project = parseProject({
        version: 1,
        source: { kind: 'svg', text: '<svg/>' },
        asset: { kind: 'svg', source: '<svg/>' },
        motion,
      })
      const restored = parseProject(JSON.parse(JSON.stringify(project)))
      expect(compileMotion(restored.motion).sample(1.3)).toEqual(
        compileMotion(motion).sample(1.3),
      )
    }
  })
})
describe('mesh rigs', () => {
  it('matches actual Scopper exported oracle positions', () => {
    const asset = importScopper(bundle)
    let checked = 0
    for (const part of asset.parts)
      if (part.oracle) {
        checked++
        const angles = Object.fromEntries(
          part.bones.map((b, i) => [
            b.id,
            (part.oracle!.angles[i]! * 180) / Math.PI,
          ]),
        )
        const positions = skinPart(part, angles)
        expect(positions.length).toBe(part.oracle.positions.length)
        expect(
          Math.max(
            ...positions.map((v, i) =>
              Math.abs(v - part.oracle!.positions[i]!),
            ),
          ),
        ).toBeLessThan(1e-5)
      }
    expect(checked).toBeGreaterThan(0)
  })
  it('rejects cycles, bad indices and nonnormalized weights', () => {
    const a = importScopper(bundle),
      p = a.parts.find((p) => p.bones.length)!
    p.bones[0]!.parent = p.bones[0]!.id
    expect(() => validateMesh(a)).toThrow('Cyclic')
    delete p.bones[0]!.parent
    p.skin.indices[0] = 999
    expect(() => validateMesh(a)).toThrow('index')
    p.skin.indices[0] = 0
    p.skin.weights[0] = 0.123
    expect(() => validateMesh(a)).toThrow('sum')
  })
  it('creates grids and paints normalized four-influence weights', () => {
    const p = gridMesh('tail', 400, 300, [10, 10, 200, 250], 12, 12, {
      format: 'png',
      width: 1,
      height: 1,
      data: '',
    })
    p.bones = Array.from({ length: 6 }, (_, i) => ({
      id: `b${i}`,
      pivot: [0, i * 0.1],
      tip: [0.1, i * 0.1 + 0.1],
    }))
    autoWeights(p)
    paintWeights(p, 'b5', [0, 0], 5, 0.8)
    paintWeights(p, 'b5', [0, 0], 5, -0.3)
    expect(() =>
      validateMesh({ kind: 'mesh', width: 400, height: 300, parts: [p] }),
    ).not.toThrow()
    expect(p.rest.length / 2).toBe(169)
    skinPart(p, {}).forEach((v, i) => expect(v).toBeCloseTo(p.rest[i]!, 12))
  })
  it('maps non-square Scopper coordinates with pixel-centre convention', () => {
    for (const [w, h] of [
      [600, 300],
      [200, 500],
    ])
      for (const [x, y] of [
        [0, 0],
        [100, 50],
        [20.3, 77.7],
      ]) {
        const p = pixelToNormalized(x!, y!, w!, h!)
        const q = normalizedToPixel(...p, w!, h!)
        expect(q[0]).toBeCloseTo(x!)
        expect(q[1]).toBeCloseTo(y!)
      }
  })
})
it('converts seeded blinks to exact easing segments across the preview range', () => {
  const spec = emptyMotion()
  spec.previewDuration = 12
  spec.presets = [
    { id: 'eyes', target: 'eyes', verb: 'blink', period: 3, delay: -0.4 },
  ]
  const a = compileMotion(spec),
    b = compileMotion(convertPreset(spec, 'eyes'))
  for (let time = 0; time <= 12; time += 0.013)
    expect(b.sample(time)[0]!.value).toBeCloseTo(a.sample(time)[0]!.value, 10)
})
