import { createFilm, type FilmController } from '../../src/film/player'
import { sampleKeys } from '../../src/motion/core'
import { pcm16 } from '../../src/film/audio'
import type { TraceTake } from '../../src/film/trace'
import {
  accept,
  preview,
  undo,
  reopen,
  journal,
  current,
  buildRetake,
  clock,
  decode,
  settings,
  type Settings,
  type Journal,
  type Retake,
  type Source,
} from '../../src/film/retake'

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById('desk-' + id) as T
const field = (id: string) => el<HTMLInputElement>(id)
const say = (id: string, value: string) => (el(id).textContent = value)
const { sources, trace } = JSON.parse(el('data').textContent!) as {
  sources: Record<string, Source>
  trace: TraceTake[]
}
const titles = {
  press: 'Skip Ad',
  sky: 'The Sky That Answered',
  water: 'Waterfront Property',
}
const saved = new Map<string, Journal>()
let id: string,
  src: Source,
  j: Journal,
  player: FilmController | undefined,
  t: Retake,
  s: Settings,
  shotId: string,
  local = 0,
  comparing = false
const audio = new Audio()
let playing = false,
  timer = 0,
  operation = Promise.resolve()
function message(text: string, error = false) {
  say('status', text)
  el('status').classList.toggle('bad', error)
}
function enqueue(fn: () => unknown) {
  operation = operation
    .then(async () => {
      await fn()
    })
    .catch((err) => {
      stop()
      message(err.message, true)
    })
}
const position = () => clock(t.film, shotId)
function button(name: string, fn: () => unknown) {
  const b = document.createElement('button')
  b.textContent = name
  b.onclick = () => enqueue(fn)
  return b
}
function stop() {
  playing = false
  audio.pause()
  cancelAnimationFrame(timer)
  say('play', 'Play')
}
const pressTrace = () => trace[Number(s.solve)]!
const finding = (i: number) => pressTrace().frames[i]!.measurements[0]!
function tracePath() {
  const svg = el('path')
  svg.replaceChildren()
  if (!src.contact || !field('overlay').checked) return
  const points = pressTrace().frames.map(
    (f) => f.measurements[0]!.subject.screen,
  )
  function mark(tag: string, attrs: Record<string, string | number>) {
    const item = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(attrs)) item.setAttribute(k, String(v))
    svg.append(item)
    return item
  }
  mark('polyline', {
    points: points.filter(Boolean).join(' '),
    fill: 'none',
    stroke: '#172636',
    'stroke-width': 10,
  })
  mark('polyline', {
    points: points.filter(Boolean).join(' '),
    fill: 'none',
    stroke: '#8bf2da',
    'stroke-width': 5,
  })
  const target = finding(local).support.screen
  if (target)
    mark('circle', {
      cx: target[0],
      cy: target[1],
      r: 23,
      fill: 'none',
      stroke: '#ffd27e',
      'stroke-width': 6,
    })
  points.forEach((p, i) => {
    if (p)
      mark('circle', {
        cx: p[0],
        cy: p[1],
        r: i === local ? 14 : 7,
        fill: i === local ? 'white' : '#86efd4',
        stroke: '#112932',
        'stroke-width': 3,
      }).addEventListener('click', () => enqueue(() => go(i)))
  })
}
let sheet: HTMLCanvasElement, exposures: string[], motion: string[]
function lanes() {
  const { shot, start, end } = position(),
    n = end - start
  const tracks = t.film.projects[shot.project]!.motion.tracks
  const d = src.dialogue,
    solo = d?.shot === shot.id ? d : undefined
  const stem = solo && pcm16(decode(solo.voice), 48000)
  const replacement = solo?.takes.find((v) => v.id === s.voice)
  const voice = replacement && pcm16(decode(replacement.wav), 48000)
  const mix = t.wav.length ? pcm16(t.wav, 48000) : undefined
  const pair = src.contact ? pressTrace().plan.pairs[0] : undefined
  const vis = tracks.filter(
    (x) => x.property === 'visible' && (!solo || solo.mouth.includes(x.target)),
  )
  const path =
    tracks.find(
      (x) => x.target === (d ? 'jlooks' : 'head') && x.property === 'x',
    ) ?? tracks.find((x) => x.property === 'x')
  const frames = Array.from({ length: n }, (_, i) => i)
  const sample = (i: number) => (shot.motionStartFrame + i) / 24
  const values = frames.map((i) =>
    pair
      ? (finding(i).subject.screen?.[1] ?? 0)
      : path
        ? sampleKeys(path.keys, sample(i))
        : 0,
  )
  const lo = Math.min(...values),
    hi = Math.max(...values)
  exposures = frames.map(
    (i) =>
      vis
        .filter((x) => sampleKeys(x.keys, sample(i)) > 0.5)
        .map((x) => x.target)
        .join(' · ') || (pair ? (s.solve ? 'Bound' : 'Original') : 'Hold'),
  )
  motion = values.map(
    (x) =>
      (pair ? 'Tip Y' : path ? path.target + ' X' : 'Static') +
      ' ' +
      x.toFixed(1),
  )
  sheet = document.createElement('canvas')
  sheet.width = 1600
  sheet.height = 272
  const ctx = sheet.getContext('2d')!
  ctx.scale(2, 2)
  ctx.font = '12px monospace'
  const col = 690 / n
  function text(label: string, x: number, y: number, color = '#bdc8dc') {
    ctx.fillStyle = color
    ctx.fillText(label, x, y)
  }
  ;[
    'Beat',
    'Exposure',
    solo ? 'Voice' : mix ? 'Mix' : 'Gap',
    pair ? 'Tip Y' : path ? path.target + ' X' : 'Motion',
  ].forEach((a, i) => text(a, 0, 21 + i * 33))
  const labels: { label: string; x: number; y: number }[] = []
  let prior = ''
  for (const i of frames) {
    const f = start + i,
      x = 105 + i * col
    const caption = t.captions.find((c) => c.start <= f && f < c.end)
    const down = pair?.contacts.some(([a, b]) => a <= i && i < b)
    const beat = pair
      ? down
        ? 'Press'
        : 'Lift'
      : (caption?.line ??
        (src.reaction?.shot === shot.id ? exposures[i]! : shot.id))
    ctx.fillStyle = down || caption ? '#85624b' : '#314657'
    ctx.fillRect(x, 3, col + 0.2, 25)
    if (beat !== prior) {
      labels.push({ label: beat, x: x + 3, y: 20 })
      prior = beat
    }
    const exposed = exposures[i]!
    ctx.fillStyle =
      vis.findIndex((v) => exposed.startsWith(v.target)) % 2 === 0
        ? '#275652'
        : '#484061'
    ctx.fillRect(x, 36, col + 0.2, 25)
    if (i === 0 || exposed !== exposures[i - 1]) {
      ctx.fillStyle = '#91ede2'
      ctx.fillRect(x, 36, 2, 25)
      labels.push({ label: exposed.split(' · ')[0]!, x: x + 4, y: 53 })
    }
    if (pair) {
      const gap = finding(i).gap ?? 0
      ctx.fillStyle = down && gap > pair.tolerance ? '#ff885e' : '#86efd4'
      ctx.fillRect(x, 93, col - 1, -Math.min(24, 1 + gap / 3))
    } else if (mix) {
      const useNew = voice && solo && f >= solo.start
      const wav = useNew ? voice : (stem ?? mix),
        offset = (useNew ? f - solo!.start : stem ? i : f) * 2000
      for (let m = 0; m < 4; m++) {
        let peak = 0
        for (let k = 0; k < 500; k += 4) {
          const q = offset + 500 * m + k
          if (q < wav.frames) peak = Math.max(peak, Math.abs(wav.read(q, 0)))
        }
        const h = Math.min(13, 0.6 + peak / 1550)
        ctx.fillStyle = '#8ee4d1'
        ctx.fillRect(x + (m * col) / 4, 81 - h, col / 4 - 0.25, 2 * h)
      }
    }
    ctx.lineTo(x + col / 2, 126 - (21 * (values[i]! - lo)) / (hi - lo || 1))
  }
  ctx.strokeStyle = '#ffce86'
  ctx.lineWidth = 2
  ctx.stroke()
  for (const y of [20, 53]) {
    const row = labels.filter((l) => l.y === y)
    row.forEach(({ x, label }, i) => {
      const room = (row[i + 1]?.x ?? 798) - x - 4
      if (room > 9)
        text(
          ctx.measureText(label).width > room
            ? label.slice(0, Math.floor(room / 7.3))
            : label,
          x,
          y,
          'white',
        )
    })
  }
  say('lane', shot.id + '  /  ' + start + ' – ' + (end - 1))
}
async function seek(i: number) {
  const { shot, start } = position()
  local = Math.max(0, Math.min(shot.durationFrames - 1, Math.floor(i)))
  const f = start + local
  await player!.seek((f + 0.001) / 24)
  field('slider').value = String(local)
  say('time', 'F ' + f + '  /  +' + local)
  say(
    'index',
    shot.id + ' · ' + shot.project + ' @ ' + (shot.motionStartFrame + local),
  )
  const cap = t.captions.find((c) => c.start <= f && f < c.end)
  const gap = src.contact ? finding(local).gap : undefined
  say(
    'info',
    gap !== undefined
      ? 'Fingertip gap  ' + gap.toFixed(2) + ' px'
      : (cap?.line ?? exposures[local]!),
  )
  const listing = t.film.projects[shot.project]!.motion.tracks.find(
    (v) => v.target === 'listing' && v.property === 'visible',
  )
  const source =
    shot.id === 'Waterfront' && listing
      ? 'listing.visible · ' +
        (sampleKeys(listing.keys, (shot.motionStartFrame + local) / 24) > 0.5
          ? 'shown'
          : 'hidden') +
        ' · M92 check'
      : src.dialogue
        ? 'Junior · Oga / line 6 · horn ' + t.horn
        : shotId === src.paint?.shot
          ? 'cuff-stripe · ' + (s.shared ? 'shared' : 'local control')
          : 'Joy · gasp → laugh @ ' + ((src.reaction?.frame ?? 0) + s.delay)
  say(
    'detail',
    src.contact
      ? (s.solve ? 'press → wrist → finger' : 'reach → skipSwitch') +
          ' · 2 px contact limit'
      : source,
  )
  say('readout', motion[local]!)
  tracePath()
  const c = el<HTMLCanvasElement>('sheet'),
    ctx = c.getContext('2d')!
  c.width = sheet.width
  ctx.drawImage(sheet, 0, 0)
  ctx.fillStyle = 'white'
  ctx.fillRect(
    2 * (105 + (690 * (local + 0.5)) / shot.durationFrames),
    0,
    3,
    272,
  )
}
async function go(i: number) {
  stop()
  await seek(i)
}
async function select(name: string, i = 0) {
  stop()
  shotId = name
  const { shot } = position()
  field('slider').max = String(shot.durationFrames - 1)
  for (const node of Array.from(el('strip').children))
    node.setAttribute(
      'aria-pressed',
      String(node.getAttribute('data-name') === name),
    )
  const active = el('strip').querySelector<HTMLElement>('[aria-pressed="true"]')
  active?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  lanes()
  await seek(i)
}
async function mount(compare = false) {
  stop()
  comparing = compare
  const has = !!j.draft?.approval
  s = !compare && has ? j.draft!.settings : current(j).settings
  t = buildRetake(src, s)
  player?.destroy()
  player = await createFilm(el('movie'), t.film, {
    maxScenes: 1,
    respectReducedMotion: false,
    observeVisibility: false,
  })
  if (audio.src) {
    URL.revokeObjectURL(audio.src)
    audio.removeAttribute('src')
  }
  if (t.wav.length)
    audio.src = URL.createObjectURL(
      new Blob([new Uint8Array(t.wav)], { type: 'audio/wav' }),
    )
  el('strip').replaceChildren(
    ...t.film.shots.map((x) => {
      const node = button(x.id, () => select(x.id)),
        span = document.createElement('span')
      span.textContent =
        clock(t.film, x.id).start + ' · ' + x.durationFrames + 'f'
      node.dataset.name = x.id
      node.append(span)
      return node
    }),
  )
  say('flag', has && !compare ? 'PREVIEW' : 'ACCEPTED ' + j.accepted.length)
  say('compare', compare ? 'Show draft' : 'Compare')
  field('compare').disabled = !has
  field('apply').disabled = !has || compare
  field('undo').disabled = !j.accepted.length
  const deps = t.deps.filter((x) => !x.reuse)
  say(
    'deps',
    deps
      .map(
        (d) =>
          d.shot +
          ' · ' +
          d.source +
          ' [' +
          d.next.join(', ') +
          ') · ' +
          d.keys.length +
          ' tracks',
      )
      .join(' / ') +
      (t.deps.length > deps.length
        ? ' / ' + (t.deps.length - deps.length) + ' shifted cuts'
        : ''),
  )
  await select(shotId, local)
  saved.set(id, j)
}
function fill() {
  const x = j.draft ?? j.accepted.at(-1),
    v = x?.settings ?? settings.parse({})
  field('reason').value =
    x?.reason ??
    (src.contact
      ? 'Keep contact through the press'
      : src.dialogue
        ? 'Revise Junior’s question'
        : 'Adjust the reveal')
  field('solve').checked = v.solve
  field('paint').checked = !!v.color
  field('color').value = v.color ?? '#22d2cd'
  field('delay').value = String(v.delay)
  field('shared').checked = v.shared
  field('voice').value = v.voice
  field('ripple').checked = v.ripple
}
function proposal() {
  return {
    version: 1,
    base: j.base,
    parent: current(j).parent,
    reason: field('reason').value,
    settings: settings.parse({
      solve: field('solve').checked,
      color: field('paint').checked ? field('color').value : undefined,
      delay: field('delay').valueAsNumber,
      shared: field('shared').checked,
      voice: field('voice').value,
      ripple: field('ripple').checked,
    }),
  }
}
async function choose(key: string, frame?: number) {
  id = key
  src = sources[id]!
  j = saved.get(id) ?? journal(src)
  field('production').value = id
  for (const name of Object.keys(titles)) el(name).hidden = name !== id
  shotId = (src.contact ?? src.reaction ?? src.dialogue)!.shot
  local = frame ?? (src.contact ? 19 : src.reaction ? 28 : 31)
  const jump = (label: string, shot: string, i: number) =>
    button(label, () => select(shot, i))
  el('jumps').replaceChildren(
    ...(src.contact
      ? [8, 13, 19].map((v, i) => jump('Press ' + (i + 1), shotId, v))
      : src.reaction
        ? [jump('Cuff stripe', 'Ask', 44), jump('Laugh', 'Joy', 28)]
        : [
            jump('Call', 'Oga', 31),
            jump('Reply', 'Why', 3),
            jump('Sign', 'Waterfront', 7),
            button('Horn', () => {
              const f = t.horn!,
                x = t.film.shots.find((x) => clock(t.film, x.id).end > f)!
              return select(x.id, f - clock(t.film, x.id).start)
            }),
          ]),
  )
  say('terms', src.master?.terms ?? '')
  fill()
  await mount()
  message('Select a frame to inspect its source.')
}
el('play').onclick = () =>
  enqueue(async () => {
    if (playing) {
      stop()
      return
    }
    const { start, shot } = position()
    if (local === shot.durationFrames - 1) await seek(0)
    const offset = start + local
    if (t.wav.length) {
      audio.currentTime = offset / 24
      await audio.play()
    }
    const begin = performance.now()
    playing = true
    say('play', 'Pause')
    const tick = () =>
      enqueue(async () => {
        if (!playing) return
        const i =
          Math.floor(
            t.wav.length
              ? audio.currentTime * 24
              : offset + (performance.now() - begin) * 0.024,
          ) - start
        if (i !== local) await seek(i)
        if (i >= shot.durationFrames || (t.wav.length && audio.ended))
          return stop()
        timer = requestAnimationFrame(tick)
      })
    tick()
  })
el('fields').oninput = (e) => {
  if (e.target === field('overlay')) return tracePath()
  if (e.target === field('color') || e.target === field('shared'))
    field('paint').checked = true
  if (!field('paint').checked) field('shared').checked = false
  field('compare').disabled = field('apply').disabled = true
  message('Preview the changes before applying.')
}
el('fields').onsubmit = (e) => e.preventDefault()
el('preview').onclick = () =>
  enqueue(async () => {
    const edit = proposal()
    const was = current(j).settings
    const r = preview(src, j, edit)
    if (src.reaction && was.delay !== edit.settings.delay) {
      shotId = src.reaction.shot
      local =
        src.reaction.frame -
        clock(src.film, shotId).start +
        Math.min(was.delay, edit.settings.delay)
    } else if (
      src.paint &&
      was.color !== edit.settings.color &&
      shotId !== src.paint.shot
    ) {
      shotId = src.paint.shot
      local = 44
    } else if (src.dialogue && shotId !== src.dialogue.shot) {
      shotId = src.dialogue.shot
      local = 31
    }
    if (r.receipt.next === current(j).parent)
      throw Error('Change a control first.')
    j = r.journal
    await mount()
    message('Compare with the accepted take or apply this preview.')
  })
el('apply').onclick = () =>
  enqueue(async () => {
    const edit = proposal()
    if (
      !j.draft ||
      JSON.stringify(edit.settings) !== JSON.stringify(j.draft.settings) ||
      edit.reason.trim() !== j.draft.reason
    )
      throw Error('Preview the changed settings first.')
    j = accept(src, j).journal
    await mount()
    message('Revision accepted.')
  })
let compareFrame = 0
el('compare').onclick = () =>
  enqueue(async () => {
    if (!comparing) compareFrame = local
    else if (
      local === position().shot.durationFrames - 1 &&
      compareFrame > local
    )
      local = compareFrame
    await mount(!comparing)
  })
el('undo').onclick = () =>
  enqueue(async () => {
    j = undo(j)
    fill()
    await mount()
    message('Previous take restored. Draft retained for preview.')
  })
el('save').onclick = () =>
  enqueue(() => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(j)], { type: 'application/json' }),
    )
    a.download = id + '-journal.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    message('Saved accepted revisions and the last previewed draft.')
  })
el('open').onclick = () => field('file').click()
el('file').onchange = () =>
  enqueue(async () => {
    const file = field('file').files?.[0]
    field('file').value = ''
    if (file) {
      j = reopen(src, JSON.parse(await file.text()))
      fill()
      await mount()
      message('Journal verified and reopened.')
    }
  })
el('sheet').onclick = (e) =>
  enqueue(() =>
    go(
      (((e.offsetX / el('sheet').clientWidth) * 800 - 105) *
        position().shot.durationFrames) /
        690,
    ),
  )
el('slider').oninput = () => enqueue(() => go(field('slider').valueAsNumber))
el('prev').onclick = () => enqueue(() => go(local - 1))
el('next').onclick = () => enqueue(() => go(local + 1))
for (const [k, label] of Object.entries(titles))
  if (sources[k]) el('production').append(new Option(label, k))
el('production').onchange = () =>
  enqueue(() => choose(field('production').value))
const [initial, frame] = location.hash.slice(1).split('/')
enqueue(() =>
  choose(
    initial && Object.hasOwn(sources, initial) ? initial : 'press',
    frame && /^\d+$/.test(frame) ? Number(frame) : undefined,
  ),
)
