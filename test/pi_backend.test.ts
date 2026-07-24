import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Mock the PI SDK so we exercise the pi backend wiring deterministically (no network).
vi.mock('@earendil-works/pi-ai', () => ({ complete: vi.fn() }))

import { complete } from '@earendil-works/pi-ai'
import { z } from 'zod'
import { forceToolCall, resolveBackend, hasApiKey, activeBackend } from '../src/llm/client'

const SCHEMA = z.object({ concept: z.string() })

function assistantWithToolCall(args: unknown) {
  return {
    role: 'assistant',
    content: [{ type: 'toolCall', id: 'call_1', name: 'submit', arguments: args }],
    api: 'openai-completions',
    provider: 'nvidia',
    model: 'test',
    usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
    stopReason: 'toolUse',
    timestamp: 0,
  }
}

beforeEach(() => {
  process.env.LLM_BACKEND = 'pi'
  process.env.NVIDIA_API_KEY = 'nv-test-key'
  process.env.PI_MODEL = 'some/vision-model'
  delete process.env.ANTHROPIC_API_KEY
  vi.mocked(complete).mockReset()
})
afterEach(() => {
  delete process.env.LLM_BACKEND
  delete process.env.NVIDIA_API_KEY
  delete process.env.XAI_API_KEY
  delete process.env.PI_MODEL
  delete process.env.PI_PROVIDER
  delete process.env.PI_BASE_URL
})

describe('PI backend wiring (svg-agent)', () => {
  it('selects the pi backend from env', () => {
    const b = resolveBackend()
    expect(b.kind).toBe('pi')
    expect(hasApiKey()).toBe(true)
    expect(activeBackend()).toContain('nvidia')
  })

  it('selects Grok 4.5 defaults from an explicit xAI backend', () => {
    process.env.LLM_BACKEND = 'xai'
    process.env.XAI_API_KEY = 'xai-test-key'
    delete process.env.NVIDIA_API_KEY
    delete process.env.PI_MODEL

    const b = resolveBackend()
    expect(b).toMatchObject({
      kind: 'pi',
      provider: 'xai',
      model: 'grok-4.5',
      baseUrl: 'https://api.x.ai/v1',
    })
    expect(activeBackend()).toContain('grok-4.5')
  })

  it('forces a tool call and returns the validated object', async () => {
    vi.mocked(complete).mockResolvedValue(assistantWithToolCall({ concept: 'a crescent moon' }) as never)
    const out = await forceToolCall({
      system: 's',
      content: [{ type: 'text', text: 'go' }],
      toolName: 'submit',
      toolDescription: 'submit',
      inputSchema: {},
      validate: SCHEMA,
    })
    expect(out.concept).toBe('a crescent moon')
    const opts = vi.mocked(complete).mock.calls[0]![2] as Record<string, unknown>
    expect(opts.toolChoice).toBe('required')
  })

  it('converts an image content block to the pi image shape', async () => {
    vi.mocked(complete).mockResolvedValue(assistantWithToolCall({ concept: 'x' }) as never)
    await forceToolCall({
      system: 's',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
        { type: 'text', text: 'critique' },
      ],
      toolName: 'submit',
      toolDescription: 'd',
      inputSchema: {},
      validate: SCHEMA,
    })
    const ctx = vi.mocked(complete).mock.calls[0]![1] as { messages: { content: unknown }[] }
    const blocks = ctx.messages[0]!.content as { type: string; data?: string; mimeType?: string }[]
    expect(blocks[0]).toEqual({ type: 'image', data: 'AAAA', mimeType: 'image/png' })
    expect(blocks[1]).toEqual({ type: 'text', text: 'critique' })
  })
})
