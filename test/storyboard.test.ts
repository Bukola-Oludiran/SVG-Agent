import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseFilm } from '../src/film/core'
import { approve, inspectBoard } from '../src/film/storyboard/inspect'
import { importRows, propose } from '../src/film/storyboard/model'
import { animatic, compileBoard } from '../src/film/storyboard/compile'
import { proposeFile } from '../scripts/storyboard-input.mjs'
import lens from '../examples/transitions/lens.film.json'
import rows from '../examples/bell-ii/boards.json'

const film = parseFilm(lens)
const options = {
  cast: ['sun'],
  environment: 'sky',
  totalFrames: 72,
  project: 'red',
}
const make = () =>
  propose(film, 'A wide shot. Push in; hold still. Close up left.', options)
describe('editable boards', () => {
  it('migrates all six Bell rows without mutating the source and preserves the camera samples', () => {
    const before = JSON.stringify(rows)
    const source = parseFilm({
      ...film,
      shots: rows.map(([id, start], i) => ({
        id,
        project: 'red',
        durationFrames: (Number(rows[i + 1]?.[1] ?? 60) - Number(start)) * 24,
        camera: [{ frame: 0, x: 160, y: 90, scale: 1 }],
      })),
    })
    expect(importRows(source, rows).panels[0]!.framing[0]!.x).toBe(968)
    const board = importRows(source, rows, { keepCameraSamples: true })
    expect(board.order).toEqual(rows.map((row) => row[0]))
    expect(board.totalFrames).toBe(1440)
    expect(board.originalRows).toEqual(rows)
    const a = animatic(source, board)
    expect(a.steps.at(-1)!.frame).toBe(1439)
    const dense = animatic(source, { ...board, maxHoldFrames: 12 })
    expect(
      dense.steps.every(
        (s, i) => !i || s.frame - dense.steps[i - 1]!.frame <= 12,
      ),
    ).toBe(true)
    expect(a.film.shots.map((s) => s.camera)).toEqual(
      source.shots.map((s) => s.camera),
    )
    board.panels[0]!.framing[0]!.x++
    expect(JSON.stringify(rows)).toBe(before)
    expect(board.originalRows).toEqual(rows)
    expect(() => importRows(source, rows.slice(1))).toThrow('Missing')
    const wrong = structuredClone(rows)
    wrong[2]![1] = 19
    expect(() => importRows(source, wrong)).toThrow('duration')
  })
  it('uses stable IDs for a selective rebuild and never reuses edited output by mistake', () => {
    const input = approve(film, make())
    const first = compileBoard(film, input)
    const changed = structuredClone(input)
    changed.panels.reverse()
    changed.overrides['panel-02'] = { staging: { x: 4, y: 0, zoom: 1.05 } }
    const plan = inspectBoard(film, changed, first.manifest)
    expect(plan.impact.panels).toEqual(['panel-02'])
    expect(plan.impact.boundaries).toEqual([
      'panel-01 → panel-02',
      'panel-02 → panel-03',
    ])
    expect(plan.unapproved).toEqual(['panel-02'])
    expect(() => compileBoard(film, changed, first)).toThrow('panel-02')
    const next = approve(film, changed, ['panel-02'])
    first.film.shots[0]!.camera[0]!.x = 999
    const second = compileBoard(film, next, first)
    expect(second.reused).toEqual(['red'])
    expect(second.film.shots[1]!.camera[0]!.x).toBe(164)
    for (const key of next.order)
      expect(first.manifest.shots[key] === second.manifest.shots[key]).toBe(
        key !== 'panel-02',
      )
    expect(JSON.stringify(second.film)).toEqual(
      JSON.stringify(compileBoard(film, next).film),
    )
  })
  it('propagates declared dependencies in order and rejects cycles', () => {
    const input = make()
    input.panels[2]!.dependsOn = ['panel-01']
    const first = compileBoard(film, approve(film, input))
    input.panels[0]!.environment = 'storm'
    expect(inspectBoard(film, input, first.manifest).impact.panels).toEqual([
      'panel-01',
      'panel-03',
    ])
    input.panels[0]!.dependsOn = ['panel-03']
    expect(() => inspectBoard(film, input)).toThrow('dependency')
  })
  it('validates versions, missing panels, conflicting durations and orphaned overrides', () => {
    const b = make()
    for (const delta of [
      { compiler: 'other' },
      { panels: b.panels.slice(1) },
      { totalFrames: 71 },
      { order: ['panel-01', 'panel-01', 'panel-03'] },
      { overrides: { old: {} } },
    ]) {
      expect(() => inspectBoard(film, { ...b, ...delta })).toThrow()
    }
    expect(() =>
      propose(film, 'One. Two.', { ...options, durations: [35, 40] }),
    ).toThrow('duration')
  })
  it('reports missing artwork, rig capabilities and deleted sources, then blocks final output', () => {
    const b = approve(film, make())
    const lost = structuredClone(film)
    delete lost.projects.red
    expect(animatic(lost, b).missing[0]).toMatchObject({
      id: 'red',
      kind: 'drawing',
    })
    expect(() => compileBoard(lost, b)).toThrow('stand-ins')
    const panel = b.panels[0]!
    for (const kind of ['hand', 'prop', 'turn', 'sound', 'mask'] as const)
      panel.requirements.push({ kind, id: 'absent' })
    expect(animatic(film, b).missing.map((m) => m.kind)).toEqual([
      'hand',
      'prop',
      'turn',
      'sound',
      'mask',
    ])
    expect(() => approve(film, b)).toThrow('stand-ins')
    const changed = structuredClone(film)
    const asset = changed.projects.red!.asset
    if (asset.kind === 'svg')
      asset.source = asset.source.replace('id="sun"', 'id="gone"')
    expect(inspectBoard(changed, b).missing.some((m) => m.id === 'sun')).toBe(
      true,
    )
  })
  it('turns a staged reveal into visibility keys on a real target', () => {
    const b = make()
    b.overrides['panel-01'] = { reveal: { target: 'sun', frame: 7 } }
    const a = animatic(film, b)
    expect(a.steps.some((s) => s.frame === 7)).toBe(true)
    expect(a.film.shots[0]!.visibility.map((v) => v.visible)).toEqual([
      false,
      true,
    ])
  })
  it.each([
    ['fox', 144],
    ['lake', 192],
    ['beacon', 144],
  ] as const)(
    'runs the %s brief from text to editable motion',
    (name, frames) => {
      const path = 'examples/storyboard/' + name + '.json'
      const { source, board } = proposeFile(path)
      expect(board.order.length).toBeGreaterThan(1)
      const review = animatic(source, board)
      expect(review.missing).toEqual([])
      expect(() => compileBoard(source, board)).toThrow('Review')
      const actual = compileBoard(source, approve(source, board))
      expect(actual.sheet?.frames).toBe(frames)
      expect(actual.film.shots.map((s) => s.id)).toEqual(board.order)
      const key = JSON.parse(readFileSync(path, 'utf8')).project
      expect(actual.film.projects[key]!.motion.tracks.length).toBeGreaterThan(
        source.projects[key]!.motion.tracks.length,
      )
      if (name === 'lake')
        expect(actual.sheet?.windows[0]!.kind).toBe('dissolve')
    },
  )
})
