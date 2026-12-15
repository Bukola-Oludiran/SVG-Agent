// Only the author field named by the frozen task can change. Never execute
// agent-supplied scripts or interpolate arbitrary XML into the player.
import { z } from 'zod'
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { emptyMotion, parseProject } from '../../src/motion/core'
import { parseFilm } from '../../src/film/core'
import { parseTrace, analyzeTrace, type TraceFrame } from '../../src/film/trace'
import { group, keyTrack } from './switch.mts'
import { mount, sampleFrame } from '../review/trace-cli.mts'

const num = z.number().finite().min(-2000).max(2000)
const frame = z.number().int().min(0).max(31)
const point = z.tuple([num, num])
const layer = z
  .array(
    z.tuple([
      z.string().regex(/^[a-z][a-z0-9-]{0,50}$/),
      z.string().regex(/^#[a-fA-F0-9]{6}$/),
      z
        .string()
        .max(4096)
        .regex(/^[Mm][0-9MmLlHhVvCcSsQqTtAaZz., +-]+$/),
    ]),
  )
  .min(1)
  .max(96)
const ordered = (a: number[][]) =>
  a.every(([f], i) => (i ? f! > a[i - 1]![0]! : f === 0))
const camera = z
  .array(z.tuple([frame, num, num, z.number().min(1).max(3)]))
  .min(1)
  .max(32)
  .refine(ordered)
const keys = z
  .array(z.tuple([frame, num]))
  .min(1)
  .max(32)
  .refine(ordered)
const editable = {
  draw: layer,
  rig: point,
  animate: z.object({ x: keys, y: keys, rotation: keys }).strict(),
  direct: camera,
}
const scene = z
  .object({
    ...editable,
    back: layer,
    support: layer,
    tip: point,
    mark: point,
    contact: z.tuple([frame, z.number().int().min(1).max(32)]),
  })
  .strict()
const hash = (b: Buffer | string) =>
  createHash('sha256').update(b).digest('hex')
const dir = process.argv[2]!
const read = (s: string) =>
  JSON.parse(readFileSync(join(dir, s + '.json'), 'utf8'))
const save = (s: string, v: unknown) =>
  writeFileSync(join(dir, s + '.json'), JSON.stringify(v), { flag: 'wx' })
const { task } = read('request')
const role = z.enum(['draw', 'rig', 'animate', 'direct']).parse(task.role)
const data = scene.parse({ ...task.scene, [role]: read('response').edit })
const seen = new Set(['subject', 'support', 'back'])
function paths(items: z.infer<typeof layer>) {
  return items
    .map(([id, fill, d]) => {
      if (seen.has(id)) throw Error('Duplicate shape ' + id)
      seen.add(id)
      return `<path id="${id}" fill="${fill}" d="${d}"/>`
    })
    .join('')
}
const source =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270">' +
  group('back', paths(data.back)) +
  group('support', paths(data.support)) +
  group('subject', paths(data.draw)) +
  '</svg>'
const tracks = (['x', 'y', 'rotation'] as const).map((name) =>
  keyTrack(
    'subject',
    name,
    data.animate[name],
    name === 'rotation' ? data.rig : undefined,
  ),
)
const project = parseProject({
  version: 1,
  source: { kind: 'svg', text: source },
  asset: { kind: 'svg', source },
  motion: { ...emptyMotion(), previewDuration: 2, tracks },
})
const film = parseFilm({
  version: 1,
  id: 'study',
  title: 'Study',
  width: 480,
  height: 270,
  fps: 24,
  background: '#132138',
  projects: { study: project },
  shots: [
    {
      id: 'shot',
      project: 'study',
      durationFrames: 32,
      camera: data.direct.map(([frame, x, y, scale]) => ({
        frame,
        x,
        y,
        scale,
        ease: 'sine.inOut',
      })),
    },
  ],
})
const plan = parseTrace(
  {
    version: 1,
    start: 0,
    end: 32,
    pairs: [
      {
        id: 'contact',
        subject: { target: 'subject', point: data.tip },
        support: { target: 'support', point: data.mark },
        contacts: [data.contact],
        tolerance: 0.5,
      },
    ],
  },
  film,
)
save('film', film)
const browser = await chromium.launch({
  args: ['--disable-partial-raster', '--disable-gpu'],
})
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  await page.route('**/*', (route) => route.abort())
  await mount(page, film, plan)
  const frames: TraceFrame[] = [],
    hashes: string[] = [],
    mismatch: number[] = []
  for (let i = 0; i < 64; i++) {
    const f = i < 32 ? i : 63 - i
    const row = await sampleFrame(page, f)
    const pixels = await page.screenshot({ type: 'png' })
    if (i < 32) {
      frames.push(row)
      hashes.push(hash(pixels))
      writeFileSync(join(dir, f + '.png'), pixels, { flag: 'wx' })
    } else if (
      hash(pixels) !== hashes[f] ||
      JSON.stringify(row) !== JSON.stringify(frames[f])
    )
      mismatch.push(f)
  }
  const take = {
    label: 'take',
    sourceHash: hash(JSON.stringify(film)),
    plan,
    frames,
  }
  const metrics = analyzeTrace(take, 0)
  save('trace', {
    take,
    metrics,
    hashes,
    mismatch,
    chromium: browser.version(),
    node: process.version,
  })
} finally {
  await browser.close()
}
