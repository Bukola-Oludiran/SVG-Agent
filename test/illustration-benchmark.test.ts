import { xmlToDocument } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { benchmarkPlan, compareReview, measureCrop, runBenchmark } from '../src/illustration/benchmark'

const read = (name: string) => readFileSync('examples/illustration/benchmark/' + name, 'utf8')
const plan = benchmarkPlan.parse(JSON.parse(read('portrait.json')))
const a = read('Solar-Tide.svg'),
  b = read('Nova.svg'),
  record = JSON.parse(read('review.json'))

test('the frozen comparison records an attributed critique and never infers a pass from pixels', () => {
  const blank = compareReview(plan, a, b)
  expect(blank.status).toBe('incomplete')
  expect(blank.pending).toHaveLength(8)
  expect(compareReview(plan, a, a).status).toBe('incomplete')
  const state = compareReview(plan, a, b, record)
  expect(state.review.kind).toBe('model')
  expect(state.status).toBe('revise')
  expect(state.revise).toEqual(['face', 'eyes', 'hair', 'clothing', 'line', 'light', 'gesture'])
  const approved = { ...record, decisions: state.review.decisions.map((d) => ({ ...d, verdict: 'meets' })) }
  expect(compareReview(plan, a, b, approved).status).toBe('meets')
})
test('changing either source, a crop or the order invalidates old judgments', () => {
  for (const op of [
    () => compareReview(plan, a + ' ', b, record),
    () => compareReview(plan, a, b + ' ', record),
    () => compareReview(plan, b, a, record),
    () =>
      compareReview(
        { ...plan, criteria: plan.criteria.map((c) => ({ ...c, candidate: [0, 0, 1, 1] })) },
        a,
        b,
        record,
      ),
  ])
    expect(op).toThrow(/stale/)
  expect(() => compareReview(plan, a, b, { ...record, decisions: [...record.decisions].reverse() })).toThrow(
    /order/,
  )
})
test('revision notes require evidence, an edit and a named reviewer', () => {
  for (const field of ['evidence', 'edit']) {
    const draft = structuredClone(record)
    draft.decisions[1][field] = ' '
    expect(() => compareReview(plan, a, b, draft)).toThrow()
  }
  expect(() => compareReview(plan, a, b, { ...record, reviewer: '' })).toThrow()
  expect(() => compareReview(plan, a, b, { ...record, decisions: record.decisions.slice(1) })).toThrow()
})
test('measure only visible color, on the same scale at different resolutions', () => {
  function bars(n: number) {
    const bytes = Buffer.alloc(n * n * 4, 255)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n / 2; x++) bytes.fill(0, (n * y + x) * 4, (n * y + x) * 4 + 3)
    return { bytes, width: n, height: n }
  }
  const full = measureCrop(bars(12), [0, 0, 1, 1])
  expect(full.stats.tones).toEqual([0.5, 0, 0, 0.5])
  expect(full.stats.edgeShare).toBeCloseTo(1 / 192, 5)
  expect(measureCrop(bars(240), [0, 0, 1, 1]).stats).toEqual(full.stats)
  const right = measureCrop(bars(80), [0.5, 0, 0.5, 1])
  expect(right.stats).toMatchObject({ width: 96, height: 192, tones: [0, 0, 0, 1], edgeShare: 0 })
  expect(Buffer.from(right.plots.edges, 'base64').some(Boolean)).toBe(false)
})
test('rejects invalid regions, ambiguous IDs and active SVG', () => {
  const c = plan.criteria[0]!
  for (const candidate of [
    [0.9, 0, 0.3, 1],
    [0, 0, 0.0001, 0.7],
    [-1, 0, 1, 1],
  ])
    expect(() => benchmarkPlan.parse({ ...plan, criteria: [{ ...c, candidate }] })).toThrow()
  expect(() => benchmarkPlan.parse({ ...plan, criteria: [c, c] })).toThrow()
  expect(() =>
    runBenchmark('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><script/></svg>', b, plan),
  ).toThrow()
})
test('both crops render through the static SVG inspector with no hidden detail counted', () => {
  const svg = (extra: string) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" fill="#fff"/>' +
    extra +
    '</svg>'
  const all = plan.criteria[0]!
  const { report, plates } = runBenchmark(
    svg(''),
    svg('<g opacity="0"><circle cx="32" cy="16" r="10" fill="#000"/></g>'),
    { ...plan, criteria: [all] },
  )
  expect(report.measurements[0]!.reference).toEqual(report.measurements[0]!.candidate)
  expect(report.measurements[0]!.candidate.tones).toEqual([0, 0, 0, 1])
  expect(plates.reference).toMatch(/^iVBOR/)
}, 20000)

test('the brush comparison changes only the highlight treatment', () => {
  const build = (stem: string) => inspectSvg(compileToSvg(xmlToDocument(read(stem + '.xml'))).svg)
  const auto = build('automatic'),
    brushed = build('brushed')
  expect(auto.byId.has('shine-lock-lock-0')).toBe(true)
  expect(brushed.byId.has('shine-lock-lock-0')).toBe(false)
  const remove = (view: ReturnType<typeof build>) => {
    for (const [id, node] of view.byId) if (id.startsWith('shine-')) node.parentNode!.removeChild(node)
    return view.serialize().replace(/>\s+</g, '><')
  }
  expect(remove(auto) === remove(brushed)).toBe(true)
})
