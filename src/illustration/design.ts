import { anatomy, mannequin } from './mannequin'
import { hair, drawHair } from './hair'
import { z } from 'zod'
import type { Document, Shape, Def } from '../ir/types'
import { eye, mouth, brow, nose, ear, cheek, feature } from './features'
import type { Drawing } from './art'

export const designSchema = z.discriminatedUnion('type', [eye, mouth, brow, nose, ear, cheek, hair, anatomy])
export type Design = z.infer<typeof designSchema>
const fields = new Set(['id', 'translate', 'rotate', 'scale', 'clip', 'opacity', 'mask'])
const lists = new Set(['gaze', 'flow', 'widths', 'wind', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'])
const words = new Set(['pupilShape', 'reflection', 'lightSide', 'mode'])
export function parseDesign(tag: string, attrs: Record<string, string>) {
  if (!designSchema.optionsMap.has(tag)) return
  const params: Record<string, unknown> = { type: tag }
  for (const [k, v] of Object.entries(attrs)) {
    if (fields.has(k)) continue
    if (k === 'type' || !v.trim()) throw Error('Invalid design parameter ' + k)
    params[k] = lists.has(k)
      ? v.trim().split(/[ ,]+/).map(Number)
      : words.has(k) || v.startsWith('#')
        ? v
        : Number(v)
  }
  return designSchema.parse(params)
}
function construct(id: string, r: Design): Drawing {
  if (r.type === 'HairLock') return drawHair(id, r)
  if (r.type === 'Anatomy') return mannequin(id, r)
  return feature(id, r)
}
export function buildDesign(doc: Document) {
  const controls: Record<string, unknown> = Object.create(null)
  const defs: Def[] = []
  const ids = new Set<string>()
  let active = false,
    duplicate: string | undefined,
    remaining = 24000
  function reserve(id?: string) {
    if (id && ids.has(id)) duplicate = id
    if (id) ids.add(id)
  }
  function visit(s: Shape): Shape {
    reserve(s.id)
    if (s.kind === 'group' && s.design) {
      active = true
      if (!s.id || !/^[a-zA-Z][\w-]{0,54}$/.test(s.id) || s.children.length || s.scenery)
        throw Error('Give each design an identifier and no child shapes')
      const { design, ...rest } = s
      const drawing = construct(s.id, designSchema.parse(design))
      if (drawing.controls) controls[s.id] = drawing.controls
      for (const def of drawing.defs ?? []) {
        reserve(def.id)
        defs.push(def)
        if ('shape' in def) visit(def.shape)
      }
      const children = drawing.parts.map(visit)
      return { ...rest, children, documentUnits: true }
    }
    if (active && --remaining < 0) throw Error('Illustration exceeds the shape limit')
    if ('children' in s) return { ...s, children: s.children.map(visit) }
    if ('child' in s) return { ...s, child: visit(s.child) }
    return s
  }
  for (const def of doc.defs ?? []) {
    reserve(def.id)
    if ('shape' in def) visit(def.shape)
  }
  if (active) throw Error('A design belongs in Root, outside Defs')
  const root = { ...doc.root, children: doc.root.children.map(visit) }
  if (active && duplicate) throw Error('Duplicate illustration ID ' + duplicate)
  return { doc: active ? { ...doc, root, defs: [...(doc.defs ?? []), ...defs] } : doc, controls }
}
