import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { release } from 'node:os'
import type { FilmController, createFilm } from '../../src/film/player'
import { digest } from '../../src/project/exchange'
import type { Delivery } from '../../src/film/delivery/plan'

declare global {
  interface Window {
    delivery: { createFilm: typeof createFilm }
    player44: FilmController
  }
}
export async function playerBundle() {
  const bundle = await build({
    entryPoints: [
      fileURLToPath(new URL('../../src/film/player.ts', import.meta.url)),
    ],
    platform: 'browser',
    bundle: true,
    format: 'iife',
    globalName: 'delivery',
    minify: true,
    write: false,
  })
  return bundle.outputFiles[0]!.text
}

export async function openRenderer(d: Pick<Delivery, 'film'> & { manifest: Pick<Delivery['manifest'], 'transitions'> }) {
  const bundle = await playerBundle()
  const server = await chromium.launchServer({
    headless: true,
    args: ['--disable-partial-raster', '--disable-gpu'],
  })
  const browser = await chromium.connect(server.wsEndpoint())
  const environment = {
    browser: browser.version(),
    platform: process.platform,
    release: release(),
    arch: process.arch,
    node: process.version,
    chromium: digest(readFileSync(chromium.executablePath())),
  }
  const engine = digest(
    bundle +
      readFileSync(new URL(import.meta.url), 'utf8') +
      readFileSync(new URL('./resume.mts', import.meta.url), 'utf8'),
  )
  let browserPeak = 0
  function memory() {
    // Sum resident memory of the entire browser process tree, including its renderers.
    const rows = execFileSync('ps', ['-axo', 'pid=,ppid=,rss='], {
      encoding: 'utf8',
    })
      .trim()
      .split('\n')
      .map((row) => row.trim().split(/\s+/).map(Number))
    const ids = new Set([server.process().pid!])
    for (let n = 0; n !== ids.size;) {
      n = ids.size
      for (const [id, parent] of rows) if (ids.has(parent!)) ids.add(id!)
    }
    browserPeak = Math.max(
      browserPeak,
      rows.reduce((sum, [id, , rss]) => (ids.has(id!) ? sum + rss! : sum), 0) *
        1024,
    )
    return { browserPeak, hostPeak: process.resourceUsage().maxRSS * 1024 }
  }
  const timer = setInterval(memory, 1000)
  async function mount() {
    const page = await browser.newPage({
      viewport: { width: d.film.width, height: d.film.height },
      deviceScaleFactor: 1,
      offline: true,
      serviceWorkers: 'block',
    })
    try {
      await page.setContent(
        '<body style="margin:0"><div style="width:100vw;height:100vh"></div></body>',
      )
      await page.addScriptTag({ content: bundle })
      await page.evaluate(
        async ({ film, transitions }) => {
          window.player44 = await window.delivery.createFilm(
            document.querySelector('div')!,
            film,
            {
              transitions,
              particleQuality: 'final',
              observeVisibility: false,
              respectReducedMotion: false,
            },
          )
          if (window.player44.transitionFallback)
            throw Error('Transition fallback')
        },
        { film: d.film, transitions: d.manifest.transitions },
      )
      const session = await page.context().newCDPSession(page)
      async function seek(frame: number) {
        await page.evaluate(async (time) => {
          const p = window.player44
          await p.seek(time)
          if (p.diagnostics.length) throw Error(JSON.stringify(p.diagnostics))
        }, frame / d.film.fps)
      }
      async function capture(frame: number) {
        await seek(frame)
        // Match film capture --fresh-svg. A cached paint record can change
        // edge pixels depending on which frames ran before a checkpoint.
        await page.evaluate(() => {
          for (const svg of Array.from(document.querySelectorAll('body > div svg'))) {
            if (svg.parentElement?.closest('svg')) continue
            const parent = svg.parentNode!, next = svg.nextSibling
            svg.remove()
            parent.insertBefore(svg, next)
          }
        })
        const { data } = await session.send('Page.captureScreenshot', {
          format: 'png',
          optimizeForSpeed: true,
        })
        return Buffer.from(data, 'base64')
      }
      return { seek, capture, close: () => page.close() }
    } catch (e) {
      await page.close()
      throw e
    }
  }
  return {
    environment,
    engine,
    memory,
    mount,
    close: async () => {
      clearInterval(timer)
      await server.close()
    },
  }
}
export type Renderer = Awaited<ReturnType<typeof openRenderer>>
