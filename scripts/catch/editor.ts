import {
  bakeActing,
  compareActing,
  type ActingEdit,
} from '../../src/characters/expressive'
import { compileMotion } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'
import type { FilmProject } from '../../src/film/core'
import type { catchSource } from './demo.mts'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const { source, edit, film, audio } = JSON.parse(el('data').textContent!) as {
  source: ReturnType<typeof catchSource>
  edit: ActingEdit
  film: Omit<FilmProject, 'projects'>
  audio: string
}
const { base, rig, plan, stage, recipe } = source
const { frames, fps } = plan
const seek = input('seek'),
  strength = input('strength'),
  frame = input('frame'),
  key = el('key') as HTMLSelectElement
const sound = new Audio('data:audio/wav;base64,' + audio)
seek.max = frame.max = String(frames - 1)
function mount(id: string) {
  if (base.asset.kind !== 'svg') throw Error('Expected SVG artwork')
  // Separate trees keep each eye's clip paths local to its performance.
  const root = el(id).attachShadow({ mode: 'open' })
  root.innerHTML = base.asset.source
  const svg = root.querySelector('svg')!
  svg.style.cssText = 'width:100%;height:auto;display:block'
  return svgRenderer(svg, base.asset)
}
const left = mount('left'),
  right = mount('right')
const bake = (v: unknown) => bakeActing(base, rig, plan, stage, recipe, v)
const quiet = bake({ strength: 0 }),
  reference = compileMotion(quiet.project.motion)
let current = bake(edit),
  clock = compileMotion(current.project.motion)
let f = 0,
  task = 0
const pose = (id: string) => current.report.keys.find((k) => k.id === id)!
function show(n: number) {
  f = Math.max(0, Math.min(frames - 1, n))
  seek.value = String(f)
  el('time').textContent = 'F ' + String(f).padStart(3, '0')
  left.render(reference.sample(f / fps))
  right.render(clock.sample(f / fps))
  const p = current.report.keys.filter((k) => k.frame <= f).at(-1)!
  el('cue').textContent =
    p.id +
    ' · ' +
    p.kind +
    (p.fixed && p.frame === f
      ? ' · locked'
      : f > p.frame && f <= p.frame + p.hold
        ? ' · held'
        : '')
}
function stop() {
  cancelAnimationFrame(task)
  sound.pause()
  el('play').textContent = 'Play 1×'
}
function jump(n: number) {
  stop()
  show(n)
}
function play() {
  const n = Math.floor(sound.currentTime * fps)
  if (n !== f) show(n)
  if (!sound.paused) task = requestAnimationFrame(play)
}
el('play').onclick = async () => {
  if (!sound.paused) return stop()
  if (f === frames - 1) show(0)
  sound.currentTime = f / fps
  await sound.play()
  el('play').textContent = 'Pause'
  play()
}
sound.onended = () => jump(frames - 1)
seek.oninput = () => jump(seek.valueAsNumber)
el('next').onclick = () => jump(f + 1)
el('prev').onclick = () => jump(f - 1)
const percent = () => {
  el('percent').textContent = strength.value + '%'
}
strength.oninput = percent
function select(id: string) {
  key.value = id
  const p = pose(id)
  frame.value = String(p.frame)
  frame.disabled = p.fixed
  jump(p.frame)
}
key.onchange = () => select(key.value)
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-key]'))
  button.onclick = () => select(button.dataset.key!)
function sync(id: string) {
  const { report, edit } = current
  key.replaceChildren(
    ...report.keys.map(
      (k) =>
        new Option(k.id + ' · ' + k.kind + (k.fixed ? ' · locked' : ''), k.id),
    ),
  )
  strength.value = String(edit.strength * 100)
  percent()
  el('label').textContent =
    strength.value + '% · WINDUP F' + pose('windup').frame
  el('check').textContent =
    report.locks.length +
    ' protected poses · ' +
    report.grips +
    ' grip frames · ' +
    report.plants +
    ' planted feet'
  select(id)
}
function update(next: ActingEdit, id: string) {
  stop()
  try {
    const take = bake(next)
    compareActing(quiet.report, take.report)
    clock = compileMotion(take.project.motion)
    current = take
    sync(id)
    el('status').textContent =
      'Applied. All protected poses and contact targets match.'
  } catch (e) {
    el('status').textContent =
      (e as Error).message + '. Previous take retained.'
  }
}
el('apply').onclick = () => {
  if (!frame.reportValidity()) return
  const id = key.value,
    moves = current.edit.moves.filter((k) => k.id !== id)
  if (frame.valueAsNumber !== pose(id).source)
    moves.push({ id, frame: frame.valueAsNumber })
  update({ moves, strength: strength.valueAsNumber / 100 }, id)
}
el('origin').onclick = () => update({ strength: 1, moves: [] }, 'windup')
el('later').onclick = () =>
  update({ strength: 1, moves: [{ id: 'windup', frame: 34 }] }, 'windup')
el('reset').onclick = () => update(edit, 'windup')
function save(name: string, obj: unknown) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(obj)], { type: 'application/json' }),
  )
  link.download = 'night-shift.' + name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
el('save').onclick = () => save('edit', current.edit)
el('film').onclick = () =>
  save('film', { ...film, projects: { stage: current.project } })
window.onresize = () => {
  // Measure the rest drawing. Measuring a posed arm applies the pose twice.
  left.restore()
  right.restore()
  left.resize?.()
  right.resize?.()
  show(f)
}
sync('windup')
show(0)
el('status').textContent =
  'Compare both timings at full strength. The catch stays on frame 44.'
