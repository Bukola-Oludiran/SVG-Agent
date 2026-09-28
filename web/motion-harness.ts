import { gsap } from 'gsap'
import { createSvgMotion } from '../src/motion/svg-player'
import { panelMotion } from './motion-fixtures/panels'
import type { MotionController } from '../src/motion/types'
let current: MotionController | undefined
async function compare(panel: number) {
  current?.destroy()
  gsap.globalTimeline.clear()
  gsap.ticker.sleep()
  const source = await (
    await fetch(`/motion-fixtures/panel-${panel}.svg`)
  ).text()
  const left = document.getElementById('legacy')!,
    right = document.getElementById('modern')!
  left.innerHTML = source
  right.innerHTML = source
  const svg = left.querySelector('svg')!,
    newSvg = right.querySelector('svg')!
  const legacyModule = './motion-fixtures/legacy.js'
  const { createPanelMotion } = await import(/* @vite-ignore */ legacyModule)
  // Same seeded random stream as the motion document, injected into the legacy fixture.
  let seed = 1
  for (const c of `panel${panel}-blink`)
    seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const tweens: gsap.core.Animation[] = []
  const proxy = {
    ...gsap,
    utils: {
      ...gsap.utils,
      random: (min: number, max: number) => min + (max - min) * random(),
    },
    to: (...args: Parameters<typeof gsap.to>) => {
      const t = gsap.to(...args)
      tweens.push(t)
      return t
    },
    fromTo: (...args: Parameters<typeof gsap.fromTo>) => {
      const t = gsap.fromTo(...args)
      tweens.push(t)
      return t
    },
    timeline: (...args: Parameters<typeof gsap.timeline>) => {
      const t = gsap.timeline(...args)
      tweens.push(t)
      return t
    },
  }
  const originalRandom = Math.random
  Math.random = random
  try {
    createPanelMotion(proxy, svg, panel)
  } finally {
    Math.random = originalRandom
  }
  gsap.ticker.sleep()
  const wavingArm = ['arm-left', 'arm-right']
    .map((id) => ({ id, el: newSvg.querySelector(`#p${panel}__${id}`) }))
    .filter((v) => v.el)
    .sort(
      (a, b) =>
        a.el!.getBoundingClientRect().top - b.el!.getBoundingClientRect().top,
    )[0]?.id
  const spec = panelMotion(panel, wavingArm)
  current = await createSvgMotion(newSvg, { kind: 'svg', source }, spec, {
    idPrefix: `p${panel}__`,
    observeVisibility: false,
    respectReducedMotion: false,
  })
  const targets = new Set([
    ...spec.presets.map((p) => p.target),
    ...spec.tracks.map((t) => t.target),
    ...spec.sequences.flatMap((s) => s.steps.flatMap((t) => t.targets)),
  ])
  const measurements: { time: number; target: string; error: number }[] = []
  for (const time of [0, 0.08, 0.25, 0.5, 0.8, 1.1, 1.7, 2.3]) {
    Math.random = random
    try {
      tweens.forEach((t) =>
        t.totalTime(Math.max(0, time - (t.delay() || 0)), true),
      )
    } finally {
      Math.random = originalRandom
    }
    current.seek(time)
    for (const target of targets) {
      const a = svg.querySelector<SVGGraphicsElement>(`#p${panel}__${target}`),
        b = newSvg.querySelector<SVGGraphicsElement>(`#p${panel}__${target}`)
      if (!a || !b) continue
      const points = (el: SVGGraphicsElement, root: SVGSVGElement) => {
        const box = el.getBBox(),
          offset = root.getBoundingClientRect(),
          ctm = el.getScreenCTM()!
        return [
          [box.x, box.y],
          [box.x + box.width, box.y + box.height],
          [box.x + box.width / 2, box.y + box.height / 2],
        ].map(([x, y]) => {
          const p = new DOMPoint(x, y).matrixTransform(ctm)
          return [p.x - offset.left, p.y - offset.top]
        })
      }
      const pa = points(a, svg),
        pb = points(b, newSvg)
      measurements.push({
        time,
        target,
        error: Math.max(
          ...pa.map((p, i) =>
            Math.hypot(p[0]! - pb[i]![0]!, p[1]! - pb[i]![1]!),
          ),
        ),
      })
    }
  }
  return { measurements, diagnostics: current.diagnostics }
}
Object.assign(window, { compareMotion: compare })
Object.assign(window, { createSvgMotion })
