import { createFilm, type FilmController } from '../../src/film/player'
import { totalFrames, type FilmProject } from '../../src/film/core'
import type { SeriesReport, previewReplacement } from '../../src/film/series'
const el = (id: string) => document.getElementById(id)!
const { film, report, request, alternate, sleeves } = JSON.parse(
  el('data').textContent!,
) as {
  film: FilmProject
  report: SeriesReport
  request: ReturnType<typeof previewReplacement>
  alternate: string
  sleeves: string[]
}
const names: Record<string, string> = {
  pass: 'The handoff',
  late: 'After hours',
  alibi: 'The alibi',
  reaction: 'The look',
}
const labels: Record<string, string> = {
  jacket: 'Mira’s jacket',
  uniform: 'Sol’s uniform',
  bay: 'Station · Bay 07',
  crate: 'Parcel',
  mira: 'Mira',
  sol: 'Sol',
  pip: 'Pip',
  'mira-voice': 'Mira’s voice',
  'pip-voice': 'Pip’s voice',
}
const asset = el('asset') as HTMLSelectElement
const seek = el('seek') as HTMLInputElement
const play = el('play') as HTMLButtonElement
const end = totalFrames(film) - 1
seek.max = String(end)
let player: FilmController,
  playing = false,
  preview = false,
  frame = 0
const shots = report.cuts
const change = el('change')
const status = el('status')
const swap = new DOMParser().parseFromString(alternate, 'image/svg+xml')
const saved = new Map<Element, string>()
function wardrobe() {
  for (const [p, c] of saved) p.setAttribute('fill', c)
  saved.clear()
  if (!preview) return
  for (const id of sleeves) {
    const layer = el('stage').querySelector('#' + id)
    if (!layer) continue
    const next = swap.getElementById(id)!.querySelectorAll('[fill]')
    layer.querySelectorAll('[fill]').forEach((node, i) => {
      const c = node.getAttribute('fill')!,
        b = next[i]?.getAttribute('fill')
      if (b && c !== b && !b.startsWith('url(')) {
        saved.set(node, c)
        node.setAttribute('fill', b)
      }
    })
  }
}
function stop() {
  player.pause()
  playing = false
  play.textContent = 'Play'
}
async function jump(f: number) {
  stop()
  if (preview && f < 216) {
    preview = false
    wardrobe()
  }
  await player.seek(f / film.fps)
}
function button(
  parent: string,
  id: string,
  title: string,
  detail: string,
  tag = 'span',
) {
  const b = document.createElement('button')
  b.textContent = title
  const d = document.createElement(tag)
  d.textContent = detail
  b.dataset.shot = id
  b.append(d)
  b.onclick = () => void jump(shots.find((s) => s.shot === id)!.start)
  el(parent).append(b)
}
for (const s of shots)
  button('cuts', s.shot, names[s.shot]!, s.start + ' – ' + (s.end - 1))
for (const [id, name] of Object.entries(labels)) asset.add(new Option(name, id))
function usage() {
  el('usage').replaceChildren()
  for (const s of shots) {
    const p = s.pins.find((p) => p.id === asset.value)
    if (p) button('usage', s.shot, names[s.shot]!, p.version, 'small')
  }
}
usage()
function update(time: number, shot: string) {
  frame = Math.min(end, Math.floor(time * film.fps + 1e-6))
  seek.value = String(frame)
  el('time').textContent = 'F ' + String(frame).padStart(3, '0')
  const row = shots.find((s) => s.shot === shot)!
  const owner =
    report.transfers
      .filter((t) => t.prop === 'crate' && t.frame <= frame)
      .at(-1)?.to ?? row.before.crate!
  el('owner').textContent = 'Parcel held by ' + labels[owner]
  el('fact').textContent = 'Reel ' + row.reel + ' · ' + names[shot]
  for (const b of document.querySelectorAll<HTMLElement>('[data-shot]'))
    b.classList.toggle('current', b.dataset.shot === shot)
  change.textContent = preview
    ? 'Restore ' + request.previous
    : 'Preview ' + request.next.version
  status.textContent = preview
    ? 'Preview only · Saved versions are unchanged.'
    : film.shots.find((s) => s.id === shot)!.notes
  if (preview) wardrobe()
  if (time >= totalFrames(film) / film.fps) {
    playing = false
    play.textContent = 'Play'
  }
}
asset.onchange = () => {
  usage()
  update(frame / film.fps, shots.find((s) => frame < s.end)!.shot)
}
el('impact').textContent =
  'Changing ' +
  request.previous +
  ' to ' +
  request.next.version +
  ' affects ' +
  request.affected.length +
  ' shots in reel two.'
async function main() {
  player = await createFilm(el('stage'), film, {
    onTime: update,
    respectReducedMotion: false,
  })
  play.disabled = false
  seek.oninput = () => void jump(Number(seek.value))
  change.onclick = async () => {
    preview = !preview
    wardrobe()
    await jump(frame < 216 ? 242 : frame)
  }
  play.onclick = async () => {
    if (playing) return stop()
    if (frame === end) await jump(0)
    await player.enableAudio(true)
    playing = true
    play.textContent = 'Pause'
    player.play()
  }
  el('save').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(request, null, 2)], {
        type: 'application/json',
      }),
    )
    a.download = 'jacket.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  }
}
main().catch((e) => {
  status.textContent = String(e)
})
