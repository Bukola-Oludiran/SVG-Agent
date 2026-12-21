import { describe, expect, it } from 'vitest'
import { makeTools } from '../src/agent/tools'
import { DesignStore } from '../src/agent/store'
import { drawingAdvice, exercise, lesson, locator, searchLessons, lessons } from '../src/construction/lessons'
import { compileToSvg } from '../src/compile/resolve'
import { buildDesign } from '../src/illustration/design'
import { documentToXml, xmlToDocument } from '../src/ir/xml'
import {
  example,
  examples,
  studyLessons,
  constructionSchema,
  media,
  expandRecipe,
  editPlan,
} from '../src/construction'
import { studySource, operations, planSchema } from '../src/construction/source'
import { validateDocument } from '../src/ir/schema'
import { readFileSync, mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const composition = {
  schemaVersion: 1,
  registerId: 'test-register',
  concept: 'The axle holds the spokes together at one hub.',
  focalElementId: 'rim',
  action: 'The spokes connect the rim to the pin.',
  viewpoint: 'front',
  readingPath: ['rim', 'pin'],
  negativeSpace: 'A clear field surrounds the metal rim.',
  signatureMove: 'A radial rhythm rests against one dark pin.',
  elements: [
    { id: 'rim', label: 'Wheel', role: 'focal', layer: 'middle', purpose: 'Carry the spoke pattern.' },
    {
      id: 'pin',
      label: 'Pin',
      role: 'supporting',
      layer: 'foreground',
      purpose: 'Locate the center of rotation.',
    },
  ],
  relationships: [
    {
      id: 'axle',
      from: 'pin',
      to: 'rim',
      type: 'attached-to',
      description: 'The pin sits where all the spokes meet.',
    },
  ],
}
const judgment = {
  conceptReads: true,
  focalClear: true,
  relationshipChecks: [{ id: 'axle', visible: true, note: 'The pin covers the spoke junction.' }],
  extraneousElementIds: [],
  notes: 'Clear wheel and hub.',
}
const tools = () => {
  const store = new DesignStore(),
    table = makeTools(store, { vision: true, mode: 'illustration' })
  const call = async (name: string, args: unknown = {}) => {
    const tool = table.find((t) => t.name === name)!
    return tool.execute('test', args, undefined, undefined, {} as never)
  }
  async function method(action: string, args: Record<string, unknown> = {}) {
    const { content } = await call('drawing_method', { action, ...args })
    const block = content[0]
    if (block?.type !== 'text') throw Error('Expected method output')
    return JSON.parse(block.text)
  }
  return { store, method, call }
}
describe('Construction | illustration agent and persistent design', () => {
  it('resolves every study link, including the three-book scene, before building the lab', () => {
    for (const id of Object.keys(examples)) expect(studyLessons(id).length, id).toBeGreaterThan(0)
    expect(new Set(studyLessons('quay').map((l) => l.book))).toEqual(new Set(['H', 'R', 'M']))
    expect(() => studyLessons('constructor')).toThrow(/Unknown/)
  })
  it('retrieves instructions without writing to the store or adding logo tools', async () => {
    const { store, method } = tools()
    expect(makeTools(store, { mode: 'logo', vision: true }).some((t) => t.name === 'drawing_method')).toBe(
      false,
    )
    expect((await method('find', { query: 'odd numbered divisions' })).matches[0].id).toBe('odd-divisions')
    expect((await method('lesson', { query: 'forearm-turn' })).reference.pdf).toBe('144–145')
    expect((await method('schema', { query: 'figure' })).properties.leftArm).toBeDefined()
    expect((await method('example', { query: 'wheel' })).plan.items[0].type).toBe('circle')
    expect((await method('examples')).length).toBe(Object.keys(examples).length)
    expect(store.current).toBeUndefined()
    expect(store.authored).toBe(0)
  })
  it('retrieves useful responses to broken construction without changing the catalog order', async () => {
    const { method } = tools()
    const advice = await method('find', { query: 'The last drawings of Oru look skewed somehow' })
    const ids = advice.matches.slice(0, 3).map((l: { id: string }) => l.id)
    expect(ids).toContain('counterpose')
    expect(ids).toContain('cone')
    expect(searchLessons('Why does my camera make the near hand huge', 3).map((l) => l.id)).toContain('cone')
    expect(searchLessons('constructor')).toEqual([])
    expect(searchLessons('H 69', 0)).toEqual([])
    expect(searchLessons('', 3)).toEqual(lessons.slice(0, 3))
  })
  it('diagnoses the camera on an example or a named Study without editing the artist’s document', async () => {
    const { call, store, method } = tools()
    const result = await method('find', { query: 'Oru’s shoulders overlap' })
    expect(result.matches[0].id).toBe('counterpose')
    const proof = await method('diagnose', { query: 'run', control: 'oru' })
    expect(proof.subjects[0].current.body.shoulders.px).toBeCloseTo(232.797, 2)
    await expect(method('diagnose', { query: 'run', elementId: 'rim' })).rejects.toThrow(/one example/)
    await expect(method('diagnose', { query: 'pip' })).rejects.toThrow(/head or figure/)
    await call('commit_composition', composition)
    const { element } = await method('prepare', {
      elementId: 'rim',
      plan: JSON.stringify({ example: 'run', set: { layers: ['gesture'] } }),
    })
    await call('author_design', {
      xml:
        '<Document size="224"><Root>' +
        element +
        '<Circle id="pin" center="0 0" r="0.06" fill="#903123"/></Root></Document>',
    })
    const prior = store.revision
    const compared = await method('diagnose', { elementId: 'rim' })
    expect(compared.subjects).toEqual(proof.subjects)
    expect(compared.revision).toBe(prior)
    expect(store.revision).toBe(prior)
  })
  it('isolates part settings and measures a proposed edit in the current document without persisting it', async () => {
    const { call, store, method } = tools()
    const scene = await method('outline', { query: 'quay', control: 'oru' })
    expect(scene.parts).toHaveLength(example('quay').plan.items.length)
    expect(scene.item.face.lookAt).toEqual({ pin: 'post/origin' })
    expect(scene.methods).toContain('acting')
    expect(JSON.stringify(scene).length).toBeLessThan(JSON.stringify(example('quay')).length / 3)
    expect(scene.checks).toContain('deck-front')
    await expect(method('outline', { query: 'quay', control: 'unknown' })).rejects.toThrow(/item/)
    await expect(method('measure', { elementId: 'rim' })).rejects.toThrow(/current Study/)
    await call('commit_composition', composition)
    const { element } = await method('prepare', {
      elementId: 'rim',
      plan: JSON.stringify({ example: 'wheel' }),
    })
    await call('author_design', {
      xml:
        '<Document size="224"><Root><Group id="hub">' +
        element +
        '</Group><Circle id="pin" center="0 0" r="0.06" fill="#903123"/></Root></Document>',
    })
    const args = { elementId: 'rim', control: 'wheel/disc-0' }
    const edits = JSON.stringify({ set: { camera: { azimuth: 55 } }, items: { wheel: { spokes: 7 } } })
    const before = store.current
    const now = await method('measure', args),
      temp = await method('measure', { ...args, changes: edits })
    expect(temp.revision).toBe(1)
    expect(temp.element).toBeUndefined()
    expect(temp.preview).toBe(true)
    expect(temp.camera.azimuth).toBe(55)
    expect(temp.measurement).not.toEqual(now.measurement)
    expect((await method('outline', { elementId: 'rim', control: 'wheel' })).item.spokes).toBe(8)
    await expect(
      method('measure', { ...args, changes: '{"items":{"wheel":{"normal":[0,0,0]}}}' }),
    ).rejects.toThrow()
    await expect(method('measure', { ...args, elementId: 'pin' })).rejects.toThrow(/current Study/)
    await expect(method('measure', { ...args, plan: '{}' })).rejects.toThrow(/prepare/)
    expect(await method('measure', args)).toEqual(now)
    expect(store.current).toBe(before)
    expect(store.authored).toBe(1)
    expect(store.rendered).toBe(0)
    expect(store.lastInspectedRevision).toBe(-1)
    await call('patch_design', { operations: [{ op: 'editStudy', id: 'rim', changes: edits }] })
    const committed = await method('measure', args)
    expect(committed.revision).toBe(2)
    expect(committed.preview).toBe(false)
    expect(committed.measurement).toEqual(temp.measurement)
  })
  it('turns a short request into a complete independent snapshot and supports atomic small revisions', async () => {
    const { call, store, method } = tools()
    const compact = {
      example: 'wheel',
      set: { camera: { azimuth: 28 }, layers: ['ink'] },
      items: { wheel: { spokes: 6, offsets: null } },
    }
    const input = JSON.stringify(compact)
    const { element, measurement } = await method('prepare', {
      elementId: 'rim',
      plan: input,
      control: 'wheel/disc-0',
    })
    expect(element).toContain(input)
    expect(measurement.hub[0]).toBeCloseTo(0)
    await call('commit_composition', composition)
    const xml =
      '<Document size="224" background="#ffffff"><Root>' +
      element +
      '<Circle id="pin" center="0 0" r="0.06" fill="#903123"/></Root></Document>'
    await call('author_design', { xml })
    function read() {
      const subject = store.current!.root.children[0]!
      if (subject.kind !== 'group' || subject.design?.type !== 'Study') throw Error('No Study')
      return JSON.parse(subject.design.recipe)
    }
    expect(read().example).toBeUndefined()
    expect(read().items[0].offsets).toBeUndefined()
    expect(read().items[0].spokes).toBe(6)
    expect(read().camera).toMatchObject({ distance: 6.3, azimuth: 28 })
    const op = (wheel: unknown) => ({
      op: 'editStudy',
      id: 'rim',
      changes: JSON.stringify({ items: { wheel } }),
    })
    const before = store.current
    await expect(
      call('patch_design', { operations: [op({ spokes: 3 }), op({ normal: [0, 0, 0] })] }),
    ).rejects.toThrow()
    expect(store.current).toBe(before)
    expect(store.authored).toBe(1)
    await call('patch_design', { operations: [op({ spokes: 3 }), op({ radius: 0.84 })] })
    expect(read().items[0]).toMatchObject({ radius: 0.84, spokes: 3 })
    expect(example('wheel').plan.items[0]).toMatchObject({ radius: 1.43, spokes: 8 })
    await call('render')
    const saved = store.current
    await expect(call('patch_design', { operations: [op({ spokes: 5 })] })).rejects.toThrow(
      /inspect_composition/,
    )
    expect(store.current).toBe(saved)
    expect(documentToXml(store.current!)).not.toContain('"example"')
    const prepared = await method('prepare', { elementId: 'rim', plan: input, framing: 'fit' })
    expect(prepared.element.length).toBeLessThan(620)
    expect(prepared.camera.distance).not.toBe(6.3)
    const doc = xmlToDocument(xml.replace(element, prepared.element))
    expect((buildDesign(doc).controls.rim as { camera: unknown }).camera).toEqual(prepared.camera)
  }, 20000)
  it('suggests a live study for the requested finish and respects a line-only brief',async()=>{
    const {method}=tools()
    const line=await method('find',{query:'Pepper & Carrot line weights without shadows'})
    expect(line.matches[0].id).toBe('line-weight')
    expect(line.practice.example).toBe('oru-worry')
    expect(line.practice.performance.finish.mode).toBe('line')
    const both=await method('find',{query:'Line weights and shadows'})
    expect(both.practice.performance.finish.mode).toBe('both')
    const strong=(await method('find',{query:'a darker cast shadow on the cheek'})).practice
    expect(strong.performance.finish).toEqual({mode:'both',recipe:{turn:'round',plane:'deep',cast:'dark'}})
    expect((await method('find',{query:'show deeper shadows but draw lines only'})).practice.performance.finish).toEqual({mode:'line'})
    expect((await method('find',{query:'the seam is too heavy'})).practice.performance.finish.touch).toBe('light')
    expect((await method('find',{query:'odd numbered divisions'})).practice).toBeUndefined()
  })
  it('stores the performed plan and measures another lighting choice without committing it', async () => {
    const {call,method,store}=tools()
    const schema=await method('schema',{query:'performance'})
    expect(schema.properties.finish).toBeDefined()
    await call('commit_composition', composition)
    const input={example:'wheel'}
    const performance=JSON.stringify({finish:{mode:'line',weight:.84}})
    const ready=await method('prepare',{elementId:'rim',plan:JSON.stringify(input),performance})
    expect(ready.performance.operations).toEqual(['finish'])
    const xml='<Document size="224"><Root>'+ready.element+
      '<Circle id="pin" center="0 0" r="0.06" fill="#903123"/></Root></Document>'
    await call('author_design',{xml})
    const before=documentToXml(store.current!)
    expect(before).toContain('lift')
    const revision=store.revision
    const again=await method('measure',{elementId:'rim',performance:'{"finish":{"mode":"form"}}'})
    expect(again.preview).toBe(true)
    expect(again.performance.request.finish.mode).toEqual('form')
    expect(documentToXml(store.current!)).toEqual(before)
    expect(store.revision).toBe(revision)
    await expect(method('find',{performance})).rejects.toThrow(/performance/)
  }, 20000)
  it('merges by id, appends items and rejects mistakes without touching the base', () => {
    const base = example('quay').plan
    const before = JSON.stringify(base)
    const edited = editPlan(base, {
      items: { oru: { face: { blink: 0.37 } }, martin: null },
      add: [{ id: 'ball', type: 'solid', shape: 'sphere' }],
    })
    expect(edited.items.find((i) => i.id === 'oru')).toMatchObject({
      face: { blink: 0.37, eyeModel: 'sphere', lookAt: { pin: 'post/origin' } },
      leftLeg: { plant: { pad: 'ball' } },
    })
    expect(edited.items.at(-1)?.id).toBe('ball')
    expect(edited.items.some((i) => i.id === 'martin')).toBe(false)
    expect(JSON.stringify(base)).toBe(before)
    for (const bad of [
      { items: { orr: {} } },
      { items: { oru: { type: 'hand' } } },
      { set: { items: [] } },
      { unknown: 1 },
      { items: { oru: { head: { x: 3 } } } },
      { set: { unknown: null } },
    ]) {
      expect(() => editPlan(base, bad)).toThrow()
    }
    expect(() => editPlan(base, JSON.parse('{"set":{"__proto__":{"label":"x"}}}'))).toThrow()
    expect(() => expandRecipe({ example: 'constructor' })).toThrow(/Unknown/)
    const brief = {
      example: 'quay',
      set: { layers: ['ink'] },
      items: { oru: { head: [12, -24, 0], story: "Oru's <first> wave & reply" } },
    }
    const { xml, element } = studySource(brief)
    expect(element.length).toBeLessThan(245)
    expect(xml.length).toBeGreaterThan(30000)
    expect(xml).not.toContain('"example"')
    expect(xmlToDocument(xml.replace(/<Study [^>]*>/, element.replace('/>', '>'))).root.children).toEqual(
      xmlToDocument(xml).root.children,
    )
  })
  it('prepares a Study, keeps the composition gates, and rolls back a geometrically invalid patch', async () => {
    const { store, method, call } = tools()
    const plan = {
      camera: { azimuth: 0, elevation: 0, distance: 5 },
      items: [{ type: 'circle', id: 'wheel', radius: 1.32, spokes: 5 }],
    }
    const result = await method('prepare', {
      plan: JSON.stringify(plan),
      elementId: 'rim',
      control: 'wheel/disc-0',
    })
    expect(result.measurement.hub[0]).toBeCloseTo(0)
    const xml =
      '<Document size="224" background="#ffffff"><Root>' +
      result.element +
      '<Circle id="pin" center="0 0" r="0.06" fill="#903123"/></Root></Document>'
    await expect(call('author_design', { xml })).rejects.toThrow(/commit_composition/)
    await call('commit_composition', composition)
    await call('author_design', { xml })
    const before = store.current
    const rendered = await call('render')
    expect(rendered.content.some((x) => x.type === 'image')).toBe(true)
    const patch = (plan: unknown) =>
      call('patch_design', {
        operations: [{ op: 'setAttr', id: 'rim', path: ['design', 'recipe'], value: JSON.stringify(plan) }],
      })
    await expect(patch(plan)).rejects.toThrow(/inspect_composition/)
    await call('inspect_composition', judgment)
    await expect(patch({ items: [{ type: 'circle', id: 'wheel', normal: [0, 0, 0] }] })).rejects.toThrow()
    expect(store.current).toBe(before)
    expect(store.authored).toBe(1)
    expect(store.lastInspectedRevision).toBe(1)
    await patch({ ...plan, items: [{ ...plan.items[0], spokes: 7 }] })
    expect(store.current).not.toBe(before)
    expect(store.lastInspectedRevision).toBe(-1)
    await expect(call('finalize')).rejects.toThrow(/Render/)
    await call('render')
    await call('inspect_composition', judgment)
    await call('finalize')
    expect(store.finalized).toBe(true)
    expect(store.finalSvg).toContain('<svg')
    expect(store.compositionInspections).toBe(2)
  }, 20000)
  it('round-trips escaped recipes with exact IDs and gives the same output as flattened groups', () => {
    const data = {
      ...example('action').plan,
      items: [{ type: 'figure' as const, id: 'actor', story: 'A & B <tag> "look"' }],
    }
    const source = studySource(data, 'actor-root')
    const edited = xmlToDocument(documentToXml(xmlToDocument(source.xml)))
    expect(edited.root.children).toEqual(source.page.root.children)
    const { doc, controls } = buildDesign(edited)
    expect(controls['actor-root']).toBeDefined()
    expect(validateDocument(doc).ok).toBe(true)
    expect(compileToSvg(edited).svg).toEqual(compileToSvg(doc).svg)
    expect(compileToSvg(edited).svg).toContain('actor-root-actor-gesture')
  })
  it('reopens all drawing sources, including large studies with literal JSON quotes', () => {
    for (const id of Object.keys(examples)) {
      const input = example(id).plan
      const { xml, page } = studySource(input)
      const parsed = xmlToDocument(xml)
      expect(parsed.root.children, id).toEqual(page.root.children)
    }
    const plan = {
      items: [{ type: 'figure' as const, id: 'actor', story: 'Oru\'s "key" & Pip <a> — a long road' }],
    }
    const { xml, page } = studySource(plan)
    expect(xmlToDocument(xml).root.children).toEqual(page.root.children)
  })
  it('does not permit nested arbitrary markup, unrecognized keys or repeated ids', async () => {
    const { method } = tools()
    for (const items of [
      [{ type: 'image', href: 'file:///x' }],
      [{ type: 'circle', id: 'c', unexpected: true }],
      [
        { type: 'circle', id: 'x' },
        { type: 'circle', id: 'x' },
      ],
    ]) {
      await expect(method('prepare', { plan: JSON.stringify({ items }), elementId: 'rim' })).rejects.toThrow()
    }
    expect(() => studySource(example('face').plan, 'bad "id"')).toThrow()
    expect(() => example('constructor')).toThrow()
  })
})
describe('Construction | searchable methods', () => {
  it('connects every method to a valid plan with a diagnostic, correction and source range', () => {
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length)
    const covered = new Set<string>(),
      profiles = new Set<string>()
    for (const l of lessons) {
      expect(lesson(l.id)).toBe(l)
      expect(searchLessons(l.id)[0]?.id, l.id).toBe(l.id)
      const plan = exercise(l)
      const parsed = constructionSchema.parse(plan)
      profiles.add(parsed.medium)
      parsed.items.forEach((i) => covered.add(i.type))
      expect(l.draw.length).toBeGreaterThan(38)
      expect(l.inspect.length).toBeGreaterThan(22)
      expect(l.revise.length).toBeGreaterThan(22)
      expect(locator(l).printed).toMatch(/^\d+/)
    }
    expect([...covered].sort()).toEqual([...operations].sort())
    expect([...profiles].sort()).toEqual([...media].sort())
    for (const type of operations) expect(planSchema(type)).toHaveProperty('properties')
    for (const [book, start, end] of [
      ['H', 7, 241],
      ['R', 7, 202],
      ['M', 8, 153],
    ] as const)
      for (let p = start; p <= end; p++) {
        expect(searchLessons(book + p).length, book + p).toBeGreaterThan(0)
      }
  })
  it('makes a fresh editable copy and retrieves usable advice for unfamiliar wording', () => {
    const c = example('fist')
    c.plan.items.length = 0
    expect(example('fist').plan.items).toHaveLength(1)
    expect(searchLessons('three point perspective')[0]?.id).toBe('three-point')
    expect(searchLessons('a hand gripping a staff')[0]?.id).toBe('hand-study')
    expect(searchLessons('forearm pronation')[0]?.id).toBe('forearm-turn')
    expect(searchLessons('fifth fold')[0]?.id).toBe('spiral-fold')
    expect(searchLessons('H69')[0]?.id).toBe('face-measure')
    expect(searchLessons('R53')[0]?.id).toBe('brewer')
    expect(drawingAdvice('A pilot, reaching out, in a three point perspective view')).toContain('three-point')
    expect(searchLessons('qqqzzzz')).toEqual([])
  })
  it('runs the actual wrapper from a different directory and reopens the saved source', () => {
    const wd = mkdtempSync(join(tmpdir(), 'construction-cli-'))
    const call = (...args: string[]) =>
      spawnSync(resolve(__dirname, '../skills/svg-agent-draw/draw.sh'), ['construct', ...args], {
        cwd: wd,
        encoding: 'utf8',
        env: { ...process.env, SVG_AGENT_DIR: resolve(__dirname, '..') },
      })
    const result = call(
      'draw',
      'wheel',
      '--out',
      'hub',
      '--size',
      '320',
      '--edit',
      '{"items":{"wheel":{"spokes":7}}}',
      '--fit',
    )
    expect(result.status, result.stderr).toBe(0)
    for (const f of ['report.json', 'out.svg', 'out.png', 'thumb.png', 'ir.json', 'source.xml', 'plan.json'])
      expect(existsSync(join(wd, 'hub', f))).toBe(true)
    const read = (f: string) => readFileSync(join(wd, 'hub', f), 'utf8')
    expect(compileToSvg(xmlToDocument(read('source.xml'))).svg).toBe(read('out.svg'))
    expect(JSON.parse(read('plan.json')).size).toBe(320)
    expect(JSON.parse(read('plan.json')).items[0].spokes).toBe(7)
    const review = call('inspect', 'hub/plan.json', '--edit', '{"set":{"camera":{"azimuth":24}}}')
    expect(review.status, review.stderr).toBe(0)
    expect(JSON.parse(review.stdout).camera.azimuth).toBe(24)
    expect(JSON.parse(read('plan.json')).camera.azimuth).not.toBe(24)
    expect(call('draw', 'wheel', '--out', 'hub').status).toBe(1)
  }, 30000)
})
