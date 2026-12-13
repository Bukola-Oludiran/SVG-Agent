import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = process.argv[2]!
if (!dir) throw Error('Supply the output directory from path-study.mts')
const bundle = await build({
  stdin: {
    contents: `
export {sanitizeSvg} from './src/motion/svg-import'
export {svgRenderer} from './src/motion/svg-player'
export {compileMotion} from './src/motion/core'
export {compilePathRig} from './src/motion/path-rig'
`,
    resolveDir: process.cwd(),
  },
  platform: 'browser',
  bundle: true,
  format: 'iife',
  globalName: 'study',
  write: false,
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.addScriptTag({
    content: 'window.__name = fn => fn;' + bundle.outputFiles[0]!.text,
  })
  const results = []
  for (const id of ['arm', 'pennant', 'whale']) {
    const project = JSON.parse(
      readFileSync(join(dir, id + '.project.json'), 'utf8'),
    )
    const report = await page.evaluate(({ asset, motion }) => {
      const api = (window as any)
        .study as typeof import('../src/motion/svg-import') &
        typeof import('../src/motion/core') &
        typeof import('../src/motion/svg-player') &
        typeof import('../src/motion/path-rig')
      const model = api.compilePathRig(asset.pathRig),
        rig = model.rig,
        clock = api.compileMotion(motion)
      document.body.innerHTML = api.sanitizeSvg(asset.source).source
      const svg = document.querySelector('svg')!
      const renderer = api.svgRenderer(svg, asset)
      const whale = !!rig.seams?.length
      const frames = clock.spec.previewDuration * 24
      const poses: string[] = []
      let maxGap = 0,
        maxTangent = 0,
        minWidth = Infinity,
        maxWidth = 0,
        maxAreaDifference = 0
      const captures: Record<string, string> = {}
      const scales = [1, 4].map((scale) => {
        const canvas = document.createElement('canvas')
        canvas.width = (whale ? 320 : rig.width) * scale
        canvas.height = 200 * scale
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        const x = whale ? 414 : 0,
          y = whale ? 875 : 0
        ctx.scale(scale, scale)
        ctx.translate(-x, -y)
        ctx.lineCap = ctx.lineJoin = 'round'
        return { canvas, ctx, x, y, scale }
      })
      for (let frame = 0; frame < frames; frame++) {
        const samples = clock.sample(frame / 24)
        renderer.render(samples)
        poses.push(svg.innerHTML)
        const pose = model.sample(samples.filter((s) => s.property === 'angle'))
        if (renderer.diagnostics.length || pose.diagnostics.length)
          throw Error(JSON.stringify(renderer.diagnostics))
        for (const s of pose.seams) {
          maxGap = Math.max(maxGap, s.gap)
          maxTangent = Math.max(maxTangent, s.tangent)
        }
        minWidth = Math.min(minWidth, ...pose.widths)
        maxWidth = Math.max(maxWidth, ...pose.widths)
        for (const [i, p] of pose.paths.entries()) {
          const node = document.getElementById(p.id)!
          if (node.getAttribute('d') !== p.d)
            throw Error('Unexpected playback ' + p.id)
          for (const [j, contour] of p.contours.entries())
            for (const [k, { p: v, i: a, o: b }] of contour.entries()) {
              if (!rig.paths[i]!.contours[j]![k]!.smooth) continue
              const u = Math.atan2(v.y - a.y, v.x - a.x),
                w = Math.atan2(b.y - v.y, b.x - v.x)
              maxTangent = Math.max(
                maxTangent,
                (Math.abs(Math.atan2(Math.sin(u - w), Math.cos(u - w))) * 180) /
                  Math.PI,
              )
            }
        }
        // Isolate the rendered curves. Decorations and background must not hide a gap.
        const areas = scales.map(({ canvas, ctx, x, y, scale }) => {
          ctx.clearRect(x, y, canvas.width / scale, 200)
          for (const path of rig.paths) {
            if (whale && !path.closed) continue
            const node = document.getElementById(path.id)!
            const shape = new Path2D(node.getAttribute('d')!)
            if (path.fill) {
              ctx.fillStyle = path.fill
              ctx.fill(shape, 'evenodd')
            }
            if (path.stroke) {
              ctx.strokeStyle = path.stroke
              ctx.lineWidth = Number(node.getAttribute('stroke-width'))
              ctx.stroke(shape)
            }
          }
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
          const alpha = (a: number, b: number) =>
            data[
              4 *
                (Math.floor((a - x) * scale) +
                  canvas.width * Math.floor((b - y) * scale)) +
                3
            ]
          for (const { a } of rig.seams ?? []) {
            const contour = pose.paths.find((p) => p.id === a.path)!
              .contours[0]!
            const start = contour[a.edge]!,
              end = contour[(a.edge + 1) % contour.length]!
            for (let j = 0; j <= 600; j++) {
              const t = j / 600,
                r = 1 - t
              const at = (k: 'x' | 'y') =>
                r ** 3 * start.p[k] +
                3 * r * r * t * start.o[k] +
                3 * r * t * t * end.i[k] +
                t ** 3 * end.p[k]
              for (const dx of [-0.5, 0, 0.5])
                if (!(alpha(at('x') + dx, at('y'))! >= 250))
                  throw Error(
                    'Open seam at ' + frame + ' scale ' + scale + ' t ' + t,
                  )
            }
          }
          for (const p of pose.paths)
            for (const hole of p.contours.slice(1)) {
              const mean = (k: 'x' | 'y') =>
                hole.reduce((n, v) => n + v.p[k], 0) / hole.length
              if (alpha(mean('x'), mean('y')) !== 0)
                throw Error('Covered cutout at ' + frame)
            }
          if ((whale ? [65, 142, 214] : [12, 36, 48]).includes(frame))
            captures[frame + '-' + scale] = canvas.toDataURL().split(',')[1]!
          let sum = 0
          for (let i = 3; i < data.length; i += 4) sum += data[i]!
          if (!sum) throw Error('Empty raster')
          return sum / (255 * scale ** 2)
        })
        maxAreaDifference = Math.max(
          maxAreaDifference,
          Math.abs(1 - areas[0]! / areas[1]!),
        )
      }
      for (let f = frames - 1; f >= 0; f--) {
        renderer.render(clock.sample(f / 24))
        if (poses[f] !== svg.innerHTML)
          throw Error('Reverse seek mismatch ' + f)
      }
      const target = whale ? 'bend' : 'lower'
      const invalid = model.sample([
        { target, property: 'angle', value: 145 },
      ]).diagnostics
      const range = whale ? [-12, 10] : [-38, 38]
      for (let angle = range[0]!; angle <= range[1]!; angle++) {
        if (
          model.sample([{ target, property: 'angle', value: angle }])
            .diagnostics.length
        )
          throw Error('Range failed at ' + angle)
      }
      return {
        frames,
        scales: [1, 4],
        reverseMatches: frames,
        range,
        maxGap: whale ? maxGap : null,
        maxTangent,
        minWidth,
        maxWidth,
        maxAreaDifference,
        invalid,
        captures,
      }
    }, project)
    const { captures, ...stats } = report
    assert.equal(stats.frames, id === 'whale' ? 384 : 72)
    assert.ok(
      stats.maxTangent < 0.001 &&
        (stats.maxGap ?? 0) <= 0.5 &&
        stats.maxAreaDifference < 0.01,
    )
    assert.ok(
      stats.invalid.some(
        (issue) =>
          issue.target ===
          { arm: 'limb', whale: 'peduncle', pennant: 'pennant' }[id],
      ),
    )
    for (const [key, png] of Object.entries(captures))
      writeFileSync(
        join(dir, id + '-' + key + '.png'),
        Buffer.from(png, 'base64'),
      )
    results.push({ id, ...stats })
    console.log(id, stats)
  }
  writeFileSync(join(dir, 'results.json'), JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
