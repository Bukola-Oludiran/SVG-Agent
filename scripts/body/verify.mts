// Measure the demo from Chromium's mounted drawing tree. Neither the solver's
// samples nor the track values are used to position the probes.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { build } from 'esbuild'
import { bakeBody } from '../../src/characters/body'
import type { MotionController } from '../../src/motion/core'
import { example } from './demo.mts'

declare global {
  interface Window {
    bodyPlayback: MotionController
    bodyPlayer: typeof import('../../src/motion/svg-player')
  }
}

export async function verify(page: Page, out: string) {
  const { base, rig, plan } = example()
  const { project, report } = bakeBody(base, rig, plan)
  assert.equal(project.asset.kind, 'svg')
  assert.equal(plan.frames, 216)
  assert.equal(plan.fps, 24)
  const tolerance = 0.02
  const bundle = await build({
    entryPoints: ['src/motion/svg-player.ts'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'bodyPlayer',
    write: false,
  })
  const viewport = { width: 1920, height: 1080 }
  await page.setViewportSize(viewport)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setContent(
    '<style>body{margin:0;overflow:hidden}svg{position:absolute;width:1920px;height:1080px}</style><main></main>',
  )
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
  await page.evaluate(
    async ({ asset, motion }) => {
      document.querySelector('main')!.innerHTML = asset.source
      window.bodyPlayback = await window.bodyPlayer.createSvgMotion(
        document.querySelector('svg')!,
        asset,
        motion,
        { observeVisibility: false },
      )
    },
    { asset: project.asset, motion: project.motion },
  )

  const measurements = await page.evaluate(
    ({ rig, plan }) => {
      const svg = document.querySelector('svg')!
      if (svg.getAttribute('viewBox') !== '0 0 960 540')
        throw Error('Unexpected demo dimensions')
      const element = (id: string) => {
        const el = document.getElementById(id)
        if (!(el instanceof SVGGraphicsElement))
          throw Error('Missing drawing ' + id)
        return el
      }
      const exposed = (node: Element | null) => {
        while (node) {
          const style = getComputedStyle(node)
          if (
            style.opacity === '0' ||
            style.visibility !== 'visible' ||
            style.display === 'none'
          )
            return false
          if (style.opacity !== '1') throw Error('Partial exposure ' + node.id)
          node = node.parentElement
        }
        return true
      }
      // Check exposure boundaries directly against this scene's cues.
      const handCue = (frame: number, actor: string, socket: string) => {
        if (socket === 'free') return 'relax'
        if (actor === 'sol') {
          if (frame < 120) return 'relax'
          return frame < 140 ? 'open' : 'grip'
        }
        if (frame < 153) return 'grip'
        if (frame < 161) return 'release'
        return frame < 171 ? 'open' : 'relax'
      }
      const signatures: string[] = []
      function read(frame: number) {
        window.bodyPlayback.seek(frame / plan.fps)
        if (window.bodyPlayback.diagnostics.length)
          throw Error(JSON.stringify(window.bodyPlayback.diagnostics))
        const screen = svg.getScreenCTM()!.inverse()
        const matrices = new Map<string, DOMMatrix>()
        const point = (id: string, [x, y] = [0, 0]) => {
          if (!matrices.has(id)) {
            if (!exposed(element(id)))
              throw Error('Hidden body part ' + id + ' at frame ' + frame)
            matrices.set(
              id,
              DOMMatrix.fromMatrix(
                screen.multiply(element(id).getScreenCTM()!),
              ),
            )
          }
          return matrices.get(id)!.transformPoint({ x, y })
        }
        type XY = Pick<DOMPoint, 'x' | 'y'>
        const delta = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y)
        const seamErrors: number[] = []
        const plants: Record<string, number> = {}
        const grips: Record<string, number> = {}
        const hands: Record<string, string> = {}
        for (const actor of rig.actors) {
          const role = plan.actors.find((a) => a.id === actor.id)!
          seamErrors.push(
            delta(point(actor.torso), point(actor.pelvis)),
            delta(point(actor.head), point(actor.torso, actor.neck)),
          )
          for (const limb of actor.limbs) {
            const parent = limb.kind === 'arm' ? actor.torso : actor.pelvis
            seamErrors.push(
              delta(point(limb.upper), point(parent, limb.base)),
              delta(point(limb.upper, [0, limb.lengths[0]]), point(limb.lower)),
              delta(point(limb.lower, [0, limb.lengths[1]]), point(limb.tip)),
            )
            const tip = point(limb.tip, limb.offset)
            if (limb.kind === 'leg') {
              const foot = role.feet.find((f) => f.socket === limb.socket)!
              if (foot.platform)
                throw Error('Expected a fixed floor for this shot')
              if (foot.steps.some((s) => s.start < frame && frame < s.end))
                continue
              const [x, y] =
                foot.steps.filter((s) => s.end <= frame).at(-1)?.to ??
                foot.plant
              plants[limb.tip] = delta(tip, { x, y })
              continue
            }
            const visible = Object.entries(limb.drawings).filter(([, id]) =>
              exposed(element(id)),
            )
            if (visible.length !== 1)
              throw Error(
                'Wrong exposure count for ' + limb.tip + ' at ' + frame,
              )
            const [name, id] = visible[0]!
            hands[limb.tip] = name
            const expected = handCue(frame, actor.id, limb.socket)
            if (name !== expected)
              throw Error(frame + ' ' + id + ' should be ' + expected)
            const socket = point(id, limb.offset)
            seamErrors.push(delta(socket, tip))
            if (name === 'grip') {
              const handle = point('crate', [actor.id === 'mira' ? -60 : 60, 0])
              grips[limb.tip] = delta(socket, handle)
              // Check draw order too. The glove palm should be the topmost
              // painted shape just inside the hand, clear of the finger gap.
              const palm = point(id, [13, 1]).matrixTransform(
                svg.getScreenCTM()!,
              )
              if (
                !element(id).contains(
                  document.elementsFromPoint(palm.x, palm.y).find(exposed) ??
                    null,
                )
              )
                throw Error('Occluded grip ' + id + ' at ' + frame)
            }
          }
        }
        const { x, y } = point('crate')
        const signature = JSON.stringify([
          hands,
          ...Array.from(matrices.values(), (m) =>
            Array.from(m.toFloat64Array()),
          ),
        ])
        if (signatures[frame] !== undefined && signatures[frame] !== signature)
          throw Error('Reverse mismatch at frame ' + frame)
        signatures[frame] = signature
        return {
          frame,
          crate: { x, y },
          hands,
          plants,
          grips,
          maxSeam: Math.max(...seamErrors),
          seams: seamErrors.length,
        }
      }
      const rows = Array.from({ length: plan.frames }, (_, i) => read(i))
      for (let f = rows.length - 1; f >= 0; f--) read(f)
      return rows
    },
    { rig, plan },
  )
  const plants = measurements.flatMap((m) => Object.values(m.plants))
  const grips = measurements.flatMap((m) => Object.values(m.grips))
  const summary = {
    revision: report.revision,
    viewport,
    tolerance,
    frames: measurements.length,
    reverseComparisons: measurements.length,
    plants: plants.length,
    grips: grips.length,
    handExposures: measurements.reduce(
      (n, m) => n + Object.keys(m.hands).length,
      0,
    ),
    seams: measurements.reduce((n, m) => n + m.seams, 0),
    maxPlant: Math.max(...plants),
    maxGrip: Math.max(...grips),
    maxSeam: Math.max(...measurements.map((m) => m.maxSeam)),
  }
  mkdirSync(out, { recursive: true })
  writeFileSync(
    join(out, 'grips.json'),
    JSON.stringify({ ...summary, measurements }, null, 2),
  )
  assert.equal(summary.plants, 811)
  assert.equal(summary.grips, 229)
  assert.equal(summary.handExposures, 864)
  assert.equal(summary.seams, 6912)
  for (const key of ['maxPlant', 'maxGrip', 'maxSeam'] as const)
    assert.ok(summary[key] <= tolerance, key + ' outside tolerance')

  // Rerender the vector scene at 4x for the contact sheet. The close-up
  // follows the center of the measured crate while preserving its rotation.
  const panels = [
    [132, 'Sol reaches'],
    [140, 'Sol takes hold'],
    [146, 'Sol takes the weight'],
    [153, 'Mira releases'],
    [161, 'Mira draws back'],
    [176, 'Sol carries the parcel'],
  ] as const
  await page.setViewportSize({ width: 960, height: 456 })
  const cells = []
  for (const [frame, label] of panels) {
    await page.evaluate(
      ({ frame, fps, crate }) => {
        window.bodyPlayback.seek(frame / fps)
        Object.assign(document.querySelector('svg')!.style, {
          width: '3840px',
          height: '2160px',
          left: Math.round(480 - 4 * crate.x) + 'px',
          top: Math.round(228 - 4 * crate.y) + 'px',
        })
      },
      { frame, fps: plan.fps, crate: measurements[frame]!.crate },
    )
    const png = await page.screenshot()
    cells.push(
      `<figure><img src="data:image/png;base64,${png.toString('base64')}" alt=""><figcaption><b>F${frame}</b>${label}</figcaption></figure>`,
    )
  }
  await page.evaluate(() => window.bodyPlayback.destroy())
  await page.setViewportSize({ width: 1728, height: 1600 })
  await page.setContent(`<!doctype html><style>
 *{margin:0;box-sizing:border-box}
 body{background:#19162d;color:#fff5dd;font:500 24px system-ui}
 main{padding:42px 48px}
 header,figcaption{display:flex;align-items:center;gap:24px}
 header{margin-bottom:28px;justify-content:space-between}
 h1{font-size:48px;letter-spacing:-1px}
 header span,b{font:700 23px ui-monospace,monospace;letter-spacing:1px}
 header span{color:#85ead1}
 article{display:grid;grid-template-columns:1fr 1fr;gap:22px}
 figure{background:#302947;border-radius:14px;overflow:hidden}
 figcaption{padding:12px 22px 16px;font-weight:600}
 img{display:block;width:100%}b{color:#ffdb79}
 </style><main><header><h1>Orbital Post · The handoff</h1><span>HAND CONTACT &nbsp; / &nbsp; 24 FPS</span></header><article>${cells.join('')}</article></main>`)
  await page.evaluate(async () =>
    Promise.all(Array.from(document.images, (i) => i.decode())),
  )
  await page.locator('main').screenshot({ path: join(out, 'grips.png') })
}
