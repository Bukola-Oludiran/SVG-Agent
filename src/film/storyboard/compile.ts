import { parseFilm, type FilmProject, type FilmShot } from '../core'
import { fingerprint } from '../continuity/schema'
import { inspectSequence } from '../continuity/inspect'
import { compileTransitions, type TransitionPlan } from '../transitions/plan'
import { compilePerformance } from '../../characters/performance'
import { compileDynamics } from '../../motion/dynamics/bake'
import { inspectInterval } from '../../characters/inbetweens'
import { emptyMotion, type StudioProject } from '../../motion/types'
import { inspectBoard, type Manifest } from './inspect'
import type { Panel } from './model'

type Source = ReturnType<typeof inspectBoard>
export type Revision = { film: FilmProject; manifest: Manifest }
export function missingDrawing() {
  const text =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><rect width="960" height="540" fill="#442f43"/><path d="M0 0L960 540M960 0L0 540" stroke="#bb8173" stroke-width="12"/></svg>'
  return {
    version: 1,
    source: { kind: 'svg', text },
    asset: { kind: 'svg', source: text },
    motion: emptyMotion(),
  } satisfies StudioProject
}
function shot(source: FilmProject, p: Panel, missing: boolean): FilmShot {
  const original = source.shots.find((s) => s.id === p.sourceShot)
  const { x, y, zoom } = p.staging
  const keep =
    original &&
    p.originalCamera === fingerprint(p.framing) &&
    p.durationFrames === original.durationFrames
  const camera = (keep ? original.camera : p.framing).map((k) => ({
    ...k,
    x: k.x + x,
    y: k.y + y,
    scale: k.scale * zoom,
  }))
  const { show, hide } = p.silhouette
  const changed = new Set([...show, ...hide, p.reveal?.target])
  const visibility = (original?.visibility ?? []).filter(
    (v) => !changed.has(v.target),
  )
  for (const target of [...show, ...hide])
    visibility.push({ target, frame: 0, visible: show.includes(target) })
  if (p.reveal) {
    const { target, frame } = p.reveal
    if (frame) visibility.push({ target, frame: 0, visible: false })
    visibility.push({ target, frame, visible: true })
  }
  return {
    ...(!missing ? original : {}),
    id: p.id,
    project: p.project,
    notes: [...new Set(p.beats.map((b) => b.action))].join(' '),
    camera,
    durationFrames: p.durationFrames,
    motionStartFrame: p.sourceFrame,
    visibility: missing ? [] : visibility,
  }
}
function layout(
  source: FilmProject,
  state: Source,
  preview: boolean,
  prior?: Revision,
) {
  const { board, panels, missing, hashes } = state
  const projects: FilmProject['projects'] = Object.create(null)
  const shots: FilmShot[] = []
  const transitions: TransitionPlan = {
    film: board.film,
    version: 1,
    compiler: 'two-shot-1',
    transitions: [],
  }
  const audio = preview ? undefined : structuredClone(source.audio)
  const cues = new Set<string>()
  let cursor = 0
  for (const p of panels) {
    const stand =
      preview &&
      missing.some(
        (m) => m.panel === p.id && m.kind === 'drawing' && m.id === p.project,
      )
    projects[p.project] ??= stand
      ? missingDrawing()
      : source.projects[p.project]!
    const old = prior?.film.shots.find((s) => s.id === p.id)
    const reuse =
      old &&
      prior &&
      prior.manifest.panels[p.id] === hashes[p.id] &&
      prior.manifest.shots[p.id] ===
        fingerprint([old, fingerprint(prior.film.projects[old.project])])
    shots.push(
      reuse
        ? old
        : shot(
            source,
            p,
            stand || (preview && missing.some((m) => m.panel === p.id)),
          ),
    )
    if (p.transition) {
      const t = structuredClone(p.transition)
      if (preview) {
        t.audio = { mode: 'carry' }
        t.protectedCues = []
        if (t.kind === 'mask' && !t.mask) t.kind = 'dissolve'
      }
      transitions.transitions.push(t)
    }
    for (const mark of p.cues) {
      if (cues.has(mark.id)) throw Error('Duplicate cue ' + mark.id)
      cues.add(mark.id)
      const cue = audio?.cues.find((c) => c.id === mark.id)
      if (cue) {
        if (cue.followAction) {
          if (cue.shot !== p.id || cue.frame !== mark.frame)
            throw Error('Resolve action cue ' + cue.id)
        } else if (
          cue.shot ||
          cue.frame !== cursor + mark.frame ||
          panels.some((a) => a.transition?.timing === 'overlap')
        ) {
          cue.shot = p.id
          cue.frame = mark.frame
        }
      }
    }
    cursor += p.durationFrames
  }
  const film = parseFilm({ ...source, shots, projects, audio })
  return {
    film,
    plan: transitions.transitions.length ? transitions : undefined,
  }
}
export function animatic(
  source: FilmProject,
  input: unknown,
  prior?: Manifest,
) {
  const state = inspectBoard(source, input, prior)
  const { film, plan } = layout(source, state, true)
  const program = plan ? compileTransitions(film, plan) : undefined
  const steps = state.panels.flatMap((p, i) => {
    const start = program?.starts[i] ?? 0
    const enter = program?.windows.find((w) => w.index === i)?.cut ?? start
    const exit =
      program?.windows.find((w) => w.index === i + 1)?.cut ??
      start + p.durationFrames
    const frames = new Set([
      enter,
      ...p.beats.map((b) => start + b.frame),
      ...p.cues.map((c) => start + c.frame),
      ...p.framing.map((k) => start + k.frame),
      ...(p.reveal ? [start + p.reveal.frame] : []),
      exit - 1,
    ])
    // Do not hold a passing occluder until the next camera key. Sample
    // again soon after a cue to show recovery from a short event.
    const hold = state.board.maxHoldFrames
    if (hold) {
      if (state.board.totalFrames / hold > 50000)
        throw Error('Too many animatic poses')
      for (let f = enter; f < exit; f += hold) frames.add(f)
      for (const cue of p.cues)
        frames.add(start + cue.frame + Math.max(1, Math.round(source.fps / 6)))
    }
    return [...frames]
      .filter((f) => f >= enter && f < exit)
      .sort((a, b) => a - b)
      .map((frame) => ({
        frame,
        panel: p.id,
        action:
          [...p.beats].reverse().find((b) => b.frame <= frame - start)
            ?.action ?? p.beats[0]!.action,
      }))
  })
  return { ...state, film, plan, steps }
}
export function compileBoard(
  source: FilmProject,
  input: unknown,
  prior?: Revision,
) {
  const state = inspectBoard(source, input, prior?.manifest)
  const { board, hashes, boundaries, missing, unapproved } = state
  if (missing.length)
    throw Error('Final blocked by stand-ins: ' + JSON.stringify(missing))
  if (unapproved.length)
    throw Error('Review changed panels: ' + unapproved.join(', '))
  const built = layout(source, state, false, prior)
  let film = built.film
  const plan = built.plan
  const reused: string[] = []
  const projects: Record<string, string> = Object.create(null)
  for (const id of Object.keys(film.projects)) {
    const list = board.recipes.filter((r) => r.project === id)
    const key = fingerprint([
      board.pins[id],
      list,
      board.fps,
      film.shots
        .filter((s) => s.project === id)
        .map((s) => [
          s.id,
          s.motionStartFrame,
          s.durationFrames,
          s.performance,
        ]),
    ])
    const old = prior?.film.projects[id]
    if (
      old &&
      prior?.manifest.projects[id] === fingerprint([key, fingerprint(old)])
    ) {
      film.projects[id] = old
      reused.push(id)
    } else
      for (const recipe of list) {
        if (recipe.kind === 'acting')
          film = compilePerformance(film, recipe.data, board.sequence).film
        else if (recipe.kind === 'dynamics')
          film.projects[id] = compileDynamics(
            film.projects[id]!,
            recipe.data,
          ).project
        else {
          if (recipe.data.fps !== board.fps)
            throw Error('Pose frame rate mismatch')
          const result = inspectInterval(film.projects[id]!, recipe.data)
          if (result.report.failures.length || result.report.maxError > 1)
            throw Error('Unresolved pose contacts in ' + id)
          film.projects[id] = result.project
        }
      }
    projects[id] = fingerprint([key, fingerprint(film.projects[id])])
  }
  film = parseFilm(film)
  const continuity = board.sequence
    ? inspectSequence(film, board.sequence)
    : undefined
  if (continuity?.findings.length)
    throw Error(
      'Continuity review required: ' + JSON.stringify(continuity.findings),
    )
  const program = plan ? compileTransitions(film, plan) : undefined
  if (program && program.length !== board.totalFrames)
    throw Error('Program duration mismatch')
  const projectHashes = Object.fromEntries(
    Object.entries(film.projects).map(([name, p]) => [name, fingerprint(p)]),
  )
  const manifest: Manifest = {
    panels: hashes,
    boundaries,
    projects,
    shots: Object.fromEntries(
      film.shots.map((s) => [s.id, fingerprint([s, projectHashes[s.project]])]),
    ),
  }
  return {
    board,
    film,
    plan,
    manifest,
    continuity,
    sheet: program?.sheet,
    impact: state.impact,
    reused,
  }
}
