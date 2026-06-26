// The dedicated SVG-designer agent: a pi-coding-agent session whose tool surface IS the
// svg-agent engine. The agent authors MoonXML, renders to see it, self-critiques, revises,
// and finalizes — driving its own trajectory. The repo is the harness: .pi/SYSTEM.md is the
// agent's role + MoonXML guide, and the engine/codec are its tools.

import { homedir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createAgentSession,
  AuthStorage,
  ModelRegistry,
  SessionManager,
  DefaultResourceLoader,
  SettingsManager,
  type AgentSessionEvent,
} from '@earendil-works/pi-coding-agent'
import type { Document } from '../ir/types'
import type { Variation } from '../finalize/variations'
import { compileToSvg } from '../compile/resolve'
import { optimize } from '../finalize/optimize'
import { makeVariations } from '../finalize/variations'
import { IR_AUTHORING_GUIDE } from '../llm/ir_guide'
import { resolveAgentModel } from './model'
import { DesignStore } from './store'
import { makeTools } from './tools'
import { DesignSession } from './session'
import { makeDesignTools } from './design-tools'
import { DESIGN_VOCAB_GUIDE } from './design-guide'

// The project root holds .pi/SYSTEM.md (the agent's system prompt). src/agent/run.ts → up two.
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** Authoring mode: the default logo agent, the skeuomorphic illustration ("Picasso") agent, or the
 *  design-vocabulary agent (composes named parts + relationships via the Track-B tools). */
export type AgentMode = 'logo' | 'illustration' | 'design'

export interface RunAgentOptions {
  /** Observe the raw session event stream (for CLI/UI progress). */
  onEvent?: (event: AgentSessionEvent) => void
  /** Override the agent working directory (defaults to the package root with .pi/SYSTEM.md). */
  cwd?: string
  /** Which system prompt + overlay to use. Default 'logo' (byte-identical to before). */
  mode?: AgentMode
}

/**
 * Build the explicit illustration `DefaultResourceLoader` (or `undefined` for the logo path).
 *
 * `createAgentSession` has NO `systemPrompt` option, so the only supported way to swap the
 * system prompt is to construct a `DefaultResourceLoader` and pass it in. For the logo path we
 * pass nothing, so the default loader discovers `.pi/SYSTEM.md` exactly as before. For the
 * illustration path we point it at an ABSOLUTE `.pi/SYSTEM.illustration.md`; `resolvePromptInput`
 * treats an existing path as a file to read. Caller must `await loader.reload()` before use.
 */
export function makeResourceLoader(
  mode: AgentMode,
  cwd: string,
  agentDir: string,
): DefaultResourceLoader | undefined {
  // Logo uses the default loader (.pi/SYSTEM.md); other modes point at their own absolute prompt file.
  const file = mode === 'illustration' ? '.pi/SYSTEM.illustration.md' : mode === 'design' ? '.pi/SYSTEM.design.md' : undefined
  if (!file) return undefined
  return new DefaultResourceLoader({
    cwd,
    agentDir,
    settingsManager: SettingsManager.create(cwd, agentDir),
    systemPrompt: resolve(cwd, file),
  })
}

export interface RunAgentResult {
  /** Final optimized SVG (always produced if the agent authored anything). */
  svg?: string
  /** The authored IR. */
  ir?: Document
  variations?: Variation[]
  finalized: boolean
  authored: number
  rendered: number
  model: string
}

/** Run the dedicated agent on a brief. Needs an LLM backend (Anthropic or PI); fails loud otherwise. */
export async function runAgent(brief: string, opts: RunAgentOptions = {}): Promise<RunAgentResult> {
  const { model, provider, apiKey, label } = resolveAgentModel()
  const vision = model.input.includes('image')
  const mode: AgentMode = opts.mode ?? 'logo'

  const authStorage = AuthStorage.inMemory()
  authStorage.setRuntimeApiKey(provider, apiKey)
  const modelRegistry = ModelRegistry.create(authStorage)

  const isDesign = mode === 'design'
  const store = isDesign ? undefined : new DesignStore()
  const designSession = isDesign ? new DesignSession() : undefined
  const tools = isDesign ? makeDesignTools(designSession!, { vision }) : makeTools(store!, { vision, mode })

  const cwd = opts.cwd ?? PROJECT_ROOT
  const agentDir = resolve(homedir(), '.pi/agent')
  const resourceLoader = makeResourceLoader(mode, cwd, agentDir)
  if (resourceLoader) await resourceLoader.reload()

  const { session } = await createAgentSession({
    model,
    authStorage,
    modelRegistry,
    sessionManager: SessionManager.inMemory(),
    cwd,
    noTools: 'builtin', // drop read/bash/edit/write — the agent only gets the engine tools
    customTools: tools,
    // Logo path passes NOTHING → default loader → .pi/SYSTEM.md unchanged.
    ...(resourceLoader ? { resourceLoader } : {}),
  })

  if (opts.onEvent) session.subscribe(opts.onEvent)

  // Vocabulary appended to the kickoff: the FULL MoonXML reference for logo/illustration; the
  // design-tool doctrine for design mode (it never writes MoonXML).
  const VOCAB = isDesign
    ? `\n\n${DESIGN_VOCAB_GUIDE}`
    : `\n\n## Full MoonXML vocabulary (use any of this)\n\n${IR_AUTHORING_GUIDE}`

  const kickoff = isDesign
    ? `Design a logo for this brief:\n\n${brief}\n\n` +
        `Build it by composing NAMED PARTS and RELATIONSHIPS with the design tools — never raw geometry. ` +
        `Plan the focal point first; set_canvas, add_part the big masses, arrange them (place_at on a power ` +
        `point from layout_points, nest, reads_as_one, echo for depth), then render() AND ` +
        `measure_composition() to judge, revise with undo/place_at, and finalize() once it reads as one ` +
        `coherent mark. Never finalize a blank canvas.`
    : mode === 'illustration'
      ? `Illustrate this object as a skeuomorphic SVG:\n\n${brief}\n\n` +
          `Author a back-to-front layer stack in MoonXML with author_design (tag layers with ` +
          `material + elevation, set globalLight once; reach for boolean/offset/extrude for solid ` +
          `forms), render() to inspect, critique your own render and revise, then finalize() once it ` +
          `reads as a tangible, consistently-lit object.`
      : `Design a logo for this brief:\n\n${brief}\n\n` +
          `Author it in MoonXML with author_design, then render() to SEE it. You MUST critique your ` +
          `own render and revise with author_design at least once (fix centring, symmetry, contrast, ` +
          `and—if there is a wordmark—typography), then call finalize() before you stop. Never stop ` +
          `after a single author_design; never finalize a blank or near-empty canvas.`

  await session.prompt(kickoff + VOCAB)

  if (isDesign) {
    // Fallback finalize so the caller always gets an artifact, then read results off the session.
    if (!designSession!.finalized && designSession!.partIds.length > 0) designSession!.finalize()
    return {
      svg: designSession!.finalSvg,
      ir: designSession!.partIds.length > 0 ? designSession!.document : undefined,
      variations: designSession!.variations,
      finalized: designSession!.finalized,
      authored: designSession!.authored,
      rendered: designSession!.rendered,
      model: label,
    }
  }

  // logo / illustration: read results off the DesignStore (behaviour unchanged).
  if (!store!.finalized && store!.current) {
    const { svg } = compileToSvg(store!.current)
    store!.finalSvg = optimize(svg)
    store!.variations = makeVariations(store!.current)
  }
  return {
    svg: store!.finalSvg,
    ir: store!.current,
    variations: store!.variations,
    finalized: store!.finalized,
    authored: store!.authored,
    rendered: store!.rendered,
    model: label,
  }
}
