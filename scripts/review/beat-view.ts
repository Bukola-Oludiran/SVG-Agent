import { createFilm, type FilmController } from '../../src/film/player'
import { evaluateFilm, type FilmProject } from '../../src/film/core'
import { makeTake, type Variant } from './beat-cases'

const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const select = (id: string) => el(id) as HTMLSelectElement
const {
  source,
  variants,
  checks,
}: {
  source: FilmProject
  variants: Variant[]
  checks: {
    hold: string
    track: string
    distance: number | null
    ok: boolean
  }[][]
} = JSON.parse(el('data').textContent!)
el('data').remove()
const takes = structuredClone(variants)
const scrub = input('scrub'),
  mode = select('mode'),
  menu = select('take')
let player: FilmController | undefined,
  playing = false,
  index = 0,
  frame = 0,
  busy = false
let take: ReturnType<typeof makeTake>
let shot: ReturnType<typeof makeTake>['report']['timeline'][number]
const write = (id: string, v: string) => (el(id).textContent = v)
const add = (parent: HTMLElement, tag: string, text: string, cls = '') => {
  const e = document.createElement(tag)
  e.textContent = text
  e.className = cls
  parent.append(e)
  return e
}
function button(parent: HTMLElement, label: string, action: () => void) {
  const b = add(parent, 'button', label)
  b.onclick = action
  return b
}
function pause() {
  playing = false
  player?.pause()
  write('play', 'Play')
}
function clock(f: number) {
  frame = f
  scrub.value = String(f)
  write('frame', 'F ' + f)
  const s = evaluateFilm(take.film, f)
  write(
    'clock',
    'Film ' +
      f +
      '  /  Shot ' +
      s.localFrame +
      '  /  Project ' +
      Math.round(s.motionTime * source.fps) +
      '  ·  ' +
      source.fps +
      ' fps',
  )
  write(
    'words',
    shot.lines
      .filter((l) => f >= l.start && f < l.end)
      .map((l) => l.speaker + '  “' + l.text + '”')
      .join('  ') || (shot.lines.length ? '—' : 'No speech annotation'),
  )
  for (const bar of Array.from(
    document.querySelectorAll<HTMLElement>('.lane b'),
  ))
    bar.style.left = percent(f - shot.start)
}
function seek(f: number) {
  if (!player || busy) return
  pause()
  const to = Math.max(shot.start, Math.min(f, shot.end - 1))
  clock(to)
  void player.seek(to / source.fps).catch(error)
}
const percent = (n: number) => (100 * n) / (shot.end - shot.start) + '%'
function lane(
  start: number,
  end: number,
  title: string,
  cls: string,
  accent = start,
) {
  const lane = add(el('ruler'), 'div', '', 'lane')
  const b = button(lane, title, () => seek(accent))
  b.className = cls
  b.title = title + '  [' + start + ', ' + end + ')'
  b.style.left = percent(start - shot.start)
  b.style.width = percent(end - start)
  add(lane, 'i', '').style.left = percent(accent - shot.start)
  add(lane, 'b', '')
}
function notes() {
  for (const id of ['notes', 'ruler', 'shots']) el(id).replaceChildren()
  const r = take.report
  for (const s of r.timeline) {
    if (![...r.beats, ...r.holds].some((b) => b.shot === s.shot)) continue
    const b = button(el('shots'), s.shot, () => {
      if (!busy) {
        shot = s
        scrub.min = String(s.start)
        scrub.max = String(s.end - 1)
        notes()
        seek(s.start)
      }
    })
    if (shot === s) b.className = 'active'
  }
  write('title', shot.shot)
  write(
    'raw',
    JSON.stringify(
      {
        project: shot.project,
        holds: shot.warnings,
        otherWarnings: r.raw[shot.project]?.warnings.filter(
          (t) => !t.toLowerCase().includes('hold'),
        ),
      },
      null,
      2,
    ),
  )
  for (const l of shot.lines)
    lane(
      Math.max(l.start, shot.start),
      Math.min(l.end, shot.end),
      l.speaker,
      'line',
      Math.max(l.start, shot.start),
    )
  for (const f of r.findings.filter((f) => f.shot === shot.shot)) {
    const a = add(el('notes'), 'article', '')
    add(a, 'small', f.actor + '  /  ' + f.track)
    add(
      a,
      'h2',
      f.status.replaceAll('-', ' '),
      f.status === 'explained' ? 'ok' : 'bad',
    )
    add(a, 'p', f.reason)
    button(a, 'Hold ' + f.first, () => seek(f.first))
    button(a, 'Release ' + f.end, () => seek(f.end))
    if (f.observed !== null)
      button(a, 'Observed ' + f.observed, () => seek(f.observed!))
    if (f.broken !== null)
      button(a, 'Broken ' + f.broken, () => seek(f.broken!))
    add(
      a,
      'p',
      'Due by ' +
        f.deadline +
        ' · ' +
        f.camera +
        ' camera · audio ' +
        f.audio +
        ' · voice ' +
        f.voice,
      'mono',
    )
    const mark = checks[index]!.find(
      (c) => c.hold === f.hold && c.track === f.track,
    )
    if (
      mark &&
      mode.value === 'smooth' &&
      JSON.stringify(takes[index]) === JSON.stringify(variants[index])
    )
      add(
        a,
        'p',
        mark.ok
          ? 'Visible release · ' + mark.distance!.toFixed(2) + ' document px'
          : 'Visible release not confirmed',
        mark.ok ? 'ok' : 'bad',
      )
    if (f.raw.length)
      add(
        a,
        'p',
        'Raw stillness warning retained. Only this channel was checked.',
        'mono',
      )
    lane(f.first, f.end, f.actor + ' · hold', 'pause')
  }
  for (const b of r.beats.filter((b) => b.shot === shot.shot)) {
    const a = add(el('notes'), 'article', '')
    add(
      a,
      'small',
      b.actor +
        '  /  ' +
        b.pose +
        (b.primary ? '  ·  supports ' + b.primary : ''),
    )
    add(a, 'p', b.objective)
    add(a, 'strong', b.before + ' → ' + b.after)
    add(a, 'p', 'Attention · ' + b.attention)
    for (const [k, v] of [
      ['Start', b.start],
      ['Accent', b.accent],
      ['Release', b.release],
    ] as const)
      button(a, k + ' ' + v, () => seek(v))
    const role = r.actors.find((a) => a.id === b.actor)!
    const trigger = r.anchors.find((t) => t.id === b.trigger)!
    add(
      a,
      'p',
      role.posture +
        '  Trigger · ' +
        b.trigger +
        ' at ' +
        trigger.frame +
        ' (' +
        (b.offset >= 0 ? '+' : '') +
        b.offset +
        ').',
      'mono',
    )
    if (mode.value !== 'source' && b.limits[0] !== b.limits[1]) {
      const edit = (d: number) => {
        const sheet = structuredClone(take.sheet)
        sheet.beats.find((item) => item.id === b.id)!.offset += d
        void reload(index, { ...takes[index]!, sheet }, b.accent + d)
      }
      if (b.offset > b.limits[0]) button(a, 'Earlier', () => edit(-1))
      if (b.offset < b.limits[1]) button(a, 'Later', () => edit(1))
    }
    lane(b.start, b.release + 1, b.actor + ' · ' + b.pose, '', b.accent)
  }
}
function error(e: unknown) {
  write('issue', String(e))
}
let activeMode = 'smooth'
async function reload(i: number, v = takes[i]!, target = frame) {
  if (busy) return
  busy = true
  pause()
  write('issue', '')
  try {
    const view = mode.value
    const next = makeTake(source, v, view === 'step', view === 'source')
    const relevant = next.report.timeline.filter((s) =>
      [...next.report.beats, ...next.report.holds].some(
        (b) => b.shot === s.shot,
      ),
    )
    const chosen = relevant.find((s) => s.shot === shot?.shot) ?? relevant[0]
    if (!chosen) throw Error('This sheet has no shots')
    const to =
      target >= chosen.start && target < chosen.end ? target : chosen.start
    player?.destroy()
    player = undefined
    const created = await createFilm(el('stage'), next.film, {
      respectReducedMotion: false,
      observeVisibility: false,
      onTime(time) {
        if (busy || !playing) return
        const f = Math.floor(time * source.fps + 1e-7)
        if (f >= shot.end - 1) seek(shot.end - 1)
        else clock(f)
      },
    })
    await created.seek(to / source.fps)
    player = created
    activeMode = view
    take = next
    index = i
    takes[i] = v
    shot = chosen
    scrub.min = String(shot.start)
    scrub.max = String(shot.end - 1)
    input('audio').disabled = !source.audio
    input('audio').checked = false
    notes()
    clock(to)
  } catch (e) {
    error(e)
  } finally {
    busy = false
    mode.value = activeMode
    menu.value = String(index)
  }
}
function download(name: string, data: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: 'application/json' }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
takes.forEach((v, i) => menu.add(new Option(v.label, String(i))))
menu.onchange = () => void reload(Number(menu.value))
mode.onchange = () => void reload(index)
scrub.oninput = () => seek(Number(scrub.value))
el('prev').onclick = () => seek(frame - 1)
el('next').onclick = () => seek(frame + 1)
input('audio').onchange = () => {
  pause()
  player?.enableAudio(input('audio').checked).catch(error)
}
el('play').onclick = async () => {
  if (!player || busy) return
  if (playing) return pause()
  if (frame >= shot.end - 1) {
    clock(shot.start)
    await player.seek(shot.start / source.fps)
  }
  playing = true
  write('play', 'Pause')
  player.play()
}
el('save').onclick = () => download('beats.json', take.sheet)
el('export').onclick = () => download('take-film.json', take.film)
el('reset').onclick = () =>
  void reload(index, structuredClone(variants[index]!))
input('import').onchange = async () => {
  const file = input('import').files?.[0]
  if (!file) return
  try {
    await reload(index, {
      ...takes[index]!,
      sheet: JSON.parse(await file.text()),
    })
  } catch (e) {
    error(e)
  }
  input('import').value = ''
}
void reload(0)
