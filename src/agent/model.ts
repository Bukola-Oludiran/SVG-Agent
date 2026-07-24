// Resolve which model the dedicated agent runs on, reusing svg-agent's existing
// dual-backend env convention (Anthropic default; PI/NVIDIA for testing other models).
// Returns a pi-ai Model plus the provider/key so the harness can inject the credential
// into the pi-coding-agent AuthStorage at runtime (no auth.json on disk needed).

import { getModel, type Model } from '@earendil-works/pi-ai'
import { resolveBackend, MissingApiKeyError, DEFAULT_MODEL } from '../llm/client'

export interface ResolvedAgentModel {
  model: Model<any>
  provider: string
  apiKey: string
  label: string
}

export function resolveAgentModel(): ResolvedAgentModel {
  const backend = resolveBackend()

  if (backend.kind === 'pi') {
    const isGrok45 = backend.provider === 'xai' && (backend.model === 'grok-4.5' || backend.model === 'grok-4.5-latest')
    // Custom OpenAI-compatible (e.g. NVIDIA integrate). pi-ai won't know these ids,
    // so we hand-build the Model; the openai-completions client resolves the key from
    // AuthStorage by provider.
    const model: Model<any> = {
      id: backend.model,
      name: backend.model,
      api: backend.api,
      provider: backend.provider,
      baseUrl: backend.baseUrl,
      reasoning: isGrok45,
      input: backend.vision ? ['text', 'image'] : ['text'],
      cost: isGrok45
        ? { input: 2, output: 6, cacheRead: 0.3, cacheWrite: 0 }
        : { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: isGrok45 ? 500_000 : 128_000,
      maxTokens: 8192,
    }
    return { model, provider: backend.provider, apiKey: backend.apiKey, label: `pi (${backend.provider}) ${backend.model}` }
  }

  if (backend.kind === 'anthropic') {
    // Resolve the model DIRECTLY from pi-ai's registry, which now carries the modern Opus ids
    // (incl. claude-opus-4-8) with the correct adaptive-thinking compat (forceAdaptiveThinking).
    // The previous approach templated off claude-opus-4-1 and overrode the id, but that stale
    // template lacks adaptive thinking → pi-ai emitted the budget-based `thinking.type:"enabled"`
    // shape, which Opus 4.6+ REJECT with a 400. Only if `id` is unknown to the registry do we fall
    // back to a MODERN adaptive template (never the pre-4.6 4-1).
    const id = process.env.SVG_AGENT_MODEL ?? DEFAULT_MODEL
    // pi-ai types the id as a literal union; `id` is a runtime string, so widen the call.
    let model: Model<any> | undefined
    try {
      model = getModel('anthropic', id as Parameters<typeof getModel>[1]) as Model<any>
    } catch {
      model = undefined
    }
    if (!model) {
      const template = getModel('anthropic', 'claude-opus-4-5')
      model = { ...template, id, name: id }
    }
    return { model, provider: 'anthropic', apiKey: process.env.ANTHROPIC_API_KEY!, label: `anthropic ${id}` }
  }

  throw new MissingApiKeyError()
}
