import { study, drawStudy } from '../construction/native'
import { bakePerspective } from './bake'
import { IDENT, mul, type Mat } from '../coords/mat'
import { matrix } from './cast'
import { expandShading, localLight } from './shading'
import { paintLayers } from './paint-layer'
import { interpolateContour } from './contour'
import { castShadow, castShadows } from './cast'
import { portrait, drawPortrait } from './portrait'
import { accessory, drawAccessory } from './accessory'
import { garment, drawGarment } from './garment'
import { surface, drawSurface, frame } from './surface'
import { hand, drawHand, wristBinding } from './hand'
import { anatomy, mannequin, type Landmark } from './mannequin'
import { hair, drawHair } from './hair'
import { z } from 'zod'
import type { Document, Shape, Def } from '../ir/types'
import { eye, mouth, brow, nose, ear, cheek, feature } from './features'
import type { Drawing } from './art'

export const designSchema = z.discriminatedUnion('type', [
  eye,
  mouth,
  brow,
  nose,
  ear,
  cheek,
  hair,
  anatomy,
  hand,
  surface,
  garment,
  accessory,
  portrait,
  castShadow,
  study,
])
export type Design = z.infer<typeof designSchema>
const fields = new Set(['id', 'translate', 'rotate', 'scale', 'clip', 'opacity', 'mask'])
const lists = new Set([
  'axis',
  'key',
  'radii',
  'seams',
  'offsets',
  'gaze',
  'flow',
  'widths',
  'wind',
  'gravity',
  'gust',
  'obstacle',
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
  'target',
  'index',
  'middle',
  'ring',
  'little',
  'thumb',
])
const words = new Set([
  'recipe',
  'keySpace',
  'pupilShape',
  'reflection',
  'lightSide',
  'mode',
  'side',
  'preset',
  'emblem',
  'pin',
  'caster',
  'receiver',
  'cast',
  'cloth',
  'earcup',
  'hairstyle',
  'boom',
  'touch',
  'pose',
  'prop',
  'finger',
  'startJoint',
  'endJoint',
  'bendJoint',
  'bendAt',
  'anchor',
  'guides',
])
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
function construct(id: string, r: Design, joints?: Record<string, Landmark>): Drawing {
  if (r.type === 'Study') return drawStudy(id, r)
  if (r.type === 'CastShadow') return { parts: [] }
  if (r.type === 'Portrait') return drawPortrait(id, r)
  if (r.type === 'Accessory') return drawAccessory(id, r)
  if (r.type === 'Garment') return drawGarment(id, r, joints)
  if (r.type === 'Surface') return drawSurface(id, r, frame(r, joints))
  if (r.type === 'HairLock') return drawHair(id, r)
  if (r.type === 'Anatomy') return mannequin(id, r)
  if (r.type === 'Hand') return drawHand(id, r)
  return feature(id, r)
}
export function buildDesign(doc: Document, warnings: string[] = []) {
  if (doc.perspective) {
    const baked = bakePerspective(doc)
    warnings.push(...baked.report.warnings)
    return expandDesign(baked.doc, false, warnings)
  }
  return expandDesign(doc, false, warnings)
}
function expandDesign(
  doc: Document,
  restPose: boolean,
  warnings: string[] = [],
): { doc: Document; controls: Record<string, unknown> } {
  let layers = false,
    follow = false
  const controls: Record<string, unknown> = Object.create(null)
  const defs: Def[] = []
  const ids = new Set<string>()
  const recipes = new Map<string, Design>()
  let shadows = false, shading = false
  let active = false,
    duplicate: string | undefined,
    remaining = 24000
  function reserve(id?: string) {
    if (id && ids.has(id)) duplicate = id
    if (id) ids.add(id)
  }
  function childrenOf(shapes: Shape[], parent: Mat): Shape[] {
    const bindings = new Map<string, Record<string, Landmark>>()
    return shapes.map((s) => {
      const recipe = s.kind === 'group' ? s.design : undefined
      const anchor = recipe && 'anchor' in recipe ? recipe.anchor : undefined
      if (anchor && s.transform) throw Error('Apply transforms to the parent group of anchored shapes')
      const result = visit(s, anchor ? bindings.get(anchor) : undefined, parent)
      if (s.kind !== 'group' || !s.id || !s.design) return result
      if (s.design.type === 'Anatomy' && !s.transform) {
        bindings.set(s.id, (controls[s.id] as { joints: Record<string, Landmark> }).joints)
      }
      if (s.design.type === 'Hand' && s.design.anchor) {
        const skeleton = bindings.get(s.design.anchor)
        if (!skeleton || s.transform)
          throw Error(
            'Place an anchored Hand after its Anatomy sibling. Apply transforms to the parent group.',
          )
        result.transform = wristBinding(s.design, skeleton)
        controls[s.id] = { ...(controls[s.id] as object), binding: result.transform }
      }
      return result
    })
  }
  function visit(s: Shape, joints?: Record<string, Landmark>, parent = IDENT): Shape {
    const world = s.transform ? mul(parent, matrix(s.transform)) : parent
    reserve(s.id)
    if (s.kind === 'path' && (s.morphTo != null || s.phase != null)) {
      const { morphTo, phase = 0, ...shape } = s
      const end = doc.defs?.find((d) => d.id === morphTo)
      if (
        s.brush ||
        end?.kind !== 'clipPath' ||
        end.shape.kind !== 'path' ||
        end.shape.transform ||
        end.shape.brush
      )
        throw Error('Set morphTo to a ClipPath containing one untransformed Path')
      active = true
      const t = restPose ? 0 : phase
      if (s.id) controls[s.id] = { phase: t, morphTo }
      return { ...shape, commands: interpolateContour(s.commands, end.shape.commands, t) }
    }
    if (s.kind === 'group' && (s.shade || s.mesh)) {
      if (!s.id || !/^[a-zA-Z][\w-]{0,54}$/.test(s.id) || s.design || s.scenery || s.paintLayer || (s.shade && s.mesh))
        throw Error('Give each Shade or GradientMesh its own ID and group')
      active = shading = true
    }
    if (s.kind === 'group' && s.paintLayer) {
      if (s.design || s.scenery) throw Error('A PaintLayer cannot also be a design')
      active = layers = true
      follow ||= s.paintLayer.mode === 'follow'
    }
    if (s.kind === 'group' && s.design) {
      active = true
      if (!s.id || !/^[a-zA-Z][\w-]{0,54}$/.test(s.id) || s.children.length || s.scenery)
        throw Error('Give each design an identifier and no child shapes')
      const { design, ...rest } = s
      const parsed = designSchema.parse(design)
      if (restPose && 'tick' in parsed) parsed.tick = 0
      if ((parsed.type === 'Surface' || parsed.type === 'Garment') && parsed.keySpace === 'light' && doc.globalLight) {
        const [x, y, z] = parsed.key
        const angle = localLight(world, doc.globalLight.angleDeg)
        const r = Math.hypot(x, y)
        parsed.key = [Math.cos(angle) * r, Math.sin(angle) * r, z]
      }
      recipes.set(s.id, parsed)
      if (parsed.type === 'CastShadow') {
        if (s.transform || s.clip || s.mask || s.paint?.opacity != null)
          throw Error('Apply transforms to the caster or receiver, and strength to CastShadow')
        shadows = true
      }
      const drawing = construct(s.id, parsed, joints)
      if (drawing.controls) controls[s.id] = drawing.controls
      if (parsed.type === 'Study') {
        const report = drawing.controls as import('../construction').StudyReport
        warnings.push(...report.warnings)
      }
      for (const def of drawing.defs ?? []) {
        reserve(def.id)
        defs.push(def)
        if ('shape' in def) visit(def.shape)
      }
      const children = drawing.parts.map((part) => visit(part))
      return { ...rest, children, documentUnits: true }
    }
    if (active && --remaining < 0) throw Error('Illustration exceeds the shape limit')
    if ('children' in s) return { ...s, children: childrenOf(s.children, world) }
    if ('child' in s) return { ...s, child: visit(s.child, undefined, world) }
    return s
  }
  for (const def of doc.defs ?? []) {
    reserve(def.id)
    if ('shape' in def) visit(def.shape)
  }
  if (active) throw Error('A design belongs in Root, outside Defs')
  let root = { ...doc.root, children: childrenOf(doc.root.children, matrix(doc.root.transform)) }
  if (shading) {
    reserve(root.id)
    root = expandShading(root, doc.globalLight?.angleDeg, defs, controls, reserve, warnings)
  }
  if (shadows) castShadows(root.children, recipes, controls, reserve)
  if (active && duplicate) throw Error('Duplicate illustration ID ' + duplicate)
  const expanded = active ? { ...doc, root, defs: [...(doc.defs ?? []), ...defs] } : doc
  if (layers && !restPose) {
    const reference = follow ? expandDesign(doc, true).doc : undefined
    return { doc: paintLayers(expanded, reference, controls, warnings), controls }
  }
  return { doc: expanded, controls }
}
