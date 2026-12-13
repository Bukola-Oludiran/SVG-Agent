import manual from '../examples/reference/wave.json'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect } from 'vitest'
import { compileMotion, emptyMotion, parseProject } from '../src/motion/core'
import { learnAction, retargetAction } from '../src/characters/actions'
import {
  parseFilm,
  shotMotion,
  evaluateFilm,
  exportShot,
} from '../src/film/core'
import {
  holdAction,
  portableFilm,
  continuityReport,
} from '../src/film/revisions'
import { ProjectStore } from '../src/project/store'
import { projectServer } from '../src/tools/server'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import pickup from '../examples/pickup/action.json'
import fox from '../examples/repertoire/fox.json'
import robot from '../examples/repertoire/robot.json'
import idle from '../examples/repertoire/idle.json'
import wave from '../examples/repertoire/wave.json'

const roles = { limb: 'arm.right', hand: 'grasp', face: 'smile', prop: 'drink' }
const recipe = learnAction(pickup, robot, roles)
function load(path: string) {
  const text = readFileSync('examples/' + path, 'utf8')
  return parseProject({
    version: 1,
    asset: { kind: 'svg', source: text },
    source: { kind: 'svg', text },
    motion: emptyMotion(),
  })
}
const first = load('pickup/cafe.svg'),
  other = load('repertoire/fox.svg')
function example() {
  const result = retargetAction(other, fox, recipe)
  result.project.motion.tracks.push({
    id: 'look',
    target: 'mask',
    property: 'rotation',
    keys: [
      { time: 0, value: 0 },
      { time: 6, value: 36 },
    ],
  })
  return parseFilm({
    id: 'night',
    version: 1,
    title: 'Tea',
    width: 1280,
    height: 720,
    fps: 24,
    background: '#224466',
    projects: { main: result.project },
    shots: [0, 60].map((start, i) => ({
      id: i ? 'lift' : 'reach',
      project: 'main',
      motionStartFrame: start,
      durationFrames: i ? 84 : 60,
      performance: { ...result.performance, gaze: 'drink' },
      camera: [
        { frame: 0, x: 640, y: 360, scale: 1 },
        { frame: 47, x: 660, y: 350, scale: 1.2 },
      ],
    })),
  })
}
it('scales free offsets by arm length but solves grip keys relative to each actual handle', () => {
  const a = retargetAction(first, robot, recipe)
  expect(a.action.keys).toEqual(pickup.keys)
  const b = retargetAction(other, fox, recipe)
  expect(b.action.keys[4]!.point).toEqual([817, 477])
  expect(b.action.keys[0]!.point[0]).toBeCloseTo(
    505 + ((665 - 480) * 355) / 396,
  )
  expect(b.action.keys[7]!.point[0]).toBeCloseTo(
    817 + ((685 - 843) * 355) / 396,
  )
  expect(b.report.pickupError!).toBeLessThan(1e-7)
  expect(a.project.motion.tracks[0]!.keys).not.toEqual(
    b.project.motion.tracks[0]!.keys,
  )
  expect(other.motion.tracks).toHaveLength(0)
  for (const r of [wave, idle])
    for (const [p, c] of [
      [other, fox],
      [first, robot],
    ] as const)
      expect(retargetAction(p, c, r).report.canBake).toBe(true)
})
it('rejects unknown artwork, mismatched source bindings and impossible destination grips', () => {
  expect(() => retargetAction(other, fox, { ...recipe, hand: 'open' })).toThrow(
    /hand drawing/,
  )
  expect(() =>
    retargetAction(other, { ...fox, faces: { smile: 'no-art' } }, recipe),
  ).toThrow(/face drawing/)
  expect(() => learnAction(pickup, fox, roles)).toThrow(/landmarks/)
  expect(() =>
    retargetAction(
      other,
      { ...fox, props: { drink: { target: 'teacup', handle: [1200, 500] } } },
      recipe,
    ),
  ).toThrow(/Unreachable/)
  expect(() =>
    retargetAction(other, fox, { ...recipe, grip: undefined }),
  ).toThrow(/requires a prop/)
})
it('holds only the selected action for six frames through both export paths', () => {
  const source = example(),
    original = structuredClone(source),
    edited = holdAction(source, 'lift', 24, 6)
  expect(source).toEqual(original)
  expect(edited.shots[0]).toEqual(source.shots[0])
  expect(edited.projects).toEqual(source.projects)
  expect(holdAction(edited, 'lift', 0, 0)).toEqual(source)
  const plain = portableFilm(edited)
  expect(plain.shots.some((s) => s.performance)).toBe(false)
  const compiled = compileMotion(source.projects.main!.motion)
  for (let i = 0; i < 2; i++) {
    const s = edited.shots[i]!
    const player = compileMotion(
      shotMotion(edited.projects.main!.motion, s, 24),
    )
    const exported = compileMotion(exportShot(edited, i).motion)
    const compatible = compileMotion(
      plain.projects[plain.shots[i]!.project]!.motion,
    )
    for (let j = s.durationFrames - 1; j >= 0; j--) {
      const f = j + s.motionStartFrame,
        t = f / 24
      const expected = compiled.sample(
        (f - Math.min(6, Math.max(0, f - 84))) / 24,
      )
      const normal = compiled.sample(t)
      expect(evaluateFilm(edited, f)).toEqual(evaluateFilm(source, f))
      for (const motion of [player, exported, compatible]) {
        const sampled = motion.sample(t)
        for (const [k, item] of sampled.entries())
          expect(item.value).toBeCloseTo(
            (item.target === 'mask' ? normal : expected)[k]!.value,
            8,
          )
      }
    }
  }
})
it('reports both sides of a cut and flags ownership, visibility and gaze changes', () => {
  const f = example()
  const check = continuityReport(f)
  expect(check.dependencies.main).toEqual(['reach', 'lift'])
  const cut = check.cuts[0]!
  expect(cut.outgoing.frame).toBe(59)
  expect(cut.incoming.frame).toBe(60)
  expect(cut.incoming.ownership).toEqual({ prop: 'teacup', owner: 'paw' })
  expect(cut.review).toEqual([])
  f.shots[1]!.performance!.gaze = 'away'
  f.shots[1]!.motionStartFrame = 127
  f.shots[0]!.visibility = [{ target: 'paw', visible: false, frame: 0 }]
  expect(continuityReport(f).cuts[0]!.review).toEqual(
    expect.arrayContaining([
      'Changed ownership',
      'Changed gaze',
      'Action clock discontinuity',
      'Hidden grip at frame 59',
    ]),
  )
})
it('rejects invalid holds and detached action tracks', () => {
  const f = example()
  expect(() => holdAction(f, 'lift', 24, 60)).toThrow(/exceeds/)
  expect(() => holdAction(f, 'lift', 1.5, 4)).toThrow(/whole/)
  expect(() => holdAction(f, 'unknown', 1, 4)).toThrow(/shot/)
  const detached = example()
  detached.shots[1]!.performance!.tracks.pop()
  expect(() => parseFilm(detached)).toThrow(/prop motion/)
  f.shots[1]!.performance!.tracks[0] = 'unknown'
  expect(() => parseFilm(f)).toThrow(/Missing baked/)
})
it('preserves shared paint revisions and timing through MCP, undo and reopening', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'svg-repertoire-'))
  const store = new ProjectStore(join(folder, 'store'))
  const film = holdAction(example(), 'lift', 24, 6)
  const { revision } = store.init(JSON.stringify(film))
  const client = new Client({ name: 'repertoire', version: '1' })
  const server = projectServer(store)
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const call = async (name: string, args: Record<string, unknown>) => {
      const result = await client.callTool({ name, arguments: args })
      expect(result.isError).not.toBe(true)
      return JSON.parse((result.content as { text: string }[])[0]!.text)
    }
    expect(
      (await call('film.inspect', { revision })).dependencies.main,
    ).toHaveLength(2)
    const unheld = await call('film.hold', {
      revision,
      shot: 'lift',
      frame: 0,
      frames: 0,
    })
    expect(unheld.shots[1].performance.hold).toBeUndefined()
    const edit = await store.stage({
      revision,
      requestId: 'cuff',
      target: 'cuff',
      fill: '#ab3420',
    })
    store.commit(edit.revision)
    expect(new ProjectStore(store.dir).export()).toMatchObject({
      shots: film.shots,
      projects: { main: { motion: film.projects.main!.motion } },
    })
    store.move(edit.revision, 'undo')
    expect(store.inspect().revision).toBe(revision)
  } finally {
    await client.close()
    await server.close()
    rmSync(folder, { recursive: true, force: true })
  }
})

it('normalizes and transfers an action with MCP without editing the source projects', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'svg-roles-'))
  const store = new ProjectStore(join(folder, 'store'))
  const film = example()
  const { revision } = store.init(
    JSON.stringify({ ...film, projects: { ...film.projects, first, other } }),
  )
  const client = new Client({ name: 'roles', version: '1' })
  const server = projectServer(store)
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const call = async (name: string, args: Record<string, unknown>) => {
      const result = await client.callTool({ name, arguments: args })
      expect(result.isError).not.toBe(true)
      return JSON.parse((result.content as { text: string }[])[0]!.text)
    }
    const from = await call('motion.learn', {
      asset: 'first',
      character: robot,
      action: pickup,
      ...roles,
    })
    const to = await call('motion.retarget', {
      asset: 'other',
      character: fox,
      recipe: from,
    })
    const reference = await call('motion.reference', {
      asset: 'other',
      character: fox,
      reference: manual,
      settings: { smoothing: 1 },
    })
    expect(reference.report.canBake).toBe(true)
    expect(reference.action.upper).toBe('sleeve')
    expect(reference.review.occlusions).toEqual([{ start: 1, end: 8 }])
    expect(to.action.grip.target).toBe('teacup')
    expect(to.action.grip.handle).toEqual([817, 477])
    expect(to.report.canBake).toBe(true)
    expect(store.inspect().revision).toBe(revision)
  } finally {
    await client.close()
    await server.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
