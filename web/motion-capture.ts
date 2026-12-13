import { z } from 'zod'
import { createMotion } from '../src/motion/player'
import {
  compileMotion,
  emptyMotion,
  parseMotion,
  parseProject,
} from '../src/motion/core'
import { validateMesh } from '../src/motion/schema'
import { sanitizeSvg, rigSvg } from '../src/motion/svg-import'
import {
  autoWeights,
  importScopper,
  paintWeights,
  skinPart,
  worldBones,
  normalizedToPixel,
} from '../src/motion/rig'
import type {
  Bone,
  MotionController,
  StudioProject,
  Pivot,
} from '../src/motion/types'
import type {
  JointCheck,
  PoseEvidence,
  EvidencePoint,
} from '../src/motion/agent-evidence'
export interface RigInstructions {
  selectedParts?: string[]
  density?: number
  parts?: {
    target: string
    bones?: Bone[]
    paints?: {
      bone: string
      point: [number, number]
      radius: number
      strength: number
    }[]
  }[]
}
const finite = z.number().finite(),
  pair = z.tuple([finite, finite])
const rigSchema = z
  .object({
    selectedParts: z.array(z.string().min(1)).optional(),
    density: finite.int().min(1).max(64).optional(),
    parts: z
      .array(
        z
          .object({
            target: z.string().min(1),
            bones: z
              .array(
                z
                  .object({
                    id: z.string().min(1),
                    parent: z.string().min(1).optional(),
                    pivot: pair,
                    tip: pair,
                  })
                  .strict(),
              )
              .optional(),
            paints: z
              .array(
                z
                  .object({
                    bone: z.string().min(1),
                    point: pair,
                    radius: finite.positive(),
                    strength: finite.min(-1).max(1),
                  })
                  .strict(),
              )
              .optional(),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()
interface CaptureInput {
  source: string
  kind: 'svg' | 'moonxml' | 'json'
  motion?: unknown
  idPrefix?: string
  joints?: JointCheck[]
  rig?: RigInstructions
}
let player: MotionController | undefined,
  project: StudioProject,
  svg: SVGSVGElement | undefined,
  prefix = '',
  checks: JointCheck[] = [],
  warnings: string[] = []
let landmarks = new Map<
  string,
  { element: SVGGraphicsElement; points: [number, number][] }
>()
const stage = document.getElementById('stage')!
const point = (p: DOMPoint): EvidencePoint => ({ x: p.x, y: p.y })
function graphElement(id: string) {
  return Array.from(
    svg?.querySelectorAll<SVGGraphicsElement>('[id]') ?? [],
  ).find((el) => el.id === prefix + id && typeof el.getScreenCTM === 'function')
}
function inferChecks() {
  const pivots = new Map<string, Pivot>()
  for (const p of project.motion.presets) {
    if (p.pivot) pivots.set(p.target, p.pivot)
    else if (p.verb === 'limb')
      pivots.set(p.target, { kind: 'joint', target: p.anchor ?? 'torso' })
  }
  for (const t of compileMotion(project.motion).tracks)
    if (t.pivot) pivots.set(t.target, t.pivot)
  for (const [target, pivot] of pivots) {
    if (
      pivot.kind !== 'joint' &&
      !(pivot.kind === 'box' && pivot.target && pivot.target !== target)
    )
      continue
    const anchorId = pivot.target!,
      part = graphElement(target),
      anchor = graphElement(anchorId)
    if (!part || !anchor) continue
    const b = part.getBoundingClientRect(),
      a = anchor.getBoundingClientRect()
    const screen =
      pivot.kind === 'joint'
        ? new DOMPoint(
            Math.max(b.left, Math.min(b.right, a.left + a.width / 2)),
            Math.max(b.top, Math.min(b.bottom, a.top + a.height / 2)),
          )
        : new DOMPoint(a.left + a.width * pivot.x, a.top + a.height * pivot.y)
    const p = screen.matrixTransform(part.getScreenCTM()!.inverse()),
      q = screen.matrixTransform(anchor.getScreenCTM()!.inverse())
    const id = `${target}->${anchorId}`
    if (!checks.some((c) => c.id === id))
      checks.push({
        id,
        part: target,
        anchor: anchorId,
        partPoint: [p.x, p.y],
        anchorPoint: [q.x, q.y],
      })
  }
}
async function load(input: CaptureInput) {
  player?.destroy()
  stage.replaceChildren()
  svg = undefined
  landmarks = new Map()
  warnings = []
  prefix = input.idPrefix ?? ''
  checks = structuredClone(input.joints ?? [])
  if (input.kind === 'json') {
    const data: unknown = JSON.parse(input.source)
    if ((data as { asset?: unknown }).asset) project = parseProject(data)
    else if ((data as { kind?: string }).kind === 'mesh')
      project = {
        version: 1,
        source: { kind: 'scopper', text: input.source },
        asset: validateMesh(data),
        motion: emptyMotion(),
      }
    else
      project = {
        version: 1,
        source: { kind: 'scopper', text: input.source },
        asset: importScopper(data),
        motion: emptyMotion(),
      }
  } else {
    let source = input.source
    if (input.kind === 'moonxml') {
      const [{ xmlToDocument }, { compileToSvg }, { preloadFonts }] =
        await Promise.all([
          import('../src/ir/xml'),
          import('../src/compile/resolve'),
          import('./font-loader.browser'),
        ])
      await preloadFonts()
      source = compileToSvg(xmlToDocument(source)).svg
    }
    const clean = sanitizeSvg(source)
    warnings.push(...clean.warnings)
    project = {
      version: 1,
      source: { kind: input.kind, text: input.source },
      asset: { kind: 'svg', source: clean.source },
      motion: emptyMotion(),
    }
  }
  if (input.motion !== undefined) project.motion = parseMotion(input.motion)
  if (input.rig) {
    const rig = rigSchema.parse(input.rig)
    if (project.asset.kind === 'mesh')
      for (const part of project.asset.parts)
        if (part.oracle) {
          const original = skinPart(
            part,
            Object.fromEntries(
              part.bones.map((bone, i) => [
                bone.id,
                ((part.oracle!.angles[i] ?? 0) * 180) / Math.PI,
              ]),
            ),
          )
          if (
            original.length !== part.oracle.positions.length ||
            original.some(
              (v, i) => Math.abs(v - part.oracle!.positions[i]!) > 1e-5,
            )
          )
            throw new Error(`Source oracle mismatch: ${part.id}`)
        }
    if (project.asset.kind === 'svg')
      project.asset = await rigSvg(
        project.asset.source,
        rig.selectedParts ?? [],
        rig.density ?? 12,
      )
    for (const edit of rig.parts ?? []) {
      const part = project.asset.parts.find((p) => p.id === edit.target)
      if (!part) throw new Error(`Unknown rig part ${edit.target}`)
      if (edit.bones) {
        part.bones = structuredClone(edit.bones)
        autoWeights(part)
      }
      for (const paint of edit.paints ?? []) {
        if (!part.bones.some((b) => b.id === paint.bone))
          throw new Error(`Unknown paint bone ${paint.bone}`)
        if (
          !(paint.radius > 0) ||
          !Number.isFinite(paint.strength) ||
          Math.abs(paint.strength) > 1
        )
          throw new Error('Invalid weight brush')
        paintWeights(
          part,
          paint.bone,
          paint.point,
          paint.radius,
          paint.strength,
        )
      }
      delete part.oracle // Reference pose applies to the original rig, not an edited rest skeleton.
    }
    validateMesh(project.asset)
  }
  compileMotion(project.motion)
  if (project.asset.kind === 'svg') {
    const clean = sanitizeSvg(project.asset.source)
    project.asset.source = clean.source
    warnings.push(...clean.warnings)
    stage.innerHTML = clean.source
    svg = stage.querySelector('svg')!
    for (const el of Array.from(
      svg.querySelectorAll<SVGGraphicsElement>('[id]'),
    )) {
      if (
        typeof el.getBBox !== 'function' ||
        el.closest('defs,clipPath,mask,pattern,marker')
      )
        continue
      const id = el.id.startsWith(prefix) ? el.id.slice(prefix.length) : el.id,
        b = el.getBBox()
      landmarks.set(id, {
        element: el,
        points: [
          [b.x, b.y],
          [b.x + b.width, b.y],
          [b.x + b.width, b.y + b.height],
          [b.x, b.y + b.height],
          [b.x + b.width / 2, b.y + b.height / 2],
        ],
      })
    }
    inferChecks()
    for (const check of checks)
      if (!graphElement(check.part) || !graphElement(check.anchor))
        throw new Error(`Unknown explicit joint target ${check.id}`)
  } else if (checks.length)
    throw new Error(
      'Explicit element-local joint checks apply to SVG assets; mesh bone attachments are measured automatically',
    )
  player = await createMotion(svg ?? stage, project.asset, project.motion, {
    idPrefix: prefix,
    observeVisibility: false,
    respectReducedMotion: false,
  })
  player.revert()
  await document.fonts.ready
  return {
    project,
    warnings: [...new Set(warnings)],
    checks,
    targets: svg
      ? [...landmarks.keys()]
      : project.asset.kind === 'mesh'
        ? project.asset.parts.map((p) => ({ id: p.id, bones: p.bones }))
        : [],
    metricScope: svg
      ? 'SVG authored-local box landmarks in capture pixels'
      : 'Mesh skinned vertices and bone attachments before part/group transform channels; inspect images for composed motion',
  }
}
function measure(time: number, rest = false): PoseEvidence {
  const result: PoseEvidence = { time, parts: {}, joints: {} }
  if (svg) {
    for (const [id, { element, points }] of landmarks) {
      const matrix = element.getScreenCTM()!
      result.parts[id] = points.map(([x, y]) =>
        point(new DOMPoint(x, y).matrixTransform(matrix)),
      )
    }
    for (const c of checks) {
      const p = graphElement(c.part)!,
        a = graphElement(c.anchor)!
      result.joints[c.id] = {
        part: point(
          new DOMPoint(...c.partPoint).matrixTransform(p.getScreenCTM()!),
        ),
        anchor: point(
          new DOMPoint(...c.anchorPoint).matrixTransform(a.getScreenCTM()!),
        ),
      }
    }
  } else if (project.asset.kind === 'mesh') {
    const asset = project.asset,
      rect = stage.getBoundingClientRect(),
      fit = Math.min(rect.width / asset.width, rect.height / asset.height),
      angles = Object.fromEntries(
        (rest ? [] : compileMotion(project.motion).sample(time))
          .filter((s) => s.property === 'angle')
          .map((s) => [s.target, s.value]),
      )
    const screen = (x: number, y: number): EvidencePoint => {
      const [p, q] = normalizedToPixel(x, y, asset.width, asset.height)
      return {
        x: p * fit + (rect.width - asset.width * fit) / 2,
        y: q * fit + (rect.height - asset.height * fit) / 2,
      }
    }
    for (const part of asset.parts) {
      const vertices = skinPart(part, angles)
      result.parts[part.id] = Array.from(
        { length: vertices.length / 2 },
        (_, i) => screen(vertices[i * 2]!, vertices[i * 2 + 1]!),
      )
      const world = worldBones(part.bones, angles)
      for (const [i, bone] of part.bones.entries()) {
        if (!bone.parent) continue
        const parentIndex = part.bones.findIndex((b) => b.id === bone.parent),
          parent = part.bones[parentIndex]!,
          m = world[i]!,
          p = world[parentIndex]!
        result.joints[bone.id] = {
          part: screen(
            m[0] * bone.pivot[0] + m[2] * bone.pivot[1] + m[4],
            m[1] * bone.pivot[0] + m[3] * bone.pivot[1] + m[5],
          ),
          anchor: screen(
            p[0] * parent.tip[0] + p[2] * parent.tip[1] + p[4],
            p[1] * parent.tip[0] + p[3] * parent.tip[1] + p[5],
          ),
        }
      }
    }
  }
  return result
}
function seek(time: number) {
  player!.seek(time)
  return measure(time)
}
Object.assign(window, {
  motionCapture: {
    load,
    seek,
    async contacts(action: import('../src/motion/ik').ReachAction) {
      if (!svg || !player) throw Error('Contact measurement requires an SVG project')
      const {measureContacts} = await import('../src/motion/contact-evidence')
      player.revert()
      try {return measureContacts(svg,action,t=>player!.seek(t))}
      finally {player.revert()}
    },
    rest() {
      player!.revert()
      return measure(0, true)
    },
    get diagnostics() {
      return player?.diagnostics ?? []
    },
    get project() {
      return project
    },
  },
})
