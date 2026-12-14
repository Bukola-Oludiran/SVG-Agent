import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import type { SubjectFrame } from '../src/film/camera'
import type { FilmProject } from '../src/film/core'

export async function measure(
  film: FilmProject,
  shot: string,
  targets: string[],
): Promise<SubjectFrame[]> {
  const bundle = await build({
    entryPoints: [
      fileURLToPath(new URL('../src/film/camera-browser.ts', import.meta.url)),
    ],
    bundle: true,
    format: 'iife',
    globalName: 'framing',
    platform: 'browser',
    write: false,
  })
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: film.width, height: film.height },
    })
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
    return await page.evaluate(
      ({ film, shot, targets }) =>
        (window as any).framing.measureSubjects(film, shot, targets),
      { film, shot, targets },
    )
  } finally {
    await browser.close()
  }
}
