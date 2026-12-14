import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import type { CaptureFilm } from '../../src/project/direction'
import type * as Preview from '../../src/film/preview-browser'
declare global {
  interface Window {
    svgPreview: typeof Preview
  }
}

export async function openRenderer(width = 800) {
  const bundle = await build({
    entryPoints: [
      fileURLToPath(
        new URL('../../src/film/preview-browser.ts', import.meta.url),
      ),
    ],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'svgPreview',
    platform: 'browser',
  })
  const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
  const capture: CaptureFilm = async (film, requests) => {
    const height = Math.round((width * film.height) / film.width)
    if (height < 1 || height > 4096) throw Error('Invalid viewport')
    const page = await browser.newPage({
      viewport: { width, height },
      offline: true,
      serviceWorkers: 'block',
      deviceScaleFactor: 1,
    })
    try {
      await page.setContent(
        '<body style="margin:0"><div id="stage" style="width:100vw;height:100vh"></div></body>',
      )
      await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
      await page.evaluate((f) => window.svgPreview.mount(f, false), {
        ...film,
        audio: undefined,
      })
      const images: Buffer[] = []
      for (const req of requests) {
        await page.evaluate(
          async ({ seconds, target }) => {
            document.querySelector('body>aside')?.remove()
            await window.svgPreview.present({ seconds, ids: null })
            if (!target) return
            const el = Array.from(document.querySelectorAll('svg'))
              .find((s) => getComputedStyle(s).visibility === 'visible')
              ?.getElementById(target)
            if (!el) throw Error('Missing thumbnail subject')
            const r = el.getBoundingClientRect()
            const ring = document.createElement('aside')
            Object.assign(ring.style, {
              position: 'fixed',
              left: r.x - 7 + 'px',
              top: r.y - 7 + 'px',
              width: r.width + 14 + 'px',
              height: r.height + 14 + 'px',
              boxShadow: '0 0 0 2px white,0 0 0 4px #008478',
              borderRadius: '8px',
            })
            document.body.append(ring)
          },
          { seconds: req.frame / film.fps, target: req.target },
        )
        images.push(await page.screenshot())
      }
      return images
    } finally {
      await page.close()
    }
  }
  return { capture, version: browser.version(), close: () => browser.close() }
}
