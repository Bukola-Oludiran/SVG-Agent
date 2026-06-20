// Typed patch operations the critic applies to the AUTHORING IR. The critic
// edits the design (it does not regenerate it), so each round refines the
// previous IR — convergent, and preserving what already works. `addSymmetry`
// is the standout: it can promote a hand-placed pair into an exact mirror.

import type { Paint, Shape, SymmetryOp, Transform } from './types'
import type { Document } from './types'

export type PatchOp =
  | { op: 'restyle'; id: string; paint: Paint } // merge paint
  | { op: 'setAttr'; id: string; path: string[]; value: unknown } // set a nested field
  | { op: 'setTransform'; id: string; transform: Transform }
  | { op: 'replace'; id: string; shape: Shape } // swap a node wholesale
  | { op: 'remove'; id: string }
  | { op: 'insert'; parentId: string; shape: Shape; index?: number }
  | { op: 'addSymmetry'; id: string; symmetry: SymmetryOp; includeOriginal?: boolean } // wrap node in a symmetry generator

export interface PatchResult {
  doc: Document
  applied: number
  errors: string[]
}

const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

function findById(root: Shape, id: string): Shape | undefined {
  if (root.id === id) return root
  if (root.kind === 'group') {
    for (const c of root.children) {
      const f = findById(c, id)
      if (f) return f
    }
  }
  if (root.kind === 'symmetry') return findById(root.child, id)
  return undefined
}

/** Find a node and its parent group + index (for remove / replace / reorder). */
function findWithParent(
  root: Shape,
  id: string,
  parent: Extract<Shape, { kind: 'group' }> | null = null,
): { node: Shape; parent: Extract<Shape, { kind: 'group' }> | null; index: number } | undefined {
  if (root.id === id) return { node: root, parent, index: -1 }
  if (root.kind === 'group') {
    for (let i = 0; i < root.children.length; i++) {
      const child = root.children[i]!
      if (child.id === id) return { node: child, parent: root, index: i }
      const f = findWithParent(child, id, child.kind === 'group' ? child : parent)
      if (f) return f
    }
  }
  if (root.kind === 'symmetry') return findWithParent(root.child, id, parent)
  return undefined
}

function setNested(obj: Record<string, unknown>, path: string[], value: unknown): void {
  let target = obj
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i]!
    if (UNSAFE_KEYS.has(key)) throw new Error(`unsafe key "${key}"`)
    if (typeof target[key] !== 'object' || target[key] == null) target[key] = {}
    target = target[key] as Record<string, unknown>
  }
  const last = path[path.length - 1]!
  if (UNSAFE_KEYS.has(last)) throw new Error(`unsafe key "${last}"`)
  target[last] = value
}

function applyOne(doc: Document, op: PatchOp): void {
  switch (op.op) {
    case 'restyle': {
      const node = findById(doc.root, op.id)
      if (!node) throw new Error(`no node "${op.id}"`)
      node.paint = { ...node.paint, ...op.paint }
      return
    }
    case 'setAttr': {
      const node = findById(doc.root, op.id)
      if (!node) throw new Error(`no node "${op.id}"`)
      if (op.path.length === 0) throw new Error('empty path')
      setNested(node as unknown as Record<string, unknown>, op.path, op.value)
      return
    }
    case 'setTransform': {
      const node = findById(doc.root, op.id)
      if (!node) throw new Error(`no node "${op.id}"`)
      node.transform = op.transform
      return
    }
    case 'replace': {
      const loc = findWithParent(doc.root, op.id)
      if (!loc || !loc.parent) throw new Error(`cannot replace "${op.id}"`)
      loc.parent.children[loc.index] = op.shape
      return
    }
    case 'remove': {
      const loc = findWithParent(doc.root, op.id)
      if (!loc || !loc.parent) throw new Error(`cannot remove "${op.id}"`)
      loc.parent.children.splice(loc.index, 1)
      return
    }
    case 'insert': {
      const parent = findById(doc.root, op.parentId)
      if (!parent || parent.kind !== 'group') throw new Error(`no group "${op.parentId}"`)
      const at = op.index ?? parent.children.length
      parent.children.splice(at, 0, op.shape)
      return
    }
    case 'addSymmetry': {
      const loc = findWithParent(doc.root, op.id)
      if (!loc || !loc.parent) throw new Error(`cannot wrap "${op.id}"`)
      const child = loc.parent.children[loc.index]!
      loc.parent.children[loc.index] = {
        kind: 'symmetry',
        symmetry: op.symmetry,
        child,
        ...(op.includeOriginal != null ? { includeOriginal: op.includeOriginal } : {}),
      }
      return
    }
  }
}

export function applyPatch(doc: Document, ops: PatchOp[]): PatchResult {
  const next = structuredClone(doc)
  const errors: string[] = []
  let applied = 0
  for (const op of ops) {
    try {
      applyOne(next, op)
      applied++
    } catch (e) {
      errors.push(`${op.op}: ${(e as Error).message}`)
    }
  }
  return { doc: next, applied, errors }
}
