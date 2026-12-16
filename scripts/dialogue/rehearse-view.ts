import { createFilm, type FilmController } from '../../src/film/player'
import type { Dialogue } from '../../src/film/dialogue'
import {
  addRecording,
  parseRehearsal,
  rehearse,
  retimeLook,
  type Rehearsal,
  type RehearsalResult,
} from './rehearsal'
import { compareLooks } from '../../src/characters/listening'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const select = (id: string) => el(id) as HTMLSelectElement
const button = (id: string) => el(id) as HTMLButtonElement
const { source, plan }: { source: Dialogue; plan: Rehearsal } = JSON.parse(
  el('data').textContent!,
)
const original = rehearse(source, plan)
let accepted = original,
  shown = original,
  player: FilmController | undefined
let busy = false,
  playing = false
const history: Rehearsal[] = []
const lines = ['call', 'reply'] as const
const hints = {
  look: '[frame, [x, y]] in drawing units. Positive y looks down.',
  thought: '[frame, intention] for the director',
  blinks: '[first closed frame, closed frames]',
  head: '[frame, degrees of tilt]',
  turn: '[frame, horizontal turn in drawing units]',
  posture: '[frame, lift in drawing units]. Includes the intake of breath.',
  brow: '[frame, lift in drawing units]',
  jaw: '[frame, drop in drawing units] added to speech',
  accents: '[take frame, horizontal head accent] for the selected speaker',
  corrections:
    '[first, end, shape, reason] for the selected line. Use rest, seal, teeth, open or round.',
}
for (const name of Object.keys(hints))
  select('lane').add(new Option(name, name))
function setLane(p: Rehearsal, write = false) {
  const lane = select('lane').value as keyof typeof hints
  const shot = select('shot').value as 'question' | 'response'
  const actor = select('actor').value as 'Hawker' | 'Junior'
  const take = shot === 'question' ? p.call : p.reply
  const voice = lane === 'corrections' || lane === 'accents'
  select('actor').disabled = voice
  el('hint').textContent = (voice ? take + ' · ' : '') + hints[lane]
  if (write) {
    const keys = JSON.parse(input('keys').value)
    if (voice) p[lane][take] = keys
    else p[shot][actor][lane] = keys
  } else {
    const keys = voice ? (p[lane][take] ?? []) : p[shot][actor][lane]
    input('keys').value =
      '[\n' + keys.map((k) => '  ' + JSON.stringify(k)).join(',\n') + '\n]'
  }
}
for (const id of ['shot', 'actor', 'lane'])
  select(id).onchange = () => setLane(shown.plan)

function stop() {
  player?.pause()
  playing = false
  button('play').textContent = 'Play'
}
function display(r: RehearsalResult, time: number) {
  const f = Math.min(r.frames - 1, Math.floor(time * source.film.fps + 1e-6))
  input('seek').value = String(f)
  el('clock').textContent = f + ' / ' + (r.frames - 1)
  const line = r.acting.find((a) => a.cut > f)!
  el('caption').textContent =
    !input('silent').checked && f >= line.start && f < line.end
      ? line.speaker + ' · ' + line.words
      : ''
  const listener = line.roles.find((role) => role.actor !== line.speaker)!
  const thought = listener.thought
    .filter((t) => t.frame <= f - line.base)
    .at(-1)
  el('beat').textContent =
    listener.actor + ' · ' + (thought?.value ?? 'Listening')
  if (time * source.film.fps >= r.frames) stop()
}
function summary(r: RehearsalResult) {
  const [call, reply] = r.acting
  const listener = call!.roles[1]!
  return [
    ['Call caption', call!.start + '–' + (call!.end - 1)],
    ['Mouth changes', call!.cues.length + ' / ' + reply!.cues.length],
    [
      'Last mouth cue',
      call!.cues.at(-1)!.frame + ' / ' + reply!.cues.at(-1)!.frame,
    ],
    ['Hawker looks', listener.looks[1]?.frame ?? 'Fixed'],
    [
      'Breath peak',
      listener.posture.reduce((best, k) => (k.value >= best.value ? k : best))
        .frame,
    ],
    ['Camera ends', call!.camera.at(-1)],
    ['Effects', call!.effect + ' / ' + reply!.effect],
    ['Cut', call!.cut],
    ['Reply caption', reply!.start + '–' + (reply!.end - 1)],
  ]
}
function controls() {
  const p = shown.plan
  for (const id of lines) {
    const list = select(id)
    list.replaceChildren()
    for (const t of [...source.takes, ...p.extra])
      if (t.speaker === (id === 'call' ? 'Junior' : 'Hawker'))
        list.add(new Option(t.id + ' · ' + t.words, t.id))
    list.value = p[id]
  }
  input('lock').checked = p.protectCut !== false
  const pref = p.rigs.Hawker.preferred
  el('suggest').textContent =
    pref.pose + '. Suggested frames ' + pref.look.join('–') + '.'
  const diff = el('diff')
  diff.replaceChildren()
  const before = summary(accepted)
  summary(shown).forEach(([label, value], i) => {
    const tr = document.createElement('tr')
    for (const text of [
      label,
      before[i]![1] === value ? value : before[i]![1] + ' → ' + value,
    ]) {
      const td = document.createElement('td')
      td.textContent = String(text)
      tr.append(td)
    }
    diff.append(tr)
  })
  const eyes = (r: RehearsalResult) => r.acting[0]!.roles[1]!.frames
  let detail = 'Compare a look over the same audio.'
  if (
    shown.plan.call === accepted.plan.call &&
    JSON.stringify(p.question.Hawker.blinks) ===
      JSON.stringify(accepted.plan.question.Hawker.blinks) &&
    JSON.stringify(p.question.Hawker.look) !==
      JSON.stringify(accepted.plan.question.Hawker.look)
  ) {
    const { visible, hidden } = compareLooks(eyes(accepted), eyes(shown))
    detail =
      visible.length +
      ' frames change with eyes open' +
      (visible.length ? ' (' + visible.join(', ') + ')' : '') +
      '. ' +
      (hidden.length
        ? 'Closed lids hide frames ' + hidden.join(', ') + '.'
        : '')
  }
  el('result').textContent = detail
  el('notice').textContent = shown.acting
    .map((a) => a.language + ' · ' + a.source + ' · ' + a.terms)
    .join('  /  ')
  setLane(p)
  button('apply').disabled = shown === accepted
  button('save').disabled = shown !== accepted
  button('undo').disabled = !history.length
  el('status').textContent =
    (shown === accepted ? 'Current edit' : 'Preview only') +
    ' · ' +
    shown.frames +
    ' frames'
}
async function mount(next: RehearsalResult, f = 0) {
  stop()
  const film = input('silent').checked
    ? rehearse(source, next.plan, true).film
    : next.film
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;inset:0'
  el('stage').append(host)
  let candidate: FilmController | undefined
  try {
    candidate = await createFilm(host, film, {
      observeVisibility: false,
      respectReducedMotion: false,
      onTime: (t) => display(next, t),
    })
    await candidate.seek(Math.min(f, next.frames - 1) / film.fps)
  } catch (e) {
    candidate?.destroy()
    host.remove()
    throw e
  }
  player?.destroy()
  el('stage').replaceChildren(host)
  player = candidate
  shown = next
  input('seek').max = String(next.frames - 1)
  controls()
}
function action(fn: () => unknown) {
  return async () => {
    if (busy) return
    busy = true
    try {
      await fn()
    } catch (e) {
      button('apply').disabled = true
      el('status').textContent =
        'Edit rejected · ' + (e instanceof Error ? e.message : String(e))
    } finally {
      busy = false
    }
  }
}
function draft() {
  const p = structuredClone(shown.plan)
  p.call = select('call').value
  p.reply = select('reply').value
  p.protectCut = input('lock').checked ? accepted.acting[0]!.cut : false
  return p
}
for (const id of ['call', 'reply', 'lock', 'keys'])
  el(id).oninput = () => {
    button('apply').disabled = true
    el('status').textContent = 'Preview the change before applying.'
  }
button('preview').onclick = action(() => mount(rehearse(source, draft())))
button('edit').onclick = action(() => {
  const p = draft()
  setLane(p, true)
  return mount(rehearse(source, p), Number(input('seek').value))
})
for (const b of Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-at]'),
))
  b.onclick = action(() => {
    const p = retimeLook(
      draft(),
      b.dataset.at === 'fixed' ? null : Number(b.dataset.at),
    )
    return mount(rehearse(source, p), 19)
  })
button('apply').onclick = action(() => {
  if (history.length === 24) history.shift()
  history.push(accepted.plan)
  accepted = shown
  controls()
})
button('cancel').onclick = action(() => mount(accepted))
button('reset').onclick = action(async () => {
  await mount(original)
  if (history.length === 24) history.shift()
  history.push(accepted.plan)
  accepted = original
  controls()
})
button('undo').onclick = action(async () => {
  const restored = rehearse(source, history.at(-1)!)
  await mount(restored)
  history.pop()
  accepted = restored
  controls()
})
input('silent').onchange = action(() =>
  mount(shown, Number(input('seek').value)),
)
button('play').onclick = action(async () => {
  if (playing) {
    stop()
    return
  }
  if (!player) return
  if (!input('silent').checked) await player.enableAudio(true)
  if (player.time * 24 >= shown.frames - 1) await player.seek(0)
  playing = true
  button('play').textContent = 'Pause'
  player.play()
})
function seek(delta = 0) {
  stop()
  void player?.seek(
    Math.max(
      0,
      Math.min(shown.frames - 1, Number(input('seek').value) + delta),
    ) / 24,
  )
}
input('seek').oninput = () => seek()
button('next').onclick = () => seek(1)
button('prev').onclick = () => seek(-1)
button('save').onclick = () => {
  const link = document.createElement('a')
  link.download = 'acting.json'
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(accepted.plan, null, 2)], {
      type: 'application/json',
    }),
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
input('load').onchange = action(async () => {
  const file = input('load').files?.[0]
  input('load').value = ''
  if (file)
    await mount(rehearse(source, parseRehearsal(JSON.parse(await file.text()))))
})
button('import').onclick = action(async () => {
  const file = input('wav').files?.[0]
  if (!file) throw Error('Select a WAV file')
  const p = addRecording(
    draft(),
    JSON.parse(input('meta').value),
    new Uint8Array(await file.arrayBuffer()),
    source.film.fps,
  )
  await mount(rehearse(source, p))
})
void action(() => mount(original))()
