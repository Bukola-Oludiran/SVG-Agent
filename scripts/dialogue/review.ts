import { bakeDialogue, type Dialogue } from '../../src/film/dialogue'
import { importTake, shapes, type MouthCue } from '../../src/film/voice'
import { createFilm, type FilmController } from '../../src/film/player'

// Bind page controls before mounting SVGs, which can have the same IDs.
const elements = new Map(
  [...document.querySelectorAll<HTMLElement>('[id]')].map((e) => [e.id, e]),
)
const el = (id: string) => elements.get(id)!
const input = (id: string) => el(id) as HTMLInputElement
const button = (id: string) => el(id) as HTMLButtonElement
const select = (id: string) => el(id) as HTMLSelectElement
const play = button('play'),
  seek = input('seek'),
  pause = input('pause')
const line = select('line'),
  take = select('take'),
  frame = input('frame'),
  shape = select('shape')
const status = (text: string, error = false) => {
  el('report').textContent = text
  el('report').toggleAttribute('data-error', error)
}
const initial = el('data').textContent!
el('data').remove()
const title = (s: string) => s[0]!.toUpperCase() + s.slice(1)
for (const name of shapes) shape.add(new Option(title(name), name))

type Result = ReturnType<typeof bakeDialogue>
let current: Result,
  shown: Result,
  draft: Dialogue,
  player: FilmController | undefined
let previous: Result | undefined
let dirty = false,
  ready = false,
  playing = false,
  busy = false
const selected = () => draft.lines.find((l) => l.id === line.value)!
const recording = () => draft.takes.find((t) => t.id === selected().take)!
const position = () =>
  shown.report.lines.find((l) => l.id === line.value)!.start

function buttons() {
  const changed = dirty || shown !== current
  el('mode').textContent = dirty
    ? 'Draft'
    : changed
      ? 'Preview'
      : 'Dialogue room'
  button('apply').disabled = dirty || !changed
  button('undo').disabled = !previous || changed
  button('reset').hidden = !changed
  for (const id of ['save', 'film', 'srt']) button(id).disabled = changed
  play.disabled = seek.disabled = !ready || dirty
  button('preview').disabled = !ready || !dirty
}
function transport(on: boolean) {
  playing = on
  const text = on
    ? 'Pause'
    : player && player.time * shown.film.fps >= shown.report.frames - 1
      ? 'Replay'
      : 'Play'
  play.toggleAttribute('data-running', on)
  play.querySelector('span')!.textContent = text
  play.setAttribute('aria-label', text)
}
function stop() {
  player?.pause()
  transport(false)
}
function draw(seconds: number) {
  const { report, film } = shown
  const f = Math.floor(seconds * film.fps + 1e-7)
  const index = Math.min(f, report.frames - 1)
  seek.value = String(index)
  el('time').textContent = index + ' / ' + (report.frames - 1)
  const active = report.lines.find((l) => f >= l.start && f < l.end)
  el('subtitle').textContent = active?.words ?? ''
  if (f >= report.frames) transport(false)
}
function fail(error: unknown) {
  status(
    (error instanceof Error ? error.message : String(error)).slice(0, 340),
    true,
  )
}
async function run(task: () => Promise<void>) {
  if (busy) return
  busy = true
  const focused = document.activeElement
  const surface = document.querySelector('main')!
  surface.inert = true
  try {
    await task()
  } catch (error) {
    fail(error)
  } finally {
    busy = false
    surface.inert = false
    if (focused instanceof HTMLElement && focused.isConnected)
      focused.focus({ preventScroll: true })
  }
}

// Mount out of view until the replacement has rendered. A malformed import
// must leave the previous take, audio controller and undo history intact.
async function mount(next: Result, at = 0) {
  stop()
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;inset:0;visibility:hidden'
  el('stage').append(host)
  let controller: FilmController | undefined
  try {
    controller = await createFilm(host, next.film, {
      observeVisibility: false,
      respectReducedMotion: false,
      onTime: (t) => {
        if (controller && controller === player) draw(t)
      },
    })
    if (at > 0) await controller.seek(at / next.film.fps)
    if (controller.diagnostics.length)
      throw Error(controller.diagnostics[0]!.message)
  } catch (error) {
    controller?.destroy()
    host.remove()
    throw error
  }
  player?.destroy()
  player = controller
  shown = next
  transport(false)
  el('stage').replaceChildren(host)
  host.style.visibility = ''
  el('picture').style.aspectRatio = next.film.width + '/' + next.film.height
  seek.max = String(next.report.frames - 1)
  ready = true
  draw(player.time)
}
play.onclick = () =>
  void run(async () => {
    if (playing) {
      stop()
      return
    }
    if (!player) return
    await player.enableAudio(true)
    if (player.time * shown.film.fps >= shown.report.frames - 1)
      await player.seek(0)
    player.play()
    transport(true)
  })
function jump(at: number) {
  stop()
  void player?.seek(at / shown.film.fps).catch(fail)
}
seek.oninput = () => jump(seek.valueAsNumber)
button('captions').onclick = () => {
  el('sub').hidden = !el('sub').hidden
  button('captions').setAttribute('aria-pressed', String(!el('sub').hidden))
}

function timeline() {
  const delta = shown.report.frames - current.report.frames
  el('length').textContent =
    shown.report.frames +
    ' f · ' +
    shown.film.fps +
    ' fps' +
    (delta ? ' · ' + (delta > 0 ? '+' : '') + delta + ' f' : '')
  const rows = shown.report.lines.map((l) => {
    const old = current.report.lines.find((r) => r.id === l.id)!
    const r = document.createElement('tr')
    function cell(value: string | number, before?: string | number) {
      const td = r.insertCell()
      if (before !== undefined && value !== before) {
        td.textContent = before + ' '
        const after = document.createElement('span')
        after.className = 'delta'
        after.textContent = '→ ' + value
        td.append(after)
      } else td.textContent = String(value)
    }
    const reactions = (list: typeof l.reactions) => {
      const frames = [...new Set(list.map((x) => x.frame))].sort(
        (a, b) => a - b,
      )
      if (!frames.length) return '—'
      return frames.length === 1
        ? String(frames[0])
        : frames[0] + '–' + frames.at(-1)
    }
    cell(title(l.speaker))
    cell(l.start + '–' + (l.end - 1), old.start + '–' + (old.end - 1))
    cell(reactions(l.reactions), reactions(old.reactions))
    r.cells[2]!.title = l.reactions
      .map((e) => e.track + ' · ' + e.frame)
      .join('\n')
    cell(l.pause, old.pause)
    cell(l.cut, old.cut)
    return r
  })
  el('timeline').replaceChildren(...rows)
}

function changed() {
  stop()
  dirty = true
  buttons()
  status('Preview the draft to check timing before applying.')
}
function cueSelection() {
  const f = frame.valueAsNumber
  const cue = recording().cues.find((c) => c.frame === f)
  if (cue) shape.value = cue.shape
  button('remove').disabled = !cue || f === 0
  button('set').disabled = !Number.isInteger(f) || !frame.validity.valid
  for (const chip of el('strip').children)
    chip.setAttribute(
      'aria-pressed',
      String(chip.getAttribute('data-frame') === String(f)),
    )
}
function cueStrip(at = 0) {
  const t = recording()
  el('strip').replaceChildren(
    ...t.cues.map((c) => {
      const chip = document.createElement('button')
      const n = document.createElement('span')
      n.className = 'num'
      n.textContent = String(c.frame)
      chip.append(n, title(c.shape))
      chip.dataset.frame = String(c.frame)
      chip.onclick = () => {
        frame.value = String(c.frame)
        cueSelection()
        if (!dirty) jump(position() + c.frame)
      }
      return chip
    }),
  )
  frame.max = String(t.frames - 1)
  frame.value = String(at)
  cueSelection()
  const active = el('strip').querySelector<HTMLElement>('[aria-pressed=true]')
  if (active)
    el('strip').scrollLeft =
      active.offsetLeft -
      el('strip').offsetLeft -
      (el('strip').clientWidth - active.clientWidth) / 2
}
function fields() {
  const l = selected(),
    t = recording()
  take.replaceChildren(
    ...draft.takes
      .filter((v) => v.speaker === l.speaker)
      .map((v) => new Option(title(v.id), v.id)),
  )
  take.value = t.id
  pause.value = String(l.pause)
  el('quote').textContent = '“' + t.words + '”'
  el('source').textContent = t.source
  el('terms').textContent = t.terms
  el('duration').textContent =
    t.frames + ' frames · ' + (t.samples / 48000).toFixed(2) + ' s'
  el('method').textContent =
    title(t.timing.kind) + ' · ' + t.cues.length + ' cues'
  input('words').value = t.words
  cueStrip()
}
function resetFields(id?: string) {
  draft = structuredClone(current.session)
  line.replaceChildren(
    ...draft.lines.map(
      (l, i) => new Option(i + 1 + ' · ' + title(l.speaker), l.id),
    ),
  )
  if (id && draft.lines.some((l) => l.id === id)) line.value = id
  dirty = false
  fields()
  timeline()
  buttons()
}
line.onchange = () => {
  fields()
  if (!dirty) jump(position())
}
take.onchange = () => {
  selected().take = take.value
  fields()
  changed()
}
pause.oninput = () => {
  selected().pause = pause.valueAsNumber
  changed()
}
frame.oninput = cueSelection

function uniqueId() {
  let n = 1
  while (draft.takes.some((t) => t.id === 'take-' + n)) n++
  return 'take-' + n
}
function editCue(remove: boolean) {
  const f = frame.valueAsNumber
  if (!Number.isInteger(f) || !frame.validity.valid || (remove && f === 0))
    return
  let t = recording()
  if (draft.lines.some((l) => l !== selected() && l.take === t.id)) {
    t = { ...structuredClone(t), id: uniqueId() }
    draft.takes.push(t)
    selected().take = t.id
    take.add(new Option(title(t.id), t.id))
    take.value = t.id
  }
  t.cues = t.cues.filter((c) => c.frame !== f)
  if (!remove)
    t.cues.push({ frame: f, shape: shape.value as MouthCue['shape'] })
  t.cues.sort((a, b) => a.frame - b.frame)
  el('method').textContent =
    title(t.timing.kind) + ' · ' + t.cues.length + ' cues'
  cueStrip(f)
  changed()
}
button('set').onclick = () => editCue(false)
button('remove').onclick = () => editCue(true)

button('preview').onclick = () =>
  void run(async () => {
    if (draft.lines.some((l) => !Number.isInteger(l.pause) || l.pause < 0))
      throw Error('Use a whole number of frames for each pause.')
    const next = bakeDialogue(draft)
    const at = next.report.lines.find((r) => r.id === line.value)!.start
    await mount(next, Math.max(0, at - selected().lead))
    dirty = false
    timeline()
    buttons()
    status('Preview ready. Play the draft, then apply or discard it.')
  })
button('apply').onclick = () => {
  if (dirty || shown === current) return
  stop()
  previous = current
  current = shown
  resetFields(line.value)
  status('Applied. Undo restores the previous timing and mix.')
}
button('reset').onclick = () =>
  void run(async () => {
    await mount(current)
    resetFields(line.value)
    status('Draft discarded.')
  })
button('undo').onclick = () =>
  void run(async () => {
    if (!previous) return
    await mount(previous)
    current = previous
    previous = undefined
    resetFields(line.value)
    status('Restored the previous session.')
  })
async function open(data: unknown) {
  const result = bakeDialogue(data)
  await mount(result)
  current = result
  previous = undefined
  resetFields()
  status('Play the scene or change the take to preview a revision.')
}
button('open').onclick = () => input('upload').click()
input('upload').onchange = () =>
  void run(async () => {
    const file = input('upload').files?.[0]
    input('upload').value = ''
    if (file) await open(JSON.parse(await file.text()))
  })
button('import').onclick = () =>
  void run(async () => {
    const file = input('wav').files?.[0]
    if (!file) throw Error('Choose a recording first.')
    if (file.size > 24 * 1024 * 1024)
      throw Error('Use a recording up to 24 MB.')
    const words = input('words').value.trim(),
      source = input('origin').value.trim(),
      terms = input('usage').value.trim()
    if (!words || !terms || !source)
      throw Error('Enter the words, source and usage terms.')
    const item = importTake(
      { id: uniqueId(), speaker: selected().speaker, words, terms, source },
      new Uint8Array(await file.arrayBuffer()),
      draft.film.fps,
    )
    draft.takes.push(item)
    selected().take = item.id
    input('wav').value = input('origin').value = input('usage').value = ''
    fields()
    changed()
  })
function download(name: string, data: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = 'orbital-post.' + name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
button('save').onclick = () =>
  download('dialogue.json', JSON.stringify(current.session), 'application/json')
button('film').onclick = () =>
  download('film.json', JSON.stringify(current.film), 'application/json')
button('srt').onclick = () =>
  download('srt', current.srt, 'application/x-subrip')
void run(() => open(JSON.parse(initial)))
