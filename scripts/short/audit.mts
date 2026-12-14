import { join } from 'node:path'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { readJson, openPackage } from '../../src/film/delivery/package'
import { fingerprint } from '../../src/film/delivery/plan'
import { compileMotion } from '../../src/motion/core'
import { cameraAt } from '../../src/film/core'
import { boards } from './boards.mts'
import { Timing, type Point } from './ink.mts'
import { action } from './cast.mts'

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function inspect(root: string, edition: 'first' | 'revised') {
  const dir = join(root, edition)
  const d = openPackage(join(dir, 'authoring')),
    cue = readJson(join(dir, 'cue-sheet.json'))
  const revised = edition === 'revised'
  assert.equal(cue.revision, d.revision)
  assert.equal(d.length, 4320)
  let maximumGripError = 0,
    maximumPlantDrift = 0,
    maximumJointGap = 0,
    grips = 0,
    plants = 0
  const log: {
    frame: number
    owner: string
    ring: Point
    error: number
    claw: number
    paw: number
  }[] = []
  const joints: { frame: number; a: string; error: number }[] = []
  const shots = d.film.shots.map((s, i) => {
    const p = d.film.projects[s.project]!,
      m = compileMotion(p.motion)
    const start = boards[i]![1] * 24
    const rig = action(new Timing(i, s.durationFrames, start, revised))
    const last = new Map<string, Point>()
    for (let f = 0; f < s.durationFrames; f++) {
      const pose = new Map(
        m.sample(f / 24).map((v) => [v.target + '/' + v.property, v.value]),
      )
      const point = (name: string): Point => [
        pose.get(name + '/x') ?? 0,
        -(pose.get(name + '/y') ?? 0),
      ]
      const size = 2 * cameraAt(s, f).scale
      const frame = start + f
      if (i !== 1 && i !== 11 && i < 18) {
        const ring = point('lantern')
        const owner =
          i < 8 || (i === 8 && f < rig.transfer)
            ? 'paw'
            : i === 17 && f >= 80
              ? 'cradle'
              : 'vesper'
        const anchor: Point = owner === 'cradle' ? [560, 285] : point(owner)
        const error = size * distance(anchor, ring)
        maximumGripError = Math.max(maximumGripError, error)
        grips++
        if ([7, 8, 9, 17].includes(i))
          log.push({
            frame,
            owner,
            ring,
            error,
            claw: size * distance(point('vesper'), ring),
            paw: size * distance(point('paw'), ring),
          })
      }
      if (i === 1 || i === 18) continue
      for (const [name, end, len] of [
        ['reach', 'paw', 46],
        ['leg0', 'leg0Boot', 35],
        ['leg1', 'leg1Boot', 35],
      ] as const) {
        for (const [a, b] of [
          [name + 'Upper', name + 'Lower'],
          [name + 'Lower', end],
        ] as const) {
          const [x, y] = point(a)
          const angle = ((pose.get(a + '/rotation') ?? 0) * Math.PI) / 180
          const e =
            distance(
              [x + len * Math.cos(angle), y + len * Math.sin(angle)],
              point(b),
            ) * size
          if (e > 1) joints.push({ frame, a, error: e })
          maximumJointGap = Math.max(maximumJointGap, e)
        }
      }
      for (const k of [0, 1]) {
        const id = 'leg' + k + 'Boot',
          boot = point(id)
        if ((rig.phase(f) + k) % 2 <= 1) {
          const base = last.get(id) ?? boot
          maximumPlantDrift = Math.max(
            maximumPlantDrift,
            distance(base, boot) * size,
          )
          last.set(id, base)
          plants++
        } else last.delete(id)
      }
    }
    return {
      id: s.id,
      start,
      end: start + s.durationFrames,
      tracks: p.motion.tracks.length,
      art: d.library[i]!.pin.hash,
      motion: fingerprint(p.motion),
      hand: fingerprint(
        p.motion.tracks.filter(
          (t) => t.target === 'paw' || t.target.startsWith('reach'),
        ),
      ),
      camera: fingerprint(s.camera),
    }
  })
  const transfer = log.find((v) => v.owner === 'vesper')!.frame
  assert.equal(transfer, 69 * 24 + 96 + (revised ? 6 : 0))
  assert.equal(
    transfer,
    cue.cues.foley.find((v: { name: string }) => v.name === 'transfer').frame,
  )
  const shared = log
    .filter(
      (v) => v.frame >= 69 * 24 && v.frame < 77 * 24 && v.paw < 1 && v.claw < 1,
    )
    .map((v) => v.frame)
  assert.ok(shared.includes(transfer))
  const report = {
    edition,
    revision: d.revision,
    transfer,
    shared,
    grips,
    plants,
    maximumGripError,
    maximumPlantDrift,
    maximumJointGap,
    jointExceptions: joints,
    shots,
    log,
  }
  writeFileSync(join(dir, 'contacts.json'), JSON.stringify(report, null, 2))
  assert.ok(
    maximumGripError < 1 && maximumPlantDrift < 1 && maximumJointGap < 1,
  )
  return report
}
export function compare(root: string) {
  const a = inspect(root, 'first'),
    b = inspect(root, 'revised')
  const diff = (field: 'art' | 'motion' | 'camera' | 'hand') =>
    b.shots.filter((s, i) => s[field] !== a.shots[i]![field]).map((s) => s.id)
  assert.deepEqual(diff('camera'), [])
  assert.deepEqual(diff('hand'), ['grip'])
  assert.deepEqual(diff('motion'), ['grip'])
  assert.equal(b.transfer - a.transfer, 6)
  const changes = {
    from: a.revision,
    to: b.revision,
    art: diff('art'),
    camera: diff('camera'),
    motion: diff('motion'),
    hand: diff('hand'),
    transfer: [a.transfer, b.transfer],
    maxGripPx: b.maximumGripError,
    maxDriftPx: b.maximumPlantDrift,
    maxJointGapPx: b.maximumJointGap,
    exceptions: b.jointExceptions.length,
  }
  writeFileSync(join(root, 'revision.json'), JSON.stringify(changes, null, 2))
  return changes
}
