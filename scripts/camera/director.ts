import { createFilm, type FilmController } from '../../src/film/player'
import { directCamera } from '../../src/film/revisions'
import type { CameraPlan } from '../../src/film/camera'
import type { Pass } from './pass.mts'
const el = (id: string) => document.getElementById(id)!
const select = (id: string) => el(id) as HTMLSelectElement
const input = (id: string) => el(id) as HTMLInputElement
const passes: Pass[] = JSON.parse(el('data').textContent!)
const left = select('left'),
  right = select('right'),
  poses = select('pose')
const slider = input('time')
const context = passes[0]!,
  film = context.source
const shot = film.shots.find((s) => s.id === context.plan.shot)!
const start = film.shots
  .slice(0, film.shots.indexOf(shot))
  .reduce((n, s) => n + s.durationFrames, 0)
const last = shot.durationFrames - 1
el('title').textContent = film.title
slider.max = String(last)
for (const cell of ['a', 'b'])
  el(cell).style.aspectRatio = film.width + '/' + film.height
for (const [i, p] of passes.entries()) {
  for (const menu of [left, right]) menu.add(new Option(p.name, String(i)))
}
if (passes.length === 1) left.add(new Option('Original keys', '-1'))
left.value = passes.length === 1 ? '-1' : '0'
right.value = passes.length > 2 ? '2' : passes.length > 1 ? '1' : '0'
let a: FilmController | undefined, b: FilmController | undefined
let result: ReturnType<typeof directCamera> | undefined
let state = passes[Number(right.value)]!
let history: CameraPlan[] = []
let serial = 0,
  raf = 0,
  running = false
const frame = () => Number(slider.value)
function error(e: unknown) {
  el('status').className = 'warn'
  el('status').textContent = String(e)
}
function stop() {
  cancelAnimationFrame(raf)
  running = false
  el('play').textContent = 'Play'
}
async function seek(f: number) {
  slider.value = String(f)
  el('clock').textContent =
    'Frame ' + f + ' / ' + last + ' · ' + (f / film.fps).toFixed(2) + ' s'
  const t = (start + f) / film.fps
  await Promise.all([a?.seek(t), b?.seek(t)])
}
function jump(f: number) {
  stop()
  void seek(f).catch(error)
}
slider.oninput = () => jump(frame())
el('start').onclick = () => jump(0)
el('play').onclick = () => {
  if (running) {
    stop()
    return
  }
  const offset = frame() === last ? 0 : frame()
  const now = performance.now()
  running = true
  el('play').textContent = 'Pause'
  const step = async () => {
    const f = Math.min(
      last,
      offset + Math.floor(((performance.now() - now) * film.fps) / 1000),
    )
    await seek(f)
    if (!running || f === last) stop()
    else raf = requestAnimationFrame(() => void step().catch(error))
  }
  void step().catch(error)
}
function showPose() {
  const p = result?.plan.poses[poses.selectedIndex]
  if (!p) return
  input('frame').value = String(p.frame)
  input('frame').disabled = poses.selectedIndex === 0
  input('zoom').value = p.scale === undefined ? '' : String(p.scale)
}
poses.onchange = () => {
  showPose()
  jump(input('frame').valueAsNumber)
}
function controls() {
  if (!result) return
  const index = Math.max(0, poses.selectedIndex)
  poses.replaceChildren()
  el('beats').replaceChildren()
  for (const [i, p] of result.plan.poses.entries()) {
    poses.add(new Option(p.mode + ' · ' + p.target, String(i)))
    const button = document.createElement('button')
    button.textContent = p.frame + '  /  ' + p.target
    button.onclick = () => {
      poses.selectedIndex = i
      showPose()
      jump(p.frame)
    }
    el('beats').append(button)
  }
  poses.selectedIndex = Math.min(index, poses.length - 1)
  showPose()
  el('description').textContent = result.plan.description
  const { issues, frames, preserved, solved } = result.report
  const first = issues[0]
  el('status').className = first ? 'warn' : ''
  el('status').textContent =
    frames +
    ' frames checked · ' +
    preserved +
    ' locked · ' +
    solved +
    ' solved · ' +
    (first
      ? issues.length +
        ' warnings. Frame ' +
        first.frame +
        ' · ' +
        first.suggestion
      : 'No framing or velocity warnings.')
  ;(el('undo') as HTMLButtonElement).disabled = !history.length
}
async function update(plan: CameraPlan, reset = false, undo = false) {
  stop()
  const pass = passes[Number(right.value)]!
  const next = directCamera(pass.source, plan, pass.frames)
  const ticket = ++serial
  const host = document.createElement('div')
  host.style.cssText = 'width:100%;height:100%'
  el('b').append(host)
  let player: FilmController | undefined
  try {
    player = await createFilm(host, next.film)
    await player.seek((start + frame()) / film.fps)
    if (player.diagnostics.length) throw Error(player.diagnostics[0]!.message)
    if (ticket !== serial) {
      player.destroy()
      host.remove()
      return
    }
  } catch (e) {
    player?.destroy()
    host.remove()
    throw e
  }
  b?.destroy()
  el('b').replaceChildren(host)
  b = player
  if (reset) {
    history = []
    poses.replaceChildren()
  } else if (undo) history.pop()
  else if (result) history.push(result.plan)
  state = pass
  result = next
  controls()
}
let leftTicket = 0
async function reference() {
  stop()
  const ticket = ++leftTicket
  const ref = passes[Number(left.value)]
  const base = ref ? directCamera(ref.source, ref.plan, ref.frames).film : film
  a?.destroy()
  const player = await createFilm(el('a'), base)
  if (ticket !== leftTicket) {
    player.destroy()
    return
  }
  a = player
  await seek(frame())
}
left.onchange = () => void reference().catch(error)
const choose = () => update(passes[Number(right.value)]!.plan, true)
right.onchange = () => {
  if (
    history.length &&
    !confirm(
      'Discard unsaved edits to the working shot? Save the plan first to keep them.',
    )
  ) {
    right.value = String(passes.indexOf(state))
    return
  }
  void choose().catch(error)
}
function change(edit: (plan: CameraPlan) => void) {
  if (!result) return
  try {
    const plan = structuredClone(result.plan)
    edit(plan)
    void update(plan).catch(error)
  } catch (e) {
    error(e)
  }
}
el('apply').onclick = () =>
  change((plan) => {
    const p = plan.poses[poses.selectedIndex]!
    p.frame = input('frame').valueAsNumber
    p.scale = input('zoom').value ? input('zoom').valueAsNumber : undefined
  })
function correction(pin: boolean) {
  change((plan) => {
    const f = frame()
    const key = result!.film.shots.find((s) => s.id === plan.shot)!.camera[f]!
    plan.overrides = plan.overrides.filter((o) => o.frame !== f)
    plan.overrides.push({
      frame: f,
      x: key.x + (pin ? 0 : input('dx').valueAsNumber),
      y: key.y + (pin ? 0 : input('dy').valueAsNumber),
      scale: key.scale,
      radius: input('radius').valueAsNumber,
    })
  })
}
el('pin').onclick = () => correction(true)
el('correct').onclick = () => correction(false)
el('undo').onclick = () => {
  const plan = history.at(-1)
  if (plan) void update(plan, false, true).catch(error)
}
for (const [id, key] of [
  ['save', 'film'],
  ['plan', 'plan'],
  ['report', 'report'],
] as const) {
  el(id).onclick = () => {
    if (!result) return
    const link = document.createElement('a')
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(result[key])], { type: 'application/json' }),
    )
    link.href = url
    link.download = state.plan.shot + '.' + key + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})
Promise.all([reference(), choose()]).catch(error)
