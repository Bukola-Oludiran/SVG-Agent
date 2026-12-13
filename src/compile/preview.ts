import { z } from 'zod'
import {
  evaluateFilm,
  parseFilm,
  shotMotion,
  totalFrames,
  type FilmProject,
} from '../film/core'
import { compileMotion } from '../motion/core'
import { digest, inspectSvg, paintChange } from '../project/exchange'

// All changes are single alternatives to an immutable base (null = undo).
// Keeping geometry and the shot list fixed allows the mounted artwork to survive.
const slot = z.number().int().nonnegative()
export const previewEdit = z
  .discriminatedUnion('kind', [
    paintChange
      .extend({ kind: z.literal('fill'), project: z.string() })
      .strict(),
    z
      .object({
        kind: z.literal('motion'),
        project: z.string(),
        track: z.string(),
        key: slot,
        value: z.number().finite(),
      })
      .strict(),
    z
      .object({
        kind: z.literal('camera'),
        shot: z.string(),
        key: slot,
        axis: z.enum(['x', 'y', 'scale']),
        value: z.number().finite(),
      })
      .strict(),
  ])
  .nullable()
export type PreviewEdit = z.infer<typeof previewEdit>

export function indexArtwork(svg: string) {
  const scene = inspectSvg(svg)
  const edges = new Map<string, Set<string>>()
  function link(from: string, to: string) {
    const ids = edges.get(from) ?? new Set<string>()
    ids.add(to)
    edges.set(from, ids)
  }
  // Include references on unnamed descendants in their nearest named layer.
  function walk(
    el: NonNullable<ReturnType<typeof scene.byId.get>>,
    parent?: string,
  ) {
    const id = el.getAttribute('id') || parent
    if (id) {
      if (parent && id !== parent) {
        link(parent, id)
        // Editing a child of a definition also affects all consumers.
        for (
          let ancestor = el.parentNode;
          ancestor;
          ancestor = ancestor.parentNode
        ) {
          if (ancestor.nodeName === 'defs') {
            link(id, parent)
            break
          }
        }
      }
      for (let i = 0; i < el.attributes.length; i++) {
        const ref = /^url\(#([^)]+)\)$/i.exec(
          el.attributes.item(i)!.value.trim(),
        )
        if (ref) link(ref[1]!, id)
      }
    }
    for (let node = el.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 1) walk(node as typeof el, id)
    }
  }
  const first = scene.byId.values().next().value
  if (first) walk(first.ownerDocument!.documentElement!)
  const eligible = new Set(
    scene.bindings.filter((b) => b.editable).map((b) => b.id),
  )
  return {
    affected(ids: string[]) {
      const set = new Set(ids)
      for (const id of set)
        for (const next of edges.get(id) ?? []) set.add(next)
      return [...set]
    },
    paint(id: string, fill: string) {
      if (!eligible.has(id))
        throw Error('Expected one named drawable with a solid fill')
      const el = scene.byId.get(id)!,
        prev = el.getAttribute('fill')!
      try {
        el.setAttribute('fill', fill)
        return scene.serialize()
      } finally {
        el.setAttribute('fill', prev)
      }
    },
  }
}

// Use evaluated samples rather than inferred key intervals. This covers repeat,
// easing, time offsets, visibility, holds, sequences, follow tracks and pivots.
export class FramePlan {
  readonly film: FilmProject
  private readonly art = new Map<
    string,
    ReturnType<typeof indexArtwork> | null
  >()
  private readonly motions = new Map<number, ReturnType<typeof compileMotion>>()
  readonly identity: string
  constructor(input: unknown) {
    this.film = parseFilm(input)
    this.identity = digest(JSON.stringify(this.film))
  }
  // At most two parsed SVGs, matching the player's active and adjacent shots.
  private artwork(id: string) {
    if (!this.art.has(id)) {
      if (this.art.size >= 2) this.art.delete(this.art.keys().next().value!)
      const asset = this.film.projects[id]!.asset
      let tree: ReturnType<typeof indexArtwork> | null = null
      if (asset.kind === 'svg') {
        try {
          tree = indexArtwork(asset.source)
        } catch {
          /* Unknown styles and effects require the clean player. */
        }
      }
      this.art.set(id, tree)
    }
    return this.art.get(id)
  }
  resolve(frame: number, input: PreviewEdit) {
    if (
      !Number.isInteger(frame) ||
      frame < 0 ||
      frame >= totalFrames(this.film)
    )
      throw Error('Invalid preview frame')
    const edit = previewEdit.parse(input)
    const state = evaluateFilm(this.film, frame)
    const base = this.film.shots[state.shotIndex]!
    let film = this.film
    if (edit) {
      if (edit.kind === 'camera') {
        const shot = this.film.shots.find((s) => s.id === edit.shot)
        if (!shot?.camera[edit.key]) throw Error('Unknown camera key')
        const camera = shot.camera.map((c, i) =>
          i === edit.key ? { ...c, [edit.axis]: edit.value } : c,
        )
        film = {
          ...film,
          shots: film.shots.map((s) => (s === shot ? { ...s, camera } : s)),
        }
      } else {
        if (!Object.hasOwn(film.projects, edit.project))
          throw Error('Unknown project')
        const next = { ...film.projects[edit.project]! }
        if (edit.kind === 'fill') {
          const tree = this.artwork(edit.project)
          if (!tree || next.asset.kind !== 'svg')
            throw Error('Paint requires supported static SVG artwork')
          const source = tree.paint(edit.target, edit.fill)
          next.asset = { ...next.asset, source }
          next.source = { kind: 'svg', text: source }
        } else {
          const motion = structuredClone(next.motion)
          const track = motion.tracks.find((t) => t.id === edit.track)
          if (!track?.keys[edit.key]) throw Error('Unknown motion key')
          track.keys[edit.key]!.value = edit.value
          next.motion = motion
        }
        film = { ...film, projects: { ...film.projects, [edit.project]: next } }
      }
      // Apply the same validation as a clean load, including rig constraints.
      film = parseFilm(film)
    }
    const camera = evaluateFilm(film, frame).camera
    const art = this.artwork(state.projectId)
    const paint =
      edit?.kind === 'fill' && edit.project === state.projectId
        ? { target: edit.target, fill: edit.fill }
        : null
    let compiled = this.motions.get(state.shotIndex)
    const changed = edit?.kind === 'motion' && edit.project === state.projectId
    if (!compiled || changed) {
      compiled = compileMotion(
        shotMotion(film.projects[state.projectId]!.motion, base, film.fps),
      )
      if (!changed) {
        if (this.motions.size >= 2) this.motions.clear()
        this.motions.set(state.shotIndex, compiled)
      }
    }
    const samples = compiled.sample(state.motionTime)
    const pose = { camera, samples, paint }
    // A complete base hash guards geometry, inherited styles, referenced defs,
    // anchors, rest transforms and rig attachments. A new base gets a new session.
    const key = digest(JSON.stringify([this.identity, frame, pose]))
    return { film, pose, key, art, state }
  }
}

export const previewRequest = z
  .object({
    frame: z.number().int().nonnegative(),
    edit: previewEdit.optional(),
    mode: z.enum(['draft', 'final', 'verify']).optional(),
  })
  .strict()
export const previewBatch = z
  .object({
    width: z.number().int().min(16).max(4096).optional(),
    requests: z.array(previewRequest).min(1).max(100),
  })
  .strict()
