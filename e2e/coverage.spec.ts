import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync, readFileSync } from 'node:fs'
import { emptyMotion } from '../src/motion/core'
import { parseFilm } from '../src/film/core'
import {
  inspectCoverage,
  coverageCommand,
} from '../scripts/review/coverage-cli.mts'

const spec = {
  id: 'inspection',
  shot: 'test',
  start: 0,
  end: 3,
  front: { target: 'front', point: [0, 0] },
  under: { target: 'under', point: [0, 0] },
  from: [-12, 0],
  to: [12, 0],
  edgePx: 1,
  minOverlap: 1,
  maxPivotPx: 0.1,
}
const plan = { version: 1, checks: [spec] }
function fixture(mode: string, scale = 1) {
  const ink =
    mode === 'hole' || mode === 'opening'
      ? 'M-24 -22H-5V22H-24Z M5 -22H24V22H5Z'
      : 'M-24 -22H24V22H-24Z'
  const fore =
    '<path id="front" fill="' +
    (mode === 'grey' ? '#808080' : '#ff7800') +
    '" d="' +
    ink +
    '" ' +
    (mode === 'mask' ? 'mask="url(#mask)"' : '') +
    '/>'
  const back =
    '<rect id="under" x="-25" y="-24" width="50" height="48" fill="#234385" ' +
    (mode === 'drift' ? 'transform="translate(5 0)"' : '') +
    '/>'
  const overlay =
    mode === 'hidden'
      ? '<rect width="320" height="180" fill="#333" pointer-events="none"/>'
      : ''
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><mask id="mask"><rect x="-30" y="-30" width="60" height="60" fill="white"/></mask></defs><g transform="translate(160 90) scale(-1 1)">' +
    (mode === 'order' ? fore + back : back + fore) +
    '</g>' +
    overlay +
    '</svg>'
  return parseFilm({
    version: 1,
    id: 'film',
    title: 'Hands',
    background: '#171519',
    fps: 24,
    width: 320 * scale,
    height: 180 * scale,
    projects: {
      p: {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: emptyMotion(),
      },
    },
    shots: [
      {
        id: 'test',
        project: 'p',
        durationFrames: 3,
        camera: [
          { frame: 0, x: 160 * scale, y: 90 * scale, scale: 1 },
          { frame: 2, x: 174 * scale, y: 90 * scale, scale: 1.25 },
        ],
      },
    ],
  })
}
test('coverage follows the mirrored drawing during a pan at two sizes', async ({
  page,
}) => {
  const a = await inspectCoverage(page, fixture('ok'), plan)
  const b = await inspectCoverage(page, fixture('grey', 2), plan)
  expect(a.ok).toBe(true)
  expect(b.ok).toBe(true)
  expect(a.sourceHash).not.toEqual(b.sourceHash)
  const frames = b.checks[0]!.frames
  expect(frames[0]!.points[0]![0]).toBeGreaterThan(frames[2]!.points[0]![0])
  expect(frames[0]!.samples).toBeGreaterThan(a.checks[0]!.frames[0]!.samples!)
})
test('aligned layer and fill defects fail separately from the pivot', async ({
  page,
}) => {
  for (const [fault, cause] of [
    ['order', 'Reversed layer order'],
    ['hole', 'Underlying paint shows through'],
    ['drift', 'Pivot separation'],
  ] as const) {
    const t = await inspectCoverage(page, fixture(fault), plan)
    expect(t.ok).toBe(false)
    const r = t.checks[0]!.frames[0]!
    expect(r.reason).toBe(cause)
    if (fault !== 'drift') expect(r.pivotPx).toBeLessThan(0.01)
    if (fault === 'hole') expect(r.changed).toBeGreaterThan(0)
  }
})
test('hidden, masked and unresolved drawings stay unverified', async ({
  page,
}) => {
  for (const fault of ['hidden', 'mask', 'missing']) {
    const t = await inspectCoverage(page, fixture(fault), {
      version: 1,
      checks: [
        {
          ...spec,
          under: {
            ...spec.under,
            target: fault === 'missing' ? 'missing' : 'under',
          },
          end: 1,
        },
      ],
    })
    expect(t.ok).toBe(false)
    expect(t.checks[0]!.summary.unverified).toBe(1)
  }
})
test('only the declared finger opening passes and the offline viewer can step back', async ({
  page,
}, info) => {
  const f = info.outputPath('hands.json'),
    p = info.outputPath('checks.json'),
    out = info.outputPath('review')
  writeFileSync(f, JSON.stringify(fixture('opening')))
  writeFileSync(
    p,
    JSON.stringify({
      version: 1,
      checks: [
        { ...spec, openings: [{ pose: 'fingers apart', start: 0, end: 2 }] },
      ],
    }),
  )
  await coverageCommand('coverage', [f, out, p])
  const report = JSON.parse(
    readFileSync(join(out, 'take-1/report.json'), 'utf8'),
  )
  expect(
    report.checks[0].frames.map((r: { status: string }) => r.status),
  ).toEqual(['allowed', 'allowed', 'fail'])
  await page.goto(pathToFileURL(join(out, 'index.html')).href)
  await page.click('#first')
  await expect(page.locator('#status0')).toContainText('fail')
  await page.click('#prev')
  await expect(page.locator('#reason0')).toContainText('fingers apart')
  await page.check('#hide')
  await expect(page.locator('#reason0')).toContainText('hidden')
  await page.click('#next')
  await expect(page.locator('#status0')).toContainText('fail')
})

test('the M87 wrist correction fixes painted coverage at frame 464 without moving the pivot', async ({
  page,
}) => {
  const { reachDemo } = await import('../scripts/review/reach-cli.mts')
  const { buildTake } = await import('../scripts/review/reach-session')
  const { switchTakes, control, fixtures, artwork, replaceArt } =
    await import('../scripts/performance/switch.mts')
  const { source, rig, edits } = await reachDemo()
  const { rest } = switchTakes(control())
  replaceArt(
    rest,
    artwork(rest).replace(
      /(<path d="M694 811[^>]*><\/path><path d="M703 830[^>]*><\/path>)/,
      '<g id="cuff-front">$1</g>',
    ),
  )
  const wrist = JSON.parse(
    readFileSync(new URL('coverage.json', fixtures), 'utf8'),
  ).checks[2]
  const request = { version: 1, checks: [{ ...wrist, start: 5, end: 6 }] }
  for (const [i, project] of [rest, source.projects.bridge!].entries()) {
    const { film } = buildTake(
      { ...source, projects: { bridge: project } },
      rig,
      edits,
    )
    const result = await inspectCoverage(page, film, request)
    const row = result.checks[0]!.frames[0]!
    expect(row.projectFrame).toBe(464)
    expect(row.pivotPx).toBeLessThan(0.01)
    expect(row.status).toBe(i ? 'pass' : 'fail')
    expect(row.reason).toBe(i ? 'Coverage intact' : 'Reversed layer order')
  }
})
