import { Resvg } from '@resvg/resvg-js'
import { join } from 'node:path'
import { mkdirSync, readFileSync } from 'node:fs'
import { digest } from '../../src/project/exchange'
import { atomic, readJson } from '../../src/film/delivery/package'
import { frameBytes, validateFrames, type Frame } from './resume.mjs'
import type { Delivery } from '../../src/film/delivery/plan'

export function thumbnail(bytes: Buffer, w: number, h: number) {
  const width = Math.min(240, w),
    height = Math.round((width * h) / w)
  return new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}"><image width="100%" height="100%" xlink:href="data:image/png;base64,${bytes.toString('base64')}"/></svg>`,
    { font: { loadSystemFonts: false } },
  )
    .render()
    .asPng()
}

export function sheets(
  d: Delivery,
  cache: string,
  out: string,
  count = 62,
  resize = thumbnail,
) {
  if (!Number.isInteger(count) || count < 1 || count > 5000)
    throw Error('Invalid sheet count')
  const index = readJson(join(cache, d.revision + '.json'))
  if (index.revision !== d.revision) throw Error('Wrong revision')
  const frames: Frame[] = index.frames
  validateFrames(frames, d.length)
  mkdirSync(out, { recursive: true })
  const n = Math.min(count, frames.length)
  const chosen = Array.from(
    { length: n },
    (_, i) =>
      frames[Math.round((i * (frames.length - 1)) / Math.max(1, n - 1))]!,
  )
  const cards: string[] = []
  let retries = 0,
    reused = 0,
    peak = 0
  for (let k = 0; k < n; k += 12) {
    const batch = chosen.slice(k, k + 12)
    for (let attempt = 0; ; attempt++) {
      try {
        for (const f of batch) {
          const path = join(out, f.hash + '.png')
          try {
            if (
              digest(readFileSync(path)) ===
              readFileSync(path + '.sha256', 'utf8')
            ) {
              reused++
              continue
            }
          } catch {
            /* missing or partial thumbnail */
          }
          const small = resize(
            frameBytes(cache, f),
            d.film.width,
            d.film.height,
          )
          atomic(path, small)
          atomic(path + '.sha256', digest(small))
          peak = Math.max(peak, process.memoryUsage().rss)
        }
        break
      } catch (error) {
        if (attempt) throw error
        retries++
      }
    }
    for (const f of batch)
      cards.push(
        `<figure><img loading="lazy" src="${f.hash}.png" alt="Frame ${f.frame}"><figcaption>${f.frame} · ${(f.frame / d.film.fps).toFixed(2)}s</figcaption></figure>`,
      )
  }
  const report = {
    count: n,
    batches: Math.ceil(n / 12),
    retries,
    reused,
    rssBytes: peak || process.memoryUsage().rss,
    processPeakBytes: process.resourceUsage().maxRSS * 1024,
    revision: d.revision,
  }
  atomic(
    join(out, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Frame index</title><style>body{margin:4vw;background:#10172a;color:#edf5ff;font:14px system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:24px 14px}img{width:100%;border-radius:6px}figure{margin:0}figcaption{padding-top:6px;color:#a8bdce}</style><h1>Frame index</h1><main>${cards.join('')}</main>`,
  )
  atomic(join(out, 'report.json'), JSON.stringify(report, null, 2))
  return report
}
