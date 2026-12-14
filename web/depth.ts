import type { FilmProject } from '../src/film/core'
import { compileDepth, type DepthPlan } from '../src/film/depth'

// Recompile from the unprojected film on every edit. Keep timing changes and
// loading another film from accidentally reviving an older source.
export function depthControls(
  current: () => FilmProject | undefined,
  present: (film: FilmProject) => Promise<void>,
  download: (name: string, data: unknown) => void,
) {
  const el = (id: string) => document.getElementById(id)!
  const input = (id: string) => el(id) as HTMLInputElement
  const select = el('plane') as HTMLSelectElement
  const note = el('coverage')
  const file = input('open-depth')
  const buttons = Array.from(el('plane-editor').querySelectorAll('button'))
  let source: FilmProject | undefined
  let result: ReturnType<typeof compileDepth> | undefined
  let previous: DepthPlan | undefined
  let busy = false,
    revision = 0
  function reset() {
    revision++
    source = result = previous = undefined
    el('plane-editor').hidden = true
    note.textContent =
      'Load a plan for the original film. Saved films contain baked tracks.'
  }
  function update() {
    const layer = result?.plan.layers.find((l) => l.target === select.value)
    if (!layer) return
    input('distance').value = String(layer.depth)
    input('haze').value = String(layer.haze)
    input('haze').disabled = !!layer.overscan
  }
  select.onchange = update
  async function apply(plan: unknown, undo = false) {
    if (busy) return
    const base = source ?? current()
    if (!base) {
      note.textContent = 'Open a film first.'
      return
    }
    const ticket = revision
    busy = true
    file.disabled = true
    for (const b of buttons) b.disabled = true
    try {
      const next = compileDepth(base, plan)
      await present(next.film)
      if (revision !== ticket) return
      previous = undo ? undefined : result?.plan
      result = next
      source = base
      const { order, checked, gaps, frames } = next.report
      const keep = select.value
      select.replaceChildren(...order.map((id) => new Option(id, id)))
      if (order.includes(keep)) select.value = keep
      update()
      el('plane-editor').hidden = false
      const first = gaps[0]
      note.textContent =
        order.length +
        ' planes · ' +
        (first
          ? first.target +
            ' has a gap at frame ' +
            first.frame +
            ' · ' +
            gaps.length +
            ' frame warnings. Download the report for missing pixels.'
          : checked.length
            ? checked.join(', ') + ' covers all ' + frames + ' frames.'
            : 'No overscan bounds to check.')
    } catch (error) {
      note.textContent = String(error)
    } finally {
      busy = false
      file.disabled = false
      for (const b of buttons) b.disabled = false
      ;(el('undo-depth') as HTMLButtonElement).disabled = !previous
    }
  }
  file.onchange = async () => {
    const item = file.files?.[0],
      ticket = revision
    file.value = ''
    if (!item) return
    try {
      const plan = JSON.parse(await item.text())
      if (ticket === revision) await apply(plan)
    } catch (error) {
      note.textContent = String(error)
    }
  }
  el('apply-depth').onclick = () => {
    if (!result) return
    const plan = structuredClone(result.plan)
    const layer = plan.layers.find((l) => l.target === select.value)!
    layer.depth = input('distance').valueAsNumber
    layer.haze = input('haze').valueAsNumber
    void apply(plan)
  }
  el('undo-depth').onclick = () => {
    if (previous) void apply(previous, true)
  }
  el('save-depth').onclick = () => {
    if (result) download(result.plan.shot + '.depth.json', result.plan)
  }
  el('save-coverage').onclick = () => {
    if (result) download(result.plan.shot + '.coverage.json', result.report)
  }
  el('save-source').onclick = () => {
    if (source) download(source.id + '.source.film.json', source)
  }
  return { reset, apply }
}
