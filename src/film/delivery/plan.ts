import { z } from 'zod'
import { filmShotSchema, totalFrames } from '../core'
import { motionSchema } from '../../motion/schema'
import { hash, parseData, reference } from '../../project/schema'
import { applyFill, digest, paintChange } from '../../project/exchange'
import { unique, verifyPin, type Artwork } from '../../project/catalog'
import { compileTransitions, transitionSchema } from '../transitions/plan'

const id = reference.shape.id
const scene = z.object({ id, pin: reference, motion: motionSchema }).strict()
const shot = filmShotSchema.omit({ project: true }).extend({
  id,
  scene: id,
  pin: reference.optional(),
  overrides: z.array(paintChange).default([]),
})
const reel = z.object({ id, shots: z.array(shot).min(1) }).strict()
const stem = z
  .object({
    id,
    hash,
    license: z.string().trim().min(1),
    gain: z.number().min(0).max(4),
    mute: z.boolean().default(false),
  })
  .strict()
export const manifest = z
  .object({
    version: z.literal(1),
    id,
    title: z.string().min(1),
    parent: hash.optional(),
    width: z.number().int().min(16).max(4096),
    height: z.number().int().min(16).max(4096),
    fps: z.number().int().min(1).max(120),
    background: z.string(),
    chunkFrames: z.number().int().min(1).max(3600),
    history: z.number().int().min(0).max(3600),
    scenes: z.array(scene).min(1),
    reels: z.array(reel).min(1),
    stems: z.array(stem).max(32),
    transitions: transitionSchema.optional(),
  })
  .strict()
export type Manifest = z.infer<typeof manifest>
export const fingerprint = (v: unknown) => digest(JSON.stringify(v))
export type Assets = Map<string, Artwork>
const edits = z.discriminatedUnion('scope', [
  paintChange.extend({ revision: hash, scope: z.literal('local'), shot: id }),
  paintChange.extend({
    revision: hash,
    scope: z.literal('shared'),
    scene: id,
    exclude: z.array(id).default([]),
  }),
  z
    .object({
      revision: hash,
      scope: z.literal('stem'),
      stem: id,
      gain: stem.shape.gain,
      mute: z.boolean(),
    })
    .strict(),
])

export function compileDelivery(input: unknown, assets: Assets) {
  const m = manifest.parse(input)
  for (const list of [m.scenes, m.reels, m.stems]) unique(list.map((v) => v.id))
  const requireLocal = (text: string) => {
    if (
      /(?:[a-z]+:\/\/|file:|^[a-z]:[\\/]|^\/|^~\/|^\\|\.\.[\\/])/i.test(text) ||
      /^(unknown|none|tbd|unlicensed)$/i.test(text)
    )
      throw Error('Missing local license or provenance')
  }
  for (const s of m.stems) requireLocal(s.license)
  const versions = new Map<string, string>()
  const artFor = (pin: z.infer<typeof reference>) => {
    const key = pin.id + '@' + pin.version
    if (versions.has(key) && versions.get(key) !== pin.hash)
      throw Error('Conflicting revision pins')
    versions.set(key, pin.hash)
    const art = verifyPin(assets.get(pin.hash), pin)
    if (art.kind !== 'svg') throw Error('Expected catalog artwork')
    requireLocal(art.reuse)
    requireLocal(art.provenance)
    if (/font-family|@font-face/i.test(art.source))
      throw Error('Outline fonts before delivery')
    return art
  }
  const scenes = new Map(m.scenes.map((s) => [s.id, s]))
  for (const s of m.scenes) artFor(s.pin)
  const uses = m.reels.flatMap((r) =>
    r.shots.map(({ scene, overrides, pin, ...shot }) => {
      const source = scenes.get(scene)
      if (!source || (pin && pin.id !== source.pin.id))
        throw Error('Unresolved scene pin')
      const ref = pin ?? source.pin,
        art = artFor(ref)
      unique(overrides.map((o) => o.target))
      let svg = art.source
      for (const o of overrides) {
        if (!art.palette.some((p) => p.target === o.target))
          throw Error('Override outside scene palette')
        svg = applyFill(svg, o)
      }
      const project = {
        version: 1,
        source: { kind: 'svg', text: svg },
        asset: { kind: 'svg', source: svg },
        motion: source.motion,
      }
      return {
        reel: r.id,
        scene,
        pin: ref,
        pinned: !!pin,
        overrides,
        shot: { ...shot, project: shot.id },
        project,
      }
    }),
  )
  const film = parseData({
    version: 1,
    id: m.id,
    title: m.title,
    width: m.width,
    height: m.height,
    fps: m.fps,
    background: m.background,
    shots: uses.map((u) => u.shot),
    projects: Object.fromEntries(uses.map((u) => [u.shot.id, u.project])),
  })
  if (!('shots' in film)) throw Error('Expected a film')
  const program = m.transitions
    ? compileTransitions(film, m.transitions)
    : undefined
  const length = program?.length ?? totalFrames(film)
  let cursor = 0
  const library = uses.map((u, i) => {
    const s = film.shots[i]!,
      start = program?.starts[i] ?? cursor,
      end = start + s.durationFrames
    cursor = end
    return {
      shot: s.id,
      scene: u.scene,
      reel: u.reel,
      pin: u.pin,
      pinned: u.pinned,
      overrides: u.overrides,
      start,
      end,
      visual: fingerprint({
        shot: s,
        project: film.projects[s.project],
        weather: program && [
          program.weather[i],
          program.layers[program.weather[i]!],
        ],
      }),
    }
  })
  const windows = program?.windows ?? []
  const spans = windows.map((w) => [w.start, w.end] as const)
  for (const [i, s] of film.shots.entries()) {
    const base = library[i]!.start
    const hold = s.performance?.hold,
      grip = s.performance?.grip
    if (hold)
      spans.push([base + hold.frame, base + hold.frame + hold.frames + 1])
    if (grip) spans.push([base + grip.start, base + grip.end + 1])
  }
  const chunks = []
  for (let start = 0; start < length; start += m.chunkFrames) {
    const end = Math.min(start + m.chunkFrames, length)
    let from = start,
      to = end
    for (const [a, b] of spans) {
      if (a < start && b > start) from = Math.min(from, a)
      if (a < end && b > end) to = Math.max(to, b)
    }
    from = Math.max(0, from - m.history)
    to = Math.min(length, to)
    const blends = windows.filter((w) => w.start < end && w.end > start)
    const dependencies = library.filter(
      (s) =>
        (s.start < end && s.end > start) ||
        blends.some((w) => [w.incoming, w.outgoing].includes(s.shot)),
    )
    // Seekable baked poses need warm-up time, but the paint of a previous,
    // invisible shot is never an input to the next shot's solver.
    const source = fingerprint({
      width: m.width,
      height: m.height,
      background: m.background,
      fps: m.fps,
      start,
      end,
      from,
      to,
      blends,
      dependencies: dependencies.map((d) => [d.shot, d.start, d.visual]),
    })
    chunks.push({
      start,
      end,
      from,
      to,
      shots: dependencies.map((d) => d.shot),
      source,
    })
  }
  return {
    manifest: m,
    revision: fingerprint(m),
    film,
    length,
    library,
    chunks,
    assets,
  }
}
export type Delivery = ReturnType<typeof compileDelivery>

export function reviseDelivery(base: Delivery, input: unknown) {
  const edit = edits.parse(input)
  if (edit.revision !== base.revision) throw Error('Stale delivery revision')
  const m = structuredClone(base.manifest),
    assets = new Map(base.assets)
  m.parent = base.revision
  if (edit.scope === 'stem') {
    const item = m.stems.find((s) => s.id === edit.stem)
    if (!item) throw Error('Missing stem')
    if (item.gain === edit.gain && item.mute === edit.mute)
      throw Error('Unchanged stem')
    item.gain = edit.gain
    item.mute = edit.mute
  } else {
    const change = { target: edit.target, fill: edit.fill }
    if (edit.scope === 'local') {
      const s = m.reels.flatMap((r) => r.shots).find((s) => s.id === edit.shot)
      if (!s) throw Error('Unknown shot')
      s.overrides = s.overrides
        .filter((o) => o.target !== edit.target)
        .concat(change)
    } else {
      const s = m.scenes.find((s) => s.id === edit.scene)
      if (!s || edit.exclude.some((id) => !m.reels.some((r) => r.id === id)))
        throw Error('Unknown scene or reel')
      const original = assets.get(s.pin.hash)!
      if (!original.palette.some((p) => p.target === change.target))
        throw Error('Unknown palette target')
      const art = {
        ...original,
        version:
          1 +
          Math.max(
            ...Array.from(assets.values())
              .filter((a) => a.id === original.id)
              .map((a) => a.version),
          ),
        source: applyFill(original.source, change),
      }
      for (const r of m.reels)
        if (edit.exclude.includes(r.id))
          for (const use of r.shots) if (use.scene === s.id) use.pin ??= s.pin
      const hash = fingerprint(art)
      assets.set(hash, art)
      s.pin = { id: art.id, version: art.version, hash }
    }
  }
  const result = compileDelivery(m, assets)
  const affected = result.library
    .filter((s, i) => s.visual !== base.library[i]!.visual)
    .map((s) => s.shot)
  if (!affected.length && edit.scope !== 'stem')
    throw Error('No affected shots')
  return {
    result,
    affected,
    rebuild: result.chunks
      .filter((c, i) => c.source !== base.chunks[i]!.source)
      .map((c) => c.start),
  }
}
