import { it, expect, describe } from 'vitest'
import { cameraAt, parseFilm } from '../src/film/core'
import { directCamera } from '../src/film/revisions'
import { cameraSchema, type SubjectFrame } from '../src/film/camera'
import { emptyMotion } from '../src/motion/core'

function setup() {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect id="actor" width="30" height="20"/><g id="leaf"/></svg>'
  const film = parseFilm({
    version: 1,
    id: 'test',
    title: 'Follow',
    width: 400,
    height: 200,
    fps: 24,
    background: '#ffffff',
    projects: {
      drawing: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: emptyMotion(),
      },
    },
    shots: ['walk', 'hold'].map((id) => ({
      id,
      project: 'drawing',
      durationFrames: 96,
      camera: [{ frame: 0, x: 200, y: 100, scale: 1 }],
    })),
  })
  const plan = cameraSchema.parse({
    version: 1,
    shot: 'walk',
    poses: [{ frame: 0, mode: 'follow', target: 'actor', scale: 2 }],
  })
  const frames: SubjectFrame[] = Array.from({ length: 96 }, (_, i) => ({
    actor: { x: 122 + i, y: 90, width: 30, height: 20, visible: true },
    leaf: { x: 132 + i, y: 96, width: 4, height: 6, visible: true },
  }))
  return { film, plan, frames }
}
describe('Camera planning', () => {
  it('tracks the evaluated subject with lead and keeps locked framing fixed', () => {
    const { film, plan, frames } = setup()
    plan.poses[0]!.lead = 0.1
    const camera = directCamera(film, plan, frames).film.shots[0]!.camera
    expect(camera[30]!.x).toBe(187)
    expect(camera[31]!.x).toBe(188)
    plan.poses[0]!.mode = 'locked'
    const locked = directCamera(film, plan, frames).film.shots[0]!.camera
    expect(locked[0]!.x).toBe(locked[80]!.x)
  })
  it('blends through moving subjects with continuous velocity and isolates retiming', () => {
    const { film, plan, frames } = setup()
    const clone = structuredClone(film)
    const first = plan.poses[0]!
    plan.poses.push(
      { ...first, frame: 40, mode: 'push', scale: 3 },
      { ...first, frame: 90, mode: 'pullback', scale: 1.75 },
    )
    const a = directCamera(film, plan, frames)
    const keys = a.film.shots[0]!.camera
    expect(keys[40]!.scale).toBe(3)
    expect(keys[39]!.scale).toBeCloseTo(3, 2)
    expect(keys[41]!.scale).toBeCloseTo(3, 2)
    expect(keys[41]!.x - keys[40]!.x).toBeCloseTo(keys[40]!.x - keys[39]!.x)
    plan.poses[1]!.frame = 48
    const b = directCamera(film, plan, frames)
    expect(b.film.shots[0]!.camera).not.toEqual(keys)
    expect(b.film.shots[1]).toEqual(a.film.shots[1])
    expect(b.film.projects).toEqual(clone.projects)
    expect(film).toEqual(clone)
  })
  it('sizes a reveal using the widest later silhouette and detects hidden targets', () => {
    const { film, plan, frames } = setup()
    const pose = plan.poses[0]!
    pose.mode = 'reveal'
    delete pose.scale
    frames[30]!.actor!.height = 92
    frames[38]!.actor!.visible = false
    plan.windows = [
      { target: 'actor', start: 34, end: 42, allow: [], rule: 'inside' },
    ]
    const result = directCamera(film, plan, frames)
    expect(result.film.shots[0]!.camera[0]!.scale).toBe(2)
    expect(result.report.issues).toContainEqual(
      expect.objectContaining({ frame: 38, code: 'hidden' }),
    )
  })
  it('preserves a prefix and a pinned frame after a path revision', () => {
    const { film, plan, frames } = setup()
    const first = directCamera(film, plan, frames).film
    const before = first.shots[0]!.camera
    plan.locks = [{ start: 0, end: 29 }]
    plan.overrides = [
      { frame: 52, ...cameraAt(first.shots[0]!, 52), radius: 8 },
    ]
    expect(directCamera(first, plan, frames).film.shots[0]!.camera).toEqual(
      before,
    )
    for (const frame of frames) frame.actor!.x += 16
    const result = directCamera(first, plan, frames)
    const after = result.film.shots[0]!.camera
    expect(result.report.preserved).toBe(30)
    expect(after.slice(0, 30)).toEqual(before.slice(0, 30))
    expect(after[52]).toEqual(before[52])
    expect(after[60]!.x - before[60]!.x).toBe(16)
    expect(after[55]!.x - before[55]!.x).toBeGreaterThan(0)
    expect(result.report.issues.some((i) => i.code === 'velocity')).toBe(true)
  })
  it('flags early reveals and unexpected occluders and permits a declared crossing', () => {
    const { film, plan, frames } = setup()
    plan.occluders = ['leaf']
    plan.windows = [
      { target: 'actor', rule: 'inside', start: 0, end: 80, allow: [] },
      { target: 'leaf', rule: 'outside', start: 0, end: 12, allow: [] },
    ]
    const checks = () => directCamera(film, plan, frames).report.issues
    expect(checks().filter((i) => i.code === 'early')).toHaveLength(13)
    expect(checks().some((i) => i.code === 'overlap')).toBe(true)
    plan.windows[0]!.allow = ['leaf']
    expect(checks().some((i) => i.code === 'overlap')).toBe(false)
  })
  it('reports plate and clipping conflicts without rewriting an override', () => {
    const { film, plan, frames } = setup()
    plan.overrides = [{ frame: 25, x: 10, y: 10, scale: 6, radius: 10 }]
    plan.windows = [
      { target: 'actor', rule: 'inside', start: 20, end: 30, allow: [] },
    ]
    const { report } = directCamera(film, plan, frames)
    expect(
      report.issues.filter((i) => i.frame === 25).map((i) => i.code),
    ).toEqual(expect.arrayContaining(['clipped', 'plate']))
    expect(report.issues.some((i) => i.suggestion.includes('widen'))).toBe(true)
  })
  it('rejects missing samples, invalid timing and edits on locked frames', () => {
    const { film, plan, frames } = setup()
    expect(() => directCamera(film, plan, frames.slice(1))).toThrow(
      'measurement',
    )
    expect(() =>
      directCamera(
        film,
        plan,
        frames.map(() => ({})),
      ),
    ).toThrow('bounds')
    expect(() =>
      directCamera(
        film,
        { ...plan, poses: [...plan.poses, ...plan.poses] },
        frames,
      ),
    ).toThrow('increase')
    plan.locks = [{ start: 0, end: 50 }]
    plan.overrides = [{ frame: 3, x: 100, y: 100, scale: 1, radius: 10 }]
    expect(() => directCamera(film, plan, frames)).toThrow('locked')
  })
})
