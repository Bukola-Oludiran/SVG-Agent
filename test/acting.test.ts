import { it, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { projectServer } from '../src/tools/server'
import { ProjectStore } from '../src/project/store'
import { parseFilm } from '../src/film/core'
import { compileMotion } from '../src/motion/core'
import {
  compilePerformance,
  actingSheet,
  MissingArt,
} from '../src/characters/performance'
import input from '../examples/acting/fox.film.json'
import raw from '../examples/acting/fox.acting.json'
import { sequenceSchema } from '../src/film/continuity/schema'
const base = () => parseFilm(input)
const sheet = () => actingSheet.parse(raw)
const bake = () => compilePerformance(base(), raw)
const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})
function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'acting-'))
  dirs.push(dir)
  const store = new ProjectStore(join(dir, 'store'))
  const { revision } = store.init(JSON.stringify(input))
  return {
    store,
    dir,
    request: { revision, requestId: 'first', sheet: sheet() },
  }
}
it('leads with the eyes, delays the head and shoulders, protects recognition and keeps the gaze at the cut', () => {
  const take = bake()
  expect(take.impact.cuts).toEqual([
    {
      frame: 64,
      gaze: 'trail',
      outgoing: 'opening',
      incoming: 'wide',
      costume: 'fox-coat',
      grip: null,
    },
  ])
  expect(take.impact.suppressed).toEqual([20])
  const motion = compileMotion(take.film.projects.scene!.motion)
  const at = (f: number, t: string, p: string) =>
    motion.sample(f / 24).find((s) => s.target === t && s.property === p)!.value
  expect(at(20, 'pupil0', 'x')).toBeGreaterThan(0)
  expect(at(20, 'upper0', 'y')).toBeCloseTo(0)
  expect(at(8, 'upper0', 'y')).toBe(
    -sheet().profile.controls.eyelids![0].upperTravel,
  )
  expect(at(20, 'head', 'rotation')).toBeCloseTo(at(12, 'head', 'rotation'))
  expect(at(24, 'head', 'rotation')).not.toBe(at(20, 'head', 'rotation'))
  expect(at(24, 'shoulders', 'rotation')).not.toBe(
    at(27, 'shoulders', 'rotation'),
  )
  for (let f = 0; f < 144; f++)
    for (const prefix of ['mask-', 'lip-']) {
      const visible = motion
        .sample(f / 24)
        .filter(
          (s) =>
            s.target.startsWith(prefix) &&
            s.property === 'visible' &&
            s.value === 1,
        )
      expect(visible).toHaveLength(1)
    }
  const again = compilePerformance(take.film, take.sheet)
  expect(again.film).toEqual(take.film)
  expect(again.sheet).toEqual(take.sheet)
})
it('preserves every body key, the camera and the artwork on a local expression change', () => {
  const original = bake(),
    edit = structuredClone(original.sheet)
  edit.beats[2]!.expression = 'joy'
  const changed = compilePerformance(original.film, edit)
  const body = (result: typeof original) =>
    result.film.projects.scene!.motion.tracks.filter((t) =>
      ['traveler', 'hand0', 'hand1', 'head', 'shoulders'].includes(t.target),
    )
  expect(body(changed)).toEqual(body(original))
  expect(changed.film.projects.scene!.asset).toEqual(
    original.film.projects.scene!.asset,
  )
  expect(changed.film.shots).toEqual(original.film.shots)
  expect(changed.sheet.bake!.digest).not.toBe(original.sheet.bake!.digest)
})
it('returns a missing drawing request and rejects detached pupils or conflicting channels', () => {
  const s = sheet()
  s.profile.controls.views = s.profile.controls.views.filter(
    (v) => v.name !== 'right',
  )
  expect(() => compilePerformance(base(), s)).toThrow(MissingArt)
  const b = sheet()
  b.profile.controls.pupils.reverse()
  expect(() => compilePerformance(base(), b)).toThrow(/Detached/)
  const film = base()
  film.projects.scene!.motion.tracks.push({
    id: 'manual',
    target: 'head',
    property: 'rotation',
    keys: [{ value: 0, time: 0 }],
  })
  expect(() => compilePerformance(film, raw)).toThrow(/Conflicting/)
})
it('protects manual keys and rejects broken timing, invalid bindings and out-of-scope changes', () => {
  const t = bake()
  t.film.projects.scene!.motion.tracks.find((k) => k.target === 'head')!
    .keys[0]!.value++
  expect(() => compilePerformance(t.film, t.sheet)).toThrow(/manual edit/)
  for (const change of [
    { frame: 12 },
    { headDelay: 40 },
    { gaze: 'unknown' },
    { x: 1.1 },
  ]) {
    const s = sheet()
    Object.assign(s.beats[2]!, change)
    expect(() => compilePerformance(base(), s)).toThrow()
  }
  expect(() =>
    compilePerformance(base(), { ...raw, shots: ['opening'] }),
  ).toThrow(/shared/)
  expect(() =>
    compilePerformance(
      base(),
      raw,
      sequenceSchema.parse({
        version: 1,
        filmId: raw.filmId,
        rules: [],
        lockedFrames: [24],
      }),
    ),
  ).toThrow(/Protected/)
})
it('checks action time, grip declarations and intentional gaze changes at a boundary', () => {
  const b = base()
  b.shots[1]!.motionStartFrame = 0
  expect(() => compilePerformance(b, raw)).toThrow(/clock/)
  const s = sheet()
  s.beats[5]!.frame = 64
  expect(() => compilePerformance(base(), s)).toThrow(/gaze change/)
  const film = base()
  film.projects.scene!.motion.tracks.push(
    ...(['x', 'y'] as const)
      .map((property) => ({
        id: 'prop-' + property,
        target: 'bell',
        property,
        keys: [{ value: 0, time: 0 }],
      }))
      .filter(
        (t) =>
          !film.projects.scene!.motion.tracks.some(
            (a) => a.property === t.property && a.target === t.target,
          ),
      ),
  )
  film.shots[0]!.performance = {
    id: 'lift',
    tracks: ['bell-x', 'bell-y'],
    grip: { hand: 'hand1', prop: 'bell', start: 0, end: 100 },
  }
  expect(() => compilePerformance(film, raw)).toThrow(/occupancy/)
})
it('publishes a matched film and sheet once, supports undo and pack and rejects stale writes', () => {
  const { store, request, dir } = setup()
  const missing = sheet()
  missing.profile.missingPoses = ['attention']
  expect(store.stageActing({ ...request, sheet: missing })).toEqual({
    revision: null,
    missingArt: ['pose attention'],
  })
  expect(store.inspect().revision).toBe(request.revision)
  const stage = store.stageActing(request)
  const rival = store.stageActing({ ...request, requestId: 'other' })
  expect(store.inspectActing().sheet).toBeUndefined()
  expect(store.applyActing(stage.revision!).current).toBe(stage.revision)
  expect(store.stageActing(request).revision).toBe(stage.revision)
  expect(() => store.applyActing(rival.revision!)).toThrow(/Stale/)
  expect(() =>
    store.stageActing({
      ...request,
      sheet: { ...request.sheet, blocking: true },
    }),
  ).toThrow(/already committed/)
  const next = store.inspectActing().sheet!
  next.beats[2]!.expression = 'joy'
  expect(
    store.stageActing({
      revision: stage.revision,
      requestId: 'edit',
      sheet: next,
    }).revision,
  ).toBeTruthy()
  const folder = join(dir, 'offline')
  store.pack(folder)
  expect(new ProjectStore(folder).inspectActing().sheet).toEqual(
    store.inspectActing().sheet,
  )
  expect(JSON.parse(readFileSync(join(folder, 'acting.json'), 'utf8'))).toEqual(
    store.inspectActing().sheet,
  )
  expect(store.move(stage.revision!, 'undo').revision).toBe(request.revision)
  expect(store.inspectActing().sheet).toBeUndefined()
  expect(store.move(request.revision, 'redo').revision).toBe(stage.revision)
})
it('stages and applies through an MCP client and round-trips the editable profile', async () => {
  const { store, request } = setup(),
    server = projectServer(store)
  const client = new Client({ name: 'acting', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  const call = async (name: string, args: Record<string, unknown>) => {
    const out = await client.callTool({
      name: 'film.acting.' + name,
      arguments: args,
    })
    expect(out.isError).not.toBe(true)
    return JSON.parse((out.content as { text: string }[])[0]!.text)
  }
  try {
    const { revision } = await call('preview', { request })
    expect(store.inspect().revision).toBe(request.revision)
    expect((await call('apply', { revision })).current).toBe(revision)
    expect((await call('inspect', {})).sheet.beats).toEqual(request.sheet.beats)
  } finally {
    await client.close()
    await server.close()
  }
})

it('rechecks the approved gaze target when M36 moves the cut', () => {
  const { store, request } = setup()
  const { revision } = store.stageActing(request)
  store.applyActing(revision!)
  const change = {
    revision,
    requestId: 'retime',
    sequence: {
      version: 1,
      filmId: raw.filmId,
      rules: [],
      handles: [
        {
          outgoing: 'opening',
          incoming: 'wide',
          before: 12,
          after: 12,
          camera: 'hold',
        },
      ],
    },
    edit: {
      operation: 'moveCut',
      outgoing: 'opening',
      incoming: 'wide',
      deltaFrames: 8,
    },
  }
  expect(() => store.stageContinuity(change)).toThrow(/gaze change/)
  expect(store.inspect().revision).toBe(revision)
  change.edit.deltaFrames = 6
  const safe = store.stageContinuity(change)
  store.applyContinuity(safe.revision)
  expect(store.inspectActing().sheet).toEqual(
    store.inspectActing(revision!).sheet,
  )
})
