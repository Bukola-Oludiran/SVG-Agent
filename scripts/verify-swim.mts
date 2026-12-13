import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { parseFilm, totalFrames, evaluateFilm } from '../src/film/core'
import { compileMotion, sampleKeys } from '../src/motion/core'
import { compileSwim, swimSchema } from '../src/motion/swim'

const [dir, player] = process.argv.slice(2)
if (!dir || !player)
  throw Error('Supply study directory and packaged film.html')
const read = (name: string) =>
  JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
const film = parseFilm(read('film.project'))
const n = totalFrames(film)
assert.equal(n, 432)
const { width, height, fps } = film
let velocityError = 0
const clips = Object.fromEntries(
  Object.entries(film.projects).map(([id, p]) => {
    const plan = swimSchema.parse(read(id + '.swim'))
    const { body, recipe } = plan
    const motion = compileMotion(p.motion)
    if (p.asset.kind !== 'svg' || !p.asset.pathRig)
      throw Error('Expected a vector rig')
    const bones = p.asset.pathRig.bones
    for (const t of motion.tracks.filter((t) => t.property === 'angle')) {
      const dt = recipe.period / 32
      const value = (time: number) => sampleKeys(t.keys, time)
      for (
        let time = recipe.period;
        time <= p.motion.previewDuration;
        time += recipe.period
      ) {
        assert.equal(value(0), value(time))
        velocityError = Math.max(
          velocityError,
          Math.abs(
            (value(dt) - value(0) - value(time) + value(time - dt)) / dt,
          ),
        )
      }
    }
    const revised = compileSwim(
      p,
      { ...plan, recipe: { ...recipe, amplitude: recipe.amplitude * 0.75 } },
      'stroke',
    )
    assert.ok(revised.report.changed.length > 0)
    const roots = (tracks: typeof motion.tracks) =>
      tracks.filter((t) => t.target === body.root)
    assert.deepEqual(
      roots(revised.project.motion.tracks),
      roots(p.motion.tracks),
    )
    return [id, { body, motion, bones }]
  }),
)
assert.deepEqual(read('ascent.swim').recipe, read('transfer.swim').recipe)
assert.ok(velocityError < 1e-6)
const expected = Array.from({ length: n }, (_, frame) => {
  const { projectId, motionTime, camera } = evaluateFilm(film, frame)
  const { body, bones, motion } = clips[projectId]!
  const samples = motion.sample(motionTime)
  const get = (target: string, property: string) =>
    samples.find((s) => s.target === target && s.property === property)!.value
  return {
    projectId,
    points: body.mounts.map((m) => {
      let [x, y] = m.point
      const turn = ([cx, cy]: [number, number], deg: number) => {
        const a = (deg * Math.PI) / 180,
          c = Math.cos(a),
          s = Math.sin(a),
          dx = x - cx,
          dy = y - cy
        x = cx + c * dx - s * dy
        y = cy + s * dx + c * dy
      }
      // Independent forward kinematics, then travel, viewBox offset and camera.
      let i = body.joints.findIndex((j) => j.name === m.joint)
      for (; i >= 0; i--) {
        const name = body.joints[i]!.bone
        turn(bones.find((b) => b.id === name)!.pivot, -get(name, 'angle'))
      }
      turn(body.origin, get(body.root, 'rotation'))
      x = width / 2 + (x + get(body.root, 'x') - camera.x) * camera.scale
      y = height / 2 + (y - get(body.root, 'y') - 240 - camera.y) * camera.scale
      const detail =
        projectId === 'transfer'
          ? undefined
          : (
              { eye: 'iris', fin: 'wing', farFin: 'distantFin' } as Record<
                string,
                string
              >
            )[m.name]
      const [u, v] = m.point
      return {
        name: m.name,
        target: detail ?? m.level?.target ?? m.group,
        u: detail ? (u - 960) / 960 : u,
        v: detail ? (960 - v) / 960 : v,
        x,
        y,
        limit: m.level?.limit,
      }
    }),
  }
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: width + 60, height: height + 60 },
  })
  await page.goto(pathToFileURL(player).href)
  await page.waitForFunction(
    () => !!(window as any).filmCapture?.player,
    null,
    { timeout: 10000 },
  )
  await page.addStyleTag({
    content: `body,main{margin:0;padding:0;max-width:none}main>*:not(#stage){display:none!important}#stage{width:${width}px;height:${height}px;border:0;box-shadow:none}`,
  })
  const result = await page.evaluate(
    async ({ expected, fps }) => {
      const api = (window as any).filmCapture
      const stage = document.getElementById('stage')!
      const maxDrift: Record<string, number> = {}
      const poses: string[] = []
      let maxTilt = 0
      for (let k = 0; k < expected.length * 2; k++) {
        const frame = k < expected.length ? k : 2 * expected.length - 1 - k
        await api.seek(frame / fps)
        const svg = Array.from(stage.querySelectorAll('svg')).find(
          (node) => getComputedStyle(node).visibility === 'visible',
        )!
        const rect = stage.getBoundingClientRect()
        const { projectId, points } = expected[frame]!
        const pose = []
        for (const p of points) {
          const matrix = svg
            .querySelector<SVGGraphicsElement>('#' + p.target)!
            .getScreenCTM()!
          const actual = new DOMPoint(p.u, p.v).matrixTransform(matrix)
          const key = projectId + '/' + p.name
          const drift = Math.hypot(
            actual.x - rect.left - p.x,
            actual.y - rect.top - p.y,
          )
          if (!(drift < 1))
            throw Error(key + ' drift ' + drift + ' at frame ' + frame)
          maxDrift[key] = Math.max(maxDrift[key] ?? 0, drift)
          if (p.limit !== undefined) {
            const tilt = Math.abs(
              (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI,
            )
            if (!(tilt <= p.limit + 0.0001)) throw Error('Temple tilt ' + tilt)
            maxTilt = Math.max(maxTilt, tilt)
          }
          pose.push(actual.x.toFixed(4), actual.y.toFixed(4))
        }
        if (k < expected.length) poses.push(pose.join(','))
        else if (poses[frame] !== pose.join(','))
          throw Error('Reverse mismatch ' + frame)
      }
      return { maxDrift, maxTilt, reverseFrames: poses.length }
    },
    { expected, fps },
  )
  // Mark each real anchor and its measured final-frame error on the composed pose.
  for (const frame of [72, 216, 360]) {
    await page.evaluate(
      async ({ frame, fps, marks }) => {
        await (window as any).filmCapture.seek(frame / fps)
        document.querySelectorAll('.probe').forEach((e) => e.remove())
        const stage = document.getElementById('stage')!
        const svg = Array.from(stage.querySelectorAll('svg')).find(
          (node) => getComputedStyle(node).visibility === 'visible',
        )!
        const rect = stage.getBoundingClientRect()
        for (const [i, p] of marks.entries()) {
          const a = new DOMPoint(p.u, p.v).matrixTransform(
            svg
              .querySelector<SVGGraphicsElement>('#' + p.target)!
              .getScreenCTM()!,
          )
          const x = a.x - rect.left,
            y = a.y - rect.top
          const node = document.createElement('div')
          node.className = 'probe'
          node.style.cssText =
            'position:absolute;width:18px;height:18px;border:3px solid #82ffed;border-radius:50%;transform:translate(-50%,-50%);left:' +
            x +
            'px;top:' +
            y +
            'px'
          const label = document.createElement('span')
          label.style.cssText =
            'position:absolute;white-space:nowrap;left:20px;font:20px system-ui;color:white;background:#071729;padding:6px;border-radius:4px;top:' +
            (i % 2 ? -44 : 10) +
            'px'
          label.textContent =
            p.name + ' · ' + Math.hypot(x - p.x, y - p.y).toFixed(4) + ' px'
          node.append(label)
          stage.append(node)
        }
      },
      { frame, fps, marks: expected[frame]!.points },
    )
    await page
      .locator('#stage')
      .screenshot({ path: join(dir, 'anchors-' + frame + '.png') })
  }
  const summary = {
    ...result,
    velocityError,
    units: 'document px, degrees, degrees/sec',
    maxError: Math.max(...Object.values(result.maxDrift)),
  }
  writeFileSync(
    join(dir, 'verification.json'),
    JSON.stringify(summary, null, 2),
  )
  console.log(summary)
} finally {
  await browser.close()
}
