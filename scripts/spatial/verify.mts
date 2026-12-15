// Measure the mounted SVG in both playback directions. The probes use
// authored joint lengths and socket locations, never the solver's poses.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'
import { build } from 'esbuild'
import type { MotionController } from '../../src/motion/core'
import type { Point } from '../../src/motion/spaces'
import type { BodyPlan, BodyRig } from '../../src/characters/body'
import { groundPoint, project } from '../../src/film/projection'
import { lensAt, type Stage } from '../../src/spatial/schema'
import { bakeStage } from '../../src/spatial/compile'
import { spatialExample } from './demo.mts'

declare global {
  interface Window {
    stageMotion: MotionController
    stagePlayer: typeof import('../../src/motion/svg-player')
  }
}

function observe({
  rig,
  plan,
  stage,
}: {
  rig: BodyRig
  plan: BodyPlan
  stage: Stage
}) {
  const svg = document.querySelector('svg')!
  if (svg.getAttribute('viewBox') !== '0 0 960 540')
    throw Error('Unexpected stage dimensions')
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
        style.display === 'none' ||
        style.visibility !== 'visible'
      )
        return false
      node = node.parentElement
    }
    return true
  }
  const signatures: string[] = []
  const read = (frame: number) => {
    window.stageMotion.seek(frame / plan.fps)
    if (window.stageMotion.diagnostics.length)
      throw Error(JSON.stringify(window.stageMotion.diagnostics))
    const screen = DOMMatrix.fromMatrix(svg.getScreenCTM()!),
      inverse = screen.inverse()
    const transforms = new Map<string, DOMMatrix>()
    const point = (id: string, offset: Point = [0, 0]): Point => {
      if (!transforms.has(id)) {
        const el = element(id)
        if (!exposed(el)) throw Error('Hidden ' + id + ' at frame ' + frame)
        transforms.set(id, inverse.multiply(el.getScreenCTM()!))
      }
      const { x, y } = transforms
        .get(id)!
        .transformPoint({ x: offset[0], y: offset[1] })
      return [x, y]
    }
    const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
    const hits = (p: Point) => {
      const { x, y } = screen.transformPoint({ x: p[0], y: p[1] })
      return document.elementsFromPoint(x, y).filter(exposed)
    }
    const seams: number[] = [],
      wrists: number[] = []
    const hands: Record<string, string> = {}
    const soles: Record<string, Point> = {}
    const shadows: Record<string, number> = {}
    const grips: Record<string, number> = {}
    const crate = element('crate')
    for (const actor of rig.actors) {
      const role = plan.actors.find((a) => a.id === actor.id)!
      const depth = stage.actors.find((a) => a.id === actor.id)!
      seams.push(
        gap(point(actor.pelvis), point(actor.torso)),
        gap(point(actor.head), point(actor.torso, actor.neck)),
      )
      for (const limb of actor.limbs) {
        const base = limb.kind === 'arm' ? actor.torso : actor.pelvis
        seams.push(
          gap(point(base, limb.base), point(limb.upper)),
          gap(point(limb.upper, [0, limb.lengths[0]]), point(limb.lower)),
          gap(point(limb.lower, [0, limb.lengths[1]]), point(limb.tip)),
        )
        const socket = point(limb.tip, limb.offset)
        if (limb.kind === 'leg') {
          const foot = role.feet.find((f) => f.socket === limb.socket)!
          if (foot.steps.some((s) => s.start < frame && frame < s.end)) continue
          soles[limb.tip] = socket
          const shadowId = actor.id + '-shadow-' + limb.socket
          const shape = element(shadowId).querySelector('ellipse')
          if (
            !shape ||
            !exposed(shape) ||
            shape.rx.baseVal.value <= 0 ||
            shape.ry.baseVal.value <= 0 ||
            getComputedStyle(shape).fill === 'none' ||
            getComputedStyle(shape).fillOpacity === '0'
          )
            throw Error('Missing foot shadow ' + shadowId + ' at ' + frame)
          const center = inverse
            .multiply(shape.getScreenCTM()!)
            .transformPoint({
              x: shape.cx.baseVal.value,
              y: shape.cy.baseVal.value,
            })
          shadows[limb.tip] = Math.max(
            gap(socket, point(shadowId)),
            gap(socket, [center.x, center.y]),
          )
          continue
        }
        const binding = depth.hands.find((h) => h.socket === limb.socket)!
        const drawings = {
          ...limb.drawings,
          ...(binding.turn ? { turn: binding.turn } : {}),
        }
        const visible = Object.entries(drawings).filter(([, id]) =>
          exposed(element(id)),
        )
        if (visible.length !== 1)
          throw Error('Invalid hand exposure ' + limb.tip + ' at ' + frame)
        const [name, id] = visible[0]!
        hands[limb.tip] = name
        const contact = role.hands
          .find((h) => h.socket === limb.socket)!
          .grips.find((g) => g.start <= frame && frame < g.end)
        if ((name === 'grip') !== !!contact)
          throw Error('Wrong grip exposure ' + id + ' at ' + frame)
        seams.push(gap(point(id, limb.offset), socket))
        if (binding.back) {
          const backs = Object.values(drawings).filter((d) =>
            exposed(element(d + '-back')),
          )
          if (backs.length !== 1 || backs[0] !== id)
            throw Error('Mismatched thumb ' + id + ' at ' + frame)
          wrists.push(
            gap(point(binding.back), point(limb.tip)),
            gap(point(id + '-back', limb.offset), socket),
          )
        }
        if (!contact) continue
        const handle = rig.props
          .find((p) => p.target === contact.prop)!
          .handles.find((h) => h.socket === contact.handle)!
        const center = point(id, [18, 0])
        grips[limb.tip] = gap(center, point(contact.prop, handle.point))
        const front = element(id),
          thumb = element(id + '-back')
        if (
          !(
            thumb.compareDocumentPosition(crate) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ) ||
          !(
            crate.compareDocumentPosition(front) &
            Node.DOCUMENT_POSITION_FOLLOWING
          )
        )
          throw Error(
            'Wrong thumb or knuckle paint order ' + id + ' at ' + frame,
          )
        // Actual painted hits, including the thumb hidden behind the bar.
        const near = hits(center)
        if (
          !front.contains(near[0] ?? null) ||
          !near.some((n) => crate.contains(n))
        )
          throw Error('Knuckles miss the handle ' + id + ' at ' + frame)
        const far = hits(point(thumb.id, [17, -11]))
        const railAt = far.findIndex((n) => crate.contains(n)),
          thumbAt = far.findIndex((n) => thumb.contains(n))
        if (railAt < 0 || thumbAt <= railAt)
          throw Error(
            'Thumb misses the back of the handle ' + id + ' at ' + frame,
          )
      }
    }
    const center = point('crate')
    const displayScale = gap(center, point('crate', [0, 1]))
    const signature = JSON.stringify([
      hands,
      shadows,
      Array.from(svg.children, (n) => n.id),
      ...Array.from(transforms.values(), (m) => [m.a, m.b, m.c, m.d, m.e, m.f]),
    ])
    if (signatures[frame] !== undefined && signatures[frame] !== signature)
      throw Error('Reverse mismatch at ' + frame)
    signatures[frame] = signature
    return {
      frame,
      center,
      displayScale,
      soles,
      shadows,
      grips,
      hands,
      seams: seams.length,
      maxSeam: Math.max(...seams),
      maxWrist: Math.max(...wrists),
    }
  }
  const rows = Array.from({ length: plan.frames }, (_, f) => read(f))
  for (let f = rows.length - 1; f >= 0; f--) read(f)
  return rows
}

type Rows = ReturnType<typeof observe>
function checkGround(rows: Rows, rig: BodyRig, plan: BodyPlan, stage: Stage) {
  return rows.map((row) => {
    const lens = lensAt(stage, row.frame)
    const plants: Record<string, number> = {},
      worldErrors: Record<string, number> = {}
    for (const actor of rig.actors) {
      const role = plan.actors.find((a) => a.id === actor.id)!
      const depth = stage.actors.find((a) => a.id === actor.id)!
      for (const limb of actor.limbs) {
        const pixel = row.soles[limb.tip]
        if (!pixel) continue
        const foot = role.feet.find((f) => f.socket === limb.socket)!
        const z = depth.feet.find((f) => f.socket === limb.socket)!
        const landed = foot.steps.filter((s) => s.end <= row.frame).length
        const x = (foot.steps[landed - 1]?.to ?? foot.plant)[0]
        const distance = z.landings[landed - 1] ?? z.plant
        // Project the authored landing and independently intersect the
        // observed boot ray with the ground to catch sliding in depth.
        const [u, v] = project(lens, [x, stage.groundY, distance]).point
        plants[limb.tip] = Math.hypot(pixel[0] - u, pixel[1] - v)
        const p = groundPoint(lens, pixel, stage.groundY)
        worldErrors[limb.tip] = Math.hypot(p[0] - x, p[2] - distance)
      }
    }
    return { ...row, plants, worldErrors }
  })
}

async function sheet(page: Page, out: string, rows: Rows, fps: number) {
  const panels = [
    [128, 'Sol opens his hand'],
    [134, 'Sol turns his wrist'],
    [140, 'Sol takes hold'],
    [146, 'Sol takes the weight'],
    [153, 'Mira releases'],
    [164, 'Mira draws back'],
  ] as const
  const cells = []
  await page.setViewportSize({ width: 960, height: 456 })
  for (const [frame, label] of panels) {
    const { center, displayScale } = rows[frame]!
    await page.evaluate(
      ({ frame, center, fps, displayScale }) => {
        window.stageMotion.seek(frame / fps)
        const factor = 3.74 / displayScale
        Object.assign(document.querySelector('svg')!.style, {
          width: 960 * factor + 'px',
          height: 540 * factor + 'px',
          left: 480 - factor * center[0] + 'px',
          top: 228 - factor * center[1] + 'px',
        })
      },
      { frame, center, displayScale, fps },
    )
    const png = await page.screenshot()
    cells.push(
      `<figure><img src="data:image/png;base64,${png.toString('base64')}" alt=""><figcaption><b>F${frame}</b>${label}</figcaption></figure>`,
    )
  }
  await page.evaluate(() => window.stageMotion.destroy())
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
 </style><main><header><h1>Orbital Post · The handoff</h1><span>INWARD GRIP &nbsp; / &nbsp; 24 FPS</span></header><article>${cells.join('')}</article></main>`)
  await page.evaluate(async () =>
    Promise.all(Array.from(document.images, (i) => i.decode())),
  )
  await page.locator('main').screenshot({ path: join(out, 'grips.png') })
}

type Performance = ReturnType<typeof spatialExample> & {
  project: ReturnType<typeof bakeStage>['project']
  report: { revision: string }
}
export async function verify(
  page: Page,
  out: string,
  performance?: Performance,
) {
  const { base, rig, plan, stage } = performance ?? spatialExample()
  const { project, report } = performance ?? bakeStage(base, rig, plan, stage)
  assert.equal(project.asset.kind, 'svg')
  assert.equal(plan.frames, 216)
  assert.equal(plan.fps, 24)
  const viewport = { width: 1920, height: 1080 }
  await page.setViewportSize(viewport)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const js = await build({
    entryPoints: ['src/motion/svg-player.ts'],
    format: 'iife',
    globalName: 'stagePlayer',
    platform: 'browser',
    bundle: true,
    write: false,
  })
  await page.setContent(
    '<style>body{margin:0;overflow:hidden}svg{position:absolute;width:1920px;height:1080px}</style><main></main>',
  )
  // tsx inserts this debugging helper in functions sent to page.evaluate.
  await page.addScriptTag({ content: 'window.__name = fn => fn;' })
  await page.addScriptTag({ content: js.outputFiles[0]!.text })
  await page.evaluate(
    async ({ asset, motion }) => {
      document.querySelector('main')!.innerHTML = asset.source
      window.stageMotion = await window.stagePlayer.createSvgMotion(
        document.querySelector('svg')!,
        asset,
        motion,
        { observeVisibility: false },
      )
    },
    { asset: project.asset, motion: project.motion },
  )
  const rows = await page.evaluate(observe, { rig, plan, stage })
  for (const [frame, actor, pose] of [
    [128, 'sol', 'open'],
    [134, 'sol', 'turn'],
    [153, 'mira', 'release'],
    [163, 'mira', 'turn'],
    [164, 'mira', 'open'],
  ] as const)
    assert.equal(
      rows[frame]!.hands[actor + '-near-hand'],
      pose,
      actor + ' at ' + frame,
    )
  const measurements = checkGround(rows, rig, plan, stage)
  const plants = measurements.flatMap((r) => Object.values(r.plants))
  const grips = rows.flatMap((r) => Object.values(r.grips))
  const shadows = rows.flatMap((r) => Object.values(r.shadows))
  const tolerance = 0.02
  const summary = {
    revision: report.revision,
    viewport,
    frames: plan.frames,
    reverseComparisons: plan.frames,
    plants: plants.length,
    shadows: shadows.length,
    grips: grips.length,
    handExposures: rows.reduce((n, r) => n + Object.keys(r.hands).length, 0),
    seams: rows.reduce((n, r) => n + r.seams, 0),
    maxPlant: Math.max(...plants),
    maxShadow: Math.max(...shadows),
    maxGrip: Math.max(...grips),
    maxGround: Math.max(
      ...measurements.flatMap((r) => Object.values(r.worldErrors)),
    ),
    maxSeam: Math.max(...rows.map((r) => r.maxSeam)),
    maxWrist: Math.max(...rows.map((r) => r.maxWrist)),
    tolerance,
  }
  assert.equal(summary.plants, 811)
  assert.equal(summary.shadows, summary.plants)
  assert.equal(summary.grips, 229)
  assert.equal(summary.handExposures, 864)
  assert.equal(summary.seams, 6912)
  for (const key of [
    'maxPlant',
    'maxShadow',
    'maxGrip',
    'maxGround',
    'maxSeam',
    'maxWrist',
  ] as const)
    assert.ok(
      summary[key] <= tolerance,
      key + ' outside tolerance at ' + summary[key],
    )
  mkdirSync(out, { recursive: true })
  writeFileSync(
    join(out, 'contacts.json'),
    JSON.stringify({ ...summary, measurements }, null, 2) + '\n',
    { flag: 'wx' },
  )
  await sheet(page, out, rows, plan.fps)
  return summary
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const out = process.argv[2]
  if (!out)
    throw Error('Supply an output directory for the mounted handoff checks')
  const browser = await chromium.launch()
  try {
    console.log(await verify(await browser.newPage({ offline: true }), out))
  } finally {
    await browser.close()
  }
}
