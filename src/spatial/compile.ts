import {
  compileMotion,
  parseProject,
  type PropertyTrack,
  type StudioProject,
} from '../motion/core'
import { restTransform, type Point } from '../motion/spaces'
import { fingerprint } from '../film/continuity/schema'
import { inspectSvg } from '../project/artwork'
import { parseStage } from './schema'
import { backId, drawingIds, poseStage, type SpatialFrame } from './pose'
import { onCard, minus } from './geometry'

function bind(
  base: StudioProject,
  { stage, rig, plan }: ReturnType<typeof parseStage>,
) {
  if (
    base.asset.kind !== 'svg' ||
    base.asset.pathRig ||
    fingerprint(base.asset.source) !== rig.artHash
  )
    throw Error('Expected the original spatial SVG')
  const { byId, root } = inspectSvg(base.asset.source)
  const motion = compileMotion(base.motion)
  const busy = new Set(
    [...motion.tracks, ...motion.spec.presets].map((t) => t.target),
  )
  if (root.hasAttribute('transform') || busy.has(root.getAttribute('id') ?? ''))
    throw Error('The outer SVG must remain static')
  const origins = new Map<string, Point>()
  function bindPart(id: string, sx = 1, sy = 1) {
    const el = byId.get(id)
    if (
      !el ||
      busy.has(id) ||
      origins.has(id) ||
      el.parentNode !== root ||
      el.localName !== 'g' ||
      el.getAttribute('data-motion-units') !== 'document' ||
      el.hasAttribute('display') ||
      el.hasAttribute('visibility') ||
      el.hasAttribute('transform-origin') ||
      Number(el.getAttribute('opacity') ?? 1) !== 1
    )
      throw Error('Invalid, animated or duplicate spatial layer ' + id)
    const [x, b, c, y, dx, dy] = restTransform(
      el.getAttribute('transform') ?? '',
    )
    if (Math.abs(x - sx) > 1e-7 || Math.abs(y - sy) > 1e-7 || b || c)
      throw Error('Incorrect rest scale or facing on ' + id)
    origins.set(id, [dx, dy])
  }
  for (const l of stage.layers) bindPart(l.target)
  for (const p of stage.props) {
    bindPart(p.target)
    for (const s of p.sections) bindPart(s.target)
  }
  for (const a of rig.actors) {
    const role = plan.actors.find((v) => v.id === a.id)!,
      depth = stage.actors.find((v) => v.id === a.id)!
    const bind = (id: string) => bindPart(id, a.facing * a.scale, a.scale)
    if (depth.shadow) bindPart(depth.shadow)
    for (const foot of depth.feet) if (foot.shadow) bindPart(foot.shadow)
    ;[a.pelvis, a.torso, a.head].forEach(bind)
    for (const l of a.limbs) {
      ;[l.upper, l.lower, l.tip].forEach(bind)
      if (l.kind !== 'arm') continue
      const h = depth.hands.find((c) => c.socket === l.socket)!
      if (h.back) bind(h.back)
      if (h.turn && Object.values(l.drawings).includes(h.turn))
        throw Error('Separate wrist turn drawing required on ' + l.tip)
      for (const g of role.hands.find((c) => c.socket === l.socket)!.grips) {
        const p = stage.props
          .find((p) => p.target === g.prop)!
          .handles.find((h) => h.socket === g.handle)!
        if (p.occlusion === 'split' && !h.back)
          throw Error('Split grip requires a back drawing on ' + l.tip)
      }
      const ids = drawingIds(l, h, role, stage)
      for (const [target, names] of [
        [l.tip, ids],
        [h.back, ids.map(backId)],
      ] as const) {
        if (!target) continue
        const holder = byId.get(target)!
        for (const name of names) {
          const el = byId.get(name)
          if (
            !el ||
            el.localName !== 'g' ||
            el.parentNode !== holder ||
            el.hasAttribute('display') ||
            el.hasAttribute('visibility') ||
            busy.has(name)
          )
            throw Error('Missing, hidden or animated drawing ' + name)
        }
        for (const child of Array.from(holder.childNodes))
          if (
            child.nodeType === 1 &&
            !names.includes((child as typeof root).getAttribute('id') ?? '')
          )
            throw Error('Unbound hand drawing in ' + target)
      }
    }
  }
  if (origins.size * plan.frames > 240000)
    throw Error('Split this stage into shorter shots')
  const order = new Map<string, Point>()
  for (const id of byId.keys())
    if (origins.has(id)) order.set(id, origins.get(id)!)
  return order
}

type Miss = {
  frame: number
  actor: string
  socket: string
  error: number
  worldError: number
}
function evaluate(
  base: StudioProject,
  rigInput: unknown,
  planInput: unknown,
  input: unknown,
) {
  const parsed = parseStage(input, rigInput, planInput)
  const { stage, rig, plan } = parsed
  const origins = bind(base, parsed)
  let maxError = 0,
    maxWorldError = 0,
    plants = 0,
    grips = 0
  const misses: Miss[] = []
  const poses: SpatialFrame[] = []
  for (let frame = 0; frame < plan.frames; frame++) {
    let pose: SpatialFrame
    try {
      pose = poseStage(rig, plan, stage, frame)
    } catch (e) {
      throw Error('Spatial frame ' + frame + '. ' + (e as Error).message)
    }
    for (const c of pose.contacts) {
      if (c.contact === 'plant') plants++
      if (c.contact === 'grip') {
        grips++
        const h = rig.props
          .find((p) => p.target === c.prop)!
          .handles.find((h) => h.socket === c.handle)!
        c.error = Math.max(
          c.error,
          Math.hypot(...minus(c.actual, onCard(pose.parts[c.prop!]!, h.point))),
        )
      }
      maxError = Math.max(maxError, c.error)
      maxWorldError = Math.max(maxWorldError, c.worldError)
      if (
        !Number.isFinite(c.error + c.worldError) ||
        Math.max(c.error, c.worldError) > plan.tolerance + 1e-7
      )
        misses.push({
          frame,
          actor: c.actor,
          socket: c.socket,
          error: c.error,
          worldError: c.worldError,
        })
    }
    poses.push(pose)
  }
  const sample = (f: number) => {
    if (!Number.isInteger(f) || !poses[f])
      throw Error('Frame outside spatial performance')
    return structuredClone(poses[f]!)
  }
  const report = {
    revision: fingerprint([base, rig, plan, stage]),
    frames: plan.frames,
    fps: plan.fps,
    ok: misses.length === 0,
    maxError,
    maxWorldError,
    plants,
    grips,
    misses,
  }
  return { report, poses, sample, origins, plan }
}
export function inspectStage(
  base: StudioProject,
  rig: unknown,
  plan: unknown,
  stage: unknown,
) {
  const { sample, report } = evaluate(base, rig, plan, stage)
  return { sample, report }
}
export function bakeStage(
  base: StudioProject,
  rig: unknown,
  body: unknown,
  stage: unknown,
) {
  const { poses, sample, report, origins, plan } = evaluate(
    base,
    rig,
    body,
    stage,
  )
  const miss = report.misses[0]
  if (miss)
    throw Error(
      'Unreachable ' +
        miss.actor +
        '.' +
        miss.socket +
        ' at frame ' +
        miss.frame +
        ' by ' +
        miss.worldError.toFixed(3) +
        ' world units, ' +
        miss.error.toFixed(3) +
        ' image units',
    )
  const tracks = new Map<string, PropertyTrack>()
  function write(
    target: string,
    property: PropertyTrack['property'],
    f: number,
    v: number,
  ) {
    const id = 'stage:' + target + ':' + property
    let t = tracks.get(id)
    if (!t) {
      const pivot =
        property === 'rotation' ||
        property === 'scaleX' ||
        property === 'scaleY'
      t = {
        id,
        target,
        property,
        steps: 0,
        keys: [],
        ...(pivot ? { pivot: { kind: 'root' } } : {}),
      }
      tracks.set(id, t)
    }
    if (!Number.isFinite(v))
      throw Error('Invalid transform on ' + target + ' at frame ' + f)
    const value = Number(v.toFixed(8)) || 0
    if (value !== t.keys.at(-1)?.value)
      t.keys.push({ time: f / plan.fps, value, ease: 'hold' })
  }
  for (const { frame: f, parts, visible } of poses) {
    // Bake stable ranks. A continuous move needs order keys only at crossings.
    const order = [...origins.keys()].sort(
      (a, b) => parts[a]!.order - parts[b]!.order,
    )
    order.forEach((id, i) => write(id, 'paintOrder', f, i))
    for (const [id, p] of Object.entries(parts)) {
      const [x, y] = minus(p.point, origins.get(id)!)
      write(id, 'x', f, x)
      write(id, 'y', f, -y)
      write(id, 'rotation', f, p.rotation)
      write(id, 'scaleX', f, p.sx)
      write(id, 'scaleY', f, p.sy)
    }
    for (const [id, on] of Object.entries(visible))
      write(id, 'visible', f, Number(on))
  }
  const motion = {
    ...base.motion,
    previewDuration: Math.max(
      plan.frames / plan.fps,
      base.motion.previewDuration,
    ),
    tracks: [...base.motion.tracks, ...tracks.values()],
  }
  const project = parseProject({ ...base, motion })
  compileMotion(project.motion)
  return { project, report, sample }
}
