import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'
import type { FilmProject } from '../../src/film/core'
import type { FacePlan } from '../../src/characters/face-coverage'
import { mount, sampleFrame } from './trace-cli.mts'
declare global {
  interface Window {
    faceProbe: typeof import('./face-probe')
  }
}
export async function verifyFaces(
  source: FilmProject,
  film: FilmProject,
  plan: FacePlan,
) {
  const script = (
    await build({
      entryPoints: [fileURLToPath(new URL('./face-probe.ts', import.meta.url))],
      bundle: true,
      platform: 'browser',
      format: 'iife',
      globalName: 'faceProbe',
      write: false,
      minify: true,
    })
  ).outputFiles[0]!.text
  const browser = await chromium.launch({
    args: ['--disable-partial-raster', '--force-color-profile=srgb'],
  })
  const frames = []
  try {
    const pages = (await Promise.all(
      [source, film].map(async () => {
        const page = await browser.newPage({ deviceScaleFactor: 1 })
        await page.route('**/*', (route) => route.abort())
        return page
      }),
    )) as [Page, Page]
    const edited = pages[1]
    for (const [i, shot] of source.shots.entries()) {
      const list = plan.patches.filter((p) => p.shots.includes(shot.id))
      if (!list.length) continue
      const trace = {
        version: 1,
        start: 0,
        end: shot.durationFrames,
        pairs: list.map((p) => ({
          id: p.id,
          subject: { target: p.feature, point: [0, 0] },
          support: { target: p.open, point: [0, 0] },
          contacts: [[0, shot.durationFrames]],
          tolerance: 1,
        })),
      }
      await Promise.all(
        pages.map(async (page, j) => {
          const f = j ? film : source,
            s = f.shots[i]!
          await mount(
            page,
            {
              ...f,
              shots: [s],
              projects: { [s.project]: f.projects[s.project]! },
              audio: undefined,
            },
            trace,
          )
        }),
      )
      await edited.addScriptTag({ content: script })
      for (let local = 0; local < shot.durationFrames; local++) {
        const [a, b] = await Promise.all(
          pages.map((page) => sampleFrame(page, local)),
        )
        if (
          a!.measurements.some(
            (x, k) =>
              !x.subject.matrix ||
              JSON.stringify(x.subject.matrix) !==
                JSON.stringify(b!.measurements[k]!.subject.matrix),
          )
        )
          throw Error('Feature moved at ' + a!.projectFrame)
        const states = await edited.evaluate(
          (list) => window.faceProbe.pose(list),
          list,
        )
        const capture = async (page: Page) => {
          await page.evaluate(() => {
            for (const svg of Array.from(
              document.querySelectorAll('main svg'),
            )) {
              if (svg.parentElement?.closest('svg')) continue
              const parent = svg.parentNode!,
                sibling = svg.nextSibling
              svg.remove()
              parent.insertBefore(svg, sibling)
            }
          })
          return (
            await page.screenshot({ type: 'png', scale: 'css' })
          ).toString('base64')
        }
        const images = await Promise.all(pages.map(capture))
        try {
          await edited.evaluate((list) => window.faceProbe.hide(list), list)
          images.push(await capture(edited))
        } finally {
          await edited.evaluate(() => window.faceProbe.reset())
        }
        const proof = await edited.evaluate(
          (input) => window.faceProbe.compare(input),
          { images, list, states },
        )
        frames.push({ shot: shot.id, local, frame: a!.projectFrame, ...proof })
      }
      await Promise.all(
        pages.map((p) => p.evaluate(() => window.traceSession.destroy())),
      )
    }
  } finally {
    await browser.close()
  }
  return { ok: frames.length > 0 && frames.every((f) => f.ok), frames }
}
export type FaceReview = Awaited<ReturnType<typeof verifyFaces>>
