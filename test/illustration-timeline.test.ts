import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { xmlToDocument } from '../src/ir/xml'
import { prepareIllustration } from '../src/illustration/timeline'
import { buildDesign } from '../src/illustration/design'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
const source = xmlToDocument(readFileSync('examples/illustration/portrait.xml', 'utf8'))
const input = JSON.parse(readFileSync('examples/illustration/turn.json', 'utf8'))
test('turns seek continuously without modifying the rest portrait', () => {
  const before = JSON.stringify(source)
  const { frames, seek } = prepareIllustration(source, input)
  expect(frames).toBe(96)
  const sample = (t: number) =>
    buildDesign(seek(t)).controls.nova as { turn: number; pitch: number; marks: Record<string, number[]> }
  const first = sample(0.903)
  expect(first.turn).toBeGreaterThan(sample(0.9031).turn)
  expect(first.marks.nose![1]).toBeLessThan(sample(1.56).marks.nose![1]!)
  expect(first).toEqual(sample(0.903))
  expect(sample(0)).toEqual(sample(4))
  expect(JSON.stringify(source)).toEqual(before)
  expect(() => seek(4.01)).toThrow()
})
test('turning through closure preserves both eyelids and mouth drawings', () => {
  const { seek } = prepareIllustration(source, input)
  const { byId } = inspectSvg(compileToSvg(seek(0.87)).svg)
  for (const eye of ['L', 'R']) {
    const id = 'nova-eye' + eye + '-pose-6'
    expect(byId.get(id)?.getAttribute('opacity')).toBe('1')
    expect(byId.has(id + '-inside')).toBe(false)
  }
  expect(byId.get('nova-mouth-pose-0')?.getAttribute('opacity')).toBe('1')
})
test('rejects conflicting owners, invalid keys and targets before rendering', () => {
  const t = input.tracks[0]
  for (const tracks of [
    [t, t],
    [{ ...t, target: 'missing' }],
    [{ ...t, keys: t.keys.slice().reverse() }],
    [{ ...t, keys: [{ time: 0, value: 60 }] }],
    [{ ...t, target: 'brooch' }],
  ])
    expect(() => prepareIllustration(source, { ...input, tracks })).toThrow()
})
