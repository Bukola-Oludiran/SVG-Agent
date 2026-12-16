import { describe, it, expect } from 'vitest'
import { applyJoints, JointProblem } from '../src/characters/joint-coverage'
import { undoPatch } from '../src/film/patch-undo'
import { parseFilm } from '../src/film/core'
import { emptyMotion } from '../src/motion/core'
import { inspectSvg } from '../src/project/artwork'
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><g transform="translate(160 90) scale(-1 1)"><g id="neck" transform="translate(2 4)"><path d="M0 0L10 5"/></g><g id="collar" transform="translate(0 3)"><rect width="50" height="30" y="45" x="-25"/></g><g id="head" transform="translate(5 1)"><circle r="35"/></g></g></svg>'
const input = parseFilm({
  version: 1,
  id: 'test',
  title: 'Turn',
  width: 320,
  height: 180,
  background: '#242330',
  fps: 24,
  projects: {
    hero: {
      version: 1,
      source: { kind: 'svg', text: svg },
      asset: { kind: 'svg', source: svg },
      motion: emptyMotion(),
    },
  },
  shots: ['one', 'two'].map((id) => ({
    id,
    project: 'hero',
    durationFrames: 2,
    camera: [{ frame: 0, x: 160, y: 90, scale: 1 }],
  })),
})
const top = [
  [-20, 0],
  [20, 0],
]
const neck = {
  target: 'neck',
  jaw: 'head',
  collar: 'collar',
  top,
  base: [
    [-24, 50],
    [24, 50],
  ],
  tip: [0, 60],
  skin: '#dd9070',
  shadow: '#ac6040',
  ink: '#100810',
  width: 3,
  pinch: 3,
  shade: 0.4,
  drop: 5,
}
const strip = {
  name: 'Jaw',
  front: 'head',
  under: 'neck',
  from: [-10, 8],
  to: [10, 8],
  count: 7,
  minimum: 6,
  middle: 3,
}
const job = { shot: 'one', neck, strips: [strip] }
const recipe = { version: 1, jobs: [job] }
describe('Joint drawing', () => {
  it('maps the jaw to the collar and maps the collar into a mirrored neck slot', () => {
    const { film, undo } = applyJoints(input, recipe)
    expect(film.shots[1]!.project).toBe('hero')
    expect(film.projects.hero).toEqual(input.projects.hero)
    const p = film.projects[film.shots[0]!.project]!
    if (p.asset.kind !== 'svg') throw Error('Expected SVG')
    const node = inspectSvg(p.asset.source).byId.get('neck-pose-0')!
    expect(node.getAttribute('transform')).toBe('matrix(1 0 0 1 -2 -1)')
    expect(node.firstChild!.toString()).toContain('M-15,-2')
    expect(p.motion.tracks[0]!.keys).toEqual([
      { time: 0, value: 1 },
      { time: 1 / 24, value: 0 },
    ])
    expect(undoPatch(film, undo)).toEqual(input)
    expect(() => undoPatch({ ...film, title: 'changed' }, undo)).toThrow(
      /changed/,
    )
    expect(() => undoPatch(film, { ...undo, source: 'other' })).toThrow(
      /restore/,
    )
  })
  it('rejects a fold without altering the source, and accepts explicit replacement poses', () => {
    const broken = { ...neck, top: [...top].reverse() }
    const render = (replacements: unknown[]) =>
      applyJoints(input, {
        version: 1,
        jobs: [{ ...job, neck: { ...broken, replacements } }],
      })
    const pose = {
      frame: 0,
      top,
      controls: [
        [-16, 25],
        [16, 25],
      ],
    }
    expect(() => render([])).toThrow(JointProblem)
    expect(() => render([pose])).toThrow(/frame 1/)
    expect(() => render([pose, pose])).toThrow(/duplicate/)
    expect(() =>
      render([
        pose,
        {
          ...pose,
          frame: 1,
          controls: [
            [55, 25],
            [-55, 25],
          ],
        },
      ]),
    ).toThrow(JointProblem)
    const result = render([pose, { ...pose, frame: 1 }])
    expect(undoPatch(result.film, result.undo)).toEqual(input)
  })
  it('rejects conflicting shots, impossible sample windows and reversed layers', () => {
    expect(() => applyJoints(input, { version: 1, jobs: [job, job] })).toThrow(
      /duplicate/,
    )
    expect(() =>
      applyJoints(input, {
        version: 1,
        jobs: [{ ...job, strips: [{ ...strip, ends: 5 }] }],
      }),
    ).toThrow(/strip/)
    expect(() =>
      applyJoints(input, {
        version: 1,
        jobs: [{ ...job, neck: { ...neck, target: 'head', jaw: 'neck' } }],
      }),
    ).toThrow(/behind/)
  })
})
