import { facePanel } from './face-panel'
import { modelSheetPanel } from './model-sheet'
import { posePanel } from './inbetweens'
import { dynamicsPanel } from './dynamics'
import { compileSecondary, secondarySchema, type SecondaryPlan } from '../src/motion/secondary'
import { compileSwim, swimSchema, type SwimPlan } from '../src/motion/swim'
import { compilePathRig, editSeam, seamControls } from '../src/motion/path-rig'
import { pathRestSvg } from '../src/motion/path-export'
import {createReachEditor} from './reach-editor'
import { createMotion } from '../src/motion/player'
import {
  compileMotion,
  convertPreset,
  emptyMotion,
  restValue,
} from '../src/motion/core'
import {
  easingNames,
  parseMotion,
  parseProject,
  validateMesh,
} from '../src/motion/schema'
import {
  autoWeights,
  importScopper,
  paintWeights,
  normalizedToPixel,
  pixelToNormalized,
  skinPart,
  worldBones,
} from '../src/motion/rig'
import { rigSvg, sanitizeSvg } from '../src/motion/svg-import'
import type {
  Bone,
  MeshPart,
  MotionController,
  Preset,
  Property,
  StudioProject,
} from '../src/motion/types'
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
const input = (id: string) => $<HTMLInputElement>(id),
  select = (id: string) => $<HTMLSelectElement>(id),
  number = (id: string) => Number(input(id).value)
let project: StudioProject | undefined,
  player: MotionController | undefined,
  selected = '',
  trackId = '',
  boneId = '',
  keyIndex = -1,
  time = 0,
  generation = 0,
  playing = false
const checked = new Set<string>(),
  undo: string[] = [],
  redo: string[] = []
const uid = () => crypto.randomUUID()
const status = (message: string) => {
  $('status').textContent = message
}
const fail = (error: unknown) =>
  status(error instanceof Error ? error.message : String(error))
const listen = (id: string, event: string, fn: () => unknown) =>
  $(id).addEventListener(event, () => {
    try {
      Promise.resolve(fn()).catch(fail)
    } catch (e) {
      fail(e)
    }
  })
const option = (value: string, label = value) => {
  const o = document.createElement('option')
  o.value = value
  o.textContent = label
  return o
}
for (const name of easingNames) select('ease').append(option(name))
let secondary: SecondaryPlan | undefined
let swim: SwimPlan | undefined
let actorDuration: number | undefined
// Character panels share the player. A new preview invalidates the other
// panel's Apply button, even when it shows the same moment of the take.
function actorPreview(origin: 'model' | 'face', motion?: StudioProject['motion'], seconds?: number) {
  if (origin === 'model') face.refresh()
  else modelSheet.refresh()
  stop()
  input('rest-mode').checked = false
  player?.preview?.(motion)
  actorDuration = motion?.previewDuration
  input('scrub').max = String(actorDuration ?? project!.motion.previewDuration)
  player?.seek(seconds ?? Math.min(time, project!.motion.previewDuration))
}
const modelSheet = modelSheetPanel({
  project: () => project,
  time: () => time,
  preview: (motion, seconds) => actorPreview('model', motion, seconds),
  save: (name, value) => download(name, value),
  apply: next => edit(() => {
    project = next
    modelSheet.set({ ...modelSheet.state, applied: true })
    face.set()
  }),
})
const face = facePanel({
  project: () => project,
  time: () => time,
  preview: (motion, seconds) => actorPreview('face', motion, seconds),
  save: (name, value) => download(name, value),
  apply: next => edit(() => {
    project = next
    face.set({ ...face.state, applied: true })
  }),
})
function previewMotion(motion?: StudioProject['motion']) {
  if (actorDuration !== undefined) {
    actorDuration = undefined
    input('scrub').max = String(project!.motion.previewDuration)
    modelSheet.refresh()
    face.refresh()
  }
  player?.preview?.(motion)
}
const dynamics = dynamicsPanel({
  project: () => project,
  time: () => time,
  preview: previewMotion,
  save: (name, value) => download(name, value),
  apply: (next, plan) => edit(() => {
    project = next
    dynamics.set(plan)
  }),
})
let poseEnd: number | undefined
const poses = posePanel({
  project: () => project,
  time: () => time,
  preview: previewMotion,
  seek: seconds => {
    stop()
    input('rest-mode').checked = false
    player?.seek(seconds)
  },
  play: until => {
    poseEnd = until
    $('play').click()
  },
  save: (name, value) => download(name, value),
  apply: (next, plan) => edit(() => {
    project = next
    poses.set({ ...poses.state, plan })
  }),
})
const snapshot = () => JSON.stringify({ project, swim, secondary, dynamics: dynamics.recipe, poses: poses.state, modelSheet: modelSheet.state, face: face.state })
function restoreEdit(state: string) {
  const saved = JSON.parse(state)
  project = saved.project
  swim = saved.swim
  secondary = saved.secondary
  dynamics.set(saved.dynamics, true)
  poses.set(saved.poses)
  modelSheet.set(saved.modelSheet)
  face.set(saved.face)
}
function validate() {
  if (!project) return
  project = parseProject(project)
  compileMotion(project.motion)
}
async function edit(fn: () => void) {
  if (!project) return
  const before = snapshot()
  try {
    fn()
    validate()
    undo.push(before)
    redo.length = 0
    await rebuild()
  } catch (e) {
    restoreEdit(before)
    await rebuild()
    throw e
  }
}
function part(): MeshPart | undefined {
  return project?.asset.kind === 'mesh'
    ? project.asset.parts.find((p) => p.id === selected)
    : undefined
}
function activeTrack() {
  return project?.motion.tracks.find((t) => t.id === trackId)
}
function activePreset() {
  return project?.motion.presets.find((t) => t.id === trackId)
}
function stop() {
  poseEnd = undefined
  playing = false
  player?.pause()
  $('play').textContent = 'Play'
}
function updateTime(t: number) {
  if (playing && poseEnd !== undefined && t >= poseEnd) {
    const end = poseEnd
    stop()
    player?.seek(end)
    return
  }
  reach.update(t)
  time = t
  if (
    project?.asset.kind === 'svg' &&
    project.asset.pathRig &&
    player?.diagnostics.length
  )
    status(player.diagnostics.map((d) => d.message).join(' · '))
  input('scrub').value = String(t)
  $('time').textContent = `${t.toFixed(2)}s`
  if (playing && project && t >= (actorDuration ?? project.motion.previewDuration)) {
    player?.seek(0)
  }
  drawOverlay()
}
let locks = 0
let disabledBefore = new Map<
  | HTMLButtonElement
  | HTMLInputElement
  | HTMLSelectElement
  | HTMLTextAreaElement,
  boolean
>()
function lock() {
  if (locks++ === 0) {
    disabledBefore = new Map(
      Array.from(
        document.querySelectorAll<
          | HTMLButtonElement
          | HTMLInputElement
          | HTMLSelectElement
          | HTMLTextAreaElement
        >('button,input,select,textarea'),
      ).map((el) => [el, el.disabled]),
    )
    for (const el of disabledBefore.keys()) el.disabled = true
    document.body.setAttribute('aria-busy', 'true')
  }
  return () => {
    if (--locks === 0) {
      for (const [el, disabled] of disabledBefore) el.disabled = disabled
      document.body.removeAttribute('aria-busy')
      $('undo').toggleAttribute('disabled', !undo.length)
      $('redo').toggleAttribute('disabled', !redo.length)
    }
  }
}
async function rebuild() {
  const unlock = lock()
  try {
    if (!project) return
    actorDuration = undefined
    const token = ++generation
    stop()
    player?.destroy()
    player = undefined
    $('stage').replaceChildren()
    $('empty').hidden = true
    const stage = $('stage')
    let surface: HTMLElement | SVGSVGElement = stage
    if (project.asset.kind === 'svg') {
      const clean = sanitizeSvg(project.asset.source)
      project.asset.source = clean.source
      stage.innerHTML = clean.source
      surface = stage.querySelector('svg')!
      surface.addEventListener('click', (e) => {
        const el = (e.target as Element).closest('[id]')
        if (el && surface.contains(el)) {
          selected = el.id
          boneId = ''
          refresh()
          drawOverlay()
        }
      })
    }
    const created = await createMotion(surface, project.asset, project.motion, {
      observeVisibility: false,
      onTime: updateTime,
    })
    if (token !== generation) {
      created.destroy()
      return
    }
    player = created
    player.seek(input('rest-mode').checked ? 0 : time)
    if (input('rest-mode').checked) player.revert()
    refresh()
    drawOverlay()
    status(player.diagnostics.map((d) => d.message).join('\n') || 'Ready')
  } finally {
    unlock()
    reach.refresh()
    modelSheet.refresh()
    face.refresh()
  }
}
const handleFields = ['curve-x1', 'curve-y1', 'curve-x2', 'curve-y2']
function drawCurve(reset: boolean) {
  const rig = project?.asset.kind === 'svg' ? project.asset.pathRig : undefined
  const seam = rig?.seams?.find((s) => s.id === select('curve-seam').value)
  if (!rig || !seam) return
  const handles = seamControls(rig, seam.id)
  if (reset)
    [...handles.first, ...handles.second].forEach(
      (n, i) => (input(handleFields[i]!).value = String(n)),
    )
  const nodes = rig.paths.find((p) => p.id === seam.a.path)!.contours[0]!
  const start = nodes[seam.a.edge]!.p,
    end = nodes[(seam.a.edge + 1) % nodes.length]!.p
  const [x, y, u, v] = handleFields.map(number) as [
    number,
    number,
    number,
    number,
  ]
  const view = $('curve-view')
  const left = Math.min(start[0], end[0], x, u),
    top = Math.min(start[1], end[1], y, v)
  const w = Math.max(start[0], end[0], x, u) - left,
    h = Math.max(start[1], end[1], y, v) - top
  const pad = Math.max(w, h, 1) * 0.12
  view.setAttribute(
    'viewBox',
    [left - pad, top - pad, w + 2 * pad, h + 2 * pad].join(' '),
  )
  const paths = view.querySelectorAll('path')
  paths[0]!.setAttribute('d', `M${start}L${x} ${y} M${end}L${u} ${v}`)
  paths[1]!.setAttribute('d', `M${start}C${x} ${y} ${u} ${v} ${end}`)
  view.querySelectorAll('circle').forEach((dot, i) => {
    dot.setAttribute('cx', String(i ? u : x))
    dot.setAttribute('cy', String(i ? v : y))
    dot.setAttribute('r', String(pad * 0.3))
  })
  $('curve-note').textContent =
    seam.a.path + ' ↔ ' + seam.b.path + ' · rest coordinates'
}
listen('curve-seam', 'change', () => drawCurve(true))
for (const field of handleFields) listen(field, 'input', () => drawCurve(false))
listen('curve-update', 'click', () =>
  edit(() => {
    const asset = project!.asset
    if (asset.kind !== 'svg' || !asset.pathRig) throw Error('Open a path rig')
    if (handleFields.some((id) => !input(id).value))
      throw Error('Enter four control coordinates')
    asset.pathRig = editSeam(
      asset.pathRig,
      select('curve-seam').value,
      [number('curve-x1'), number('curve-y1')],
      [number('curve-x2'), number('curve-y2')],
    )
    const doc = new DOMParser().parseFromString(asset.source, 'image/svg+xml')
    for (const path of compilePathRig(asset.pathRig).sample([]).paths)
      doc.getElementById(path.id)!.setAttribute('d', path.d)
    asset.source = new XMLSerializer().serializeToString(doc.documentElement)
  }),
)

function refresh() {
  if (!project) return
  input('duration').value = String(project.motion.previewDuration)
  input('scrub').max = String(actorDuration ?? project.motion.previewDuration)
  const rig = project.asset.kind === 'svg' ? project.asset.pathRig : undefined
  refreshSecondary()
  dynamics.refresh()
  poses.refresh()
  $('swim-panel').hidden = !rig
  $('swim-controls').hidden = !swim
  if (swim) {
    for (const key of ['period', 'amplitude', 'lag'] as const)
      input('swim-' + key).value = String(swim.recipe[key])
    const picker = select('swim-joint'),
      old = picker.value
    picker.replaceChildren(...swim.body.joints.map((j) => option(j.name)))
    if (swim.body.joints.some((j) => j.name === old)) picker.value = old
    const baked = hasSwim()
    $('swim-apply').textContent = baked ? 'Update stroke' : 'Bake swim'
    $('swim-help').textContent = baked
      ? 'Rebuild the stroke and keep travel keys.'
      : 'Bake travel, banking and stroke.'
  }
  $('curve-panel').hidden = !rig?.seams?.length
  if (rig?.seams?.length) {
    const control = select('curve-seam'),
      old = control.value
    control.replaceChildren(...rig.seams.map((s) => option(s.id)))
    if (rig.seams.some((s) => s.id === old)) control.value = old
    drawCurve(true)
  }
  const tree = $('tree')
  tree.replaceChildren()
  const row = (id: string, bone = false) => {
    const div = document.createElement('div')
    div.className = `tree-row${bone ? ' bone' : ''}`
    if (!bone && project!.asset.kind === 'svg') {
      const check = document.createElement('input')
      check.type = 'checkbox'
      check.checked = checked.has(id)
      check.setAttribute('aria-label', `Rig ${id}`)
      check.onchange = () =>
        check.checked ? checked.add(id) : checked.delete(id)
      div.append(check)
    }
    const button = document.createElement('button')
    button.textContent = id
    button.classList.toggle(
      'active',
      bone ? boneId === id : selected === id && !boneId,
    )
    button.onclick = () => {
      if (bone) {
        boneId = id
        select('property').value = 'angle'
      } else {
        selected = id
        boneId = ''
      }
      refresh()
      drawOverlay()
    }
    div.append(button)
    tree.append(div)
  }
  for (const bone of rig?.bones ?? []) row(bone.id, true)
  if (project.asset.kind === 'svg')
    for (const el of Array.from(
      $('stage').querySelectorAll<SVGGraphicsElement>('[id]'),
    ))
      if (
        typeof el.getBBox === 'function' &&
        !el.closest('defs,clipPath,mask,pattern,marker')
      )
        row(el.id)
      else {
      } // Keep SVG iteration separate from mesh parts.
  if (project.asset.kind === 'mesh')
    for (const g of project.asset.groups ?? []) row(g.id)
  if (project.asset.kind === 'mesh')
    for (const p of project.asset.parts) {
      row(p.id)
      for (const b of p.bones) {
        const div = document.createElement('div')
        div.className = 'tree-row bone'
        const button = document.createElement('button')
        button.textContent = b.id
        button.classList.toggle('active', boneId === b.id)
        button.onclick = () => {
          selected = p.id
          boneId = b.id
          refresh()
          drawOverlay()
        }
        div.append(button)
        tree.append(div)
      }
    }
  $('selection').textContent = boneId || selected || 'Select a part'
  const tracks = [...project.motion.presets, ...project.motion.tracks].filter(
    (t) => t.target === (boneId || selected),
  )
  select('track').replaceChildren(
    ...tracks.map((t) => option(t.id, 'verb' in t ? t.verb : t.property)),
  )
  if (!tracks.some((t) => t.id === trackId)) trackId = tracks[0]?.id ?? ''
  select('track').value = trackId
  const preset = activePreset(),
    track = activeTrack()
  input('amount').value = String(preset?.amount ?? 5)
  input('period').value = String(preset?.period ?? 2)
  input('delay').value = String(preset?.delay ?? track?.delay ?? 0)
  select('ease').value =
    preset?.ease ?? track?.keys[keyIndex]?.ease ?? 'sine.inOut'
  if (track) {
    select('property').value = track.property
    const key = track.keys[keyIndex]
    if (key) {
      input('key-value').value = String(key.value)
      input('key-time').value = String(key.time)
    }
  }
  select('parent').replaceChildren(
    option('', 'None'),
    ...(part()
      ?.bones.filter((b) => b.id !== boneId)
      .map((b) => option(b.id)) ?? []),
  )
  select('parent').value =
    part()?.bones.find((b) => b.id === boneId)?.parent ?? ''
  const prev = select('sequence').value
  select('sequence').replaceChildren(
    ...project.motion.sequences.map((s) => option(s.id)),
  )
  select('sequence').value = project.motion.sequences.some((s) => s.id === prev)
    ? prev
    : (project.motion.sequences[0]?.id ?? '')
  $<HTMLTextAreaElement>('steps').value = JSON.stringify(
    project.motion.sequences.find((s) => s.id === select('sequence').value)
      ?.steps ?? [],
    null,
    2,
  )
  $('undo').toggleAttribute('disabled', !undo.length)
  $('redo').toggleAttribute('disabled', !redo.length)
  timeline()
}
function timeline() {
  const root = $('timeline')
  root.replaceChildren()
  if (!project) return
  const duration = project.motion.previewDuration
  const lane = (label: string) => {
    const row = document.createElement('div')
    row.className = 'lane'
    const text = document.createElement('span')
    text.className = 'lane-label'
    text.textContent = label
    const body = document.createElement('div')
    body.className = 'lane-body'
    row.append(text, body)
    root.append(row)
    return body
  }
  for (const p of project.motion.presets) {
    const body = lane(`${p.target} · ${p.verb}`),
      block = document.createElement('button')
    block.className = 'preset-block'
    block.textContent = p.verb
    block.style.left = `${(Math.max(0, p.delay ?? 0) / duration) * 100}%`
    block.style.width = `${Math.min((p.period / duration) * 100, 100)}%`
    block.onclick = () => {
      selected = p.target
      boneId = ''
      trackId = p.id
      refresh()
      drawOverlay()
    }
    body.append(block)
  }
  for (const track of project.motion.tracks) {
    const body = lane(`${track.target} · ${track.property}`)
    track.keys.forEach((key, index) => {
      if (key.time > duration) return
      const button = document.createElement('button')
      button.className = 'key'
      button.style.left = `${(key.time / duration) * 100}%`
      button.title = `${key.time}s: ${key.value}`
      button.setAttribute(
        'aria-label',
        `${track.target} ${track.property} key ${index}`,
      )
      button.onpointerdown = (e) => {
        e.preventDefault()
        trackId = track.id
        keyIndex = index
        const meshPart =
          project!.asset.kind === 'mesh'
            ? project!.asset.parts.find((p) =>
                p.bones.some((b) => b.id === track.target),
              )
            : undefined
        selected = meshPart?.id ?? track.target
        const curveBone =
          project!.asset.kind === 'svg' &&
          project!.asset.pathRig?.bones.some((b) => b.id === track.target)
        boneId = meshPart || curveBone ? track.target : ''
        const rect = body.getBoundingClientRect()
        const end = (up: PointerEvent) => {
          window.removeEventListener('pointerup', end)
          const next = Math.max(
            0,
            Math.min(
              duration,
              ((up.clientX - rect.left) / rect.width) * duration,
            ),
          )
          void edit(() => {
            track.keys[index]!.time = Math.round(next * 100) / 100
            track.keys.sort((a, b) => a.time - b.time)
            keyIndex = track.keys.findIndex(
              (k) => k.time === Math.round(next * 100) / 100,
            )
          }).catch(fail)
        }
        window.addEventListener('pointerup', end)
        refresh()
      }
      body.append(button)
    })
  }
  for (const sequence of project.motion.sequences) {
    const body = lane(`Sequence · ${sequence.id}`)
    let cursor = 0
    const labels = new Map<string, number>()
    for (const [index, step] of sequence.steps.entries()) {
      let start = cursor
      if (typeof step.at === 'number') start = step.at
      if (typeof step.at === 'string') {
        const [label, offset] = step.at.split('+=')
        start = (labels.get(label!) ?? cursor) + Number(offset ?? 0)
      }
      const block = document.createElement('button')
      block.className = 'sequence-block'
      block.textContent = step.targets.join(', ')
      block.style.left = `${(start / duration) * 100}%`
      block.style.width = `${(step.duration / duration) * 100}%`
      block.title = 'Drag to resize step'
      const originalStart = start
      block.onpointerdown = (e) => {
        e.preventDefault()
        const rect = body.getBoundingClientRect()
        const end = (up: PointerEvent) => {
          window.removeEventListener('pointerup', end)
          void edit(() => {
            sequence.steps[index]!.duration = Math.max(
              0.01,
              Math.round(
                (((up.clientX - rect.left) / rect.width) * duration -
                  originalStart) *
                  100,
              ) / 100,
            )
          }).catch(fail)
        }
        window.addEventListener('pointerup', end)
      }
      body.append(block)
      cursor = Math.max(cursor, start + step.duration)
      if (step.label) labels.set(step.label, start + step.duration)
    }
  }
}
function overlayPoint(x: number, y: number): [number, number] {
  const region = $('stage-region').getBoundingClientRect(),
    stage = $('stage').getBoundingClientRect()
  if (project?.asset.kind === 'mesh') {
    const asset = project.asset,
      fit = Math.min(stage.width / asset.width, stage.height / asset.height),
      p = normalizedToPixel(x, y, asset.width, asset.height)
    return [
      stage.left -
        region.left +
        (stage.width - asset.width * fit) / 2 +
        p[0] * fit,
      stage.top -
        region.top +
        (stage.height - asset.height * fit) / 2 +
        p[1] * fit,
    ]
  }
  return [x - region.left, y - region.top]
}
function pointerPoint(e: PointerEvent): [number, number] {
  const stage = $('stage').getBoundingClientRect()
  if (project?.asset.kind === 'mesh') {
    const a = project.asset,
      fit = Math.min(stage.width / a.width, stage.height / a.height)
    return pixelToNormalized(
      (e.clientX - stage.left - (stage.width - a.width * fit) / 2) / fit,
      (e.clientY - stage.top - (stage.height - a.height * fit) / 2) / fit,
      a.width,
      a.height,
    )
  }
  const svg = $('stage').querySelector('svg')!
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM()!.inverse(),
  )
  return [p.x, p.y]
}
function drawOverlay() {
  const overlay = $('overlay')
  overlay.replaceChildren()
  if (!project) return
  const add = (tag: string, attrs: Record<string, string | number>) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
    overlay.append(el)
    return el
  }
  const line = (a: [number, number], b: [number, number], color = '#6edcc2') =>
    add('line', {
      x1: a[0],
      y1: a[1],
      x2: b[0],
      y2: b[1],
      stroke: color,
      'stroke-width': 2,
    })
  const handle = (p: [number, number], name: string) =>
    add('circle', {
      cx: p[0],
      cy: p[1],
      r: 6,
      fill: '#7fe3c0',
      stroke: '#10131a',
      'stroke-width': 2,
      'data-handle': name,
    })
  const p = part()
  overlay.classList.toggle(
    'painting',
    !!p && input('rest-mode').checked && select('brush').value !== 'off',
  )
  if (p) {
    const rest = input('rest-mode').checked,
      samples = rest ? [] : compileMotion(project.motion).sample(time),
      angles = Object.fromEntries(
        samples
          .filter((s) => s.property === 'angle')
          .map((s) => [s.target, s.value]),
      ),
      positions = rest ? p.rest : skinPart(p, angles),
      world = worldBones(p.bones, angles)
    const pos = (i: number) =>
      overlayPoint(positions[i * 2]!, positions[i * 2 + 1]!)
    if (select('overlay-mode').value === 'mesh')
      for (let i = 0; i < p.indices.length; i += 3) {
        line(pos(p.indices[i]!), pos(p.indices[i + 1]!), '#54677a')
        line(pos(p.indices[i + 1]!), pos(p.indices[i + 2]!), '#54677a')
        line(pos(p.indices[i + 2]!), pos(p.indices[i]!), '#54677a')
      }
    if (select('overlay-mode').value === 'weights') {
      const bi = p.bones.findIndex((b) => b.id === boneId)
      for (let i = 0; i < p.rest.length / 2; i++) {
        let w = 0
        for (let k = 0; k < 4; k++)
          if (p.skin.indices[i * 4 + k] === bi) w += p.skin.weights[i * 4 + k]!
        const v = pos(i)
        add('circle', {
          cx: v[0],
          cy: v[1],
          r: 3,
          fill: `hsl(${220 - w * 220} 90% 60%)`,
        })
      }
    }
    for (const [index, b] of p.bones.entries()) {
      const m = world[index]!,
        transform = (v: [number, number]): [number, number] =>
          rest
            ? v
            : [
                m[0] * v[0] + m[2] * v[1] + m[4],
                m[1] * v[0] + m[3] * v[1] + m[5],
              ],
        a = overlayPoint(...transform(b.pivot)),
        tip = overlayPoint(...transform(b.tip))
      line(a, tip, b.id === boneId ? '#ffcc80' : '#7fe3c0')
      if (rest) {
        handle(a, `bone:${index}:pivot`)
        handle(tip, `bone:${index}:tip`)
      }
    }
  } else if (project.asset.kind === 'svg' && selected) {
    const el = Array.from(
      $('stage').querySelectorAll<SVGGraphicsElement>('[id]'),
    ).find((el) => el.id === selected)
    if (el) {
      const r = el.getBoundingClientRect(),
        a = overlayPoint(r.left, r.top)
      add('rect', {
        x: a[0],
        y: a[1],
        width: r.width,
        height: r.height,
        fill: 'none',
        stroke: '#7fe3c0',
        'stroke-dasharray': '4 3',
      })
      const pivot = activePreset()?.pivot ?? activeTrack()?.pivot
      let x = r.left + r.width * 0.5,
        y = r.top + r.height * 0.5
      if (pivot?.kind === 'point') {
        const svg = $('stage').querySelector('svg')!,
          vb = svg.viewBox.baseVal
        const point = new DOMPoint(
          pivot.space === 'document'
            ? pivot.x
            : vb.x + ((pivot.x + 1) * vb.width) / 2,
          pivot.space === 'document'
            ? pivot.y
            : vb.y + ((1 - pivot.y) * vb.height) / 2,
        ).matrixTransform(svg.getScreenCTM()!)
        x = point.x
        y = point.y
      } else if (pivot?.kind === 'box') {
        x = r.left + r.width * pivot.x
        y = r.top + r.height * pivot.y
      }
      handle(overlayPoint(x, y), 'pivot')
    }
  }
}
$('overlay').addEventListener('pointerdown', (e) => {
  const event = e as PointerEvent
  if (!project) return
  const name = (event.target as Element).getAttribute('data-handle'),
    p = part(),
    brush = select('brush').value
  if (!name && !(p && brush !== 'off' && input('rest-mode').checked)) return
  event.preventDefault()
  stop()
  const before = snapshot()
  const move = (ev: PointerEvent) => {
    const point = pointerPoint(ev)
    if (name?.startsWith('bone:') && p) {
      const [, i, key] = name.split(':')
      p.bones[Number(i)]![key as 'pivot' | 'tip'] = point
    } else if (name === 'pivot') {
      const t = activePreset() ?? activeTrack()
      if (t)
        t.pivot = { kind: 'point', space: 'document', x: point[0], y: point[1] }
    } else if (p && boneId) {
      paintWeights(
        p,
        boneId,
        point,
        Math.max(0.01, number('radius')),
        number('strength') * (brush === 'erase' ? -1 : 1),
      )
    }
    drawOverlay()
  }
  move(event)
  const end = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    try {
      validate()
      undo.push(before)
      redo.length = 0
      void rebuild().catch(fail)
    } catch (error) {
      restoreEdit(before)
      void rebuild()
      fail(error)
    }
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
})
// The desktop CLI handles native files. Import only verified paint changes here.
let candidate: {before:string; next:StudioProject} | undefined
function clearCandidate() {
  candidate = undefined
  $('art-diff').replaceChildren()
  input('art-apply').disabled = true
}
listen('art-revert', 'click', clearCandidate)
listen('art-input', 'change', async () => {
  clearCandidate()
  const file = input('art-input').files?.[0]
  input('art-input').value = ''
  if (!file) return
  const next = parseProject(JSON.parse(await file.text()))
  if (project?.asset.kind !== 'svg' || next.asset.kind !== 'svg')
    throw new Error('Open the original SVG project first. Mesh changes require rig review.')
  if (JSON.stringify(next.motion) !== JSON.stringify(project.motion))
    throw new Error('Motion differs. Export the matching project first.')
  const dom = new DOMParser()
  const before = dom.parseFromString(project.asset.source, 'image/svg+xml')
  const clean = sanitizeSvg(next.asset.source)
  if (clean.warnings.length) throw new Error(clean.warnings.join(' '))
  const after = dom.parseFromString(clean.source, 'image/svg+xml')
  const deltas: string[] = []
  for (const original of Array.from(before.querySelectorAll('path[id],rect[id],circle[id],polygon[id],ellipse[id],polyline[id]'))) {
    const updated = after.getElementById(original.id)
    const fill = updated?.getAttribute('fill')
    const old = original.getAttribute('fill')
    if (fill === old) continue
    if (!old || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(old) || !fill || !/^#[0-9a-f]{6}$/i.test(fill))
      throw new Error('Missing part or unsupported paint on '+original.id)
    original.setAttribute('fill',fill)
    deltas.push(original.id+' · '+old+' → '+fill)
  }
  if (!before.documentElement.isEqualNode(after.documentElement))
    throw new Error('Artwork structure changed. Rebind the source before applying colors.')
  if (!deltas.length) throw new Error('No color changes')
  candidate = {before:snapshot(),next:{...project,asset:{...project.asset,source:clean.source},source:{kind:'svg',text:clean.source}}}
  $('art-diff').textContent = deltas.join(' / ')
  input('art-apply').disabled = false
})
listen('art-apply','click',async()=>{
  const update=candidate
  if(!update || update.before!==snapshot())throw new Error('The project changed. Inspect the update again.')
  await edit(()=>{project=update.next})
  clearCandidate()
  status('Colors updated. Use Undo to restore the previous artwork.')
})

const reach=createReachEditor({
  project:()=>project,
  time:()=>time,
  status,
  save:(name,value)=>download(name,value),
  seek:(seconds)=>{
    stop()
    input('rest-mode').checked=false
    player?.seek(seconds)
  },
  preview: previewMotion,
  bake:motion=>edit(()=>{project!.motion=motion}),
})

async function openFile(file: File) {
  clearCandidate()
  const text = await file.text()
  let next: StudioProject
  let warnings: string[] = []
  if (file.name.endsWith('.json')) {
    const json: unknown = JSON.parse(text)
    if ((json as {format?:string})?.format === 'svg-agent-exposures-v1') {
      const { compileExposures } = await import('../src/characters/exposures')
      await showExposures(compileExposures(json).book)
      return
    }
    if ((json as { asset?: unknown }).asset) next = parseProject(json)
    else if ((json as { paths?: unknown }).paths) {
      const pathRig = compilePathRig(json).rig
      const source = pathRestSvg(pathRig)
      next = parseProject({
        version: 1,
        source: { kind: 'svg', text: source },
        asset: { kind: 'svg', source, pathRig },
        motion: emptyMotion(),
      })
    } else if ((json as { parts?: unknown }).parts)
      next = {
        version: 1,
        source: { kind: 'scopper', text },
        asset: importScopper(json),
        motion: emptyMotion(),
      }
    else {
      if (!project) throw new Error('Open artwork before motion.json')
      await edit(() => {
        project!.motion = parseMotion(json)
        face.set()
      })
      return
    }
  } else {
    let svg = text
    const moonxml = !/<svg(?:\s|>)/i.test(text)
    if (moonxml) {
      const [{ xmlToDocument }, { compileToSvg }] = await Promise.all([
        import('../src/ir/xml'),
        import('../src/compile/resolve'),
      ])
      const doc = xmlToDocument(text)
      await (await import('./font-loader.browser')).preloadFonts()
      svg = compileToSvg(doc).svg
    }
    const clean = sanitizeSvg(svg)
    warnings = clean.warnings
    next = {
      version: 1,
      source: { kind: moonxml ? 'moonxml' : 'svg', text },
      asset: { kind: 'svg', source: clean.source },
      motion: emptyMotion(),
    }
  }
  compileMotion(next.motion)
  if (next.asset.kind === 'mesh') validateMesh(next.asset)
  reach.clear()
  secondary = undefined
  dynamics.set(undefined, true)
  poses.set()
  modelSheet.set()
  face.set()
  swim = undefined
  project = next
  selected = ''
  boneId = ''
  trackId = ''
  time = 0
  undo.length = 0
  redo.length = 0
  checked.clear()
  await rebuild()
  if (warnings.length) status(warnings.join('\n'))
}
listen('open', 'change', async () => {
  const file = input('open').files?.[0]
  if (file) await openFile(file)
  input('open').value = ''
})
const download = (name: string, value: unknown) => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
type ExposureBook = import('../src/characters/exposures').ExposureBook
let exposureCache: { project: string; book: ExposureBook } | undefined
let exposureEditor: ReturnType<typeof import('./exposure-panel').exposurePanel> | undefined
async function showExposures(opened?: ExposureBook) {
  stop()
  const { exposurePanel } = await import('./exposure-panel')
  exposureEditor ??= exposurePanel({
    save: download,
    apply: async (next, book, at) => {
      if (project && (JSON.stringify(project) === JSON.stringify(book.base) ||
        exposureCache?.project === JSON.stringify(project) && JSON.stringify(exposureCache.book.base) === JSON.stringify(book.base))) {
        await edit(() => { project = next })
      } else {
        await openFile(new File([JSON.stringify(next)], 'exposure.project.json'))
      }
      input('rest-mode').checked = false
      player?.seek(at)
      exposureCache = { project: JSON.stringify(project), book }
    },
  })
  const book = opened ?? (exposureCache && exposureCache.project === JSON.stringify(project) ? exposureCache.book : undefined)
  exposureEditor(project, book, opened ? 0 : time)
}
listen('exposures-open', 'click', () => showExposures())
let layerCache: { project: string; history: unknown } | undefined
let openLayers: ReturnType<typeof import('./layer-panel').layerPanel> | undefined
listen('layers-open', 'click', async () => {
  if (!project || project.asset.kind !== 'svg') throw Error('Open SVG or MoonXML artwork first')
  const [{ layerPanel }, { LayerSession }] = await Promise.all([
    import('./layer-panel'), import('../src/illustration/layers'),
  ])
  if (project.source.kind === 'moonxml') await (await import('./font-loader.browser')).preloadFonts()
  openLayers ??= layerPanel({
    save: download,
    apply: async (next, history) => {
      await edit(() => { project = next })
      layerCache = { project: JSON.stringify(project), history }
    },
  })
  const session = layerCache?.project === JSON.stringify(project)
    ? LayerSession.reopen(layerCache.history)
    : new LayerSession(project)
  await openLayers(session, selected && session.inspect().layers.some(r => r.editable && r.id === selected) ? [selected] : undefined)
})
const phases = ['downstroke', 'recovery', 'glide'] as const
function loadSecondary(value: unknown) {
  if (project?.asset.kind !== 'svg') throw Error('Open an SVG project first')
  const next = secondarySchema.parse(value)
  compileSecondary(project, next)
  secondary = next
  $<HTMLDetailsElement>('secondary-panel').open = true
  refreshSecondary()
}
function swingFields() {
  const part = secondary?.swings.find(
    (p) => p.target === select('swing-target').value,
  )
  if (!part) return
  input('swing-damping').value = String(part.damping)
  input('swing-limit').value = String(part.limit)
}
function refreshSecondary() {
  $('secondary-panel').hidden = project?.asset.kind !== 'svg'
  $('secondary-controls').hidden = !secondary
  $('secondary-result').textContent = ''
  if (!secondary) return
  $('wind-settings').hidden = !secondary.swings.length
  $('flight-settings').hidden = !secondary.flight
  const target = select('swing-target'),
    old = target.value
  target.replaceChildren(...secondary.swings.map((s) => option(s.target)))
  if (secondary.swings.some((s) => s.target === old)) target.value = old
  swingFields()
  input('wind-gust').value = String(secondary.wind.gust)
  input('wind-gravity').value = String(secondary.gravity.degrees)
  if (secondary.flight)
    for (const field of phases)
      input('flight-' + field).value = String(secondary.flight[field])
}
listen('swing-target', 'change', swingFields)
listen('secondary-file', 'change', async () => {
  const file = input('secondary-file').files?.[0]
  input('secondary-file').value = ''
  if (file) loadSecondary(JSON.parse(await file.text()))
})
listen('secondary-save', 'click', () =>
  download('motion.secondary.json', secondary),
)
for (const button of ['secondary-bake', 'wind-reverse', 'swing-override']) {
  listen(button, 'click', async () => {
    let message = ''
    await edit(() => {
      const plan = structuredClone(secondary!)
      if (plan.flight)
        for (const field of phases)
          plan.flight[field] = number('flight-' + field)
      plan.wind.gust = number('wind-gust')
      plan.gravity.degrees = number('wind-gravity')
      const part = plan.swings.find(
        (s) => s.target === select('swing-target').value,
      )
      if (part) {
        part.limit = number('swing-limit')
        part.damping = number('swing-damping')
        if (button === 'swing-override') {
          part.overrides = part.overrides.filter((o) => o.time !== time)
          part.overrides.push({
            time,
            angle: number('swing-angle'),
            radius: 0.25,
          })
        }
      }
      if (button === 'wind-reverse')
        for (const k of plan.wind.keys) k.value = -k.value
      const result = compileSecondary(project!, plan)
      project = result.project
      secondary = plan
      message =
        result.report.targets.length +
        ' tracks · ' +
        result.report.warnings.length +
        ' advisories'
      if (result.report.warnings.length)
        message += ' · ' + result.report.warnings.join(' · ')
    })
    $('secondary-result').textContent = message
  })
}
const hasSwim = () =>
  project?.motion.tracks.some(
    (t) => t.id === 'swim:' + swim?.body.root + ':rotation',
  )
function loadSwim(value: unknown) {
  const next = swimSchema.parse(value)
  if (project?.asset.kind !== 'svg' || !project.asset.pathRig)
    throw Error('Open a path rig first')
  const bones = new Set(project.asset.pathRig.bones.map((b) => b.id))
  if (next.body.joints.some((j) => !bones.has(j.bone)))
    throw Error('Swim plan does not match these bones')
  swim = next
  $<HTMLDetailsElement>('swim-panel').open = true
  refresh()
}
listen('swim-file', 'change', async () => {
  const file = input('swim-file').files?.[0]
  input('swim-file').value = ''
  if (file) loadSwim(JSON.parse(await file.text()))
})
listen('swim-save', 'click', () => download('motion.swim.json', swim))
listen('swim-apply', 'click', () =>
  edit(() => {
    const plan = structuredClone(swim!)
    for (const key of ['period', 'amplitude', 'lag'] as const) {
      if (!input('swim-' + key).value) throw Error('Enter a value for ' + key)
      plan.recipe[key] = number('swim-' + key)
    }
    project = compileSwim(project!, plan, hasSwim() ? 'stroke' : 'bake').project
    swim = plan
  }),
)
listen('swim-correct', 'click', () =>
  edit(() => {
    const correction = {
      joint: select('swim-joint').value,
      time,
      radius: number('swim-radius'),
      degrees: number('swim-degrees'),
    }
    const plan = swim!
    project = compileSwim(
      project!,
      { ...plan, corrections: [correction] },
      'correct',
    ).project
    plan.corrections.push(correction)
  }),
)
listen('save', 'click', () => {
  if (project) {
    validate()
    download('motion-studio.project.json', project)
    status('Project downloaded')
  }
})
listen('save-motion', 'click', () => {
  if (project) {
    compileMotion(project.motion)
    download('motion.json', project.motion)
  }
})
listen('undo', 'click', async () => {
  const previous = undo.pop()
  if (previous) {
    redo.push(snapshot())
    restoreEdit(previous)
    await rebuild()
  }
})
listen('redo', 'click', async () => {
  const next = redo.pop()
  if (next) {
    undo.push(snapshot())
    restoreEdit(next)
    await rebuild()
  }
})
listen('play', 'click', () => {
  input('rest-mode').checked = false
  playing = true
  player?.play()
  $('play').textContent = 'Playing'
  if (matchMedia('(prefers-reduced-motion: reduce)').matches)
    status('Reduced motion enabled. Use the scrubber to inspect poses.')
})
listen('pause', 'click', stop)
listen('revert', 'click', () => {
  stop()
  player?.revert()
})
listen('scrub', 'input', () => {
  stop()
  input('rest-mode').checked = false
  player?.seek(number('scrub'))
})
listen('duration', 'change', () =>
  edit(() => {
    project!.motion.previewDuration = number('duration')
  }),
)
listen('track', 'change', () => {
  trackId = select('track').value
  keyIndex = -1
  refresh()
  drawOverlay()
})
listen('add-preset', 'click', () =>
  edit(() => {
    if (!selected || boneId)
      throw new Error(
        'Select an artwork part for a preset; use angle keyframes for bones',
      )
    const verb = select('verb').value as Preset['verb']
    const p: Preset = {
      id: uid(),
      target: selected,
      verb,
      amount: verb === 'breathe' ? 0.02 : verb === 'squash' ? 0.1 : verb === 'jitter' ? 3 : 5,
      period: 2,
    }
    project!.motion.presets.push(p)
    trackId = p.id
  }),
)
for (const id of ['amount', 'period', 'delay', 'ease'])
  listen(id, 'change', () =>
    edit(() => {
      const p = activePreset(),
        t = activeTrack()
      if (p) {
        p.amount = number('amount')
        p.period = number('period')
        p.delay = number('delay')
        p.ease = select('ease').value
      } else if (t) {
        t.delay = number('delay')
        if (keyIndex >= 0) t.keys[keyIndex]!.ease = select('ease').value
      }
    }),
  )
listen('convert', 'click', () =>
  edit(() => {
    project!.motion = convertPreset(project!.motion, trackId)
    trackId = project!.motion.tracks.at(-1)?.id ?? ''
  }),
)
listen('delete-track', 'click', () =>
  edit(() => {
    project!.motion.presets = project!.motion.presets.filter(
      (t) => t.id !== trackId,
    )
    project!.motion.tracks = project!.motion.tracks.filter(
      (t) => t.id !== trackId,
    )
    keyIndex = -1
  }),
)
listen('set-key', 'click', () =>
  edit(() => {
    const target = boneId || selected
    if (!target) throw new Error('Select a target')
    const property = select('property').value as Property
    if (boneId && property !== 'angle')
      throw new Error('Bones use the angle property')
    let track = project!.motion.tracks.find(
      (t) => t.target === target && t.property === property,
    )
    if (!track) {
      track = { id: uid(), target, property, keys: [] }
      project!.motion.tracks.push(track)
    }
    const at = number('key-time'),
      value = number('key-value')
    const existing = track.keys.find((k) => k.time === at)
    if (existing) {
      existing.value = value
      existing.ease = select('ease').value
    } else track.keys.push({ time: at, value, ease: select('ease').value })
    track.keys.sort((a, b) => a.time - b.time)
    trackId = track.id
    keyIndex = track.keys.findIndex((k) => k.time === at)
  }),
)
listen('delete-key', 'click', () =>
  edit(() => {
    const t = activeTrack()
    if (t && keyIndex >= 0) {
      t.keys.splice(keyIndex, 1)
      if (!t.keys.length)
        project!.motion.tracks = project!.motion.tracks.filter(
          (track) => track.id !== t.id,
        )
      keyIndex = -1
    }
  }),
)
listen('add-sequence', 'click', () =>
  edit(() => {
    const target = boneId || selected
    if (!target) throw new Error('Select a target')
    const property = (boneId ? 'angle' : select('property').value) as Property
    project!.motion.sequences.push({
      id: uid(),
      repeat: true,
      steps: [
        {
          targets: [target],
          values: { [property]: number('key-value') || restValue(property) },
          duration: 1,
        },
      ],
    })
  }),
)
listen('sequence', 'change', () => {
  $<HTMLTextAreaElement>('steps').value = JSON.stringify(
    project?.motion.sequences.find((s) => s.id === select('sequence').value)
      ?.steps ?? [],
    null,
    2,
  )
})
listen('apply-sequence', 'click', () =>
  edit(() => {
    const s = project!.motion.sequences.find(
      (s) => s.id === select('sequence').value,
    )
    if (s) s.steps = JSON.parse($<HTMLTextAreaElement>('steps').value)
  }),
)
listen('rig', 'click', async () => {
  if (project?.asset.kind !== 'svg')
    throw new Error('Open an SVG to create a rig')
  if (project.asset.pathRig) throw Error('Keep the vector rig or open a separate SVG for mesh conversion')
  const asset = await rigSvg(
    project.asset.source,
    [...checked],
    number('density'),
  )
  await edit(() => {
    project!.asset = asset
    selected = asset.parts.find((p) => p.bones.length)?.id ?? asset.parts[0]!.id
    boneId = asset.parts.find((p) => p.id === selected)?.bones[0]?.id ?? ''
    input('rest-mode').checked = true
  })
  status('Rig created. Edit bones in rest pose, then add angle keyframes.')
})
const requireRest = () => {
  if (!input('rest-mode').checked)
    throw new Error('Enable Edit rest pose before changing the rig')
}
listen('rest-mode', 'change', () => {
  stop()
  if (input('rest-mode').checked) player?.revert()
  else player?.seek(time)
  drawOverlay()
})
listen('add-bone', 'click', () =>
  edit(() => {
    requireRest()
    const p = part()
    if (!p) throw new Error('Select a mesh part')
    let nextBone = p.bones.length
    while (p.bones.some((b) => b.id === `${p.id}:bone:${nextBone}`)) nextBone++
    const parent = p.bones.find((b) => b.id === boneId),
      pivot: Bone['pivot'] = parent ? [...parent.tip] : [0, 0],
      b: Bone = {
        id: `${p.id}:bone:${nextBone}`,
        parent: parent?.id,
        pivot,
        tip: [pivot[0], pivot[1] + 0.25],
      }
    p.bones.push(b)
    boneId = b.id
    autoWeights(p)
  }),
)
listen('delete-bone', 'click', () =>
  edit(() => {
    requireRest()
    const p = part(),
      b = p?.bones.find((b) => b.id === boneId)
    if (!p || !b) return
    p.bones = p.bones.filter((v) => v.id !== boneId)
    for (const child of p.bones)
      if (child.parent === boneId) child.parent = b.parent
    project!.motion.tracks = project!.motion.tracks.filter(
      (t) => t.target !== boneId,
    )
    autoWeights(p)
    boneId = ''
  }),
)
listen('parent', 'change', () =>
  edit(() => {
    requireRest()
    const b = part()?.bones.find((b) => b.id === boneId)
    if (b) b.parent = select('parent').value || undefined
  }),
)
listen('auto-weights', 'click', () =>
  edit(() => {
    requireRest()
    const p = part()
    if (p) autoWeights(p)
  }),
)
for (const id of ['overlay-mode', 'brush']) listen(id, 'change', drawOverlay)
new ResizeObserver(drawOverlay).observe($('stage'))
listen('demo', 'click', () =>
  openFile(
    new File(
      [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect id="background" width="400" height="400" rx="30" fill="#222e43"/><path id="tail" d="M230 250 C360 310 365 140 310 95 C350 220 275 215 230 225Z" fill="#ffb96b"/><ellipse id="body" cx="175" cy="250" rx="85" ry="65" fill="#e79b52"/><circle id="head" cx="130" cy="155" r="60" fill="#ffbf7c"/><path id="ears" d="M80 130 L77 60 L120 102 M145 100 L190 62 L182 142" fill="#ffbf7c"/><g id="eyes" fill="#222e43"><circle cx="110" cy="152" r="6"/><circle cx="150" cy="152" r="6"/></g><path id="nose" d="M125 173 L140 173 L132 182Z" fill="#222e43"/></svg>`,
      ],
      'fox.svg',
      { type: 'image/svg+xml' },
    ),
  ),
)
// Explicit test/embedding seam: serializable project state and the same player used by the UI.
Object.assign(window, {
  motionStudio: {
    loadSwim,
    loadSecondary,
    get project() {
      return project
    },
    get player() {
      return player
    },
    openFile,
    async load(value: StudioProject) {
      reach.clear()
      project = parseProject(value)
      secondary = undefined
      dynamics.set(undefined, true)
      poses.set()
      modelSheet.set()
      face.set()
      swim = undefined
      time = 0
      await rebuild()
    },
    select(id: string) {
      const p =
        project?.asset.kind === 'mesh'
          ? project.asset.parts.find((p) => p.bones.some((b) => b.id === id))
          : undefined
      selected = p?.id ?? id
      const pathBone =
        project?.asset.kind === 'svg' &&
        project.asset.pathRig?.bones.some((b) => b.id === id)
      boneId = p || pathBone ? id : ''
      refresh()
      drawOverlay()
    },
    get selected() {
      return boneId || selected
    },
  },
})
window.addEventListener('beforeunload', () => player?.destroy())
