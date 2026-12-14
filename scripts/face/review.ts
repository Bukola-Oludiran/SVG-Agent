import { compileMotion, type StudioProject } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'

type Clip = {
  intended: string
  motion: StudioProject['motion']
  fps: number
  frames: number
}
const el = (id: string) => document.getElementById(id)!
const button = (id: string) => el(id) as HTMLButtonElement
const { asset, clips, line } = JSON.parse(el('data').textContent!) as {
  asset: StudioProject['asset']
  clips: Clip[]
  line: string
}
el('data').remove()

// Assign take numbers only after shuffling. Keep this order through the reveal.
for (let i = clips.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1))
  ;[clips[i], clips[j]] = [clips[j]!, clips[i]!]
}
if (asset.kind !== 'svg') throw Error('Expected an SVG actor')
el('portrait').innerHTML = asset.source
const svg = el('portrait').querySelector('svg')!
svg.setAttribute('viewBox', '88 19 224 242')
const renderer = svgRenderer(svg, asset)
const play = button('play')
const seek = el('seek') as HTMLInputElement
const next = button('next')
const note = el('note') as HTMLTextAreaElement
const notes = clips.map((): string | null => null)
const pad = (n: number) => String(n).padStart(2, '0')
let index = 0
let engine: ReturnType<typeof compileMotion>
let frame = 0
let raf = 0
let start = 0
let seen = false
let revealed = false

function update() {
  next.disabled = !seen || !note.value.trim()
}
function draw(at: number) {
  const { frames, fps } = clips[index]!
  frame = at
  renderer.render(engine.sample(frame / fps))
  if (renderer.diagnostics.length) throw Error(renderer.diagnostics[0]!.message)
  seek.value = String(frame)
  seek.style.setProperty('--progress', (100 * frame) / (frames - 1) + '%')
  const time = (frame === frames - 1 ? frames : frame) / fps
  el('time').textContent =
    '0:' + pad(Math.floor(time)) + ' / 0:' + pad(frames / fps)
  seek.setAttribute('aria-valuetext', 'Frame ' + (frame + 1) + ' of ' + frames)
}
function pause() {
  cancelAnimationFrame(raf)
  raf = 0
  play.dataset.state = frame === clips[index]!.frames - 1 ? 'Replay' : 'Play'
  el('action').textContent = play.dataset.state
}
function loop(t: number) {
  const { frames, fps } = clips[index]!
  const f = Math.max(0, Math.floor(((t - start) * fps) / 1000))
  if (f >= frames) {
    draw(frames - 1)
    pause()
    return
  }
  if (frame !== f) draw(f)
  raf = requestAnimationFrame(loop)
}
function run() {
  const { frames, fps } = clips[index]!
  if (frame === frames - 1) draw(0)
  seen = true
  update()
  start = performance.now() - (1000 * frame) / fps
  play.dataset.state = 'Pause'
  el('action').textContent = 'Pause'
  raf = requestAnimationFrame(loop)
}
play.onclick = () => (raf ? pause() : run())
seek.oninput = () => {
  draw(seek.valueAsNumber)
  pause()
  seen ||= frame > 0
  update()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
function select(i: number) {
  index = i
  const clip = clips[i]!
  engine = compileMotion(clip.motion)
  seek.max = String(clip.frames - 1)
  seen = false
  draw(0)
  pause()
  const count = pad(i + 1)
  el('number').textContent = 'Take ' + count + ' / ' + pad(clips.length)
  el('meter').style.setProperty('--done', (100 * (i + 1)) / clips.length + '%')
  if (revealed) {
    Array.from(el('list').children).forEach((row, j) =>
      row.setAttribute('aria-current', String(i === j)),
    )
    el('status').textContent = 'Take ' + count + ' · ' + clip.intended
  } else {
    note.value = ''
    next.firstElementChild!.textContent =
      i === clips.length - 1 ? 'Reveal labels' : 'Next take'
    update()
  }
}
note.oninput = update
next.onclick = () => {
  notes[index] = note.value.trim()
  if (index === clips.length - 1) reveal(false)
  else {
    select(index + 1)
    play.focus({ preventScroll: true })
    el('screen').scrollIntoView({ block: 'nearest' })
  }
}
button('skip').onclick = () => {
  if (seen) notes[index] = note.value.trim() || null
  reveal(true)
}
function reveal(skipped: boolean) {
  revealed = true
  el('question').hidden = true
  el('results').hidden = false
  el('mode').textContent = 'Take comparison'
  el('heading').textContent = 'Mira’s performance'
  el('line').textContent = '“' + line + '”'
  const observations = clips.map(({ intended }, i) => {
    const row = document.createElement('button')
    const num = document.createElement('small')
    num.textContent = pad(i + 1)
    const text = document.createElement('span')
    const title = document.createElement('b')
    title.textContent = intended
    const observation = document.createElement('span')
    observation.textContent = notes[i] ?? 'No note'
    text.append(title, observation)
    row.append(
      num,
      text,
      (el('replay') as HTMLTemplateElement).content.cloneNode(true),
    )
    row.setAttribute(
      'aria-label',
      'Replay take ' +
        (i + 1) +
        ', ' +
        intended +
        '. ' +
        observation.textContent,
    )
    row.onclick = () => {
      select(i)
      run()
      el('screen').scrollIntoView({ block: 'nearest' })
    }
    el('list').append(row)
    return { take: i + 1, intended, observed: notes[i] }
  })
  button('download').onclick = () => {
    const record = { version: 1, line, skipped, observations }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(record, null, 2) + '\n'], {
        type: 'application/json',
      }),
    )
    link.download = 'orbital-post.review.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  }
  select(0)
  el('heading').focus()
}
select(0)
