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
    // Custom OpenAI-compatible (e.g. NVIDIA integrate). pi-ai won't know these ids,
    // so we hand-build the Model; the openai-completions client resolves the key from
    // AuthStorage by provider.
    const model: Model<any> = {
      id: backend.model,
      name: backend.model,
      api: backend.api,
      provider: backend.provider,
      baseUrl: backend.baseUrl,
      reasoning: false,
      input: backend.vision ? ['text', 'image'] : ['text'],
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 128_000,
      maxTokens: 8192,
    }
    return { model, provider: backend.provider, apiKey: backend.apiKey, label: `pi (${backend.provider}) ${backend.model}` }
  }

  if (backend.kind === 'anthropic') {
    // Use a known Anthropic model as a correct wire-protocol template (baseUrl, headers,
    // compat, api), then override the id to the desired (possibly newer) model — robust
    // against pi-ai's model registry lagging behind the latest Opus.
    const template = getModel('anthropic', 'claude-opus-4-1')
    const id = process.env.SVG_AGENT_MODEL ?? DEFAULT_MODEL
    const model: Model<any> = { ...template, id, name: id }
    return { model, provider: 'anthropic', apiKey: process.env.ANTHROPIC_API_KEY!, label: `anthropic ${id}` }
  }

  throw new MissingApiKeyError()
}
