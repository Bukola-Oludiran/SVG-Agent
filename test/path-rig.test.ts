import { describe, it, expect } from 'vitest'
import rig from '../examples/path-rig/arm.json'
import motion from '../examples/path-rig/bend.json'
import { compilePathRig, compilePathMotion } from '../src/motion/path-rig'
import { pathRenderer, createPathMotion } from '../src/motion/path-player'
import { exportPathFrames } from '../src/motion/path-export'
import {
  worldBones,
  pixelToNormalized,
  normalizedToPixel,
} from '../src/motion/rig'
import { dot, normalize, sub } from '../src/geometry/vec'

const angle = (value: number, target = 'lower') => ({
  target,
  property: 'angle' as const,
  value,
})
describe('experimental path skinning', () => {
  it('requires an explicit opt-in before accessing the DOM', () => {
    const host = {} as HTMLElement
    expect(() => pathRenderer(host, rig)).toThrow(/experimentalPaths/)
    expect(() => createPathMotion(host, rig, motion)).toThrow(
      /experimentalPaths/,
    )
  })
  it('preserves rest topology, smooth joins, open endpoints and hole through reverse seeks', () => {
    const source = structuredClone(rig)
    const { model, motion: compiled } = compilePathMotion(source, motion)
    const rest = model.sample([])
    const frames = Array.from({ length: 73 }, (_, i) => {
      const pose = model.sample(compiled.sample(i / 24))
      expect(pose.diagnostics).toEqual([])
      expect(pose.paths[0]!.d.match(/Z/g)).toHaveLength(2)
      expect(pose.paths[1]!.d).not.toContain('Z')
      expect(pose.paths.map((p) => p.contours.map((c) => c.length))).toEqual([
        [16, 4],
        [7],
      ])
      for (const path of pose.paths)
        for (const c of path.contours)
          for (const v of c.slice(1, -1))
            expect(
              dot(normalize(sub(v.p, v.i)), normalize(sub(v.o, v.p))),
            ).toBeCloseTo(1, 9)
      return pose.paths.map((p) => p.d)
    })
    expect(frames[36]).not.toEqual(frames[0])
    expect(frames[72]).toEqual(frames[0])
    expect(source).toEqual(rig)
    source.paths[0]!.contours[0]![0]!.p[0] = 999
    for (let i = 72; i >= 0; i--)
      expect(
        model.sample(compiled.sample(i / 24)).paths.map((p) => p.d),
      ).toEqual(frames[i])
    expect(model.sample([])).toEqual(rest)
  })
  it('agrees with the normalized mesh bone at a rigid landmark under parent and child rotation', () => {
    const model = compilePathRig(rig)
    const normal = (p: [number, number]) => pixelToNormalized(...p, 320, 180)
    const bones = model.rig.bones.map((b) => ({
      ...b,
      pivot: normal(b.pivot),
      tip: normal(b.tip),
    }))
    const [x, y] = normal([268, 104.5])
    const m = worldBones(bones, { upper: 12, lower: 27 })[1]!
    const [u, v] = normalizedToPixel(
      m[0] * x + m[2] * y + m[4],
      m[1] * x + m[3] * y + m[5],
      320,
      180,
    )
    const result = model.sample([angle(12, 'upper'), angle(27)]).paths[0]!
      .contours[0]![7]!.p
    expect(result.x).toBeCloseTo(u, 9)
    expect(result.y).toBeCloseTo(v, 9)
  })
  it('uses independent weights for handles and retains the vertex position', () => {
    const changed = structuredClone(rig)
    changed.paths[0]!.contours[0]![3]!.outWeights = [1, 0]
    const sample = (r: unknown) =>
      compilePathRig(r).sample([angle(38)]).paths[0]!.contours[0]![3]!
    expect(sample(changed).p).toEqual(sample(rig).p)
    expect(sample(changed).o).not.toEqual(sample(rig).o)
  })
  it('diagnoses pinching, crossed edges, inverted sections and lost holes without poisoning later frames', () => {
    const model = compilePathRig(rig)
    const codes = (a: number) =>
      model.sample([angle(a)]).diagnostics.map((d) => d.code)
    expect(codes(90)).toContain('uneven-stroke')
    expect(codes(140)).toEqual(
      expect.arrayContaining(['foldover', 'self-intersection']),
    )
    expect(codes(179)).toContain('lost-hole')
    expect(codes(38)).toEqual([])
  })
  it('rejects incomplete bindings, invalid weights and changed topology at rest', () => {
    const copy = structuredClone(rig)
    copy.bones[1]!.parent = 'missing'
    expect(() => compilePathRig(copy)).toThrow(/parent/)
    const wrong = structuredClone(rig)
    wrong.paths[0]!.contours[0]![1]!.weights = [0, 0]
    expect(() => compilePathRig(wrong)).toThrow(/weight/)
    const hole = structuredClone(rig)
    for (const knot of hole.paths[0]!.contours[1]!)
      for (const p of [knot.p, knot.i, knot.o]) p[0] = p[0]! + 100
    expect(() => compilePathRig(hole)).toThrow(/lost-hole/)
    expect(() => compilePathRig(rig).sample([angle(50, 'unknown')])).toThrow(
      /angle/,
    )
  })
  it('exports vector frames and rejects invalid sampled poses and fractional counts', () => {
    const { svg, lottie } = exportPathFrames(rig, motion, 24)
    expect(svg.match(/<animate /g)).toHaveLength(2)
    expect(svg).not.toContain('<image')
    expect(lottie.op).toBe(72)
    expect(lottie.layers).toHaveLength(2)
    expect(lottie.assets).toEqual([])
    expect(() => exportPathFrames(rig, motion, 12.5)).toThrow(/frames/)
    const bad = structuredClone(motion)
    bad.tracks[0]!.keys[0]!.value = 170
    expect(() => exportPathFrames(rig, bad, 24)).toThrow(/frame 0/)
  })
})
