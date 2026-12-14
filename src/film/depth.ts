import { z } from 'zod'
import { inspectSvg } from '../project/artwork'
import { compileMotion, sampleTrack, type PropertyTrack } from '../motion/core'
import { evaluateFilm, parseFilm, shotMotion } from './core'

const n = z.number().finite()
const size = n.positive()
const id = z.string().min(1)
const box = z.object({ x: n, y: n, width: size, height: size }).strict()
const layerSchema = z
  .object({
    target: id,
    depth: size,
    local: z
      .object({ x: n.default(0), y: n.default(0), scale: size.default(1) })
      .strict()
      .default({}),
    haze: n.min(0).max(1).default(0),
    // Bounds in composition pixels after the rest transform, before animated travel.
    overscan: box.optional(),
    motion: z.literal('local').optional(),
  })
  .strict()
export const depthSchema = z
  .object({
    version: z.literal(1),
    shot: id,
    referenceDepth: size,
    crop: z
      .object({
        policy: z.literal('center'),
        width: size.int(),
        height: size.int(),
      })
      .strict()
      .optional(),
    layers: z.array(layerSchema).min(1).max(256),
  })
  .strict()
export type DepthPlan = z.infer<typeof depthSchema>
type Layer = DepthPlan['layers'][number]
type Frame = { x: number; y: number; scale: number }
type Dimensions = { width: number; height: number }
type Gap = {
  target: string
  frame: number
  localFrame: number
  left: number
  right: number
  top: number
  bottom: number
}

// Work in the source composition, with y down. Project relative to the optical
// centre, then crop. The same affine map drives the keys and edge checks.
export function projectPlane(
  view: Dimensions,
  camera: Frame,
  referenceDepth: number,
  layer: Layer,
) {
  const ratio = referenceDepth / layer.depth
  const cx = view.width / 2,
    cy = view.height / 2
  const scale = camera.scale * layer.local.scale
  const x =
    cx * (1 - scale) + camera.scale * (layer.local.x - (camera.x - cx) * ratio)
  const y =
    cy * (1 - scale) + camera.scale * (layer.local.y - (camera.y - cy) * ratio)
  if (![x, y, scale].every(Number.isFinite) || scale <= 0)
    throw Error('Invalid projection on ' + layer.target)
  return { x, y, scale }
}

function edgeGap(
  bounds: z.infer<typeof box>,
  projected: Frame,
  dx: number,
  dy: number,
  view: Dimensions,
  crop: Dimensions,
) {
  const l = (view.width - crop.width) / 2,
    t = (view.height - crop.height) / 2
  const x = projected.x + projected.scale * (bounds.x + dx) - l
  const y = projected.y + projected.scale * (bounds.y + dy) - t
  const need = (v: number) => (v > 1e-7 ? Math.ceil(v) : 0)
  return {
    left: need(x),
    top: need(y),
    right: need(crop.width - x - bounds.width * projected.scale),
    bottom: need(crop.height - y - bounds.height * projected.scale),
  }
}

/** Compile one shot without changing shared drawings, other shots or the input. */
export function compileDepth(input: unknown, settings: unknown) {
  const film = parseFilm(input),
    plan = depthSchema.parse(settings)
  const index = film.shots.findIndex((s) => s.id === plan.shot),
    shot = film.shots[index]
  if (!shot) throw Error('Missing shot ' + plan.shot)
  const crop = plan.crop ?? film
  if (
    plan.crop &&
    (film.shots.length !== 1 ||
      crop.width > film.width ||
      crop.height > film.height)
  )
    throw Error('Center crop needs one shot and cannot enlarge its source')
  if (shot.durationFrames * plan.layers.length > 250000)
    throw Error('Split this shot into shorter depth passes')
  const project = structuredClone(film.projects[shot.project]!)
  const asset = project.asset
  if (asset.kind !== 'svg') throw Error('Depth requires SVG planes')
  const art = inspectSvg(asset.source),
    root = art.root
  const [vx, vy, width, height, ...rest] = (root.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[ ,\s]+/)
    .map(Number)
  if (
    vx === undefined ||
    vy === undefined ||
    ![vx, vy].every(Number.isFinite) ||
    width !== film.width ||
    height !== film.height ||
    rest.length ||
    root.hasAttribute('transform')
  )
    throw Error('Use an untransformed SVG with a composition-sized viewBox')
  if (root.hasAttribute('data-depth-shot'))
    throw Error('Already projected. Rebuild from the source film.')
  const listed = new Map(plan.layers.map((l) => [l.target, l]))
  if (listed.size !== plan.layers.length) throw Error('Duplicate depth target')
  const layers: Layer[] = []
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType !== 1) continue
    const el = node as typeof root
    if (['defs', 'title', 'desc'].includes(el.localName!)) continue
    const layer = listed.get(el.getAttribute('id') ?? '')
    if (!layer || el.localName !== 'g')
      throw Error('Assign every visible top-level SVG group to a plane')
    layers.push(layer)
  }
  if (layers.length !== listed.size)
    throw Error('Unknown or nested depth target')
  // Stable sort preserves SVG paint order even if a plan lists ties in another order.
  layers.sort((a, b) => b.depth - a.depth)
  const motion = shotMotion(project.motion, shot, film.fps)
  const compiled = compileMotion(motion)
  const conflicts = layers.filter(
    (l) =>
      !l.motion &&
      compiled.tracks.some(
        (t) =>
          t.target === l.target && (t.property === 'x' || t.property === 'y'),
      ),
  )
  if (conflicts.length)
    throw Error(
      'Possible double parallax. Remove baked travel or mark intentional motion as local on ' +
        conflicts.map((l) => l.target).join(', '),
    )
  const start = film.shots
    .slice(0, index)
    .reduce((sum, s) => sum + s.durationFrames, 0)
  const frames = Array.from({ length: shot.durationFrames }, (_, i) =>
    evaluateFilm(film, start + i),
  )
  const gaps: Gap[] = []
  const order = layers.map((l) => l.target)
  const origin = { kind: 'point', space: 'document', x: vx, y: vy } as const
  const checked: string[] = []
  for (const layer of layers) {
    const { target, overscan } = layer
    const group = art.byId.get(target)!
    const wrap = root.ownerDocument!.createElementNS(root.namespaceURI, 'g')
    const name = 'plane-' + target
    if (art.byId.has(name) || asset.pathRig?.bones.some((b) => b.id === name))
      throw Error('Reserved plane ID ' + name)
    wrap.setAttribute('id', name)
    wrap.setAttribute('data-motion-units', 'document')
    if (layer.haze) wrap.setAttribute('opacity', String(1 - layer.haze))
    root.appendChild(wrap)
    wrap.appendChild(group)
    const tracks = compiled.tracks.filter((t) => t.target === target)
    const tx = tracks.find((t) => t.property === 'x'),
      ty = tracks.find((t) => t.property === 'y')
    if (overscan) {
      if (
        layer.haze ||
        (group.hasAttribute('opacity') &&
          Number(group.getAttribute('opacity')) !== 1) ||
        ['hidden', 'collapse'].includes(
          group.getAttribute('visibility') ?? '',
        ) ||
        group.getAttribute('display') === 'none' ||
        tracks.some((t) => t !== tx && t !== ty) ||
        shot.visibility.some((c) => c.target === target) ||
        motion.presets.some((p) => p.target === target && p.verb === 'blink')
      )
        throw Error(
          'Coverage requires an opaque translation-only plane: ' + target,
        )
      checked.push(target)
    }
    const value = (track: PropertyTrack | undefined, time: number) =>
      track ? (sampleTrack(track, time, motion.steps) ?? 0) : 0
    const poses = frames.map(({ camera, frame, localFrame, motionTime }) => {
      const pose = projectPlane(film, camera, plan.referenceDepth, layer)
      if (overscan) {
        const edges = edgeGap(
          overscan,
          pose,
          value(tx, motionTime),
          -value(ty, motionTime),
          film,
          crop,
        )
        if (Object.values(edges).some(Boolean))
          gaps.push({ target, frame, localFrame, ...edges })
      }
      return pose
    })
    for (const property of ['x', 'y', 'scaleX', 'scaleY'] as const) {
      const scale = property === 'scaleX' || property === 'scaleY'
      const keys = poses.map((p, i) => ({
        time: frames[i]!.motionTime,
        value: scale ? p.scale : property === 'x' ? p.x : -p.y,
      }))
      if (keys.every((k) => k.value === keys[0]!.value)) {
        if (keys[0]!.value === (scale ? 1 : 0)) continue
        keys.length = 1
      }
      project.motion.tracks.push({
        id: 'depth:' + name + ':' + property,
        target: name,
        property,
        steps: 0,
        keys,
        ...(scale ? { pivot: origin } : {}),
      })
    }
  }
  root.setAttribute('data-depth-shot', shot.id)
  if (plan.crop) {
    // Freeze normalized pivots in the original viewBox before changing its bounds.
    const pivots = [
      ...Object.values(asset.anchors ?? {}),
      ...project.motion.tracks.map((t) => t.pivot),
      ...project.motion.presets.map((p) => p.pivot),
      ...project.motion.sequences.flatMap((s) => s.steps.map((t) => t.pivot)),
    ]
    for (const p of pivots) {
      if (p?.kind !== 'point' || p.space !== 'normalized') continue
      p.space = 'document'
      p.x = vx + (width * (p.x + 1)) / 2
      p.y = vy + (height * (1 - p.y)) / 2
    }
    root.setAttribute(
      'viewBox',
      [
        vx + (film.width - crop.width) / 2,
        vy + (film.height - crop.height) / 2,
        crop.width,
        crop.height,
      ].join(' '),
    )
    root.setAttribute('width', String(crop.width))
    root.setAttribute('height', String(crop.height))
    film.width = crop.width
    film.height = crop.height
  }
  asset.source = art.serialize()
  if (film.shots.some((s) => s !== shot && s.project === shot.project)) {
    let newId = shot.project + '-' + shot.id
    while (Object.hasOwn(film.projects, newId)) newId += '-depth'
    shot.project = newId
  }
  film.projects[shot.project] = project
  shot.camera = [{ frame: 0, x: film.width / 2, y: film.height / 2, scale: 1 }]
  return {
    film: parseFilm(film),
    plan,
    report: {
      shot: shot.id,
      order,
      checked,
      gaps,
      frames: shot.durationFrames,
      coverage: !checked.length ? 'unchecked' : gaps.length ? 'gap' : 'covered',
    },
  }
}
