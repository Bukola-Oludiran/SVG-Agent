import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { serialize, deserialize } from 'node:v8'
import { inspectSvg } from '../project/exchange'
import type { RasterizeOptions } from './rasterize'

const worker = fileURLToPath(new URL('./preview-worker.cjs', import.meta.url))
type Cause = 'timeout' | 'abort' | 'exit' | 'worker' | 'invalid' | 'limit'
export class PreviewFailure extends Error {
  constructor(
    readonly code: Cause,
    message: string,
  ) {
    super('Preview ' + code + ': ' + message)
  }
}
interface Output {
  width: number
  height: number
  adjusted: number
  bytes: Buffer
  peakKiB: number
}
export type RenderInput = RasterizeOptions & {
  project?: boolean
  raw?: boolean
}
function attempt(
  svg: string,
  options: RenderInput,
  chromium: boolean,
  entry = worker,
  timeout = 8000,
): Output {
  const input = serialize({
    svg,
    width: options.width ?? 512,
    background: options.background,
    fonts: {
      ...options.fonts,
      loadSystemFonts:
        (options.fonts?.loadSystemFonts ?? true) &&
        /<(?:[\w-]+:)?text[\s>]/.test(svg),
    },
    raw: options.raw,
    project: options.project,
    chromium,
  })
  const child = spawnSync(
    process.execPath,
    ['--max-old-space-size=256', entry],
    {
      input,
      timeout: chromium ? 15000 : timeout,
      killSignal: 'SIGKILL',
      maxBuffer: 72 * 1024 * 1024,
    },
  )
  if (child.error) {
    const code = (child.error as NodeJS.ErrnoException).code
    throw new PreviewFailure(
      code === 'ETIMEDOUT' ? 'timeout' : 'worker',
      code || 'launch failed',
    )
  }
  if (child.signal)
    throw new PreviewFailure(
      child.signal === 'SIGABRT' ? 'abort' : 'exit',
      child.signal,
    )
  if (child.status !== 0) {
    const message = child.stderr.toString().trim().slice(0, 512)
    throw new PreviewFailure(
      message.includes('raster limit')
        ? 'limit'
        : child.status === 1
          ? 'invalid'
          : 'exit',
      message || 'status ' + child.status,
    )
  }
  try {
    const result: Output = deserialize(child.stdout)
    if (!(result.width > 0 && result.height > 0 && result.bytes?.length))
      throw Error()
    return result
  } catch {
    throw new PreviewFailure('worker', 'invalid renderer response')
  }
}

// The regression runner substitutes a deliberately failing process. Worker
// selection is outside the request and never comes from artwork or tool flags.
export function createRenderer(nativeWorker = worker, timeout = 8000) {
  return function render(svg: string, options: RenderInput = {}) {
    const width = options.width ?? 512
    if (
      !Number.isInteger(width) ||
      width < 1 ||
      width > 4096 ||
      Buffer.byteLength(svg) > 16 * 1024 * 1024
    )
      throw new PreviewFailure('limit', 'Preview exceeds the raster limit')
    const started = performance.now()
    try {
      return {
        ...attempt(svg, options, false, nativeWorker, timeout),
        renderer: 'resvg' as const,
        elapsedMs: performance.now() - started,
      }
    } catch (error) {
      // Never mix native and browser pixels in an edit comparison.
      if (
        !(error instanceof PreviewFailure) ||
        ['limit', 'invalid', 'worker'].includes(error.code)
      )
        throw error
      if (options.raw)
        throw new PreviewFailure(
          error.code,
          'Measurement unavailable. ' + error.message,
        )
      try {
        inspectSvg(svg)
        return {
          ...attempt(svg, options, true),
          renderer: 'chromium' as const,
          fallback: error.message,
          elapsedMs: performance.now() - started,
        }
      } catch (fallback) {
        throw new PreviewFailure(
          error.code,
          error.message +
            '; fallback unavailable: ' +
            String(fallback).slice(0, 512),
        )
      }
    }
  }
}
export const renderIsolated = createRenderer()
