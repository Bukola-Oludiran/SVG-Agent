// LLM client — a forced tool-call helper with TWO interchangeable backends behind one API:
//   • Anthropic SDK (default)        — model claude-opus-4-8
//   • PI SDK (@earendil-works/pi-ai) — any provider it supports, incl. OpenAI-compatible
//                                      endpoints like NVIDIA (https://integrate.api.nvidia.com/v1)
// Pick the backend with env (see resolveBackend). The deterministic core (compile, raster,
// variations) works with no key. Fails loud when nothing is configured (no fake success).
//
// Non-strict forced tool calls are used so the recursive IR schema ($ref) is accepted —
// validation/retry covers correctness.

import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { complete } from '@earendil-works/pi-ai'
import type { Api, ImageContent, Message, Model, TextContent, TSchema } from '@earendil-works/pi-ai'
import type { z } from 'zod'

export const DEFAULT_MODEL = 'claude-opus-4-8'
const DEFAULT_PI_BASE_URL = 'https://integrate.api.nvidia.com/v1'
const DEFAULT_PI_MODEL = 'meta/llama-3.2-90b-vision-instruct'

let loaded = false
function loadEnvLocal(): void {
  if (loaded) return
  loaded = true
  for (const name of ['.env.local', '.env']) {
    const path = resolve(process.cwd(), name)
    if (!existsSync(path)) continue
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && m[1] && !process.env[m[1]]) {
        process.env[m[1]] = m[2]!.replace(/^["']|["']$/g, '')
      }
    }
  }
}

// ─── backend selection ──────────────────────────────────────────────────────────
interface PiBackend {
  kind: 'pi'
  apiKey: string
  model: string
  api: Api
  provider: string
  baseUrl: string
  vision: boolean
}
type Backend = { kind: 'anthropic' } | PiBackend | { kind: 'none' }

function piKey(): string | undefined {
  return process.env.PI_API_KEY || process.env.XAI_API_KEY || process.env.NVIDIA_API_KEY || process.env.OPENAI_API_KEY || undefined
}

export function resolveBackend(): Backend {
  loadEnvLocal()
  const explicit = process.env.LLM_BACKEND?.toLowerCase()
  const wantXai = explicit === 'xai' || explicit === 'grok'
  const wantPi = explicit === 'pi' || explicit === 'nvidia' || explicit === 'openai' || wantXai
  const wantAnthropic = explicit === 'anthropic'

  if (!wantAnthropic && (wantPi || (!explicit && !process.env.ANTHROPIC_API_KEY && piKey()))) {
    const key = piKey()
    if (!key) return { kind: 'none' }
    return {
      kind: 'pi',
      apiKey: key,
      model: process.env.PI_MODEL ?? (wantXai ? 'grok-4.5' : DEFAULT_PI_MODEL),
      api: (process.env.PI_API ?? 'openai-completions') as Api,
      provider: process.env.PI_PROVIDER ?? (wantXai ? 'xai' : 'nvidia'),
      baseUrl: process.env.PI_BASE_URL ?? (wantXai ? 'https://api.x.ai/v1' : DEFAULT_PI_BASE_URL),
      vision: process.env.PI_VISION !== '0',
    }
  }
  if (process.env.ANTHROPIC_API_KEY) return { kind: 'anthropic' }
  return { kind: 'none' }
}

export function hasApiKey(): boolean {
  return resolveBackend().kind !== 'none'
}

/** True when the active backend is OpenAI-compatible (PI) — prefers a non-recursive schema. */
export function preferFlatSchema(): boolean {
  return resolveBackend().kind === 'pi'
}

/** Human-readable label of the active backend, for logging. */
export function activeBackend(): string {
  const b = resolveBackend()
  if (b.kind === 'pi') return `pi (${b.provider}) ${b.model}`
  if (b.kind === 'anthropic') return `anthropic ${DEFAULT_MODEL}`
  return 'none'
}

export class MissingApiKeyError extends Error {
  constructor() {
    super(
      'No LLM backend configured. Set ANTHROPIC_API_KEY (Anthropic), or a PI/NVIDIA/OpenAI key ' +
        '(PI_API_KEY | NVIDIA_API_KEY | OPENAI_API_KEY) with LLM_BACKEND=pi to use the PI SDK. ' +
        'Copy .env.example to .env.local. The deterministic core (compile, raster, variations) works without a key.',
    )
    this.name = 'MissingApiKeyError'
  }
}

let client: Anthropic | null = null
export function getClient(): Anthropic {
  loadEnvLocal()
  if (!process.env.ANTHROPIC_API_KEY) throw new MissingApiKeyError()
  if (!client) client = new Anthropic()
  return client
}

export interface ToolCallOptions<T> {
  system: string
  /** User content: a string, or content blocks (e.g. an image + text). */
  content: string | Anthropic.ContentBlockParam[]
  toolName: string
  toolDescription: string
  inputSchema: Record<string, unknown>
  validate: z.ZodType<T>
  model?: string
  maxRetries?: number
  effort?: 'low' | 'medium' | 'high'
  maxTokens?: number
}

/** Force a single tool call, validate with zod, retry on mismatch. Routes to the active backend. */
export async function forceToolCall<T>(opts: ToolCallOptions<T>): Promise<T> {
  const backend = resolveBackend()
  if (backend.kind === 'none') throw new MissingApiKeyError()
  return backend.kind === 'pi' ? forceToolCallPi(opts, backend) : forceToolCallAnthropic(opts)
}

// ─── Anthropic backend ────────────────────────────────────────────────────────────
async function forceToolCallAnthropic<T>(opts: ToolCallOptions<T>): Promise<T> {
  const anthropic = getClient()
  const model = opts.model ?? DEFAULT_MODEL
  const maxRetries = opts.maxRetries ?? 2

  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: typeof opts.content === 'string' ? [{ type: 'text', text: opts.content }] : opts.content },
  ]

  let lastErr = ''
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      messages.push({
        role: 'user',
        content: `Your previous tool input failed validation: ${lastErr}. Call ${opts.toolName} again with corrected input.`,
      })
    }

    const res = await createWithEffortFallback(anthropic, {
      model,
      max_tokens: opts.maxTokens ?? 16000,
      // Ephemeral cache breakpoint on the (single, static) system block. Tools render BEFORE
      // system, so this caches the whole static prefix — recursive IR schema + system prompt,
      // ~27k tokens re-sent on every compose/critique call — at ~0.1× read price after the
      // first write. Anthropic path only; the pi path has no cache_control.
      system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
      messages,
      tools: [{ name: opts.toolName, description: opts.toolDescription, input_schema: unwrapRootRef(opts.inputSchema) as Anthropic.Tool.InputSchema }],
      tool_choice: { type: 'tool', name: opts.toolName },
      effort: opts.effort ?? 'high',
    })

    const block = res.content.find((b) => b.type === 'tool_use')
    if (!block || block.type !== 'tool_use') {
      lastErr = 'no tool_use block returned'
      messages.push({ role: 'assistant', content: res.content })
      continue
    }

    const parsed = opts.validate.safeParse(block.input)
    if (parsed.success) return parsed.data

    lastErr = parsed.error.issues
      .map((i) => `${i.path.join('.') || '<root>'}: ${i.message}`)
      .slice(0, 12)
      .join('; ')
    messages.push({ role: 'assistant', content: res.content })
    messages.push({
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: block.id, content: `invalid: ${lastErr}`, is_error: true }],
    })
  }

  throw new Error(`${opts.toolName} did not produce valid output after ${maxRetries + 1} attempts: ${lastErr}`)
}

interface CreateArgs {
  model: string
  max_tokens: number
  system: Anthropic.TextBlockParam[]
  messages: Anthropic.MessageParam[]
  tools: Anthropic.Tool[]
  tool_choice: Anthropic.ToolChoice
  effort: 'low' | 'medium' | 'high'
}

/** Send with `output_config.effort`; on a 400 that blames it, retry without. */
async function createWithEffortFallback(anthropic: Anthropic, args: CreateArgs): Promise<Anthropic.Message> {
  const { effort, ...base } = args
  try {
    return await anthropic.messages.create({ ...base, output_config: { effort } } as Anthropic.MessageCreateParamsNonStreaming)
  } catch (e) {
    const msg = (e as Error).message ?? ''
    if (e instanceof Anthropic.BadRequestError && /effort|output_config/i.test(msg)) {
      return await anthropic.messages.create(base)
    }
    throw e
  }
}

/**
 * Inline a root `$ref` so the schema has a top-level `type` (the object's own keys) instead of being
 * a bare `{$ref, definitions}` wrapper. zod-to-json-schema's $refStrategy:'root' emits the wrapper for
 * the recursive IR schema. BOTH targets now need this:
 *   - Anthropic's tool `input_schema` REQUIRES a top-level `type` (it once accepted a $ref root; the API
 *     tightened — a raw $ref root now 400s with "input_schema.type: Field required").
 *   - OpenAI-compatible (PI/NVIDIA/minimax) function-calling wants a plain object root too, else the
 *     model returns prose instead of a tool call.
 * Nested `#/definitions` refs are KEPT (the recursive Shape still refs itself) — both APIs accept refs
 * in nested positions; only a ref-only ROOT is the problem. A schema that already has a top-level type
 * (no root $ref, e.g. the flat schema) is returned unchanged.
 */
export function unwrapRootRef(schema: Record<string, unknown>): Record<string, unknown> {
  const ref = schema['$ref']
  if (typeof ref !== 'string') return schema
  const defs = (schema['definitions'] ?? schema['$defs'] ?? {}) as Record<string, unknown>
  const name = ref.split('/').pop()
  const root = name ? (defs[name] as Record<string, unknown> | undefined) : undefined
  if (!root) return schema
  const stillRefs = JSON.stringify(root).includes('#/definitions') || JSON.stringify(root).includes('#/$defs')
  return stillRefs ? { ...root, definitions: defs } : { ...root }
}

// Retry on rate limits AND transient stream/connection hiccups (free gateways drop streams,
// especially with big schemas + thinking models like Kimi).
const RATE_LIMIT_RE =
  /\b429\b|rate.?limit|too many requests|quota|stream ended|finish_reason|ECONNRESET|socket hang up|aborted|timeout|ETIMEDOUT|EPIPE|network|503|502|504/i
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Call complete(), backing off on rate-limit + transient stream/connection errors. */
async function completeRateAware(
  ...args: Parameters<typeof complete>
): Promise<Awaited<ReturnType<typeof complete>>> {
  const delays = [3000, 8000, 18000, 30000]
  for (let i = 0; ; i++) {
    try {
      const res = await complete(...args)
      if (res.stopReason === 'error' && RATE_LIMIT_RE.test(res.errorMessage ?? '') && i < delays.length) {
        await sleep(delays[i]!)
        continue
      }
      return res
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (RATE_LIMIT_RE.test(msg) && i < delays.length) {
        await sleep(delays[i]!)
        continue
      }
      throw e
    }
  }
}

function toPiContent(content: string | Anthropic.ContentBlockParam[]): string | (TextContent | ImageContent)[] {
  if (typeof content === 'string') return content
  return content.map((b): TextContent | ImageContent => {
    if (b.type === 'text') return { type: 'text', text: b.text }
    if (b.type === 'image' && b.source.type === 'base64') return { type: 'image', data: b.source.data, mimeType: b.source.media_type }
    throw new Error(`unsupported content block for the PI backend: ${b.type}`)
  })
}

function stripImages(content: string | Anthropic.ContentBlockParam[]): string | Anthropic.ContentBlockParam[] {
  return typeof content === 'string' ? content : content.filter((b) => b.type !== 'image')
}

async function forceToolCallPi<T>(opts: ToolCallOptions<T>, cfg: PiBackend): Promise<T> {
  // GLM (z.ai) honors `max_tokens`, NOT OpenAI's newer `max_completion_tokens` (it silently
  // ignores the latter — pi-ai's zai auto-detect sends it, so without the compat override the
  // maxTokens cap never reaches GLM). `reasoning: true` makes pi-ai send an explicit `thinking`
  // param on the zai path: disabled by default (GLM 5.x otherwise thinks unbounded; measured
  // 24.7s → 6.0s per call), re-enabled with PI_THINKING=1 (A/B pending before the default is final).
  const zai = cfg.provider === 'zai'
  const thinking = zai && process.env.PI_THINKING === '1'
  const model: Model<Api> = {
    id: cfg.model,
    name: cfg.model,
    api: cfg.api,
    provider: cfg.provider,
    baseUrl: cfg.baseUrl,
    reasoning: zai,
    input: cfg.vision ? ['text', 'image'] : ['text'],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128_000,
    maxTokens: 8192,
    ...(zai ? { compat: { maxTokensField: 'max_tokens' as const } } : {}),
  }
  const tools = [{ name: opts.toolName, description: opts.toolDescription, parameters: unwrapRootRef(opts.inputSchema) as unknown as TSchema }]
  const messages: Message[] = [
    { role: 'user', content: toPiContent(cfg.vision ? opts.content : stripImages(opts.content)), timestamp: Date.now() },
  ]
  const maxRetries = opts.maxRetries ?? 2
  let lastErr = ''

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await completeRateAware(
      model,
      { systemPrompt: opts.system, messages, tools },
      {
        apiKey: cfg.apiKey,
        maxTokens: opts.maxTokens ?? 8192,
        temperature: 0,
        toolChoice: 'required',
        // zai only: a truthy reasoningEffort flips pi-ai's `thinking` param to enabled.
        ...(thinking ? { reasoningEffort: opts.effort ?? 'high' } : {}),
      },
    )
    if (res.stopReason === 'error') throw new Error(`PI backend error: ${res.errorMessage ?? 'unknown'}`)
    const call = res.content.find((c) => c.type === 'toolCall')
    if (call && call.type === 'toolCall') {
      const parsed = opts.validate.safeParse(call.arguments)
      if (parsed.success) return parsed.data
      lastErr = parsed.error.issues.map((i) => `${i.path.join('.') || '<root>'}: ${i.message}`).slice(0, 12).join('; ')
      messages.push(res)
      messages.push({
        role: 'toolResult',
        toolCallId: call.id,
        toolName: call.name,
        content: [{ type: 'text', text: `Validation failed: ${lastErr}. Call ${opts.toolName} again with corrected arguments.` }],
        isError: true,
        timestamp: Date.now(),
      })
    } else {
      lastErr = 'model did not call the tool'
      messages.push(res)
      messages.push({ role: 'user', content: `You must call the ${opts.toolName} tool.`, timestamp: Date.now() })
    }
  }
  throw new Error(`${opts.toolName} did not produce valid output after ${maxRetries + 1} attempts (PI backend, ${cfg.model}): ${lastErr}`)
}
