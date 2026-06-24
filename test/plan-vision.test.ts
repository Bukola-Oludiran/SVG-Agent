// The plan stage accepts an optional reference image (sketch → logo): with one, it sends image+text
// content blocks to the planner; without one, a plain text string (byte-identical to before). Mocks the
// LLM client so we assert the CONTENT shape, not a real call.

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/llm/client', () => ({ forceToolCall: vi.fn() }))
vi.mock('../src/llm/palette', () => ({ ensureLegiblePalette: (s: unknown) => s }))

import { forceToolCall } from '../src/llm/client'
import { planBrief } from '../src/llm/plan'
import { logoMode } from '../src/modes/logo'

beforeEach(() => {
  vi.mocked(forceToolCall).mockReset()
  vi.mocked(forceToolCall).mockResolvedValue({ concept: 'stub' } as never)
})

const contentOf = () => vi.mocked(forceToolCall).mock.calls[0]![0]!.content

describe('plan vision reference', () => {
  it('no image → a plain text string (unchanged behavior)', async () => {
    await planBrief('a tropical badge', logoMode)
    expect(typeof contentOf()).toBe('string')
  })

  it('with a refImage → image + text content blocks (the sketch reaches the planner)', async () => {
    await planBrief('a tropical badge', logoMode, { base64: 'QUJD', mediaType: 'image/png' })
    const content = contentOf()
    expect(Array.isArray(content)).toBe(true)
    const blocks = content as { type: string; source?: { type: string; media_type: string; data: string } }[]
    const img = blocks.find((b) => b.type === 'image')
    expect(img?.source).toEqual({ type: 'base64', media_type: 'image/png', data: 'QUJD' })
    expect(blocks.some((b) => b.type === 'text')).toBe(true)
  })
})
