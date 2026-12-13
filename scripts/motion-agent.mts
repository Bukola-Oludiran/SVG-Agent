#!/usr/bin/env node
/** Provider-free skill helper. Uses the real player; never waits for animation wall-clock time. */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { resolve, dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { summarizeEvidence, samePose } from '../src/motion/agent-evidence'
import type { PoseEvidence } from '../src/motion/agent-evidence'
import { analyzePrinciples, scaleMotion } from '../src/motion/principles'
import { parseMotion } from '../src/motion/schema'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const hash = (s: string | Buffer) =>
  createHash('sha256').update(s).digest('hex')
async function main() {
  const args = process.argv.slice(2),
    mode = args.shift()
  if (!['inspect', 'capture', 'rig'].includes(mode ?? ''))
    throw new Error(
      'Usage: motion-agent.mts inspect <source> | capture <source> <motion.json|-> <outDir> | rig <source> <rig.json> <outDir> [--motion file] [--frames 12] [--duration 6] [--size 512] [--prefix p1__] [--joints file] [--exaggerate 1.5] [--action action.json]',
    )
  const input = args.shift()
  if (!input) throw new Error('Missing source path')
  const configPath = mode === 'inspect' ? undefined : args.shift(),
    out = mode === 'inspect' ? undefined : args.shift()
  if (mode !== 'inspect' && (!configPath || !out))
    throw new Error('Missing configuration or output directory')
  const flags: Record<string, string> = {}
  while (args.length) {
    const key = args.shift()!,
      value = args.shift()
    if (
      ![
        '--frames',
        '--duration',
        '--size',
        '--prefix',
        '--joints',
        '--motion',
        '--exaggerate',
        '--action',
      ].includes(key) ||
      value === undefined
    )
      throw new Error(`Invalid option ${key}`)
    flags[key] = value
  }
  const count = Number(flags['--frames'] ?? 12),
    size = Number(flags['--size'] ?? 512)
  if (
    !Number.isInteger(count) ||
    count < 3 ||
    count > 48 ||
    !Number.isInteger(size) ||
    size < 128 ||
    size > 1024
  )
    throw new Error('Use 3–48 frames and a 128–1024 pixel viewport')
  const sourcePath = resolve(input),
    source = await readFile(sourcePath, 'utf8'),
    kind =
      extname(sourcePath).toLowerCase() === '.json'
        ? 'json'
        : /<svg(?:\s|>)/i.test(source)
          ? 'svg'
          : 'moonxml'
  let motion: unknown, rig: unknown, joints: unknown
  const hashes: Record<string, string> = { source: hash(source) }
  if (configPath && configPath !== '-') {
    const content = await readFile(resolve(configPath), 'utf8')
    hashes[mode === 'rig' ? 'rig' : 'motion'] = hash(content)
    if (mode === 'rig') rig = JSON.parse(content)
    else motion = JSON.parse(content)
  }
  if (flags['--motion']) {
    const content = await readFile(resolve(flags['--motion']), 'utf8')
    hashes.motion = hash(content)
    motion = JSON.parse(content)
  }
  if (flags['--joints']) {
    const content = await readFile(resolve(flags['--joints']), 'utf8')
    hashes.joints = hash(content)
    joints = JSON.parse(content)
    if (
      !Array.isArray(joints) ||
      joints.some(
        (c) =>
          typeof c.id !== 'string' ||
          typeof c.part !== 'string' ||
          typeof c.anchor !== 'string' ||
          ![c.partPoint, c.anchorPoint].every(
            (p) =>
              Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
          ),
      )
    )
      throw new Error('Invalid joint checks')
  }
  const exaggerate = flags['--exaggerate']
    ? Number(flags['--exaggerate'])
    : undefined
  if (exaggerate !== undefined) {
    if (mode === 'inspect')
      throw new Error('--exaggerate applies to captures, not inspection')
    // Motion embedded in a saved project is scaled the same way as a separate motion file.
    if (motion === undefined && kind === 'json')
      motion = (JSON.parse(source) as { motion?: unknown }).motion
    if (motion === undefined)
      throw new Error('--exaggerate needs a motion file or a project with motion')
    motion = scaleMotion(parseMotion(motion), exaggerate)
  }
  const outDir = out ? resolve(out) : undefined
  if (outDir) {
    try {
      await stat(join(outDir, 'report.json'))
      throw new Error(
        'Evidence already exists here; choose a new output directory',
      )
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    }
    await mkdir(outDir, { recursive: true })
  }
  const server = await createServer({
    configFile: join(root, 'web/studio.vite.config.ts'),
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false, open: false },
  })
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
  try {
    await server.listen()
    const address = server.httpServer!.address()
    if (!address || typeof address === 'string')
      throw new Error('Unable to bind capture server')
    browser = await chromium.launch({
      headless: true,
      ...(process.env.MOTION_BROWSER_CHANNEL
        ? { channel: process.env.MOTION_BROWSER_CHANNEL }
        : {}),
    })
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`http://127.0.0.1:${address.port}/motion-capture.html`)
    await page.waitForFunction(
      () => Boolean((window as any).motionCapture),
      undefined,
      { timeout: 30000 },
    )
    let loaded = await page.evaluate(
      async (payload) => (window as any).motionCapture.load(payload),
      { source, kind, motion, rig, joints, idPrefix: flags['--prefix'] },
    )
    let contactChecks: { ok: boolean }[] | undefined
    if (flags['--action']) {
      if (mode !== 'capture' || exaggerate !== undefined || flags['--prefix'])
        throw Error('--action requires capture without --prefix or --exaggerate')
      const { actionSchema, bakeReach, inspectReach } = await import('../src/motion/ik')
      const raw = await readFile(resolve(flags['--action']), 'utf8')
      hashes.action = hash(raw)
      const action = actionSchema.parse(JSON.parse(raw))
      const { report } = inspectReach(loaded.project, action)
      await writeFile(join(outDir!, 'reach-report.json'), JSON.stringify(report, null, 2), {flag:'wx'})
      if (!report.canBake) throw Error('Blocked contact. See reach-report.json for the frame and suggested repair.')
      const {project} = bakeReach(loaded.project, action)
      await writeFile(join(outDir!, 'action.json'), raw, {flag:'wx'})
      await writeFile(join(outDir!, 'rest.project.json'), JSON.stringify(loaded.project,null,2), {flag:'wx'})
      const previous = loaded.warnings
      loaded = await page.evaluate(
        async (payload) => (window as any).motionCapture.load(payload),
        { source:JSON.stringify(project), kind:'json', joints },
      )
      loaded.warnings = [...new Set([...previous,...loaded.warnings])]
      if (action.grip || action.plants?.length)
        contactChecks = await page.evaluate(a => (window as any).motionCapture.contacts(a),action)
    }
    if (mode === 'inspect') {
      console.log(
        JSON.stringify({
          ok: true,
          source: sourcePath,
          targets: loaded.targets,
          warnings: loaded.warnings,
          metricScope: loaded.metricScope,
        }),
      )
      return
    }
    const duration = Number(
      flags['--duration'] ?? loaded.project.motion.previewDuration,
    )
    if (!Number.isFinite(duration) || duration <= 0 || duration > 3600)
      throw new Error(
        'Duration must be greater than zero and at most 3600 seconds',
      )
    const projectPath = join(outDir!, 'project.json'),
      motionPath = join(outDir!, 'motion.json')
    await writeFile(projectPath, JSON.stringify(loaded.project, null, 2) + '\n')
    await writeFile(
      motionPath,
      JSON.stringify(loaded.project.motion, null, 2) + '\n',
    )
    const rest: PoseEvidence = await page.evaluate(() =>
      (window as any).motionCapture.rest(),
    )
    await page
      .locator('#stage')
      .screenshot({ path: join(outDir!, 'rest.png'), omitBackground: true })
    const poses: PoseEvidence[] = [],
      screenshots: string[] = [],
      frames: { time: number; path: string; sha256: string }[] = []
    for (let i = 0; i < count; i++) {
      const time = (duration * i) / (count - 1)
      poses.push(
        await page.evaluate((t) => (window as any).motionCapture.seek(t), time),
      )
      const path = join(outDir!, `frame-${String(i).padStart(3, '0')}.png`),
        buffer = await page
          .locator('#stage')
          .screenshot({ path, omitBackground: true })
      screenshots.push(buffer.toString('base64'))
      frames.push({ time, path, sha256: hash(buffer) })
    }
    await page.evaluate(() => (window as any).motionCapture.seek(0))
    const repeated: PoseEvidence = await page.evaluate(
      (t) => (window as any).motionCapture.seek(t),
      duration,
    )
    const diagnostics = await page.evaluate(
      () => (window as any).motionCapture.diagnostics,
    )
    const images = await page.evaluate(
      async ({ images, times, size }) => {
        const decoded = await Promise.all(
          images.map(async (data) => {
            const img = new Image()
            img.src = `data:image/png;base64,${data}`
            await img.decode()
            return img
          }),
        )
        const cols = Math.min(4, images.length),
          sheet = document.createElement('canvas')
        sheet.width = cols * size
        sheet.height = Math.ceil(images.length / cols) * (size + 26)
        const ctx = sheet.getContext('2d')!
        ctx.fillStyle = '#e9edf2'
        ctx.fillRect(0, 0, sheet.width, sheet.height)
        decoded.forEach((img, i) => {
          const x = (i % cols) * size,
            y = Math.floor(i / cols) * (size + 26)
          ctx.drawImage(img, x, y, size, size)
          ctx.fillStyle = '#17202d'
          ctx.font = '14px sans-serif'
          ctx.fillText(`${times[i]!.toFixed(3)} s`, x + 10, y + size + 18)
        })
        const onion = document.createElement('canvas')
        onion.width = size
        onion.height = size
        const oc = onion.getContext('2d')!
        oc.globalAlpha = 1 / Math.max(3, images.length)
        decoded.forEach((img) => oc.drawImage(img, 0, 0, size, size))
        return {
          sheet: sheet.toDataURL('image/png').split(',')[1]!,
          onion: onion.toDataURL('image/png').split(',')[1]!,
        }
      },
      { images: screenshots, times: frames.map((f) => f.time), size },
    )
    const sheetPath = join(outDir!, 'frames.png'),
      onionPath = join(outDir!, 'onion.png')
    await writeFile(sheetPath, Buffer.from(images.sheet, 'base64'))
    await writeFile(onionPath, Buffer.from(images.onion, 'base64'))
    const principles = analyzePrinciples(loaded.project.motion, duration)
    const measurements = summarizeEvidence(rest, poses),
      deterministic = samePose(poses.at(-1)!, repeated)
    const ok =
      (contactChecks?.every(c=>c.ok) ?? true) &&
      deterministic &&
      diagnostics.length === 0 &&
      errors.length === 0 &&
      measurements.joints.every((j) => j.maxExcessGapPx < 1)
    const report = {
      version: 1,
      ok,
      source: sourcePath,
      inputsSha256: hashes,
      projectSha256: hash(JSON.stringify(loaded.project)),
      viewport: { width: size, height: size },
      duration,
      frameCount: count,
      frames,
      contactSheet: sheetPath,
      onion: onionPath,
      rest: join(outDir!, 'rest.png'),
      project: projectPath,
      motion: motionPath,
      metricScope: loaded.metricScope,
      ...(exaggerate !== undefined ? { exaggerate } : {}),
      ...(contactChecks ? {contactChecks} : {}),
      ...measurements,
      principles,
      deterministic,
      diagnostics,
      browserErrors: errors,
      warnings: loaded.warnings,
      jointChecks: loaded.checks,
      visualReview: 'pending',
      authority: 'local-smoke-evidence-only',
    }
    const reportPath = join(outDir!, 'report.json')
    await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n')
    console.log(
      JSON.stringify({
        ok,
        report: reportPath,
        frames: sheetPath,
        onion: onionPath,
        project: projectPath,
        motion: motionPath,
        visualReview: 'pending',
        diagnostics,
        principleWarnings: principles.warnings,
      }),
    )
    if (!ok) process.exitCode = 2
  } finally {
    await browser?.close()
    await server.close()
  }
}
main().catch((error) => {
  console.log(
    JSON.stringify({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }),
  )
  process.exitCode = 1
})
