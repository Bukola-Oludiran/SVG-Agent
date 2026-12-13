import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { Resvg } from '@resvg/resvg-js'
import { chromium } from '@playwright/test'
import { cpus } from 'node:os'
import { compilePathRig } from '../src/motion/path-rig'
import { exportPathFrames } from '../src/motion/path-export'
import { pixelToNormalized } from '../src/motion/rig'
import { parseProject } from '../src/motion/core'
import type { MeshPart } from '../src/motion/types'

const dir = process.argv[2]
if (!dir) throw Error('Usage: npm run demo:paths -- <new-directory>')
const out = resolve(dir)
mkdirSync(out)
const read = (path: string) => readFileSync(path, 'utf8')
const write = (name: string, data: unknown) =>
  writeFileSync(
    join(out, name),
    typeof data === 'string' || Buffer.isBuffer(data)
      ? data
      : JSON.stringify(data, null, 2),
    { flag: 'wx' },
  )
const rig = compilePathRig(JSON.parse(read('examples/path-rig/arm.json'))).rig
const motion = JSON.parse(read('examples/path-rig/bend.json'))
const { svg, lottie } = exportPathFrames(rig, motion, 24)
const rest = svg.replace(/<animate [^>]+\/>/g, '')
const { width, height } = rig
const normalized = (p: [number, number]) =>
  pixelToNormalized(...p, width, height)
const part: MeshPart = {
  id: 'texture',
  drawOrder: 0,
  rest: [],
  indices: [],
  uv: [],
  bones: rig.bones.map((b) => ({
    ...b,
    pivot: normalized(b.pivot),
    tip: normalized(b.tip),
  })),
  texture: {
    format: 'png',
    data: new Resvg(rest).render().asPng().toString('base64'),
    width,
    height,
  },
  skin: { indices: [], weights: [], restWeights: [] },
}
// Same rest art and smoothstep weight field as the cubic control points.
const step = 4,
  columns = width / step + 1
for (let y = 0; y <= height; y += step)
  for (let x = 0; x <= width; x += step) {
    const t = Math.max(0, Math.min(1, (x - 100) / 96)),
      weight = t * t * (3 - 2 * t)
    const i = part.rest.length / 2
    part.rest.push(...normalized([x, y]))
    part.uv.push(x / width, y / height)
    part.skin.indices.push(0, 1, -1, -1)
    part.skin.weights.push(1 - weight, weight, 0, 0)
    part.skin.restWeights.push(0)
    if (x && y)
      part.indices.push(
        i - columns - 1,
        i - columns,
        i,
        i - columns - 1,
        i,
        i - 1,
      )
  }
const project = parseProject({
  version: 1,
  source: { kind: 'svg', text: rest },
  asset: { kind: 'mesh', width, height, parts: [part] },
  motion,
})
write('mesh.project.json', project)
write('arm.json', rig)
write('bend.json', motion)
write('rest.svg', rest)
write('bend.svg', svg)
write('bend.lottie.json', lottie)
const bundle = await build({
  entryPoints: ['web/path-lab.ts'],
  platform: 'browser',
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: 'es2022',
  legalComments: 'eof',
})
const html = read('web/path-lab.html')
  .replace(
    '<script id="inputs" type="application/json">',
    (match) =>
      match +
      JSON.stringify({ rig, motion, mesh: project.asset }).replaceAll(
        '<',
        '\\u003c',
      ),
  )
  .replace(
    '<script type="module" src="./path-lab.ts"></script>',
    () =>
      '<script>' +
      bundle.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
write('index.html', html)

const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 850 },
    deviceScaleFactor: 1,
  })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(join(out, 'index.html')).href)
  await page.waitForFunction(() => !!(window as any).bendLab, null, {
    timeout: 10000,
  })
  await page.screenshot({ path: join(out, 'preview.png') })
  const result = await page.evaluate(() => {
    const api = (window as any).bendLab
    const samples: number[] = [],
      poses: string[] = []
    api.zoom(true)
    for (let k = 0; k < 288; k++) {
      const t = (k % 72) / 24
      const start = performance.now()
      api.vector.render(api.source.sample(t))
      const shape = document.querySelector<SVGPathElement>('#vector path')!
      shape.getBBox()
      if (k >= 72) samples.push(performance.now() - start)
      if (k < 72) poses.push(shape.getAttribute('d')!)
    }
    for (let k = 71; k >= 0; k--) {
      api.vector.render(api.source.sample(k / 24))
      if (
        poses[k] !== document.querySelector('#vector path')!.getAttribute('d')
      )
        throw Error('Reverse seek drift')
    }
    samples.sort((a, b) => a - b)
    return {
      samples: samples.length,
      p95Ms: samples[Math.ceil(samples.length * 0.95) - 1],
      distinct: new Set(poses).size,
      diagnostics: [...api.vector.diagnostics, ...api.raster.diagnostics],
    }
  })
  if (result.diagnostics.length || result.distinct < 20)
    throw Error(JSON.stringify(result))
  await page.addStyleTag({
    content:
      'body{background:#fff} main,section,figure,.window{display:contents!important}header,h1,p,footer,nav,figcaption{display:none!important}.stage,#export{position:absolute;top:0;left:0;transform:none;background:white}#export{display:none}#export svg{display:block;width:100%;height:100%}',
  })
  const lottiePath = process.env.LOTTIE_PLAYER
  if (lottiePath) await page.addScriptTag({ content: read(lottiePath) })
  const lottieVersion = await page.evaluate(
    async ({ svg, lottie, hasLottie }) => {
      const box = document.createElement('div')
      box.id = 'export'
      document.body.append(box)
      box.innerHTML = svg
      const smil = box.querySelector('svg')!
      smil.pauseAnimations()
      if (!hasLottie) return null
      const host = document.createElement('div')
      host.style.cssText = 'width:100%;height:100%'
      box.append(host)
      const engine = (window as any).lottie
      const player = engine.loadAnimation({
        container: host,
        renderer: 'svg',
        loop: false,
        autoplay: false,
        animationData: lottie,
      })
      ;(window as any).lottiePlayer = player
      if (!player.isLoaded)
        await new Promise<void>((resolve) =>
          player.addEventListener('DOMLoaded', resolve),
        )
      return engine.version
    },
    { svg, lottie, hasLottie: !!lottiePath },
  )
  async function capture(mode: string, scale: number, frame: number) {
    await page.evaluate(
      ({ mode, scale, frame }) => {
        const api = (window as any).bendLab
        api.zoom(scale === 4)
        api.player.seek(frame / 24)
        for (const id of ['vector', 'mesh'])
          document.getElementById(id)!.style.visibility =
            mode === id ? 'visible' : 'hidden'
        const box = document.getElementById('export')!
        box.style.display = ['svg', 'lottie'].includes(mode) ? 'block' : 'none'
        box.style.width = 320 * scale + 'px'
        box.style.height = 180 * scale + 'px'
        const smil = box.querySelector('svg')!
        smil.style.display = mode === 'svg' ? 'block' : 'none'
        if (box.children[1])
          (box.children[1] as HTMLElement).style.display =
            mode === 'lottie' ? 'block' : 'none'
        if (mode === 'svg') smil.setCurrentTime((frame + 0.5) / 24)
        if (mode === 'lottie')
          (window as any).lottiePlayer.goToAndStop(frame, true)
      },
      { mode, scale, frame },
    )
    const png = await page.screenshot({
      clip: { x: 0, y: 0, width: width * scale, height: height * scale },
    })
    write(mode + '-' + scale + 'x-' + frame + '.png', png)
    return png.toString('base64')
  }
  const comparisons = []
  for (const scale of [1, 4])
    for (const frame of [0, 12, 24, 36, 48, 60, 71]) {
      const modes = ['vector', 'mesh', 'svg', ...(lottiePath ? ['lottie'] : [])]
      const images: string[] = []
      for (const mode of modes) images.push(await capture(mode, scale, frame))
      const metrics = await page.evaluate(
        async ({ images, scale, modes }) => {
          const canvas = document.createElement('canvas')
          canvas.width = 320 * scale
          canvas.height = 180 * scale
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!
          let baseline: Uint8ClampedArray | undefined
          const stats: Record<
            string,
            {
              ink: number
              soft: number
              changed: number
              exactDifferences: number
              ratio: number
            }
          > = {}
          for (const [index, image] of images.entries()) {
            const im = new Image()
            im.src = 'data:image/png;base64,' + image
            await im.decode()
            ctx.drawImage(im, 0, 0)
            const pixels = ctx.getImageData(
              0,
              0,
              canvas.width,
              canvas.height,
            ).data
            baseline ??= pixels
            let changed = 0,
              ink = 0,
              soft = 0,
              exactDifferences = 0
            for (let i = 0; i < pixels.length; i += 4) {
              const r = pixels[i]!
              if (r < 245) ink++
              const delta = Math.max(
                Math.abs(pixels[i]! - baseline[i]!),
                Math.abs(pixels[i + 1]! - baseline[i + 1]!),
                Math.abs(pixels[i + 2]! - baseline[i + 2]!),
              )
              if (delta > 3) changed++
              if (delta > 0) exactDifferences++
            }
            // Count partially covered edge pixels on a stationary straight border.
            for (let y = 77 * scale; y < 84 * scale; y++) {
              const r = pixels[(y * canvas.width + 75 * scale) * 4]!
              if (r > 32 && r < 245) soft++
            }
            stats[modes[index]!] = {
              ink,
              soft,
              exactDifferences,
              changed,
              ratio: changed / (pixels.length / 4),
            }
          }
          return stats
        },
        { images, scale, modes },
      )
      comparisons.push({ scale, frame, metrics })
    }
  const library = await build({
    entryPoints: ['src/motion/path-player.ts'],
    globalName: 'SVGPaths',
    platform: 'browser',
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: 'es2022',
  })
  const solo = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 720 },
  })
  await solo.setContent(
    '<body style="margin:0"><main style="width:1280px;height:720px"></main></body>',
  )
  await solo.addScriptTag({ content: library.outputFiles[0]!.text })
  const playback = await solo.evaluate(
    ({ rig, motion }) =>
      new Promise<{ samples: number; p95Ms: number }>((resolve, reject) => {
        const times: number[] = []
        const guard = setTimeout(() => reject(Error('Playback stalled')), 10000)
        const player = (window as any).SVGPaths.createPathMotion(
          document.querySelector('main'),
          rig,
          motion,
          {
            experimentalPaths: true,
            onTime(time: number) {
              times.push(performance.now())
              if (time < 3) return
              clearTimeout(guard)
              player.pause()
              const intervals = times
                .slice(13)
                .map((v, i) => v - times[i + 12]!)
                .sort((a, b) => a - b)
              if (intervals.length < 20 || player.diagnostics.length)
                reject(
                  Error('Insufficient playback samples or invalid geometry'),
                )
              else
                resolve({
                  samples: intervals.length,
                  p95Ms: intervals[Math.ceil(intervals.length * 0.95) - 1]!,
                })
              player.destroy()
            },
          },
        )
        player.play()
      }),
    { rig, motion },
  )
  const checks = {
    svgExact: comparisons.every((c) => c.metrics.svg!.exactDifferences === 0),
    lottieOverTolerance: lottieVersion
      ? comparisons
          .filter((c) => c.metrics.lottie!.ratio > 0.001)
          .map((c) => [c.scale, c.frame])
      : null,
    edgeSharper4x: comparisons
      .filter((c) => c.scale === 4)
      .every((c) => c.metrics.vector!.soft < c.metrics.mesh!.soft),
    playbackWithinBudget: playback.p95Ms < 33,
  }
  const report = {
    checks,
    playback,
    chromium: browser.version(),
    cpu: cpus()[0]?.model,
    lottieVersion,
    result,
    errors,
    comparisons,
  }
  write('report.json', report)
  console.log({ result, lottieVersion, errors, playback, checks })
  if (
    errors.length ||
    !checks.svgExact ||
    comparisons.some((c) => Object.values(c.metrics).some((m) => m.ink === 0))
  )
    throw Error('Browser diagnostics or broken reference frames')
} finally {
  await browser.close()
}
