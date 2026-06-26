import { describe, it, expect } from 'vitest'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import type { ToolDefinition } from '@earendil-works/pi-coding-agent'
import { DesignSession } from '../src/agent/session'
import { makeDesignTools } from '../src/agent/design-tools'
import { makeResourceLoader } from '../src/agent/run'
import { compileToSvg } from '../src/compile/resolve'
import type { Def, Group } from '../src/ir/types'

const PROJECT_ROOT = resolve(__dirname, '..')

// The tool runtime passes (toolCallId, params, signal, onUpdate, ctx); our tools ignore the last three.
const call = (t: ToolDefinition, id: string, params: unknown) => t.execute(id, params, undefined, undefined, {} as never)
const byName = (session: DesignSession, vision: boolean) => {
  const m = new Map(makeDesignTools(session, { vision }).map((t) => [t.name, t]))
  return (n: string): ToolDefinition => {
    const t = m.get(n)
    if (!t) throw new Error(`no tool ${n}`)
    return t
  }
}
const textOf = (content: { type: string; text?: string }[]): string => content.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n')

describe('design tools (offline, no LLM) — end to end', () => {
  it('set_canvas → add_part×2 → layout_points → place_at(set/key) → reads_as_one → render → measure → finalize', async () => {
    const s = new DesignSession()
    const tool = byName(s, true)

    await call(tool('set_canvas'), '1', { size: 512 })
    const a = await call(tool('add_part'), '2', { id: 'shell', kind: 'spiral', outerR: 0.4, turns: 2.5, growth: 'log', stroke: '#111', strokeWidth: 0.012, fill: 'none' })
    expect(textOf(a.content)).toContain('part "shell" added')
    await call(tool('add_part'), '3', { id: 'snail', kind: 'spiral', outerR: 0.18, stroke: '#111', strokeWidth: 0.008, fill: 'none' })
    expect(s.partIds).toEqual(['shell', 'snail'])

    await call(tool('layout_points'), '4', { set: 'power', kind: 'thirds' })
    await call(tool('place_at'), '5', { part: 'snail', set: 'power', key: 'tr' })
    expect(s.anchorsOf('snail').center!.point.x).toBeCloseTo(1 / 3, 6)

    const j = await call(tool('reads_as_one'), '6', { id: 'bridge', a: 'snail', b: 'shell', mode: 'perpendicular', stroke: '#111', strokeWidth: 0.008 })
    expect(textOf(j.content)).toContain('joined snail + shell')

    const r = await call(tool('render'), '7', {})
    expect(r.content.some((c) => c.type === 'image')).toBe(true)
    expect(s.rendered).toBe(1)

    const m = await call(tool('measure_composition'), '8', {})
    expect(textOf(m.content)).toMatch(/MEASURED COMPOSITION/)

    const f = await call(tool('finalize'), '9', {})
    expect(f.terminate).toBe(true)
    expect(s.finalized).toBe(true)
    expect((s.variations ?? []).length).toBeGreaterThan(0)
  })

  it('errors are thrown so the agent self-corrects (dup id, unknown part, missing target)', async () => {
    const s = new DesignSession()
    const tool = byName(s, false)
    await call(tool('add_part'), '1', { id: 'a', kind: 'dashedRing', r: 0.2, stroke: '#111' })
    await expect(call(tool('add_part'), '2', { id: 'a', kind: 'dashedRing', r: 0.1, stroke: '#111' })).rejects.toThrow(/already used/)
    await expect(call(tool('reads_as_one'), '3', { id: 'x', a: 'a', b: 'ghost' })).rejects.toThrow(/unknown part/)
    await expect(call(tool('place_at'), '4', { part: 'a' })).rejects.toThrow(/x\+y or set\+key/)
    await expect(call(tool('add_part'), '5', { id: 'b', kind: 'spiral' })).rejects.toThrow(/outerR/)
  })

  it('text-only backend: render returns SVG source, no image', async () => {
    const s = new DesignSession()
    const tool = byName(s, false)
    await call(tool('add_part'), '1', { id: 'a', kind: 'dashedRing', r: 0.3, stroke: '#111' })
    const r = await call(tool('render'), '2', {})
    expect(r.content.every((c) => c.type === 'text')).toBe(true)
    expect(textOf(r.content)).toContain('<svg')
  })

  it('relight attaches a lighting Def to the part group (idempotent) and still renders', async () => {
    const s = new DesignSession()
    const tool = byName(s, false)
    await call(tool('set_canvas'), '1', { size: 256 })
    const a = await call(tool('add_part'), '2', { id: 'sun', kind: 'sunburst', count: 12, outerR: 0.6, innerR: 0.2, fill: '#f5b301' })
    const groupId = (a.details as { groupId: string }).groupId
    const litId = `${groupId}-lit`

    const r = await call(tool('relight'), '3', { part: 'sun', depth: 5, relief: 'dome', specular: 1 })
    expect(textOf(r.content)).toContain('relit sun')

    const doc = s.document
    const lit = (doc.defs ?? []).filter((d): d is Extract<Def, { kind: 'lighting' }> => d.kind === 'lighting')
    expect(lit).toHaveLength(1)
    expect(lit[0]).toMatchObject({ id: litId, depth: 5, relief: 'dome', specular: 1 })
    const group = (doc.root as Group).children.find((c) => c.id === groupId)
    expect(group?.paint?.filter).toContain(litId)

    // Re-relight REPLACES (idempotent): no second Def, no duplicate filter ref.
    await call(tool('relight'), '4', { part: 'sun', depth: 9 })
    const doc2 = s.document
    expect((doc2.defs ?? []).filter((d) => d.id === litId)).toHaveLength(1)
    expect((doc2.defs ?? []).find((d) => d.id === litId)).toMatchObject({ depth: 9 })
    const group2 = (doc2.root as Group).children.find((c) => c.id === groupId)
    expect(group2?.paint?.filter?.filter((f) => f === litId)).toHaveLength(1)

    const { svg, warnings } = compileToSvg(doc2)
    expect(warnings).toHaveLength(0)
    expect(svg).toContain('feDiffuseLighting')
  })

  it('a move after relight PRESERVES the lighting filter (place_at/echo/nest carry paint forward)', async () => {
    const s = new DesignSession()
    const tool = byName(s, false)
    await call(tool('set_canvas'), '1', { size: 256 })
    const a = await call(tool('add_part'), '2', { id: 'sun', kind: 'sunburst', count: 12, outerR: 0.4, innerR: 0.15, fill: '#f5b301' })
    const groupId = (a.details as { groupId: string }).groupId
    const litId = `${groupId}-lit`
    await call(tool('relight'), '3', { part: 'sun', depth: 6 })

    // Reposition the relit part — the filter must NOT be silently dropped (regression).
    await call(tool('place_at'), '4', { part: 'sun', x: 0.3, y: 0.3 })
    const group = (s.document.root as Group).children.find((c) => c.id === groupId)
    expect(group?.paint?.filter).toContain(litId)
    // and the lighting still renders (the Def isn't orphaned)
    const { svg } = compileToSvg(s.document)
    expect(svg).toContain(`url(#${litId})`)
    expect(svg).toContain('feDiffuseLighting')
  })

  it('every design-tool schema is flat (no $ref — recursion-averse backends still emit tool calls)', () => {
    const tools = makeDesignTools(new DesignSession(), { vision: false })
    expect(tools.length).toBe(13)
    for (const t of tools) {
      expect(JSON.stringify(t.parameters)).not.toContain('$ref') // no recursive Shape/PathCmd schema
    }
  })

  it('makeResourceLoader(design) loads the design-vocabulary system prompt', async () => {
    const loader = makeResourceLoader('design', PROJECT_ROOT, resolve(homedir(), '.pi/agent'))
    expect(loader).toBeDefined()
    await loader!.reload()
    const prompt = loader!.getSystemPrompt()
    expect(prompt).toContain('Design-Vocabulary Agent') // design-only sentinel
  })
})
