import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import {
  bakeTurn,
  facings,
  type Facing,
} from '../../src/characters/model-sheet'
import { bakeFace, type FaceTake } from '../../src/characters/face'
import type { MotionController } from '../../src/motion/core'
import { drawView } from '../model/actor.mts'
import { example } from './demo.mts'

declare global {
  interface Window {
    eyePlayback: MotionController
    eyePlayer: typeof import('../../src/motion/svg-player')
  }
}

const output = process.argv[2]
if (!output) throw Error('Supply a new output directory')
const { source, sheet, rig } = example()

// The fixture declares its own exposures and anatomy. Deriving these
// expectations from baked tracks would miss a swapped eye or missing angle.
const states = [
  { label: 'Open', lidL: 0, lidR: 0 },
  { label: 'Half closed', lidL: 0.5, lidR: 0.5 },
  { label: 'Closed', lidL: 1, lidR: 1 },
  { label: 'Left wink', lidL: 1, lidR: 0 },
  { label: 'Right wink', lidL: 0, lidR: 1 },
]
// Expected eye centers in document x coordinates, by anatomical side.
// These fixed sample regions also detect old eyes left under new sockets.
const centers: Record<Facing, { L?: number; R?: number }> = {
  front: { R: 175, L: 225 },
  'front-right': { R: 206, L: 247 },
  right: { R: 243 },
  'back-right': {},
  back: {},
  'back-left': {},
  left: { L: 157 },
  'front-left': { R: 153, L: 194 },
}
const cues = facings.map((view, i) => ({ view, frame: i * states.length }))
const probes = facings.flatMap((view) =>
  states.map((state) => ({ view, ...state })),
)
const timing = {
  version: 1 as const,
  model: sheet.id,
  costume: sheet.costume,
  fps: 24,
  frames: probes.length,
}
const turn = bakeTurn(source, sheet, { ...timing, cues, channels: [] })
const take: FaceTake = {
  ...timing,
  keys: probes.map(({ lidL, lidR }, frame) => ({
    frame,
    expression: 'neutral',
    strength: 1,
    controls: { lidL, lidR, gazeX: 0.65, gazeY: -0.25 },
  })),
  edits: [],
  speech: [],
}
const { project, report: bakeReport } = bakeFace(turn.project, rig, take)
assert.equal(project.asset.kind, 'svg')
const bundle = await build({
  entryPoints: ['src/motion/svg-player.ts'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  globalName: 'eyePlayer',
  write: false,
})
const browser = await chromium.launch({ args: ['--disable-partial-raster'] })
const digest = (image: Buffer) =>
  createHash('sha256').update(image).digest('hex')
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 720, height: 660 },
    reducedMotion: 'no-preference',
  })
  // Keep the full document viewBox. A 3x crop magnifies edge pixels.
  await page.setContent(
    '<style>body{margin:0;overflow:hidden;background:#ffe9bf}svg{position:absolute;left:-240px;top:-45px;width:1200px;height:1800px}</style><main></main>',
  )
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
  await page.evaluate(
    async ({ asset, motion }) => {
      document.querySelector('main')!.innerHTML = asset.source
      window.eyePlayback = await window.eyePlayer.createSvgMotion(
        document.querySelector('svg')!,
        asset,
        motion,
        { observeVisibility: false },
      )
    },
    { asset: project.asset, motion: project.motion },
  )
  const session = await page.context().newCDPSession(page)
  const capture = async () =>
    Buffer.from(
      (
        await session.send('Page.captureScreenshot', {
          format: 'png',
          optimizeForSpeed: true,
        })
      ).data,
      'base64',
    )
  // A second test catches fixed white or glint shapes outside the registered
  // eye stacks. These Mira-specific face bands exclude her bright earpiece.
  const whites = (photo: Buffer, view: Facing) =>
    page.evaluate(
      async ({ png, eyes }) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(image, 0, 0)
        const pixels = ctx.getImageData(0, 0, image.width, image.height).data
        const white = { L: 0, R: 0 }
        for (const side of ['L', 'R'] as const) {
          const center = eyes[side]
          if (!center) continue
          const cx = 3 * (center - 80)
          for (let y = 3 * (142 - 15); y < 3 * (175 - 15); y++) {
            for (let x = cx - 54; x < cx + 54; x++) {
              const i = 4 * (y * image.width + x)
              if (
                pixels[i]! > 208 &&
                pixels[i + 1]! > 208 &&
                pixels[i + 2]! > 201
              )
                white[side]++
            }
          }
        }
        return white
      },
      { png: photo.toString('base64'), eyes: centers[view] },
    )
  const images: Buffer[] = []
  const report = []
  // Hide all drawing interiors for one anatomical side, even on inactive
  // views. A surviving fragment would alter a closed-eye or profile frame.
  const masks = (['L', 'R'] as const).map((side) => {
    const poses = rig.views.flatMap((v) =>
      v.eyes.filter((e) => e.side === side).flatMap((e) => e.drawings.poses),
    )
    return {
      side,
      interior: poses.flatMap((p) => (p.interior ? [p.interior] : [])),
      pupil: poses.flatMap((p) => (p.pupil ? [p.pupil] : [])),
    }
  })
  for (const [frame, probe] of probes.entries()) {
    const shot = rig.views.find((v) => v.name === probe.view)!
    const label = probe.view + ' ' + probe.label
    assert.deepEqual(
      shot.eyes.map((e) => e.side).sort(),
      Object.keys(centers[probe.view]).sort(),
      label,
    )
    assert.equal(!!shot.mouth, shot.eyes.length > 0, label)
    const visible = await page.evaluate(
      ({ frame, fps, views }) => {
        window.eyePlayback.seek(frame / fps)
        if (window.eyePlayback.diagnostics.length)
          throw Error(JSON.stringify(window.eyePlayback.diagnostics))
        const shown: string[] = []
        for (const v of views) {
          const root = document.getElementById(v.target)!
          const sub = [
            v.target,
            v.head,
            ...v.eyes.flatMap((e) => [
              e.socket,
              ...e.drawings.poses.map((p) => p.target),
            ]),
            ...(v.mouth?.drawings.map((d) => d.target) ?? []),
          ]
          for (const id of sub) {
            const node = document.getElementById(id)
            if (!node || !root.contains(node)) throw Error('Detached ' + id)
            let parent: Element | null = node
            while (parent) {
              const style = getComputedStyle(parent)
              if (
                style.opacity === '0' ||
                style.display === 'none' ||
                style.visibility === 'hidden'
              )
                break
              if (style.opacity !== '1')
                throw Error('Unexpected partial exposure ' + id)
              parent = parent.parentElement
            }
            if (!parent) shown.push(id)
          }
        }
        // Signed gaze is in screen axes even below a mirrored parent. Frame
        // positions come from Chromium's composed matrices, not sampled keys.
        for (const view of views)
          for (const eye of view.eyes) {
            for (const pose of eye.drawings.poses) {
              if (!pose.pupil || !shown.includes(pose.target)) continue
              const pupil = document.getElementById(
                pose.pupil,
              ) as unknown as SVGGraphicsElement
              const child = pupil.getScreenCTM()!
              const parent = (
                pupil.parentNode as SVGGraphicsElement
              ).getScreenCTM()!
              if (
                Math.abs(child.e - parent.e - 3 * 0.65 * view.limits.gazeX) >
                  0.01 ||
                Math.abs(child.f - parent.f - 3 * 0.25 * view.limits.gazeY) >
                  0.01
              )
                throw Error(
                  'Wrong pupil displacement at ' +
                    frame +
                    ' for ' +
                    pose.target,
                )
            }
          }
        return shown
      },
      { frame, fps: timing.fps, views: rig.views },
    )
    assert.deepEqual(
      visible.filter((id) => rig.views.some((v) => id === v.target)),
      [shot.target],
      label,
    )
    assert.deepEqual(
      visible.filter((id) => rig.views.some((v) => id === v.head)),
      [shot.head],
      label,
    )
    const mouths =
      shot.mouth?.drawings.filter((d) => visible.includes(d.target)) ?? []
    assert.deepEqual(
      mouths.map((d) => d.name),
      shot.mouth ? ['rest'] : [],
      label,
    )
    for (const e of shot.eyes) {
      assert.ok(visible.includes(e.socket), label)
      const drawn = e.drawings.poses.filter((d) => visible.includes(d.target))
      assert.equal(drawn.length, 1, label)
      const closure = e.side === 'L' ? probe.lidL : probe.lidR
      assert.equal(drawn[0]!.closure, closure, label)
    }
    const before = await capture()
    images.push(before)
    const highlights = shot.eyes.length
      ? await whites(before, probe.view)
      : undefined
    const changes = []
    for (const mask of masks) {
      const exposed =
        !!centers[probe.view][mask.side] &&
        (mask.side === 'L' ? probe.lidL : probe.lidR) < 1
      if (highlights) {
        if (exposed)
          assert.ok(
            highlights[mask.side] > 30,
            label + ' ' + mask.side + ' needs a positive sclera control',
          )
        else
          assert.equal(
            highlights[mask.side],
            0,
            label + ' ' + mask.side + ' residual eye white',
          )
      }
      for (const part of ['interior', 'pupil'] as const) {
        const hidden = await page.addStyleTag({
          content:
            mask[part].map((id) => '[id="' + id + '"]').join(',') +
            '{opacity:0!important}',
        })
        const masked = await capture()
        await hidden.evaluate((el) => {
          el.parentNode!.removeChild(el)
        })
        const changed = !before.equals(masked)
        assert.equal(changed, exposed, label + ' ' + mask.side + ' ' + part)
        changes.push({ side: mask.side, part, changed })
      }
    }
    report.push({
      frame,
      ...probe,
      sha256: digest(before),
      highlights,
      changes,
    })
  }
  for (let frame = images.length - 1; frame >= 0; frame--) {
    await page.evaluate((t) => window.eyePlayback.seek(t), frame / timing.fps)
    assert.ok(
      images[frame]!.equals(await capture()),
      'Reverse pixel mismatch at ' + frame,
    )
  }
  // Compare with the original M46 drawings, which have no face rig.
  // Invariance alone could miss a stray static eye in all five frames.
  const rear = cues.filter(({ view }) => !Object.keys(centers[view]).length)
  for (const { view, frame } of rear) {
    await page.evaluate(
      ({ svg, target, t }) => {
        window.eyePlayback.seek(t)
        document.getElementById(target)!.innerHTML = svg
      },
      {
        svg: drawView(view).svg,
        target: rig.views.find((v) => v.name === view)!.target,
        t: frame / timing.fps,
      },
    )
    const reference = await capture()
    for (let i = 0; i < states.length; i++)
      assert.ok(
        images[frame + i]!.equals(reference),
        view + ' differs from the original rear view at ' + (frame + i),
      )
  }
  await page.evaluate(() => window.eyePlayback.destroy())
  const rows = (
    ['left', 'front-left', 'front', 'front-right', 'right'] as const
  ).map((view) => {
    const start = probes.findIndex((p) => p.view === view)
    return (
      '<div class="name">' +
      view.replace('-', ' ') +
      '</div>' +
      images
        .slice(start, start + states.length)
        .map(
          (b) =>
            '<img alt="" src="data:image/png;base64,' +
            b.toString('base64') +
            '">',
        )
        .join('')
    )
  })
  await page.setViewportSize({ width: 1316, height: 1240 })
  await page.setContent(`<!doctype html><style>
  *{box-sizing:border-box}
  body{margin:0;color:#241c39;background:#fff7df;font:600 17px system-ui}
  main{padding:24px}
  h1{margin:0;font-size:29px;letter-spacing:-1px} p{margin:4px 0 14px;font-weight:400}
  article{display:grid;grid-template-columns:128px repeat(5,1fr);align-items:center;text-align:center;gap:6px}
  img{width:100%;display:block;border-radius:6px}
  .name{color:#007673;text-align:left;text-transform:capitalize}
  </style><main><h1>Mira · Eyelid checks</h1><p>Wink labels refer to Mira’s left and right.</p><article><div></div>${states.map((s) => '<div>' + s.label + '</div>').join('')}${rows.join('')}</article></main>`)
  await page.evaluate(async () => {
    for (const image of document.images) await image.decode()
  })
  mkdirSync(output)
  await page.locator('main').screenshot({ path: join(output, 'eyes.png') })
  const summary = {
    revision: bakeReport.revision,
    views: facings.length,
    frames: images.length,
    maskComparisons: report.reduce((n, r) => n + r.changes.length, 0),
    reverseComparisons: images.length,
    rearComparisons: rear.length * states.length,
  }
  writeFileSync(
    join(output, 'eyes.json'),
    JSON.stringify({ ...summary, report }, null, 2),
  )
  console.log(summary)
} finally {
  await browser.close()
}
