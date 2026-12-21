import type { Entry, Library } from './motion'
import type { ReachAction } from '../../src/motion/ik'
import type { Point } from '../../src/motion/spaces'
import {
  checkedRecipe,
  gaps,
  repaired,
  restore,
  serialize,
  type Pin,
  type Edits,
} from './repair'

export function createEditor(
  data: Library,
  redisplay: () => void,
  seek: (f: number) => void,
) {
  const el = (id: string) => document.getElementById(id)!
  const input = (id: string) => el(id) as HTMLInputElement
  const overlay = document.querySelector<SVGSVGElement>('#overlay')!
  const panel = el('panel'),
    list = el('gap-list') as HTMLSelectElement
  const edits: Edits = data.corrections
    ? restore(data, data.corrections)
    : new Map()
  const undo = new Map<string, Pin[][]>()
  let e: Entry, id: string, regions: ReturnType<typeof gaps>
  let original = false,
    frameIndex = 0,
    lastPlaying = false,
    action: ReachAction
  const pins = () => edits.get(id) ?? []
  const pinned = (f: number) => pins().some((p) => p.frame === f)
  const contains = (g: { start: number; end: number }) =>
    g.start <= frameIndex && frameIndex < g.end
  const feedback = (message = '') => {
    el('feedback').textContent = message
  }
  const error = (reason: unknown) =>
    feedback(reason instanceof Error ? reason.message : String(reason))
  const recipe = () => (original ? e.recipe : repaired(e, pins()))
  function labels() {
    for (const b of el('clips').querySelectorAll<HTMLButtonElement>('button'))
      b.toggleAttribute('data-edited', !!edits.get(b.dataset.id!)?.length)
    const count = Array.from(edits.values()).filter((p) => p.length).length
    input('save-pins').disabled = !count
    el('save-pins').textContent = count
      ? 'Save edits (' + count + ')'
      : 'Save edits'
  }
  function select(entry: Entry) {
    if (entry !== e) {
      original = false
      feedback()
      e = entry
      id = e.recipe.id
      regions = gaps(e)
      list.replaceChildren(
        ...regions.map(
          ({ start, end }, i) =>
            new Option(
              start +
                '–' +
                (end - 1) +
                ' · ' +
                (end - start) +
                (end - start === 1 ? ' frame' : ' frames'),
              String(i),
            ),
        ),
      )
      if (!regions.length) panel.hidden = true
    }
    el('edit-gap').textContent = panel.hidden
      ? regions.length
        ? 'Review gaps (' + regions.length + ')'
        : 'Find gaps'
      : 'Close editor'
    el('edit-gap').setAttribute('aria-pressed', String(!panel.hidden))
    el('compare').textContent = original ? 'Show edits' : 'Show original'
    el('compare').setAttribute('aria-pressed', String(original))
    input('compare').disabled = !pins().length
    input('undo-pin').disabled = !undo.get(id)?.length || original
    input('next-gap').disabled = regions.length < 2
    el('pin-count').textContent =
      pins().length +
      (pins().length === 1 ? ' pin' : ' pins') +
      ' on this clip. Save edits before closing. Source coverage stays unchanged.'
    labels()
  }
  function jump(index: number) {
    const g = regions[index]!
    list.selectedIndex = index
    seek(Math.floor((g.start + g.end - 1) / 2))
  }
  list.onchange = () => jump(list.selectedIndex)
  el('next-gap').onclick = () => jump((list.selectedIndex + 1) % regions.length)
  el('edit-gap').onclick = () => {
    if (!regions.length) {
      const buttons = Array.from(
        el('clips').querySelectorAll<HTMLButtonElement>('button'),
      )
      const candidates = buttons.filter((b) => {
        const item = data.entries.find((t) => t.recipe.id === b.dataset.id)
        return item && gaps(item).length
      })
      const target =
        candidates.find((b) => b.querySelector('.flag')) ?? candidates[0]
      if (!target) {
        feedback('No editable gaps in this selection. Change the filters.')
        return
      }
      target.click()
      target.scrollIntoView({ block: 'nearest' })
    }
    panel.hidden = !panel.hidden
    if (panel.hidden) original = false
    redisplay()
    if (!panel.hidden) jump(0)
  }
  el('compare').onclick = () => {
    original = !original
    redisplay()
  }
  function replace(next: Pin[], remember = true) {
    checkedRecipe(e, next, data.rigs)
    if (remember) undo.set(id, [...(undo.get(id) ?? []).slice(-49), pins()])
    edits.set(id, next)
    original = false
    feedback()
    redisplay()
  }
  function place(point: Point) {
    if (original || !regions.some(contains)) return
    const { root, joint, tip } = action.chain
    const length =
      Math.hypot(root[0] - joint[0], root[1] - joint[1]) +
      Math.hypot(tip[0] - joint[0], tip[1] - joint[1])
    const local = recipe().keys[frameIndex]!.offset
    const base = e.recipe.keys[frameIndex]!.offset
    const actual = action.keys[frameIndex]!.point
    // Keep the untouched axis at full precision when editing one field.
    for (const axis of [0, 1] as const)
      if (point[axis] === +actual[axis].toFixed(3)) point[axis] = actual[axis]
    const delta: Point = [
      local[0] - base[0] + (point[0] - actual[0]) / length,
      local[1] - base[1] + (point[1] - actual[1]) / length,
    ]
    try {
      replace([
        ...pins().filter((p) => p.frame !== frameIndex),
        { frame: frameIndex, delta },
      ])
    } catch (reason) {
      redisplay()
      error(reason)
    }
  }
  el('apply-pin').onclick = () => {
    const point: Point = [
      input('target-x').valueAsNumber,
      input('target-y').valueAsNumber,
    ]
    if (point.every(Number.isFinite)) place(point)
    else feedback('Enter both wrist coordinates.')
  }
  el('unpin').onclick = () => {
    try {
      replace(pins().filter((p) => p.frame !== frameIndex))
    } catch (reason) {
      error(reason)
    }
  }
  el('undo-pin').onclick = () => {
    const last = undo.get(id)?.pop()
    if (last) replace(last, false)
  }
  function drawWrist(g: { start: number; end: number }, point: Point) {
    const path = document.createElementNS(overlay.namespaceURI, 'polyline')
    path.setAttribute(
      'points',
      action.keys
        .slice(g.start - 1, g.end + 1)
        .map((k) => k.point.join(','))
        .join(' '),
    )
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', '#783de7')
    path.setAttribute('stroke-width', '5')
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    function position([x, y]: Point) {
      dot.setAttribute('cx', String(x))
      dot.setAttribute('cy', String(y))
    }
    position(point)
    dot.setAttribute('r', '18')
    dot.setAttribute('stroke', 'white')
    dot.setAttribute('stroke-width', '5')
    dot.setAttribute('fill', pinned(frameIndex) ? '#663dcc' : '#d56907')
    overlay.replaceChildren(path, dot)
    const coords = (ev: PointerEvent): Point => {
      const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
        overlay.getScreenCTM()!.inverse(),
      )
      return [p.x, p.y]
    }
    dot.onpointerdown = (ev) => {
      if (ev.button !== 0) return
      ev.preventDefault()
      dot.setPointerCapture(ev.pointerId)
      const down = coords(ev)
      const move = (m: PointerEvent): Point => {
        const here = coords(m)
        return [point[0] + here[0] - down[0], point[1] + here[1] - down[1]]
      }
      dot.onpointermove = (m) => position(move(m))
      dot.onpointercancel = () => {
        dot.onpointermove = null
        position(point)
      }
      dot.onpointerup = (m) => {
        dot.onpointermove = null
        if (Math.hypot(m.clientX - ev.clientX, m.clientY - ev.clientY) > 1)
          place(move(m))
        else position(point)
      }
    }
  }
  function frame(f: number, playing: boolean, mapped: ReachAction) {
    // A renderer resize can redraw the current pose while a coordinate is
    // being typed. Only refresh the form when the pose or mode changes.
    if (action === mapped && frameIndex === f && playing === lastPlaying) return
    lastPlaying = playing
    frameIndex = f
    action = mapped
    overlay.replaceChildren()
    if (panel.hidden) return
    const g = regions.find(contains)
    list.selectedIndex = g ? regions.indexOf(g) : -1
    const locked = original || !g || playing
    for (const key of ['target-x', 'target-y', 'apply-pin', 'unpin'])
      input(key).disabled = locked
    input('unpin').disabled = locked || !pinned(f)
    const point = action.keys[f]!.point
    input('target-x').value = String(+point[0].toFixed(3))
    input('target-y').value = String(+point[1].toFixed(3))
    el('hint').textContent = original
      ? 'Original playback. Select Show edits to resume editing.'
      : playing
        ? 'Pause to adjust the wrist.'
        : !g
          ? 'Protected frame. Select a gap to edit.'
          : 'Drag the wrist marker or enter X and Y. Changes taper to zero at the edges of this gap.'
    if (!locked && g) drawWrist(g, point)
  }
  el('save-pins').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(serialize(data.entries, edits), null, 2)], {
        type: 'application/json',
      }),
    )
    a.download = 'kit-edits.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  el('load-pins').onclick = () => input('pin-file').click()
  input('pin-file').onchange = async () => {
    const file = input('pin-file').files?.[0]
    input('pin-file').value = ''
    if (!file) return
    try {
      if (file.size > 8 * 1024 * 1024) throw Error('Edits file exceeds 8 MiB.')
      const incoming = restore(data, JSON.parse(await file.text()))
      if (!incoming.size) throw Error('This file contains no edits.')
      for (const key of incoming.keys())
        if (edits.get(key)?.length)
          throw Error(
            'Existing edits on ' +
              key +
              '. Load this file in a fresh copy of the library.',
          )
      for (const [key, value] of incoming) {
        edits.set(key, value)
        undo.set(key, [[]])
      }
      const first = incoming.keys().next().value!
      for (const key of ['person', 'kind', 'quality']) input(key).value = ''
      el('kind').dispatchEvent(new Event('change'))
      el('clips')
        .querySelector<HTMLButtonElement>('[data-id="' + first + '"]')!
        .click()
      panel.hidden = false
      redisplay()
      seek(incoming.get(first)![0]!.frame)
      feedback('Loaded ' + incoming.size + ' edited recordings.')
    } catch (reason) {
      error(reason)
    }
  }
  return {
    select,
    frame,
    recipe,
    pinned,
    labels,
    ready: () => {
      if (edits.size) feedback('This library includes saved corrections.')
    },
  }
}
