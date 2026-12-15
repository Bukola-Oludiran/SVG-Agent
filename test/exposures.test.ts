import { it, expect } from 'vitest'
import { drawEye } from '../src/characters/draw-eye'
import { compileExposures, exposureBook, startExposures, editExposures } from '../src/characters/exposures'
import { compileMotion, emptyMotion, parseProject } from '../src/motion/core'
import { inspectSvg } from '../src/project/artwork'

const eye = drawEye({ id: 'eye', x: 100, y: 90, rx: 55, ry: 40, count: 3 })
const source =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200"><g id="head">' +
  eye.svg +
  '</g><g id="accent"><g id="flash" opacity="0"><path d="M0 0L9 9L1 8Z"/></g></g></svg>'
const base = parseProject({
  version: 1,
  source: { kind: 'svg', text: source },
  asset: { kind: 'svg', source },
  motion: {
    ...emptyMotion(),
    steps: 2,
    tracks: [
      {
        id: 'nod',
        target: 'head',
        property: 'rotation',
        keys: [
          { time: 0, value: 0 },
          { time: 1, value: 9 },
        ],
      },
    ],
  },
})
const [open, half, shut] = eye.rig.poses.map((p) => p.target) as [string, string, string]
const shot = (start: number, end: number, drawing: string | null) => ({ start, end, drawing })
const layer = {
  id: 'eye',
  eye: eye.rig,
  drawings: [open, half, shut],
  ranges: [shot(0, 2, open), shot(2, 3, half), shot(3, 5, shut), shot(5, 6, half), shot(6, 12, open)],
}
const sheet = {
  version: 1,
  fps: 24,
  frames: 12,
  layers: [layer, { id: 'accent', drawings: ['flash'], ranges: [shot(5, 7, 'flash')], gap: 'blank' }],
}
const book = exposureBook(base, sheet)
const compile = (layer: unknown) => compileExposures(exposureBook(base, { ...sheet, layers: [layer] }))
const readings = (input: unknown) =>
  compileExposures(input)
    .rows.get('eye')!
    .map((r) => r.drawing)
it('exports one eye per frame and a two-frame accent through two JSON round trips', () => {
  const out = compileExposures(JSON.parse(JSON.stringify(book)))
  const project = parseProject(JSON.parse(JSON.stringify(out.project)))
  const player = compileMotion(project.motion)
  const active = (f: number) =>
    player
      .sample(f / 24)
      .filter((s) => s.property === 'visible' && s.value === 1)
      .map((s) => s.target)
  for (const f of [11, 5, 3, 4, 0, 7, 8, 9, 2, 6, 1, 10]) {
    expect(active(f)).toEqual([readings(book)[f], ...([5, 6].includes(f) ? ['flash'] : [])])
  }
  expect(active(4.999)).toEqual([shut])
  expect(active(5)).toEqual([half, 'flash'])
  expect(active(6.999)).toEqual([open, 'flash'])
  expect(active(7)).toEqual([open])
  expect(project.motion.tracks[0]).toEqual(base.motion.tracks[0])
  expect(project.source.text).not.toMatch(/onion|guide/)
  expect(compileExposures(out.book).revision).toBe(out.revision)
  expect(out.book.base).toEqual(base)
})
it('makes gaps explicit and rejects overlaps, invalid endpoints and missing drawings', () => {
  const gap = { ...layer, ranges: [shot(2, 4, half)] }
  expect(() => compile(gap)).toThrow(/gap/)
  expect(() => compile({ ...gap, gap: 'hold' })).toThrow(/Hold/)
  expect(compile({ ...gap, gap: 'blank' }).rows.get('eye')![0]!.drawing).toBeNull()
  expect(compile({ ...gap, gap: { fallback: open } }).rows.get('eye')![4]!.drawing).toBe(open)
  for (const ranges of [
    [shot(0, 3, open), shot(2, 12, shut)],
    [shot(0, 13, open)],
    [shot(0, 0, open)],
    [shot(0, 12, 'oops')],
  ])
    expect(() => compile({ ...layer, ranges })).toThrow()
})
it('does not carry holds across cuts, resets twos at cuts and isolates partial edits', () => {
  const input = exposureBook(base, { ...sheet, cuts: [3] })
  expect(() => editExposures(input, { kind: 'extend', layer: 'eye', start: 3, end: 5 })).toThrow(/cut/)
  expect(() =>
    compileExposures(
      exposureBook(base, {
        ...sheet,
        cuts: [8],
        layers: [{ ...layer, gap: 'hold', ranges: [shot(0, 1, open)] }],
      }),
    ),
  ).toThrow(/frame 8/)
  const step = editExposures(input, { kind: 'twos', layer: 'eye', start: 0, end: 8 })
  expect(readings(step).slice(0, 9)).toEqual([open, open, half, shut, shut, half, half, open, open])
  const extended = editExposures(book, { kind: 'extend', layer: 'eye', start: 5, end: 7 })
  expect(readings(extended).slice(4, 8)).toEqual([shut, shut, shut, open])
  const dup = editExposures(book, { kind: 'duplicate', from: 2, layer: 'eye', start: 8, end: 12 })
  expect(readings(dup).slice(8)).toEqual([half, shut, shut, half])
  const blank = editExposures(dup, { kind: 'replace', drawing: null, layer: 'eye', start: 9, end: 10 })
  expect(readings(blank).slice(8)).toEqual([half, null, shut, half])
  expect(readings(book).slice(8)).toEqual([open, open, open, open])
})
it('records correction provenance and rejects stale rest or active pose data', () => {
  const corrected = editExposures(book, { kind: 'correct', layer: 'eye', drawing: half, start: 7, end: 9 })
  const c = corrected.sheet.layers[0]!.ranges.find((r) => r.correction)!
  expect(c.correction).toMatchObject({ at: 7, rest: open })
  expect(readings(JSON.parse(JSON.stringify(corrected))).slice(6, 10)).toEqual([open, half, half, open])
  const edited = structuredClone(corrected)
  edited.base.motion.tracks[0]!.keys[0]!.value = 45
  expect(() => compileExposures(edited)).toThrow(/Stale/)
  const asset = corrected.base.asset
  if (asset.kind === 'svg')
    asset.source = asset.source.replace('id="' + open + '"', 'id="' + open + '" transform="translate(1 0)"')
  expect(() => compileExposures(corrected)).toThrow(/Stale/)
})
it('reserves each visibility channel and rejects fixed artwork inside a socket', () => {
  const busy = structuredClone(book)
  busy.base.motion.tracks.push({
    id: 'other',
    property: 'opacity',
    target: open,
    keys: [{ time: 0, value: 1 }],
  })
  expect(() => compileExposures(busy)).toThrow(/visibility/)
  const mixed = structuredClone(book),
    a = mixed.base.asset
  if (a.kind === 'svg') a.source = source.replace('id="eye">', 'id="eye"><circle r="6"/>')
  expect(() => compileExposures(mixed)).toThrow(/fixed/)
  expect(() => compileExposures(exposureBook(base, { ...sheet, layers: [layer, layer] }))).toThrow(
    /ownership/,
  )
  const actual = compileExposures(startExposures(base, ['eye', 'accent'], 24, 12))
  expect(actual.rows.get('accent')![11]!.drawing).toBeNull()
  expect(inspectSvg(actual.project.source.text).byId.get(open)?.getAttribute('opacity')).toBe('1')
})
