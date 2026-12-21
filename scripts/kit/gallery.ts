import { retargetAction } from '../../src/characters/actions'
import { controlPlayback } from '../../src/motion/player'
import { compileMotion } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'
import { measureContacts } from '../../src/motion/contact-evidence'
import { sanitizeSvg } from '../../src/motion/svg-import'
import { createEditor } from './editor'
import type { Library, Entry } from './motion'

const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const data: Library = JSON.parse(el('library').textContent!)
const stage = el('stage'),
  slider = input('seek'),
  play = input('play')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let current: Entry,
  actor: 'robot' | 'fox' = 'robot'
let player: ReturnType<typeof controlPlayback> | undefined
let mapped: ReturnType<typeof retargetAction>
let playing = false,
  rate = 1
const label = (e: Entry) =>
  (e.clip.kind === 'drink' ? 'Toast' : 'Sweep') +
  ' · S' +
  e.clip.subject +
  ' / T' +
  e.clip.take
const gap = (f: number) =>
  current.occlusions.some((g) => g.start <= f && f < g.end)
function pause() {
  player?.pause()
  playing = false
  play.textContent = reduced.matches ? 'Still' : 'Play'
}
function seek(f: number) {
  pause()
  slider.value = String(f)
  player?.seek(+slider.value / current.recipe.fps / rate)
}
const editor = createEditor(
  data,
  () => {
    const frame = +slider.value
    show(current)
    slider.dataset.sought = 'yes'
    seek(frame)
  },
  (f) => {
    slider.dataset.sought = 'yes'
    seek(f)
  },
)
function show(e: Entry) {
  pause()
  player?.destroy()
  delete slider.dataset.sought
  current = e
  editor.select(e)
  const rig = data.rigs[actor]
  mapped = retargetAction(rig.rest, rig.profile, editor.recipe())
  const { action, project } = mapped
  project.motion.previewDuration = action.keys.length / action.fps
  if (project.asset.kind !== 'svg') throw Error('SVG profile required')
  const clean = sanitizeSvg(project.asset.source)
  if (clean.warnings.length) throw Error(clean.warnings.join(', '))
  stage.innerHTML = clean.source
  const svg = stage.querySelector('svg')!
  const { fps, keys } = action,
    last = keys.length - 1
  const { start, end } = e.clip.active
  const motion = compileMotion(project.motion)
  slider.max = String(last)
  el('name').textContent = label(e)
  el('stats').textContent =
    Math.floor(e.coverage * 100) +
    '% coverage · ' +
    fps +
    ' fps assumed · ' +
    (e.clip.hand === 'left_hand' ? 'Left hand mirrored' : 'Right hand')
  const timeline = el('timeline')
  timeline.replaceChildren()
  for (let i = 0; i <= last; i++) {
    const bar = document.createElement('i')
    bar.className = editor.pinned(i)
      ? 'pin'
      : gap(i)
        ? 'gap'
        : i >= start && i < end
          ? ''
          : 'free'
    bar.style.flex = '1'
    timeline.append(bar)
  }
  player = controlPlayback(
    svg,
    svgRenderer(svg, project.asset),
    { sample: (t) => motion.sample(t * rate) },
    {
      onTime: (t) => {
        const frame = Math.min(last, Math.round(t * rate * fps))
        slider.value = String(frame)
        el('frame').textContent = frame + ' / ' + last
        const phase =
          frame < start
            ? 'Reach'
            : frame >= end
              ? 'Return'
              : action.grip
                ? 'Cup held'
                : 'Sweep'
        el('note').textContent =
          phase +
          ' · ' +
          (gap(frame) ? 'Source gap · ' : '') +
          'Source frame ' +
          (e.clip.sourceStart + frame) +
          ' · ' +
          (action.grip ? 'Grip ' : 'Sweep ') +
          start +
          '–' +
          (end - 1) +
          ' · Longest active gap ' +
          e.longestGap +
          ' frames'
        if (playing && t * rate * fps >= last) pause()
        editor.frame(frame, playing, mapped.action)
      },
    },
  )
  for (const name of ['robot', 'fox'])
    el(name).setAttribute('aria-pressed', String(name === actor))
  for (const b of el('clips').querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.id === e.recipe.id))
  seek(Math.floor((start + end) / 2))
}
const entries = data.entries.sort(
  (a, b) =>
    Number(a.reviewNeeded) - Number(b.reviewNeeded) || b.coverage - a.coverage,
)
for (const s of [...new Set(entries.map((e) => e.clip.subject))].sort())
  el('person').append(new Option('Subject ' + s, String(s)))
function filter() {
  const options = entries.filter(
    (e) =>
      (!input('kind').value || e.clip.kind === input('kind').value) &&
      (!input('person').value ||
        String(e.clip.subject) === input('person').value) &&
      (!input('quality').value ||
        (e.reviewNeeded ? 'flag' : 'clear') === input('quality').value),
  )
  el('total').textContent = options.length + ' / ' + entries.length
  const list = el('clips')
  list.replaceChildren()
  for (const e of options) {
    const b = document.createElement('button')
    b.textContent = label(e)
    b.dataset.id = e.recipe.id
    const badge = document.createElement('span')
    badge.textContent =
      (e.reviewNeeded ? 'Review · ' : '') + Math.floor(100 * e.coverage) + '%'
    if (e.reviewNeeded) badge.className = 'flag'
    b.append(badge)
    b.onclick = () => show(e)
    list.append(b)
  }
  if (!options.length)
    list.textContent = 'No matches. The preview still shows the last selection.'
  else show(options.includes(current) ? current : options[0]!)
  list.scrollTop = 0
  editor.labels()
}
for (const id of ['kind', 'person', 'quality']) el(id).onchange = filter
for (const name of ['robot', 'fox'] as const)
  el(name).onclick = () => {
    const frame = +slider.value
    const sought = slider.dataset.sought
    actor = name
    show(current)
    if (sought) slider.dataset.sought = sought
    seek(frame)
  }
play.onclick = () => {
  if (playing) return seek(+slider.value)
  if (+slider.value >= +slider.max || !slider.dataset.sought) seek(0)
  slider.dataset.sought = 'yes'
  playing = true
  play.textContent = 'Pause'
  editor.frame(+slider.value, true, mapped.action)
  player?.play()
}
slider.oninput = () => {
  slider.dataset.sought = 'yes'
  seek(+slider.value)
}
el('previous').onclick = () => {
  slider.dataset.sought = 'yes'
  seek(+slider.value - 1)
}
el('next').onclick = () => {
  slider.dataset.sought = 'yes'
  seek(+slider.value + 1)
}
el('rate').onchange = () => {
  const resume = playing
  rate = +input('rate').value
  seek(+slider.value)
  if (resume) play.click()
}
function access() {
  pause()
  play.disabled = reduced.matches
  play.textContent = reduced.matches ? 'Still' : 'Play'
}
reduced.onchange = access
for (const id of [
  'recipe',
  'reference',
  'action',
  'project',
  'profile',
  'rest',
] as const) {
  el(id).onclick = () => {
    const rig = data.rigs[actor]
    const value = {
      recipe: editor.recipe(),
      reference: current.clip.reference,
      action: mapped.action,
      project: mapped.project,
      profile: rig.profile,
      rest: rig.rest,
    }[id]
    const a = document.createElement('a')
    a.download = current.recipe.id + '.' + actor + '.' + id + '.json'
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
    )
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
}
filter()
access()
editor.ready()
if (location.hash === '#repair') el('edit-gap').click()

// Verify the composed SVG at the same display size and with the same
// renderer used by the gallery. Compare the wrist to every authored target.
if (location.hash === '#verify') {
  Object.assign(window, {
    verifyKit: (id: string, name: typeof actor) => {
      actor = name
      show(entries.find((e) => e.recipe.id === id)!)
      const { action } = mapped,
        svg = stage.querySelector('svg')!
      player!.revert()
      const bone = svg.getElementById(action.lower) as SVGGraphicsElement
      const local = new DOMPoint(...action.chain.tip)
        .matrixTransform(svg.getScreenCTM()!)
        .matrixTransform(bone.getScreenCTM()!.inverse())
      const render = (t: number) => player!.seek(t)
      const [contact] = measureContacts(svg, action, render)
      let maxError = 0
      for (const key of action.keys) {
        render(key.frame / action.fps)
        const point = local
          .matrixTransform(bone.getScreenCTM()!)
          .matrixTransform(svg.getScreenCTM()!.inverse())
        maxError = Math.max(
          maxError,
          Math.hypot(point.x - key.point[0], point.y - key.point[1]),
        )
      }
      if (
        !Number.isFinite(maxError) ||
        player!.diagnostics.length ||
        Boolean(contact) !== Boolean(action.grip)
      )
        throw Error('Invalid rendering of ' + id)
      return {
        id,
        actor,
        frames: action.keys.length,
        maxError,
        contact,
        ok: maxError <= 1 && (!contact || contact.ok),
      }
    },
  })
}
