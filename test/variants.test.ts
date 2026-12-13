import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import {
  batchSchema,
  itemSchema,
  templateSchema,
  prepareVariants,
} from '../src/characters/variants'
import { digest, inspectSvg } from '../src/project/exchange'
import { mascotTimeline } from '../src/motion/interactive'

const read = (file: string) =>
  readFileSync('examples/repertoire/' + file, 'utf8')
const json = (file: string) => JSON.parse(read(file))
const template = templateSchema.parse(json('tea.json'))
const svg = read(template.artwork)
const prepare = () =>
  prepareVariants(
    template,
    svg,
    json(template.character),
    json(template.idle),
    json(template.wave),
  )
const { clips } = prepare()
const item = { id: 'test', palette: 'pine', product: 'moon', text: 'Test' }
describe('reusable wave', () => {
  it('loops, starts smoothly, coalesces triggers and returns on time', () => {
    const t = mascotTimeline(clips)
    expect(t.sample(0)).toEqual(t.sample(3))
    const start = t.sample(1)
    expect(t.wave(1)).toBe(true)
    expect(t.sample(1)).toEqual(start)
    for (let i = 0; i < 100; i++) expect(t.wave(1.01)).toBe(false)
    expect(t.sample(2)).not.toEqual(start)
    expect(t.state).toBe('wave')
    t.sample(1 + clips.returnAt)
    expect(t.state).toBe('return')
    expect(t.sample(4)).toEqual(t.sample(7))
    expect(t.state).toBe('idle')
    expect(t.wave(7)).toBe(true)
  })
  it('cancels from the visible pose and clears pending action on reduced motion', () => {
    const t = mascotTimeline(clips),
      rest = t.sample(0)
    t.wave(0)
    const peak = t.sample(1)
    expect(t.cancel(1)).toBe(true)
    expect(t.sample(1)).toEqual(peak)
    expect(t.cancel(1)).toBe(false)
    expect(t.sample(1.18)).not.toEqual(peak)
    t.sample(1.4)
    expect(t.state).toBe('idle')
    t.wave(2)
    expect(t.still()).toEqual(rest)
    expect(t.wave(3)).toBe(false)
    expect(t.sample(3)).toEqual(rest)
    t.resume(4)
    expect(t.sample(4)).toEqual(rest)
  })
  it('rejects mismatched clips, loop seams and invalid return times', () => {
    const copy = structuredClone(clips)
    copy.wave.tracks[0]!.keys.at(-1)!.value += 2
    expect(() => mascotTimeline(copy)).toThrow(/same pose/)
    copy.wave.tracks[0]!.target = 'unknown'
    expect(() => mascotTimeline(copy)).toThrow(/matching/)
    expect(() => mascotTimeline({ ...clips, returnAt: 4 })).toThrow(
      /Return time/,
    )
  })
})
describe('approved slots', () => {
  it('verifies every output against the original after masking only declared changes', () => {
    const { make, timing, protectedLayers, clips } = prepare()
    const original = inspectSvg(svg)
    const batch = batchSchema.parse(json('greetings.json'))
    const variants = new Set<string>()
    for (const row of batch.items) {
      const input = itemSchema.parse(row)
      const { source } = make(input)
      variants.add(source)
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
      const text = doc.getElementById(template.text.id)!
      expect(text.textContent).toBe(input.text)
      doc.documentElement!.removeChild(text)
      const mark = doc.getElementById(template.product.target)!
      expect(mark.getAttribute('d')).toBe(template.product.paths[input.product])
      mark.setAttribute(
        'd',
        original.byId.get(template.product.target)!.getAttribute('d')!,
      )
      for (const [id, fill] of Object.entries(
        template.palettes[input.palette]!,
      )) {
        const node = doc.getElementById(id)!
        expect(node.getAttribute('fill')).toBe(fill)
        node.setAttribute('fill', original.byId.get(id)!.getAttribute('fill')!)
      }
      expect(digest(new XMLSerializer().serializeToString(doc))).toBe(
        protectedLayers,
      )
      expect(digest(JSON.stringify(clips))).toBe(timing)
    }
    expect(variants.size).toBe(20)
  })
  it('rejects undeclared edits and unsafe names without contaminating the next item', () => {
    const { make } = prepare()
    const before = make(item)
    for (const id of ['../x', 'a/b', 'A', 'CON', 'lpt2', '..', 'a.b', ''])
      expect(itemSchema.safeParse({ ...item, id }).success).toBe(false)
    expect(itemSchema.safeParse({ ...item, fill: '#000000' }).success).toBe(
      false,
    )
    expect(() => make({ ...item, palette: 'constructor' })).toThrow(/palette/)
    expect(() => make({ ...item, product: 'other' })).toThrow(/product/)
    expect(make({ ...item, text: '</script> & tea' }).source).toContain(
      '&lt;/script&gt; &amp; tea',
    )
    expect(make(item)).toEqual(before)
  })
})
