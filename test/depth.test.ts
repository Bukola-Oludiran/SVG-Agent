import { describe, it, expect } from 'vitest'
import { compileDepth, depthSchema, projectPlane } from '../src/film/depth'
import { parseFilm } from '../src/film/core'
import { emptyMotion, compileMotion } from '../src/motion/core'

function fixture() {
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 40 100 60"><defs/><g id="sky"><rect width="110" height="60" y="40"/></g><g id="ridge"/><g id="bird"><path id="tip" d="M0 40L20 45"/></g></svg>'
  const film = parseFilm({
    version: 1,
    id: 'layers',
    title: 'Pass',
    width: 100,
    height: 60,
    fps: 2,
    background: '#333333',
    projects: {
      pass: {
        version: 1,
        source: { kind: 'svg', text: source },
        asset: { kind: 'svg', source },
        motion: emptyMotion(),
      },
    },
    shots: [
      {
        id: 'track',
        project: 'pass',
        durationFrames: 5,
        motionStartFrame: 2,
        camera: [
          { frame: 0, x: 50, y: 30, scale: 1 },
          { frame: 4, x: 90, y: 30, scale: 1 },
        ],
      },
    ],
  })
  const plan = depthSchema.parse({
    version: 1,
    shot: 'track',
    referenceDepth: 1,
    layers: [
      { target: 'bird', depth: 0.5 },
      { target: 'ridge', depth: 2, haze: 0.2 },
      {
        target: 'sky',
        depth: 2,
        overscan: { x: 0, y: 0, width: 110, height: 60 },
      },
    ],
  })
  return { film, plan, p: film.projects.pass!, s: film.shots[0]! }
}
describe('Multiplane depth', () => {
  it('preserves SVG tie order, keeps input immutable and projects relative to the optical center', () => {
    const { film, plan } = fixture(),
      before = JSON.stringify(film)
    const out = compileDepth(film, plan)
    expect(JSON.stringify(film)).toEqual(before)
    expect(out.report.order).toEqual(['sky', 'ridge', 'bird'])
    const p = out.film.projects.pass!
    expect(p.asset.kind === 'svg' && p.asset.source).toContain('opacity="0.8"')
    const sample = compileMotion(p.motion)
    const x = (time: number) =>
      sample
        .sample(time)
        .filter((s) => s.property === 'x')
        .map((s) => s.value)
    expect(x(1)).toEqual([0, 0, 0])
    expect(x(3)).toEqual([-20, -20, -80])
    expect(x(2)).toEqual([-10, -10, -40])
    expect(out.film.shots[0]!.camera).toEqual([
      { frame: 0, x: 50, y: 30, scale: 1 },
    ])
    expect(() => compileDepth(out.film, plan)).toThrow('Already projected')
  })
  it('reports frame numbers and missing pixels including a shot offset, and isolates shared assets', () => {
    const { film, plan, s, p } = fixture()
    film.shots.unshift({ ...s, id: 'first' })
    const { film: baked, report } = compileDepth(film, plan)
    expect(baked.projects.pass).toEqual(p)
    expect(baked.shots[1]!.project).not.toBe('pass')
    expect(report.gaps.map((g) => [g.frame, g.localFrame, g.right])).toEqual([
      [8, 3, 5],
      [9, 4, 10],
    ])
    expect(() =>
      compileDepth(film, {
        ...plan,
        crop: { policy: 'center', width: 80, height: 60 },
      }),
    ).toThrow('one shot')
  })
  it('projects both axes after applying local scale and offsets and handles zoom', () => {
    const { plan, film } = fixture()
    const layer = plan.layers[0]!
    layer.local = { x: 5, y: -3, scale: 0.5 }
    const pose = projectPlane(film, { x: 54, y: 29, scale: 3 }, 2, layer)
    expect(pose).toEqual({ x: -58, y: -12, scale: 1.5 })
  })
  it('accounts for root animation after explicit opt-in, without rekeying it', () => {
    const { film, plan, p } = fixture()
    p.motion.tracks.push({
      id: 'drift',
      target: 'sky',
      property: 'x',
      keys: [
        { time: 1, value: 0 },
        { time: 3, value: 10 },
      ],
    })
    expect(() => compileDepth(film, plan)).toThrow(/double parallax.*sky/)
    plan.layers[2]!.motion = 'local'
    const result = compileDepth(film, plan)
    expect(result.report.coverage).toBe('covered')
    expect(result.film.projects.pass!.motion.tracks[0]).toEqual(
      p.motion.tracks[0],
    )
    p.motion.tracks[0]!.property = 'rotation'
    expect(() => compileDepth(film, plan)).toThrow('translation-only')
  })
  it('keeps document coordinates during a center crop and checks the new bounds', () => {
    const { film, plan } = fixture()
    film.projects.pass!.motion.tracks.push({
      id: 'tip-roll',
      target: 'tip',
      property: 'rotation',
      pivot: { kind: 'point', space: 'normalized', x: 0.5, y: 0.5 },
      keys: [{ time: 0, value: 22 }],
    })
    const out = compileDepth(film, {
      ...plan,
      crop: { policy: 'center', width: 80, height: 60 },
    })
    const a = out.film.projects.pass!.asset
    expect(a.kind === 'svg' && a.source).toContain('viewBox="10 40 80 60"')
    expect(out.report.gaps).toEqual([])
    expect(out.film.width).toBe(80)
    expect(out.film.projects.pass!.motion.tracks[0]!.pivot).toEqual({
      kind: 'point',
      space: 'document',
      x: 75,
      y: 55,
    })
    expect(() =>
      compileDepth(film, {
        ...plan,
        crop: { policy: 'stretch', width: 80, height: 60 },
      }),
    ).toThrow()
  })
  it('checks all edges, eased interior excursions, and a return to the starting point', () => {
    const { film, plan, s } = fixture()
    s.camera = [
      s.camera[0]!,
      { frame: 1, x: 42, y: 42, scale: 1 },
      { frame: 2, x: 50, y: 30, scale: 0.5 },
      { frame: 3, x: 50, y: 30, scale: 1 },
    ]
    const { report } = compileDepth(film, plan)
    expect(report.gaps).toMatchObject([
      { frame: 1, left: 4, bottom: 6 },
      { frame: 2, left: 25, right: 20, top: 15, bottom: 15 },
    ])
  })
  it('rejects unassigned, duplicate, nested and invalid planes and labels absent coverage', () => {
    const { film, plan } = fixture()
    expect(() =>
      compileDepth(film, { ...plan, layers: plan.layers.slice(1) }),
    ).toThrow('every visible')
    expect(() =>
      compileDepth(film, { ...plan, layers: [...plan.layers, plan.layers[0]] }),
    ).toThrow('Duplicate')
    expect(() =>
      compileDepth(film, {
        ...plan,
        layers: [...plan.layers, { target: 'tip', depth: 1 }],
      }),
    ).toThrow('nested')
    expect(() => compileDepth(film, { ...plan, referenceDepth: 0 })).toThrow()
    delete plan.layers[2]!.overscan
    expect(compileDepth(film, plan).report.coverage).toBe('unchecked')
  })
})
