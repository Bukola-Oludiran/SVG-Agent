import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { xmlToDocument, documentToXml } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import { inspectSvg } from '../src/project/artwork'
import { buildDesign } from '../src/illustration/design'
import { eyeDrawings, validateEyeDrawings } from '../src/characters/eye-drawings'
import { portrait, drawPortrait } from '../src/illustration/portrait'
import type { Point } from '../src/illustration/art'
const source = readFileSync('examples/illustration/portrait.xml', 'utf8')
const at = (turn: number) =>
  drawPortrait('p', portrait.parse({ type: 'Portrait', turn })).controls as {
    marks: Record<string, Point>
    eyeWidths: { L: number; R: number }
    targets: Record<string, string>
  }
test('a turn preserves socket identities, foreshortens the far eye and moves the nose', () => {
  const a = at(-32),
    b = at(32)
  expect(a.targets).toEqual(b.targets)
  expect(a.eyeWidths.L).toBeLessThan(a.eyeWidths.R)
  expect(b.eyeWidths.L).toBeCloseTo(a.eyeWidths.R)
  expect(a.marks.nose![0]).toBeLessThan(0)
  expect(b.marks.eyeL![0]).toBeLessThan(b.marks.eyeR![0])
  expect(() => at(90)).toThrow()
})
test('a fully closed blink leaves the microphone, cheek and mouth controls in place', () => {
  const doc = xmlToDocument(source.replace('turn="13"', 'turn="13" openness="0"'))
  const compiled = compileToSvg(doc)
  expect(compiled.warnings).toEqual([])
  const { byId } = inspectSvg(compiled.svg)
  const { controls } = buildDesign(doc)
  for (const id of ['nova-eyeL', 'nova-eyeR']) {
    const pose = controls[id] as { drawings: unknown; active: string }
    validateEyeDrawings(byId, id, eyeDrawings.parse(pose.drawings))
    expect(pose.active).toBe(id + '-pose-6')
    expect(byId.has(pose.active + '-inside')).toBe(false)
    expect(byId.get(pose.active)?.getAttribute('opacity')).toBe('1')
  }
  for (const id of [
    'nova-mouth-pose-4',
    'nova-cheekL-blush',
    'nova-audio-mic',
    'jacket-fold-1',
    'nova-clip-center-bolt',
  ])
    expect(byId.has(id)).toBe(true)
  expect(compileToSvg(xmlToDocument(documentToXml(doc))).svg === compiled.svg).toBe(true)
})
test('multiple independent portraits can share a frame and conflicting generated names are rejected', () => {
  const src = (other: string) =>
    xmlToDocument(
      '<Document size="512"><Root><Portrait id="p" hairstyle="bare"/>' + other + '</Root></Document>',
    )
  const { byId } = inspectSvg(compileToSvg(src('<Portrait id="q" hairstyle="bob"/>')).svg)
  expect(byId.has('p-crown')).toBe(false)
  expect(byId.has('q-crown')).toBe(true)
  expect(() => buildDesign(src('<Eye id="p-eyeR"/>'))).toThrow(/Duplicate/)
})
