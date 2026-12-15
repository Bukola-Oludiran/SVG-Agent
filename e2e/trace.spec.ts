import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseFilm } from '../src/film/core'
import { emptyMotion } from '../src/motion/core'
import { gridMesh } from '../src/motion/svg-import'
import { analyzeTrace, parseTrace, type TraceTake } from '../src/film/trace'
import {
  mount,
  sampleFrame,
  traceCommand,
} from '../scripts/review/trace-cli.mts'

const request = {
  version: 1,
  start: 0,
  end: 8,
  pairs: [
    {
      id: 'moving',
      subject: { target: 'dot', point: [0, 0] },
      support: { target: 'parent', point: [0, 0] },
      tolerance: 2,
      contacts: [[0, 8]],
    },
  ],
}
function scene(extra = '') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
 <g id="parent" transform="translate(171 92) rotate(30) scale(-1 1)" data-motion-units="document">
 <rect x="-28" y="-28" width="56" height="56" fill="navy"/>
 <circle id="dot" cx="0" cy="0" r="6" fill="#00ff00" data-motion-units="document"/></g>${extra}</svg>`
  const motion = {
    ...emptyMotion(),
    previewDuration: 2,
    tracks: [
      {
        id: 'motion',
        target: 'parent',
        property: 'x',
        keys: [
          { time: 0, value: 0 },
          { time: 1, value: 20 },
        ],
      },
      {
        id: 'slip',
        target: 'dot',
        property: 'x',
        keys: [
          { time: 0, value: 0, ease: 'hold' },
          { time: 6 / 24, value: 4, ease: 'hold' },
          { time: 7 / 24, value: 0 },
        ],
      },
    ],
  }
  return parseFilm({
    version: 1,
    id: 'test',
    title: 'Trace trial',
    width: 320,
    height: 180,
    fps: 24,
    background: '#000000',
    projects: {
      main: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion,
      },
    },
    shots: ['one', 'two'].map((id, i) => ({
      id,
      project: 'main',
      motionStartFrame: i ? 4 : 0,
      durationFrames: 4,
      camera: i
        ? [{ frame: 0, x: 160, y: 90, scale: 1 }]
        : [
            { frame: 0, x: 160, y: 90, scale: 1.5 },
            { frame: 3, x: 184, y: 90, scale: 1.5 },
          ],
    })),
  })
}
// Read the rendered marker independently of any SVG bounds or matrices.
async function centroid(page: Page) {
  const png = (await page.screenshot()).toString('base64')
  return page.evaluate(async (src) => {
    const im = new Image()
    im.src = 'data:image/png;base64,' + src
    await im.decode()
    const c = document.createElement('canvas')
    c.width = im.width
    c.height = im.height
    const ctx = c.getContext('2d')!
    ctx.drawImage(im, 0, 0)
    const rgba = ctx.getImageData(0, 0, c.width, c.height).data
    let sx = 0,
      sy = 0,
      n = 0
    for (let i = 0; i < rgba.length; i += 4)
      if (rgba[i + 1]! > 180 && rgba[i]! < 50 && rgba[i + 2]! < 50) {
        sx += ((i / 4) % c.width) + 0.5
        sy += Math.floor(i / 4 / c.width) + 0.5
        n++
      }
    if (!n) throw Error('Missing painted marker')
    return [sx / n, sy / n]
  }, png)
}
test('marker, pan, reused shot, mirrored rotation, 4 px slip and shuffled seeks', async ({
  page,
}) => {
  const film = scene()
  await mount(page, film, request)
  const frames = []
  for (let f = 0; f < 8; f++) {
    const row = await sampleFrame(page, f),
      m = row.measurements[0]!
    frames.push(row)
    const [x, y] = await centroid(page)
    expect(
      Math.hypot(x! - m.subject.screen![0], y! - m.subject.screen![1]),
    ).toBeLessThan(1)
    expect(m.gap).toBeCloseTo(f === 6 ? 4 : 0, 3)
    // The track moves four document pixels to the right. In the
    // mirrored support's axes that is (-4 cos 30°, -4 sin 30°).
    expect(m.relative![0]).toBeCloseTo(f === 6 ? -2 * Math.sqrt(3) : 0, 3)
    expect(m.relative![1]).toBeCloseTo(f === 6 ? -2 : 0, 3)
  }
  for (const f of [7, 2, 6, 0, 4, 1, 5, 3])
    expect(await sampleFrame(page, f)).toEqual(frames[f])
  const r = analyzeTrace(
    {
      label: 'pan',
      sourceHash: 'test',
      plan: parseTrace(request, film),
      frames,
    },
    0,
  )
  expect(r.runs.map((s) => s.start)).toEqual([6])
  expect(r.samples[2]!.steps.relative!.distance).toBeCloseTo(0)
  expect(r.samples[2]!.steps.screen!.distance).toBeGreaterThan(1)
  expect(r.samples[4]!.split).toBe(true)
  expect(frames[4]).toMatchObject({
    shot: 'two',
    frame: 4,
    shotFrame: 0,
    projectFrame: 4,
  })
})
test('occlusion, disabled drawings and missing IDs cannot silently pass', async ({
  page,
}) => {
  const film = scene('<rect id="cover" width="320" height="180" fill="black"/>')
  film.shots[0]!.visibility = [
    { frame: 0, target: 'dot', visible: true },
    { frame: 2, target: 'dot', visible: false },
  ]
  await mount(page, film, {
    ...request,
    pairs: [
      ...request.pairs,
      {
        ...request.pairs[0],
        id: 'lost',
        subject: { target: 'lost', point: [0, 0] },
      },
    ],
  })
  const [hit, lost] = (await sampleFrame(page, 1)).measurements
  expect(hit!.subject.visibility).toBe('occluded')
  expect(lost!.subject.reason).toMatch(/Missing/)
  expect((await sampleFrame(page, 2)).measurements[0]!.subject.visibility).toBe(
    'hidden',
  )
})
test('a moving mesh group never passes as a fully measured SVG', async ({
  page,
}) => {
  const film = scene(),
    p = film.projects.main!
  const part = gridMesh('dot', 320, 180, [0, 0, 20, 20], 1, 1, {
    format: 'rawRgba',
    width: 1,
    height: 1,
    data: 'AP8A/w==',
  })
  p.asset = {
    kind: 'mesh',
    width: 320,
    height: 180,
    groups: [{ id: 'parent', bounds: [0, 0, 20, 20] }],
    parts: [{ ...part, parent: 'parent' }],
  }
  await mount(page, film, request)
  const row = await sampleFrame(page, 3)
  expect(row.measurements[0]!.subject.reason).toMatch(/Mesh/)
  expect(row.measurements[0]!.gap).toBeUndefined()
})
test('offline settings preserve the recorded samples', async ({
  page,
}, info) => {
  test.setTimeout(90000)
  const dir = info.outputPath('switch')
  await traceCommand('trace-demo', [dir])
  const { takes } = JSON.parse(
    readFileSync(join(dir, 'trace.json'), 'utf8'),
  ) as { takes: TraceTake[] }
  expect(analyzeTrace(takes[0]!, 0).longest).toMatchObject({
    start: 19,
    end: 24,
  })
  expect(analyzeTrace(takes[1]!, 0).ok).toBe(true)
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(join(dir, 'index.html')).href)
  await expect(page.locator('#frame')).toHaveText('P 478')
  await page.fill('#tol', '70')
  await page.click('#apply')
  await expect(page.locator('#badge0')).toContainText('Contact')
  const pending = page.waitForEvent('download')
  await page.click('#save')
  const saved = await pending
  await page.click('#undo')
  await expect(page.locator('#badge0')).toContainText('Miss')
  await page.setInputFiles('#import', await saved.path())
  await expect(page.locator('#badge0')).toContainText('Contact')
})

test('a static marker does not drift in document coordinates during a camera pan', async ({
  page,
}) => {
  const film = scene()
  film.projects.main!.motion.tracks = []
  await mount(page, film, request)
  const a = (await sampleFrame(page, 0)).measurements[0]!
  const b = (await sampleFrame(page, 3)).measurements[0]!
  expect(b.subject.screen![0] - a.subject.screen![0]).toBeCloseTo(-36, 3)
  expect(b.subject.document![0]).toBeCloseTo(a.subject.document![0], 3)
  expect(b.gap).toBeCloseTo(0, 3)
})
test('clipped drawing is unverified even when its coordinates coincide', async ({
  page,
}) => {
  const film = scene(
    '<defs><clipPath id="crop"><rect x="0" y="0" width="50" height="50"/></clipPath></defs>',
  )
  const p = film.projects.main!
  if (p.asset.kind !== 'svg') throw Error('Fixture needs SVG')
  p.asset.source = p.asset.source.replace(
    'id="dot"',
    'id="dot" clip-path="url(#crop)"',
  )
  p.source = { kind: 'svg', text: p.asset.source }
  await mount(page, film, request)
  const row = await sampleFrame(page, 0)
  expect(row.measurements[0]!.subject.visibility).toBe('unknown')
  expect(row.measurements[0]!.gap).toBeCloseTo(0, 3)
})
