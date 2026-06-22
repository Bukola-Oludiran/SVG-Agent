// Snapshot undo/redo (the gorest pattern) — pure timeline behavior + snapshot immutability.
import { describe, it, expect } from 'vitest'
import { History } from '../src/edit/history'

describe('History — snapshot undo/redo', () => {
  it('walks the timeline (undo past the start / redo to the front)', () => {
    const h = new History({ n: 0 })
    h.commit({ n: 1 })
    h.commit({ n: 2 })
    expect(h.current).toEqual({ n: 2 })
    expect(h.canUndo).toBe(true)
    expect(h.canRedo).toBe(false)
    expect(h.undo()).toEqual({ n: 1 })
    expect(h.undo()).toEqual({ n: 0 })
    expect(h.undo()).toBeUndefined()
    expect(h.canUndo).toBe(false)
    expect(h.redo()).toEqual({ n: 1 })
    expect(h.current).toEqual({ n: 1 })
  })

  it('a commit clears the redo stack', () => {
    const h = new History({ n: 0 })
    h.commit({ n: 1 })
    h.commit({ n: 2 })
    h.undo()
    expect(h.canRedo).toBe(true)
    h.commit({ n: 9 })
    expect(h.canRedo).toBe(false)
    expect(h.current).toEqual({ n: 9 })
  })

  it('dedups a no-op commit (deep-equal to present)', () => {
    const h = new History({ n: 0 })
    h.commit({ n: 0 })
    expect(h.canUndo).toBe(false)
    expect(h.depth).toBe(0)
  })

  it('coalesces consecutive same-key commits into ONE undo step (a slider drag)', () => {
    const h = new History({ a: 0 })
    h.commit({ a: 1 }, 'a')
    h.commit({ a: 2 }, 'a')
    h.commit({ a: 3 }, 'a')
    expect(h.current).toEqual({ a: 3 })
    expect(h.depth).toBe(1)
    expect(h.undo()).toEqual({ a: 0 }) // one step back to pre-drag
  })

  it('a different coalesce key starts a new undo step', () => {
    const h = new History({ a: 0, b: 0 })
    h.commit({ a: 1, b: 0 }, 'a')
    h.commit({ a: 1, b: 1 }, 'b')
    expect(h.depth).toBe(2)
    expect(h.undo()).toEqual({ a: 1, b: 0 })
    expect(h.undo()).toEqual({ a: 0, b: 0 })
  })

  it('reset clears history and sets a new baseline', () => {
    const h = new History({ n: 0 })
    h.commit({ n: 1 })
    h.reset({ n: 5 })
    expect(h.current).toEqual({ n: 5 })
    expect(h.canUndo).toBe(false)
    expect(h.canRedo).toBe(false)
  })

  it('respects the limit (drops the oldest snapshots)', () => {
    const h = new History({ n: 0 }, 3)
    for (let i = 1; i <= 5; i++) h.commit({ n: i })
    expect(h.depth).toBe(3)
    expect(h.undo()).toEqual({ n: 4 })
    expect(h.undo()).toEqual({ n: 3 })
    expect(h.undo()).toEqual({ n: 2 })
    expect(h.undo()).toBeUndefined() // {n:0} and {n:1} were dropped
  })

  it('snapshots are immutable: mutating a committed source or an undo result never corrupts history', () => {
    const src = { n: 1 }
    const h = new History({ n: 0 })
    h.commit(src)
    src.n = 999
    expect(h.current).toEqual({ n: 1 }) // commit cloned the input
    h.commit({ n: 2 })
    const got = h.undo() as { n: number }
    got.n = -1
    expect(h.current).toEqual({ n: 1 }) // mutating the returned copy didn't touch the snapshot
  })

  it('dedups regardless of key order (structural deep-equal, not JSON-string)', () => {
    const h = new History<Record<string, number>>({ a: 1, b: 2 })
    h.commit({ b: 2, a: 1 }) // same content, different key insertion order
    expect(h.canUndo).toBe(false)
    expect(h.depth).toBe(0)
  })

  it('mutating `current` never leaks into the timeline (current returns a copy)', () => {
    const h = new History({ n: 0 })
    h.commit({ n: 1 })
    h.commit({ n: 2 })
    ;(h.current as { n: number }).n = 777 // mutate the returned current
    expect(h.current).toEqual({ n: 2 }) // internal snapshot untouched
    h.undo()
    expect(h.redo()).toEqual({ n: 2 }) // the never-committed 777 must not resurface
  })
})
