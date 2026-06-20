// The dedicated SVG-designer agent: a pi-coding-agent session whose tool surface IS the
// svg-agent engine. The agent authors MoonXML, renders to see it, self-critiques, revises,
// and finalizes — driving its own trajectory. The repo is the harness: .pi/SYSTEM.md is the
// agent's role + MoonXML guide, and the engine/codec are its tools.

import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createAgentSession,
  AuthStorage,
  ModelRegistry,
  SessionManager,
  type AgentSessionEvent,
} from '@earendil-works/pi-coding-agent'
import type { Document } from '../ir/types'
import type { Variation } from '../finalize/variations'
import { compileToSvg } from '../compile/resolve'
import { optimize } from '../finalize/optimize'
import { makeVariations } from '../finalize/variations'
import { resolveAgentModel } from './model'
import { DesignStore } from './store'
import { makeTools } from './tools'

// The project root holds .pi/SYSTEM.md (the agent's system prompt). src/agent/run.ts → up two.
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

export interface RunAgentOptions {
  /** Observe the raw session event stream (for CLI/UI progress). */
  onEvent?: (event: AgentSessionEvent) => void
  /** Override the agent working directory (defaults to the package root with .pi/SYSTEM.md). */
  cwd?: string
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

  const authStorage = AuthStorage.inMemory()
  authStorage.setRuntimeApiKey(provider, apiKey)
  const modelRegistry = ModelRegistry.create(authStorage)

  const store = new DesignStore()
  const tools = makeTools(store, { vision })

  const { session } = await createAgentSession({
    model,
    authStorage,
    modelRegistry,
    sessionManager: SessionManager.inMemory(),
    cwd: opts.cwd ?? PROJECT_ROOT,
    noTools: 'builtin', // drop read/bash/edit/write — the agent only gets the engine tools
    customTools: tools,
  })

  if (opts.onEvent) session.subscribe(opts.onEvent)

  await session.prompt(
    `Design a logo for this brief:\n\n${brief}\n\n` +
      `Author it in MoonXML with author_design, render() to inspect, critique your own render and ` +
      `revise, then finalize() once it is shippable.`,
  )

  // Fallback: if the agent stopped without calling finalize but authored something, finalize it
  // so the caller always gets a usable artifact.
  if (!store.finalized && store.current) {
    const { svg } = compileToSvg(store.current)
    store.finalSvg = optimize(svg)
    store.variations = makeVariations(store.current)
  }

  return {
    svg: store.finalSvg,
    ir: store.current,
    variations: store.variations,
    finalized: store.finalized,
    authored: store.authored,
    rendered: store.rendered,
    model: label,
  }
}
