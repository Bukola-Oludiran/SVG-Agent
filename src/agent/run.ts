import { constructionAdvice } from '../construction/lookup'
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
import type { Usage } from '@earendil-works/pi-ai'
import type { Document, GovernedRasterAsset } from '../ir/types'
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
import {
  commitBenchArtStyle,
  compileBenchArtStylePrompt,
  type BenchArtStyleCommitment,
  type BenchArtStyleIntent,
  type BenchAssetRole,
} from '../skills/art-families'
import {
  BENCH_REGISTER_CAPABILITY_REQUIREMENTS,
  assertBenchArtRegisterReady,
  compileBenchEngineCapabilityPrompt,
} from '../skills/engine-capabilities'
import { indexGovernedRasterAssets } from '../raster/governed-fragment'
import type { CompositionPlan } from './composition'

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
  /** Governed art-family preference for illustration mode. The orchestrator resolves and commits it
   * before the model receives any authoring tool. */
  artStyle?: BenchArtStyleIntent
  /** Semantic role used by deterministic art-register selection. */
  assetRole?: BenchAssetRole
  /** Approved, self-contained PNG slots available to collage registers. No URL fetching occurs. */
  rasterAssets?: readonly GovernedRasterAsset[]
  /** Receive each completed provider turn's usage immediately, including failed/incomplete runs. */
  onUsage?: (delta: Readonly<Usage>, aggregate: Readonly<RunAgentUsage>) => void
  /** Abort the session after completed-turn spend reaches this cell-local ceiling. */
  maxCostUsd?: number
  /** Abort before another turn once a completed response reaches this prompt-context size. */
  maxPromptTokens?: number
  /** Optional tool-operation caps for explicitly budgeted studies. */
  maxAuthorOperations?: number
  maxRenders?: number
}

export interface RunAgentUsage {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  totalTokens: number
  costUsd: number
  turns: number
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
  /** Present for illustration runs and suitable for immutable asset provenance. */
  artStyle?: BenchArtStyleCommitment
  /** Illustration-only semantic plan committed before geometry authoring. */
  compositionPlan?: CompositionPlan
  compositionInspections: number
  compositionApproved: boolean
  usage: Readonly<RunAgentUsage>
  budgetAborted: boolean
}

/** Run the dedicated agent on a brief. Needs an LLM backend (Anthropic or PI); fails loud otherwise. */
export async function runAgent(brief: string, opts: RunAgentOptions = {}): Promise<RunAgentResult> {
  const mode: AgentMode = opts.mode ?? 'logo'
  const artStyle = mode === 'illustration'
    ? commitBenchArtStyle({
        prompt: brief,
        role: opts.assetRole ?? 'editorial-illustration',
        intent: opts.artStyle,
      })
    : undefined
  // Capability support is a pre-provider gate. A style commitment may not become a prompt-time
  // fiction: unsupported construction processes fail before credentials, sessions, or tools exist.
  if (artStyle) {
    assertBenchArtRegisterReady(artStyle.registerId)
    indexGovernedRasterAssets(opts.rasterAssets)
    const requiresRaster = BENCH_REGISTER_CAPABILITY_REQUIREMENTS[artStyle.registerId]?.required.includes('governed-raster-fragments')
    if (requiresRaster && !opts.rasterAssets?.length) {
      throw new Error(`Bench art register "${artStyle.registerId}" requires at least one caller-approved governed raster asset`)
    }
  }
  const { model, provider, apiKey, label } = resolveAgentModel()
  const vision = model.input.includes('image')

  const authStorage = AuthStorage.inMemory()
  authStorage.setRuntimeApiKey(provider, apiKey)
  const modelRegistry = ModelRegistry.create(authStorage)

  const isDesign = mode === 'design'
  const store = isDesign ? undefined : new DesignStore()
  const designSession = isDesign ? new DesignSession() : undefined
  const tools = isDesign ? makeDesignTools(designSession!, { vision }) : makeTools(store!, {
    vision,
    mode,
    artStyle,
    rasterAssets: opts.rasterAssets,
    maxAuthorOperations: opts.maxAuthorOperations,
    maxRenders: opts.maxRenders,
  })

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

  const usage: RunAgentUsage = {
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
    totalTokens: 0,
    costUsd: 0,
    turns: 0,
  }
  let budgetAborted = false
  session.subscribe((event) => {
    opts.onEvent?.(event)
    if (event.type !== 'message_end' || event.message.role !== 'assistant') return
    const delta = event.message.usage
    usage.input += delta.input
    usage.output += delta.output
    usage.cacheRead += delta.cacheRead
    usage.cacheWrite += delta.cacheWrite
    usage.totalTokens += delta.totalTokens
    usage.costUsd += delta.cost.total
    usage.turns++
    opts.onUsage?.(delta, Object.freeze({ ...usage }))
    const promptTokens = delta.input + delta.cacheRead + delta.cacheWrite
    if (!budgetAborted && (
      (opts.maxCostUsd !== undefined && usage.costUsd >= opts.maxCostUsd)
      || (opts.maxPromptTokens !== undefined && promptTokens >= opts.maxPromptTokens)
    )) {
      budgetAborted = true
      void session.abort()
    }
  })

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
      ? `Illustrate this subject as a governed SVG:\n\n${brief}\n\n` +
          `Follow the committed family/register construction below. First call commit_composition ` +
          `with one coherent concept, a focal hierarchy, exact semantic element ids, visible ` +
          `relationships, layers, viewpoint, reading path, and the register's signature move. Then author a back-to-front MoonXML ` +
          `layer stack with named semantic groups. Use material, elevation, globalLight, ` +
          `boolean/offset/extrude, texture, and animation features only when the register calls for ` +
          `them. Render, explicitly inspect the composition, repair named elements with patch_design, ` +
          `and finalize only when both the semantic plan and register commitment are visibly legible.\n\n${constructionAdvice(brief)}\n\n${compileBenchArtStylePrompt(artStyle!)}\n\n` +
          compileBenchEngineCapabilityPrompt(artStyle!.registerId) +
          (opts.rasterAssets?.length
            ? `\n\n## Approved raster slots\n${opts.rasterAssets.map((asset) => `- ${asset.id}: ${asset.description} (${asset.width}x${asset.height}, ${asset.provenance.license}, source ${asset.provenance.sourceRef})`).join('\n')}\nReference only these ids with <RasterFragment>; never embed or invent asset payloads.`
            : '')
      : `Design a logo for this brief:\n\n${brief}\n\n` +
          `Author it in MoonXML with author_design, then render() to SEE it. You MUST critique your ` +
          `own render and revise with author_design at least once (fix centring, symmetry, contrast, ` +
          `and—if there is a wordmark—typography), then call finalize() before you stop. Never stop ` +
          `after a single author_design; never finalize a blank or near-empty canvas.`

  await session.prompt(kickoff + VOCAB)

  // Some OpenAI-compatible agent models acknowledge a complex kickoff in prose before using a
  // tool. Keep the same in-memory session and give illustration runs one explicit execution nudge;
  // this is not a fresh generation and preserves the durable working document once authoring starts.
  if (mode === 'illustration' && !budgetAborted && store!.authored === 0) {
    await session.prompt(
      'Execute the illustration now. Your next action must call commit_composition, followed by ' +
      'author_design with a complete register-specific MoonXML document using the committed semantic ids. ' +
      'Then render, call inspect_composition, make focused corrections with patch_design, render and inspect ' +
      'the current revision, and call finalize. Do not reply with prose.',
    )
  }
  // A second bounded nudge can complete an interrupted trajectory without regenerating from
  // scratch. The store retains the current MoonXML and all revisions between calls.
  if (mode === 'illustration' && !budgetAborted && store!.current &&
      (store!.authored < 2 || store!.rendered < 1 || !store!.finalized)) {
    await session.prompt(
      `Continue editing the current in-memory illustration. Current evidence: authored ${store!.authored}, ` +
      `rendered ${store!.rendered}, composition inspections ${store!.compositionInspections}, finalized ${store!.finalized}. ` +
      'Render the current revision, call inspect_composition, use patch_design for focused corrections until ' +
      'there are at least two author operations, then render and inspect the corrected revision before finalize. Use tools now; no prose.',
    )
  }

  if (isDesign) {
    // Preserve the authored status when recovering a draft after an incomplete session.
    const finalized = designSession!.finalized
    if (!designSession!.finalized && designSession!.partIds.length > 0) designSession!.finalize()
    return {
      svg: designSession!.finalSvg,
      ir: designSession!.partIds.length > 0 ? designSession!.document : undefined,
      variations: designSession!.variations,
      finalized,
      authored: designSession!.authored,
      rendered: designSession!.rendered,
      model: label,
      artStyle,
      compositionPlan: undefined,
      compositionInspections: 0,
      compositionApproved: false,
      usage: Object.freeze({ ...usage }),
      budgetAborted,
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
    artStyle,
    compositionPlan: store!.compositionPlan,
    compositionInspections: store!.compositionInspections,
    compositionApproved: store!.lastInspectedRevision === store!.revision && store!.revision > 0,
    usage: Object.freeze({ ...usage }),
    budgetAborted,
  }
}
