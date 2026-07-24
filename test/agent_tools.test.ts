import { describe, it, expect } from 'vitest'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import { Resvg } from '@resvg/resvg-js'
import { DesignStore } from '../src/agent/store'
import { makeTools } from '../src/agent/tools'
import { makeResourceLoader } from '../src/agent/run'
import { xmlToDocument } from '../src/ir/xml'
import { compileToSvg } from '../src/compile/resolve'
import type { ToolDefinition } from '@earendil-works/pi-coding-agent'

const PROJECT_ROOT = resolve(__dirname, '..')

/** Count distinct coarse color buckets in a raster — > 1 ⇒ not a flat fill. */
function distinctColors(svg: string, width: number): number {
  const img = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    background: '#ffffff',
    font: { loadSystemFonts: true },
  }).render()
  const px = img.pixels
  const buckets = new Set<number>()
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3] ?? 0
    if (a < 8) continue
    const r = px[i] ?? 0
    const g = px[i + 1] ?? 0
    const b = px[i + 2] ?? 0
    if (r > 247 && g > 247 && b > 247) continue
    buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4))
  }
  return buckets.size
}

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
const byOptions = (store: DesignStore, options: Parameters<typeof makeTools>[1]) => {
  const m = new Map(makeTools(store, options).map((t) => [t.name, t]))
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

  it('enforces explicit author/render caps without discarding the current document', async () => {
    const store = new DesignStore()
    const tools = new Map(makeTools(store, {
      vision: false,
      maxAuthorOperations: 2,
      maxRenders: 1,
    }).map((tool) => [tool.name, tool]))
    const author = tools.get('author_design')!
    const render = tools.get('render')!

    await call(author, '1', { xml: XML })
    const second = await call(author, '2', { xml: XML })
    expect(textOf(second.content)).toContain('budget is now exhausted')
    await expect(call(author, '3', { xml: XML })).rejects.toThrow(/budget is exhausted/)

    await call(render, '4', {})
    await expect(call(render, '5', {})).rejects.toThrow(/budget is exhausted/)
    expect(store.current?.size).toBe(256)
    expect(store.authored).toBe(2)
    expect(store.rendered).toBe(1)
  })
})

// ── Slice 4 — illustration ("Picasso") mode ───────────────────────────────────

const ILLUSTRATION_XML = `<Document size="128" background="#1a1c22" lightAngle="90" lightIntensity="1" lightElevation="55">
  <Palette><Color name="deck" hex="#2b6fb0" /></Palette>
  <Root>
    <Group id="station"><Rect center="0 0" width="1.2" height="1.2" rx="0.1" fill="deck" material="matte-plastic" elevation="0.04" /></Group>
    <Group id="vane"><Line a="0 0.2" b="0 0.8" stroke="deck" strokeWidth="0.05" /></Group>
  </Root>
</Document>`

const COMPOSITION = {
  schemaVersion: 1,
  registerId: 'test-register',
  concept: 'A field station supports one readable directional vane.',
  focalElementId: 'station',
  action: 'The station measures wind direction.',
  viewpoint: 'front',
  readingPath: ['station', 'vane'],
  negativeSpace: 'Open field around the vane preserves its silhouette.',
  signatureMove: 'A single axial instrument joins the body to the wind indicator.',
  elements: [
    { id: 'station', label: 'Station', role: 'focal', layer: 'middle', purpose: 'Primary measuring instrument.' },
    { id: 'vane', label: 'Vane', role: 'supporting', layer: 'foreground', purpose: 'Shows the measured wind direction.' },
  ],
  relationships: [
    { id: 'vane-junction', from: 'vane', to: 'station', type: 'attached-to', description: 'The vane visibly mounts to the station.' },
  ],
}

describe('illustration mode (Slice 4)', () => {
  it('illustration MoonXML round-trips through author_design → compileToSvg with no warnings and a non-flat raster', async () => {
    const store = new DesignStore()
    const tool = byOptions(store, { vision: true, mode: 'illustration' })

    await call(tool('commit_composition'), '0', COMPOSITION)
    const a = await call(tool('author_design'), '1', { xml: ILLUSTRATION_XML })
    expect(textOf(a.content)).toContain('Design accepted')
    expect(store.current?.globalLight?.angleDeg).toBe(90)

    const doc = xmlToDocument(ILLUSTRATION_XML)
    const { svg, warnings } = compileToSvg(doc)
    expect(warnings).toEqual([])
    // A derived material gradient/bevel ⇒ more than one color band over the host.
    expect(distinctColors(svg, 64)).toBeGreaterThan(1)
  })

  it('gates illustration authoring/finalization and invalidates approval after a focused patch', async () => {
    const store = new DesignStore()
    const tool = byOptions(store, { vision: false, mode: 'illustration' })

    await expect(call(tool('author_design'), '0', { xml: ILLUSTRATION_XML })).rejects.toThrow(/commit_composition/)
    await call(tool('commit_composition'), '1', COMPOSITION)
    await call(tool('author_design'), '2', { xml: ILLUSTRATION_XML })
    await call(tool('render'), '3', {})
    await expect(call(tool('finalize'), '4', {})).rejects.toThrow(/inspect_composition/)

    const judgment = {
      conceptReads: true,
      focalClear: true,
      relationshipChecks: [{ id: 'vane-junction', visible: true, note: 'The vane stem meets the station body.' }],
      extraneousElementIds: [],
      notes: 'The instrument reads as one assembly.',
    }
    const inspected = await call(tool('inspect_composition'), '5', judgment)
    expect(textOf(inspected.content)).toContain('COMPOSITION APPROVED')

    await call(tool('patch_design'), '6', {
      operations: [{ op: 'setTransform', id: 'vane', transform: { translate: { x: 0.05, y: 0 } } }],
    })
    await expect(call(tool('finalize'), '7', {})).rejects.toThrow(/Render the current revision/)
    await call(tool('render'), '8', {})
    await call(tool('inspect_composition'), '9', judgment)
    await call(tool('finalize'), '10', {})
    expect(store.finalized).toBe(true)
    expect(store.authored).toBe(2)
    expect(store.compositionInspections).toBe(2)
  })

  it('requires explicit inspection before mutating any rendered illustration revision', async () => {
    const store = new DesignStore()
    const tool = byOptions(store, { vision: false, mode: 'illustration' })
    await call(tool('commit_composition'), '1', COMPOSITION)
    await call(tool('author_design'), '2', { xml: ILLUSTRATION_XML })
    await call(tool('render'), '3', {})

    await expect(call(tool('patch_design'), '4', {
      operations: [{ op: 'setTransform', id: 'vane', transform: { translate: { x: 0.05, y: 0 } } }],
    })).rejects.toThrow(/inspect_composition before patching/)
    await expect(call(tool('author_design'), '5', { xml: ILLUSTRATION_XML })).rejects.toThrow(/inspect_composition before replacing/)
  })

  it('makeResourceLoader(illustration) builds a loader whose system prompt is the Picasso prompt', async () => {
    const agentDir = resolve(homedir(), '.pi/agent')
    const loader = makeResourceLoader('illustration', PROJECT_ROOT, agentDir)
    expect(loader).toBeDefined()
    await loader!.reload()
    const prompt = loader!.getSystemPrompt()
    // Picasso-only sentinel — never appears in the logo .pi/SYSTEM.md.
    expect(prompt).toContain('The Picasso authoring contract')
    expect(prompt).toContain('skeuomorphic')
  })

  it('logo mode passes no resource loader (default .pi/SYSTEM.md path untouched)', () => {
    const agentDir = resolve(homedir(), '.pi/agent')
    expect(makeResourceLoader('logo', PROJECT_ROOT, agentDir)).toBeUndefined()
  })
})
