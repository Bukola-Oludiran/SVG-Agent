import { describe, it, expect } from 'vitest'
import tail from '../examples/path-rig/tail.json'
import pennant from '../examples/path-rig/pennant.json'
import bend from '../examples/path-rig/bend.json'
import whale from '../examples/catalog/whale.motion.json'
import { compilePathRig, editSeam, seamControls } from '../src/motion/path-rig'
import { compileMotion, parseProject } from '../src/motion/core'
import { exportPathFrames, pathRestSvg } from '../src/motion/path-export'
import { parseData } from '../src/project/schema'

describe('Studio vector rigs', () => {
  it('edits both directions of the seam without changing the original rig', () => {
    const original = compilePathRig(tail).rig
    const rig = editSeam(original, 'tail-joint', [680, 966], [660, 1023])
    expect(seamControls(original, 'tail-joint')).toEqual({
      first: [674, 965],
      second: [661, 1022],
    })
    expect(rig.paths[3]!.contours[0]![0]!.i).toEqual([680, 966])
    expect(rig.paths[3]!.contours[0]![5]!.o).toEqual([660, 1023])
    expect(rig.paths.map((p) => [p.id, p.strokeWidth])).toEqual(
      original.paths.map((p) => [p.id, p.strokeWidth]),
    )
    expect(() =>
      editSeam(original, 'tail-joint', [2200, 120], [2300, 140]),
    ).toThrow(/Invalid rest path/)
  })
  it('rejects divergent weights, a broken tangent and missing references', () => {
    const rig = compilePathRig(tail).rig
    const node = rig.paths[0]!.contours[0]![4]!
    node.outWeights = [1, 0, 0]
    expect(() => compilePathRig(rig)).toThrow(/tail-joint/)
    delete node.outWeights
    node.i[1] += 4
    expect(() => compilePathRig(rig)).toThrow(/Discontinuous/)
    expect(() =>
      compilePathRig({ ...tail, attachments: [{ id: 'jewel', bone: 'lost' }] }),
    ).toThrow(/jewel/)
    expect(() => pathRestSvg(tail)).toThrow(/attached artwork/)
  })
  it('checks both sides of the moving joint for all 384 frames', () => {
    const model = compilePathRig(tail)
    const motion = compileMotion(whale)
    for (let f = 0; f < 384; f++) {
      const angles = motion
        .sample(f / 24)
        .filter((t) => ['flukes', 'peduncle'].includes(t.target))
        .map((t) => ({
          ...t,
          target: t.target === 'flukes' ? 'fan' : 'bend',
          property: 'angle' as const,
        }))
      expect(angles).toHaveLength(2)
      const pose = model.sample(angles)
      expect(pose.diagnostics).toEqual([])
      expect(pose.seams[0]!.gap).toBe(0)
      expect(pose.seams[0]!.tangent).toBeLessThan(0.001)
      expect(pose.widths.every((w) => Math.abs(w - 1) < 0.04)).toBe(true)
      expect(pose.attachments[0]!.matrix).not.toEqual(
        pose.attachments[1]!.matrix,
      )
    }
  })
  it('retains cutouts, source and weights in projects, and protects bone and path bindings', () => {
    const source = pathRestSvg(pennant)
    const project = {
      version: 1,
      source: { kind: 'svg', text: source },
      asset: { kind: 'svg', source, pathRig: pennant },
      motion: bend,
    }
    const saved = parseData(project)
    expect(parseProject(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
    expect(source).toContain('fill-rule="evenodd"')
    expect(() =>
      parseProject({
        ...project,
        asset: { ...project.asset, source: source.replace('pennant', 'lost') },
      }),
    ).toThrow(/binding/)
    const track = { ...bend.tracks[0], target: 'pennant', property: 'rotation' }
    expect(() =>
      parseProject({ ...project, motion: { ...bend, tracks: [track] } }),
    ).toThrow(/parent/)
    expect(() =>
      parseProject({
        ...project,
        motion: { ...bend, tracks: [{ ...track, target: 'lower' }] },
      }),
    ).toThrow(/angle/)
  })
  it('reports the name of a collapsed curve during export', () => {
    const invalid = structuredClone(bend)
    invalid.tracks[0]!.keys[0]!.value = 145
    expect(() => exportPathFrames(pennant, invalid, 24)).toThrow(
      /frame 0 pennant/,
    )
  })
})
