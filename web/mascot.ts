import { createMascot, type MascotClips } from '../src/motion/interactive'
import { sanitizeSvg } from '../src/motion/svg-import'

const data: {
  cards: { source: string; id: string; text: string }[]
  clips: MascotClips
} = JSON.parse(document.getElementById('project')!.textContent!)
const art = document.getElementById('art')!
const select = document.querySelector<HTMLSelectElement>('#cards')!
const wave = document.querySelector<HTMLButtonElement>('#wave')!
const cancel = document.querySelector<HTMLButtonElement>('#cancel')!
const status = document.getElementById('status')!
let player: ReturnType<typeof createMascot>
const labels = {
  idle: 'Idle',
  wave: 'Waving',
  return: 'Returning to idle',
  still: 'Reduced motion · Still image',
}

function show() {
  const card = data.cards[select.selectedIndex]!
  player?.destroy()
  const clean = sanitizeSvg(card.source)
  if (clean.warnings.length) throw Error(clean.warnings.join(', '))
  const root = new DOMParser().parseFromString(
    clean.source,
    'image/svg+xml',
  ).documentElement
  art.replaceChildren(document.importNode(root, true))
  art.setAttribute('aria-label', card.text)
  player = createMascot(
    art.querySelector('svg')!,
    { kind: 'svg', source: clean.source },
    data.clips,
    (state) => {
      status.textContent = labels[state]
      status.dataset.state = state
      wave.disabled = state !== 'idle'
      cancel.disabled = state !== 'wave'
    },
  )
  if (player.diagnostics.length)
    throw Error(player.diagnostics.map((d) => d.message).join(', '))
}
for (const card of data.cards) select.add(new Option(card.text, card.id))
select.hidden = data.cards.length === 1
select.onchange = show
wave.onclick = () => player.wave()
cancel.onclick = () => player.cancel()
show()
