import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import {
  emptyMotion,
  sampleTrack,
  type StudioProject,
} from '../src/motion/core'
import { compileDynamics, dynamicsSchema } from '../src/motion/secondary'
import { simulate } from '../src/motion/dynamics/solver'
import { stripPath } from '../src/motion/strip-player'
import source from '../examples/dynamics/silk.dynamics.json'

const recipe = dynamicsSchema.parse(source)
const text = readFileSync('examples/dynamics/silk.svg', 'utf8')
const project: StudioProject = {
  version: 1,
  source: { kind: 'svg', text },
  asset: { kind: 'svg', source: text },
  motion: { ...emptyMotion(), previewDuration: recipe.duration },
}

describe('Continuous cloth and water reflections', () => {
  it('keeps the outline on the centerline and offsets the hem along its normal', () => {
    const d = stripPath(
      [
        [0, 0],
        [20, 0],
        [40, 0],
      ],
      [
        [0, -4],
        [2, -4],
        [2, 4],
        [0, 4],
      ],
    )
    expect(d.startsWith('M0 -4')).toBe(true)
    expect(d).toContain('L20 -4')
    expect(d).toContain('L20 4')
    const bent = stripPath(
      [
        [0, 0],
        [20, 0],
        [20, 20],
      ],
      [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
    )
    expect(bent).toContain('L20 0')
    expect(bent).not.toMatch(/NaN|Infinity/)
  })
  it('propagates a bend down the scarf without a kink or a pin jump', () => {
    const { samples, maxPinDrift, maxLengthError } = simulate(recipe, 0, 960)
    const c = recipe.chains[0]!
    let maxBend = 0,
      forward = false,
      backward = false
    for (const { values } of samples) {
      const angles = c.targets.map((_, i) => {
        const [x, y] = c.rest[i]!,
          [a, b] = c.rest[i + 1]!
        return (Math.atan2(b - y, a - x) * 180) / Math.PI + values[i * 3 + 2]!
      })
      const change = angles.at(-1)! - angles[0]!
      if (change > 25) forward = true
      if (change < -25) backward = true
      angles.slice(1).forEach((a, i) => {
        maxBend = Math.max(maxBend, Math.abs(a - angles[i]!))
      })
    }
    expect(forward && backward).toBe(true)
    expect(maxBend).toBeLessThan(22)
    expect(maxPinDrift).toBe(0)
    expect(maxLengthError).toBeLessThan(0.02)
  })
  it('animates glints between gusts, preserves pinned shore heights and supports height-only recipes', () => {
    const bake = compileDynamics(project, recipe)
    const tracks = bake.project.motion.tracks
    for (const property of ['x', 'y', 'opacity', 'scaleX']) {
      const track = tracks.find(
        (t) => t.target === 'wave10' && t.property === property,
      )!
      const tail = Array.from({ length: 31 }, (_, i) =>
        sampleTrack(track, 7 + i / 30)!,
      )
      expect(Math.max(...tail) - Math.min(...tail)).toBeGreaterThan(0.1)
      if (property === 'opacity' || property === 'scaleX') {
        expect(Math.min(...track.keys.map((k) => k.value))).toBeGreaterThan(0)
        if (property === 'opacity')
          expect(
            Math.max(...track.keys.map((k) => k.value)),
          ).toBeLessThanOrEqual(1)
      }
    }
    expect(
      tracks
        .find((t) => t.target === 'wave0' && t.property === 'y')!
        .keys.every((k) => k.value === 0),
    ).toBe(true)
    const legacy = structuredClone(recipe)
    legacy.water.forEach((w) => delete w.reflection)
    const plain = compileDynamics(bake.project, legacy, bake.cache)
    expect(
      plain.project.motion.tracks
        .filter((t) => t.target === 'wave10')
        .map((t) => t.property),
    ).toEqual(['y'])
  })
})
