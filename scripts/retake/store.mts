import { mkdirSync, readFileSync, linkSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { atomic } from '../../src/film/delivery/package'
import { fingerprint } from '../../src/film/continuity/schema'
import { reopen, type Source, type Journal } from '../../src/film/retake'

// Each generation has one immutable successor. A failed writer can leave
// an unreferenced object, but cannot replace a published generation.
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
export function recover(root: string, src: Source) {
  let head = 'initial',
    state: Journal | undefined
  for (let i = 0; i < 2048; i++) {
    let next
    try {
      next = read(join(root, head + '.next'))
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT')
        return { head, state: state ? reopen(src, state) : undefined }
      throw e
    }
    if (!/^[a-f0-9]{64}$/.test(next)) throw Error('Invalid generation')
    const v = read(join(root, next + '.json'))
    if (v.previous !== head || fingerprint(v) !== next)
      throw Error('Corrupt revision')
    state = v.state
    head = next
  }
  throw Error('History exceeds limit')
}
export function publish(
  root: string,
  src: Source,
  expected: string,
  j: Journal,
  interrupt = false,
) {
  mkdirSync(root, { recursive: true })
  if (recover(root, src).head !== expected) throw Error('Stale generation')
  const object = { previous: expected, state: reopen(src, j) },
    head = fingerprint(object)
  atomic(join(root, head + '.json'), JSON.stringify(object))
  if (interrupt) throw Error('Interrupted before publication')
  const candidate = join(root, randomUUID() + '.ready')
  atomic(candidate, JSON.stringify(head))
  linkSync(candidate, join(root, expected + '.next'))
  return head
}
