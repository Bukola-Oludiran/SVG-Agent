import { editPlan, expandRecipe } from '../construction/recipe'
import { editScenery, overrideScenery, type SceneryAction } from '../components/scenery'
// Typed patch operations the critic applies to the AUTHORING IR. The critic
// edits the design (it does not regenerate it), so each round refines the
// previous IR — convergent, and preserving what already works. `addSymmetry`
// is the standout: it can promote a hand-placed pair into an exact mirror.

import type { BooleanOp, Def, Paint, Shape, SymmetryOp, Transform } from './types'
import type { Document } from './types'
import { validateDocument } from './schema'

export type PatchOp =
  | SceneryAction
  | { op: 'restyle'; id: string; paint: Paint } // merge paint
  | { op: 'editStudy'; id: string; changes: string }
  | { op: 'setAttr'; id: string; path: string[]; value: unknown } // set a nested field
  | { op: 'setTransform'; id: string; transform: Transform }
  | { op: 'replace'; id: string; shape: Shape } // swap a node wholesale
  | { op: 'remove'; id: string }
  | { op: 'insert'; parentId: string; shape: Shape; index?: number }
  | { op: 'addSymmetry'; id: string; symmetry: SymmetryOp; includeOriginal?: boolean } // wrap node in a symmetry generator
  // Combine ≥2 sibling nodes into one BooleanShape. children order = `ids` order
  // (so the critic controls children[0]=base vs the rest=cut for subtract/exclude).
  | { op: 'addBoolean'; ids: string[]; booleanOp: BooleanOp; flattenTol?: number }
  // Wrap exactly one node in an OffsetShape (concentric rings, stroke-outlining).
  | { op: 'addOffset'; id: string; by: number; join?: 'round' | 'miter' | 'bevel'; flattenTol?: number }
  // Append a Def to doc.defs (or replace one with the same id — idempotent re-apply). For attaching a
  // filter/material Def (e.g. `lighting`) that a node's paint.filter then references by id.
  | { op: 'addDef'; def: Def }

export interface PatchResult {
  doc: Document
  applied: number
  errors: string[]
}

const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

export function findById(root: Shape, id: string): Shape | undefined {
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

/**
 * Locate ≥2 sibling nodes that all share one group parent. Returns the parent
 * group plus each id's child index, IN THE ORDER `ids` is given (load-bearing:
 * the boolean's children order is the cut order). Null if any id is missing or
 * the ids do not all live directly under the same group.
 */
function findSiblings(
  root: Shape,
  ids: string[],
): { parent: Extract<Shape, { kind: 'group' }>; indices: number[] } | null {
  if (ids.length < 2) return null
  let parent: Extract<Shape, { kind: 'group' }> | null = null
  const indices: number[] = []
  for (const id of ids) {
    const loc = findWithParent(root, id)
    if (!loc || !loc.parent) return null // missing, or the root itself (no group parent)
    if (parent === null) parent = loc.parent
    else if (loc.parent !== parent) return null // not all under one parent
    indices.push(loc.index)
  }
  return parent ? { parent, indices } : null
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
    case 'freeze':
    case 'detach':
    case 'regenerate':
      editScenery(doc, op)
      return
    case 'restyle': {
      const node = findById(doc.root, op.id)
      if (!node && overrideScenery(doc, { target: op.id, paint: op.paint })) return
      if (!node) throw new Error(`no node "${op.id}"`)
      node.paint = { ...node.paint, ...op.paint }
      return
    }
    case 'editStudy': {
      const node = findById(doc.root, op.id)
      if (node?.kind !== 'group' || node.design?.type !== 'Study') throw new Error('Expected a Study named ' + op.id)
      if (op.changes.length > 131072) throw new Error('Study edits exceed 128 KiB')
      const current = expandRecipe(JSON.parse(node.design.recipe))
      node.design.recipe = JSON.stringify(editPlan(current, JSON.parse(op.changes)))
      return
    }
    case 'setAttr': {
      const node = findById(doc.root, op.id)
      if (!node) throw new Error(`no node "${op.id}"`)
      if (op.path.length === 0) throw new Error('empty path')
      if (node.kind === 'group' && node.design?.type === 'Study' && op.path.length === 2 &&
          op.path[0] === 'design' && op.path[1] === 'recipe' && typeof op.value === 'string') {
        if (op.value.length > 131072) throw new Error('Study recipe exceeds 128 KiB')
        node.design.recipe = JSON.stringify(expandRecipe(JSON.parse(op.value)))
      } else setNested(node as unknown as Record<string, unknown>, op.path, op.value)
      return
    }
    case 'setTransform': {
      const node = findById(doc.root, op.id)
      if (!node && overrideScenery(doc, { target: op.id, transform: op.transform })) return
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
    case 'addBoolean': {
      const sib = findSiblings(doc.root, op.ids)
      if (!sib) throw new Error(`cannot combine ${JSON.stringify(op.ids)} (missing or not siblings)`)
      // Operands in `ids` order (base = ids[0] for subtract/exclude).
      const operands = sib.indices.map((i) => sib.parent.children[i]!)
      // Remove referenced siblings high-index-first so earlier indices stay valid.
      const removeAt = [...sib.indices].sort((a, b) => b - a)
      for (const i of removeAt) sib.parent.children.splice(i, 1)
      const insertAt = Math.min(...sib.indices)
      const node: Shape = {
        kind: 'boolean',
        op: op.booleanOp,
        children: operands,
        ...(op.flattenTol != null ? { flattenTol: op.flattenTol } : {}),
      }
      sib.parent.children.splice(insertAt, 0, node)
      return
    }
    case 'addDef': {
      // The id becomes an SVG element id + url(#id) ref — reject the prototype keys (consistent with
      // setNested's guard) so a hostile/garbage id never reaches the output.
      if (UNSAFE_KEYS.has(op.def.id)) throw new Error(`unsafe def id "${op.def.id}"`)
      if (!doc.defs) doc.defs = []
      const i = doc.defs.findIndex((d) => d.id === op.def.id)
      if (i >= 0) doc.defs[i] = op.def // idempotent: re-applying replaces the same-id Def
      else doc.defs.push(op.def)
      return
    }
    case 'addOffset': {
      const loc = findWithParent(doc.root, op.id)
      if (!loc || !loc.parent) throw new Error(`cannot wrap "${op.id}"`)
      const child = loc.parent.children[loc.index]!
      loc.parent.children[loc.index] = {
        kind: 'offset',
        by: op.by,
        child,
        ...(op.join != null ? { join: op.join } : {}),
        ...(op.flattenTol != null ? { flattenTol: op.flattenTol } : {}),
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
  // Re-validate the patched document with zod (the SOLE validator). setAttr writes
  // an arbitrary value into a nested field WITHOUT re-validation — a non-numeric
  // string in a numeric field (e.g. circle.r) would otherwise survive as NaN through
  // resolve()/compileToSvg (neither validates) and be silently adopted. Surface any
  // schema failure as a patch error and return the ORIGINAL doc unchanged so the
  // corrupting patch is never adopted. Legitimate string-attr edits (op/join/material
  // discriminants) still validate and pass through.
  if (applied > 0) {
    const v = validateDocument(next)
    if (!v.ok) {
      errors.push(`validation: ${v.error}`)
      return { doc, applied: 0, errors }
    }
  }
  return { doc: next, applied, errors }
}
