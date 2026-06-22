// Snapshot undo/redo over a JSON-serializable state T — the "gorest" history pattern. Framework-free:
// it holds independent deep copies and exposes commit/undo/redo, so any editor (a web studio, an agent
// loop, a CLI) can wrap it. `commit` dedups no-op changes with an ORDER-INSENSITIVE deep-equal and
// COALESCES a run of edits that share a key (a slider drag → one undo step). Every value handed OUT
// (`current`, an undo/redo result) is a fresh copy and every value taken IN (commit/reset) is cloned,
// so a caller can never corrupt the timeline by mutating what it holds — and vice-versa.

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/** Structural deep-equal — ORDER-INSENSITIVE (unlike JSON.stringify), so a re-keyed-but-identical state
 *  still dedups. NaN equals NaN; otherwise primitives compare with ===. */
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return a !== a && b !== b // NaN === NaN
  }
  const aArr = Array.isArray(a)
  if (aArr !== Array.isArray(b)) return false
  if (aArr) {
    const x = a as unknown[]
    const y = b as unknown[]
    if (x.length !== y.length) return false
    for (let i = 0; i < x.length; i++) if (!deepEqual(x[i], y[i])) return false
    return true
  }
  const ao = a as Record<string, unknown>
  const bo = b as Record<string, unknown>
  const ka = Object.keys(ao)
  const kb = Object.keys(bo)
  if (ka.length !== kb.length) return false
  for (const k of ka) {
    if (!Object.prototype.hasOwnProperty.call(bo, k)) return false
    if (!deepEqual(ao[k], bo[k])) return false
  }
  return true
}

export class History<T> {
  private past: T[] = []
  private future: T[] = []
  private present: T
  private lastKey: string | null = null
  private readonly limit: number

  constructor(initial: T, limit = 100) {
    this.present = clone(initial)
    this.limit = Math.max(1, limit)
  }

  /** A COPY of the current state — safe to read OR mutate; mutating it never affects the timeline. */
  get current(): T {
    return clone(this.present)
  }
  get canUndo(): boolean {
    return this.past.length > 0
  }
  get canRedo(): boolean {
    return this.future.length > 0
  }
  /** Number of undo steps currently available. */
  get depth(): number {
    return this.past.length
  }

  /**
   * Commit `next` as the new present and clear the redo stack. No-op when `next` deep-equals the
   * present. When `coalesceKey` matches the previous commit's key the present is REPLACED in place (no
   * new undo step), so a continuous edit — e.g. dragging one slider — collapses to a single step.
   */
  commit(next: T, coalesceKey?: string): void {
    if (deepEqual(next, this.present)) {
      this.lastKey = coalesceKey ?? null
      return
    }
    const coalesce = coalesceKey != null && coalesceKey === this.lastKey && this.past.length > 0
    if (!coalesce) {
      this.past.push(this.present)
      if (this.past.length > this.limit) this.past.shift()
    }
    this.present = clone(next)
    this.future = []
    this.lastKey = coalesceKey ?? null
  }

  /** Step back one state and return a mutable copy, or undefined if there is nothing to undo. */
  undo(): T | undefined {
    const prev = this.past.pop()
    if (prev === undefined) return undefined
    this.future.unshift(this.present)
    this.present = prev
    this.lastKey = null
    return clone(this.present)
  }

  /** Step forward one state and return a mutable copy, or undefined if there is nothing to redo. */
  redo(): T | undefined {
    const next = this.future.shift()
    if (next === undefined) return undefined
    this.past.push(this.present)
    this.present = next
    this.lastKey = null
    return clone(this.present)
  }

  /** Replace the state and drop all history (e.g. loading a new document). */
  reset(state: T): void {
    this.past = []
    this.future = []
    this.lastKey = null
    this.present = clone(state)
  }
}
