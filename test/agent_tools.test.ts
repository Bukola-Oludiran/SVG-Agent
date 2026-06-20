import { describe, it, expect } from 'vitest'
import { DesignStore } from '../src/agent/store'
import { makeTools } from '../src/agent/tools'
import type { ToolDefinition } from '@earendil-works/pi-coding-agent'

const XML = `<Document size="256" background="#101010">
  <Palette><Color name="brand" hex="#e0b020" /></Palette>
  <Root>
    <Symmetry mirror="vertical"><Circle center="-0.3 0" r="0.15" fill="brand" /></Symmetry>
    <Text at="0 -0.6" content="TEST" fontSize="0.2" fill="brand" />
  </Root>
</Document>`

// The tool runtime passes (toolCallId, params, signal, onUpdate, ctx); our tools ignore ctx.
const call = (t: ToolDefinition, id: string, params: unknown) =>
  t.execute(id, params, undefined, undefined, {} as never)
const byName = (store: DesignStore, vision: boolean) => {
  const m = new Map(makeTools(store, { vision }).map((t) => [t.name, t]))
  return (n: string): ToolDefinition => {
    const t = m.get(n)
    if (!t) throw new Error(`no tool ${n}`)
    return t
  }
}
const textOf = (content: { type: string; text?: string }[]): string =>
  content.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n')

describe('agent tools (offline, no LLM)', () => {
  it('author_design → store; render returns an image; finalize emits variations', async () => {
    const store = new DesignStore()
    const tool = byName(store, true)

    const a = await call(tool('author_design'), '1', { xml: XML })
    expect(store.current?.size).toBe(256)
    expect(store.authored).toBe(1)
    expect(textOf(a.content)).toContain('Design accepted')

    const r = await call(tool('render'), '2', {})
    expect(r.content.some((c) => c.type === 'image')).toBe(true)
    expect(store.rendered).toBe(1)

    const f = await call(tool('finalize'), '3', {})
    expect(store.finalized).toBe(true)
    expect(store.finalSvg).toContain('<svg')
    expect((store.variations ?? []).length).toBeGreaterThan(0)
    expect(f.terminate).toBe(true)
  })

  it('bad XML throws so the agent sees the error and retries', async () => {
    const store = new DesignStore()
    const tool = byName(store, true)
    await expect(call(tool('author_design'), '1', { xml: '<Document><Root></Document>' })).rejects.toThrow()
  })

  it('render before author_design throws', async () => {
    const store = new DesignStore()
    const tool = byName(store, true)
    await expect(call(tool('render'), '1', {})).rejects.toThrow(/author_design/)
  })

  it('text-only backend: render returns SVG source, no image', async () => {
    const store = new DesignStore()
    const tool = byName(store, false)
    await call(tool('author_design'), '1', { xml: XML })
    const r = await call(tool('render'), '2', {})
    expect(r.content.every((c) => c.type === 'text')).toBe(true)
    expect(textOf(r.content)).toContain('<svg')
  })
})
