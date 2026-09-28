#!/usr/bin/env node
/** Exact-time SVG probes. Geometry evidence is never artistic approval. */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname, join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { z } from 'zod'
const finite = z.number().finite(), time = finite.min(0).max(3600)
const schema = z.object({
  version: z.literal(1),
  points: z.record(z.string().min(1), z.object({ target: z.string().min(1), local: z.tuple([finite, finite]) }).strict()),
  events: z.array(z.object({
    id: z.string().regex(/^[a-zA-Z0-9_-]+$/), time,
    pairs: z.array(z.tuple([z.string(), z.string()])).default([]),
    supports: z.array(z.object({ point: z.string(), referenceTime: time }).strict()).default([]),
  }).strict()).min(1).max(256),
}).strict()
const hash = (v: string | Buffer) => createHash('sha256').update(v).digest('hex')
async function main() {
  const [input, motionFile, eventsFile, output, sizeArg = '512', ...extra] = process.argv.slice(2)
  if (!input || !motionFile || !eventsFile || !output || extra.length) throw Error('Usage: motion-events.mts <source.svg|project.json|source.xml> <motion.json|-> <events.json> <NEW output directory> [size=512]')
  const size = Number(sizeArg)
  if (!Number.isInteger(size) || size < 128 || size > 2048) throw Error('Size must be an integer 128–2048')
  const source = await readFile(resolve(input), 'utf8'), eventText = await readFile(resolve(eventsFile), 'utf8')
  const spec = schema.parse(JSON.parse(eventText))
  if (!Object.keys(spec.points).length) throw Error('At least one point is required')
  if (new Set(spec.events.map(e => e.id)).size !== spec.events.length) throw Error('Duplicate event ID')
  for (const event of spec.events) for (const name of [...event.pairs.flat(), ...event.supports.map(s => s.point)]) if (!Object.hasOwn(spec.points, name)) throw Error(`Unknown point ${name}`)
  const motionText = motionFile === '-' ? undefined : await readFile(resolve(motionFile), 'utf8')
  const motion = motionText === undefined ? undefined : JSON.parse(motionText)
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = resolve(output)
  await mkdir(out) // Deliberately refuse all existing output directories.
  const server = await createServer({ configFile: join(root, 'web/studio.vite.config.ts'), logLevel: 'silent', server: { host: '127.0.0.1', port: 0, open: false } })
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
  try {
    await server.listen()
    const address = server.httpServer!.address()
    if (!address || typeof address === 'string') throw Error('Missing capture server')
    browser = await chromium.launch({ headless: true, ...(process.env.MOTION_BROWSER_CHANNEL ? {channel: process.env.MOTION_BROWSER_CHANNEL} : {}) })
    const page = await browser.newPage({ viewport: {width: size, height: size}, deviceScaleFactor: 1, reducedMotion: 'no-preference' })
    const browserErrors: string[] = []
    page.on('pageerror', e => browserErrors.push(e.message))
    await page.goto(`http://127.0.0.1:${address.port}/motion-capture.html`)
    await page.waitForFunction(() => Boolean((window as any).motionCapture))
    const loaded = await page.evaluate(async p => (window as any).motionCapture.load(p), { source, motion, kind: extname(input).toLowerCase() === '.json' ? 'json' : /<svg(?:\s|>)/i.test(source) ? 'svg' : 'moonxml' })
    if (loaded.project.asset.kind !== 'svg') throw Error('Element-local event probes require native SVG; mesh screen points are not supported')
    async function sample(t: number) {
      return page.evaluate(({t, points}) => {
        (window as any).motionCapture.seek(t)
        const elements = Array.from(document.querySelectorAll<SVGGraphicsElement>('#stage svg, #stage svg [id]'))
        return Object.fromEntries(Object.entries(points).map(([name, p]) => {
          const matches = elements.filter(el => el.id === p.target)
          if (matches.length !== 1 || typeof matches[0]!.getScreenCTM !== 'function' || matches[0]!.closest('defs,clipPath,mask,pattern,marker')) throw Error(`Unknown, ambiguous, or non-rendered SVG target ${p.target}`)
          const matrix = matches[0]!.getScreenCTM()
          if (!matrix) throw Error(`No screen transform for ${p.target}`)
          const v = new DOMPoint(...p.local).matrixTransform(matrix)
          if (![v.x,v.y].every(Number.isFinite)) throw Error(`Nonfinite point ${name}`)
          return [name, {x:v.x,y:v.y}]
        }))
      }, {t, points: spec.points})
    }
    const times = [...new Set(spec.events.flatMap(e => [e.time, ...e.supports.map(s => s.referenceTime)]))].sort((a,b) => a-b)
    const first = new Map<number, Awaited<ReturnType<typeof sample>>>()
    for (const t of times) first.set(t, await sample(t))
    const determinismChecks: {time:number; pass:string; maxDeltaPx:number}[] = []
    for (const [pass, order] of [['backward', [...times].reverse()], ['repeat', times]] as const) for (const t of order) {
      const again = await sample(t), expected = first.get(t)!
      const maxDeltaPx = Math.max(...Object.keys(expected).map(k => Math.hypot(again[k]!.x-expected[k]!.x, again[k]!.y-expected[k]!.y)))
      determinismChecks.push({time:t, pass, maxDeltaPx})
    }
    const distance = (a: {x:number;y:number}, b:{x:number;y:number}) => Math.hypot(a.x-b.x,a.y-b.y)
    const frames = [], images: string[] = []
    for (const event of spec.events) {
      const positions = await sample(event.time)
      const path = join(out, `${event.id}.png`), buffer = await page.locator('#stage').screenshot({path, omitBackground: true})
      images.push(buffer.toString('base64'))
      frames.push({id:event.id, time:event.time, path, sha256:hash(buffer), positions,
        pairs:event.pairs.map(([a,b]) => ({a,b,gapPx:distance(positions[a]!,positions[b]!)})),
        supports:event.supports.map(s => ({...s,referencePosition:first.get(s.referenceTime)![s.point], driftPx:distance(positions[s.point]!, first.get(s.referenceTime)![s.point]!)}))})
    }
    const sheet = await page.evaluate(async ({images,size,labels}) => {
      const cols = Math.min(4,images.length), canvas = document.createElement('canvas')
      canvas.width=cols*size; canvas.height=Math.ceil(images.length/cols)*(size+28)
      const c=canvas.getContext('2d')!; c.fillStyle='#f3eee4'; c.fillRect(0,0,canvas.width,canvas.height)
      for (let i=0;i<images.length;i++) {const img=new Image(); img.src=`data:image/png;base64,${images[i]}`; await img.decode(); const x=i%cols*size,y=Math.floor(i/cols)*(size+28); c.drawImage(img,x,y);c.fillStyle='#111';c.font='14px sans-serif';c.fillText(labels[i]!,x+8,y+size+19)}
      return canvas.toDataURL('image/png').split(',')[1]!
    }, {images,size,labels:spec.events.map(e => `${e.id}: ${e.time}s`)})
    await writeFile(join(out,'events.png'),Buffer.from(sheet,'base64'))
    const diagnostics = await page.evaluate(() => (window as any).motionCapture.diagnostics)
    const deterministic = determinismChecks.every(c => c.maxDeltaPx <= 1e-7)
    const ok = deterministic && diagnostics.length===0 && browserErrors.length===0
    const report = {version:1,ok,authority:'geometry-diagnostics-only-not-artistic-approval',metricScope:'SVG local points transformed by full screen CTM; capture pixels at device scale 1', viewport:{width:size,height:size}, inputsSha256:{source:hash(source),events:hash(eventText),...(motionText===undefined?{}:{motion:hash(motionText)})},points:spec.points,frames,contactSheet:join(out,'events.png'),deterministic,determinismChecks,diagnostics,browserErrors,warnings:loaded.warnings,visualReview:'pending'}
    await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
    console.log(JSON.stringify({ok,report:join(out,'report.json')}))
    if(!ok) process.exitCode=2
  } finally {await browser?.close(); await server.close()}
}
main().catch(e => {console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1})
