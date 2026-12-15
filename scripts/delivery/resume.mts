import { join } from 'node:path'
import { mkdirSync, readFileSync, statSync } from 'node:fs'
import { digest } from '../../src/project/exchange'
import { atomic, readJson } from '../../src/film/delivery/package'
import { fingerprint, type Delivery } from '../../src/film/delivery/plan'
export interface CheckpointRenderer {
  engine: string
  environment: Record<string, string>
  memory(): { hostPeak: number; browserPeak: number }
  mount(): Promise<{
    seek(frame: number): Promise<void>
    capture(frame: number): Promise<Buffer>
    close(): Promise<void>
  }>
}

export type Frame = { frame: number; hash: string; file: string; size: number }
export function frameBytes(cache: string, f: Frame) {
  if (!/^[a-f0-9]{64}\/[0-9]+\.png$/.test(f.file))
    throw Error('Invalid frame path')
  const bytes = readFileSync(join(cache, f.file))
  if (bytes.length !== f.size || digest(bytes) !== f.hash)
    throw Error('Frame integrity failure')
  return bytes
}
export function validateFrames(frames: Frame[], length: number) {
  if (frames.length !== length || frames.some((f, i) => f.frame !== i))
    throw Error('Missing or duplicate frame')
}
export async function resume(
  d: Pick<Delivery, 'chunks' | 'length' | 'revision'>,
  cache: string,
  r: CheckpointRenderer,
  options: {
    stopAfter?: number
    workers?: number
    interrupt?: 'capture' | 'joins'
  } = {},
) {
  const started = performance.now()
  mkdirSync(cache, { recursive: true })
  const { engine, environment } = r
  const chunks = d.chunks.map((chunk) => {
    const key = fingerprint({ source: chunk.source, engine, environment })
    const dir = join(cache, key)
    const file = (frame: number) => key + '/' + frame + '.png'
    function check() {
      try {
        const { meta, hash } = readJson(join(dir, 'checkpoint.json'))
        if (
          hash !== fingerprint(meta) ||
          fingerprint({
            source: meta.source,
            engine: meta.engine,
            environment: meta.environment,
          }) !== key ||
          meta.frames.length !== chunk.end - chunk.start
        )
          return
        for (const [i, f] of meta.frames.entries()) {
          if (f.frame !== chunk.start + i || f.file !== file(f.frame)) return
          frameBytes(cache, f)
        }
        return meta.frames as Frame[]
      } catch {
        return
      }
    }
    return { ...chunk, dir, key, file, frames: check() }
  })
  const missing = chunks.filter((c) => !c.frames)
  const hits = chunks.length - missing.length
  const queue = missing.slice(0, options.stopAfter ?? missing.length)
  let interrupted = false
  async function worker() {
    while (queue.length && !interrupted) {
      const c = queue.shift()!
      mkdirSync(c.dir, { recursive: true })
      const p = await r.mount()
      try {
        const frames: Frame[] = []
        for (let frame = c.from; frame < c.to; frame++) {
          if (frame < c.start || frame >= c.end) {
            await p.seek(frame)
            continue
          }
          const bytes = await p.capture(frame)
          const file = c.file(frame)
          atomic(join(cache, file), bytes)
          frames.push({ frame, hash: digest(bytes), file, size: bytes.length })
          if (
            options.interrupt === 'capture' &&
            frames.length === Math.ceil((c.end - c.start) / 2)
          ) {
            interrupted = true
            return
          }
        }
        const meta = { source: c.source, engine, environment, frames }
        atomic(
          join(c.dir, 'checkpoint.json'),
          JSON.stringify({ meta, hash: fingerprint(meta) }),
        )
        c.frames = frames
      } finally {
        await p.close()
      }
    }
  }
  const workers =
    options.interrupt === 'capture'
      ? 1
      : Math.max(1, Math.min(4, options.workers ?? 3))
  const done = await Promise.allSettled(Array.from({ length: workers }, worker))
  for (const status of done)
    if (status.status === 'rejected') throw status.reason
  const completed = chunks.filter((c) => c.frames).length
  const metrics = () => ({
    elapsedMs: performance.now() - started,
    ...r.memory(),
    completed,
    hits,
    hitRate: hits / chunks.length,
    total: chunks.length,
  })
  if (interrupted || completed < chunks.length)
    return { complete: false as const, metrics: metrics() }
  const frames = chunks.flatMap((c) => c.frames!)
  validateFrames(frames, d.length)
  const joins: number[] = []
  const fresh = await r.mount()
  try {
    for (const c of chunks.slice(1)) {
      for (const at of [c.start - 1, c.start]) {
        const bytes = await fresh.capture(at)
        if (digest(bytes) !== frames[at]!.hash)
          throw Error('Clean join mismatch at ' + at)
        joins.push(at)
      }
      if (options.interrupt === 'joins')
        return { complete: false as const, metrics: metrics() }
    }
  } finally {
    await fresh.close()
  }
  const index = {
    version: 1,
    revision: d.revision,
    engine,
    environment,
    frames,
    joins,
    chunks: chunks.map(({ dir, file, frames, ...c }) => c),
  }
  const diskBytes =
    frames.reduce((n, f) => n + f.size, 0) +
    chunks.reduce(
      (n, c) => n + statSync(join(c.dir, 'checkpoint.json')).size,
      0,
    )
  const destination = join(cache, d.revision + '.json')
  atomic(destination, JSON.stringify(index))
  return {
    complete: true as const,
    index,
    metrics: {
      ...metrics(),
      diskBytes: diskBytes + statSync(destination).size,
    },
  }
}
