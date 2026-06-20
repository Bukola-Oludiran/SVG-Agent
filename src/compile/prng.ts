// A tiny deterministic PRNG for seeded imperfection. NEVER use Math.random in the
// resolver: the agent re-renders the same IR to self-critique, so the same IR +
// seed MUST reproduce byte-identical SVG. `mulberry32` is a well-known ~12-line
// 32-bit generator with good distribution for our jitter draws.

/** A 32-bit `mulberry32` PRNG. Returns a function yielding floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * A stable 32-bit string hash (FNV-1a). Used to derive a per-shape PRNG stream
 * from `seed ^ hash(id)` so that adding/removing a later jittered shape never
 * shifts the draws of earlier shapes (re-authored IR may reorder siblings).
 */
export function hashId(id: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}
