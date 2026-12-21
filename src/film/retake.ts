import { z } from 'zod'
import { parseFilm, totalFrames, evaluateFilm, type FilmProject } from './core'
import { fingerprint } from './continuity/schema'
import { sampleKeys, type StudioProject } from '../motion/core'
import { parseVoice, type VoiceTake } from './voice'
import { mediaHash, pcm16, type FilmAudio } from './audio'

export type Range = [number, number]
export type Caption = { start: number; end: number; line: string; name: string }
export type Source = {
  film: FilmProject
  // Older journals include the original production labels in their approval digest.
  subjects?: { attachment: string; prop: string; weather: string }
  master?: { wav: string; terms: string }
  reaction?: { shot: string; frame: number; targets: string[] }
  paint?: { shot: string; id: string; from: string }
  contact?: { shot: string; solved: FilmProject }
  dialogue?: {
    shot: string
    line: number
    start: number
    horn: number
    bed: string
    voice: string
    captions: Caption[]
    takes: VoiceTake[]
    mouth: string[]
    bank: Record<string, string>
  }
}
export const settings = z
  .object({
    delay: z.number().int().min(-12).max(12).default(0),
    color: z
      .string()
      .regex(/^#[a-fA-F0-9]{6}$/)
      .optional(),
    shared: z.boolean().default(false),
    solve: z.boolean().default(false),
    voice: z.enum(['original', 'short', 'long']).default('original'),
    ripple: z.boolean().default(false),
  })
  .strict()
export type Settings = z.infer<typeof settings>
const hash = z.string().regex(/^[a-f0-9]{64}$/)
export const request = z
  .object({
    version: z.literal(1),
    base: hash,
    parent: hash,
    reason: z.string().trim().min(1).max(240),
    settings,
    approval: hash.optional(),
  })
  .strict()
export type Request = z.infer<typeof request>
export function revision(base: string, s: Settings) {
  return fingerprint([base, s])
}
export const decode = (s: string) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export function encode(b: Uint8Array) {
  let text = ''
  for (let i = 0; i < b.length; i += 16384)
    text += String.fromCharCode(...b.subarray(i, i + 16384))
  return btoa(text)
}
export function mastered(wav: Uint8Array, terms: string): FilmAudio {
  const hash = mediaHash(wav)
  return {
    version: 1,
    sampleRate: 48000,
    cues: [{ id: 'head', frame: 0, followAction: false }],
    sources: [{ id: 'mix', hash, terms }],
    media: [{ hash, wav: encode(wav) }],
    clips: [
      {
        id: 'master',
        source: 'mix',
        cue: 'head',
        gain: 1,
        pan: 0,
        offsetFrames: 0,
        trimStart: 0,
        mute: false,
        fadeIn: 0,
        fadeOut: 0,
        stopAtCut: false,
      },
    ],
  }
}
export function clock(f: FilmProject, id: string) {
  let start = 0
  for (const shot of f.shots) {
    if (shot.id === id) return { shot, start, end: start + shot.durationFrames }
    start += shot.durationFrames
  }
  throw Error('Missing shot ' + id)
}
function local(f: FilmProject, id: string) {
  const { shot } = clock(f, id),
    key = shot.project + '--' + id
  if (Object.hasOwn(f.projects, key)) throw Error('Copy exists ' + key)
  f.projects[key] = structuredClone(f.projects[shot.project]!)
  shot.project = key
  return f.projects[key]!
}
function paint(p: StudioProject, id: string, from: string, to: string) {
  if (p.asset.kind !== 'svg' || !/^[-\w]+$/.test(id))
    throw Error('Expected a named SVG control')
  const tag = '<path id="' + id + '" ',
    pieces = p.asset.source.split(tag)
  const fill = 'fill="' + from + '"'
  if (pieces.length !== 2 || !pieces[1]!.split('>')[0]!.includes(fill))
    throw Error('Stale paint binding ' + id)
  const svg = pieces[0] + tag + pieces[1]!.replace(fill, 'fill="' + to + '"')
  p.asset.source = svg
  p.source = { kind: 'svg', text: svg }
}
// The original stereo bed is free of voices and voice reflections. Insert
// a crossfaded loop of steady traffic before its last horn. Keep the exact
// tail and all following samples, including the next speaker's lead-in.
function splice(
  master: Uint8Array,
  bed64: string,
  take: VoiceTake,
  a: number,
  b: number,
  delta: number,
) {
  const rate = 48000,
    N = 2000,
    voice = pcm16(decode(take.wav), rate)
  const original = pcm16(master, rate),
    bed = pcm16(decode(bed64), rate)
  const n = (b - a + delta) * N,
    insert = delta * N
  if (
    original.channels !== 2 ||
    master.length !== 44 + original.frames * 4 ||
    bed.channels !== 2 ||
    bed.frames !== (b - a) * N ||
    voice.frames > n
  )
    throw Error('Wrong stem length')
  const out = new Uint8Array(master.length + 4 * insert),
    v = new DataView(out.buffer)
  out.set(master.subarray(0, 44 + 4 * a * N))
  out.set(master.subarray(44 + 4 * b * N), 44 + 4 * (b + delta) * N)
  v.setUint32(4, out.length - 8, true)
  v.setUint32(40, out.length - 44, true)
  const wave = (i: number, ch: number) =>
    i >= 0 && i < voice.frames ? voice.read(i, ch) : 0
  const loop = 16 * N,
    fade = N
  const ambience = (i: number, c: number) => {
    if (!delta || i < loop) return bed.read(i, c)
    const blend = (x: number, y: number, u: number) => x + (y - x) * u
    const j = i - loop,
      k = j % loop
    // Fade from the outgoing bed into each repeat, then back to the
    // original recording before the end of the replacement window.
    const repeated =
      k < fade
        ? blend(bed.read(loop + k, c), bed.read(k, c), k / fade)
        : bed.read(k, c)
    if (j < insert) return repeated
    const t = j - insert
    return t < fade
      ? blend(repeated, bed.read(loop + t, c), t / fade)
      : bed.read(loop + t, c)
  }
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 2; c++) {
      let voiceBus = wave(i, c)
      for (const [ms, gain] of [
        [19, 0.052],
        [62, 0.036],
        [105, 0.024],
      ] as const)
        voiceBus += gain * wave(i - (ms + c * 7) * 48, 1 - c)
      const fadeOut = Math.min(1, (n - 1 - i) / 480)
      const value = Math.round(ambience(i, c) + voiceBus * 0.76 * fadeOut)
      if (value > 32767 || value < -32768)
        throw Error('Clipped replacement at ' + i)
      v.setInt16(44 + 4 * (a * N + i) + 2 * c, value, true)
    }
  return out
}
export type Dependency = {
  source: string
  shot: string
  old: Range
  next: Range
  keys: string[]
  links: string[]
  reuse?: boolean
}
function dub(
  f: FilmProject,
  d: NonNullable<Source['dialogue']>,
  s: Settings,
  wav: Uint8Array,
  deps: Dependency[],
) {
  const take = parseVoice(d.takes.find((t) => t.id === s.voice))
  const { shot, start, end } = clock(f, d.shot),
    a = d.start,
    old = d.captions[d.line]!
  const delta = Math.max(0, a + take.frames + 1 - end)
  if (
    take.fps !== f.fps ||
    a < start ||
    a > old.start ||
    d.captions[d.line - 1]!.end > a ||
    old.end > end ||
    d.captions[d.line + 1]!.start < end
  )
    throw Error('Invalid dialogue binding')
  if (delta && !s.ripple)
    throw Error(
      'First conflict at frame ' +
        end +
        ': cut to ' +
        evaluateFilm(f, end).shotId +
        '. Need ' +
        delta +
        ' more frames.',
    )
  const p = local(f, d.shot),
    shift = shot.motionStartFrame - start,
    keys: string[] = []
  for (const name of d.mouth) {
    const track = p.motion.tracks.find(
      (t) => t.target === name && t.property === 'visible',
    )
    if (!track) throw Error('Missing mouth binding ' + name)
    keys.push(track.id)
    const kept = track.keys.filter((k) => k.time < (a + shift) / 24)
    for (const cue of take.cues) {
      const target = d.bank[cue.shape]
      if (!target || !d.mouth.includes(target))
        throw Error('Unknown speech shape ' + cue.shape)
      kept.push({
        time: (a + shift + cue.frame) / 24,
        value: Number(target === name),
        ease: 'hold',
      })
    }
    kept.push({
      time: (a + shift + take.frames) / 24,
      value: Number(name === d.bank.rest),
      ease: 'hold',
    })
    track.keys = kept
  }
  if (delta) {
    // Keep later shots on their source clocks. Resample just this instance.
    for (const t of p.motion.tracks) {
      if (keys.includes(t.id)) continue
      const original = t.keys
      t.keys = Array.from({ length: shot.durationFrames + delta }, (_, i) => {
        const x = start + i,
          src =
            x < a ? x : a + ((x - a) * (end - a - 1)) / (end + delta - a - 1)
        return {
          time: (x + shift) / 24,
          value: sampleKeys(original, (src + shift) / 24),
          ease: 'hold' as const,
        }
      })
      keys.push(t.id)
    }
    shot.durationFrames += delta
    p.motion.previewDuration = Math.max(
      p.motion.previewDuration,
      (end + shift + delta) / 24,
    )
    for (const after of f.shots.slice(f.shots.indexOf(shot) + 1)) {
      const pos = clock(f, after.id)
      deps.push({
        source: 'ripple',
        shot: after.id,
        old: [pos.start - delta, pos.end - delta],
        next: [pos.start, pos.end],
        keys: [],
        links: ['cut', 'captions', 'soundtrack', 'camera: local clock'],
        reuse: true,
      })
    }
  }
  deps.unshift({
    source: 'line ' + (d.line + 1),
    shot: d.shot,
    old: [a, end],
    next: [a, end + delta],
    keys,
    links: [
      'mouth',
      'exposures',
      'camera: retained',
      'secondary: hand',
      'captions',
      'voice',
      'room',
      'final horn',
      'frames',
    ],
  })
  const captions = d.captions.map((r, i) =>
    i === d.line
      ? { ...r, start: a, end: a + take.frames, line: take.words }
      : i > d.line
        ? { ...r, start: r.start + delta, end: r.end + delta }
        : r,
  )
  return {
    wav: splice(wav, d.bed, take, a, end, delta),
    captions,
    horn: d.horn + delta,
  }
}
export function buildRetake(src: Source, raw: unknown) {
  const s = settings.parse(raw),
    deps: Dependency[] = []
  if (
    (s.delay && !src.reaction) ||
    (s.color && !src.paint) ||
    (s.solve && !src.contact) ||
    (s.voice !== 'original' && !src.dialogue) ||
    (s.shared && !s.color) ||
    (s.ripple && s.voice === 'original')
  )
    throw Error('Control not bound in this production')
  const f = structuredClone(s.solve ? src.contact!.solved : src.film)
  if (f.fps !== 24) throw Error('This production requires a 24 fps clock')
  if (s.solve) {
    const { shot, start, end } = clock(f, src.contact!.shot)
    deps.push({
      source: 'press',
      shot: shot.id,
      old: [start, end],
      next: [start, end],
      keys: f.projects[shot.project]!.motion.tracks.map((t) => t.id),
      links: ['reach', 'wrist', 'finger', 'switch', 'contact', 'frames'],
    })
  }
  if (s.color) {
    const c = src.paint!,
      key = clock(f, c.shot).shot.project
    const shots = f.shots.filter(
      (t) => t.project === key && (s.shared || t.id === c.shot),
    )
    paint(s.shared ? f.projects[key]! : local(f, c.shot), c.id, c.from, s.color)
    for (const shot of shots) {
      const { start, end } = clock(f, shot.id)
      deps.push({
        source: c.id,
        shot: shot.id,
        old: [start, end],
        next: [start, end],
        keys: [],
        links: [
          'paint',
          (src.subjects?.attachment ?? 'bearing') + ': inherited',
          (src.subjects?.prop ?? 'compass') + ': protected',
          'frames',
        ],
      })
    }
  }
  if (s.delay) {
    const r = src.reaction!,
      { start, shot, end } = clock(f, r.shot),
      p = local(f, r.shot),
      keys = []
    const shifted = r.frame + s.delay,
      source = shot.motionStartFrame + r.frame - start
    if (shifted <= start || shifted >= end) throw Error('Reaction crosses cut')
    for (const target of r.targets) {
      const t = p.motion.tracks.find(
        (t) => t.target === target && t.property === 'visible',
      )
      const k = t?.keys.find((k) => Math.abs(k.time * 24 - source) < 1e-6)
      if (!t || !k) throw Error('Stale timing binding ' + target)
      const index = t.keys.indexOf(k),
        time = (source + s.delay) / 24
      if (
        time <= (t.keys[index - 1]?.time ?? -1) ||
        time >= (t.keys[index + 1]?.time ?? Infinity)
      )
        throw Error('Reaction crosses another key')
      k.time = time
      keys.push(t.id)
    }
    deps.push({
      source: 'reaction',
      shot: shot.id,
      old: [r.frame, r.frame + 1],
      next: [shifted, shifted + 1],
      keys,
      links: [
        'exposures',
        'head: protected',
        'camera: protected',
        (src.subjects?.weather ?? 'snow') + ': protected',
        'score: protected',
        'frames',
      ],
    })
  }
  let audio = {
    wav: src.master ? decode(src.master.wav) : new Uint8Array(),
    captions: src.dialogue?.captions ?? [],
    horn: src.dialogue?.horn,
  }
  if (s.voice !== 'original') audio = dub(f, src.dialogue!, s, audio.wav, deps)
  const film = parseFilm(f)
  if (src.master && pcm16(audio.wav, 48000).frames !== totalFrames(film) * 2000)
    throw Error('Audio clock mismatch')
  return { film, deps, ...audio }
}
export type Retake = ReturnType<typeof buildRetake>
export function reviewEdit(
  src: Source,
  base: string,
  parent: string,
  raw: unknown,
) {
  const edit = request.parse(raw)
  if (edit.base !== base || edit.parent !== parent)
    throw Error('Stale edit parent')
  const take = buildRetake(src, edit.settings),
    next = revision(base, edit.settings)
  const approval = fingerprint([
    { ...edit, approval: undefined },
    next,
    take.deps,
  ])
  if (edit.approval && edit.approval !== approval)
    throw Error('Stale review approval')
  return {
    take,
    receipt: {
      base,
      parent,
      next,
      reason: edit.reason,
      settings: edit.settings,
      approval,
      dependencies: take.deps,
    },
  }
}
export function srt(lines: Caption[]) {
  const stamp = (f: number) =>
    new Date(Math.round((f * 1000) / 24))
      .toISOString()
      .slice(11, 23)
      .replace('.', ',')
  return lines
    .map((c, i) =>
      [i + 1, stamp(c.start) + ' --> ' + stamp(c.end), c.line, ''].join('\n'),
    )
    .join('\n')
}

const record = z
  .object({
    version: z.literal(1),
    base: hash,
    accepted: z.array(request).max(128),
    draft: request.optional(),
  })
  .strict()
export type Journal = z.infer<typeof record>
export function journal(src: Source): Journal {
  return { version: 1, base: fingerprint(src), accepted: [] }
}
export function current(j: Journal) {
  const s = j.accepted.at(-1)?.settings ?? settings.parse({})
  return { settings: s, parent: revision(j.base, s) }
}
export function preview(src: Source, j: Journal, input: unknown) {
  if (j.base !== fingerprint(src)) throw Error('Different source revision')
  const last = current(j)
  const { take, receipt } = reviewEdit(src, j.base, last.parent, input)
  const draft = request.parse({
    ...request.parse(input),
    approval: receipt.approval,
  })
  // Builds use the immutable source cache. Receipts also record the
  // immediate parent ranges, including controls removed by this edit.
  const previous = j.accepted.length ? buildRetake(src, last.settings).deps : []
  const pending = new Map(previous.map((d) => [d.source + '/' + d.shot, d]))
  const changes: Dependency[] = []
  for (const dep of take.deps) {
    const key = dep.source + '/' + dep.shot,
      before = pending.get(key)
    pending.delete(key)
    if (
      !before ||
      fingerprint(before) !== fingerprint(dep) ||
      (dep.source === src.paint?.id &&
        last.settings.color !== draft.settings.color)
    )
      changes.push({ ...dep, old: before?.next ?? dep.old })
  }
  for (const dep of pending.values())
    changes.push({ ...dep, old: dep.next, next: dep.old })
  return {
    take,
    receipt: { ...receipt, changes, previous: last.settings },
    journal: { ...j, draft },
  }
}
export function accept(src: Source, j: Journal) {
  if (!j.draft?.approval) throw Error('Preview first')
  const result = preview(src, j, j.draft)
  return {
    ...result,
    journal: record.parse({
      ...j,
      accepted: [...j.accepted, j.draft],
      draft: undefined,
    }),
  }
}
export function undo(j: Journal): Journal {
  if (!j.accepted.length) throw Error('No accepted revision')
  const accepted = j.accepted.slice(0, -1)
  // Keep the displaced work editable. A changed parent always needs a new preview.
  return {
    ...j,
    accepted,
    draft: {
      ...(j.draft ?? j.accepted.at(-1)!),
      parent: current({ ...j, accepted }).parent,
      approval: undefined,
    },
  }
}
export function reopen(src: Source, raw: unknown) {
  const j = record.parse(raw),
    base = fingerprint(src)
  if (j.base !== base) throw Error('Different source revision')
  let head = revision(base, settings.parse({}))
  for (const item of j.accepted) {
    if (!item.approval) throw Error('Unapproved edit')
    head = reviewEdit(src, base, head, item).receipt.next
  }
  if (j.draft) reviewEdit(src, base, head, j.draft)
  return j
}
