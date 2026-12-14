import { createSvgMotion } from '../../src/motion/svg-player'
import type { MotionSpec, MotionController } from '../../src/motion/types'

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
const studies: {
  name: string
  art: string
  variants: MotionSpec[]
  repaired: number
  corrected: number
}[] = JSON.parse(el('data').textContent!)
const choices: string[] = []
const selector = el<HTMLSelectElement>('study'),
  slider = el<HTMLInputElement>('seek')
const vote = el('vote').querySelectorAll('button'),
  report = el<HTMLButtonElement>('report')
let players: MotionController[] = [],
  frame = 0,
  raf = 0,
  base = 0,
  index = 0,
  finished = false
function seek(f: number) {
  frame = f
  el('count').textContent = 'Frame ' + f
  slider.value = String(f)
  players.forEach((p) => p.seek(f / 24))
}
function pause() {
  cancelAnimationFrame(raf)
  raf = 0
  el('play').textContent = 'Play'
}
function animate(now: number) {
  seek(Math.floor((now - base) * 0.024) % 145)
  raf = requestAnimationFrame(animate)
}
function highlight() {
  for (const b of vote)
    b.setAttribute('aria-pressed', String(choices[index] === b.textContent))
  report.disabled = finished || studies.some((_, i) => !choices[i])
}
async function load(i: number) {
  pause()
  selector.disabled = true
  players.forEach((p) => p.destroy())
  index = i
  const { art, variants } = studies[i]!
  players = await Promise.all(
    Array.from(document.querySelectorAll('article div'), (d, k) => {
      d.innerHTML = art
      return createSvgMotion(
        d.querySelector('svg')!,
        { kind: 'svg', source: art },
        variants[k]!,
        { observeVisibility: false },
      )
    }),
  )
  seek(0)
  highlight()
  selector.disabled = false
}
el('play').onclick = () => {
  if (raf) return pause()
  base = performance.now() - frame / 0.024
  el('play').textContent = 'Pause'
  raf = requestAnimationFrame(animate)
}
el('step').onclick = () => {
  pause()
  seek((frame + 1) % 145)
}
selector.onchange = () => void load(selector.selectedIndex)
slider.oninput = () => {
  pause()
  seek(+slider.value)
}
for (const b of vote)
  b.onclick = () => {
    choices[index] = b.textContent!
    highlight()
  }
report.onclick = () => {
  const results = studies.map(({ name, repaired, corrected }, i) => {
    const label = choices[i]!
    return {
      name,
      label,
      choice:
        label === 'Tie'
          ? 'tie'
          : label === 'AB'[repaired]
            ? 'pose repair'
            : 'straight interpolation',
      repairLabel: 'AB'[repaired],
      correctedFrames: corrected,
    }
  })
  finished = true
  for (const b of vote) b.disabled = true
  highlight()
  el('summary').textContent = results
    .map(
      (r) =>
        r.name +
        ' · ' +
        r.label +
        ' (' +
        r.choice +
        ') · ' +
        r.correctedFrames +
        ' frames corrected by ' +
        r.repairLabel,
    )
    .join(' / ')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, results }, null, 2)], {
      type: 'application/json',
    }),
  )
  a.download = 'motion-review.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
void load(0)
