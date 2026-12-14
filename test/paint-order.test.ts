import { describe, expect, it } from 'vitest'
import {
  compileMotion,
  emptyMotion,
  parseProject,
  type PropertyTrack,
} from '../src/motion/core'
import { gridMesh } from '../src/motion/svg-import'

const source =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><g id="hand"><g id="fingers"/></g><rect id="card" width="10" height="10"/><g id="box"/></svg>'
function track(target = 'hand'): PropertyTrack {
  return {
    id: target + '-order',
    target,
    property: 'paintOrder',
    keys: [
      { time: 0, value: -2.5, ease: 'linear' },
      { time: 0.25, value: 4 },
      { time: 0.5, value: 0 },
    ],
  }
}
function fixture(target = 'hand') {
  return {
    version: 1,
    source: { kind: 'svg', text: source },
    asset: { kind: 'svg', source },
    motion: { ...emptyMotion(), tracks: [track(target)] },
  }
}

describe('Paint order', () => {
  it('steps on the key even if the source interpolation is linear', () => {
    const project = parseProject(JSON.parse(JSON.stringify(fixture())))
    const { sample } = compileMotion(project.motion)
    const times = [0, 0.249, 0.25, 0.4999, 0.5, 8, 0.25, 0]
    expect(times.map((t) => sample(t)[0]!.value)).toEqual([
      -2.5, -2.5, 4, 4, 0, 0, 4, -2.5,
    ])
  })
  it('checks the root binding and permits independent transforms', () => {
    for (const target of ['card', 'fingers', 'absent'])
      expect(() => parseProject(fixture(target))).toThrow(/top-level SVG group/)
    const input = fixture()
    input.motion.tracks.push({ ...track(), id: 'move', property: 'x' })
    expect(
      compileMotion(parseProject(input).motion)
        .sample(0.125)
        .map((s) => s.value),
    ).toEqual([-2.5, 0.75])
  })
  it('refuses invalid and duplicate ordering channels', () => {
    for (const patch of [
      { pivot: { kind: 'root' } },
      { preserveVolume: true },
      { keys: [{ time: 0, value: NaN }] },
      { keys: [{ time: 0, value: Infinity }] },
    ]) {
      expect(() =>
        compileMotion({ ...emptyMotion(), tracks: [{ ...track(), ...patch }] }),
      ).toThrow()
    }
    expect(() =>
      compileMotion({
        ...emptyMotion(),
        tracks: [track(), { ...track(), id: 'other' }],
      }),
    ).toThrow(/Conflicting tracks/)
  })
  it('excludes order from presets, follow sources and sequences', () => {
    const base = { id: 'test', target: 'hand', period: 2 }
    for (const preset of [
      { ...base, verb: 'jitter', property: 'paintOrder' },
      {
        ...base,
        verb: 'follow',
        source: [{ target: 'hand', property: 'paintOrder' }],
      },
    ])
      expect(() =>
        compileMotion({ ...emptyMotion(), presets: [preset] }),
      ).toThrow(/paintOrder/)
    expect(() =>
      compileMotion({
        ...emptyMotion(),
        sequences: [
          {
            id: 'test',
            steps: [
              { targets: ['hand'], values: { paintOrder: 2 }, duration: 1 },
            ],
          },
        ],
      }),
    ).toThrow(/paintOrder/)
  })
  it('leaves the mesh drawing order alone and rejects SVG sorting on a mesh', () => {
    const part = gridMesh('hand', 16, 16, [0, 0, 16, 16], 1, 1, {
      format: 'png',
      width: 1,
      height: 1,
      data: '',
    })
    const input = {
      ...fixture(),
      asset: { kind: 'mesh', width: 16, height: 16, parts: [part] },
    }
    expect(() =>
      parseProject({ ...input, motion: emptyMotion() }),
    ).not.toThrow()
    expect(() => parseProject(input)).toThrow(/paintOrder requires SVG groups/)
  })
})
