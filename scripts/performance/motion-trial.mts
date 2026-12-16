import { z } from 'zod'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { buildSync } from 'esbuild'
import { emptyMotion, sampleKeys } from '../../src/motion/core'
import { parseFilm } from '../../src/film/core'
import { keyTrack, group } from './switch.mts'
import type { FilmController } from '../../src/film/player'
import type { Point } from '../../src/motion/spaces'

const keys = (limit: number) =>
  z
    .array(
      z.tuple([
        z.number().int().min(0).max(47),
        z.number().finite().min(-limit).max(limit),
      ]),
    )
    .min(1)
    .max(15)
    .refine(
      (a) =>
        a[0]![0] === 0 &&
        a[0]![1] === 0 &&
        a.every((v, i) => !i || v[0] > a[i - 1]![0]),
    )
const shot = z
  .object({
    id: z.string(),
    pivot: z.tuple([
      z.number().finite().min(0).max(480),
      z.number().finite().min(0).max(270),
    ]),
    x: keys(210),
    y: keys(90),
    tilt: keys(28),
    flag: keys(48),
  })
  .strict()
const answer = z
  .object({
    ticket: z.string(),
    shots: z.array(shot).length(7),
    notes: z.string().max(3000),
    repairs: z.array(z.string().max(1500)).max(32),
  })
  .strict()
interface Task {
  id: string
  rivet: Point
  translation: Point
  heightAboveRivet: number
  contact: [number, number, number][]
  holdsInclusive: Point[]
}
const ink = '#18213d'
const path = (d: string, c: string, w = 0) =>
  `<path d="${d}" fill="${c}" stroke="${w ? ink : 'none'}" stroke-width="${w}"/>`
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  r = 0,
  s = 0,
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}" stroke="${s ? ink : 'none'}" stroke-width="${s}"/>`
const dot = (x: number, y: number, r: number, c: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const at = (x: number, y: number, s: string) =>
  `<g transform="translate(${x} ${y})">${s}</g>`
function make(t: Task, s: z.infer<typeof shot>) {
  const [dx, dy] = t.translation,
    [u, v] = t.rivet,
    x = u + dx,
    y = v + dy,
    h = t.heightAboveRivet
  const color = y === 151 ? '#ff9456' : '#69e0cf',
    trim = y === 151 ? '#b44148' : '#177b99',
    gold = '#ffd565'
  const [first, ,] = t.contact[0]!
  const cargo = ['light', 'heavy', 'pickup'].includes(t.id),
    press = t.id === 'press',
    ride = t.id === 'camera'
  const bg =
    `<defs><linearGradient id="twilight" x2="0" y2="1"><stop stop-color="#303260"/><stop offset="1" stop-color="#cb7390"/></linearGradient></defs>` +
    box(-120, -100, 720, 470, 'url(#twilight)') +
    dot(378, 68, 52, '#ffbc83') +
    Array.from(
      { length: 25 },
      (_, i) =>
        dot((i * 37) % 480, (i * 19) % 110, 1, '#ffe3be') +
        at(
          i * 25 - 60,
          150 - ((i * 13) % 50),
          box(0, 0, 24, 130, '#604773') +
            box(6, 8, 4, 6, '#fbb883') +
            box(14, 8, 4, 6, '#e48b86'),
        ),
    ).join('') +
    box(-80, 187, 650, 115, '#3b3759') +
    box(-80, 183, 650, 5, ink) +
    box(-80, 215, 650, 7, '#ae6678') +
    Array.from({ length: 16 }, (_, i) =>
      path(`M${i * 40 - 42} 236l-8 6h21l8-6Z`, '#786084'),
    ).join('')
  const flag = group(
    'flag',
    at(
      -27,
      -h + 19,
      path('M2 -5Q-20 -11 -39 -4L-29 4L-42 11Q-18 3 2 7Z', '#e95168', 3) +
        path('M-6 -2L-25 -3L-18 0L-24 4L-6 2Z', gold),
    ),
  )
  const shell = group(
    'shell',
    at(
      dx,
      dy,
      at(
        u,
        v,
        flag +
          box(-31, -h + 1, 63, h + 13, trim, 17, 4) +
          box(-32, -h + 1, 64, h - 13, color, 17, 4) +
          box(-20, -h + 12, 54, 29, ink, 11) +
          dot(3, -h + 25, 6, '#c8fff6') +
          dot(23, -h + 25, 5, '#c8fff6') +
          box(-30, -h + 11, 6, 21, gold, 3) +
          path('M-17 -16H12L4 -7H-8Z', gold) +
          dot(-27, -h + 19, 5, ink),
      ),
    ),
  )
  const arm = at(
    x,
    y,
    box(-4, -7, 84, 15, ink, 7) +
      box(1, -3, 72, 6, '#7091b2', 3) +
      box(59, -10, 18, 21, color, 4, 3) +
      path('M76 -6L87 -10H94L90 -4H85V4H91L94 9H83L76 6Z', gold, 2) +
      dot(0, 0, 12, ink) +
      dot(0, 0, 7, gold) +
      dot(0, 0, 3, trim),
  )
  const contactArt = cargo
    ? box(0, -12, 54, 51, '#ee6057', 5, 3) +
      box(0, -12, 54, 13, gold, 3, 3) +
      box(32, -11, 7, 49, ink) +
      box(4, 10, 21, 13, '#fff5ce', 1)
    : press
      ? box(0, -21, 17, 42, '#ee5266', 6, 4) +
        box(16, -12, 32, 24, '#758eb1', 1, 3)
      : ride
        ? box(0, -25, 43, 50, '#26beae', 5, 4) +
          box(6, -8, 31, 9, ink, 3) +
          dot(19, 13, 4, gold)
        : ''
  const prop = group('prop', at(x + 84, y, contactArt))
  const legs = [0, 1]
    .map((i) => {
      const cx = x + (i ? 16 : -16)
      return (
        group(
          'leg' + i,
          at(
            cx,
            y,
            box(-7, 9, 14, 60, '#617098', 5, 4) +
              box(-12, 12, 24, 19, trim, 6, 3),
          ),
        ) +
        group(
          'foot' + i,
          at(
            cx,
            223,
            box(-14, -15, 33, 15, ink, 5) + box(-11, -13, 26, 6, color, 2),
          ),
        )
      )
    })
    .join('')
  const scene =
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270" stroke-linejoin="round" stroke-linecap="round">` +
    bg +
    (press ? box(x + 185, y - 49, 27, 115, ink, 6) : '') +
    group('runner', legs + box(x - 28, y - 9, 57, 34, ink, 13) + shell) +
    prop +
    group('fork', arm) +
    '</svg>'
  const tracks = ['runner', 'fork'].flatMap((n) => [
    keyTrack(n, 'x', s.x),
    keyTrack(n, 'y', s.y),
  ])
  tracks.push(
    keyTrack('shell', 'rotation', s.tilt, s.pivot),
    keyTrack('flag', 'rotation', s.flag, [x - 27, y - h + 19]),
  )
  const goals = t.contact
  for (const k of ['x', 'y'] as const)
    tracks.push(
      keyTrack(
        'prop',
        k,
        goals.map(([f, a, b]) => [f, k === 'x' ? a - x : y - b]),
      ),
    )
  const travel = tracks[0]!
  for (const i of [0, 1]) {
    const stride = Array.from({ length: 48 }, (_, f) => {
      const run = sampleKeys(travel.keys, f / 24)
      const phase = (Math.PI * run) / 32 + i * Math.PI
      return {
        f,
        d: Math.sin(phase) * 9,
        h: Math.max(0, Math.sin(phase)) * 8,
        up: sampleKeys(tracks[1]!.keys, f / 24),
      }
    })
    const walk = stride.map(({ f, d }) => [f, d])
    tracks.push(
      keyTrack('leg' + i, 'x', walk),
      keyTrack('foot' + i, 'x', walk),
      keyTrack(
        'foot' + i,
        'y',
        stride.map(({ f, h, up }) => [f, h - up]),
      ),
      keyTrack(
        'leg' + i,
        'scaleY',
        stride.map(({ f, h, up }) => [
          f,
          Math.max(0.2, (223 - y - 18 + up - h) / 60),
        ]),
        [x, y + 9],
      ),
    )
  }
  const durationFrames = 48
  const film = parseFilm({
    version: 1,
    id: 'motion',
    title: 'Night shift',
    width: 480,
    height: 270,
    fps: 24,
    background: ink,
    projects: {
      shot: {
        version: 1,
        source: { kind: 'svg', text: scene },
        asset: { kind: 'svg', source: scene },
        motion: { ...emptyMotion(), tracks, previewDuration: 2 },
      },
    },
    shots: [
      {
        id: 'motion',
        project: 'shot',
        durationFrames,
        camera: ride
          ? [
              { frame: 0, x: 211, y: 135, scale: 1.04 },
              { frame: 26, x: 240, y: 121, scale: 1.2 },
              { frame: 40, x: 269, y: 135, scale: 1.08 },
            ]
          : [{ frame: 0, x: 240, y: 135, scale: 1 }],
      },
    ],
  })
  return { film, marks: { x, y, h, first, last: goals.at(-1)![0] } }
}

declare global {
  interface Window {
    audition: typeof import('../../src/film/player')
    sessions: FilmController[]
  }
}
type Test = ReturnType<typeof make>
const hash = (s: string | Buffer) =>
  createHash('sha256').update(s).digest('hex')
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
async function render(dir: string, out: string) {
  const req = read(join(dir, 'request.json')),
    data = answer.parse(read(join(dir, 'answer.json')))
  if (
    req.ticket !== data.ticket ||
    new Set(data.shots.map((s) => s.id)).size !== 7
  )
    throw Error('Ticket or cast mismatch')
  const cases: Task[] = req.cases
  const tests = cases.map((t) =>
    make(
      t,
      data.shots.find((s) => s.id === t.id)!,
    ),
  )
  mkdirSync(out)
  const code = buildSync({
    entryPoints: [
      fileURLToPath(new URL('../../src/film/player.ts', import.meta.url)),
    ],
    write: false,
    bundle: true,
    globalName: 'audition',
    platform: 'browser',
  }).outputFiles[0]!.text
  const browser = await chromium.launch({
    args: ['--disable-partial-raster', '--disable-gpu'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 810 },
    })
    await page.route('**/*', (r) => r.abort())
    await page.setContent(
      '<style>*{margin:0}body{background:#131a34;display:grid;grid-template-columns:repeat(3,480px)}main{position:relative;width:480px;height:270px}</style>',
    )
    // tsx annotates named callbacks serialized by Playwright.
    await page.addScriptTag({ content: 'window.__name = fn => fn;' + code })
    await page.evaluate(async (tests: Test[]) => {
      window.sessions = []
      for (const t of tests) {
        const host = document.createElement('main')
        document.body.append(host)
        window.sessions.push(
          await window.audition.createFilm(host, t.film, {
            observeVisibility: false,
          }),
        )
      }
    }, tests)
    const seek = async (frame: number) =>
      page.evaluate(
        async ({ frame, marks }) => {
          await Promise.all(window.sessions.map((p) => p.seek(frame / 24)))
          return marks.map(({ x, y, h, first, last }, i) => {
            const host = document.querySelectorAll('main')[i]!
            const view = host.getBoundingClientRect()
            const at = (id: string, u: number, v: number) => {
              const el = host.querySelector<SVGGraphicsElement>('#' + id)!
              const q = new DOMPoint(u, v).matrixTransform(el.getScreenCTM()!)
              return [q.x - view.left, q.y - view.top] as Point
            }
            const dist = (p: Point, q: Point) =>
              Math.hypot(p[0] - q[0], p[1] - q[1])
            const pin = dist(at('runner', x, y), at('shell', x, y))
            const grip = dist(at('prop', x + 84, y), at('fork', x + 84, y))
            const corners = [-36, 36].flatMap((u) =>
              [-h, 14].map((v) => at('shell', x + u, y + v)),
            )
            const lost = corners.some(
              ([a, b]) => a < 0 || a > 480 || b < 0 || b > 270,
            )
            const flag = at('flag', x - 69, y - h + 30)
            const pose = [...corners.flat(), ...flag, ...at('fork', x + 84, y)]
            if (
              !pose.every(Number.isFinite) ||
              window.sessions[i]!.diagnostics.length
            )
              throw Error('Player diagnostic or invalid position')
            return {
              pin,
              grip: frame >= first && frame <= last ? grip : null,
              lost,
              pose,
            }
          })
        },
        { frame, marks: tests.map((t) => t.marks) },
      )
    const frames: Awaited<ReturnType<typeof seek>>[] = [],
      hashes = []
    for (let i = 0; i < 48; i++) {
      frames.push(await seek(i))
      const png = await page.screenshot({ path: join(out, i + '.png') })
      hashes.push(hash(png))
    }
    for (let i = 47; i >= 0; i--) {
      if (JSON.stringify(await seek(i)) !== JSON.stringify(frames[i]))
        throw Error('Seek drift ' + i)
    }
    const result = cases.map((t, j) => {
      const rows = frames.map((r) => r[j]!)
      const miss = rows.filter((r) => r.grip !== null && r.grip > 0.5).length
      const peak = Math.max(...rows.map((r) => r.grip ?? 0))
      const pin = Math.max(...rows.map((r) => r.pin))
      const lost = rows.filter((r) => r.lost).length
      const drift = (a: number, b: number, from: number, to: number) =>
        Math.max(
          ...rows
            .slice(a, b + 1)
            .flatMap((r) =>
              r.pose
                .slice(from, to)
                .map((v, k) => Math.abs(v - rows[a]!.pose[k + from]!)),
            ),
        )
      const holds = [...t.holdsInclusive, [40, 47] as Point].filter(
        ([a, b]) => drift(a, b, 0, 12) > 0.01,
      ).length
      const delayed =
        t.id !== 'overlap' ||
        (drift(26, 40, 0, 8) <= 0.01 && drift(26, 40, 8, 10) > 0.5)
      const tilt = Math.max(
        ...data.shots
          .find((s) => s.id === t.id)!
          .tilt.map(([, v]) => Math.abs(v)),
      )
      const film = JSON.stringify(tests[j]!.film)
      writeFileSync(join(out, t.id + '.film.json'), film)
      return {
        id: t.id,
        film: hash(film),
        checked: rows.filter((r) => r.grip !== null).length,
        miss,
        peak,
        pin,
        lost,
        holds,
        delayed,
        tilt,
        passed: !miss && pin <= 0.5 && !lost && !holds && delayed && tilt >= 6,
      }
    })
    writeFileSync(
      join(out, 'results.json'),
      JSON.stringify({
        result,
        hashes,
        frames,
        browser: browser.version(),
        node: process.version,
        answer: hash(readFileSync(join(dir, 'answer.json'))),
        renderer: hash(readFileSync(fileURLToPath(import.meta.url))),
      }),
    )
    console.log(
      dir,
      result.filter((r) => !r.passed).map((r) => r.id),
    )
  } finally {
    await browser.close()
  }
}
for (const folder of process.argv.slice(2))
  await render(folder, join(folder, 'render'))
