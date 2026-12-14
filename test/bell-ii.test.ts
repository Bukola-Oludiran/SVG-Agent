import { it, expect } from 'vitest'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { reviewSchema, metrics, findings } from '../src/film/review'
import { parseFilm } from '../src/film/core'
import sockets from '../examples/bell-ii/sockets.json'
import boards from '../examples/bell-ii/boards.json'

const artwork = (name: string) =>
  gunzipSync(
    readFileSync(
      new URL('../examples/bell-ii/' + name + '.svgz', import.meta.url),
    ),
  ).toString()
it('keeps the same 42 valley anchors in both lighting passes', () => {
  const anchors = Object.entries(sockets).filter(
    ([id]) => !id.startsWith('ember-') && !id.startsWith('pearl-'),
  )
  expect(anchors).toHaveLength(42)
  for (const name of ['amber', 'indigo']) {
    const svg = artwork(name)
    const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
    for (const [id, [parent]] of anchors) {
      expect(ids.filter((v) => v === id)).toHaveLength(1)
      expect(ids).toContain(parent)
    }
  }
})
it('flags a displaced bell at the first frame after the final cut', () => {
  const shots = boards.map(([id, start, notes, keys]) => {
    const poses = keys as number[][]
    return {
      id,
      project: 'day',
      durationFrames: poses.at(-1)![0]! * 24,
      motionStartFrame: Number(start) * 24,
      notes,
      camera: poses
        .slice(0, -1)
        .map(([t, x, y, scale]) => ({
          frame: Math.round(t! * 24),
          x,
          y,
          scale,
        })),
    }
  })
  const svg = artwork('amber')
  const film = parseFilm({
    version: 1,
    id: 'fixture',
    title: 'fixture',
    fps: 24,
    width: 1920,
    height: 1080,
    background: '#161637',
    shots,
    projects: {
      day: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: { version: 1, tracks: [] },
      },
    },
  })
  expect(shots.map((s) => s.motionStartFrame)).toEqual([
    0, 192, 432, 720, 1032, 1296,
  ])
  const [anchor, x, y] = sockets.bonsho
  const point = [(Number(x) - 960) / 960, (960 - Number(y)) / 960]
  const plan = reviewSchema.parse({
    version: 1,
    shot: 'echo',
    checks: [
      {
        id: 'ring',
        kind: 'attachment',
        target: 'bonsho',
        anchor,
        point,
        anchorPoint: point,
        threshold: 0.25,
      },
    ],
  })
  const node = (dx: number) => ({
    x: 960 + dx,
    y: 540,
    width: 8,
    height: 8,
    visible: true,
    documentUnits: false,
    matrix: [960, 0, 0, -960, 960 + dx, 540] as [
      number,
      number,
      number,
      number,
      number,
      number,
    ],
  })
  const rows = Array.from({ length: 144 }, (_, frame) => ({
    frame,
    nodes: { temple: node(0), bonsho: node(frame === 0 ? 1 : 0) },
  }))
  const issues = findings(film, plan, rows, metrics(film, plan, rows))
  expect(issues).toHaveLength(1)
  expect(issues[0]).toMatchObject({
    range: [0, 1],
    measured: 1,
    proposal: { edits: [] },
  })
})
