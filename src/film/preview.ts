import { particleReport } from './particles'
import { chromium, type Browser, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { FramePlan, previewBatch, type PreviewEdit } from '../compile/preview'
import { digest } from '../project/exchange'
import type * as PreviewBrowser from './preview-browser'

declare global {
  interface Window {
    svgPreview: typeof PreviewBrowser
  }
}
type Frame = ReturnType<FramePlan['resolve']>
export type Mode = 'draft' | 'final' | 'verify'

function dirty(previous: Frame | undefined, next: Frame) {
  if (
    !previous ||
    previous.state.shotIndex !== next.state.shotIndex ||
    previous.state.frame !== next.state.frame ||
    !next.art ||
    JSON.stringify(previous.pose.camera) !== JSON.stringify(next.pose.camera)
  )
    return null
  const ids = new Set<string>()
  const a = previous.pose.samples,
    b = next.pose.samples
  if (a.length !== b.length) return null
  for (let i = 0; i < a.length; i++) {
    if (a[i]!.target !== b[i]!.target) return null
    if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) ids.add(b[i]!.target)
  }
  for (const p of [previous.pose.paint, next.pose.paint])
    if (p) ids.add(p.target)
  return next.art.affected([...ids])
}

// A session is scoped to one immutable film and one viewport. A fresh session
// owns a separate browser context, font environment, DOM and PNG cache.
export class FilmPreviewSession {
  private draft?: Page
  private previous?: Frame
  private cache = new Map<string, Buffer>()
  private byteCount = 0
  private busy = false
  private disabled = false
  private closed = false
  private constructor(
    private readonly plan: FramePlan,
    private readonly browser: Browser,
    private readonly bundle: string,
    private readonly width: number,
    private readonly height: number,
  ) {}
  static async open(input: unknown, width = 960) {
    const plan = new FramePlan(input)
    const height = Math.round((width * plan.film.height) / plan.film.width)
    if (
      !Number.isInteger(width) ||
      width < 16 ||
      height < 1 ||
      Math.max(width, height) > 4096
    )
      throw Error('Invalid viewport')
    const built = await build({
      entryPoints: [
        fileURLToPath(new URL('./preview-browser.ts', import.meta.url)),
      ],
      bundle: true,
      format: 'iife',
      globalName: 'svgPreview',
      platform: 'browser',
      write: false,
    })
    const browser = await chromium.launch({
      headless: true,
      args: ['--disable-partial-raster'],
    })
    return new FilmPreviewSession(
      plan,
      browser,
      built.outputFiles[0]!.text,
      width,
      height,
    )
  }
  get stats() {
    return {
      renderer: this.browser.version(),
      width: this.width,
      height: this.height,
      cacheBytes: this.byteCount,
      entries: this.cache.size,
      disabled: this.disabled,
    }
  }
  private async page(film: Frame['film'], preview = true) {
    const page = await this.browser.newPage({
      viewport: { width: this.width, height: this.height },
      deviceScaleFactor: 1,
      offline: true,
      serviceWorkers: 'block',
    })
    try {
      await page.setContent(
        '<body style="margin:0"><div id="stage" style="width:100vw;height:100vh"></div></body>',
      )
      await page.addScriptTag({ content: this.bundle })
      await page.evaluate(
        ({ film, preview }) => window.svgPreview.mount(film, preview),
        { film, preview },
      )
      return page
    } catch (e) {
      await page.close()
      throw e
    }
  }
  private remember(key: string, bytes: Buffer) {
    if (bytes.length > 16 * 1024 * 1024) return
    const old = this.cache.get(key)
    if (old) {
      this.byteCount -= old.length
      this.cache.delete(key)
    }
    while (
      this.cache.size >= 12 ||
      this.byteCount + bytes.length > 16 * 1024 * 1024
    ) {
      const first = this.cache.keys().next().value!
      this.byteCount -= this.cache.get(first)!.length
      this.cache.delete(first)
    }
    this.cache.set(key, Buffer.from(bytes))
    this.byteCount += bytes.length
  }
  private async clean(next: Frame, preview = true) {
    const page = await this.page(next.film, preview)
    try {
      await page.evaluate(
        (seconds) => window.svgPreview.present({ seconds, ids: null }),
        next.state.frame / next.film.fps,
      )
      return await page.screenshot()
    } finally {
      await page.close()
    }
  }
  private async reset() {
    this.cache.clear()
    this.byteCount = 0
    this.previous = undefined
    const page = this.draft
    this.draft = undefined
    await page?.close().catch(() => {})
  }
  async close() {
    this.closed = true
    await this.reset()
    await this.browser.close()
  }
  async render(frame: number, edit: PreviewEdit = null, mode: Mode = 'draft') {
    if (this.closed || this.busy) throw Error('Preview session closed or busy')
    if (!['draft', 'final', 'verify'].includes(mode))
      throw Error('Unknown preview mode')
    this.busy = true
    const start = performance.now()
    try {
      const next = this.plan.resolve(frame, edit)
      const key = digest(
        JSON.stringify([
          this.width,
          this.height,
          this.browser.version(),
          next.key,
        ]),
      )
      const plan = next.film.shots[next.state.shotIndex]!.particles
      const quality = mode === 'final' ? 'final' : 'preview'
      const finish = (bytes: Buffer, source: string) => ({
        bytes,
        source,
        ...(plan && { particles: particleReport(plan, quality) }),
        frame,
        sha256: digest(bytes),
        ms: performance.now() - start,
        ...this.stats,
      })
      if (mode === 'final' || !next.art || this.disabled)
        return {
          ...finish(await this.clean(next, mode !== 'final'), 'clean'),
          bounds: null,
        }
      const cached = this.cache.get(key)
      let bytes: Buffer
      let bounds: Awaited<ReturnType<typeof PreviewBrowser.present>> = null
      if (cached) {
        this.cache.delete(key)
        this.cache.set(key, cached)
        bytes = Buffer.from(cached)
      } else {
        try {
          this.draft ??= await this.page(this.plan.film)
          bounds = await this.draft.evaluate(
            (request) => window.svgPreview.present(request),
            {
              seconds: frame / next.film.fps,
              pose: next.pose,
              ids: dirty(this.previous, next),
            },
          )
          bytes = await this.draft.screenshot()
          this.previous = next
        } catch (error) {
          await this.reset()
          if (mode === 'verify') throw error
          return {
            ...finish(await this.clean(next), 'clean-retry'),
            bounds: null,
            reason: String(error),
          }
        }
      }
      const draft = finish(bytes, cached ? 'cache' : 'retained')
      if (mode === 'verify') {
        const t = performance.now()
        const reference = await this.clean(next)
        if (!bytes.equals(reference)) {
          this.disabled = true
          await this.reset()
          throw Error(
            'Draft differs from clean PNG at frame ' +
              frame +
              '. Cache disabled.',
          )
        }
        if (!cached) this.remember(key, bytes)
        return {
          ...draft,
          ...this.stats,
          bounds,
          cleanMs: performance.now() - t,
        }
      }
      if (!cached) this.remember(key, bytes)
      return { ...draft, ...this.stats, bounds }
    } finally {
      this.busy = false
    }
  }
}

// Batches always compare alternatives to the same input revision. Stream
// results so the CLI never has to retain an entire PNG sequence in memory.
export async function* previewFrames(film: unknown, input: unknown) {
  const batch = previewBatch.parse(input)
  const session = await FilmPreviewSession.open(film, batch.width)
  try {
    for (const { frame, edit, mode } of batch.requests)
      yield await session.render(frame, edit, mode)
  } finally {
    await session.close()
  }
}
