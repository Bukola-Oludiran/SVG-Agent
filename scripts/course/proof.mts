import { createHash } from 'node:crypto'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from '@playwright/test'
import type { Course } from '../../src/film/course/plan'
import type { compileCourse } from '../../src/film/course/compiler'
import type { FilmController } from '../../src/film/player'
import type * as Api from './probe'
type Output = ReturnType<typeof compileCourse>
declare global {
  interface Window {
    qa: typeof Api
    controller: FilmController
    take: Output
    course: Course
  }
}
const hash = (v: Buffer) => createHash('sha256').update(v).digest('hex')

export function selected(p: Course, result: Output) {
  const set = new Set([0, result.rows.length - 1])
  for (const s of p.shots) {
    set.add(s.frame)
    if (s.frame) set.add(s.frame - 1)
  }
  for (const e of result.report.events) {
    for (const f of [
      e.off - 3,
      e.off,
      e.off + 1,
      e.apex,
      e.land - 2,
      e.land - 1,
      e.land,
      e.land + 1,
      e.land + 3,
      e.land + 6,
    ])
      set.add(f)
  }
  for (const b of p.beats)
    if (b.kind === 'run') {
      const r = result.rows.filter((r) => r.beat === b.id)
      for (const phase of ['drive', 'extended', 'catch', 'gathered']) {
        const a = r.filter((k) => k.phase === phase)
        if (a.length) set.add(a[Math.floor(a.length / 2)]!.frame)
      }
    }
  return [...set].sort((a, b) => a - b)
}

export async function proof(p: Course, take: Output, out: string) {
  const js = (
    await build({
      entryPoints: [fileURLToPath(new URL('./probe.ts', import.meta.url))],
      platform: 'browser',
      format: 'iife',
      globalName: 'qa',
      bundle: true,
      minify: true,
      write: false,
    })
  ).outputFiles[0]!.text
  const dir = join(out, 'frames')
  await mkdir(dir)
  const browser = await chromium.launch({
    args: ['--disable-partial-raster', '--disable-gpu'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: p.width, height: p.height },
    })
    await page.route('**/*', (r) => r.abort())
    await page.setContent(
      '<style>*{margin:0}main{width:100vw;height:100vh}</style><main></main>',
    )
    await page.addScriptTag({ content: 'window.__name=f=>f;' + js })
    await page.evaluate(
      async ([take, p]) => {
        window.take = take
        window.course = p
        window.controller = await window.qa.createFilm(
          document.querySelector('main')!,
          take.film,
          {
            maxScenes: 1,
            observeVisibility: false,
            respectReducedMotion: false,
          },
        )
      },
      [take, p] as const,
    )
    async function seek(i: number) {
      return page.evaluate(async (f) => {
        const { controller, qa, course, take } = window
        await controller.seek(f / course.fps)
        if (
          Math.abs(controller.time * course.fps - f) > 0.001 ||
          controller.diagnostics.length
        )
          throw Error(
            'Seek failed at ' + f + JSON.stringify(controller.diagnostics),
          )
        const box = document.querySelector('main')!
        // Same clean paint as film render --fresh-svg.
        for (const svg of box.querySelectorAll('svg')) {
          if (svg.parentElement?.closest('svg')) continue
          const parent = svg.parentNode!,
            next = svg.nextSibling
          svg.remove()
          parent.insertBefore(svg, next)
        }
        return qa.probe(box, take.film, course, take.rows[f]!, take.cameras[f]!)
      }, i)
    }
    const contacts: Awaited<ReturnType<typeof seek>> = []
    const review = selected(p, take)
    const images: Record<number, string> = {}
    const pixels: { frame: number; changed: number; total: number }[] = []
    const fails: string[] = []
    for (const row of take.rows) {
      const f = row.frame,
        here = await seek(f)
      contacts.push(...here)
      if (!review.includes(f)) continue
      const png = await page.screenshot({
        type: 'png',
        path: join(dir, String(f).padStart(4, '0') + '.png'),
      })
      images[f] = hash(png)
      if (!take.report.events.some((e) => e.land === f)) continue
      const toe = here.find((k) => k.foot === 'fore')!
      // A/B the actual final pixels with just the arriving pad removed.
      await page.evaluate((f) => {
        window.qa
          .active(document.querySelector('main')!, f)
          .querySelector<SVGGElement>('[data-pad="fore"]')!.style.visibility =
          'hidden'
      }, f)
      const minus = await page.screenshot({ type: 'png' })
      const count = await page.evaluate(
        async ({ f, x, y, a, b }) => {
          window.qa
            .active(document.querySelector('main')!, f)
            .querySelector<SVGGElement>('[data-pad="fore"]')!
            .style.removeProperty('visibility')
          const data = async (src: string) => {
            const img = new Image()
            img.src = 'data:image/png;base64,' + src
            await img.decode()
            const c = document.createElement('canvas')
            c.width = c.height = 11
            const g = c.getContext('2d')!
            g.drawImage(img, 5 - Math.floor(x), 5 - Math.floor(y))
            return g.getImageData(0, 0, 11, 11).data
          }
          const u = await data(a),
            v = await data(b)
          let changed = 0
          for (let i = 0; i < u.length; i += 4)
            if (
              Math.max(
                ...[0, 1, 2].map((j) => Math.abs(u[i + j]! - v[i + j]!)),
              ) >= 12
            )
              changed++
          return { frame: f, changed, total: u.length / 4 }
        },
        {
          f,
          x: toe.x,
          y: toe.y,
          a: png.toString('base64'),
          b: minus.toString('base64'),
        },
      )
      pixels.push(count)
      if (count.changed < 3)
        fails.push('Landing pad has too little visible paint at ' + f)
    }
    const reverse = []
    for (const f of review.slice().reverse()) {
      await seek(f)
      const equal = hash(await page.screenshot({ type: 'png' })) === images[f]
      reverse.push({ frame: f, equal })
      if (!equal) fails.push('Reverse seek paint differs at ' + f)
    }
    // Make a compact board of actual player captures. No scene is redrawn.
    const tiles = Math.min(4, review.length),
      w = 352,
      h = Math.round((w * p.height) / p.width)
    for (let i = 0; i < review.length; i += 24) {
      const batch = review.slice(i, i + 24)
      const board = await page.evaluate(
        async ({ w, h, tiles, frames }) => {
          const canvas = document.createElement('canvas')
          canvas.width = tiles * w
          canvas.height = Math.ceil(frames.length / tiles) * h
          const ctx = canvas.getContext('2d')!
          ctx.fillStyle = '#191826'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          for (const [i, frame] of frames.entries()) {
            const img = new Image()
            img.src = 'data:image/png;base64,' + frame.src
            await img.decode()
            const x = (i % tiles) * w,
              y = Math.floor(i / tiles) * h
            ctx.drawImage(img, x, y, w - 2, h - 2)
            ctx.fillStyle = '#191826'
            ctx.fillRect(x, y, 44, 19)
            ctx.fillStyle = 'white'
            ctx.font = '13px monospace'
            ctx.fillText(String(frame.f), x + 5, y + 14)
          }
          return canvas.toDataURL().split(',')[1]!
        },
        {
          w,
          h,
          tiles,
          frames: await Promise.all(
            batch.map(async (f) => ({
              f,
              src: await readFile(
                join(dir, String(f).padStart(4, '0') + '.png'),
                'base64',
              ),
            })),
          ),
        },
      )
      await writeFile(
        join(out, 'sheet-' + (i / 24 + 1) + '.png'),
        Buffer.from(board, 'base64'),
      )
    }
    const summary = {
      frames: take.rows.length,
      padSamples: contacts.length,
      visibleHitSamples: contacts.filter((k) => k.visible).length,
      maxScreenErrorPx: Math.max(0, ...contacts.map((k) => k.residual)),
      maxEdgeErrorPx: Math.max(0, ...contacts.map((k) => k.miss)),
      pixels,
      reverseChecks: review.length,
      fails,
    }
    await writeFile(
      join(out, 'proof.json'),
      JSON.stringify({ summary, contacts, reverse, images }, null, 2),
    )
    if (fails.length) throw Error(fails.join(', '))
    return summary
  } finally {
    await browser.close()
  }
}
