import { describe, it, expect } from 'vitest'
import { applyFaces, undoFaces } from '../src/characters/face-coverage'
import { parseFilm } from '../src/film/core'
import { emptyMotion } from '../src/motion/core'
import { inspectSvg } from '../src/project/artwork'

const nose = '<path stroke="#201533" d="M1 2 Q3 4 8 7"/>'
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">\r\n<g id="head" transform="translate(160 90) scale(-1 1)"><g id="open"><ellipse cx="0" cy="0" rx="21" ry="12" fill="#ffffff"/><g id="gaze"><circle r="3"/></g></g><g id="lids" opacity="0"><path d="M0 0L10 0"/></g>\r\n  <g id="nose" transform="rotate(8)">' +
  nose +
  '<circle id="stud" cx="9" cy="12" r="3" fill="#fab342"/></g></g></svg>'
const project = {
  version: 1,
  source: { kind: 'svg', text: svg },
  asset: { kind: 'svg', source: svg },
  motion: emptyMotion(),
}
const input = parseFilm({
  version: 1,
  id: 'dialogue',
  title: 'A shared drawing',
  width: 320,
  height: 180,
  background: '#291721',
  fps: 24,
  projects: { hero: project },
  shots: ['a', 'b'].map((id) => ({
    id,
    project: 'hero',
    durationFrames: 2,
    camera: [{ frame: 0, x: 160, y: 90, scale: 1 }],
  })),
})
const patch = {
  id: 'patch',
  shots: ['b'],
  head: 'head',
  feature: 'nose',
  open: 'open',
  closed: 'lids',
  bounds: [-5, -4, 20, 18],
  skin: [2, 3, 4, 6],
  crop: 92,
  backing: {
    start: [0, 0],
    segments: [
      ['L', 8, 7],
      ['L', 0, 12],
    ],
    color: '#bf765a',
  },
  join: {
    start: [0, 0],
    segments: [['Q', 1, 1, 1, 2]],
    color: '#201533',
    width: 2,
    before: 'gaze',
  },
}
const apply = (p: unknown = patch) =>
  applyFaces(input, { version: 1, patches: [p] })
describe('face coverage', () => {
  it('keeps shared artwork intact and binds the two new paths to the correct parents', () => {
    const old = JSON.stringify(input)
    const { film, undo } = apply()
    const copy = film.projects[film.shots[1]!.project]!
    expect(JSON.stringify(input)).toEqual(old)
    expect(film.shots[0]).toEqual(input.shots[0])
    expect(film.projects.hero).toEqual(input.projects.hero)
    expect(copy.motion).toEqual(input.projects.hero!.motion)
    if (copy.asset.kind !== 'svg') throw Error('expected SVG')
    const art = copy.asset.source
    const { byId } = inspectSvg(art)
    expect(byId.get('patch-backing')!.parentNode).toBe(byId.get('nose'))
    expect(byId.get('patch-join')!.parentNode).toBe(byId.get('open'))
    expect(art.indexOf('patch-backing')).toBeLessThan(art.indexOf(nose))
    expect(art.replace(/<path id="patch-(?:backing|join)"[^>]*\/>/g, '')).toBe(
      svg,
    )
    expect(undoFaces(film, undo)).toEqual(input)
  })
  it('rejects stale reversals and attempts to redirect the restored shot', () => {
    const { film, undo } = apply()
    expect(() => undoFaces({ ...film, title: 'Retake' }, undo)).toThrow(
      /changed/,
    )
    expect(() => undoFaces(film, { ...undo, links: [] })).toThrow(/restore/)
    expect(() => applyFaces(film, { version: 1, patches: [patch] })).toThrow(
      /already exists/,
    )
  })
  it('rejects unsupported drawings and cross-wired or duplicate parts', () => {
    for (const changes of [
      { open: 'absent' },
      { closed: 'open' },
      { feature: 'head' },
      { join: { ...patch.join, before: 'stud' } },
      { shots: ['a', 'a'] },
      { skin: [0, 0, 90, 90] },
      { shots: ['missing'] },
      { backing: { ...patch.backing, color: 'url(#paint)' } },
    ])
      expect(() => apply({ ...patch, ...changes })).toThrow()
    expect(() =>
      applyFaces(input, {
        version: 1,
        patches: [patch, { ...patch, id: 'other' }],
      }),
    ).toThrow(/Multiple/)
  })
  it('can apply a backing without adding a contour', () => {
    const { film } = apply({ ...patch, join: undefined })
    expect(JSON.stringify(film)).not.toContain('patch-join')
    expect(JSON.stringify(film)).toContain('patch-backing')
  })
})
